import Phaser from 'phaser';
import type { Heat } from '../../art/heat';
import { weaponTexture } from '../../art/sprites';
import { closestPoint, type Combat } from '../../combat/Combat';
import type { Matter, Target } from '../../combat/types';
import { ARM_HOLD_MS, CLAW, DEVOUR, GLAND, HUNGER, HURL, MAW, STOLEN } from '../../data/arm';
import { BLADES, BLEED, EXECUTE, FURY, FURY_MAX, PARRY, PLUNGE, type BladeVoice } from '../../data/blades';
import type { MonsterKind } from '../../data/monsters';
import { isBlade, WEAPON_LEVEL_MULT, type ArmId, type BladeId, type WeaponId } from '../../data/weapons';
import { play, type Touch } from '../../systems/Audio';
import { shockRing } from '../../systems/Blasts';
import { Thing } from '../../systems/Thing';
import { fxOf, heatColor } from '../../systems/Fx';
import { cleave } from '../../systems/Halves';
import { NO_INPUT, type InputState } from '../../systems/Input';
import { lightingOf } from '../../systems/Lighting';
import { Scripts, type Script } from '../../systems/Script';
import { Enemy } from '../enemies/Enemy';
import { Puppet, type Handler } from '../enemies/Puppet';
import type { Missile } from '../Missile';
import type { Player } from '../Player';
import { BladeRig } from './BladeRig';
import { Acid } from './acid';
import { devour } from './devour';
import { act, gnaw, inReach, swat } from './flesh';
import { ahead } from './grapple';
import { charge, chop, execute, flick, plunge } from './steel';
import { nearest } from './swing';
import { clash, RAD, type Spot, type Trail } from './trails';
import { TINTS } from './wakes';

const { Clamp: clamp } = Phaser.Math;

/** Quanto a mira inclina os golpes: quase a pino, para cima ou para baixo; com os pés no chão, não crava a lâmina nele (graus) */
const TILT = 85;
const TILT_DOWN = 35;
/** Em repouso, a lâmina acompanha um pouco a mira; o braço da carne pende (o dele, sem a carne, fica dobrado) */
const REST_TILT = 0.25;
const LIMB_REST = { flesh: 84, own: 64 };
/** Folga da ponta da lâmina para o chão (px) */
const CLEARANCE = 3;
/** Suavização da volta ao repouso (ms) */
const SETTLE_MS = 70;
/** Um clique adiantado ainda vale por este tempo; sem golpe por este outro, a sequência recomeça (ms) */
const BUFFER_MS = 420;
const CHAIN_MS = 460;
/** Parada do mundo num acerto comum e num fundo; quanto um golpe fundo faz cambalear (ms) */
const FREEZE = { light: 40, deep: 80 };
const REEL_MS = 420;
/** A Rodela segura o que vem até tantos graus da mira */
const SHIELD = 72;
/** Corpos em que o fio entra (nos outros só se ouve a batida) */
const SOFT: Matter[] = ['flesh', 'rotten', 'jelly'];

/** O que um golpe pega: um alvo, ou um objeto do cenário */
export type Hittable = Target | Thing;

export interface Strike {
  weapon: WeaponId;
  damage: number;
  /** Rumo do golpe: para onde jorra */
  dx: number;
  dy: number;
  /** Empurrão (px/s) */
  kx: number;
  ky: number;
  crush?: boolean;
  /** Faz cambalear e parte ao meio quem morre */
  deep?: boolean;
  /** Linha por onde parte (radianos; padrão: o rumo) */
  slice?: number;
  /** Não enche a fúria (os golpes que ela paga, e o ácido) */
  free?: boolean;
  /** Corrói: não tira sangue nem faz recuar */
  seep?: boolean;
}

