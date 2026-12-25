import Phaser from 'phaser';
import { GRAVITY } from '../../config';
import { MONSTER_ATTACKS, MONSTERS } from '../../data/monsters';
import { during, type Script } from '../../systems/Script';
import { TELL_MS, type EnemyContext } from './Enemy';
import type { Lean, Shot, Throw } from './Habits';
import { Walker } from './Walker';

const { FloatBetween: between } = Phaser.Math;

const { spit } = MONSTER_ATTACKS;
/** O ácido no ar, e a força da cuspida (px/s) */
const GLOB: Omit<Throw, 'top'> = { size: spit.hitbox!, splash: spit.splash!.radius, gravity: GRAVITY * Number(spit.gravity) };
const FORCE: Lean = { bold: 530, careful: spit.speed! };
/** De onde cospe (px até ele): errando, chega mais perto */
const RANGE: Lean = { bold: MONSTERS.spitter.keep[1], careful: 125 };
/** A boca, à frente e acima dos pés (px) */
const MOUTH = { ahead: 18, up: 26 };
/** Jogador mais perto que isto (px) o aperta */
const CROWDED = 100;
/** Folga entre dois saltos e de quanto em quanto tempo procura uma cuspida boa (ms) */
const HOP_REST = [2400, 3800] as const;
const LOOK_MS = 90;
/** Com menos chance que isto de acertar, engole; e sem cuspida boa por este tempo (ms), salta para tentar de outro lugar */
const HOPELESS = 0.4;
const DRY_MS = 1200;

/**
 * Cuspidor: prevê o que o jogador vai fazer (Habits), enche a garganta e segura a cuspida até a hora em que ele não escapa.
 * Depois descansa e muda de lugar; apertado ou ferido, de vez em quando salta para longe (ou por cima dele).
 */
export class Spitter extends Walker {
  private hopIn = 0;
  private lookIn = 0;
  /** Boca aberta por um instante depois do disparo (ms) */
  private spat = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'spitter', ctx);
    this.play('spitter-idle');
  }

  protected stare(delta: number) {
    this.halt(delta);
    this.play('spitter-idle', true);
  }

  protected live(_t: number, delta: number) {
    const s = MONSTERS.spitter;
    this.hopIn -= delta;
    this.lookIn -= delta;
    this.spat -= delta;
    if (!this.tracking) this.prowl(delta, s.speed, s.rush);
    else {
      const dry = this.sees && this.rest < -DRY_MS;
      if (this.steady && this.hopIn <= 0 && (dry || this.pressed)) return this.moves.run(this.hop());
      // O arco passa por cima de paredes: não precisa ver, só saber onde ele está
      if (this.steady && this.rest <= 0 && this.lookIn <= 0 && this.onScreen) {
        this.lookIn = LOOK_MS;
        if (this.aimed && this.turn('shot')) return this.moves.run(this.spit());
      }
      const [near, , far] = s.keep;
      const at = this.travel(this.toVantage([near, this.ctx.pack.habits.lean(RANGE), far]), s.rush * this.pace, delta, this.sees);
      this.linger(at, delta);
      if (this.sees && this.steady) this.face();
    }
    if (!this.onFloor) this.play('spitter-leap', true);
    else if (this.spat <= 0) this.play(Math.abs(this.body.velocity.x) > 4 ? 'spitter-walk' : 'spitter-idle', true);
  }

  private get mouth() {
    return { x: this.x + this.dir * MOUTH.ahead, y: this.y - MOUTH.up };
  }
  /** A melhor cuspida daqui, agora: com a força de sempre ou, se assim não o alcança, com toda */
  private get aimed() {
    const { habits } = this.ctx.pack;
    for (const top of [habits.lean(FORCE), FORCE.careful]) {
      const shot = habits.aim(this.mouth, { ...GLOB, top });
      if (shot && shot.odds >= HOPELESS) return shot;
    }
    return null;
  }
  /** O jogador está em cima dele, ou acabou de feri-lo */
  private get pressed() {
    const { dx, above } = this.gap;
    return (this.sees && dx < CROWDED && Math.abs(above) < 80) || this.scene.time.now - this.stung < 200;
  }

  private *spit(): Script {
    const s = MONSTERS.spitter;
    const { habits } = this.ctx.pack;
    this.body.setVelocityX(0);
    this.face();
    this.play('spitter-swell');
    this.cry('windup');
    yield this.ready(s.spitUp) - TELL_MS;
    this.warn(MOUTH.ahead, MOUTH.up, 'acid', 11);
    yield* during(TELL_MS, () => this.face());
    // De garganta cheia, espera a hora em que ele não escapa
    let shot = null as Shot | null;
    yield* during(s.hold, () => {
      this.face();
      this.setOrigin(0.5 + between(-0.7, 0.7) / this.width, this.originY);
      shot = this.aimed;
      return !shot || shot.odds < habits.nerve || shot.ms < this.player.spared;
    });
    this.setOrigin(0.5, this.originY);
    if (!shot || this.playerGone) return this.spent([200, 400]);
    this.play('spitter-spit');
    this.cry('attack');
    this.ctx.combat.launch(this, spit, this.mouth.x, this.mouth.y, shot.angle, shot.speed);
    habits.shot(shot);
    this.stand = this.x;
    this.spat = 160;
    yield 170;
    this.spent(s.rest);
    if (this.hopIn <= 0) yield* this.hop();
  }

  /** Salta para um lugar melhor: à vista dele, na distância de cuspir e longe de onde estava */
  private *hop(): Script {
    const s = MONSTERS.spitter;
    this.body.setVelocityX(0);
    this.face();
    this.play('spitter-swell');
    yield 90;
    const away = this.dodge(s.keep[1], s.hop);
    this.hopIn = away ? between(...HOP_REST) : 400;
    if (!away) return;
    this.face();
    this.play('spitter-leap');
    yield* this.landing();
    this.body.setVelocityX(0);
    yield 60;
  }

  protected override interrupted() {
    super.interrupted();
    this.setOrigin(0.5, this.originY);
  }
}
