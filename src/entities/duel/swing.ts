import { DUEL_POSE } from '../../art/anims';
import type { Heat } from '../../art/heat';
import { closestPoint } from '../../combat/Combat';
import type { Shape } from '../../combat/types';
import { BLADES, type Cut } from '../../data/blades';
import { Thing } from '../../systems/Thing';
import { during, type Script } from '../../systems/Script';
import { Enemy } from '../enemies/Enemy';
import type { Duelist, Hittable } from './Duelist';
import { chain, type Rope } from './sinews';
import { RAD, smooth, type Spot } from './trails';
import { wake } from './wakes';

// Como a lâmina anda e em quem ela pega. Ângulos em graus, com o herói olhando para a direita (negativo = para cima).

/** Folga em volta do arco (graus); quem está colado leva de qualquer jeito (px) */
const SLACK = 18;
const CLOSE = 22;
/** Da ponta da lâmina à borda do rastro, e do braço esticado ao ombro (px) */
const RIM = 14;
const ARM = 12;
/** Parada do mundo quando a lâmina leva um objeto (ms) */
const SNAP_MS = 24;
/** Andando a menos que isto (px/s), o corpo inteiro entra no golpe; mais depressa, as pernas seguem correndo */
const PLANTED = 90;

/** Por onde ir de um ângulo a outro pelo caminho mais curto (graus) */
export const nearest = (from: number, to: number) => ((((to - from + 180) % 360) + 360) % 360) - 180;

/** No golpe: `t` foi pego com a lâmina correndo no rumo `angle` */
export type OnHit = (t: Hittable, angle: number) => void;

export const planted = ({ player }: Duelist) => player.onGround && !player.crouching && Math.abs(player.body.velocity.x) < PLANTED;

/** Leva a lâmina e a mão a um ângulo em `ms` */
export function* raise(d: Duelist, blade: number, hand: number, ms: number, each?: (k: number, dt: number) => boolean | void): Script {
  const { rig } = d;
  const [b0, h0] = [rig.blade, rig.hand];
  const [db, dh] = [nearest(b0, blade), nearest(h0, hand)];
  yield* during(ms, (k, dt) => {
    const s = smooth(k);
    rig.blade = b0 + db * s;
    rig.hand = h0 + dh * s;
    return each?.(k, dt);
  });
}

/** Leva a lâmina pelo arco de um corte (ou pela estocada), pegando cada um que estiver no caminho uma vez só */
export function* swing(
  d: Duelist,
  cut: Cut,
  tilt: number,
  onHit: OnHit,
  {
    heat,
    pose = null,
    voice,
    each,
  }: {
    /** Cor do rastro no lugar da cor da lâmina */ heat?: Heat;
    pose?: number | null;
    /** O som, quando o corte começa */ voice?: () => void;
    /** A cada quadro do corte */ each?: () => void;
  } = {},
): Script {
  const { rig, player, fx } = d;
  const { stab } = cut;
  const [from, to] = [cut.from + tilt, cut.to + tilt];
  // A mão vai por um arco menor que o da lâmina
  const [hand0, hand1] = [tilt + cut.from * 0.55, tilt + cut.to * 0.55];
  const down = to >= from;
  d.pose = pose ?? (planted(d) ? (stab ? DUEL_POSE.guard : down ? DUEL_POSE.raise : DUEL_POSE.cleave) : null);
  d.committed = true;
  rig.stretch = 0;
  if (cut.windup) yield* raise(d, from, stab ? tilt + 30 : hand0, cut.windup, (k) => void (stab && (rig.out = -7 * smooth(k))));
  voice?.();

  rig.stretch = 1;
  const pivot = rig.pivot(player);
  const reach = cut.reach + d.level * 3;
  // O que falta à lâmina para chegar lá: ela se adianta à mão (a Ceifadeira, presa na corrente)
  const long = Math.max(0, reach - ARM - rig.length - RIM);
  const trail = (d.trail = wake(fx, d.blade!, {
    pivot,
    from: stab ? tilt : from,
    to,
    stab,
    r: stab ? reach + 4 : Math.round(rig.length + RIM + long * 0.9),
    level: d.level,
    heat,
  }));
  if (d.pose !== null) d.pose = pose ?? (stab ? DUEL_POSE.cut : !down ? DUEL_POSE.high : cut.deep ? DUEL_POSE.cleave : DUEL_POSE.cut);
  const links: Rope | null = d.blade === 'scythe' && long ? chain(fx, () => [rig.palm(player), rig.grip(player)]) : null;
  const struck = new Set<Hittable>();
  let landed = false;
  try {
    yield* during(cut.ms, (k) => {
      const q = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
      trail.at = q;
      if (stab) {
        rig.blade = rig.hand = tilt;
        rig.out = -7 + (long + 7) * Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.5);
      } else {
        rig.blade = from + (to - from) * q;
        rig.hand = hand0 + (hand1 - hand0) * q;
        rig.out = long * 0.8 * Math.sin(Math.PI * Math.min(1, k * 1.15));
      }
      if (cut.step && k < 0.7) stepIn(d, cut.step);
      each?.();
      if (k < 0.25) return;
      const at = rig.shoulder(player);
      for (const t of d.hittable) {
        if (struck.has(t)) continue;
        const angle = stab ? onLine(d, t, at, tilt, reach) : inArc(d, t, at, from, rig.blade, reach);
        if (angle === null) continue;
        struck.add(t);
        // Cortando: a lâmina corre de través ao raio
        onHit(t, stab ? tilt : angle + (down ? 62 : -62));
        if (t instanceof Thing) {
          d.combat.freeze(SNAP_MS);
          continue;
        }
        if (!landed) d.weigh(!!cut.deep);
        landed = true;
      }
    });
    trail.over = true;
    yield* during(cut.hold, (k) => void (rig.out *= stab ? 1 - k * 0.5 : 0));
  } finally {
    trail.over = true;
    if (links) links.gone = true;
  }
}