/**
 * Combate do Ato 2: a lâmina na mão direita (botão esquerdo) e a carne da Abominação no braço esquerdo (botão direito).
 * Clique = sequência; segurar = golpe carregado ou, com a fúria cheia, o especial; o direito apara e, segurado, o braço
 * age. Bater enche a fúria; usar o braço dá fome, e comer a mata.
 * Aqui ficam o que ele tem, a mira, os acertos e o aparar. Os golpes são roteiros: swing.ts (como a lâmina anda), steel.ts
 * (os de toda lâmina), arts.ts (os de cada uma), flesh.ts (o braço, com um arquivo por forma), grapple.ts (puxar). Números em
 * data/blades.ts e data/arm.ts; desenhos em trails.ts, wakes.ts (o rastro de cada lâmina), sinews.ts e BladeRig.ts.
 * Eventos no jogador: `duel` (fúria, fome ou ossos mudaram), `parry`, `devour` (monstro), `blur` (ms: um arranque, que deixa vultos).
 */
export class Duelist implements Handler {
  readonly rig: BladeRig;
  /** 0 a 100 */
  fury = 0;
  hunger = 0;
  /** O que a Bocarra tem para cuspir: cargas de ossos, e o golpe de quem ele engoliu por último, tantas vezes */
  bones = 0;
  stolen: { kind: MonsterKind; left: number } | null = null;
  /** O ácido da Glândula: gotas, poças e quem está encharcado */
  readonly acid = new Acid(this);
  /** Fração da velocidade ao andar durante um golpe */
  pace = 1;
  /** Não se vira no meio do golpe */
  committed = false;
  /** Agarrado à parede */
  clinging = false;
  /** Rastro do golpe de agora (some sozinho quando ele acaba) */
  trail: Trail | null = null;
  input: InputState = NO_INPUT;
  /** Quem leva o corpo no lugar do jogador: um golpe da lâmina ou do braço */
  private pilot: 'hand' | 'limb' | null = null;
  private steelPose: number | null = null;
  private fleshPose: number | null = null;
  /** Nada o fere (ms) */
  private immune = 0;
  /** Um golpe de cada vez em cada mão; as duas agem juntas */
  private readonly hand = new Scripts();
  private readonly limb = new Scripts();
  /** O que voa por conta própria (lâmina arremessada, onda, ossos); devolver false acaba */
  private things: ((delta: number) => boolean)[] = [];
  /** Lâminas arremessadas que ainda não voltaram para a mão */
  private readonly away = new Set<BladeId>();
  /** Troca de arma pedida no meio de um golpe: espera ele acabar */
  private swap: Pick<InputState, 'weaponSlot' | 'weaponCycle'> | null = null;
  /** Segurando a carga: ainda dá para desistir dela */
  charging = false;
  /** Quanto da carga já juntou, 0 a 1 */
  load = 0;
  private readonly wounds = new Map<Enemy, { count: number; left: number; tick: number }>();
  private combo = 0;
  private comboLeft = 0;
  private buffer = 0;
  private held = false;
  /** O botão da lâmina segue apertado desde o último clique */
  private pressedOn = false;
  /** Há quanto tempo o botão do braço está apertado (ms), e se a ação dele ainda não saiu */
  private grasp = 0;
  private fresh = false;
  private guardLeft = 0;
  private guardRest = 0;
  private bites = 0;
  private gnawIn = 0;
  private told = '';

  constructor(
    readonly player: Player,
    readonly combat: Combat,
    sheet: string,
  ) {
    this.rig = new BladeRig(player.scene, sheet);
    this.equip();
  }

