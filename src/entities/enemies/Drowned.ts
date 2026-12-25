import Phaser from 'phaser';
import { EEL_BODY, MONSTER_FRAMES, monsterTexture } from '../../art/sprites';
import type { Hit } from '../../combat/types';
import { MONSTER_ATTACKS, MONSTERS } from '../../data/monsters';
import { play } from '../../systems/Audio';
import { fxOf, heatColor } from '../../systems/Fx';
import { lightingOf } from '../../systems/Lighting';
import { during, Scripts, type Script } from '../../systems/Script';
import { AimLine } from './aimLine';
import { Enemy, TELL_MS, type EnemyContext } from './Enemy';
import { Hunter } from './Hunter';
import { Walker } from './Walker';

// Monstros do Ato 2 (Cidade afogada). Cada um tem um jeito próprio, diferente dos do Ato 1:
// agarrar e prender, casca que fecha, descarga em área, emboscada, torreta, grito que empurra e isca na escuridão.
// Desenhos: scripts/art/drowned.mjs. Todo golpe de perto brilha (`warn`) `TELL_MS` antes de acertar: é a deixa para aparar.

const { FloatBetween: between } = Phaser.Math;

/** Descansando ou sem a vez, encosta até aqui (px) e encara */
const PRESS = 78;

/** Golpe de perto de quem anda e nada: ergue-se, brilha, avança e acerta */
abstract class Grappler extends Walker {
  protected override swims = true;

  /** Prepara por `windup` ms; o brilho sai em `at` (à frente e acima dos pés) */
  protected *rear(windup: number, at: readonly [number, number]): Script {
    this.face();
    this.cry('windup');
    yield* during(this.ready(windup) - TELL_MS, (_k, dt) => {
      this.halt(dt);
      this.face();
    });
    this.warn(...at);
    yield* during(TELL_MS, (_k, dt) => this.halt(dt));
  }

  /** Avança por `ms` na direção do jogador (na água, em linha reta até ele) tentando acertar; devolve pelo `onHit` */
  protected *thrust(ms: number, speed: number, damage: number, reach: number, high: number, onHit?: () => void): Script {
    const { body, player } = this;
    const c = body.center;
    const rise = this.afloat ? Phaser.Math.Clamp((player.body.center.y - c.y) / 60, -1, 1) : 0;
    let hit = false;
    yield* during(ms, () => {
      const blocked = !this.afloat && (this.edgeAhead || this.wardAhead);
      body.setVelocityX(blocked ? 0 : this.dir * speed);
      if (this.afloat) body.setVelocityY(rise * speed * 0.6);
      if (hit || !this.blow(damage, reach, { high, low: this.afloat ? -40 : -12 })) return;
      hit = true;
      onHit?.();
    });
    body.setVelocityX(0);
    if (this.afloat) body.setVelocityY(0);
  }
}

/** Afogado: corre ou nada até o jogador e o agarra, de perto ou num bote: o golpe prende (deixa lento) por um tempo. */
export class Drowned extends Grappler {
  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'drowned', ctx);
    this.play('drowned-walk');
  }

  protected override interrupted() {
    super.interrupted();
    this.play('drowned-daze', true);
  }

  protected stare(delta: number) {
    this.halt(delta);
    this.play('drowned-idle', true);
  }

  protected live(_t: number, delta: number) {
    const s = MONSTERS.drowned;
    if (!this.tracking) this.prowl(delta, s.speed, s.rush * 0.8);
    else {
      const { dx, above } = this.gap;
      const level = this.sees && Math.abs(above) < 48;
      const mine = level && dx < s.leapRange && this.rest <= 0 && this.bites(150) && this.turn('strike');
      if (mine && (this.steady || this.afloat) && dx < s.reach + 24) return this.moves.run(this.grab());
      if (mine && this.steady && !this.afloat && dx > 100) return this.moves.run(this.leap());
      if (level && dx < (mine ? 40 : PRESS) && !this.afloat) {
        this.halt(delta);
        this.face();
      } else this.stalk(s.rush * this.pace, delta);
    }
    if (!this.onFloor || this.afloat) this.play('drowned-leap', true);
    else if (Math.abs(this.body.velocity.x) > 6) this.stride('drowned-walk', 55);
    else this.play('drowned-idle', true);
  }

  private *grab(): Script {
    const s = MONSTERS.drowned;
    this.play('drowned-windup');
    yield* this.rear(s.windup, [2, 66]);
    this.play('drowned-grab');
    this.cry('attack');
    yield* this.thrust(160, s.stride, s.grab, s.reach, 60, () => this.player.slow(s.slow));
    yield 180;
    this.spent(s.rest);
  }

  /** Atira-se de braços abertos; errando, agarra de onde caiu */
  private *leap(): Script {
    const s = MONSTERS.drowned;
    this.play('drowned-windup');
    yield* this.rear(s.windup, [2, 66]);
    const to = this.ctx.pack.lead(500, 0.7);
    if (!this.pounce({ x: to.x, y: this.player.y }, 58, s.leap)) return this.spent([150, 400]);
    this.play('drowned-leap');
    this.cry('attack');
    let caught = false;
    let aloft = 0;
    yield* during(1200, () => {
      caught ||= this.blow(s.grab, 26, { behind: 18, high: 60 });
      return !caught && !(++aloft > 4 && this.grounded);
    });
    if (caught) this.player.slow(s.slow);
    this.body.setVelocityX(0);
    yield* this.landing();
    if (caught || this.playerGone || this.gap.dx > s.reach + 20 || Math.abs(this.gap.above) > 48) return this.spent(s.rest);
    yield* this.grab();
  }
}

