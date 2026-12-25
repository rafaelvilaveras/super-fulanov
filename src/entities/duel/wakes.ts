import Phaser from 'phaser';
import type { Heat } from '../../art/heat';
import type { BladeId } from '../../data/weapons';
import { STONE, type Fx } from '../../systems/Fx';
import { pixelColor, type Pen } from '../../systems/PixelFx';
import { arcing, fan, RAD, slash, trailing, wavefront, type Arc, type Pivot, type Spot, type Trail } from './trails';

// O rastro de cada lâmina: dá para saber qual é só pelo desenho do golpe. A cor é a dela, e o nível aparece no fio, que fica
// rubro no Mk II e em brasa no Mk III.

const { FloatBetween: between } = Phaser.Math;
const TAU = Math.PI * 2;

export const TINTS: Record<BladeId, Heat> = {
  greatsword: 'edge',
  twins: 'blood',
  maul: 'fire',
  partisan: 'gold',
  scythe: 'moon',
  roundel: 'steel',
};

/** Um golpe, como o rastro o vê */
export interface Stroke {
  pivot: Pivot;
  /** Por onde a lâmina vai (graus); na estocada, reto em `from` */
  from: number;
  to: number;
  stab?: boolean;
  /** Do ombro à borda do rastro (px) */
  r: number;
  level: number;
  /** Cor no lugar da dela (a da fúria) */
  heat?: Heat;
}
/** `heat`: a cor da lâmina; `rim`: a do fio, no nível dela */
type Wake = (fx: Fx, stroke: Stroke, heat: Heat, rim: Heat) => Trail;

// ---------- pontas ----------
/** Onde a ponta está, a `r` px do ombro, e para onde corre (radianos, no mundo) */
function tipOf({ x, y, side, now, turn }: Arc, r: number) {
  const [c, s] = [Math.cos(now), Math.sin(now)];
  return { x: x + c * r * side, y: y + s * r, angle: Math.atan2(c * turn, -s * turn * side) };
}
/** Brasas que se soltam da lâmina Mk III */
function shed(fx: Fx, { x, y }: Spot, level: number) {
  if (level < 2) return;
  const kick = { vx: between(-30, 30), vy: between(-46, -8), life: between(260, 620) };
  fx.pixels.mote({ kind: 'mote', heat: 'fire', force: 0.95, x: x + between(-4, 4), y: y + between(-4, 4), ...kick });
}

// ---------- montante ----------
/** Meia-lua larga de aço */
const broad: Wake = (fx, { pivot, r, from, to, level }, heat, rim) => slash(fx, pivot, r, from, to, heat, 0.55, [rim, [0, 4, 9][level]]);

// ---------- degoladoras ----------
/** Riscos finos, um atrás do outro (px entre eles, e atraso em radianos) */
const GAP = 8;
const LAG = 0.34;
const scratches: Wake = (fx, { pivot, r, from, to, level }, heat, rim) => {
  const count = level ? 3 : 2;
  const LONG = 1.5;
  return arcing(fx, pivot, from, to, LONG + LAG * (count - 1), (pen, arc, left) => {
    for (let n = 0; n < count; n++) {
      const line = r - 3 - n * GAP;
      // Quem ficou para trás chega ao fim enquanto o rastro some
      const late = n * LAG * left;
      fan(arc, line - 3, line + 3, (x, y, d, behind) => {
        const k = 1 - (behind - late) / LONG;
        if (k <= 0 || k > 1 || Math.abs(d - line) > 0.5 + 2.1 * k) return;
        pen.dot(x, y, (0.24 + 0.7 * k) * left, n ? heat : rim);
      });
    }
    if (arc.fresh <= 0) return;
    const tip = tipOf(arc, r - 4);
    fx.sparks(tip.x, tip.y, heat, 1, { angle: tip.angle, spread: 0.5, speed: [60, 210], life: [120, 300] });
    shed(fx, tip, level);
  });
};

