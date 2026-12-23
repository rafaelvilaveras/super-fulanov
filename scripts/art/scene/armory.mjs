// Peças da sala de treino: o madeirame do telhado, os escudos das quatro ordens, o anteparo de toras, os alvos de palha e as
// marcas de distância.
import { inRoman, romanWidth } from './clockwork.mjs';
import { spar } from './harbor.mjs';
import { fbm, hash, noise, smooth } from './noise.mjs';
import { taper } from './organic.mjs';
import { planking } from './skins.mjs';

/** Forro de tábuas entre as linhas y0 e y1, na sombra do telhado */
export function boarding(R, x0, x1, y0, y1, { seed = 1, where = () => true } = {}) {
  R.area(x0, y0, x1, y1, (x, y) => {
    if (!where(x, y)) return;
    const { h, mat, tone } = planking(x, y, seed, { row: 13, long: 150, mats: ['madeira2', 'madeira2'] });
    R.set(x, y, h * 0.8 - 2, mat === 'breu' ? 'junta' : mat, tone - 0.16 - 0.1 * smooth(y1, y0, y));
  });
}

/** Ferragem em T que prende duas peças de madeira: chapa com três rebites */
function plate(R, cx, cy, w, h, h0, seed) {
  R.area(cx - w, cy - h, cx + w + 1, cy + h + 1, (x, y) => {
    const [u, v] = [Math.abs(x - cx), Math.abs(y - cy)];
    if (u > w || v > h || (u > w - 2 && v > h - 2)) return;
    const rivet = (u < 1.6 && v < 1.6) || (Math.hypot(u - w + 4, v) < 1.6 && w > h) || (Math.hypot(u, v - h + 4) < 1.6 && h >= w);
    R.max(x, y, h0 + (rivet ? 1.8 : 0) + (fbm(x, y, 6, seed) - 0.5), fbm(x, y, 8, seed + 1) > 0.62 ? 'ferrugem' : 'ferro', rivet ? 0.06 : -0.04);
  });
}

/**
 * Tesoura do telhado entre os pilares xa e xb: tirante na linha `y`, pernas até o alto (`top`) no meio, pendural com escoras
 * e, em cada pilar, uma mão-francesa curva
 */
export function truss(R, xa, xb, y, top, { seed = 1 } = {}) {
  const cx = (xa + xb) / 2;
  const long = xb - xa;
  const wood = (ax, ay, bx, by, r, h0, id) => spar(R, ax, ay, bx, by, r, { h0, seed: seed + id });
  wood(cx, y - 4, xa + long * 0.24, y - (y - top) * 0.52, 4.4, 2, 1);
  wood(cx, y - 4, xb - long * 0.24, y - (y - top) * 0.52, 4.4, 2, 2);
  wood(xa - 4, y - 5, cx, top + 6, 6.4, 3, 3);
  wood(xb + 4, y - 5, cx, top + 6, 6.4, 3, 4);
  wood(cx, top, cx, y + 13, 6, 5, 5);
  for (const [at, dir] of [
    [xa, 1],
    [xb, -1],
  ])
    taper(
      R,
      [
        [at + dir * 12, y + 88],
        [at + dir * 18, y + 34],
        [at + dir * 44, y + 12],
        [at + dir * 78, y + 4],
      ],
      5.4,
      4,
      { h0: 3, mat: (t, u) => (fbm(t * 40, u * 5, 4, seed + dir) > 0.58 ? 'madeira2' : 'madeira'), seed: seed + 7 + dir, grain: 1.6 },
    );
  wood(xa - 14, y, xb + 14, y, 8.4, 6, 9);
  plate(R, cx, y, 6, 14, 15, seed);
  for (const at of [xa + 26, xb - 26]) plate(R, at, y, 13, 6, 15, seed + at);
}