/**
 * Caranguejo-sino: anda protegido pelo sino (quase não leva dano) e corre fechado até o jogador; só abre para a pinçada, e
 * então fica exposto. Sem ter como chegar, senta no chão e espera.
 */
export class BellCrab extends Walker {
  private open = false;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'crab', ctx);
    this.play('crab-walk');
  }

  override takeHit(hit: Hit) {
    // Fechado, o sino segura quase tudo (explosão e malho passam inteiros)
    if (!this.open && !this.harmless && !hit.splash && !hit.instakill && !hit.crush) {
      hit = { ...hit, damage: Math.max(1, Math.round(hit.damage * MONSTERS.crab.closedMult)) };
      this.ctx.combat.show({ k: 'spark', x: Math.round(this.x), y: Math.round(this.y - 26), snd: 'bronze' });
    }
    return super.takeHit(hit);
  }

  /** Aparado, o sino vira e ele fica de barriga para fora */
  protected override interrupted() {
    super.interrupted();
    this.contactDamage = MONSTERS.crab.damage;
    this.open = true;
    this.play('crab-bare', true);
  }

  protected stare(delta: number) {
    this.halt(delta);
    this.play('crab-shut', true);
  }

  protected live(_t: number, delta: number) {
    const s = MONSTERS.crab;
    this.open = false;
    let sitting = false;
    if (!this.tracking) this.prowl(delta, s.speed, s.rush);
    else {
      const { dx, above } = this.gap;
      const level = this.sees && Math.abs(above) < 44;
      const mine = level && dx < s.chargeRange && this.rest <= 0 && this.bites(100) && this.turn('strike');
      if (mine && this.steady) {
        if (dx < s.reach + 14) return this.moves.run(this.snap());
        const side = this.player.x > this.x ? 1 : -1;
        if (dx > 100 && this.ctx.pack.nav.runway(this.instinct.build, this.footing, side, dx) >= dx - 40) return this.moves.run(this.dash());
      }
      // Descansando perto dele, ou sem caminho: fecha-se e espera
      sitting = level && dx < PRESS && !mine;
      if (sitting) {
        this.halt(delta);
        this.face();
      } else sitting = this.stalk(s.rush * this.pace, delta) === 'stuck' && Math.abs(this.body.velocity.x) < 6;
    }
    if (!this.onFloor || (sitting && Math.abs(this.body.velocity.x) < 6)) this.play('crab-shut', true);
    else this.stride('crab-walk', 95);
  }

  /** Corre fechado, de sino na frente, e emenda a pinçada */
  private *dash(): Script {
    const s = MONSTERS.crab;
    this.body.setVelocityX(0);
    this.face();
    this.play('crab-shut');
    this.warn(14, 40, 'gold', 10);
    yield TELL_MS;
    this.play('crab-walk');
    this.anims.timeScale = 2.4;
    this.cry('alert');
    yield* during(900, () => {
      const ahead = (this.player.x - this.x) * this.dir;
      this.body.setVelocityX(this.dir * s.charge);
      return !this.hitWall && !this.edgeAhead && !this.wardAhead && ahead > s.reach - 10;
    });
    this.body.setVelocityX(0);
    yield* this.snap();
  }

  private *snap(): Script {
    const s = MONSTERS.crab;
    this.open = true;
    this.body.setVelocityX(0);
    this.face();
    this.play('crab-open');
    this.cry('windup');
    yield this.ready(s.windup) - TELL_MS;
    this.warn(20, 40, 'coral', 11);
    yield TELL_MS;
    this.play('crab-snap');
    this.chain('crab-bare');
    this.cry('attack');
    yield* during(110, () => !this.blow(s.snap, s.reach, { high: 50 }));
    // Fica aberto um tempo depois do golpe: a hora de acertar
    yield s.open;
    this.open = false;
    this.spent(s.rest);
  }
}

