import type { Heat } from '../../art/heat';
import { STONE, type Fx } from '../../systems/Fx';
import { pixelColor, type Pen } from '../../systems/PixelFx';

// Desenhos do combate de perto, pixel a pixel: rastro da lâmina, estocada, rasgo da garra, carne esticada, corrente, onda de
// corte, chão que racha e a estrela de quem aparou. Ângulos em graus, com quem golpeia olhando para a direita.

const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;
/** Depois do golpe, o rastro some neste tempo (ms) */
const FADE_MS = 130;
/** Até onde o rastro vai atrás da lâmina (radianos) */
const TAIL = 2.5;

export interface Spot {
  x: number;
  y: number;
}
/** De onde o golpe gira, e para que lado (1 = direita) */
export type Pivot = () => Spot & { side: 1 | -1 };

const between = (a: number, b: number) => a + Math.random() * (b - a);
/** Curva macia de 0 a 1 */
export const smooth = (k: number) => k * k * (3 - 2 * k);

/** Rastro que acompanha um golpe: quem golpeia põe `at` (0 a 1) e, no fim, `over`; o resto é com ele */
export interface Trail {
  at: number;
  over: boolean;
}
function trailing(fx: Fx, draw: (pen: Pen, at: number, left: number) => void): Trail {
  const trail = { at: 0, over: false };
  let last = 0;
  let gone = 0;
  const stop = fx.pixels.paint('glow', Infinity, (pen, _k, ms) => {
    if (trail.over) gone += ms - last;
    last = ms;
    if (gone < FADE_MS) draw(pen, trail.at, 1 - gone / FADE_MS);
    else stop();
  });
  return trail;
}

/** Meia-lua que a lâmina deixa ao ir de `from` a `to`; `thick` = quanto do raio ela enche */
export function slash(fx: Fx, pivot: Pivot, r: number, from: number, to: number, heat: Heat, thick = 0.55) {
  const [start, sweep] = [from * RAD, (to - from) * RAD];
  const turn = Math.sign(sweep);
  const tail = Math.min(Math.abs(sweep), TAIL);
  return trailing(fx, (pen, at, left) => {
    const { x, y, side } = pivot();
    const [cx, cy] = [Math.floor(x), Math.floor(y)];
    const now = start + sweep * at;
    const swept = Math.min(tail, Math.abs(sweep) * at + 0.02);
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        const d2 = i * i + j * j;
        if (d2 > r * r || d2 * 16 < r * r) continue;
        const behind = ((((now - Math.atan2(j, i)) * turn) % TAU) + TAU) % TAU;
        if (behind > swept) continue;
        const k = 1 - behind / tail;
        const inner = r * (1 - thick * (0.25 + 0.75 * Math.sin(Math.min(1, k * 1.05) * Math.PI * 0.62)));
        const d = Math.sqrt(d2);
        if (d >= inner) pen.dot(cx + i * side, cy + j, k * (0.35 + (0.65 * (d - inner)) / (r - inner)) * left * 1.12, heat);
      }
  });
}

/** Risco de luz de uma estocada, de `near` a `far` px do ombro */
export function pierce(fx: Fx, pivot: Pivot, angle: number, near: number, far: number, heat: Heat, wide = 5) {
  return trailing(fx, (pen, at, left) => {
    const { x, y, side } = pivot();
    const [ux, uy] = [Math.cos(angle * RAD) * side, Math.sin(angle * RAD)];
    const end = near + (far - near) * at;
    const from = near + (end - near) * (1 - left) * 0.8;
    const len = Math.max(1, end - from);
    pen.band(
      x + ux * from,
      y + uy * from,
      x + ux * end,
      y + uy * end,
      wide,
      (along, off) => {
        const k = along / len;
        const half = wide * Math.sin(Math.PI * Math.min(1, 0.12 + k * 0.88) ** 1.6);
        return Math.abs(off) > half ? 0 : (0.25 + 0.75 * k) * (1 - Math.abs(off) / (half + 1)) * left * 1.15;
      },
      heat,
    );
  });
}