  // ---------- o que ele tem ----------
  get scene() {
    return this.player.scene;
  }
  get fx() {
    return fxOf(this.scene)!;
  }
  /** Lâmina em mãos (null: ainda nenhuma) */
  get blade(): BladeId | null {
    const { arsenal } = this.player;
    return isBlade(arsenal.current) && arsenal.has(arsenal.current) ? arsenal.current : null;
  }
  get arm(): ArmId | null {
    return this.player.arsenal.arm;
  }
  get level() {
    return this.blade ? this.player.arsenal.levelOf(this.blade) : 0;
  }
  get armLevel() {
    return this.arm ? this.player.arsenal.levelOf(this.arm) : 0;
  }
  /** Dano de um golpe no nível da lâmina (ou no do braço) */
  power(damage: number, level = this.level) {
    return damage * WEAPON_LEVEL_MULT[level];
  }
  /** Cor da luz dos golpes: a da lâmina; nos de fúria, sangue ou brasa */
  get heat(): Heat {
    return TINTS[this.blade ?? 'greatsword'];
  }
  get rage(): Heat {
    return this.level === 2 ? 'fire' : 'blood';
  }
  get furious() {
    return this.fury >= FURY_MAX;
  }
  get starving() {
    return this.hunger >= HUNGER.max;
  }

  /** Trocou de lâmina, de forma ou de nível */
  equip() {
    const { blade, arm, rig } = this;
    rig.wield(blade ? weaponTexture(blade, this.level) : '', arm ? weaponTexture(arm, this.armLevel) : '');
    rig.armed = !blade || !this.away.has(blade);
    this.tell();
  }
  /** A lâmina sai da mão; chamar o que devolve quando ela voltar */
  part() {
    const blade = this.blade!;
    this.away.add(blade);
    this.equip();
    return () => {
      this.away.delete(blade);
      this.equip();
    };
  }
  private change({ weaponSlot: slot, weaponCycle: dir }: InputState) {
    if (slot >= 0 || dir) this.swap = { weaponSlot: slot, weaponCycle: dir };
    if (!this.swap) return;
    const { weaponSlot, weaponCycle } = this.swap;
    const flesh = weaponSlot === 0 || weaponSlot > 6;
    if (flesh ? this.limb.busy : this.hand.busy && !this.charging) return;
    this.swap = null;
    const { arsenal } = this.player;
    if (!(weaponSlot >= 0 ? arsenal.selectSlot(weaponSlot) : arsenal.cycle(weaponCycle)) || flesh) return;
    this.hand.stop();
    this.combo = 0;
  }
  /** Avisa o HUD do que mudou */
  private tell() {
    const now = [Math.round(this.fury), Math.round(this.hunger), this.bones, this.stolen?.kind, this.stolen?.left].join();
    if (now === this.told) return;
    this.told = now;
    this.player.emit('duel');
  }

  // ---------- mira ----------
  get side(): 1 | -1 {
    return this.player.facing;
  }
  /** Mira a partir da frente do corpo (graus; negativo = para cima) */
  get tilt() {
    const { aim, onGround } = this.player;
    return clamp(Math.atan2(Math.sin(aim), Math.cos(aim) * this.side) / RAD, -TILT, onGround ? TILT_DOWN : TILT);
  }
  /** Ângulo do corpo (graus) → rumo no mundo */
  toward(deg: number): Spot {
    return { x: Math.cos(deg * RAD) * this.side, y: Math.sin(deg * RAD) };
  }
  /** Ângulo do corpo em que o braço da carne aponta para um ponto do mundo */
  limbAngle({ x, y }: Spot) {
    const from = this.rig.farShoulder(this.player);
    return Math.atan2(y - from.y, (x - from.x) * this.side) / RAD;
  }
  /** O que a mira mostra: quem a lâmina alcança, a carga, o que o braço pegaria e se há alguém aberto */
  get sight() {
    const { blade } = this;
    return {
      near: !!blade && !!ahead(this, BLADES[blade].cuts[0].reach),
      charge: this.load,
      fury: this.furious,
      away: !this.rig.armed,
      grab: !!this.arm && !this.limb.busy && inReach(this),
      open: !!this.exposedNear(EXECUTE.reach),
    };
  }
  get chest(): Spot {
    return this.player.body.center;
  }

