import Phaser from 'phaser';
import type { Heat } from '../../art/heat';
import { BOSS_FORM_FRAMES, type BossForm } from '../../art/sprites';
import type { Hit, Matter } from '../../combat/types';
import type { MonsterKind } from '../../data/monsters';
import type { WeaponDef } from '../../data/weapons';
import { duckMusic, play } from '../../systems/Audio';
import { shockRing } from '../../systems/Blasts';
import { fxOf } from '../../systems/Fx';
import { lightingOf } from '../../systems/Lighting';
import type { Area } from '../../systems/Rooms';
import { Enemy, type EnemyContext } from './Enemy';

const { FloatBetween: between } = Phaser.Math;

/** HUD do chefe (registry): nome e vida; null quando não há luta */
export const HUD_BOSS = 'hudBoss';
/** Evento do chefe ao mudar de forma (2 ou 3) */
export const FORM = 'form';
export interface HudBoss {
  name: string;
  hp: number;
  max: number;
}

/** Forma 2: espectro que flutua por cima do jogador, atira leques e anéis e some para reaparecer do outro lado */
export interface SpecterForm {
  name: string;
  /** Folha da forma e prefixo das animações (float, gather, cast e dive) */
  anim: BossForm;
  /** Corpo que leva tiro, com a base na linha dos pés */
  body: [number, number];
  tint: number;
  hp: number;
  damage: number;
  /** Tiro do leque mirado */
  shot: WeaponDef;
  /** Tiro do anel em volta */
  ringShot: WeaponDef;
  color: number;
  /** Cor dos efeitos em pixels */
  heat: Heat;
}

/** Forma 3: guerreiro pesado no chão: golpe largo, salto com onda de choque e onda lançada pela lâmina */
export interface KnightForm {
  name: string;
  /** Folha da forma e prefixo das animações (walk, guard, windup, slash, leap, fall, land, wave e roar) */
  anim: BossForm;
  body: [number, number];
  tint: number;
  hp: number;
  damage: number;
  /** Dano do golpe de perto e alcance (px) */
  slashDamage: number;
  reach: number;
  speed: number;
  /** Onda que corre rente ao chão */
  wave: WeaponDef;
  /** Golpes de frente, sem explosão, levam esta fração (escudo/carapaça); fora de ataque */
  block: number;
  /** Arma que passa pela defesa e o dano dela multiplicado (ex.: Raio na armadura) */
  weakTo?: { weapon: string; mult: number };
  color: number;
  /** Cor dos efeitos em pixels (do rastro do golpe também: swipe-great, em scripts/art/flashes.mjs) */
  heat: 'fire' | 'tide';
  /** Do que o corpo e a defesa são feitos (som do golpe) */
  matter: Matter;
  guard: Matter;
}

type SpecterAttack = 'volley' | 'ring' | 'blink';
type KnightAttack = 'slash' | 'leap' | 'wave';
/** Salto do guerreiro: altura máxima e mínima (px) e velocidade lateral máxima */
const LEAP_HEIGHT = 160;
const LEAP_MIN = 40;
const LEAP_MAX_VX = 560;

/**
 * Chefe com 3 formas, cada uma com barra de vida cheia: a forma 1 é a do chefe (subclasse, `thinkBase`);
 * ao zerar a vida ele se transforma (espectro → guerreiro). Só morre de verdade na forma 3.
 */
export abstract class FormBoss extends Enemy {
  protected instakillImmune = true;
  protected painGap = 1100;
  protected awake = false;
  protected busy = false;
  protected cooldown = 1500;
  protected arena: Area | null = null;
  protected minions: Enemy[] = [];
  /** 1 = forma original, 2 = espectro, 3 = guerreiro */
  protected form = 1;
  private transforming = false;
  private lastForm: string | null = null;
  private leaping = false;
  private airTime = 0;
  private diving = false;
  /** Tempo (ms) que ainda fica parado rugindo antes de voltar a andar (forma 1) */
  protected held = 0;

  protected abstract readonly bossName: string;
  protected abstract readonly specter: SpecterForm;
  protected abstract readonly knight: KnightForm;

  constructor(scene: Phaser.Scene, x: number, y: number, kind: MonsterKind, ctx: EnemyContext) {
    super(scene, x, y, kind, ctx);
  }

  /** Começa a luta (o gatilho da arena chama) */
  wake(arena: Area) {
    if (this.awake) return;
    this.awake = true;
    this.arena = arena;
    this.onWake();
    this.updateHud();
  }