/** Três riscos que a garra abre no ar */
export function rake(fx: Fx, pivot: Pivot, from: number, to: number, heat: Heat, grow = 0) {
  const [start, sweep] = [from * RAD, (to - from) * RAD];
  return trailing(fx, (pen, at, left) => {
    const { x, y, side } = pivot();
    const [a, b] = [start + sweep * Math.max(0, at - 0.6), start + sweep * at];
    [30, 37, 43].forEach((r0, i) => {
      const r = r0 + grow;
      const steps = Math.ceil(r * Math.abs(b - a));
      for (let s = 0; s <= steps; s++) {
        const v = (s / Math.max(1, steps)) * left * (1 - i * 0.06);
        const angle = a + ((b - a) * s) / Math.max(1, steps);
        const [px, py] = [x + Math.cos(angle) * r * side, y + Math.sin(angle) * r];
        pen.dot(px, py, v, heat);
        pen.dot(px + side, py, v * 0.8, heat);
        pen.dot(px, py + 1, v * 0.7, heat);
      }
    });
  });
}

/** Estrela de quem aparou na hora certa */
export function clash(fx: Fx, x: number, y: number) {
  const [cx, cy] = [Math.round(x), Math.round(y)];
  const turn = between(0, 0.6);
  fx.pixels.paint('glow', 280, (pen, k) => {
    const v = 1 - k;
    pen.disc(cx, cy, 13 * v, (q) => (1 - q) * v * 1.2, 'gold');
    for (let i = 0; i < 8; i++) {
      const a = turn + (i * TAU) / 8;
      const long = (i % 2 ? 13 : 27) * (1 - k * 0.3);
      const heat = i % 2 ? 'gold' : 'steel';
      const [ux, uy] = [Math.cos(a), Math.sin(a)];
      for (const off of i % 2 ? [0] : [0, 1])
        pen.line(cx + ux * long * k - uy * off, cy + uy * long * k + ux * off, cx + ux * long - uy * off, cy + uy * long + ux * off, v, heat);
    }
    pen.ring(cx, cy, 8 + k * 26, 1, v, 'steel');
  });
  fx.sparks(x, y, 'fire', 24, { speed: [90, 330], life: [150, 450] });
}

/** Lâmina carregada: grãos puxados de volta para ela */
export function gather(fx: Fx, at: Spot, heat: Heat, n: number, r: number) {
  for (let i = 0; i < n; i++) {
    const a = between(0, TAU);
    const d = between(r * 0.6, r);
    const life = between(200, 380);
    const v = (-d * 1000) / life;
    fx.pixels.mote({
      kind: 'mote',
      heat,
      force: 0.85,
      x: at.x + Math.cos(a) * d,
      y: at.y + Math.sin(a) * d,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life,
    });
  }
}

/** Jorro de carne e sangue que volta para quem bate (o sangue de verdade sai do systems/Gore.ts) */
export function spurt(fx: Fx, x: number, y: number, n: number, angle = -Math.PI / 2, spread = 1.2) {
  fx.chips(x, y, [0xd8404a, 0x7a1422], n, { angle, spread, speed: [60, 280], size: [1, 3] });
}

// ---------- carne e corrente ----------
/** Cores da carne esticada em cada nível: contorno, escura, clara, luz e ventosa */
const FLESH = [
  [0x1c0610, 0x7a2229, 0xa03a34, 0xe07a68, 0xe8c8a0],
  [0x0c0810, 0x2a2030, 0x43344a, 0x9a86a4, 0xc83a4a],
  [0x0a0606, 0x241614, 0x3a2420, 0xff8a3a, 0xffc86a],
].map((colors) => colors.map((c) => pixelColor(c)));
const LINK = [0x14161c, 0x5a6472, 0xb8c2cc, 0xf0f4f8].map((c) => pixelColor(c));

function blot(pen: Pen, x: number, y: number, r: number, pixel: number) {
  const [cx, cy, n] = [Math.round(x), Math.round(y), Math.ceil(r)];
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (i * i + j * j <= r * r + 0.3) pen.color(cx + i, cy + j, pixel);
}

/** O que se estica entre dois pontos: `sway` = quanto ondula; `gone` = largou */
export interface Rope {
  sway: number;
  gone: boolean;
}
type Ends = () => [from: Spot, to: Spot];