// ---------- malho ----------
/** Grossura da pincelada: a cabeça do malho (px) */
const HEAD = 24;
/** O pó que ela arrasta, do claro ao escuro */
const DUST = [0xc4b8a4, 0x94887a, 0x625850].map((c) => pixelColor(c, 0.92));
/** Pincelada seca: cada fileira de cerdas tem o seu comprimento e falha perto do fim */
const brush: Wake = (fx, { pivot, r, from, to, level, heat: rage }) => {
  const LONG = 1.5;
  const rows = Array.from({ length: HEAD }, (_, i) => ({
    long: LONG * between(0.42, 1) * (0.62 + 0.38 * Math.sin((Math.PI * (i + 1)) / HEAD)),
    tone: between(0.7, 1),
    seed: between(0, 99),
  }));
  // Quanto de tinta há num ponto (0: falhou)
  const ink = (d: number, behind: number) => {
    const row = rows[Math.min(HEAD - 1, Math.floor(r - d))];
    const k = 1 - behind / row.long;
    if (k <= 0) return 0;
    const bristle = Math.sin(row.seed + Math.floor((behind * r) / 5) * 12.9) * 0.5 + 0.5;
    return bristle > 0.3 + k * 1.5 ? 0 : k * row.tone;
  };
  // No Mk I o ferro é frio; daí em diante, esquenta
  const heat = rage ?? (level ? TINTS.maul : 'steel');
  const hot = rage ? 0.9 : [0.26, 0.5, 1][level];
  return arcing(
    fx,
    pivot,
    from,
    to,
    LONG,
    (pen, arc, left) => {
      fan(arc, r - HEAD, r, (x, y, d, behind) => pen.dot(x, y, ink(d, behind) * hot * left, heat));
      if (arc.fresh > 0) shed(fx, tipOf(arc, r - HEAD / 2), level);
    },
    (pen, arc, left) =>
      fan(arc, r - HEAD, r, (x, y, d, behind) => {
        const v = ink(d, behind) * left;
        if (v > 0.12) pen.color(x, y, DUST[v > 0.7 ? 0 : v > 0.4 ? 1 : 2]);
      }),
  );
};
/** A cabeça do Malho no chão: pó e pedra */
export function thump(fx: Fx, x: number, y: number) {
  fx.dust(x, y, 10);
  fx.chips(x, y - 2, STONE, 8, { spread: 1.1, speed: [80, 260], size: [1, 2] });
}

// ---------- partasana ----------
/** Elipse de 1 px, `along` px no rumo do golpe e `across` de través: um anel visto de lado */
function hoop(pen: Pen, x: number, y: number, [ux, uy]: [number, number], along: number, across: number, v: number, heat: Heat) {
  const steps = Math.ceil(across * 7);
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * TAU;
    const [u, w] = [Math.cos(a) * along, Math.sin(a) * across];
    pen.dot(x + ux * u - uy * w, y + uy * u + ux * w, v * (0.55 + 0.45 * Math.abs(Math.sin(a))), heat);
  }
}
/** Risco reto, com as duas pontas de fora fechando na do meio, e o anel de ar que ela fura */
const lance: Wake = (fx, { pivot, from: angle, r: far, level }, heat, rim) => {
  const NEAR = 16;
  let was = 0;
  return trailing(fx, (pen, at, left) => {
    const { x, y, side } = pivot();
    const u: [number, number] = [Math.cos(angle * RAD) * side, Math.sin(angle * RAD)];
    const spot = (along: number, off = 0): [number, number] => [x + u[0] * along - u[1] * off, y + u[1] * along + u[0] * off];
    const end = NEAR + (far - NEAR) * at;
    const start = NEAR + (end - NEAR) * (1 - left) * 0.9;
    const long = Math.max(1, end - start);
    pen.band(...spot(start), ...spot(end), 3, (d, off) => (Math.abs(off) > 0.8 + (1.8 * d) / long ? 0 : (0.2 + (0.95 * d) / long) * left), heat);
    for (const s of [-1, 1])
      for (const out of [0, 1])
        pen.line(...spot(start + long * 0.3, (9 + out) * s), ...spot(end - 5, (3 + out) * s), (d) => (0.12 + (0.9 * d) / long) * left, rim);
    // Um anel por nível, cada um mais perto e menor que o da frente
    const open = Math.max(0, (at - 0.5) * 2) * 0.35 + (1 - left) * 0.65;
    if (open > 0)
      for (let n = 0; n <= level; n++)
        hoop(pen, ...spot(end - 12 - n * 13), u, 1.5 + 3.5 * open, (5 + 13 * open) * (1 - n * 0.22), 0.9 * left, n ? rim : heat);
    if (at > was) {
      const [px, py] = spot(end);
      shed(fx, { x: px, y: py }, level);
    }
    was = at;
  });
};

