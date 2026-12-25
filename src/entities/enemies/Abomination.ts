import Phaser from 'phaser';
import { MONSTER_ATTACKS, MONSTERS } from '../../data/monsters';
import { play } from '../../systems/Audio';
import { fxOf, STONE } from '../../systems/Fx';
import { FRAME, type Script } from '../../systems/Script';
import { Brain } from './boss/Brain';
import { TELL_MS, type EnemyContext } from './Enemy';
import { FormBoss } from './FormBoss';

const { Clamp: clamp, Between: int } = Phaser.Math;
const STATS = MONSTERS.abomination;

/**
 * A Abominação, chefe do Ato 1: o Cavaleiro, o corpo que cresceu dentro da armadura dele e o Espectro que estava preso na
 * carne (FormBoss). Dorme até `wake` (gatilho da arena).
 */
export class Abomination extends FormBoss {
  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'abomination', ctx, (boss) => new Flesh(boss));
  }
}

type Move = 'slam' | 'vomit' | 'charge' | 'summon' | 'rain';
/** Pés do jogador tão acima dos dela (px): está numa viga, a onda de choque não alcança */
const HIGH = 70;
/** Parado no mesmo lugar por este tempo (ms): o teto cai em cima */
const CAMPING = 3600;

/**
 * O corpo original. Três humores, pela vida: no 1º, pancada com onda de choque, vômito de ácido e investida; no 2º, mais
 * depressa e com larvas; no 3º, enfurecida, investe de uma parede à outra e faz o teto desabar.
 */
