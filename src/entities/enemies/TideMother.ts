import Phaser from 'phaser';
import { MONSTER_ATTACKS, MONSTERS } from '../../data/monsters';
import { hold, play } from '../../systems/Audio';
import { fxOf } from '../../systems/Fx';
import { during, type Script } from '../../systems/Script';
import { Brain } from './boss/Brain';
import { TELL_MS, type EnemyContext } from './Enemy';
import { FormBoss } from './FormBoss';

const { Clamp: clamp, Between: int } = Phaser.Math;
const STATS = MONSTERS.tidemother;

/**
 * A Mãe das Marés, chefe do Ato 2: a Carapaça (o ermitão dentro do sino), a rainha que nasce do bronze e o Lamento, a
 * noiva afogada que ela prendia (FormBoss). Dorme até `wake` (gatilho da arena).
 */
export class TideMother extends FormBoss {
  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'tidemother', ctx, (boss) => new Queen(boss));
  }
}

type Move = 'wave' | 'spines' | 'whirl' | 'summon' | 'geysers';
/** Força com que o redemoinho puxa (mesma conta das correntes do Level) */
const WHIRL_PULL = 5;
/** Alcance da descarga no fim do redemoinho (px) */
const WHIRL_BURST = 140;
/** Pés do jogador tão acima dos dela (px): está numa viga, a onda não alcança */
const HIGH = 70;
/** Parado no mesmo lugar por este tempo (ms): o gêiser sobe embaixo dele */
const CAMPING = 3600;

/**
 * O corpo original. Três humores, pela vida: no 1º, ondas pelo chão, leque de espinhos e redemoinho que puxa (a investida
 * escapa); no 2º, mais depressa e com afogados; no 3º, gêiseres sobem do chão onde as bolhas avisam.
 */
class Queen extends Brain<Move> {
  private mood = 1;

  /** Quanto dura o aviso de cada golpe: encurta a cada humor */
  private get haste() {
    return 1 - (this.mood - 1) * 0.18;
  }

  protected perform(move: Move) {
    this.boss.face();
    this.boss.body.setVelocityX(0);
    return this[move]();
  }
  protected override settle() {
    super.settle();
    this.rest = [1200, 950, 700][this.mood - 1];
  }

  protected weights() {
    const { dx, above } = this.gap;
    const high = above > HIGH;
    const camp = this.camped > CAMPING;
    return {
      wave: high ? 0.2 : dx > 110 ? 2.4 : 1.4,
      spines: high ? 3 : dx < 120 ? 0.8 : 2,
      whirl: high ? 0.6 : dx < 130 ? 2.4 : 1.4,
      summon: this.mood > 1 && this.boss.followers < 2 ? 1.2 : 0,
      geysers: camp ? 5 : this.mood > 2 ? 2.6 : 0,
    };
  }

  /** Entre os golpes, arrasta-se na direção do jogador */
  protected roam() {
    const { boss } = this;
    boss.face();
    const far = this.gap.dx > 220 && !boss.hitWall;
    boss.body.setVelocityX(far ? boss.dir * STATS.speed * (1 + (this.mood - 1) * 0.3) : 0);
    if (far) boss.stride('tidemother-walk', STATS.speed);
    else boss.pose('idle');
  }

  override hurt() {
    const mood = this.left > 2 / 3 ? 1 : this.left > 1 / 3 ? 2 : 3;
    if (mood === this.mood) return;
    this.stop();
    this.mood = mood;
    this.script.run(this.turn());
  }
  override get tint() {
    return this.mood > 2 ? 0x9affef : 0xffffff;
  }

  /** Mudou de humor: para tudo, grita e já mostra o golpe novo */
  private *turn(): Script {
    this.boss.bellow('scream');
    yield 860;
    yield* this.perform(this.mood > 2 ? 'geysers' : 'summon');
  }

  // ---------- golpes ----------
  /** Ergue os braços e bate na água: uma onda corre para cada lado (pule por cima); do 2º humor em diante, duas vezes */
  private *wave(): Script {
    const { boss } = this;
    boss.pose('raise');
    boss.cry('windup');
    yield this.ready(650 * this.haste);
    for (let n = this.mood > 1 ? 2 : 1; n > 0; n--) {
      boss.pose('slam', true);
      boss.shake(300, 0.012);
      if (n === 1) boss.cry('attack');
      play('slam.2', boss);
      play('blast.tide.1', boss, { vol: 0.8 });
      for (const side of [1, -1]) boss.ctx.combat.launch(boss, MONSTER_ATTACKS.wave, boss.x + side * 60, boss.y - 13, side > 0 ? 0 : Math.PI);
      yield 540;
    }
  }

