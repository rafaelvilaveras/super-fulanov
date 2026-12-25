import Phaser from 'phaser';
import { MONSTER_ATTACKS, MONSTERS } from '../../data/monsters';
import { play } from '../../systems/Audio';
import { fxOf } from '../../systems/Fx';
import { during, type Script } from '../../systems/Script';
import { TELL_MS, type EnemyContext } from './Enemy';
import { Hunter } from './Hunter';
import { Walker } from './Walker';

const { FloatBetween: between } = Phaser.Math;

/** Larva Pútrida: rasteja atrás do jogador, cai das plataformas, salta degraus e dá botes, às vezes dois seguidos. */
export class Larva extends Walker {
  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'larva', ctx);
    this.play('larva-crawl');
  }

  protected stare(delta: number) {
    this.halt(delta);
    this.pose();
  }

  protected live(_t: number, delta: number) {
    const s = MONSTERS.larva;
    const { dx, above } = this.gap;
    if (this.sees && this.steady && this.rest <= 0 && dx < s.lungeRange && Math.abs(above) < 80) return this.moves.run(this.lunge());
    if (this.tracking) this.stalk(s.rush * this.pace, delta);
    else this.prowl(delta, s.speed, s.rush);
    this.pose();
  }

  private pose() {
    if (this.onFloor) this.stride('larva-crawl', MONSTERS.larva.speed);
    else this.play('larva-lunge', true);
  }

  private *lunge(): Script {
    const s = MONSTERS.larva;
    for (let i = 0; i < 2 && !this.playerGone; i++) {
      this.body.setVelocityX(0);
      this.face();
      this.play('larva-coil');
      this.cry('windup');
      this.warn(10, 12, 'acid', 7);
      yield this.ready(s.lungeUp);
      const to = this.ctx.pack.lead(380, 0.7);
      if (!this.pounce({ x: to.x, y: this.player.y }, 34, s.lunge)) break;
      this.play('larva-lunge');
      this.cry('attack');
      yield* this.landing();
      this.body.setVelocityX(0);
      this.play('larva-crawl');
      yield 90;
      if (!this.again(s.again) || this.gap.dx > s.lungeRange || Math.abs(this.gap.above) > 60) break;
    }
    this.spent(s.rest);
  }
}

/** De onde a Carcaça espreita: para o lado e acima do jogador (px) */
const ROOSTS = [[88, 104], [-88, 104], [132, 58], [-132, 58], [0, 120]];

/** O quanto o voo dela serpenteia (px) */
const WEAVE = { x: 28, y: 18 };

/** Carcaça Alada: contorna a rocha até o jogador, avisa (treme), mergulha para onde ele vai e, errando, volta por cima dele. */
export class Carcass extends Hunter {
  override floats = true;
  private side = Math.random() < 0.5 ? -1 : 1;
  /** O mergulho acabou na rocha */
  private crashed = false;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y - 80, 'carcass', ctx);
    this.body.setAllowGravity(false);
    this.play('carcass-fly');
  }

  override afterGroup() {
    this.body.setAllowGravity(false);
  }

  protected override interrupted() {
    this.restoreTint();
    this.setOrigin(0.5, this.originY);
    this.play('carcass-fly', true);
  }

  protected stare(delta: number) {
    this.hover(delta);
  }

  protected live(time: number, delta: number) {
    const s = MONSTERS.carcass;
    if (!this.tracking) return this.roam(time, delta, this.mood === 'calm' ? s.speed : s.rush * 0.8);
    const c = this.player.body.center;
    const spot = this.perch(ROOSTS.map(([x, up]) => ({ x: c.x + x * this.side, y: c.y - up })));
    // Voa em zigue-zague: não para na mira
    const [sway, bob] = [Math.sin(time / 320 + this.homeX) * WEAVE.x, Math.sin(time / 440 + this.homeX) * WEAVE.y];
    this.glide(spot ? { x: spot.x + sway, y: spot.y + bob } : { x: c.x, y: c.y - 40 }, s.rush * this.pace, delta);
    this.face();
    const { x, y } = this.body.center;
    if (this.rest <= 0 && this.sees && this.onScreen && Math.hypot(c.x - x, c.y - y) < 290 && this.bites(220) && this.turn('strike'))
      this.moves.run(this.swoop());
  }

  private *swoop(): Script {
    const s = MONSTERS.carcass;
    yield* this.dive(s.diveUp);
    if (this.crashed || this.playerGone || !this.sees || !this.again(s.again)) return this.spent(s.rest);
    yield* this.dive(s.diveAgain);
    this.spent(s.rest);
  }

  private *dive(windup: number): Script {
    const s = MONSTERS.carcass;
    const { body } = this;
    this.setTint(0xff6a6a);
    this.cry('windup');
    this.warn(14, 8, 'coral');
    yield* during(this.ready(windup), (_k, dt) => {
      this.hover(dt);
      this.face();
      this.setOrigin(0.5 + between(-1.4, 1.4) / this.width, this.originY);
    });
    this.interrupted();
    const { x, y } = body.center;
    const c = this.player.body.center;
    const to = this.ctx.pack.lead((Math.hypot(c.x - x, c.y - y) / s.dive) * 1000, 0.65);
    const angle = Math.atan2(to.y - y, to.x - x);
    const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
    this.face();
    this.play('carcass-dive');
    this.cry('attack');
    this.crashed = false;
    yield* during(900, () => {
      body.setVelocity(ux * s.dive, uy * s.dive);
      const { left, right, up, down } = body.blocked;
      this.crashed = left || right || up || down;
      // Passou do ponto: arremete
      return !this.crashed && (to.x - body.center.x) * ux + (to.y - body.center.y) * uy > -46;
    });
    this.play('carcass-fly');
    this.side = -this.side;
    // Errou e bateu no chão: demora mais a se refazer
    if (this.crashed) {
      body.setVelocity(-ux * 60, -90);
      yield* during(420, (_k, dt) => this.hover(dt));
    } else {
      body.setVelocity(ux * 300, -330);
      yield* during(300, (_k, dt) => this.hover(dt));
    }
  }
}