class Flesh extends Brain<Move> {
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
      slam: high ? 0.2 : dx < 220 ? 3 : 1,
      vomit: high ? 3 : dx < 140 ? 0.6 : 2,
      charge: high ? 0.4 : dx > 200 ? 2.2 : 0.8,
      summon: this.mood > 1 && this.boss.followers < 2 ? 1.2 : 0,
      rain: camp ? 5 : this.mood > 2 ? 2.4 : 0,
    };
  }

  /** Entre os golpes, anda devagar na direção do jogador */
  protected roam() {
    const { boss } = this;
    boss.face();
    const far = this.gap.dx > 200 && !boss.hitWall;
    boss.body.setVelocityX(far ? boss.dir * STATS.speed * (1 + (this.mood - 1) * 0.3) : 0);
    if (far) boss.stride('abomination-walk', STATS.speed);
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
    return this.mood > 2 ? 0xff9090 : 0xffffff;
  }

  /** Mudou de humor: para tudo, urra e já mostra o golpe novo */
  private *turn(): Script {
    this.boss.bellow('roar');
    yield 860;
    yield* this.perform(this.mood > 2 ? 'rain' : 'summon');
  }

  // ---------- golpes ----------
  /** Ergue o tentáculo e bate: uma onda de choque corre para cada lado (pule por cima); no 3º humor, duas vezes */
  private *slam(): Script {
    const { boss } = this;
    boss.pose('raise');
    boss.cry('windup');
    yield this.ready(650 * this.haste);
    for (let n = this.mood > 2 ? 2 : 1; n > 0; n--) {
      boss.pose('slam', true);
      boss.shake(300, 0.012);
      play('slam.2', boss);
      boss.cry('attack');
      for (const side of [1, -1]) boss.ctx.combat.launch(boss, MONSTER_ATTACKS.shock, boss.x + side * 60, boss.y - 13, side > 0 ? 0 : Math.PI);
      yield 500;
    }
  }

  /** Abre a bocarra e vomita ácido em arcos: um cai em cima do jogador, os outros antes e depois dele */
  private *vomit(): Script {
    const { boss } = this;
    boss.pose('retch');
    boss.cry('windup');
    yield this.ready(520 * this.haste);
    boss.face();
    boss.pose('vomit');
    const [x, y] = [boss.x + boss.dir * 30, boss.y - 44];
    const to = boss.player.body.center;
    const dx = Math.max(40, Math.abs(to.x - x));
    const up = y - to.y;
    // Arco que passa pelo jogador: quanto mais alto ele estiver, mais em pé
    const over = Math.max(70, dx * 0.9);
    const slope = (Math.max(0, up) + over) / dx;
    const g = boss.scene.physics.world.gravity.y;
    const speed = Math.min(1050, Math.sqrt((g * dx * dx * (1 + slope * slope)) / (2 * Math.max(40, dx * slope - up))));
    const angle = Math.atan(slope);
    const side = this.mood > 1 ? 3 : 2;
    for (let i = -side; i <= side; i++)
      boss.ctx.combat.launch(boss, MONSTER_ATTACKS.acid, x, y, boss.dir > 0 ? -angle : angle - Math.PI, speed * (1 + i * 0.2));
    boss.cry('attack');
    play('blast.acid.1', boss, { vol: 0.6 });
    yield 720;
  }

  /** Treme vermelha e investe até bater na parede; no 3º humor, volta de uma parede à outra antes de ficar tonta */
  private *charge(): Script {
    const { boss } = this;
    for (let n = this.mood > 2 ? 2 : 1; n > 0; n--) {
      boss.face();
      boss.setTint(0xff5050);
      boss.pose('brace');
      boss.cry('windup');
      yield this.ready(700 * this.haste) - TELL_MS;
      boss.tell(44, 54);
      yield TELL_MS;
      boss.setTint(this.tint);
      boss.pose('charge');
      boss.cry('attack');
      boss.contactDamage = Math.round(STATS.damage * 1.3);
      let t = 0;
      while (t < 2200 && !(t > 80 && boss.hitWall)) {
        boss.body.setVelocityX(boss.dir * STATS.charge);
        t += yield FRAME;
      }
      boss.contactDamage = STATS.damage;
      boss.body.setVelocityX(0);
      if (t >= 2200) return;
      boss.thud();
      play('collapse', boss, { vol: 0.6 });
      if (n > 1) yield 160;
    }
    // Atordoada um instante: a hora de punir
    boss.pose('stun');
    yield 1150;
  }

  /** Invoca larvas dos dois lados da arena */
  private *summon(): Script {
    const { boss } = this;
    const { x, y, w, h } = boss.arena;
    boss.pose('roar', true);
    boss.cry('attack');
    boss.shake(400, 0.008);
    for (const at of [x + 64, x + w - 64]) boss.summon('larva', at, y + h);
    yield 900;
  }

  /** Pancada que faz o teto desabar perto do jogador (o pó cai antes, avisando onde) */
  private *rain(): Script {
    const { boss } = this;
    const { x, y, w } = boss.arena;
    this.camped = 0;
    boss.pose('raise');
    boss.cry('windup');
    yield this.ready(420 * this.haste);
    boss.pose('slam', true);
    boss.shake(500, 0.01);
    play('slam.1', boss);
    play('quake', boss, { delay: 0.1 });
    // A primeira cai em cima dele; as outras, em volta
    const count = this.mood > 2 ? 8 : 5;
    for (let i = 0; i < count; i++) {
      const at = clamp(boss.player.x + (i ? int(-230, 230) : 0), x + 32, x + w - 32);
      this.crumble(at, y + 8);
      yield 170;
    }
    yield 700;
  }

  /** Terra que escorre do teto e, logo depois, a pedra */
  private crumble(x: number, y: number) {
    const { boss } = this;
    const { scene, ctx } = boss;
    const fx = fxOf(scene);
    scene.time.addEvent({
      delay: 70,
      repeat: 5,
      callback: () => {
        fx?.puff('p', 'dust', x + int(-10, 10), y + 4, { vy: 44 });
        fx?.chips(x + int(-10, 10), y + 2, STONE, 2, { angle: Math.PI / 2, spread: 0.4, speed: [30, 110] });
      },
    });
    // A pedra já solta cai mesmo que ela mude de humor; se morrer, não
    scene.time.delayedCall(450, () => boss.alive && boss.form === 2 && ctx.combat.launch(boss, MONSTER_ATTACKS.rock, x, y, Math.PI / 2));
  }
}
