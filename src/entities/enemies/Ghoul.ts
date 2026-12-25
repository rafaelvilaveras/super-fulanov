import Phaser from 'phaser';
import { GRAVITY } from '../../config';
import { MONSTERS } from '../../data/monsters';
import { play } from '../../systems/Audio';
import { fxOf } from '../../systems/Fx';
import { during, type Script } from '../../systems/Script';
import { TELL_MS, type EnemyContext } from './Enemy';
import { Walker } from './Walker';

const { Clamp: clamp, FloatBetween: between } = Phaser.Math;

/** Longe assim (px), galopa: tantas vezes a corrida */
const GALLOP = { from: 230, speed: 1.35 };
/** Mais longe ainda, emenda um salto na corrida a cada tanto (ms): altura e até onde (px); nunca cai a menos de `clear` do jogador */
const BOUND = { from: 320, rise: 46, min: 90, max: 200, speed: 470, clear: 170 };
const BOUND_EVERY = [2200, 4000] as const;
/** Descansando ou sem a vez, para a uma distância entre estas (px) e encara; nos últimos `EASE` px, chega devagar */
const BERTH = [64, 118] as const;
const EASE = 90;
/** Altura (px) em que passa por cima do jogador; a folga entre duas vezes e o respiro depois de cada uma (ms) */
const VAULT = { rises: [112, 124], from: 34, to: 130 };
const VAULT_EVERY = [3800, 6200] as const;
const VAULT_REST = [450, 650] as const;
/** O bote sobe conforme a distância (px) e adivinha esta parte da corrida do jogador */
const ARC = { base: 50, share: 0.2, low: 62, high: 114 };
const LEAD = 0.3;
/** De mais perto que isto (px) não dá o bote nem a carreira */
const LEAP_FROM = 72;
const DASH_FROM = 96;
/** A carreira acaba tantos px depois do lugar em que o jogador estava e derrapa por tantos ms */
const PASS = 44;
const SKID_MS = 240;
/** Armando as garras, ainda chega até esta distância (px), a esta velocidade (px/s) */
const CREEP = { to: 40, speed: 80 };
/** Onde brilha cada golpe, à frente e acima dos pés (px) */
const GLINT = { claws: [7, 45], leap: [11, 26], dash: [-9, 30] } as const;
/** Um vulto a cada tanto (ms), no bote e na carreira */
const TRAIL_MS = 45;

/**
 * Carniçal: galopa até o jogador e escolhe o golpe pela distância: o bote por cima, a carreira rente ao chão ou as garras. Só
 * os golpes ferem; encostar nele, não. Cada um tem a sua pose de preparo, com um rosnado; no brilho ele trava (nem vira nem
 * avança), e depois arfa parado, a hora do jogador. Sem a vez de atacar, passa por cima e o cerca pelas costas. Nunca recua.
 */