  /** Grita e solta um leque de espinhos de coral, com o meio na direção do jogador */
  private *spines(): Script {
    const { boss } = this;
    boss.pose('scream', true);
    boss.setTint(0xb0fff4);
    boss.cry('windup');
    yield this.ready(540 * this.haste);
    boss.setTint(this.tint);
    boss.face();
    const [x, y] = [boss.x + boss.dir * 20, boss.y - 70];
    const to = boss.player.body.center;
    const aim = Math.atan2(to.y - y, to.x - x);
    const side = this.mood > 1 ? 4 : 3;
    for (let i = -side; i <= side; i++) boss.ctx.combat.launch(boss, MONSTER_ATTACKS.spine, x, y, aim + i * 0.18);
    boss.cry('attack');
    play('blast.coral.0', boss);
    yield 720;
  }

  /** Redemoinho: puxa o jogador para perto e, no fim, solta uma descarga em volta */
  private *whirl(): Script {
    const { boss } = this;
    const fx = fxOf(boss.scene);
    boss.pose('whirl');
    boss.cry('windup');
    fx?.ripple(boss.x, boss.y - 50, 220, 'tide', 600);
    let told = false;
    yield* during(1800, (k, dt) => {
      const p = boss.player;
      if (!told && (1 - k) * 1800 <= TELL_MS) {
        told = true;
        boss.tell(0, 96);
      }
      if (!p.dead && !p.dashing) {
        const pull = Math.min(1, (WHIRL_PULL * dt) / 1000);
        const toward = Math.sign(boss.x - p.x) * STATS.pull * (1 + (this.mood - 1) * 0.25);
        p.body.velocity.x += (toward - p.body.velocity.x) * pull;
      }
      hold('whirl', 'near.current', boss, { vol: 3, pitch: 0.7, rise: 0.5, fall: 0.4 });
      if (Math.random() < dt / 60) this.bubble(boss.x + int(-160, 160), boss.y - int(0, 60));
    });
    const [x, y] = [boss.x, boss.y - 40];
    fx?.discharge(x, y, WHIRL_BURST - 20, 'tide');
    play('discharge', boss);
    play('blast.tide.1', boss, { vol: 0.8 });
    boss.shake(250, 0.01);
    const p = boss.player;
    if (Math.hypot(p.x - x, p.body.center.y - y) < WHIRL_BURST) p.contactHit(x, STATS.damage, boss, 500, -400);
    boss.pose('idle');
    yield 520;
  }

  /** Chama afogados dos dois lados da arena */
  private *summon(): Script {
    const { boss } = this;
    const { x, y, w, h } = boss.arena;
    boss.pose('scream', true);
    boss.cry('attack');
    boss.shake(400, 0.008);
    for (const at of [x + 64, x + w - 64]) boss.summon('drowned', at, y + h);
    yield 900;
  }

  /** Gêiseres: bolhas sobem do chão perto do jogador e, logo depois, o jato */
  private *geysers(): Script {
    const { boss } = this;
    const { x, y, w, h } = boss.arena;
    this.camped = 0;
    boss.pose('raise');
    boss.cry('windup');
    yield 300;
    // O primeiro sobe embaixo dele; os outros, em volta
    const count = this.mood > 2 ? 7 : 4;
    for (let i = 0; i < count; i++) {
      this.spout(clamp(boss.player.x + (i ? int(-220, 220) : 0), x + 32, x + w - 32), y + h - 4);
      yield 190;
    }
    yield 720;
  }

  private spout(x: number, y: number) {
    const { boss } = this;
    const { time } = boss.scene;
    for (let k = 0; k < 5; k++) time.delayedCall(k * 90, () => this.bubble(x + int(-8, 8), y));
    play('vent', { x, y });
    // O jato já anunciado sobe mesmo que ela mude de humor; se morrer, não
    time.delayedCall(520, () => {
      if (!boss.alive || boss.form !== 2) return;
      boss.ctx.combat.launch(boss, MONSTER_ATTACKS.geyser, x, y, -Math.PI / 2);
      play('blast.tide.0', { x, y });
    });
  }

  /** Bolha que sobe e some (aviso e enfeite) */
  private bubble(x: number, y: number) {
    fxOf(this.boss.scene)?.pixels.mote({ kind: 'bubble', heat: 'tide', x, y, vx: 0, vy: -int(70, 130), size: int(2, 4), life: 500 });
  }
}