  // ---------- quadro a quadro ----------
  get pose() {
    return this.steelPose ?? this.fleshPose;
  }
  set pose(frame: number | null) {
    this.steelPose = frame;
  }
  set limbPose(frame: number | null) {
    this.fleshPose = frame;
  }
  get untouchable() {
    return this.immune > 0;
  }
  protect(ms: number) {
    this.immune = Math.max(this.immune, ms);
  }
  /** A lâmina está no meio de um golpe */
  get busy() {
    return this.hand.busy;
  }
  /** O botão da lâmina, ou o do braço, segue apertado */
  get gripping() {
    return this.held;
  }
  get grasping() {
    return this.grasp > 0;
  }
  /** Há um clique esperando a vez */
  get eager() {
    return this.buffer > 0;
  }

  update(input: InputState, delta: number) {
    // Os golpes param junto com o mundo
    const dt = this.scene.physics.world.isPaused ? 0 : delta;
    this.input = input;
    this.change(input);
    this.immune -= dt;
    this.guardLeft -= dt;
    this.guardRest -= dt;
    this.buffer -= dt;
    this.readSteel(input.shoot);
    this.readFlesh(!!input.arm, dt);
    this.hand.update(dt);
    this.limb.update(dt);
    if (!this.hand.busy) this.next(dt);
    if (!this.hand.busy) this.relax(dt);
    if (!this.limb.busy) this.hang(dt);
    this.coast(dt);
    this.bleed(dt);
    this.digest(dt);
    this.tell();
  }

  /** O que já saiu da mão dele segue, mesmo com ele morto */
  coast(dt: number) {
    this.acid.update(dt);
    const { things } = this;
    if (!things.length) return;
    this.things = [];
    this.things.unshift(...things.filter((thing) => thing(dt)));
  }

  private readSteel(held: boolean) {
    if (held && !this.held) {
      this.buffer = BUFFER_MS;
      this.pressedOn = true;
    } else if (!held) this.pressedOn = false;
    this.held = held;
  }

  /** Mão livre: o próximo golpe, a carga, ou nada */
  private next(dt: number) {
    const { player, blade } = this;
    this.comboLeft -= dt;
    if (this.comboLeft <= 0) this.combo = 0;
    if (!blade || !this.rig.armed || player.stunned) return;
    if (this.buffer <= 0) return void (this.pressedOn && this.begin(charge(this)));
    this.buffer = 0;
    player.protectTimer = 0;
    const open = this.exposedNear(EXECUTE.reach);
    if (open) {
      this.combo = 0;
      return this.begin(execute(this, open));
    }
    if (!player.onGround && !player.inWater && this.tilt > PLUNGE.from) return this.begin(plunge(this));
    const { cuts } = BLADES[blade];
    const nth = this.combo++ % cuts.length;
    this.player.emit('deed', 'cut');
    this.begin(chop(this, cuts[nth], nth));
  }
  private begin(script: Script) {
    this.hand.run(this.settled(script));
  }
  /** Roda um golpe e, no fim (ou interrompido), volta ao normal */
  private *settled(script: Script): Script {
    try {
      yield* script;
    } finally {
      this.pose = null;
      this.pace = 1;
      this.committed = false;
      this.charging = false;
      this.load = 0;
      this.comboLeft = CHAIN_MS;
      this.rig.stretch = 0;
      this.rig.out = 0;
      if (this.trail) this.trail.over = true;
      this.trail = null;
      this.letGo('hand');
    }
  }
  /** Roda uma ação do braço e, no fim (ou interrompido), o devolve ao corpo */
  private *unhand(script: Script): Script {
    try {
      yield* script;
    } finally {
      this.limbPose = null;
      this.letGo('limb');
    }
  }