export class Ghoul extends Walker {
  protected override grip = 2600;
  protected override spring = 35;
  private boundIn = between(...BOUND_EVERY);
  private vaultIn = between(...VAULT_EVERY);
  private berth = between(...BERTH);

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'ghoul', ctx);
    this.contactDamage = 0;
    this.play('ghoul-idle');
  }

  protected override interrupted() {
    super.interrupted();
    this.contactDamage = 0;
    this.play('ghoul-pant', true);
  }

  protected stare(delta: number) {
    this.halt(delta);
    this.play('ghoul-crouch', true);
  }

  protected live(_t: number, delta: number) {
    const s = MONSTERS.ghoul;
    this.boundIn -= delta;
    this.vaultIn -= delta;
    if (!this.tracking) this.prowl(delta, s.speed * 0.3, s.speed);
    else {
      const { dx, above } = this.gap;
      const ready = this.sees && this.steady;
      let waits = this.rest > 0;
      if (ready && !waits && this.onScreen && dx < s.leapRange && Math.abs(above) < 130) {
        const attack = this.pick(dx, above);
        if (attack && this.bites(180) && this.turn('strike')) return this.moves.run(this.bout(attack()));
        if (this.vaultIn <= 0 && dx < VAULT.to && this.overhead()) return this.moves.run(this.flank());
        waits = !!attack;
      }
      if (ready && this.boundIn <= 0 && dx > BOUND.from) this.skip(dx, above);
      if (ready && waits && dx < this.berth && Math.abs(above) < 40) {
        this.halt(delta);
        this.face();
      } else {
        const ease = waits && this.sees ? clamp((dx - this.berth) / EASE, 0.35, 1) : 1;
        this.stalk(s.speed * this.pace * (dx > GALLOP.from ? GALLOP.speed : ease), delta);
      }
    }
    this.pose();
  }

  private pose() {
    if (!this.onFloor || this.body.velocity.y < 0) this.play('ghoul-leap', true);
    else if (Math.abs(this.body.velocity.x) > 12) this.stride('ghoul-run', 172);
    else this.play('ghoul-idle', true);
  }

  /** O golpe que serve desta distância */
  private pick(dx: number, above: number): (() => Script) | null {
    const s = MONSTERS.ghoul;
    if (Math.abs(above) < 40 && dx < s.reach + 18) return this.vaultIn <= 0 && this.again(0) ? () => this.ambush() : () => this.claws();
    if (dx < LEAP_FROM) return null;
    const side = this.player.x > this.x ? 1 : -1;
    const flat =
      dx > DASH_FROM && dx < s.dashRange && Math.abs(above) < 24 && this.ctx.pack.nav.runway(this.instinct.build, this.footing, side, dx) >= dx - 24;
    return flat && Math.random() < 0.4 ? () => this.dash() : () => this.leap();
  }

  // ---------- pernas ----------
  /** Um salto no meio da corrida: chega antes */
  private skip(dx: number, above: number) {
    this.boundIn = between(...BOUND_EVERY);
    const side = this.player.x > this.x ? 1 : -1;
    const long = clamp(dx - BOUND.clear, BOUND.min, BOUND.max);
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

  /** No ar por cima dele; pousando, vira-se e ainda demora um pouco a atacar */
  private *flank(): Script {
    this.play('ghoul-leap');
    yield* this.landing();
    this.body.setVelocityX(0);
    this.face();
    this.rest = Math.max(this.rest, this.breather(VAULT_REST));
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
  /** Um golpe do começo ao fim: ele, outro emendado nos níveis mais altos (com o aviso inteiro) e o cansaço */
  private *bout(first: Script): Script {
    const s = MONSTERS.ghoul;
    yield* first;
    const { dx, above } = this.gap;
    if (!this.playerGone && dx < s.reach + 60 && Math.abs(above) < 60 && this.again(0)) yield* this.claws();
    this.body.setVelocityX(0);
    this.play('ghoul-pant', true);
    yield this.breather(s.pant);
    this.berth = between(...BERTH);
    this.spent(s.rest);
  }

  /** O preparo: a pose e o rosnado, ainda virando para ele (`creep`: e chegando perto); no brilho, trava até o golpe sair */
  private *brace(pose: string, ms: number, glint: readonly [number, number], creep = false): Script {
    this.face();
    this.play(pose);
    this.cry('windup');
    yield* during(this.ready(ms) - TELL_MS, (_k, dt) => {
      this.face();
      this.run(creep && this.gap.dx > CREEP.to && !this.barred ? this.dir * CREEP.speed : 0, dt);
    });
    this.warn(...glint, 'steel', 11);
    yield* during(TELL_MS, (_k, dt) => this.run(0, dt));
  }

  /** Uma garra e logo a outra, num aviso só: quem pula ou se afasta a tempo escapa das duas, e a segunda não sai no vazio */
  private *claws(): Script {
    const s = MONSTERS.ghoul;
    yield* this.brace('ghoul-rear', s.clawUp, GLINT.claws, true);
    this.cry('attack');
    yield* this.swipe('ghoul-claw');
    const ahead = (this.player.x - this.x) * this.dir;
    if (this.playerGone || !this.player.onGround || ahead < -8 || ahead > s.reach + 40) return;
    play('swing.1', this);
    yield* this.swipe('ghoul-claw2');
  }

  private *swipe(pose: string): Script {
    const s = MONSTERS.ghoul;
    this.play(pose);
    fxOf(this.scene)?.play('swipe-claws-steel', 0, 0, { angle: this.dir > 0 ? 0 : Math.PI, follow: () => ({ x: this.x, y: this.y - 27 }) });
    let hit = false;
    yield* during(130, () => {
      this.body.setVelocityX(this.barred ? 0 : this.dir * s.stride);
      hit ||= this.blow(s.damage, s.reach);
    });
    this.body.setVelocityX(0);
    yield 90;
  }

  /** Agacha, passa por cima dele e, às costas, arma as garras */
  private *ambush(): Script {
    this.body.setVelocityX(0);
    this.play('ghoul-crouch');
    yield 160;
    if (this.overhead()) yield* this.flank();
    yield* this.claws();
  }

  /** A carreira: rente ao chão, passa pelo lugar em que o jogador estava e derrapa. Escapa quem a pula */
  private *dash(): Script {
    const s = MONSTERS.ghoul;
    yield* this.brace('ghoul-set', s.dashUp, GLINT.dash);
    this.play('ghoul-run');
    this.anims.timeScale = 2;
    this.cry('attack');
    const { dir } = this;
    const goal = this.player.x + dir * PASS;
    let hit = false;
    yield* this.streak(() => {
      this.body.setVelocityX(dir * s.dash);
      hit ||= this.blow(s.damage, s.graze, { behind: 12, high: 34 });
      return this.barred || (this.x - goal) * dir > 0;
    });
    this.play('ghoul-skid');
    fxOf(this.scene)?.dust(this.x + dir * 12, this.y, 6);
    yield* during(SKID_MS, (k) => void this.body.setVelocityX(this.barred ? 0 : dir * s.dash * (1 - k) ** 2));
  }

  /** O bote: sobe bem alto e cai onde o jogador está, sempre para a frente */
  private *leap(): Script {
    const s = MONSTERS.ghoul;
    yield* this.brace('ghoul-coil', s.leapUp, GLINT.leap);
    const rise = clamp(ARC.base + this.gap.dx * ARC.share, ARC.low, ARC.high);
    const to = this.ctx.pack.lead(Math.sqrt((8 * rise) / GRAVITY) * 1000, LEAD);
    const x = this.dir > 0 ? Math.max(to.x, this.x + LEAP_FROM) : Math.min(to.x, this.x - LEAP_FROM);
    if (!this.pounce({ x, y: this.player.y }, rise, s.leap)) return;
    this.play('ghoul-leap');
    this.cry('attack');
    this.contactDamage = s.damage;
    const fx = fxOf(this.scene);
    fx?.dust(this.x, this.y, 5);
    let aloft = 0;
    yield* this.streak(() => ++aloft > 4 && this.grounded);
    this.contactDamage = 0;
    fx?.dust(this.x, this.y, 5);
    this.play('ghoul-crouch');
    this.body.setVelocityX(this.dir * 50);
    yield 110;
  }
}
