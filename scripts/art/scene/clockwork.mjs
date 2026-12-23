// O relógio parado e a porta-forte do Anel de Câmaras: máquinas grandes de bronze e ouro, presas à parede.
import { gear } from './ironwork.mjs';
import { fbm, hash, smooth } from './noise.mjs';
import { chain } from './ornaments.mjs';

const TAU = Math.PI * 2;
/** Bronze com azinhavre nos cantos */
const bronze = (seed) => (x, y) => (fbm(x, y * 1.2, 13, seed) > 0.6 ? 'azinhavre' : 'bronze');
const brass = (seed) => (x, y) => (fbm(x, y, 16, seed) > 0.64 ? 'bronze' : 'latao');

const HOURS = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
/** Largura de cada traço romano, com o espaço do lado (em alturas da letra) */
const WIDE = { I: 0.3, V: 0.62, X: 0.66, L: 0.58 };
/** Largura do número (em alturas da letra) */
export const romanWidth = (text) => [...text].reduce((w, c) => w + WIDE[c], 0);
/** (u, v) está no número romano? u = a partir do meio dele, v = 0 no pé a 1 no alto; `pen` = meia grossura do traço */
export function inRoman(text, u, v, pen, { serifs = true } = {}) {
  if (v < 0 || v > 1) return false;
  if (serifs && (v < 0.1 || v > 0.9)) return Math.abs(u) < romanWidth(text) / 2; // as serifas se juntam
  let x = -romanWidth(text) / 2;
  for (const c of text) {
    const w = WIDE[c];
    const p = u - x - w / 2;
    if (c === 'I' && Math.abs(p) < pen) return true;
    if (c === 'V' && Math.abs(Math.abs(p) - (v - 0.05) * 0.24) < pen * 0.8) return true;
    if (c === 'X' && Math.abs(Math.abs(p) - Math.abs(v - 0.5) * 0.5) < pen * 0.8) return true;
    if (c === 'L' && (Math.abs(p + w * 0.24) < pen || (v < pen * 2 && p > -w * 0.3 && p < w * 0.42))) return true;
    x += w;
  }
  return false;
}

/** Ponteiro de (cx, cy) na direção `a` (0 = para cima), com um anel vazado perto da ponta */
function hand(R, cx, cy, a, long, half, h0) {
  const [ux, uy] = [Math.sin(a), -Math.cos(a)];
  const at = long * 0.7;
  R.area(cx - long - 4, cy - long - 4, cx + long + 5, cy + long + 5, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const [p, q] = [dx * ux + dy * uy, Math.abs(dy * ux - dx * uy)];
    if (p < -long * 0.24 || p > long) return;
    const ring = Math.hypot(p - at, q);
    const r = half * 2.5;
    const inRing = ring < r && ring > r * 0.5;
    const blade = p < 0 ? half * (1.1 + Math.sin((-p / long) * 13) * 0.4) : p > at ? half * 1.5 * (1 - (p - at) / (long - at)) : half * (0.55 + 0.45 * (1 - p / at));
    if (!inRing && (ring <= r * 0.5 || q > blade)) return;
    R.max(x, y, h0 + 2 - (inRing ? Math.abs(ring - r * 0.75) * 0.5 : (q / Math.max(1, blade)) * 1.6), 'aco', inRing ? 0.05 : 0);
  });
}

/**
 * Relógio-esqueleto: aro de ouro, as horas em placas de esmalte e, no meio, as engrenagens à mostra. `time` = [hora, minuto]
 * em que ele parou; `gone` = horas cuja placa caiu.
 */