  /** Lâmina voltando ao repouso, que acompanha um pouco a mira */
  private relax(dt: number) {
    const { blade, rig, player } = this;
    const k = 1 - Math.exp(-dt / SETTLE_MS);
    const { rest, guards } = blade ? BLADES[blade] : { rest: [58, 58], guards: false };
    const lean = blade ? this.tilt * (guards ? 1 : REST_TILT) : 0;
    // A ponta não entra no chão
    const low = player.onGround && rig.length ? Math.asin(clamp((player.y - CLEARANCE - rig.palm(player).y) / rig.length, -1, 1)) / RAD : 90;
    rig.blade += nearest(rig.blade, Math.min(rest[0] + lean, low)) * k;
    rig.hand += nearest(rig.hand, rest[1] + lean * 0.7) * k;
    rig.stretch = guards ? 1 : 0;
  }
  private hang(dt: number) {
    const { rig } = this;
    rig.fore = false;
    rig.shape = 0;
    rig.limb += nearest(rig.limb, this.arm ? LIMB_REST.flesh : LIMB_REST.own) * (1 - Math.exp(-dt / SETTLE_MS));
  }

  // ---------- corpo ----------
  get steering() {
    return this.pilot !== null;
  }
  /** O golpe passa a levar o corpo (com ou sem gravidade). A lâmina toma a vez do braço; o contrário, não */
  steer(who: 'hand' | 'limb', gravity: boolean) {
    if (this.pilot && this.pilot !== who) {
      if (who === 'limb') return false;
      this.limb.stop();
    }
    this.pilot = who;
    this.player.body.setAllowGravity(gravity);
    return true;
  }
  letGo(who: 'hand' | 'limb') {
    if (this.pilot !== who) return;
    this.pilot = null;
    this.player.body.setAllowGravity(true);
  }
  /** Levou um golpe ou morreu: larga tudo */
  interrupt() {
    this.hand.stop();
    this.limb.stop();
    this.fresh = false;
    this.buffer = 0;
    this.swap = null;
  }
  /** Vai dar a investida: larga a parede e a lâmina; falso se um golpe leva o corpo */
  dashed() {
    if (this.clinging) this.limb.stop();
    if (this.steering) return false;
    this.hand.stop();
    return true;
  }
  fling(thing: (delta: number) => boolean) {
    this.things.push(thing);
  }

  // ---------- acertos ----------
  /** Tudo o que um golpe pode pegar agora */
  get hittable(): Hittable[] {
    return [...this.combat.foes(this.player), ...(this.combat.clutter?.standing ?? [])];
  }
  /** Fere um alvo e devolve se o matou; objeto do cenário só se quebra */
  strike(t: Hittable, { slice, free, ...blow }: Strike) {
    if (t instanceof Thing) {
      this.combat.clutter!.hit(t, blow.damage, blow.dx, blow.dy, clamp(150 + Math.hypot(blow.kx, blow.ky) * 0.25, 150, 380));
      return false;
    }
    const { deep, weapon } = blow;
    const { x, y } = t.body.center;
    if (isBlade(weapon) && this.acid.on(t)) blow.damage *= GLAND.soften;
    if (isBlade(weapon) && !t.prop) {
      const heavy = BLADES[weapon].crush;
      if (heavy || SOFT.includes(t.matter ?? 'flesh'))
        play(`blade.${heavy ? 'crush' : 'bite'}`, { x, y }, { vol: clamp(0.55 + blow.damage / 80, 0.6, 1.15) });
    }
    const died = this.combat.wound(t, this.player, { ...blow, stun: deep ? REEL_MS : undefined });
    if (!t.prop && !free) this.rouse(clamp(blow.damage * FURY.perDamage, FURY.min, FURY.max) + (died ? FURY.kill : 0));
    if (
      died &&
      deep &&
      t instanceof Enemy &&
      !t.puppet &&
      cleave(t, { x, y }, slice ?? Math.atan2(blow.dy, blow.dx), this.side * 190, (px, py) => this.combat.solid(px, py, true))
    )
      play('blade.cleave', { x, y });
    return died;
  }
  /** Peso de um acerto: o mundo para e treme */
  weigh(deep: boolean) {
    this.combat.freeze(deep ? FREEZE.deep : FREEZE.light);
    this.shake(deep ? 130 : 70, deep ? 0.006 : 0.0028);
  }
  shake(ms: number, force: number) {
    this.scene.cameras.main.shake(ms, force);
  }
  /** O corte passando; a lâmina Mk III lambe o ar com fogo */
  whoosh(voice: BladeVoice, touch: Touch = {}) {
    play(`blade.${voice}`, null, touch);
    if (this.blade && this.level === 2) play('blade.ember', null, touch);
  }
  /** Clarão no cenário, na cor do golpe */
  light(x: number, y: number, r: number, ms: number, heat: Heat) {
    lightingOf(this.scene)?.flash(x, y, r, ms, heatColor(heat));
  }
  /** Muito sangue */
  gush(foe: Enemy, k: number) {
    const { x, y } = foe.body.center;
    for (const [dx, dy, n] of [
      [0, -1, 30],
      [this.side, -0.4, 24],
    ])
      this.combat.show({ k: 'blood', x: Math.round(x), y: Math.round(y), dx, dy, n: Math.round(n * k), c: foe.blood });
  }
  rouse(amount: number) {
    const before = this.furious;
    this.fury = clamp(this.fury + amount, 0, FURY_MAX);
    if (before || !this.furious) return;
    play('fury.full');
    shockRing(this.fx, this.chest.x, this.chest.y, 34, this.rage, 260, 9);
  }