  protected onWake() {}
  /** IA da forma 1 */
  protected abstract thinkBase(time: number, delta: number): void;
  /** Vida mudou na forma 1 (sub-fases do chefe original) */
  protected onBaseDamaged() {}
  /** Interrompe o que a forma 1 estiver fazendo (investida, redemoinho...) */
  protected resetBase() {}
  /** Cor da forma 1 */
  protected baseTint() {
    super.restoreTint();
  }

  /** Ruge e, se não estava atacando, para no lugar para isso (forma 1) */
  protected bellow(pose: string) {
    this.scene.cameras.main.shake(600, 0.01);
    this.cry('alert');
    duckMusic(0.4, 1.6);
    if (this.busy) return;
    this.play(pose);
    this.held = 900;
  }

  protected think(time: number, delta: number) {
    this.held -= delta;
    if (this.transforming && this.form === 3) this.comeDown();
    if (!this.awake || this.transforming) return;
    if (this.form === 1) this.thinkBase(time, delta);
    else if (this.form === 2) this.thinkSpecter(time, delta);
    else this.thinkKnight(delta);
  }

  takeHit(hit: Hit) {
    if (!this.awake || this.dead || this.transforming) return false; // dormindo ou se transformando: não leva dano
    if (this.form === 3) hit = this.knightDefense(hit);
    const died = super.takeHit(hit);
    if (this.dead) return died;
    this.updateHud();
    if (this.form === 1) this.onBaseDamaged();
    return false;
  }

  /** Só clareia: um corpo deste tamanho todo branco a cada tiro cega */
  protected override flash() {
    this.setTint(0x6a625a).setTintMode(Phaser.TintModes.ADD);
  }

  protected restoreTint() {
    if (this.form === 1) return this.baseTint();
    const f = this.form === 2 ? this.specter : this.knight;
    this.setTint(f.tint).setTintMode(Phaser.TintModes.MULTIPLY);
  }

  /** Vida zerou: forma 1 e 2 se transformam; a 3 morre */
  protected die() {
    if (this.form < 3) return this.transform();
    this.cleanup();
    this.scene.registry.set(HUD_BOSS, null);
    this.scene.cameras.main.shake(900, 0.016);
    super.die();
  }

  private cleanup() {
    this.resetBase();
    this.leaping = this.diving = false;
    for (const m of this.minions) if (m.alive) m.takeHit({ damage: 0, instakill: true, kx: 0, ky: 0, attacker: null, weapon: 'contact' });
    this.minions = [];
  }