export function skeletonClock(R, cx, cy, r, { time = [10, 8], gone = [], seed = 1, h0 = 2 } = {}) {
  const [ring, inner] = [r * 0.95, r * 0.66];
  // O fundo escuro da caixa e a armação de três braços
  R.area(cx - r - 26, cy - r - 26, cx + r + 27, cy + r + 27, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const d = Math.hypot(dx, dy);
    if (d > r + 25) return;
    const a = Math.atan2(dx, -dy) + TAU;
    if (d > r + 15) {
      // Moldura de mármore, em 24 aduelas
      const seam = Math.abs((((a / TAU) * 24) % 1) - 0.5) > 0.5 - 0.7 / ((d * TAU) / 24);
      return R.set(x, y, h0 + 3.4 - smooth(r + 21, r + 25, d) * 2.4 - (seam ? 1.8 : 0) + (fbm(x, y, 8, seed) - 0.5), 'pedraClara', -0.02);
    }
    if (d > r) {
      const bead = Math.hypot((((a / TAU) * 60) % 1) - 0.5, (d - r - 7) / ((r * TAU) / 60)) < 0.34;
      return R.set(x, y, h0 + 6 + Math.sin(((d - r) / 15) * Math.PI) * 3.4 + (bead ? 2.4 : 0), bead ? 'pedraClara' : 'dourado', bead ? 0.04 : 0);
    }
    if (d > inner) return;
    R.set(x, y, -9, 'junta', -0.12 - 0.1 * smooth(inner, inner - 9, d) * 0);
  });
  for (const [ax, ay, k, teeth, spokes, lift] of [
    [0, 0.06, 0.44, 26, 6, -4],
    [0.36, -0.26, 0.24, 14, 5, -1],
    [-0.4, -0.2, 0.2, 12, 4, -2],
    [-0.27, 0.38, 0.23, 13, 5, 0],
    [0.33, 0.33, 0.17, 10, 4, -3],
  ])
    gear(R, cx + ax * r, cy + ay * r, k * r, teeth, { h0: h0 + lift, seed: ax + 0.3, spokes, skin: brass(seed + teeth) });
  // Horas: placas de esmalte com o número em azul, e a trilha dos minutos
  R.area(cx - r, cy - r, cx + r + 1, cy + r + 1, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const d = Math.hypot(dx, dy);
    if (d > r || d < inner - 5) return;
    const a = Math.atan2(dx, -dy) + TAU;
    if (d < inner) return R.set(x, y, h0 + 4 + Math.sin(((inner - d) / 5) * Math.PI) * 1.6, 'dourado', -0.02);
    if (d > ring) {
      const tick = Math.abs((((a / TAU) * 60) % 1) - 0.5) > 0.36;
      return R.set(x, y, h0 + 4.4, tick ? 'aco' : 'esmalte', tick ? 0 : -0.06);
    }
    const turn = (a / TAU) * 12 + 0.5;
    const k = Math.floor(turn) % 12;
    const off = (turn % 1) - 0.5;
    const along = (off * d * TAU) / 12;
    const edge = ((0.5 - Math.abs(off)) * d * TAU) / 12;
    const tall = ring - inner;
    if (gone.includes(k) || edge < 1.2) return R.set(x, y, h0 + (edge < 1.2 ? 2 : -3), edge < 1.2 ? 'dourado' : 'junta', -0.1);
    const v = (d - inner - tall * 0.16) / (tall * 0.68);
    const ink = inRoman(HOURS[k], along / (tall * 0.68), v, 0.085);
    const crackle = Math.abs(fbm(x, y, 13, seed + k) - 0.5) < 0.012;
    R.set(x, y, h0 + 4.6 - smooth(3, 1.2, edge) * 1.4 - (ink ? 0.5 : 0) - (crackle ? 0.7 : 0), ink ? 'lapis' : 'esmalte', (hash(k, 5, seed) - 0.5) * 0.06 + (ink ? 0.02 : 0));
  });
  const [hour, minute] = time;
  hand(R, cx, cy, ((hour + minute / 60) / 12) * TAU, r * 0.6, r * 0.045, h0 + 9);
  hand(R, cx, cy, (minute / 60) * TAU, r * 0.88, r * 0.036, h0 + 12);
  R.area(cx - 9, cy - 9, cx + 10, cy + 10, (x, y) => {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / 8;
    if (d < 1) R.max(x, y, h0 + 14 + Math.sqrt(1 - d * d) * 4, 'dourado', 0.04);
  });
}