// ---------- ceifadeira ----------
/** Lua crescente, fina e comprida, que puxa a luz para quem a gira */
const crescent: Wake = (fx, { pivot, r, from, to, level }, heat, rim) =>
  arcing(fx, pivot, from, to, 3, (pen, arc, left) => {
    fan(arc, r - 13, r, (x, y, d, behind) => {
      // Pontuda nas duas pontas
      const k = 1 - behind / arc.swept;
      const thick = 12 * Math.sin(Math.PI * k ** 0.75);
      const q = 1 - (r - d) / thick;
      if (q > 0) pen.dot(x, y, (0.3 + 0.85 * q) * (0.35 + 0.65 * k) * left, q > 0.72 ? rim : heat);
    });
    if (arc.fresh <= 0) return;
    const tip = tipOf(arc, r - 2);
    shed(fx, tip, level);
    const [dx, dy] = [arc.x - tip.x, arc.y - tip.y];
    const fast = between(1.6, 2.8);
    fx.pixels.mote({ kind: 'mote', heat, force: 0.9, x: tip.x, y: tip.y, vx: dx * fast, vy: dy * fast, life: between(200, 340) });
  });

// ---------- rodela ----------
/** Px de um dente da serra, e quanto ele salta para fora */
const TOOTH = { long: 8, high: 5 };
/** Serra: o arco tem dentes que correm, e o disco solta fagulha de esmeril */
const saw: Wake = (fx, { pivot, r, from, to, level }, heat, rim) =>
  arcing(fx, pivot, from, to, 1.9, (pen, arc, left, ms) => {
    fan(arc, r - 14, r + 1, (x, y, d, behind) => {
      const k = 1 - behind / arc.tail;
      const out = r + 1 - TOOTH.high * (((behind * r) / TOOTH.long + ms / 34) % 1);
      const inner = r - TOOTH.high - 2 - 6 * k;
      if (d <= out && d >= inner) pen.dot(x, y, k * (0.45 + (0.6 * (d - inner)) / (out - inner)) * left, d > r - TOOTH.high ? rim : heat);
    });
    if (arc.fresh <= 0) return;
    const tip = tipOf(arc, r - 2);
    fx.sparks(tip.x, tip.y, 'fire', 2 + level, { angle: tip.angle, spread: 0.45, speed: [110, 330], life: [140, 380] });
  });
/** A pancada com ela: uma cúpula que empurra o ar */
const dome: Wake = (fx, { pivot, from: angle, r: far }, heat, rim) =>
  trailing(fx, (pen, at, left) => {
    const { x, y, side } = pivot();
    const [ux, uy] = [Math.cos(angle * RAD) * side, Math.sin(angle * RAD)];
    const front = 22 + (far - 22) * at + (1 - left) * 10;
    const r = 17 + 9 * at + 8 * (1 - left);
    wavefront(pen, x + ux * front, y + uy * front, Math.atan2(uy, ux), r, heat, left * Math.min(1, at * 3), 4 + 10 * at * left, rim);
  });

const ARCS: Record<BladeId, Wake> = { greatsword: broad, twins: scratches, maul: brush, partisan: scratches, scythe: crescent, roundel: saw };
const STABS: Partial<Record<BladeId, Wake>> = { partisan: lance, roundel: dome };

/** O rastro de um golpe desta lâmina */
export function wake(fx: Fx, blade: BladeId, stroke: Stroke) {
  const heat = stroke.heat ?? TINTS[blade];
  const draw = (stroke.stab && STABS[blade]) || ARCS[blade];
  return draw(fx, stroke, heat, stroke.heat ?? [heat, 'blood' as const, 'fire' as const][stroke.level]);
}

/** Um xis aberto em quem as Degoladoras atravessam */
export function cross(fx: Fx, x: number, y: number, heat: Heat) {
  const LIFE = 240;
  fx.pixels.paint('glow', LIFE, (pen, k, ms) => {
    [-1, 1].forEach((s, i) => {
      const grow = Phaser.Math.Clamp((ms - i * 45) / 60, 0, 1);
      if (!grow) return;
      const [ax, ay, long] = [x - 27, y - 21 * s, Math.hypot(54, 42) * grow];
      pen.band(
        ax,
        ay,
        ax + 54 * grow,
        ay + 42 * s * grow,
        3,
        (d, off) => (Math.abs(off) > 3.2 * Math.sin((Math.PI * d) / long) ? 0 : 1.1 * (1 - k)),
        heat,
      );
    });
  });
}