  /** Mais feridas que sangram sozinhas */
  cutOpen(e: Enemy, count: number) {
    const w = this.wounds.get(e);
    this.wounds.set(e, { count: Math.min(BLEED.max, (w?.count ?? 0) + count), left: BLEED.ms, tick: w?.tick ?? 1000 });
  }
  private bleed(dt: number) {
    for (const [e, w] of this.wounds) {
      w.left -= dt;
      w.tick -= dt;
      if (!e.alive || w.left <= 0) this.wounds.delete(e);
      else if (w.tick <= 0) {
        w.tick += 1000;
        this.combat.wound(e, this.player, {
          weapon: 'twins',
          damage: this.power(BLEED.dps * w.count, this.player.arsenal.levelOf('twins')),
          dx: 0,
          dy: 1,
          kx: 0,
          ky: 0,
        });
      }
    }
  }

  /** Tudo ao alcance de um ponto, sem parede no meio; `away` = para que lado está */
  around(x: number, y: number, r: number, hit: (t: Hittable, away: 1 | -1) => void) {
    for (const t of this.hittable) {
      const { center } = t.body;
      const near = closestPoint(t.body, x, y);
      if (Math.hypot(near.x - x, near.y - y) <= r && this.combat.clearLine(x, y, center.x, center.y)) hit(t, center.x < x ? -1 : 1);
    }
  }
  /** O monstro aberto mais perto, à vista */
  exposedNear(reach: number) {
    return this.nearestOf((e) => e.exposed, reach);
  }
  /** O monstro mais perto, à vista */
  foeNear(reach: number) {
    return this.nearestOf(() => true, reach);
  }
  /** Quem a garra traria agora: leve, e longe demais para a lâmina */
  preyNear() {
    return this.nearestOf((e) => e.weight === 'light', CLAW.range - 12, CLAW.near + 16);
  }
  private nearestOf(fits: (e: Enemy) => boolean, reach: number, from = 0): Enemy | null {
    let best: Enemy | null = null;
    let least = reach;
    const { x, y } = this.chest;
    for (const t of this.combat.foes(this.player)) {
      if (!(t instanceof Enemy) || !fits(t)) continue;
      const near = closestPoint(t.body, x, y);
      const gap = Math.hypot(near.x - x, near.y - y);
      if (gap >= from && gap < least && this.combat.clearLine(x, y, t.body.center.x, t.body.center.y)) [best, least] = [t, gap];
    }
    return best;
  }