/** Carne da Abominação esticada do punho até o que ela alcança */
export function tendon(fx: Fx, ends: Ends, level: number): Rope {
  const rope = { sway: 9, gone: false };
  const [line, dark, mid, light, sucker] = FLESH[level];
  const stop = fx.pixels.paint('matter', Infinity, (pen, _k, ms) => {
    if (rope.gone) return stop();
    const [a, b] = ends();
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 3) return;
    const [nx, ny] = [-(b.y - a.y) / len, (b.x - a.x) / len];
    const n = Math.max(4, Math.round(len / 3));
    const points = Array.from({ length: n + 1 }, (_, i) => {
      const k = i / n;
      const off = Math.sin(k * Math.PI) * rope.sway * Math.sin(ms * 0.011 + k * 5);
      return [a.x + (b.x - a.x) * k + nx * off, a.y + (b.y - a.y) * k + ny * off, 4.4 - k * 2] as const;
    });
    for (const [x, y, r] of points) blot(pen, x, y, r + 1, line);
    points.forEach(([x, y, r], i) => {
      blot(pen, x, y, r, i % 5 < 2 ? dark : mid);
      pen.color(Math.round(x), Math.round(y - r + 0.6), light);
      if (i % 4 === 1) pen.color(Math.round(x), Math.round(y + r - 1), sucker);
    });
    blot(pen, b.x, b.y, 4.4, line);
    blot(pen, b.x, b.y, 3.2, mid);
  });
  return rope;
}

/** Corrente da Ceifadeira: elos de frente e de lado, alternados */
export function chain(fx: Fx, ends: Ends): Rope {
  const rope = { sway: 0, gone: false };
  const [line, dark, mid, light] = LINK;
  const stop = fx.pixels.paint('matter', Infinity, (pen) => {
    if (rope.gone) return stop();
    const [a, b] = ends();
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const [ux, uy] = [(b.x - a.x) / (len || 1), (b.y - a.y) / (len || 1)];
    for (let d = 2, i = 0; d < len - 1; d += 4, i++) {
      const hang = Math.sin((d / len) * Math.PI) * rope.sway;
      const [x, y] = [a.x + ux * d, a.y + uy * d + hang];
      blot(pen, x, y, 2, line);
      if (i % 2) for (const s of [-1, 0, 1]) pen.color(Math.round(x + ux * s), Math.round(y + uy * s), s ? dark : light);
      else {
        blot(pen, x, y, 1, mid);
        pen.color(Math.round(x), Math.round(y), line);
        pen.color(Math.round(x), Math.round(y - 1), light);
      }
    }
  });
  return rope;
}

// ---------- ondas ----------
/** Onda de corte: meia-lua que anda no rumo `angle` (radianos); `k` = força */
export function wavefront(pen: Pen, x: number, y: number, angle: number, r: number, heat: Heat, k: number) {
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
  for (let layer = 0; layer < 10; layer++) {
    const [ring, back, open] = [r - layer * 0.5, r * 0.88 + layer * 1.5, 0.98 - layer * 0.055];
    for (let a = -open; a <= open; a += 0.8 / ring) {
      const [u, v] = [Math.cos(a) * ring - back, Math.sin(a) * ring];
      pen.dot(x + ux * u - uy * v, y + uy * u + ux * v, k * (1 - layer * 0.1), heat);
    }
  }
}

/** O chão racha para um lado, de `from` a `to` px de `x`, com brasa na fenda e pedra saltando na frente */
export function crack(fx: Fx, x: number, y: number, side: number, from: number, to: number, ms: number, heat: Heat) {
  const LIFE = 1700;
  const jag = Array.from({ length: Math.ceil((to - from) / 3) }, () => Math.round(between(-1.4, 2.4)));
  const [black, brown] = [pixelColor(0x0a0608), pixelColor(0x2a1a16)];
  const front = (t: number) => Math.min(1, t / ms);
  fx.pixels.paint('matter', LIFE, (pen, k, t) => {
    if (k > 0.85 && Math.floor(t / 50) % 2) return;
    for (let i = 0; i < jag.length * front(t); i++)
      for (let s = 0; s < 3; s++) {
        pen.color(x + side * (from + i * 3 + s), y + jag[i], black);
        pen.color(x + side * (from + i * 3 + s), y + jag[i] + 1, brown);
      }
  });
  let thrown = 0;
  fx.pixels.paint('glow', LIFE, (pen, _k, t) => {
    const reached = jag.length * front(t);
    for (let i = 0; i < reached; i++)
      pen.line(x + side * (from + i * 3), y + jag[i], x + side * (from + i * 3 + 2), y + jag[i], Math.max(0, 0.75 - t / 1200), heat);
    if (t < ms * 1.4)
      for (let i = 0; i < 4; i++) {
        const at = x + side * (from + (to - from) * front(t) - i * 11);
        const high = (25 - i * 5) * (1 - t / (ms * 1.5));
        for (let j = 0; j < 7; j++)
          pen.line(at + j, y - high * (1 - Math.abs(j - 3) * 0.12), at + j, y, (d) => (0.85 - i * 0.18) * (0.4 + d / 40), heat);
      }
    for (; thrown < reached; thrown += 5) {
      const at = x + side * (from + thrown * 3);
      fx.chips(at, y - 3, STONE, 3, { spread: 0.7, speed: [90, 300], size: [1, 3] });
      fx.puff('p', 'dust', at, y - 6, { vx: side * between(4, 26), vy: -between(16, 46), alpha: 0.9 });
    }
  });
}

