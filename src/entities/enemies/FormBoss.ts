import Phaser from 'phaser';
import type { Heat } from '../../art/heat';
import { sheetFrame, type Sheet } from '../../art/sprites';
import type { Hit } from '../../combat/types';
import { BOSSES, GHOST_ALPHA, type BossKind, type Cast, type Form } from '../../data/bosses';
import { duckMusic, play } from '../../systems/Audio';
import { shockRing } from '../../systems/Blasts';
import { fxOf, heatColor } from '../../systems/Fx';
import { lightingOf } from '../../systems/Lighting';
import type { Area } from '../../systems/Rooms';
import { during, Scripts, type Script } from '../../systems/Script';
import type { Brain } from './boss/Brain';
import { awaken, burst, exhale, vanish } from './boss/Molt';
import { Phantom } from './boss/Phantom';
import { Warrior } from './boss/Warrior';
import { Enemy, type EnemyContext } from './Enemy';
import { Hunter } from './Hunter';

const { Clamp: clamp, FloatBetween: between } = Phaser.Math;

/** HUD do chefe (registry): nome e vida; null quando não há luta (ou durante uma cena) */
export const HUD_BOSS = 'hudBoss';
/** Golpes aparados até ele perder o equilíbrio, e por quanto tempo fica aberto (ms) */
const POSTURE = 3;
const BROKEN_MS = 2300;
/** Evento do chefe ao mudar de forma (2 ou 3) */
export const FORM = 'form';
export interface HudBoss {
  name: string;
  hp: number;
  max: number;
  /** Cor da barra */
  heat: Heat;
  /** Marca os terços da barra: o corpo original muda de humor neles */
  thirds: boolean;
}

/** Golpe corpo a corpo: a caixa que ele varre, em px a partir dos pés do chefe, para o lado em que ele olha */
interface Swing {
  reach: number;
  /** Quanto pega de quem está atrás */
  behind?: number;
  high: number;
  low?: number;
  damage: number;
  kx: number;
  ky: number;
}

/**
 * Chefe com três formas, cada uma com a barra cheia: o guerreiro que ele foi, o corpo que cresceu dentro da armadura e o
 * fantasma que estava preso na carne (data/bosses.ts). Só morre na última. Aqui fica o que as três dividem: vida, corpo,
 * desenho e barra. Quem luta são as cabeças (boss/Warrior.ts, boss/Phantom.ts e a do corpo original, dada pela subclasse);
 * acordar, trocar de forma e morrer são as cenas de boss/Molt.ts, durante as quais ninguém se fere.
 */