  // ---------- monstro na mão ou no ar ----------
  seize(e: Enemy) {
    return new Puppet(e, this);
  }
  /** Joga para o alto; quem é grande demais só cambaleia */
  toss(e: Enemy, vx: number, vy: number) {
    if (!e.alive) return;
    if (e.weight === 'light') (e.puppet ?? this.seize(e)).hurl(vx, vy);
    else if (e.weight === 'heavy' && e.maxHp < 200) (e.puppet ?? this.seize(e)).hurl(vx * 0.7, vy * 0.75);
    else e.stagger(500);
  }
  onSlam(e: Enemy, speed: number, loose: boolean) {
    const { x, y } = e.body.center;
    const hard = loose && speed > 520;
    play(hard ? 'slam.2' : 'slam.1', { x, y });
    this.fx.dust(x, e.body.bottom, 10);
    this.shake(120, loose ? 0.007 : 0.005);
    this.combat.freeze(loose ? 50 : 30);
    this.strike(e, {
      weapon: this.arm ?? 'claw',
      damage: this.power(HURL.self + (loose ? speed * 0.02 : 4), this.armLevel),
      dx: 0,
      dy: -1,
      kx: 0,
      ky: 0,
      crush: true,
      deep: hard,
    });
  }
  onBump(e: Enemy, speed: number) {
    const b = e.body;
    const t = this.combat
      .foes(this.player)
      .find(({ body: o, prop }) => o !== b && !prop && b.left < o.right && b.right > o.left && b.top < o.bottom && b.bottom > o.top);
    if (!t || (t as Enemy).puppet) return;
    const dir = Math.sign(b.velocity.x) || this.side;
    const blow = { weapon: this.arm ?? ('claw' as const), dx: dir, dy: -0.3, crush: true };
    play('slam.1', t.body.center);
    this.combat.freeze(60);
    this.shake(130, 0.007);
    this.strike(t, { ...blow, damage: this.power(HURL.damage + speed * 0.015, this.armLevel), kx: dir * 520, ky: -180, deep: true });
    b.setVelocity(b.velocity.x * -0.2, -160);
    this.strike(e, { ...blow, damage: this.power(HURL.self, this.armLevel), dx: -dir, kx: 0, ky: 0 });
  }

  // ---------- o braço e o aparar ----------
  private readFlesh(held: boolean, dt: number) {
    const { player } = this;
    if (held && !this.grasp && !player.stunned) {
      this.fresh = true;
      this.guard();
    }
    this.grasp = held ? this.grasp + Math.max(dt, 0.01) : 0;
    if (!held) this.fresh = false;
    if (!this.fresh || this.grasp < ARM_HOLD_MS || this.limb.busy || player.stunned || !this.arm) return;
    this.fresh = false;
    const open = this.exposedNear(DEVOUR.reach);
    this.limb.run(this.unhand(open ? devour(this, open) : act(this)));
  }

  private guard() {
    if (this.guardRest > 0 || this.steering) return;
    this.guardLeft = PARRY.window;
    this.guardRest = PARRY.rest;
    this.buffer = 0;
    if (this.blade && this.rig.armed) this.begin(flick(this));
    else if (!this.limb.busy) this.limb.run(this.unhand(swat(this)));
  }
  /** O golpe de `by`, que vem de `x`, foi aparado? */
  parry(x: number, by?: Enemy) {
    if (this.guardLeft <= 0) return false;
    const { player } = this;
    const from = Math.sign(x - player.x) || this.side;
    if (by && !by.attacking) {
      // Só encostou: a guarda o empurra, sem abri-lo
      if (this.immune > 0) return true;
      this.protect(PARRY.grace);
      play('hit.shield', player);
      this.fx.sparks(player.x + from * 14, player.y - 26, 'steel', 7, { angle: from > 0 ? 0 : Math.PI, spread: 0.9 });
      by.rebuff(player.x);
    } else {
      this.repel(player.x + from * 24, player.y - 28);
      by?.parried();
    }
    player.body.velocity.x -= from * 100;
    return true;
  }
  /** Aparou na hora certa: o aço estala, o mundo para e a fúria sobe; dá para aparar o próximo em seguida */
  private repel(x: number, y: number) {
    this.guardLeft = PARRY.grace;
    this.guardRest = 0;
    this.protect(PARRY.grace);
    clash(this.fx, x, y);
    this.light(x, y, 70, 220, 'fire');
    play('parry');
    this.combat.freeze(PARRY.freeze);
    this.shake(120, 0.006);
    this.rouse(FURY.parry);
    this.player.emit('parry');
  }