/** Pedra do Brutamontes: sai de cima da cabeça (à frente e acima dos pés, px) */
const BOULDER = { ahead: 10, up: 78 };

/**
 * Brutamontes: segue o jogador de piso em piso; investe quando há chão corrido até ele (batendo na parede, fica tonto; passando
 * reto, dá meia-volta e investe de novo), cai em cima dele com os dois punhos, esmurra o chão de perto e arremessa pedras em
 * quem está onde ele não alcança.
 */
export class Brute extends Walker {
  protected override grip = 900;
  protected override spring = 200;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'brute', ctx);
    this.contactDamage = MONSTERS.brute.touch;
    this.play('brute-walk');
  }

  protected override interrupted() {
    super.interrupted();
    this.contactDamage = MONSTERS.brute.touch;
    this.setOrigin(0.5, this.originY);
    this.play('brute-stun', true);
  }

  protected override landed() {
    play('slam.1', this);
    fxOf(this.scene)?.dust(this.x, this.y, 8);
    if (this.onScreen) this.scene.cameras.main.shake(120, 0.004);
  }

  protected stare(delta: number) {
    this.halt(delta);
    this.pose();
  }

  protected live(_t: number, delta: number) {
    const s = MONSTERS.brute;
    if (!this.tracking) this.prowl(delta, s.speed, s.rush);
    else {
      const { dx, above } = this.gap;
      const level = Math.abs(above) < 36;
      const { nav } = this.ctx.pack;
      // Pesado, dá tempo de respirar: só arma outro golpe quando o jogador já pode ser ferido de novo
      if (this.steady && this.rest <= 0 && this.bites(0)) {
        if (this.sees && level && dx < s.pound && this.turn('strike', true)) return this.moves.run(this.poundGround());
        const side = this.player.x > this.x ? 1 : -1;
        const open = this.sees && level && dx < s.chargeRange && nav.runway(this.instinct.build, this.footing, side, dx) >= dx - 40;
        // Aberto, ora investe, ora salta; sem chão corrido, salta
        const drop = this.sees && dx > 90 && dx < s.crushRange && above < 90 && above > -160 && (!open || Math.random() < 0.4);
        if ((open || drop) && this.turn('strike', true)) return this.moves.run(drop ? this.crush() : this.charge());
        if (!open && (dx > 80 || above > 60) && this.onScreen && this.lob(this.hands, this.ctx.pack.lead(600, 0.5), s.hurl) && this.turn('shot'))
          return this.moves.run(this.hurl());
      }
      if (this.sees && level && dx < s.pound * 0.7) this.halt(delta);
      else this.stalk(s.rush * this.pace, delta);
      if (this.sees && this.steady) this.face();
    }
    this.pose();
  }

  private pose() {
    if (!this.onFloor) this.play('brute-leap', true);
    else this.stride('brute-walk', MONSTERS.brute.speed);
  }

  private get hands() {
    return { x: this.x + this.dir * BOULDER.ahead, y: this.y - BOULDER.up };
  }

  /** `back`: já passou reto uma vez */
  private *charge(back = false): Script {
    const s = MONSTERS.brute;
    this.body.setVelocityX(0);
    this.face();
    this.play('brute-windup');
    this.cry('windup');
    const shake = () => void this.setOrigin(0.5 + between(-1, 1) / this.width, this.originY);
    yield* during(this.ready(back ? s.chargeAgain : s.chargeUp) - TELL_MS, shake);
    this.warn(18, 34, 'coral', 11);
    yield* during(TELL_MS, shake);
    this.setOrigin(0.5, this.originY);
    this.play('brute-charge');
    this.cry('attack');
    this.contactDamage = s.damage;
    const { dir } = this;
    let crashed = false;
    yield* during(1600, () => {
      this.body.setVelocityX(dir * s.charge);
      crashed = this.hitWall;
      // Passou do jogador: finca os pés antes de se perder (quem o quer tonto precisa levá-lo até a parede)
      return !crashed && !this.edgeAhead && !this.wardAhead && (this.x - this.player.x) * dir < 110;
    });
    this.contactDamage = s.touch;
    if (crashed) {
      this.body.setVelocityX(0);
      this.play('brute-stun');
      play('slam.1', this);
      this.scene.cameras.main.shake(220, 0.008);
      yield s.stun;
    } else {
      this.play('brute-skid');
      fxOf(this.scene)?.dust(this.x + dir * 16, this.y, 8);
      yield* during(320, (k) => void this.body.setVelocityX(this.edgeAhead || this.wardAhead ? 0 : dir * s.charge * (1 - k) ** 2));
      this.body.setVelocityX(0);
      const { dx, above } = this.gap;
      if (!back && !this.playerGone && this.sees && Math.abs(above) < 36 && dx < s.chargeRange && this.again(s.again))
        return yield* this.charge(true);
      yield 100;
    }
    this.spent(s.rest);
  }

  /** Salta e cai com os dois punhos onde o jogador vai estar */
  private *crush(): Script {
    const s = MONSTERS.brute;
    this.body.setVelocityX(0);
    this.face();
    this.play('brute-rear');
    this.cry('windup');
    yield this.ready(s.crushUp) - TELL_MS;
    this.warn(8, 70, 'coral', 11);
    yield TELL_MS;
    const to = this.ctx.pack.lead(700, 0.6);
    if (!this.pounce({ x: to.x, y: this.player.y }, 92, s.crush, true)) return this.spent([200, 500]);
    this.play('brute-leap');
    this.cry('attack');
    this.contactDamage = s.damage;
    fxOf(this.scene)?.dust(this.x, this.y, 8);
    yield* this.landing();
    this.contactDamage = s.touch;
    this.body.setVelocityX(0);
    yield* this.slam();
    this.spent(s.rest);
  }

  /** Os dois punhos no chão: pega dos dois lados quem não pular */
  private *poundGround(): Script {
    const s = MONSTERS.brute;
    this.body.setVelocityX(0);
    this.face();
    this.play('brute-rear');
    this.cry('windup');
    yield this.ready(s.poundUp) - TELL_MS;
    this.warn(8, 70, 'coral', 11);
    yield TELL_MS;
    yield* this.slam();
    this.spent(s.rest);
  }

  private *slam(): Script {
    const s = MONSTERS.brute;
    this.play('brute-slam');
    play('slam.2', this);
    this.scene.cameras.main.shake(240, 0.01);
    const fx = fxOf(this.scene);
    for (const side of [-1, 1]) for (const d of [22, 46, 70]) fx?.puff(d < 40 ? 'm' : 'p', 'dust', this.x + side * d, this.y - 6, { vx: side * 60, vy: -14, delay: d });
    if (this.player.onGround) this.blow(s.damage, s.pound + 10, { behind: s.pound + 10, high: 40 });
    yield 340;
  }

  private *hurl(): Script {
    const s = MONSTERS.brute;
    this.body.setVelocityX(0);
    this.face();
    this.play('brute-lift');
    this.cry('windup');
    play('lever', this);
    fxOf(this.scene)?.dust(this.x + this.dir * 20, this.y, 8);
    yield* during(this.ready(s.hurlUp) - TELL_MS, () => this.face());
    this.warn(BOULDER.ahead, BOULDER.up, 'coral', 11);
    yield* during(TELL_MS, () => this.face());
    const shot = this.lob(this.hands, this.ctx.pack.lead(720, 0.6), s.hurl);
    this.play('brute-throw');
    this.cry('attack');
    if (shot) this.ctx.combat.launch(this, MONSTER_ATTACKS.boulder, this.hands.x, this.hands.y, shot.angle, shot.speed);
    yield 420;
    this.spent(s.rest);
  }
}