/** Passo à frente junto com o corte: não o joga da beirada nem em cima de quem está logo ali */
function stepIn({ player, side, combat, steering }: Duelist, speed: number) {
  const { body } = player;
  if (steering || body.velocity.x * side < -40) return;
  if (player.onGround && !combat.solid(player.x + side * 16, player.y + 6, true)) return;
  const crowded = combat
    .foes(player)
    .some(
      ({ body: b }) =>
        b.top < body.bottom &&
        b.bottom > body.top &&
        (side > 0 ? b.left - body.right : body.left - b.right) < 16 &&
        (b.center.x - player.x) * side > 0,
    );
  if (!crowded) body.velocity.x = side * Math.max(Math.abs(body.velocity.x), speed);
}

type Bodied = { readonly body: Shape };
/** O alvo está no arco já varrido, ao alcance e sem parede no meio? Devolve o ângulo dele */
export function inArc(d: Duelist, t: Bodied, at: Spot, from: number, now: number, reach: number): number | null {
  const near = closestPoint(t.body, at.x, at.y);
  const dist = Math.hypot(near.x - at.x, near.y - at.y);
  if (dist > reach) return null;
  const [lo, hi] = [Math.min(from, now) - SLACK, Math.max(from, now) + SLACK];
  const within = (p: Spot) => {
    const a = Math.atan2(p.y - at.y, (p.x - at.x) * d.side) / RAD;
    return [a, a - 360, a + 360].find((v) => v >= lo && v <= hi);
  };
  const angle = within(near) ?? within(t.body.center) ?? (dist < CLOSE ? now : undefined);
  return angle !== undefined && reaches(d, at, near, t) ? angle : null;
}
/** O alvo está na linha da estocada? */
function onLine(d: Duelist, t: Bodied, at: Spot, deg: number, reach: number): number | null {
  const b = t.body;
  const u = d.toward(deg);
  for (let s = 4; s <= reach; s += 6) {
    const [x, y] = [at.x + u.x * s, at.y + u.y * s];
    if (x > b.left - 6 && x < b.right + 6 && y > b.top - 6 && y < b.bottom + 6) return reaches(d, at, closestPoint(b, x, y), t) ? deg : null;
  }
  return null;
}
const reaches = ({ combat }: Duelist, at: Spot, near: Spot, { body: { center } }: Bodied) =>
  combat.clearLine(at.x, at.y, near.x, near.y) || combat.clearLine(at.x, at.y, center.x, center.y);

/** O que um corte da lâmina em mãos faz em quem pega; `free`: não enche a fúria */
export function cutHit(d: Duelist, cut: Cut, free = false): OnHit {
  const weapon = d.blade!;
  const { crush, bleeds } = BLADES[weapon];
  return (t, angle) => {
    const at = d.toward(angle);
    const dx = t.body.center.x - d.player.x;
    const away = Math.sign(dx) || d.side;
    // Quem puxa não traz para cima dele quem já está perto
    const push = cut.push > 0 || Math.abs(dx) > 46 ? cut.push : 0;
    const died = d.strike(t, {
      weapon,
      damage: d.power(cut.damage),
      dx: at.x,
      dy: at.y - 0.15,
      kx: away * push,
      ky: cut.lift ? -cut.lift : at.y * 120 - 60,
      crush,
      deep: cut.deep,
      slice: Math.atan2(at.y, at.x),
      free,
    });
    if (died || !(t instanceof Enemy)) return;
    if (bleeds) d.cutOpen(t, cut.deep ? 2 : 1);
    if (cut.lift) d.toss(t, away * 60, -cut.lift);
  };
}
