import { PLAYER } from '../../config';
import { DT, type Mover, type Nav } from '../../systems/Nav';
import { rules } from '../../systems/Settings';
import type { Player } from '../Player';
import type { Point } from './Hunter';

// O que os monstros aprendem vendo o jogador. A cada instante, os jeitos que ele tem de continuar (seguir, parar, voltar,
// pular...) são simulados na física do jogo; pouco depois, vê-se qual deles aconteceu, e o que se repete passa a pesar mais.
// Quem atira escolhe o tiro que pega o maior número desses futuros, e não um ponto à frente dele.

/** Até onde se prevê (passos de 1/60 s) */
const AHEAD = 72;
/** Daqui a `after` passos ele aperta para `steer` (1: para onde já ia; 0: solta; -1: para trás) e, se `leap`, pula */
const WAYS = [0, 8].flatMap((after) => [1, 0, -1].flatMap((steer) => [false, true].map((leap) => ({ after, steer, leap }))));

/** Um jeito de o jogador continuar: onde está a cada passo, e a chance (todos somam 1) */
interface Future {
  odds: number;
  x: Float32Array;
  feet: Float32Array;
}

/** O que ele faz agora: cada um tem os seus hábitos */
type Stance = 'run' | 'still' | 'rise' | 'fall';
/** Chance de cada rumo (segue, solta, volta) e de pular, antes de conhecê-lo */
const GUESS: Record<Stance, { steer: Record<number, number>; leap: number }> = {
  run: { steer: { 1: 0.62, 0: 0.16, [-1]: 0.22 }, leap: 0.2 },
  still: { steer: { 1: 0.2, 0: 0.6, [-1]: 0.2 }, leap: 0.2 },
  rise: { steer: { 1: 0.6, 0: 0.2, [-1]: 0.2 }, leap: 0.35 },
  fall: { steer: { 1: 0.6, 0: 0.2, [-1]: 0.2 }, leap: 0.2 },
};
const guess = (s: Stance) => WAYS.map(({ steer, leap }) => (GUESS[s].steer[steer] * (leap ? GUESS[s].leap : 1 - GUESS[s].leap)) / 2);
const each = <T>(make: (s: Stance) => T): Record<Stance, T> => ({ run: make('run'), still: make('still'), rise: make('rise'), fall: make('fall') });

/** Os hábitos valem de uma fase para a outra: solto e debaixo de tiro (este, contado em tiros) */
const free = each(guess);
const wary = each(() => WAYS.map(() => 0));
/** Quanto cada observação ensina, quanto a de um tiro vale na próxima e quantos tiros valem tanto quanto o jeito solto */
const LEARN = 0.04;
const FADE = 0.9;
const TRUST = 4;
/** De quanto em quanto tempo observa (ms), a quantos passos confere, e o erro (px) que ainda conta como acerto */
const WATCH_MS = 110;
const WATCH_AHEAD = 17;
const BLUR = 13;
/** Longe assim de tudo o que se previu (px), ele foi empurrado ou lançado: não ensina nada */
const ODD = 70;
/** Tolerância das contas (px): só vale o acerto com folga */
const SLACK = 2;
/** Um número que vai do jeito ousado ao cuidadoso */
export interface Lean {
  bold: number;
  careful: number;
}
/**
 * Quem atira quer acertar uma parte dos tiros (`spit`, em data/difficulty.ts: três em cada quatro no FÁCIL). Errando mais que
 * isso, fica cuidadoso: só atira com mais certeza, de voo curto e com mais força; acertando mais, arrisca. Cada tiro pesa
 * CAUTION, e cada acerto desconta mais que isso: na parte que ele quer, os dois se anulam.
 */
const CAUTION = 0.15;
const NERVE: Lean = { bold: 0.55, careful: 0.95 };
/** Voo mais longo que isto (ms) dá tempo de sair de baixo: só serve contra quem está plantado há ROOTED vezes o que ele dura */
const QUICK: Lean = { bold: 660, careful: 300 };
const ROOTED = 4;
let care = 0.45;
/** O que vale pegar só com o respingo */
const SPLASH_WORTH = 0.7;

/** O que voa: velocidade máxima (px/s), tamanho e alcance do estouro (px), e a gravidade (0: em linha reta) */
export interface Throw {
  top: number;
  size: number;
  splash: number;
  gravity: number;
}
/** Um tiro escolhido; `odds` = a chance de pegar o jogador */
export interface Shot {
  angle: number;
  speed: number;
  ms: number;
  odds: number;
}

