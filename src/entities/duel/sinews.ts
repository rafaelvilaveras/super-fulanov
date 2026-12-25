import type { Shape } from '../../combat/types';
import type { Fx } from '../../systems/Fx';
import { pixelColor, type Pen } from '../../systems/PixelFx';
import type { Spot } from './trails';

// O que se estica entre dois pontos, pixel a pixel: o tendão da garra, o tentáculo (reto, em chicote e enroscado em alguém)
// e a corrente da Ceifadeira.

const colors = (list: number[]) => list.map((c) => pixelColor(c));
/** Cada nível: contorno, escura, clara, luz e detalhe (o osso das garras, as ventosas) */
const CLAW = [
  [0x1c0610, 0x7a2229, 0xb0423a, 0xf09078, 0xe4d8b4],
  [0x12060e, 0x521722, 0x8c2c30, 0xff6a50, 0xe8e0d0],
  [0x0a0408, 0x24141a, 0x4a2a2e, 0xff8a30, 0xf6d8a0],
].map(colors);
const TENTACLE = [
  [0x170a2c, 0x583678, 0x80529c, 0xc8a0e0, 0xf0cce0],
  [0x0e0620, 0x402870, 0x6a44a4, 0xc88aff, 0xf0b8d4],
  [0x06040e, 0x1e1632, 0x3a2a54, 0xc070ff, 0xe4b0ff],
].map(colors);
const LINK = colors([0x14161c, 0x5a6472, 0xb8c2cc, 0xf0f4f8]);

/** Uma bolinha chapada */
export function blot(pen: Pen, x: number, y: number, r: number, pixel: number) {
  const [cx, cy, n] = [Math.round(x), Math.round(y), Math.ceil(r)];
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (i * i + j * j <= r * r + 0.3) pen.color(cx + i, cy + j, pixel);
}

/** Um nó da carne: onde, a grossura e para que lado é o dorso (as ventosas ficam do outro) */
interface Knot extends Spot {
  r: number;
  nx: number;
  ny: number;
}
/** Tentáculo por uma fila de nós, da base à ponta */
function limb(pen: Pen, knots: Knot[], [line, dark, mid, light, sucker]: number[]) {
  for (const { x, y, r } of knots) blot(pen, x, y, r + 1, line);
  knots.forEach(({ x, y, r, nx, ny }, i) => {
    blot(pen, x, y, r, i % 7 < 2 ? dark : mid);
    pen.color(Math.round(x + nx * (r - 0.4)), Math.round(y + ny * (r - 0.4)), light);
    if (i % 3) return;
    const [sx, sy] = [Math.round(x - nx * (r - 0.6)), Math.round(y - ny * (r - 0.6))];
    pen.color(sx, sy, sucker);
    if (r > 3) pen.color(Math.round(sx + ny), Math.round(sy - nx), sucker);
  });
}

/** O que se estica: `sway` = quanto ondula; `open` = garras abertas (0 a 1); `gone` = largou */
export interface Rope {
  sway: number;
  open: number;
  gone: boolean;
}
type Ends = () => [from: Spot, to: Spot];

/** Pontos de uma linha que ondula, do começo ao fim, com o dorso para cima */
function wavy([a, b]: [Spot, Spot], sway: number, ms: number, thick: [base: number, tip: number]): Knot[] {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 3) return [];
  let [nx, ny] = [-(b.y - a.y) / len, (b.x - a.x) / len];
  if (ny > 0) [nx, ny] = [-nx, -ny];
  const n = Math.max(4, Math.round(len / 3));
  return Array.from({ length: n + 1 }, (_, i) => {
    const k = i / n;
    const off = Math.sin(k * Math.PI) * sway * Math.sin(ms * 0.011 + k * 5);
    return { x: a.x + (b.x - a.x) * k + nx * off, y: a.y + (b.y - a.y) * k + ny * off, r: thick[0] + (thick[1] - thick[0]) * k, nx, ny };
  });
}

/** Tendão da garra: dois fios de músculo torcidos, com três garras de osso na ponta */
function talon(pen: Pen, knots: Knot[], ms: number, open: number, [line, dark, mid, light, bone]: number[]) {
  const last = knots.length - 1;
  for (const { x, y, r } of knots) blot(pen, x, y, r + 1.6, line);
  knots.forEach(({ x, y, r, nx, ny }, i) => {
    const turn = i * 0.95 - ms * 0.012;
    const off = Math.sin(turn) * 1.7;
    const front = Math.cos(turn) > 0 ? 1 : -1;
    blot(pen, x - nx * off * front, y - ny * off * front, r * 0.62, dark);
    blot(pen, x + nx * off * front, y + ny * off * front, r * 0.68, mid);
    if (i % 2) pen.color(Math.round(x + nx * (off * front + 0.8)), Math.round(y + ny * (off * front + 0.8)), light);
  });
  const { x, y } = knots[last];
  const from = knots[Math.max(0, last - 3)];
  const ahead = Math.atan2(y - from.y, x - from.x);
  blot(pen, x, y, 4.2, line);
  for (const [color, fat] of [
    [line, 1.2],
    [bone, 0],
  ] as const)
    for (const finger of [-1, 0, 1])
      for (let s = 1; s <= 9; s++) {
        // Os dedos abrem para fora e a ponta volta para dentro
        const a = ahead + finger * (0.35 + open * 0.6) * (1 - (s / 9) * (1.1 - open * 0.5));
        const [px, py] = [x + Math.cos(a) * s - Math.sin(ahead) * finger * 2, y + Math.sin(a) * s + Math.cos(ahead) * finger * 2];
        blot(pen, px, py, (s < 6 ? 1 : 0.4) + fat, color);
      }
  blot(pen, x, y, 3, mid);
}