export abstract class FormBoss extends Enemy {
  protected instakillImmune = true;
  protected painGap = 1100;
  readonly cast: Cast;
  /** 1 = guerreiro, 2 = corpo original, 3 = fantasma */
  form: 1 | 2 | 3 = 1;
  /** Onde ele luta (vem ao acordar) */
  arena!: Area;
  private readonly minds: Record<1 | 2 | 3, Brain>;
  private readonly scenes = new Scripts();
  private awake = false;
  private minions: Enemy[] = [];
  /** Quantos golpes dele já foram aparados nesta forma */
  private shaken = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, kind: BossKind, ctx: EnemyContext, beast: (boss: FormBoss) => Brain) {
    super(scene, x, y, kind, ctx);
    this.cast = BOSSES[kind];
    this.minds = { 1: new Warrior(this, this.cast.warrior), 2: beast(this), 3: new Phantom(this, this.cast.phantom) };
    this.wear(1);
    this.pose('sleep');
  }

  get brain() {
    return this.minds[this.form];
  }
  /** Números da forma atual */
  get look(): Form {
    const { warrior, beast, phantom } = this.cast;
    return [warrior, beast, phantom][this.form - 1];
  }

  /** Começa a luta (o gatilho da arena chama) */
  wake(arena: Area) {
    if (this.awake) return;
    this.awake = true;
    this.arena = arena;
    this.scenes.run(awaken(this));
  }

  /** Fim da cena: a luta (re)começa */
  engage() {
    this.ctx.cinema.end();
    this.contactDamage = this.look.damage;
  }

  protected think(time: number, delta: number) {
    if (this.scenes.busy) this.scenes.update(delta);
    else if (this.awake) this.brain.update(time, delta);
  }

  // ---------- vida ----------
  takeHit(hit: Hit) {
    if (this.dead) return false;
    // Dormindo ou em cena, o tiro só faísca nele
    if (!this.awake || this.scenes.busy) {
      hit.damage = 0;
      return false;
    }
    super.takeHit(this.brain.guard(hit));
    if (this.scenes.busy) return false;
    this.updateHud();
    this.brain.hurt();
    return false;
  }

  override get offAim() {
    return !this.awake || this.scenes.busy || super.offAim;
  }

  // ---------- aparado ----------
  override get attacking() {
    return this.awake && !this.scenes.busy && this.brain.busy && !this.exposed;
  }
  override stagger() {}
  override rebuff() {}
  /** Cada golpe aparado o para um instante; no terceiro, perde o equilíbrio e fica aberto */
  override parried() {
    if (!this.awake || this.scenes.busy || this.exposed) return;
    this.shaken++;
    const broken = this.shaken >= POSTURE;
    if (broken) {
      this.shaken = 0;
      super.daze(BROKEN_MS);
    }
    this.brain.reel(broken ? BROKEN_MS : 0);
  }
  /** Um tiro dele que volta conta como um golpe aparado */
  override daze() {
    this.parried();
  }
  /** Quantos golpes aparados faltam para ele se abrir */
  get posture() {
    return POSTURE - this.shaken;
  }
  /** Pose de quem levou o troco: tonto, se a folha tiver; senão, a de descanso */
  sag(stunned: boolean) {
    const { anim } = this.look;
    const has = (name: string) => this.scene.anims.exists(`${anim}-${name}`);
    this.pose(stunned && has('stun') ? 'stun' : has('guard') ? 'guard' : has('idle') ? 'idle' : 'float');
  }

  /** Só clareia: um corpo deste tamanho todo branco a cada tiro cega */
  protected override flash() {
    this.setTint(0x6a625a).setTintMode(Phaser.TintModes.ADD);
  }
  protected override restoreTint() {
    this.setTint(this.brain.tint).setTintMode(Phaser.TintModes.MULTIPLY);
  }

  /** Acabou a vida desta forma: ela dá lugar à próxima; o fantasma morre */
  protected override die() {
    this.brain.stop();
    this.contactDamage = 0;
    for (const m of this.minions) if (m.alive) m.takeHit({ damage: 0, instakill: true, kx: 0, ky: 0, attacker: null, weapon: 'contact' });
    this.minions = [];
    this.scene.registry.set(HUD_BOSS, null);
    this.scenes.run([burst, exhale, vanish][this.form - 1](this));
  }

  /** O fim de verdade (boss/Molt.ts chama quando a cena acaba) */
  perish() {
    this.expire();
    this.setVisible(false);
    // Depois deste quadro: quem o está atualizando ainda usa o corpo
    this.scene.time.delayedCall(0, () => this.destroy());
  }

  /** Bicho que ele chamou: morre com a forma */
  summon(kind: Enemy['kind'], x: number, y: number) {
    const m = this.ctx.spawn(kind, x, y);
    if (!m) return;
    this.minions.push(m);
    if (m instanceof Hunter) m.told();
  }
  get followers() {
    return this.minions.filter((m) => m.alive).length;
  }

  private updateHud() {
    const { name, heat } = this.look;
    this.scene.registry.set(HUD_BOSS, {
      name,
      hp: Math.max(0, Math.ceil(this.hp)),
      max: this.maxHp,
      heat,
      thirds: this.form === 2,
    } satisfies HudBoss);
  }
  /** A barra aparece e enche em `ms` */
  *fill(ms: number): Script {
    yield* during(ms, (k) => {
      this.hp = Math.max(1, Math.round(this.maxHp * k));
      this.updateHud();
    });
  }

  // ---------- corpo e desenho ----------
  /** Assume uma forma: folha, corpo, vida, voz e peso (o dano de encostar só volta em `engage`) */
  wear(form: 1 | 2 | 3) {
    this.form = form;
    const { anim, hp, matter } = this.look;
    this.voice = anim;
    this.matter = matter;
    this.maxHp = this.hp = Math.round(hp * Enemy.hpMult);
    this.contactDamage = 0;
    this.shaken = 0;
    this.show(anim, 0);
    this.setAlpha(form === 3 ? GHOST_ALPHA : 1);
    this.floats = form === 3;
    this.body.setAllowGravity(form !== 3);
    this.restoreTint();
    // O fantasma ilumina em volta, na medida em que aparece
    if (form === 3) lightingOf(this.scene)?.follow(this, () => (this.active && this.visible ? 130 * this.alpha : 0), 56, heatColor(this.look.heat));
    if (form > 1) this.emit(FORM, form);
  }
  /** Grupo de física: o fantasma continua sem gravidade */
  override afterGroup() {
    this.body.setAllowGravity(this.form !== 3);
  }

  /** Um quadro de qualquer folha, com os pés no mesmo lugar */
  show(sheet: Sheet, frame: number) {
    this.anims.stop();
    this.setTexture(`monster-${sheet}`, frame);
    this.fit(sheetFrame(sheet), this.look.body);
  }

  /** Animação da forma atual; `again` = do começo, mesmo que já esteja nela */
  pose(name: string, again = false) {
    const { anim } = this.look;
    if (this.texture.key !== `monster-${anim}`) this.show(anim, 0); // vinha de uma folha de passagem
    this.play(`${anim}-${name}`, !again);
  }

  /** Treme no lugar, até `px` para cada lado (só o desenho) */
  tremble(px: number) {
    this.setOrigin(0.5 + between(-px, px) / this.width, this.originY);
  }
  /** Para de tremer e de andar */
  still() {
    this.setOrigin(0.5, this.originY);
    this.body.setVelocityX(0);
  }

  /** Ponto dos pés mais perto de (x, y) em que o corpo cabe dentro da arena */
  within(x: number, y: number, [w, h] = this.look.body) {
    const { arena: a } = this;
    return { x: clamp(x, a.x + w / 2 + 8, a.x + a.w - w / 2 - 8), y: clamp(y, a.y + h + 16, a.y + a.h - 8) };
  }

  // ---------- golpes e peso ----------
  /** Pega o jogador se ele estiver na caixa do golpe; devolve se pegou */
  strike({ reach, behind = 16, high, low = -10, damage, kx, ky }: Swing) {
    const p = this.player;
    const ahead = (p.body.center.x - this.x) * this.dir;
    if (p.dead || ahead < -behind || ahead > reach || p.body.bottom < this.y - high || p.body.y > this.y - low) return false;
    p.contactHit(this.x, damage, this, kx, ky);
    return true;
  }

  shake(ms: number, force: number) {
    this.scene.cameras.main.shake(ms, force);
  }

  /** Urra: a tela treme e a música se encolhe (nas cenas, é ela que entra com o urro) */
  bellow(pose: string) {
    this.shake(600, 0.01);
    this.cry('alert');
    if (!this.scenes.busy) duckMusic(0.4, 1.6);
    this.pose(pose, true);
  }

  /** O brilho que anuncia um golpe de perto: sai `TELL_MS` antes */
  tell(ahead: number, up: number) {
    this.warn(ahead, up, 'steel', 15);
  }

  /** Peso batendo: treme e levanta poeira dos dois lados */
  thud() {
    this.shake(350, 0.014);
    play('slam.2', this);
    const fx = fxOf(this.scene);
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      fx?.puff(i < 2 ? 'm' : 'p', 'dust', this.x + side * between(20, 60), this.y - between(4, 14), {
        vx: side * between(30, 90),
        vy: -between(8, 26),
        delay: i * 20,
      });
    }
  }

  /** Onda de choque em volta do corpo, só de enfeite */
  shock(r: number, life: number) {
    const fx = fxOf(this.scene);
    if (!fx) return;
    const { x, y } = this.body.center;
    shockRing(fx, x, y, r, this.look.heat, life, 8 + r * 0.05, 0.85);
    fx.sparks(x, y, this.look.heat, Math.round(r / 9), { speed: [140, 460], life: [300, 800] });
  }
}