  // ---------- transformação ----------
  private transform() {
    this.cleanup();
    this.transforming = true;
    this.busy = false;
    this.hp = 1;
    this.body.setVelocity(0, 0);
    this.anims.stop();
    const next = (this.form + 1) as 2 | 3;
    const f = next === 2 ? this.specter : this.knight;
    const c = this.body.center;
    this.ctx.combat.show({ k: 'gibs', x: Math.round(c.x), y: Math.round(c.y), n: 18, c: this.blood });
    this.scene.cameras.main.shake(900, 0.014);
    this.cry('die');
    duckMusic(0.3, 2);
    this.shock(200, f.heat, 520);
    // Cópia do corpo atual: vira os restos (forma 1) ou, em duas metades, o manto rasgado (forma 2)
    const copy = (depth: number) => {
      const image = this.scene.add
        .image(this.x, this.y, this.texture.key, this.frame.name)
        .setOrigin(this.originX, this.originY)
        .setFlipX(this.flipX)
        .setDepth(this.depth + depth);
      lightingOf(this.scene)?.shade?.(image);
      return image;
    };
    const startX = this.x;
    const startY = this.y;
    const tweens = this.scene.tweens;
    if (next === 2) {
      // O corpo desaba e escurece; o fantasma sobe dos restos
      const old = copy(-0.5).setTint(0x402226);
      tweens.add({ targets: old, scaleY: 0.35, duration: 500, ease: 'Quad.in' });
      tweens.add({ targets: old, alpha: 0, delay: 2600, duration: 900, onComplete: () => old.destroy() });
      this.mist(startX, startY - 20, f.color, 1500);
    } else {
      // O manto do fantasma se rasga ao meio e as metades voam
      const [w, h] = BOSS_FORM_FRAMES[this.specter.anim];
      for (const side of [-1, 1]) {
        const half = copy(1).setAlpha(0.9);
        // Metade esquerda ou direita da imagem (o recorte é no quadro, sem o espelhamento)
        const left = (side < 0) !== this.flipX;
        half.setCrop(left ? 0 : w / 2, 0, w / 2, h);
        tweens.add({
          targets: half,
          delay: 550,
          x: startX + side * 70,
          y: startY + 30,
          angle: side * 40,
          alpha: 0,
          duration: 750,
          ease: 'Quad.out',
          onComplete: () => half.destroy(),
        });
      }
      this.scene.time.delayedCall(550, () => this.active && this.shreds(startX, startY - 60));
    }
    this.setAlpha(0);
    this.scene.time.delayedCall(next === 2 ? 450 : 550, () => {
      if (!this.active) return;
      this.form = next;
      this.setForm();
      this.emit(FORM, next);
      if (next === 2) {
        // Sobe de dentro dos restos, de transparente a visível
        this.setPosition(startX, startY + 30).setAlpha(0);
        this.body.reset(startX, startY + 30);
        tweens.add({ targets: this, y: startY - 50, alpha: 0.85, duration: 1100, ease: 'Sine.out' });
      } else {
        // Aparece de uma vez, branco, e volta à cor
        this.setAlpha(1).setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        this.scene.time.delayedCall(140, () => this.active && this.restoreTint());
        this.scene.cameras.main.shake(400, 0.018);
      }
      this.shock(260, f.heat, 460);
      play('slam.2', this);
      this.cry('alert');
      // A barra enche de novo
      const max = Math.round(f.hp * Enemy.hpMult);
      this.maxHp = max;
      const st = { hp: 1 };
      this.scene.tweens.add({
        targets: st,
        hp: max,
        duration: 1150, // até o fantasma terminar de subir
        onUpdate: () => {
          this.hp = Math.round(st.hp);
          this.updateHud();
        },
        onComplete: () => {
          this.hp = max;
          this.updateHud();
          this.transforming = false;
          this.cooldown = 700;
        },
      });
    });
  }

  /** Onda de choque em volta do corpo (troca de forma) */
  private shock(r: number, heat: Heat, life: number) {
    const fx = fxOf(this.scene);
    if (!fx) return;
    const { x, y } = this.body.center;
    shockRing(fx, x, y, r, heat, life, r * 0.3);
    fx.sparks(x, y, heat, 26, { speed: [140, 460], life: [300, 800] });
  }

  /** Névoa que sobe (o fantasma saindo dos restos) */
  private mist(x: number, y: number, color: number, ms: number) {
    const fx = fxOf(this.scene);
    this.scene.time.addEvent({
      delay: 45,
      repeat: Math.floor(ms / 45),
      callback: () => {
        fx?.puff(Math.random() < 0.35 ? 'm' : 'p', 'dust', x + between(-44, 44), y + between(-4, 10), {
          depth: this.depth + 1, tint: color, alpha: 0.75, vx: between(-18, 18), vy: between(-100, -40),
        });
        fx?.pixels.mote({ kind: 'mote', heat: this.specter.heat, x: x + between(-40, 40), y, vx: between(-20, 20), vy: between(-130, -50), life: between(500, 1000), size: Math.random() < 0.3 ? 2 : 1 });
      },
    });
  }

  /** Farrapos do manto voando (o guerreiro rasgando o fantasma) */
  private shreds(x: number, y: number) {
    const fx = fxOf(this.scene);
    for (let i = 0; i < 46; i++) {
      const a = between(0, Math.PI * 2);
      const v = between(110, 330);
      fx?.pixels.mote({
        kind: 'chip', colors: i % 3 ? [this.specter.color, 0x2e2438] : [this.specter.tint, this.specter.color], size: Phaser.Math.Between(2, 4),
        x: x + between(-20, 20), y: y + between(-30, 30), vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity: 260, drag: 1.4, bounce: 0.1, life: between(900, 1900),
      });
    }
  }

  private setForm() {
    const f = this.form === 2 ? this.specter : this.knight;
    this.voice = f.anim;
    this.matter = this.form === 2 ? 'mist' : this.knight.matter;
    this.pose(this.form === 2 ? 'float' : 'fall');
    this.setAlpha(this.form === 2 ? 0.85 : 1);
    this.fit(BOSS_FORM_FRAMES[f.anim], f.body);
    this.body.setAllowGravity(this.form !== 2);
    this.contactDamage = f.damage;
    this.restoreTint();
  }

