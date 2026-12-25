import Phaser from 'phaser';
import type { Combat } from '../combat/Combat';
import type { Target } from '../combat/types';
import { GRAVITY } from '../config';
import type { WeaponDef } from '../data/weapons';
import type { Player } from '../entities/Player';
import { Swinger } from '../systems/Swings';
import type { Stick } from './pads';

// A mira de quem não tem mouse. Automática, fica no inimigo mais perto que esteja à vista; o outro analógico, sempre que é
// empurrado, manda nela. Sem ninguém e sem o analógico, aponta para onde ele vai. Desligada nas opções, só o analógico mira.

/** Algo em que dá para mirar: a caixa dele e a velocidade (px/s) */
export interface Mark {
  id: object;
  left: number;
  top: number;
  right: number;
  bottom: number;
  vx: number;
  vy: number;
  /** Alavanca, olho rúnico ou carga: só na falta de inimigo */
  prop?: boolean;
}

/** O que a mira automática enxerga na cena */
export interface Quarry {
  foes: () => Mark[];
  /** Objetos do cenário que um tiro quebra */
  things: () => Mark[];
  clear: (x1: number, y1: number, x2: number, y2: number) => boolean;
}

/** O que ele está pedindo neste quadro */
export interface Wish {
  /** O analógico que anda, e o que mira */
  push: Stick;
  turn: Stick;
  attack: boolean;
  arm: boolean;
  auto: boolean;
  /** Empurrar o que anda para cima também aponta para cima (na tela, isso pula) */
  climbs: boolean;
}

type Spot = { x: number; y: number };
type View = Phaser.Geom.Rectangle;

const { Clamp: clamp, Angle, DegToRad: rad, Distance } = Phaser.Math;

/** Meia-vida da mira até o alvo (ms): na campanha, quase na hora; contra gente, ela se atrasa e só nota quem já está à vista há um tempo */
const PACE = { hunt: 34, duel: 95, hand: 18, notice: 190 } as const;
/** Quanto de um projétil lento é antecipado em cada caso */
const LEAD = { hunt: 1, duel: 0.5 } as const;
/** Custo (vezes a distância) de quem já está na mira e de quem fica para o lado contrário ao que ele anda */
const COST = { kept: 0.78, behind: 1.3 } as const;
/** Lâmina e braço: em quem está mais longe que isto ela nem repara; com o braço ou a carga, repara mais longe (px) */
const NEAR = { blade: 170, arm: 320 } as const;
/** Alavancas e olhos, e os objetos que quebram: até onde (px) */
const PROP_REACH = 420;
const THING_REACH = 170;
/** Depois de atacar, ainda encara o alvo por este tempo, mesmo correndo para o outro lado (ms) */
const FACE_MS = 900;
/** O analógico da mira: força a partir da qual o rumo conta, por quanto tempo a mira fica depois de solto (ms) e quanto se ajeita no alvo (rad) */
const HAND = { firm: 0.3, stay: 170, help: rad(9) } as const;
/** Rumo do analógico que anda, a partir do horizonte: dali em diante a mira vai na diagonal, e dali na vertical */
const SLANT = rad(35);
const STEEP = rad(62);
/** Distância da mira desenhada quando não há alvo (px) */
const AHEAD = { gun: 122, blade: 74 } as const;
/** Do alvo, ao menos isto precisa aparecer na tela (px) */
const INSIDE = 7;

/** Ângulo para um projétil que cai chegar lá; longe demais, o que o leva mais longe */
function lob({ x: dx, y: dy }: Spot, speed: number, weight: number) {
  const g = GRAVITY * weight;
  const [x, v2] = [Math.abs(dx), speed * speed];
  const left = v2 * v2 - g * (g * x * x - 2 * dy * v2);
  const rise = left >= 0 ? Math.atan2(v2 - Math.sqrt(left), g * x) : Math.PI / 4;
  return Math.atan2(-Math.sin(rise), Math.cos(rise) * (Math.sign(dx) || 1));
}
const nearestIn = (m: Mark, { x, y }: Spot): Spot => ({ x: clamp(x, m.left, m.right), y: clamp(y, m.top, m.bottom) });
const middle = (m: Mark): Spot => ({ x: (m.left + m.right) / 2, y: (m.top + m.bottom) / 2 });

export class Marksman {
  /** Em quem ela está presa */
  private lock: Mark | null = null;
  private way: 'lock' | 'hand' | 'free' = 'free';
  private angle: number | null = null;
  /** O último rumo dado à mão, e quanto ele ainda vale (ms) */
  private turned = 0;
  private stay = 0;
  private facing = 0;
  private striking = false;
  /** Contra gente: há quanto tempo cada um está à vista (ms) */
  private noticed = new Map<object, number>();

  constructor(
    private quarry: Quarry,
    /** Contra outros jogadores */
    private duel = false,
  ) {}