/** Haste do pêndulo, de y0 até o disco de raio `r` em `y1`: um sol de rosto fechado */
export function sunPendulum(R, cx, y0, y1, r, { seed = 1, h0 = 6 } = {}) {
  const skin = bronze(seed);
  R.area(cx - 5, y0, cx + 6, y1 - r + 3, (x, y) => {
    const u = Math.abs(x + 0.5 - cx);
    const collar = (y - y0 + 40) % 118 < 7;
    if (u > (collar ? 5 : 2.6)) return;
    R.max(x, y, h0 + Math.sqrt(Math.max(0, 1 - (u / (collar ? 5.4 : 3)) ** 2)) * (collar ? 4 : 2.4), collar ? 'dourado' : skin(x, y), collar ? 0.03 : 0);
  });
  R.area(cx - r * 1.4, y1 - r * 1.4, cx + r * 1.4 + 1, y1 + r * 1.4 + 1, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - y1];
    const d = Math.hypot(dx, dy);
    const a = Math.atan2(dx, -dy);
    // Raios retos e ondulados, um sim, um não
    const turn = (a / TAU) * 16 + 16;
    const wavy = Math.floor(turn) % 2;
    const off = Math.abs((turn % 1) - 0.5 + (wavy ? Math.sin(d * 0.5) * 0.09 : 0));
    const ray = r * (wavy ? 1.34 : 1.24);
    if (d > r) {
      if (d < ray && off < 0.4 * (1 - (d - r) / (ray - r))) R.max(x, y, h0 + 5 - off * 5, 'dourado', wavy ? -0.04 : 0.02);
      return;
    }
    const k = d / r;
    const dome = Math.sqrt(Math.max(0, 1 - k * k)) * 7;
    const rim = k > 0.86 ? 2.4 - Math.abs(k - 0.93) * 24 : 0;
    // Rosto: pálpebras baixas, nariz e boca
    const [u, v] = [dx / r, dy / r];
    const lid = Math.abs(Math.hypot((Math.abs(u) - 0.3) / 0.19, (v + 0.02) / 0.13) - 1) < 0.2 && v > -0.05;
    const brow = Math.abs(v + 0.24 + (Math.abs(u) - 0.3) ** 2 * 1.6) < 0.035 && Math.abs(Math.abs(u) - 0.3) < 0.24;
    const nose = Math.abs(u) < 0.075 + (v + 0.2) * 0.12 && v > -0.2 && v < 0.24;
    const mouth = Math.abs(v - 0.44 + u * u * 0.4) < 0.03 && Math.abs(u) < 0.2;
    const cut = lid || mouth ? -2.4 : brow || nose ? 1.6 : 0;
    R.max(x, y, h0 + 4 + dome + rim + cut, k > 0.86 ? 'dourado' : fbm(x, y, 15, seed + 2) > 0.66 ? 'bronze' : 'latao', lid || mouth ? -0.16 : 0);
  });
}

/** Peso do relógio: a corrente e um cilindro de bronze com cintas de ouro, que acaba em `y1` */
export function weight(R, cx, y0, y1, { tall = 74, r = 13, seed = 1, h0 = 6 } = {}) {
  const top = y1 - tall;
  const skin = bronze(seed);
  chain(R, cx, y0, top - 6);
  R.area(cx - r - 3, top - 12, cx + r + 4, y1 + 12, (x, y) => {
    const v = y - top;
    const cap = v < 0 ? -v / 12 : v > tall ? (v - tall) / 12 : 0;
    const band = Math.abs(v - 9) < 3 || Math.abs(v - tall + 9) < 3 || Math.abs(v - tall / 2) < 2;
    const wide = (r + (band ? 2 : 0)) * Math.sqrt(1 - cap * cap);
    const u = Math.abs(x + 0.5 - cx);
    if (cap >= 1 || u > wide) return;
    R.max(x, y, h0 + Math.sqrt(1 - (u / (wide + 0.5)) ** 2) * r * 0.72, band || cap ? 'dourado' : skin(x, y), band ? 0.03 : 0);
  });
}

/**
 * Porta-forte redonda: aro com ferrolhos, almofada em anéis, volante de oito braços e a dobradiça do lado; `cy` = o meio
 * dela. Emoldurada por aduelas de pedra.
 */