  /** Animação da forma 2 ou 3 */
  private pose(name: string) {
    const { anim } = this.form === 2 ? this.specter : this.knight;
    this.play(`${anim}-${name}`, true);
  }

  /** O guerreiro nasce onde estava o fantasma: cai, bate no chão e ruge enquanto a barra enche */
  private comeDown() {
    const { anim } = this.knight;
    if (!this.onFloor || this.anims.getName() !== `${anim}-fall`) return;
    this.pose('land');
    this.chain(`${anim}-roar`);
    this.thud();
  }
  /** Peso caindo: treme, levanta poeira dos dois lados */
  private thud() {
    this.scene.cameras.main.shake(350, 0.014);
    play('slam.2', this);
    const fx = fxOf(this.scene);
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      fx?.puff(i < 2 ? 'm' : 'p', 'dust', this.x + side * between(20, 60), this.y - between(4, 14), { vx: side * between(30, 90), vy: -between(8, 26), delay: i * 20 });
    }
  }

  /** Grupo de física: o espectro continua sem gravidade */
  override afterGroup() {
    if (this.form === 2) this.body.setAllowGravity(false);
  }

  private updateHud() {
    const name = this.form === 1 ? this.bossName : this.form === 2 ? this.specter.name : this.knight.name;
    this.scene.registry.set(HUD_BOSS, { name, hp: Math.max(0, Math.ceil(this.hp)), max: this.maxHp } satisfies HudBoss);
  }

  /** Escolhe um ataque diferente do último */
  private pickFrom<T extends string>(options: T[]): T {
    const fresh = options.filter((a) => a !== this.lastForm);
    const pick = fresh[Math.floor(Math.random() * fresh.length)];
    this.lastForm = pick;
    return pick;
  }

  // ---------- forma 2: espectro ----------
  private thinkSpecter(time: number, delta: number) {
    const s = this.specter;
    const p = this.player;
    if (this.diving) return;
    if (this.busy) {
      this.body.setVelocity(this.body.velocity.x * 0.9, this.body.velocity.y * 0.9);
      return;
    }
    this.face();
    // Paira de lado e por cima do jogador, dentro da arena
    const side = this.x < p.x ? -1 : 1;
    const [tx, ty] = this.inArena(p.x + side * 220, p.y - 130 + Math.sin(time / 380) * 14);
    const dx = tx - this.x;
    const dy = ty - this.y;
    const len = Math.hypot(dx, dy) || 1;
    const v = Math.min(220, len * 2.5);
    this.body.setVelocity((dx / len) * v, (dy / len) * v);
    this.cooldown -= delta;
    if (this.cooldown <= 0 && !p.dead) this.specterAttack(this.pickFrom<SpecterAttack>(['volley', 'ring', 'blink']), s);
  }

  /** Ponto (x, y-pés) preso dentro da arena */
  private inArena(x: number, y: number): [number, number] {
    const a = this.arena;
    if (!a) return [x, y];
    const halfW = this.body.width / 2 + 8;
    return [Phaser.Math.Clamp(x, a.x + halfW, a.x + a.w - halfW), Phaser.Math.Clamp(y, a.y + this.body.height + 16, a.y + a.h - 8)];
  }

  private get mouth() {
    return { x: this.x + this.dir * 20, y: this.y - this.body.height * 0.7 };
  }

  private specterAttack(kind: SpecterAttack, s: SpecterForm) {
    this.busy = true;
    this.cry('windup');
    const t = this.scene.time;
    const done = (rest: number) =>
      t.delayedCall(rest, () => {
        if (this.dead || this.form !== 2) return;
        this.busy = false;
        this.diving = false;
        this.contactDamage = s.damage;
        this.cooldown = 900;
        this.pose('float');
        this.restoreTint();
      });
    switch (kind) {
      // Duas rajadas em leque, miradas no jogador
      case 'volley': {
        this.pose('gather');
        const fire = () => {
          if (this.dead || this.form !== 2 || this.player.dead) return;
          this.play(`${s.anim}-cast`);
          const m = this.mouth;
          const base = Phaser.Math.Angle.Between(m.x, m.y, this.player.body.center.x, this.player.body.center.y);
          for (let i = -2; i <= 2; i++) this.ctx.combat.launch(this, s.shot, m.x, m.y, base + Phaser.Math.DegToRad(i * 11));
          this.cry('attack');
        };
        t.delayedCall(550, fire);
        t.delayedCall(1000, fire);
        done(1400);
        break;
      }
      // Anel de tiros em volta (o segundo, girado, fecha os buracos do primeiro)
      case 'ring': {
        this.pose('gather');
        const c = () => this.body.center;
        fxOf(this.scene)?.ripple(c().x, c().y, 90, s.heat, 600);
        const burst = (off: number) => {
          if (this.dead || this.form !== 2) return;
          this.play(`${s.anim}-cast`);
          for (let i = 0; i < 12; i++) this.ctx.combat.launch(this, s.ringShot, c().x, c().y, off + (i * Math.PI * 2) / 12);
          this.cry('attack');
        };
        t.delayedCall(650, () => burst(0));
        t.delayedCall(1150, () => burst(Math.PI / 12));
        done(1500);
        break;
      }
      // Some, reaparece do outro lado e mergulha no jogador
      case 'blink': {
        this.body.setVelocity(0, 0);
        this.scene.tweens.add({ targets: this, alpha: 0, duration: 260 });
        t.delayedCall(300, () => {
          if (this.dead || this.form !== 2) return;
          const p = this.player;
          const side = this.x < p.x ? 1 : -1; // do outro lado
          const [x, y] = this.inArena(p.x + side * 240, p.y - 150);
          this.setPosition(x, y);
          this.body.reset(x, y);
          this.face();
          this.scene.tweens.add({ targets: this, alpha: 0.85, duration: 260 });
          this.pose('gather');
          t.delayedCall(550, () => {
            if (this.dead || this.form !== 2) return;
            this.pose('dive');
            this.diving = true;
            this.contactDamage = Math.round(s.damage * 1.3);
            const a = Phaser.Math.Angle.Between(this.x, this.y, p.x, p.y + 10);
            this.body.setVelocity(Math.cos(a) * 560, Math.sin(a) * 560);
            this.cry('attack');
          });
        });
        done(1700);
        break;
      }
    }
  }

  // ---------- forma 3: guerreiro ----------
  private knightDefense(hit: Hit): Hit {
    const k = this.knight;
    if (k.weakTo && hit.weapon === k.weakTo.weapon) return { ...hit, damage: hit.damage * k.weakTo.mult };
    const fromFront = hit.kx !== 0 && Math.sign(hit.kx) === -this.dir;
    if (fromFront && !hit.splash && !hit.instakill && !this.busy) {
      this.ctx.combat.show({ k: 'spark', x: Math.round(this.x + this.dir * 30), y: Math.round(this.y - this.body.height * 0.55), snd: k.guard });
      return { ...hit, damage: hit.damage * k.block, kx: hit.kx * 0.2 };
    }
    return hit;
  }

  private thinkKnight(delta: number) {
    const k = this.knight;
    if (this.leaping) {
      this.airTime += delta;
      this.pose(this.body.velocity.y < 0 ? 'leap' : 'fall');
      if (this.airTime > 200 && this.onFloor) this.land();
      return;
    }
    if (this.busy) return;
    this.face();
    const dist = Math.abs(this.player.x - this.x);
    this.cooldown -= delta;
    if (this.cooldown <= 0 && !this.player.dead) {
      // De perto o golpe é mais provável; de longe, salto ou onda
      const near = dist < k.reach * 1.6;
      return this.knightAttack(this.pickFrom<KnightAttack>(near ? ['slash', 'slash', 'leap', 'wave'] : ['leap', 'wave', 'slash']), k);
    }
    const walk = dist > k.reach * 0.7 && !this.hitWall;
    this.body.setVelocityX(walk ? this.dir * k.speed : 0);
    this.pose(walk ? 'walk' : 'guard');
  }

  /**
   * Altura livre para o salto (px acima da cabeça, até `LEAP_HEIGHT`) ao longo do caminho até o alvo: o corpo grande do
   * chefe não pode atravessar vigas nem teto por baixo (parecia entrar no chão da plataforma).
   */
  private leapRoom(dx: number) {
    const ground = this.ctx.ground;
    const b = this.body;
    let room = LEAP_HEIGHT;
    for (let i = 0; i <= 6; i++) {
      const cx = b.center.x + (dx * i) / 6;
      for (const ox of [-b.width / 2 + 1, 0, b.width / 2 - 1])
        for (let d = 0; d < room; d += 4)
          if (ground.getTileAtWorldXY(cx + ox, b.top - d - 1)?.collides) {
            room = d;
            break;
          }
    }
    return room;
  }

  private knightAttack(kind: KnightAttack, k: KnightForm) {
    // Sem espaço em cima (viga logo acima), o salto vira o golpe no chão
    if (kind === 'leap' && this.leapRoom(Phaser.Math.Clamp(this.player.x - this.x, -420, 420)) < LEAP_MIN) kind = 'wave';
    this.busy = true;
    this.body.setVelocityX(0);
    const t = this.scene.time;
    const done = (rest: number) =>
      t.delayedCall(rest, () => {
        if (this.dead) return;
        this.busy = false;
        this.cooldown = 650;
        this.body.setVelocityX(0);
      });
    switch (kind) {
      // Avança até o jogador e dá um golpe largo (dois, às vezes)
      case 'slash': {
        const swing = (n: number) => {
          this.pose('windup');
          this.cry('windup');
          t.delayedCall(420, () => {
            if (this.dead) return;
            this.pose('slash');
            this.face();
            this.body.setVelocityX(this.dir * 320);
            fxOf(this.scene)?.play(`swipe-great-${k.heat}`, 0, 0, { angle: this.dir > 0 ? 0 : Math.PI, follow: () => ({ x: this.x - this.dir * 6, y: this.y - 54 }) });
            this.cry('attack');
            this.scene.cameras.main.shake(150, 0.006);
            const p = this.player;
            const ahead = (p.x - this.x) * this.dir;
            if (!p.dead && ahead > -16 && ahead <= k.reach && Math.abs(p.body.center.y - this.body.center.y) < this.body.height * 0.7) {
              p.takeHit({ damage: k.slashDamage, kx: this.dir * 520, ky: -380, attacker: null, weapon: 'contact' });
            }
            t.delayedCall(260, () => !this.dead && this.body.setVelocityX(0));
            if (n > 1) t.delayedCall(420, () => !this.dead && swing(n - 1));
          });
        };
        const n = Math.random() < 0.5 ? 2 : 1;
        swing(n);
        done(n * 840 + 300);
        break;
      }
      // Agacha, salta onde o jogador está e solta ondas para os dois lados ao cair
      case 'leap': {
        this.pose('windup');
        this.cry('windup');
        t.delayedCall(380, () => {
          if (this.dead) return;
          const dx = Phaser.Math.Clamp(this.player.x - this.x, -420, 420);
          // Altura do salto limitada pelo que há em cima: a cabeça para alguns px antes da viga/teto
          const h = Math.max(LEAP_MIN, this.leapRoom(dx) - 6);
          const g = this.scene.physics.world.gravity.y;
          const vy = Math.sqrt(2 * g * h);
          const vx = Phaser.Math.Clamp(dx / ((2 * vy) / g), -LEAP_MAX_VX, LEAP_MAX_VX);
          this.leaping = true;
          this.airTime = 0;
          this.body.setVelocity(vx, -vy);
          play('stomp.2', this);
        });
        break;
      }
      // Golpe no chão: uma onda corre para a frente (e outra, atrasada)
      case 'wave': {
        this.pose('windup');
        this.cry('windup');
        t.delayedCall(450, () => {
          if (this.dead) return;
          this.pose('wave');
          this.scene.cameras.main.shake(250, 0.01);
          this.cry('attack');
          play('slam.1', this);
          const y = this.y - 13;
          this.ctx.combat.launch(this, k.wave, this.x + this.dir * 50, y, this.dir > 0 ? 0 : Math.PI);
          t.delayedCall(500, () => !this.dead && this.ctx.combat.launch(this, k.wave, this.x + this.dir * 50, y, this.dir > 0 ? 0 : Math.PI));
        });
        done(1200);
        break;
      }
    }
  }

  private land() {
    this.leaping = false;
    this.body.setVelocityX(0);
    this.pose('land');
    this.thud();
    const y = this.y - 13;
    this.ctx.combat.launch(this, this.knight.wave, this.x + 50, y, 0);
    this.ctx.combat.launch(this, this.knight.wave, this.x - 50, y, Math.PI);
    this.scene.time.delayedCall(500, () => {
      if (this.dead) return;
      this.busy = false;
      this.cooldown = 700;
    });
  }
}