  /** O mouse assumiu: a próxima vez começa de onde ele olha */
  rest() {
    this.angle = null;
    this.lock = null;
  }

  /** Para onde ele mira neste quadro (radianos) */
  take(player: Player, wish: Wish, view: View, delta: number): number {
    const from = { x: player.x, y: player.muzzleY };
    const { turn, attack, arm, auto } = wish;
    const strike = attack || arm;
    // O primeiro tiro já sai no alvo
    const sudden = strike && !this.striking && !this.duel;
    this.striking = strike;
    this.facing = strike ? FACE_MS : this.facing - delta;
    this.angle ??= player.facing > 0 ? 0 : Math.PI;

    const marks = auto ? this.quarry.foes().filter((m) => this.seen(m, view)) : [];
    if (this.duel) this.watch(marks, from, delta);
    let goal: number;
    let pace: number = this.duel ? PACE.duel : PACE.hunt;
    if (turn.force > 0 || this.stay > 0) {
      this.stay = turn.force > 0 ? HAND.stay : this.stay - delta;
      if (turn.force >= HAND.firm) this.turned = Math.atan2(turn.y, turn.x);
      this.lock = this.along(marks, from, this.turned);
      this.way = this.lock ? 'lock' : 'hand';
      if (!this.lock) pace = PACE.hand;
      goal = this.lock ? this.bearing(player, from, this.lock) : this.turned;
    } else {
      this.lock = this.forced(player, wish) ? null : this.pick(player, marks, from, view, wish);
      this.way = this.lock ? 'lock' : 'free';
      goal = this.lock ? this.bearing(player, from, this.lock) : this.free(player, wish);
    }
    // Do outro lado, ele se vira com a arma na mesma altura e só então a acerta
    if (Math.cos(this.angle) * Math.cos(goal) < 0) this.angle = Math.PI - this.angle;
    this.angle = Angle.Wrap(sudden ? goal : this.angle + Angle.Wrap(goal - this.angle) * (1 - Math.exp(-delta / pace)));
    return this.angle;
  }

  /** Onde a mira se desenha agora (px do mundo) e quanto aparece: em cima do alvo, ou à frente dele */
  place(player: Player) {
    const from = { x: player.x, y: player.muzzleY };
    const current = this.lock && this.refresh(this.lock);
    const angle = this.angle ?? 0;
    const far = player.duelist ? AHEAD.blade : AHEAD.gun;
    const at = current ? middle(current) : { x: from.x + Math.cos(angle) * far, y: from.y + Math.sin(angle) * far };
    return { ...at, strength: this.way === 'free' ? 0.45 : 1, lock: this.lock?.id ?? null };
  }

  // ---------- quem ----------
  private seen(m: Mark, { left, right, top, bottom }: View) {
    return m.right > left + INSIDE && m.left < right - INSIDE && m.bottom > top + INSIDE && m.top < bottom - INSIDE;
  }
  /** O alvo de agora, onde ele está depois da física deste quadro */
  private refresh({ id, prop }: Mark) {
    return prop ? this.lock : (this.quarry.foes().find((m) => m.id === id) ?? this.lock);
  }
  private watch(marks: Mark[], from: Spot, delta: number) {
    const { noticed } = this;
    const now = new Map<object, number>();
    for (const m of marks) if (this.spot(from, m)) now.set(m.id, (noticed.get(m.id) ?? 0) + delta);
    this.noticed = now;
  }

  /** O mais perto à vista; na falta de inimigo, o que há para acionar e, atirando, para quebrar */
  private pick(player: Player, marks: Mark[], from: Spot, view: View, { push, attack, arm, auto }: Wish): Mark | null {
    if (!auto) return null;
    const { duelist } = player;
    const lean = Math.abs(push.x) * push.force > 0.3 ? Math.sign(push.x) : 0;
    const side = (m: Mark) => Math.sign(middle(m).x - from.x);
    const cost = (m: Mark) => {
      const gap = Distance.BetweenPoints(nearestIn(m, from), from);
      return gap * (m.id === this.lock?.id ? COST.kept : 1) * (lean && side(m) === -lean ? COST.behind : 1);
    };
    const best = (list: Mark[], reach: number) => {
      const near = list.map((m) => [cost(m), m] as const).filter(([c]) => c < reach);
      return near.sort(([a], [b]) => a - b).find(([, m]) => this.spot(from, m))?.[1] ?? null;
    };
    // Correndo sem atacar, ele olha para onde vai
    const turned = (m: Mark) => !lean || side(m) !== -lean || this.facing > 0;
    const known = (m: Mark) => !this.duel || (this.noticed.get(m.id) ?? 0) > PACE.notice;
    const foe = best(
      marks.filter((m) => !m.prop && turned(m) && known(m)),
      !duelist ? Infinity : arm || duelist.charging ? NEAR.arm : NEAR.blade,
    );
    if (foe) return foe;
    const ahead = (m: Mark) => side(m) !== -(lean || player.facing) || Math.abs(middle(m).x - from.x) < 20;
    const prop = best(
      marks.filter((m) => m.prop && ahead(m)),
      !duelist ? PROP_REACH : arm ? NEAR.arm : NEAR.blade,
    );
    if (prop || duelist || !attack || this.duel) return prop;
    return best(
      this.quarry.things().filter((m) => ahead(m) && this.seen(m, view)),
      THING_REACH,
    );
  }