export function vaultDoor(R, cx, cy, r, { seed = 1, h0 = 3 } = {}) {
  const skin = bronze(seed);
  R.area(cx - r - 46, cy - r - 24, cx + r + 25, cy + r + 25, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const d = Math.hypot(dx, dy);
    const a = Math.atan2(dx, -dy) + TAU;
    const grain = (fbm(x, y, 9, seed) - 0.5) * 1.1;
    if (d > r + 22) return;
    if (d > r + 4) {
      const seam = Math.abs((((a / TAU) * 20) % 1) - 0.5) > 0.5 - 0.8 / ((d * TAU) / 20);
      return R.set(x, y, h0 + 2.4 - smooth(r + 18, r + 22, d) * 2 - (seam ? 1.8 : 0) + grain, 'pedraClara', -0.04);
    }
    if (d > r) return R.set(x, y, -6, 'junta', -0.3); // a folga em volta da folha
    const k = d / r;
    if (k > 0.8) {
      // Ferrolhos em volta
      const turn = ((a / TAU) * 24) % 1;
      const bolt = Math.hypot((turn - 0.5) * ((d * TAU) / 24), d - r * 0.9) < r * 0.052;
      return R.set(x, y, h0 + 7 - smooth(0.97, 1, k) * 3 + (bolt ? 3 : 0) + grain, bolt ? 'dourado' : skin(x, y), bolt ? 0.05 : 0);
    }
    if (k > 0.75) return R.set(x, y, h0 + 3, 'dourado', -0.1);
    if (k > 0.42) {
      // Almofadas entre oito nervuras, cada uma com um rebite grande
      const turn = ((a / TAU) * 8) % 1;
      const rib = Math.abs(turn - 0.5) > 0.5 - 4 / ((d * TAU) / 8);
      const stud = Math.hypot((turn - 0.5) * ((d * TAU) / 8), d - r * 0.6);
      const mat = stud < 4.5 ? 'dourado' : skin(x + 40, y);
      return R.set(x, y, h0 + (rib ? 7 : 4.4) + (stud < 4.5 ? Math.sqrt(1 - (stud / 5) ** 2) * 3 : 0) + grain, mat, rib ? 0.02 : -0.07);
    }
    R.set(x, y, h0 + 6 + (k > 0.38 ? 2 : 0) + grain, k > 0.38 ? 'dourado' : 'ferro', k > 0.38 ? 0 : -0.06);
  });
  // Volante: aro, braços que passam dele e o miolo
  const wheel = r * 0.31;
  R.area(cx - wheel * 1.5, cy - wheel * 1.5, cx + wheel * 1.5 + 1, cy + wheel * 1.5 + 1, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const d = Math.hypot(dx, dy);
    const arm = Math.abs(Math.sin((Math.atan2(dy, dx) + 0.2) * 3)) * d * 0.42;
    const rim = Math.abs(d - wheel);
    if (rim < 3.4) return R.max(x, y, h0 + 13 + (1 - rim / 3.4) * 2.4, 'dourado', 0.02);
    if (d < wheel * 1.42 && arm < 2.4) return R.max(x, y, h0 + 12 + (1 - arm / 2.4) * 1.6 + (d > wheel * 1.28 ? 1.4 : 0), d > wheel * 1.28 ? 'dourado' : 'latao', 0);
    if (d < wheel * 0.34) R.max(x, y, h0 + 14 + Math.sqrt(1 - (d / (wheel * 0.36)) ** 2) * 3, 'dourado', 0.04);
  });
  // Dobradiça
  for (const at of [-0.42, 0.42]) {
    const y0 = Math.round(cy + at * r);
    R.area(cx - r - 40, y0 - 13, cx - r * 0.66, y0 + 14, (x, y) => {
      const [u, v] = [x - (cx - r - 40), Math.abs(y - y0)];
      const barrel = u < 17;
      if (v > (barrel ? 13 : 8 - smooth(17, 90, u) * 2)) return;
      const rivet = !barrel && (u - 22) % 18 < 4 && v < 2;
      const h = barrel ? 9 + Math.sin(((u + 0.5) / 17) * Math.PI) * 5 - (v % 9 > 7 ? 1.4 : 0) : 10 + (rivet ? 2 : 0) - (v > 5 ? 1 : 0);
      R.max(x, y, h0 + h - 1, rivet ? 'dourado' : skin(x, y + 90), barrel ? 0.02 : 0);
    });
  }
}
