import Phaser from 'phaser';
import { GRAVITY } from '../../config';
import { MONSTERS } from '../../data/monsters';
import { fxOf } from '../../systems/Fx';
import { during, type Script } from '../../systems/Script';
import type { EnemyContext } from './Enemy';
import { Walker } from './Walker';

const { Clamp: clamp, FloatBetween: between } = Phaser.Math;

/** Longe assim (px), galopa: tantas vezes a corrida; e a cada tanto (ms) emenda um salto nela */
const GALLOP = { from: 210, speed: 1.25 };
const BOUND_EVERY = [2200, 4000] as const;
/** Um salto da corrida: altura e até onde (px); nunca cai a menos de CLEAR px do jogador */
const BOUND = { rise: 46, min: 90, max: 200, speed: 470 };
const CLEAR = 84;
/** Descansando ou sem a vez, encosta até aqui (px) e encara */
const PRESS = 66;
/** Altura (px) em que passa por cima do jogador, e a folga entre duas vezes (ms) */
const VAULT = { rises: [112, 124], from: 34, to: 130 };
const VAULT_EVERY = [3800, 6200] as const;
/** O bote sobe conforme a distância (px) */
const ARC = { base: 50, share: 0.2, low: 62, high: 114 };
/** Preparando o golpe, ainda avança a esta velocidade (px/s) */
const CREEP = 105;
/** Um vulto a cada tanto (ms), no bote e na carreira */
const TRAIL_MS = 45;

/**
 * Carniçal: galopa até o jogador e escolhe o golpe pela distância: o bote por cima, a carreira rente ao chão ou as garras em
 * sequência. Descansando, encosta nele e o encara; sem a vez de atacar, passa por cima e o cerca pelas costas. Nunca recua.
 */