/** A carne da garra ou do tentáculo, esticada do punho até o que ela alcança */
export function tendon(fx: Fx, ends: Ends, form: 'claw' | 'tentacle', level: number): Rope {
  const rope = { sway: form === 'claw' ? 6 : 10, open: 1, gone: false };
  const stop = fx.pixels.paint('matter', Infinity, (pen, _k, ms) => {
    if (rope.gone) return stop();
    const knots = wavy(ends(), rope.sway, ms, form === 'claw' ? [3, 2.4] : [5, 2.6]);
    if (!knots.length) return;
    if (form === 'claw') talon(pen, knots, ms, rope.open, CLAW[level]);
    else limb(pen, knots, TENTACLE[level]);
  });
  return rope;
}

/** A espiral do chicote: quanto dele vai enrolado (px), a folga de uma volta para a outra e o olho do meio */
const CURL = { long: 128, gap: 13, eye: 4 };

/**
 * O tentáculo feito chicote: `grown` = quanto dele já saiu do braço, `at` = quanto se desenrolou (0 a 1). A ponta vai
 * enrolada em espiral na frente e se abre enquanto ele se estica.
 */
export function lashing(fx: Fx, base: () => Spot, dir: Spot, length: number, level: number) {
  const whip = { grown: 0, at: 0, gone: false };
  const STEP = 3;
  // Enrola para baixo, com as ventosas para dentro
  const curl = dir.x >= 0 ? 1 : -1;
  const stop = fx.pixels.paint('matter', Infinity, (pen, _k, ms) => {
    if (whip.gone) return stop();
    const front = length * whip.grown * whip.at;
    // Esticado de todo, sobra só um gancho, que se endireita no estalo
    const rolled = CURL.long * whip.grown * (1 - 0.8 * whip.at);
    const total = front + rolled;
    const straight = 1 + 5 * whip.at ** 10;
    let { x, y } = base();
    let heading = Math.atan2(dir.y, dir.x);
    const knots: Knot[] = [];
    for (let s = 0; s <= total; s += STEP) {
      const left = s - front;
      const ripple = Math.sin(s * 0.07 - ms * 0.03) * 0.16 * (1 - whip.at);
      if (left > 0) heading += (curl * STEP) / (straight * Math.sqrt(CURL.eye ** 2 + ((rolled - left) * CURL.gap) / Math.PI));
      const a = heading + ripple;
      knots.push({ x, y, r: 5 - (3.8 * s) / total, nx: Math.sin(a) * curl, ny: -Math.cos(a) * curl });
      x += Math.cos(a) * STEP;
      y += Math.sin(a) * STEP;
    }
    limb(pen, knots, TENTACLE[level]);
  });
  return whip;
}

/** Voltas do tentáculo em torno de um corpo: `wound` = quanto já se enroscou, `squeeze` = quanto aperta (0 a 1) */
export function coils(fx: Fx, body: () => Pick<Shape, 'top' | 'bottom' | 'halfWidth' | 'center'>, level: number) {
  const grip = { wound: 0, squeeze: 0, gone: false };
  const stop = fx.pixels.paint('matter', Infinity, (pen, _k, ms) => {
    if (grip.gone) return stop();
    const { top, bottom, halfWidth, center } = body();
    const high = bottom - top;
    const rows = Math.max(2, Math.min(4, Math.round(high / 15)));
    const w = halfWidth + 4 - grip.squeeze * 5;
    for (let row = 0; row < rows; row++) {
      const full = Math.max(0, Math.min(1, grip.wound * rows - row));
      if (!full) break;
      const y0 = top + high * (0.2 + (0.62 * row) / (rows - 1));
      const knots: Knot[] = [];
      // Cada volta aparece pela frente, um pouco inclinada
      for (let x = -w; x <= -w + 2 * w * full; x += 2.4) {
        const belly = Math.sqrt(Math.max(0, 1 - (x / w) ** 2));
        knots.push({ x: center.x + x, y: y0 + belly * 5 + x * 0.16 + Math.sin(ms * 0.006 + row) * 0.6, r: 3 + grip.squeeze * 0.7, nx: 0, ny: -1 });
      }
      limb(pen, knots, TENTACLE[level]);
    }
  });
  return grip;
}

/** Corrente da Ceifadeira: elos de frente e de lado, alternados */
export function chain(fx: Fx, ends: Ends): Rope {
  const rope = { sway: 0, open: 0, gone: false };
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