/** Água-viva: flutua até o jogador; perto, acende e solta uma descarga em volta. As outras esperam a vez, espalhadas. */
export class Jelly extends Hunter {
  override floats = true;
  private charging = false;
  /** Lado e altura em que prefere rondar: cada uma tem o seu */
  private readonly berth = { x: between(-46, 46), y: between(-34, 10) };

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y - 40, 'jelly', ctx);
    this.body.setAllowGravity(false);
    this.play('jelly-float');
    // Brilha no escuro, e bem mais quando carrega
    lightingOf(scene)?.follow(this, () => (!this.active || this.dead ? 0 : this.charging ? 40 : 22), 16, heatColor('tide'));
  }

  override afterGroup() {
    this.body.setAllowGravity(false);
  }

  protected override interrupted() {
    this.charging = false;
    this.play('jelly-float', true);
  }

  protected stare(delta: number) {
    this.hover(delta);
  }

  protected live(time: number, delta: number) {
    const s = MONSTERS.jelly;
    if (!this.tracking) return this.roam(time, delta, s.speed);
    const c = this.player.body.center;
    const resting = this.rest > 0;
    // Depois da descarga, dá a volta por cima dele
    const above = resting ? -78 : 0;
    this.glide({ x: c.x + this.berth.x * (resting ? 1.6 : 1), y: c.y + this.berth.y + above + Math.sin(time / 500) * 14 }, s.rush * this.pace, delta);
    this.face();
    if (!resting && this.sees && Math.hypot(c.x - this.x, c.y - (this.y - 16)) < s.range && this.bites(250) && this.turn('strike'))
      this.moves.run(this.discharge());
  }

  private *discharge(): Script {
    const s = MONSTERS.jelly;
    this.charging = true;
    this.play('jelly-charge');
    play('buildup', this);
    // Ainda deriva um pouco para cima dele enquanto acende
    yield* during(this.ready(s.windup) - TELL_MS, (_k, dt) => void this.glide(this.player.body.center, s.speed, dt));
    this.warn(0, 18, 'tide', 14);
    yield* during(TELL_MS, (_k, dt) => this.hover(dt));
    this.charging = false;
    this.play('jelly-float');
    const [cx, cy] = [this.x, this.y - 18];
    fxOf(this.scene)?.discharge(cx, cy, s.radius, 'tide');
    play('discharge', this);
    const p = this.player;
    if (!this.playerGone && Math.hypot(p.x - cx, p.body.center.y - cy) < s.radius) p.contactHit(cx, s.pulse, this);
    yield 200;
    this.spent(s.rest);
  }
}

/** Desenho da Enguia: meia toca (o corpo sai de dentro dela), pescoço atrás do meio da cabeça e o meio do corpo no ar */
const DEN_HALF = 15;
const NECK = 9;
const EEL_MID = 7;

/**
 * Enguia: escondida numa manilha quebrada (não leva tiro); os olhos acendem e ela dá o bote em quem vai passar na frente.
 * Quem leva tiro é a cabeça (este sprite); a toca e o corpo que ondula entre as duas são desenhos à parte.
 */