interface Trial {
  due: number;
  stance: Stance;
  shot: boolean;
  x: number[];
  feet: number[];
}

export class Habits {
  private readonly futures: Future[] = WAYS.map(() => ({ odds: 0, x: new Float32Array(AHEAD), feet: new Float32Array(AHEAD) }));
  private stance: Stance = 'still';
  private clock = 0;
  private seen = -1;
  private watchIn = 0;
  /** Há quanto tempo ele não sai do lugar (ms) */
  private planted = 0;
  private trials: Trial[] = [];

  constructor(
    private nav: Nav,
    private player: Player,
  ) {}

  /** A cada quadro: vê no que deram as previsões e faz outra de vez em quando */
  update(delta: number) {
    this.clock += delta;
    this.watchIn -= delta;
    this.planted = this.player.onGround && Math.abs(this.player.body.velocity.x) < 30 ? this.planted + delta : 0;
    if (this.player.dead || this.player.stunned) this.trials = [];
    this.trials = this.trials.filter((t) => {
      if (this.clock < t.due) return true;
      this.learn(t);
      return false;
    });
    if (this.watchIn > 0 || this.player.dead) return;
    this.watchIn = WATCH_MS;
    this.expect(WATCH_AHEAD, false);
  }

  /** Entre o ousado e o cuidadoso, conforme tem acertado */
  lean({ bold, careful }: Lean) {
    return bold + (careful - bold) * care;
  }
  /** Com que certeza vale atirar */
  get nerve() {
    return this.lean(NERVE);
  }

  /** Um tiro saiu: ver como ele reage (conta como erro até acertar) */
  shot({ ms }: Shot) {
    this.expect(Math.min(AHEAD, Math.max(1, Math.round(ms / 1000 / DT))), true);
    care = Math.min(1, care + CAUTION);
  }
  /** E pegou */
  hit() {
    care = Math.max(0, care - CAUTION / rules().spit);
  }

  private expect(steps: number, shot: boolean) {
    const futures = this.foresee();
    this.trials.push({
      due: this.clock + steps * DT * 1000 - 1,
      stance: this.stance,
      shot,
      x: futures.map((f) => f.x[steps - 1]),
      feet: futures.map((f) => f.feet[steps - 1]),
    });
  }

  private learn({ stance, shot, x, feet }: Trial) {
    const { player } = this;
    const near = x.map((at, i) => Math.hypot(at - player.x, feet[i] - player.y));
    if (Math.min(...near) > ODD) return;
    const known = this.odds(stance);
    const like = near.map((d, i) => (known[i] + 0.01) * Math.exp(-((d / BLUR) ** 2) / 2) + 1e-9);
    const all = like.reduce((a, b) => a + b);
    const table = shot ? wary[stance] : free[stance];
    like.forEach((l, i) => (table[i] = shot ? table[i] * FADE + l / all : table[i] + (l / all - table[i]) * LEARN));
  }

  /** A chance de cada jeito: o de sempre, corrigido pelo que ele fez nos últimos tiros */
  private odds(stance: Stance) {
    const shots = wary[stance];
    const all = shots.reduce((a, b) => a + b, TRUST);
    return free[stance].map((o, i) => (o * TRUST + shots[i]) / all);
  }

  /** Os futuros do jogador a partir de agora */
  private foresee() {
    if (this.seen === this.clock) return this.futures;
    this.seen = this.clock;
    const { player } = this;
    const { x: vx, y: vy } = player.body.velocity;
    const ground = player.onGround;
    const moving = Math.abs(vx) > 40;
    this.stance = ground ? (moving ? 'run' : 'still') : vy < 0 ? 'rise' : 'fall';
    // Parado, "seguir" é fugir de quem ele tem na mira
    const heading = moving ? Math.sign(vx) : -player.facing;
    const odds = this.odds(this.stance);
    const size = { w: PLAYER.width, h: PLAYER.height };
    WAYS.forEach(({ after, steer, leap }, n) => {
      const future = this.futures[n];
      future.odds = odds[n];
      const p: Mover = { x: player.x, y: player.y, vx, vy };
      let down = ground;
      let jump = leap;
      for (let i = 0; i < AHEAD; i++) {
        pace(p, i < after ? (moving ? heading : 0) : steer * heading, down);
        if (jump && i >= after) {
          if (down) p.vy = -PLAYER.jumpVelocity;
          else if (p.vy < -150) p.vy *= PLAYER.jumpCutFactor;
          else if (player.canDoubleJump) p.vy = -PLAYER.jumpVelocity * PLAYER.doubleJumpFactor;
          // Caindo sem o pulo duplo: pula assim que pousar
          jump = !down && p.vy > -150 && !player.canDoubleJump;
        }
        down = this.nav.step(size, p);
        future.x[i] = p.x;
        future.feet[i] = p.y;
      }
    });
    return this.futures;
  }