/** Estrelas girando sobre a cabeça de quem está aberto, até `at` devolver null */
export function dizzy(fx: Fx, at: () => Spot | null) {
  const stop = fx.pixels.paint('glow', Infinity, (pen, _k, ms) => {
    const spot = at();
    if (!spot) return stop();
    for (let i = 0; i < 3; i++) {
      const a = ms * 0.0072 + (i * TAU) / 3;
      const [x, y] = [Math.round(spot.x + Math.cos(a) * 12), Math.round(spot.y + Math.sin(a) * 3)];
      const v = Math.sin(a) < 0 ? 0.5 : 0.95;
      pen.dot(x, y, v, 'gold');
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        pen.dot(x + dx, y + dy, v * 0.6, 'gold');
    }
  });
}

/** Raio torto de um ponto a outro, que treme enquanto dura */
export function bolt(fx: Fx, a: Spot, b: Spot, heat: Heat, life: number) {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const [nx, ny] = [-(b.y - a.y) / (len || 1), (b.x - a.x) / (len || 1)];
  let path: [number, number][] = [];
  let drawn = -1;
  fx.pixels.paint('glow', life, (pen, k, ms) => {
    if (Math.floor(ms / 45) !== drawn) {
      drawn = Math.floor(ms / 45);
      const n = Math.max(2, Math.round(len / 8));
      path = Array.from({ length: n + 1 }, (_, i): [number, number] => {
        const off = i && i < n ? between(-6, 6) : 0;
        return [a.x + ((b.x - a.x) * i) / n + nx * off, a.y + ((b.y - a.y) * i) / n + ny * off];
      });
    }
    const v = 1 - k * 0.7;
    pen.path(path, v, heat);
    pen.path(
      path.map(([x, y]) => [x, y + 1]),
      v * 0.45,
      heat,
    );
  });
}

/** Rastro do que voa: guarda por onde `at` passou nos últimos `ms`; some depois de `gone` */
export function streak(fx: Fx, at: () => Spot, heat: Heat, r: number, ms: number) {
  const tail = { gone: false };
  let spots: { x: number; y: number; t: number }[] = [];
  const stop = fx.pixels.paint('glow', Infinity, (pen, _k, now) => {
    if (!tail.gone) spots.push({ ...at(), t: now });
    spots = spots.filter((s) => now - s.t < ms);
    if (!spots.length) return void (tail.gone && stop());
    for (let i = 1; i < spots.length; i++) {
      const [a, b] = [spots[i - 1], spots[i]];
      const left = 1 - (now - a.t) / ms;
      pen.band(a.x, a.y, b.x, b.y, r * left, (_along, off) => left * (1 - Math.abs(off) / (r + 1)) * 0.95, heat);
    }
  });
  return tail;
}

/** Dentes que se fecham num ponto; `r` = meia abertura (px) */
export function jaws(fx: Fx, x: number, y: number, r: number, heat: Heat) {
  const teeth = Math.max(4, Math.round(r / 3));
  fx.pixels.paint('glow', 260, (pen, k) => {
    const open = r * Math.max(0, 1 - k / 0.3);
    const v = 1 - k;
    for (const s of [-1, 1])
      for (let i = 0; i < teeth; i++) {
        const off = i - (teeth - 1) / 2 + (s > 0 ? 0.5 : 0);
        const bend = (off / teeth) ** 2 * r;
        const [tx, base] = [x + off * 5, y + s * (open + 5 - bend)];
        for (let h = 0; h < 7; h++)
          pen.line(tx - (6 - h) * 0.36, base - s * h, tx + (6 - h) * 0.36, base - s * h, v * (0.45 + h * 0.08), h > 3 ? 'steel' : heat);
      }
  });
}