export class Eel extends Enemy {
  private readonly moves = new Scripts();
  private rest = 0;
  private hidden = true;
  private limp = 0;
  /** Aparada, volta para a toca sem morder ninguém */
  private beaten = false;
  private readonly den: Phaser.GameObjects.Sprite;
  private readonly coils: Phaser.GameObjects.Image[];

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y - 4, 'eel', ctx);
    this.body.setAllowGravity(false);
    this.play('eel-lunge').setVisible(false);
    const slice = (_: unknown, i: number) =>
      scene.add.image(x, y, 'monster-eelbody', EEL_BODY.slices - 1 - i).setOrigin(0.5, EEL_BODY.mid / EEL_BODY.height).setDepth(this.depth - 0.1).setVisible(false);
    this.coils = Array.from({ length: EEL_BODY.slices }, slice);
    const [, h, feet] = MONSTER_FRAMES.eel;
    this.den = scene.add.sprite(x, y, monsterTexture('eel')).setOrigin(0.5, feet / h).setDepth(this.depth + 0.1).setFlipX(x % 64 < 32);
    this.den.play({ key: 'eel-hidden', startFrame: Math.round(x / 32) % 6 });
    lightingOf(scene)?.shade?.(...this.coils, this.den);
    // Depois da física, para o corpo não ficar para trás da cabeça
    const { POST_UPDATE } = Phaser.Scenes.Events;
    scene.events.on(POST_UPDATE, this.uncoil, this);
    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.events.off(POST_UPDATE, this.uncoil, this);
      for (const c of this.coils) c.destroy();
    });
  }

  /** Estica o corpo da toca até a cabeça: preso nas duas pontas, ondulando no meio */
  private uncoil() {
    const long = (this.x - this.homeX) * this.dir - NECK - DEN_HALF;
    const t = this.scene.time.now / 90;
    this.coils.forEach((c, i) => {
      const at = i * EEL_BODY.width; // distância do pescoço
      const shown = !this.hidden && at < long;
      c.setVisible(shown);
      if (!shown) return;
      const sway = Math.sin(t + at / 17) * 4 * Math.min(1, at / 40, (long - at) / 40);
      c.setPosition(this.x - this.dir * (NECK + at), this.y - EEL_MID + Math.round(sway)).setFlipX(this.dir < 0);
      c.setAlpha(this.alpha).setTint(this.tintTopLeft).setTintMode(this.tintMode);
    });
  }

  protected override die() {
    super.die();
    this.den.play('eel-empty');
  }

  override afterGroup() {
    this.body.setAllowGravity(false);
  }

  /** Escondida: tiros passam e não machuca no contato */
  override get alive() {
    return !this.dead && !this.hidden;
  }

  override get attacking() {
    return this.moves.busy && !this.hidden && this.limp <= 0;
  }
  override get harmless() {
    return super.harmless || this.beaten;
  }
  /** Fica estirada no chão por um tempo antes de se recolher */
  override stagger(ms: number) {
    if (this.hidden) return;
    this.limp = ms;
    this.beaten = true;
    this.body.setVelocityX(0);
    this.play('eel-back');
    this.moves.run(this.retreat());
  }

  protected think(_t: number, delta: number) {
    const s = MONSTERS.eel;
    this.moves.update(delta);
    if (this.moves.busy) return;
    this.body.setVelocity(0, 0);
    this.rest -= delta;
    if (this.rest > 0 || this.playerGone) return;
    // Conta para onde ele vai enquanto ela se prepara
    const p = this.ctx.pack.lead(this.ready(s.windup), 0.8);
    const dx = p.x - this.x;
    if (Math.abs(dx) < s.range && Math.abs(p.y - this.y) < 48 && this.ctx.pack.nav.clear(this.x, this.y - 8, p.x, p.y))
      this.moves.run(this.ambush(dx > 0 ? 1 : -1));
  }

  private *ambush(dir: 1 | -1): Script {
    const s = MONSTERS.eel;
    this.dir = dir;
    this.cry('windup');
    this.warn(16, 8, 'coral', 10);
    yield this.ready(s.windup);
    this.hidden = false;
    this.setVisible(true).play('eel-lunge');
    this.den.play('eel-empty');
    this.cry('attack');
    yield* during(s.out, () => void this.body.setVelocityX(this.hitWall ? 0 : dir * s.lunge));
    this.play('eel-back');
    yield* this.retreat();
  }

  private *retreat(): Script {
    const s = MONSTERS.eel;
    yield* during(this.limp, () => void this.body.setVelocityX(0));
    this.limp = 0;
    yield () => {
      const back = this.homeX - this.x;
      if (Math.abs(back) < 8) return true;
      this.body.setVelocityX(Math.sign(back) * s.lunge * 0.5);
      return false;
    };
    this.body.reset(this.homeX, this.y);
    this.hidden = true;
    this.beaten = false;
    this.setVisible(false);
    this.den.play('eel-hidden');
    this.rest = this.breather(s.rest);
  }
}