/** Contorno de escudo em ponta: positivo dentro; (u, v) de -1 a 1 na largura e 0 a 1 na altura */
const heater = (u, v) => {
  const side = v < 0.42 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - 0.42) / 0.58) ** 1.7));
  return Math.min(side - Math.abs(u), (v + 0.02) * 2.2, 2);
};
/** Figuras das ordens do PvP, no espaço do escudo: âncora, gota, martelo e sol eclipsado */
const CHARGES = {
  ancora: (u, v) =>
    (Math.abs(u) < 0.07 && v > 0.2 && v < 0.74) ||
    Math.abs(Math.hypot(u, (v - 0.17) * 1.2) - 0.09) < 0.035 ||
    (Math.abs(v - 0.32) < 0.03 && Math.abs(u) < 0.3) ||
    (v > 0.5 && Math.abs(Math.hypot(u, (v - 0.46) * 1.25) - 0.4) < 0.06) ||
    (Math.abs(Math.abs(u) - 0.42) < 0.09 && v > 0.46 && v < 0.55),
  gota: (u, v) =>
    (v > 0.44 ? Math.hypot(u, (v - 0.5) * 1.3) < 0.31 : v > 0.14 && Math.abs(u) < 0.31 * ((v - 0.14) / 0.3) ** 1.3) &&
    !(Math.hypot(u + 0.12, (v - 0.54) * 1.3) < 0.07),
  martelo: (u, v) =>
    (Math.abs(u) < 0.075 && v > 0.3 && v < 0.8) || (v > 0.18 && v < 0.38 && Math.abs(u) < 0.42 && !(Math.abs(u) > 0.34 && Math.abs(v - 0.28) > 0.07)),
  sol(u, v) {
    const [y, d] = [(v - 0.42) * 1.25, Math.hypot(u, (v - 0.42) * 1.25)];
    const ray = Math.abs((((Math.atan2(y, u) / (Math.PI * 2)) * 10 + 20) % 1) - 0.5);
    return (d > 0.2 && d < 0.27) || (d >= 0.3 && d < 0.48 && ray < 0.2 * (1 - (d - 0.3) / 0.2));
  },
};
/** Escudo de uma ordem pendurado na parede: `field` = tinta do fundo; `w` = largura */
export function crest(R, cx, y0, w, charge, field, { seed = 1, h0 = 4 } = {}) {
  const [half, tall] = [w / 2, w * 1.24];
  R.area(cx - half - 1, y0 - 1, cx + half + 1, y0 + tall + 2, (x, y) => {
    const [u, v] = [(x + 0.5 - cx) / half, (y + 0.5 - y0) / tall];
    const d = heater(u, v) * half;
    if (d <= 0) return;
    const bulge = Math.sqrt(Math.max(0, 1 - u * u)) * 5;
    const scratch = Math.abs(((x * 0.8 + y * 1.4 + seed * 31) % 47) - 23) < 0.7 && noise(x, y, 9, seed) > 0.56 ? 1 : 0;
    if (d < 4) return R.max(x, y, h0 + bulge + 2.4 - Math.abs(d - 2) * 0.6, 'latao', 0);
    const on = CHARGES[charge](u, v);
    const worn = fbm(x, y, 8, seed) > 0.7;
    R.max(
      x,
      y,
      h0 + bulge + (on ? 1.8 : 0) - scratch,
      worn && !on ? 'ferro' : on ? 'latao' : field,
      (on ? 0.06 : 0) + (u < 0 ? 0.03 : -0.05) + scratch * 0.1,
    );
  });
}

/** Anteparo de toras em pé, com duas cintas de ferro e uma trave em cima; cabe exato no retângulo. `darts` = virotes cravados */
export function stockade(R, x0, y0, x1, y1, seed = 1, darts = 4) {
  const n = Math.round((x1 - x0) / 16);
  const wide = (x1 - x0) / n;
  R.area(x0, y0, x1, y1, (x, y) => {
    const k = Math.floor((x + 0.5 - x0) / wide);
    const u = ((x + 0.5 - x0) / wide - k - 0.5) * 2;
    const v = y - y0;
    const grain = (noise(x * 1.4, y * 0.12 + k * 9, 3, seed) - 0.5) * 2;
    if (v < 10) {
      const edge = Math.min(x - x0, x1 - 1 - x);
      return R.set(
        x,
        y,
        13 - (v < 1 ? 1.4 : 0) - (v > 8 ? 1.6 : 0) - (edge < 1 ? 1.4 : 0) + (noise(x * 0.12, y, 2, seed + 2) - 0.5) * 1.4,
        'madeira',
        v < 2 ? 0.16 : 0,
      );
    }
    const strap = Math.abs(v - 26) < 4 || Math.abs(y1 - y - 15) < 4;
    const round = Math.sqrt(1 - u * u * 0.92) * 6;
    if (strap) {
      const stud = Math.hypot(u * 8, (Math.abs(v - 26) < 4 ? v - 26 : y1 - y - 15) * 1) < 1.7;
      return R.set(x, y, 5 + round + (stud ? 1.8 : 0), fbm(x, y, 9, seed + 3) > 0.6 ? 'ferrugem' : 'ferro', stud ? 0.08 : 0);
    }
    const knot = Math.hypot(u * 1.6 + 0.3, ((y + k * 37) % 61) - 30) < 3;
    const scar = hash(Math.floor(x / 3), Math.floor(y / 5), seed + 5) < 0.035 ? -2.4 : 0;
    R.set(
      x,
      y,
      3 + round + grain - (knot ? 1.2 : 0) + scar,
      knot || scar || hash(k, 1, seed) < 0.35 ? 'madeira2' : 'madeira',
      (hash(k, 2, seed) - 0.5) * 0.12 + (scar ? 0.16 : 0),
    );
  });
  for (let i = 0; i < darts; i++) {
    const [x, y] = [x0 + 9 + hash(i, 6, seed) * (x1 - x0 - 18), y0 + 34 + hash(i, 7, seed) * (y1 - y0 - 62)];
    taper(
      R,
      [
        [x, y],
        [x - 6, y - 1.6],
        [x - 13, y - 3.4],
      ],
      0.9,
      0.9,
      { h0: 13, mat: 'madeira', seed: i, grain: 0.3 },
    );
    taper(
      R,
      [
        [x - 10, y - 2.6],
        [x - 12, y - 3.1],
        [x - 15, y - 4],
      ],
      2.1,
      1.7,
      { h0: 13.4, mat: hash(i, 8, seed) < 0.5 ? 'pano' : 'linho', seed: i + 9, grain: 0.3 },
    );
  }
}