export class Ghoul extends Walker {
  protected override grip = 2600;
  protected override spring = 35;
  private boundIn = between(...BOUND_EVERY);
  private vaultIn = between(...VAULT_EVERY);

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'ghoul', ctx);
    this.play('ghoul-idle');
  }

  protected stare(delta: number) {
    this.halt(delta);
    this.play('ghoul-crouch', true);
  }

  protected live(_t: number, delta: number) {
    const s = MONSTERS.ghoul;
    this.boundIn -= delta;
    this.vaultIn -= delta;
    if (!this.tracking) this.prowl(delta, s.speed * 0.3, s.speed * 0.9);
    else {
      const { dx, above } = this.gap;
      const near = this.sees && this.steady && dx < s.leapRange && Math.abs(above) < 130;
      if (near && this.rest <= 0) {
        const attack = this.pick(dx, above);
        if (attack && this.bites(180) && this.turn('strike')) return this.moves.run(attack());
        if (this.vaultIn <= 0 && dx < VAULT.to && this.overhead()) return this.moves.run(this.flank());
      }
      if (this.sees && this.steady && this.boundIn <= 0 && dx > CLEAR + BOUND.min) this.skip(dx, above);
      if (this.sees && this.steady && dx < PRESS && Math.abs(above) < 40) {
        this.halt(delta);
        this.face();
      } else this.stalk(s.speed * this.pace * (dx > GALLOP.from ? GALLOP.speed : 1), delta);
    }
    this.pose();
  }

  private pose() {
    if (!this.onFloor || this.body.velocity.y < 0) this.play('ghoul-leap', true);
    else if (Math.abs(this.body.velocity.x) > 12) this.stride('ghoul-run', 172);
    else this.play('ghoul-crouch', true);
  }

  /** O golpe que serve desta distância */
  private pick(dx: number, above: number): (() => Script) | null {
    const s = MONSTERS.ghoul;
    const level = Math.abs(above) < 40;
    if (level && dx < s.reach + 18) return this.vaultIn <= 0 && Math.random() < 0.5 ? () => this.ambush() : () => this.maul();
    if (dx < 56) return null;
    const side = this.player.x > this.x ? 1 : -1;
    const flat = Math.abs(above) < 24 && dx < s.dashRange && this.ctx.pack.nav.runway(this.instinct.build, this.footing, side, dx) >= dx - 24;
    return flat && Math.random() < 0.4 ? () => this.dash() : () => this.leap();
  }

  // ---------- pernas ----------
  /** Um salto no meio da corrida: chega antes e é mais difícil de acertar */
  private skip(dx: number, above: number) {
    this.boundIn = between(...BOUND_EVERY);
    const side = this.player.x > this.x ? 1 : -1;
    const long = clamp(dx - CLEAR, BOUND.min, BOUND.max);
    const { nav } = this.ctx.pack;
    if (Math.abs(above) > 60 || nav.runway(this.instinct.build, this.footing, side, long) < long) return;
    if (this.pounce({ x: this.x + side * long, y: this.y }, BOUND.rise, BOUND.speed)) fxOf(this.scene)?.dust(this.x, this.y, 3);
  }

  /** Salta por cima do jogador e cai às costas dele */
  private overhead() {
    const { x: px } = this.player;
    const side = Math.sign(this.x - px) || 1;
    const over = this.bound(
      (x) => {
        const past = (px - x) * side;
        return past > VAULT.from && past < VAULT.to ? 200 - past : null;
      },
      MONSTERS.ghoul.vault,
      VAULT.rises,
    );
    this.vaultIn = over ? between(...VAULT_EVERY) : 500;
    if (over) fxOf(this.scene)?.dust(this.x, this.y, 4);
    return over;
  }

  private *flank(): Script {
    this.play('ghoul-leap');
    yield* this.landing();
    this.body.setVelocityX(0);
    this.face();
  }

  /** Vulto atrás dele enquanto se atira */
  private *streak(done: () => boolean): Script {
    let since = TRAIL_MS;
    yield* during(1200, (_k, dt) => {
      since += dt;
      if (since >= TRAIL_MS) {
        since = 0;
        fxOf(this.scene)?.ghost([this], this.fxColor);
      }
      return !done();
    });
  }

  // ---------- golpes ----------
  /** Prepara um golpe por `ms`, chegando mais perto até `near` px */
  private *brace(pose: string, ms: number, near: number): Script {
    this.face();
    this.play(pose);
    yield* during(this.ready(ms), (_k, dt) => {
      this.face();
      this.run(this.gap.dx > near && !this.edgeAhead && !this.wardAhead ? this.dir * CREEP : 0, dt);
    });
  }

  /** Garras em sequência: cada uma avança e se anuncia; para se ele sair do alcance */
  private *claws(count: number): Script {
    const s = MONSTERS.ghoul;
    for (let i = 0; i < count && !this.playerGone; i++) {
      const { dx, above } = this.gap;
      if (i && (dx > s.reach + 60 || Math.abs(above) > 60)) return;
      this.warn(12, 42);
      yield* this.brace('ghoul-rear', s.clawUp, 26);
      yield* this.swipe();
    }
  }

  private *swipe(): Script {
    const s = MONSTERS.ghoul;
    this.play('ghoul-claw');
    this.cry('attack');
    let hit = false;
    yield* during(130, () => {
      this.body.setVelocityX(this.edgeAhead || this.wardAhead ? 0 : this.dir * s.stride);
      hit ||= this.blow(s.damage, s.reach);
    });
    this.body.setVelocityX(0);
    yield 90;
  }

  private *maul(): Script {
    yield* this.claws(this.again(0.2) ? 3 : 2);
    this.spent(MONSTERS.ghoul.rest);
  }

  /** Por cima dele e, às costas, as garras */
  private *ambush(): Script {
    this.play('ghoul-crouch');
    yield 90;
    if (this.overhead()) yield* this.flank();
    yield* this.maul();
  }

  /** Rente ao chão, de garras prontas: passa por baixo de quem espera o bote */
  private *dash(): Script {
    const s = MONSTERS.ghoul;
    this.warn(12, 42);
    yield* this.brace('ghoul-rear', s.clawUp, 80);
    this.play('ghoul-run');
    this.anims.timeScale = 2;
    const { dir } = this;
    yield* this.streak(() => {
      this.body.setVelocityX(dir * s.dash);
      return this.hitWall || this.edgeAhead || this.wardAhead || (this.player.x - this.x) * dir < s.reach - 8;
    });
    yield* this.swipe();
    if (this.again(0.35)) yield* this.claws(1);
    this.spent(s.rest);
  }

  /** O bote: sobe bem alto e cai onde ele vai estar; pousando ao lado, emenda as garras */
  private *leap(): Script {
    const s = MONSTERS.ghoul;
    this.warn(6, 26);
    yield* this.brace('ghoul-crouch', s.leapUp, 90);
    const rise = clamp(ARC.base + this.gap.dx * ARC.share, ARC.low, ARC.high);
    const to = this.ctx.pack.lead(Math.sqrt((8 * rise) / GRAVITY) * 1000, 0.75);
    if (!this.pounce({ x: to.x, y: this.player.y }, rise, s.leap)) return this.spent([120, 260]);
    this.play('ghoul-leap');
    this.cry('attack');
    const fx = fxOf(this.scene);
    fx?.dust(this.x, this.y, 5);
    let aloft = 0;
    yield* this.streak(() => ++aloft > 4 && this.grounded);
    fx?.dust(this.x, this.y, 5);
    this.play('ghoul-crouch');
    this.body.setVelocityX(this.dir * 50);
    yield 110;
    const { dx, above } = this.gap;
    if (dx < s.reach + 50 && Math.abs(above) < 48) yield* this.claws(1);
    this.spent(s.rest);
  }
}