/** Craca: torreta presa ao chão; abre e dispara ora um leque de espinhos, ora uma rajada que corre atrás do jogador. */
export class Barnacle extends Enemy {
  private readonly moves = new Scripts();
  private rest = between(700, 1500);
  private volley = Math.random() < 0.5;
  private readonly aim: AimLine;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'barnacle', ctx);
    this.body.setImmovable(true);
    this.play('barnacle-closed');
    const { speed } = MONSTER_ATTACKS.spine;
    this.aim = new AimLine(
      scene,
      () => ({ x: this.x, y: this.y - 26 }),
      () => ctx.pack.lead((Math.hypot(this.player.x - this.x, this.player.y - this.y) / speed!) * 1000, 0.5),
      560,
    );
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.aim.hide());
  }

  protected override expire() {
    this.aim.hide();
    super.expire();
  }

  override get attacking() {
    return this.moves.busy;
  }
  /** Fica escancarada, sem atirar */
  override stagger(ms: number) {
    this.moves.stop();
    this.aim.hide();
    this.ctx.pack.release(this);
    this.play('barnacle-open');
    this.rest = Math.max(this.rest, ms + 500);
    this.scene.time.delayedCall(ms, () => this.active && !this.dead && !this.moves.busy && this.play('barnacle-closed'));
  }

  protected think(_t: number, delta: number) {
    const s = MONSTERS.barnacle;
    this.body.setVelocityX(0);
    this.moves.update(delta);
    if (this.moves.busy) return;
    this.rest -= delta;
    const p = this.player;
    const sees = !this.playerGone && Math.hypot(p.x - this.x, p.y - this.y) < s.sight && this.ctx.pack.nav.clear(this.x, this.y - 26, p.x, p.body.center.y);
    if (!sees) return;
    this.face();
    this.notice();
    if (this.rest <= 0 && this.onScreen && this.ctx.pack.claim('shot', this)) this.moves.run(this.fire());
  }

  private *fire(): Script {
    const s = MONSTERS.barnacle;
    const { combat, pack } = this.ctx;
    const spit = (angle: number) => {
      this.play('barnacle-fire');
      this.cry('attack');
      combat.launch(this, MONSTER_ATTACKS.spine, this.x, this.y - 26, angle);
    };
    this.volley = !this.volley;
    this.play('barnacle-open');
    this.cry('windup');
    yield* this.aim.aiming(this.ready(s.windup), () => this.face());
    if (this.volley) {
      for (let i = 0; i < 4 && !this.playerGone; i++) {
        if (i) {
          yield 150;
          this.aim.nudge(0.16);
        }
        spit(this.aim.angle);
      }
    } else for (const off of [-0.2, 0, 0.2]) spit(this.aim.angle + off);
    this.aim.hide();
    this.chain('barnacle-closed');
    this.rest = this.breather(s.rest);
    pack.release(this);
  }
}

/** De onde a Carpideira grita: para o lado e acima do jogador (px) */
const WAILS = [[250, 26], [210, 70], [160, 104], [280, 90]];