  /** De `from`, o arremesso que pega mais futuros do jogador; null: nenhum pega */
  aim(from: Point, what: Throw): Shot | null {
    const futures = this.foresee();
    const { top, gravity } = what;
    const longest = Math.min(AHEAD, Math.max(this.lean(QUICK), this.planted / ROOTED) / 1000 / DT);
    let best: Shot | null = null;
    let worth = 0;
    const targets = [...futures].sort((a, b) => b.odds - a.odds).slice(0, 7);
    for (const f of targets) {
      for (const up of [12, 20, 27]) {
        let first = 0;
        for (let k = 3; k <= longest && (!first || (gravity && k <= first + 40)); k++) {
          const t = k * DT;
          const vx = (f.x[k - 1] - from.x) / t;
          // A física soma a gravidade antes de andar: cai meio passo a mais que na conta contínua
          const vy = (f.feet[k - 1] - up - from.y) / t - (gravity * (t + DT)) / 2;
          const speed = Math.hypot(vx, vy);
          if (speed > top) continue;
          if (!first) first = k;
          else if ((k - first) % 13) continue;
          const odds = this.judge(from, vx, vy, what);
          // Entre dois quase iguais, o que chega antes
          const w = odds - k * 0.002;
          if (odds > 0.05 && w > worth) [best, worth] = [{ angle: Math.atan2(vy, vx), speed, ms: t * 1000, odds }, w];
        }
      }
    }
    return best;
  }

  /** Quanto do futuro do jogador este arremesso pega */
  private judge(from: Point, vx: number, vy: number, { size, splash, gravity }: Throw) {
    const { futures, nav } = this;
    const half = size / 2 - SLACK;
    const side = PLAYER.width / 2 + half;
    let { x, y } = from;
    let odds = 0;
    let missed = futures;
    for (let i = 0; i < AHEAD && missed.length; i++) {
      vy += gravity * DT;
      x += vx * DT;
      y += vy * DT;
      const at = i;
      const [px, py] = [x, y];
      missed = missed.filter((f) => {
        const up = f.feet[at] - py;
        if (Math.abs(px - f.x[at]) > side || up < -half || up > PLAYER.height + half) return true;
        odds += f.odds;
        return false;
      });
      if (!nav.blocks(x, y, size)) continue;
      for (const f of missed) {
        const dx = Math.max(0, Math.abs(x - f.x[i]) - PLAYER.width / 2);
        const dy = Math.max(0, y - f.feet[i], f.feet[i] - PLAYER.height - y);
        if (Math.hypot(dx, dy) < splash * 0.8 && nav.clear(x, y, f.x[i], f.feet[i] - PLAYER.height / 2)) odds += f.odds * SPLASH_WORTH;
      }
      break;
    }
    return odds;
  }
}

/** Anda como o jogador: a mesma aceleração e o mesmo freio, no chão e no ar */
function pace(p: Mover, dir: number, ground: boolean) {
  const brake = (ground ? PLAYER.groundDecel : PLAYER.airDecel) * DT;
  if (!dir || Math.abs(p.vx) > PLAYER.maxSpeed) {
    p.vx = Math.abs(p.vx) <= brake ? 0 : p.vx - Math.sign(p.vx) * brake;
    return;
  }
  const turning = p.vx && Math.sign(p.vx) !== dir ? brake : 0;
  const v = p.vx + dir * ((ground ? PLAYER.groundAccel : PLAYER.airAccel) * DT + turning);
  p.vx = Math.max(-PLAYER.maxSpeed, Math.min(PLAYER.maxSpeed, v));
}