  /** Mirando à mão: quem está quase na linha do analógico */
  private along(marks: Mark[], from: Spot, angle: number): Mark | null {
    let best: Mark | null = null;
    let least = Infinity;
    for (const m of marks) {
      const { x, y } = middle(m);
      const far = Math.hypot(x - from.x, y - from.y);
      const off = Math.abs(Angle.Wrap(Math.atan2(y - from.y, x - from.x) - angle));
      const size = Math.atan2(Math.min(m.right - m.left, m.bottom - m.top) / 2, Math.max(far, 16));
      if (off > HAND.help + size || off > least || !this.spot(from, m)) continue;
      [best, least] = [m, off];
    }
    return best;
  }

  // ---------- para onde ----------
  /** O ponto do corpo que dá para acertar daqui: o meio, ou o que a rocha deixa à vista */
  private spot(from: Spot, m: Mark): Spot | null {
    const { x, y } = middle(m);
    const tall = m.bottom - m.top;
    const spots = [{ x, y }, { x, y: m.top + tall * 0.25 }, { x, y: m.bottom - tall * 0.15 }, nearestIn(m, from)];
    return spots.find((p) => this.quarry.clear(from.x, from.y, p.x, p.y)) ?? null;
  }

  private bearing(player: Player, from: Spot, m: Mark) {
    const at = this.spot(from, m) ?? middle(m);
    const def: WeaponDef | null = player.duelist ? null : player.arsenal.def;
    const to = { x: at.x - from.x, y: at.y - from.y };
    // Em cima dele, o rumo não treme
    if (Math.abs(to.x) < 9 && m.top < from.y && m.bottom > from.y) return Math.cos(this.angle!) < 0 ? Math.PI : 0;
    if (def?.speed) {
      const time = Math.min(0.7, Math.hypot(to.x, to.y) / def.speed) * (this.duel ? LEAD.duel : LEAD.hunt);
      to.x += clamp(m.vx * time, -140, 140);
      to.y += clamp(m.vy * time, -60, 60);
    }
    return def?.speed && def.gravity ? lob(to, def.speed, Number(def.gravity)) : Math.atan2(to.y, to.x);
  }

  /** Quanto o analógico que anda sobe (positivo) ou desce, a partir do horizonte */
  private rise(player: Player, { push, climbs }: Wish) {
    if (push.force < 0.3) return 0;
    const up = Math.atan2(-push.y, Math.abs(push.x));
    // Com os pés no chão, para baixo é agachar
    return (up > 0 && !climbs) || (up < 0 && player.onGround) ? 0 : up;
  }
  /** Com a lâmina, apontar para o alto ou, no ar, para o chão vale mais que o alvo: é como se crava e se pendura */
  private forced(player: Player, wish: Wish) {
    return !!player.duelist && Math.abs(this.rise(player, wish)) > STEEP;
  }
  /** Sem alvo: para onde ele anda, ou para onde está virado */
  private free(player: Player, wish: Wish) {
    const { push } = wish;
    const side = Math.abs(push.x) * push.force > 0.3 ? Math.sign(push.x) : player.facing;
    const rise = this.rise(player, wish);
    const steps = Math.abs(rise) > STEEP ? 2 : Math.abs(rise) > SLANT ? 1 : 0;
    const angle = -Math.sign(rise) * steps * (Math.PI / 4);
    return Math.atan2(Math.sin(angle), Math.cos(angle) * side || side * 1e-6);
  }
}

const markOf = (t: Target): Mark => {
  const { left, top, right, bottom, velocity } = t.body;
  return { id: t, left, top, right, bottom, vx: velocity.x, vy: velocity.y, prop: t.prop };
};
/** Quem simula a luta enxerga os alvos do combate */
export const combatQuarry = (combat: () => Combat, player: () => Target): Quarry => ({
  foes: () =>
    combat()
      .foes(player())
      .filter((t) => !t.offAim)
      .map(markOf),
  things: () =>
    (combat().clutter?.standing ?? [])
      .filter((t) => !(t instanceof Swinger))
      .map((t) => ({ id: t, left: t.body.left, top: t.body.top, right: t.body.right, bottom: t.body.bottom, vx: 0, vy: 0 })),
  clear: (...line) => combat().clearLine(...line),
});