/** Carpideira afogada: flutua longe e grita: a onda de som atravessa o ar e empurra o jogador, de preferência para o perigo. */
export class Banshee extends Hunter {
  override floats = true;
  private side: 1 | -1 = Math.random() < 0.5 ? -1 : 1;
  private sideIn = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y - 30, 'banshee', ctx);
    this.body.setAllowGravity(false);
    this.play('banshee-float');
  }

  override afterGroup() {
    this.body.setAllowGravity(false);
  }

  protected override interrupted() {
    this.play('banshee-float', true);
  }

  protected stare(delta: number) {
    this.hover(delta);
  }

  /** De que lado gritar: de onde o empurrão jogue o jogador num fosso ou em espinhos; senão, troca de vez em quando */
  private pickSide() {
    const { nav } = this.ctx.pack;
    const node = this.ctx.pack.prey(this.instinct.build);
    const [left, right] = [-1, 1].map((dir) => node >= 0 && nav.perilous(node, dir, 190));
    if (left !== right) this.side = left ? 1 : -1;
    else if (Math.random() < 0.4) this.side = this.side > 0 ? -1 : 1;
  }

  protected live(time: number, delta: number) {
    const s = MONSTERS.banshee;
    if (!this.tracking) return this.roam(time, delta, this.mood === 'calm' ? s.speed : s.rush);
    this.sideIn -= delta;
    if (this.sideIn <= 0) {
      this.sideIn = 1600;
      this.pickSide();
    }
    const c = this.player.body.center;
    const at = (side: number) => WAILS.map(([x, up]) => ({ x: c.x + x * side, y: c.y - up }));
    const spot = this.perch([...at(this.side), ...at(-this.side)]) ?? { x: c.x + this.side * 90, y: c.y - 70 };
    const left = this.glide({ x: spot.x, y: spot.y + Math.sin(time / 350) * 6 }, s.rush * this.pace, delta);
    this.face();
    if (this.rest <= 0 && this.sees && this.onScreen && left < 100 && this.turn('shot')) this.moves.run(this.scream());
  }

  private *scream(): Script {
    const s = MONSTERS.banshee;
    const windup = this.ready(s.windup);
    this.play('banshee-gather');
    this.cry('windup');
    fxOf(this.scene)?.ripple(this.x + this.dir * 10, this.y - 30, 26, 'steel', windup);
    yield* during(windup, (_k, dt) => {
      this.hover(dt);
      this.face();
    });
    this.play('banshee-scream');
    this.cry('attack');
    if (!this.playerGone) {
      const c = this.player.body.center;
      this.ctx.combat.launch(this, MONSTER_ATTACKS.shriek, this.x + this.dir * 12, this.y - 30, Math.atan2(c.y - (this.y - 30), c.x - this.x));
    }
    yield 450;
    this.play('banshee-float');
    this.spent(s.rest);
  }
}

/** Lampião do Pescador a partir dos pés dele: à frente e para cima */
const LAMP = { ahead: 17, up: 51, r: 36, color: 0xffb650 };

/** Pescador abissal: no escuro só se vê a isca acesa; persegue por terra e a nado e dá mordidas pesadas, às vezes duas. */
export class Angler extends Grappler {
  protected override grip = 1000;
  protected override spring = 180;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'angler', ctx);
    this.play('angler-walk');
    // A isca é um lampião aceso, que abre um pouco de luz na escuridão
    const angler = this;
    const lamp = {
      get x() {
        return angler.x + angler.dir * LAMP.ahead;
      },
      get y() {
        return angler.y - LAMP.up;
      },
    };
    lightingOf(scene)?.follow(lamp, () => (this.active && !this.dead ? LAMP.r : 0), 0, LAMP.color);
  }

  protected override interrupted() {
    super.interrupted();
    this.play('angler-daze', true);
  }

  protected override landed() {
    play('slam.1', this);
    fxOf(this.scene)?.dust(this.x, this.y, 8);
  }

  protected stare(delta: number) {
    this.halt(delta);
    this.play('angler-idle', true);
  }

  protected live(_t: number, delta: number) {
    const s = MONSTERS.angler;
    if (!this.tracking) this.prowl(delta, s.speed, s.rush * 0.8);
    else {
      const { dx, above } = this.gap;
      const level = this.sees && Math.abs(above) < 64;
      const mine = level && dx < 200 && this.rest <= 0 && this.bites(0) && this.turn('strike');
      if (mine && (this.steady || this.afloat) && dx < s.reach + 26) return this.moves.run(this.bite());
      if (level && dx < 64) this.halt(delta);
      else this.stalk(s.rush * this.pace, delta);
      if (level && (this.steady || this.afloat)) this.face();
    }
    if (!this.onFloor || this.afloat) this.play('angler-leap', true);
    else if (Math.abs(this.body.velocity.x) > 6) this.stride('angler-walk', 60);
    else this.play('angler-idle', true);
  }

  private *bite(): Script {
    const s = MONSTERS.angler;
    for (let i = 0; i < 2; i++) {
      this.play('angler-open');
      yield* this.rear(i ? s.againUp : s.windup, [22, 30]);
      this.play('angler-bite');
      this.cry('attack');
      yield* this.thrust(190, s.stride, s.bite, s.reach, 70);
      yield 200;
      if (!this.again(s.again) || this.playerGone || this.gap.dx > s.reach + 60) break;
    }
    yield 100;
    this.spent(s.rest);
  }
}