/** Alvo redondo de palha trançada: cinco anéis pintados e uns furos; `r` = raio */
export function butt(R, cx, cy, r, { seed = 1, h0 = 6 } = {}) {
  const RINGS = ['dourado', 'pano', 'azulOrdem', 'breu', 'linho'];
  R.area(cx - r - 5, cy - r - 5, cx + r + 6, cy + r + 6, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const d = Math.hypot(dx, dy);
    if (d > r + 4) return;
    const coil = Math.sin((d / 4.2) * Math.PI) * 0.9;
    const stitch = Math.abs(((Math.atan2(dy, dx) * d) / 6 + 400) % 1) < 0.2 ? -0.5 : 0;
    if (d > r) return R.max(x, y, h0 + 2 - Math.abs(d - r - 2) * 0.7 + stitch, 'palha', -0.04);
    const ring = Math.floor((d / r) * 5);
    const hole = hash(Math.floor(x / 4), Math.floor(y / 4), seed) < 0.05 + 0.1 * (1 - d / r) && Math.hypot((x & 3) - 1.5, (y & 3) - 1.5) < 1.5;
    const bare = fbm(x, y, 9, seed + 3) > 0.68;
    R.max(x, y, h0 + 3 + coil + stitch - (hole ? 4 : 0), hole ? 'breu' : bare ? 'palha' : RINGS[ring], hole ? -0.2 : 0.02);
  });
}
/** O alvo no cavalete, com os pés no piso `floor` */
export function easel(R, cx, floor, r, { seed = 1 } = {}) {
  const cy = floor - r - 34;
  spar(R, cx + 4, cy - r - 12, cx + 26, floor, 3, { h0: 0, seed: seed + 1, tone: -0.08 });
  spar(R, cx - 6, cy - r - 14, cx - r * 0.72, floor, 3.6, { h0: 2, seed: seed + 2 });
  spar(R, cx + 6, cy - r - 14, cx + r * 0.72, floor, 3.6, { h0: 2, seed: seed + 3 });
  spar(R, cx - r * 0.8, floor - 26, cx + r * 0.8, floor - 26, 3.2, { h0: 4, seed: seed + 4 });
  butt(R, cx, cy, r, { seed });
}

/** Régua de tiro embutida na face do piso: fita de latão com um risco por passo (`step` px) e, de dez em dez, uma placa com o número */
export function ruler(R, x0, x1, y, step, marks, { seed = 1 } = {}) {
  R.area(x0, y - 5, x1, y + 6, (x, yy) => {
    const v = yy - y;
    const at = x - x0;
    const k = Math.round(at / step);
    const tick = Math.abs(at - k * step) < 1 && (k % 5 === 0 || v > 0);
    const rim = Math.abs(v) === 5;
    const joint = at % (step * 5) === Math.round(step * 2.5);
    R.set(
      x,
      yy,
      2.4 - (rim ? 1 : 0) - (tick || joint ? 1.4 : 0) + (fbm(x, yy, 7, seed) - 0.5),
      fbm(x, yy, 11, seed + 1) > 0.66 ? 'ferrugem' : 'latao',
      tick ? -0.3 : -0.04,
    );
  });
  for (const [k, text] of marks) {
    const [cx, tall] = [x0 + k * step, 16];
    const half = Math.round((romanWidth(text) * tall) / 2 + 8);
    R.area(cx - half, y - 13, cx + half + 1, y + 14, (x, yy) => {
      const [u, v] = [half - Math.abs(x - cx), 13 - Math.abs(yy - y)];
      const edge = Math.min(u, v);
      if (u + v < 4) return;
      const ink = inRoman(text, (x + 0.5 - cx) / tall, (y + 8 - yy - 0.5) / tall, 0.1, { serifs: false });
      R.set(x, yy, 4.6 + (edge < 2 ? 1 : 0) - (ink ? 1.6 : 0) + (fbm(x, yy, 6, seed + k) - 0.5), 'latao', ink ? -0.42 : edge < 2 ? 0.1 : 0.03);
    });
  }
}

/** Palha solta no piso `y`, de x0 a x1: montinhos baixos de fiapos cruzados */
export function straw(R, x0, x1, y, seed, { thick = 6 } = {}) {
  for (let x = x0, i = 0; x < x1; x += 1.6, i++) {
    const heap = Math.sin(((x - x0) / (x1 - x0)) * Math.PI) ** 0.6 * (0.5 + fbm(x, 1, 26, seed) * 0.9);
    const up = hash(i, 1, seed) * thick * heap;
    const [a, long] = [(hash(i, 2, seed) - 0.5) * 1.1, 5 + hash(i, 3, seed) * 7];
    for (let q = 0; q < long; q++) {
      const yy = Math.round(y - 1 - up + Math.sin(a) * (q - long / 2));
      if (yy < y) R.max(Math.round(x + Math.cos(a) * q), yy, 3 + hash(i, 4, seed) * 2, 'palha', (hash(i, 5, seed) - 0.5) * 0.24);
    }
  }
}