  /** Tiro chegando: aparado (ou pego pela foice, `forced`), volta para o dono; a Rodela segura os que vêm de frente */
  deflect(m: Missile, forced = false) {
    const { player } = this;
    if (forced) {
      this.fx.spark(m.x, m.y, 'steel');
      play('hit.shield', m);
      this.combat.returnShot(m, player);
      return true;
    }
    if (this.guardLeft > 0) {
      this.repel(m.x, m.y);
      this.combat.returnShot(m, player);
      return true;
    }
    if (!this.shielded) return false;
    const from = this.rig.shoulder(player);
    const angle = Math.atan2(m.y - from.y, (m.x - from.x) * this.side) / RAD;
    if (Math.abs(angle - this.tilt) > SHIELD) return false;
    play('hit.shield', m);
    this.fx.spark(m.x, m.y, 'steel', -this.side, 0);
    player.body.velocity.x -= this.side * 60;
    m.kill();
    return true;
  }
  /** A Rodela está erguida (fora dos golpes) */
  private get shielded() {
    return !!this.blade && !!BLADES[this.blade].guards && this.rig.armed && !this.hand.busy;
  }
  /** Dano que passa de um golpe de perto: a Rodela segura metade do que vem de frente */
  soften(x: number, damage: number) {
    if (!this.shielded || (x - this.player.x) * this.side < 0) return damage;
    play('hit.shield', this.player);
    return Math.ceil(damage / 2);
  }

  // ---------- fome ----------
  /** Usou o braço */
  tire(amount: number) {
    if (!this.player.god) this.hunger = Math.min(HUNGER.max, this.hunger + amount);
  }
  /** Comeu: `food` tira da fome, `heal` volta em vida, e o golpe do bicho (ou os ossos dele) fica guardado para a Bocarra cuspir */
  feed(kind: MonsterKind | null, food: number, heal: number) {
    const { player } = this;
    this.hunger = Math.max(0, this.hunger - food);
    this.bites = 0;
    if (player.vitals.heal(heal)) this.fx.popText(player.x, player.y - 58, `+${heal}`, 0xff7a6a);
    if (!kind) return;
    if (STOLEN[kind]) this.stolen = { kind, left: MAW.charges + player.arsenal.levelOf('maw') };
    else this.bones = Math.min(MAW.maxBones, this.bones + MAW.bones);
    player.emit('devour', kind);
  }
  /** Banquete dos segredos: fúria cheia e fome nenhuma. Devolve falso se nada disso faz falta */
  feast() {
    if (this.furious && this.hunger < 1) return false;
    this.rouse(FURY_MAX);
    this.soothe();
    return true;
  }
  /** O altar acalma a carne */
  soothe() {
    this.hunger = 0;
    this.bites = 0;
  }
  /** Cheia, morde quem a carrega até comer ou cansar; sem uso, baixa sozinha */
  private digest(dt: number) {
    const { every, bites, after } = HUNGER.gnaw;
    if (this.limb.busy) return;
    if (!this.starving) {
      this.gnawIn = every * 0.6;
      this.hunger = Math.max(0, this.hunger - (HUNGER.decay * dt) / 1000);
    } else if ((this.gnawIn -= dt) <= 0) {
      this.gnawIn = every;
      if (++this.bites > bites) {
        this.bites = 0;
        this.hunger = after;
      } else this.limb.run(this.unhand(gnaw(this)));
    }
  }

  destroy() {
    this.interrupt();
    this.rig.destroy();
  }
}
