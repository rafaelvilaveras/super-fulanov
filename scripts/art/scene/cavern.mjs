// Pedra bruta das cavernas: parede do fundo, rocha com estalactites e chão de terra batida. Usado no lugar da alvenaria
// quando a direção de arte tem `natural` (looks.mjs).
import { clamp, fbm, hash, noise, smooth } from './noise.mjs';
import { TILE as T } from './plan.mjs';

/** Blocos irregulares (células) com fendas entre eles: (x, y) => { d = distância até a fenda, id, u, v = posição na célula } */
export function boulders(seed, { w = 46, h = 30, crack = 1.2, warp = 1 } = {}) {
  const out = { d: 0, id: 0, u: 0, v: 0 }; // reaproveitado: ler antes da próxima consulta
  return (X, Y) => {
    const x = X + (fbm(X, Y, 42, seed + 3) - 0.5) * 26 * warp;
    const y = Y + (fbm(X, Y, 36, seed + 4) - 0.5) * 20 * warp;
    const [gx, gy] = [Math.floor(x / w), Math.floor(y / h)];
    let [d1, d2] = [9, 9];
    for (let j = gy - 1; j <= gy + 1; j++)
      for (let i = gx - 1; i <= gx + 1; i++) {
        const u = x / w - i - 0.15 - 0.7 * hash(i, j, seed);
        const v = y / h - j - 0.15 - 0.7 * hash(i, j, seed + 1);
        const d = Math.hypot(u, v);
        if (d < d1) [d2, d1, out.id, out.u, out.v] = [d1, d, (Math.imul(i, 7919) + j) | 0, u, v];
        else if (d < d2) d2 = d;
      }
    out.d = (d2 - d1) * Math.min(w, h) * 0.5 + (noise(X, Y, 5, seed + 7) - 0.5) * 1.4 - crack;
    return out;
  };
}
/**
 * Pedra lascada: blocos grandes com o plano inclinado de cada um, lascas menores por cima e fendas que se abrem só em
 * alguns lugares (`open`, 0 a 1). Devolve (x, y) => { h, b (o bloco), dark (dentro de uma fenda) }.
 */
function chipped(seed, { w, h, chip = 0.42 }) {
  const big = boulders(seed, { w, h, crack: 0.6 });
  const small = boulders(seed + 13, { w: w * chip, h: h * chip, crack: 0, warp: 0.6 });
  const out = { h: 0, b: null, dark: false };
  return (x, y) => {
    const c = small(x, y);
    const flake = (hash(c.id, 1, seed) - 0.5) * 1.6 + c.u * (hash(c.id, 2, seed) - 0.5) * 5 + c.v * (hash(c.id, 3, seed) - 0.7) * 5;
    const b = big(x, y);
    const open = smooth(0.5, 0.66, fbm(x, y, 64, seed + 21));
    const slope = b.u * (hash(b.id, 2, seed) - 0.5) * 9 + b.v * (hash(b.id, 3, seed) - 0.66) * 9;
    const rim = smooth(0, 9, b.d) * 2.6 * (0.45 + 0.55 * open);
    out.b = b;
    out.dark = b.d <= 0.6 * open && open > 0.35;
    out.h =
      1 +
      (hash(b.id, 1, seed) - 0.4) * 2.6 +
      slope +
      rim +
      flake * smooth(0, 5, b.d) +
      (fbm(x, y, 9, seed + 20) - 0.5) * 2.4 -
      (out.dark ? 3.4 * open : 0);
    return out;
  };
}

/** Parede do fundo: blocos grandes, com o relevo raso para os personagens se destacarem */
export function caveWall(R, x0, y0, x1, y1, { seed = 1, relief = 0.85, moss = 0, where } = {}) {
  const stone = chipped(seed + 31, { w: 92, h: 60 });
  R.area(x0, y0, x1, y1, (x, y) => {
    if (where && !where(x, y)) return;
    const { h: rise, b, dark } = stone(x, y);
    let h = rise * relief + (fbm(x, y, 120, seed + 5, 2) - 0.5) * 9;
    let mat = dark ? 'junta' : hash(b.id, 8, seed) < 0.16 ? 'pedraClara' : 'pedra';
    if (!dark && fbm(x, y * 0.3, 44, seed + 40) > 0.6) mat = 'pedraUmida';
    if (moss && !dark && fbm(x, y, 30, seed + 50) + moss * (b.v < -0.1 ? 1 : 0.4) > 0.94) {
      mat = 'musgo';
      h += 0.7;
    }
    R.set(x, y, h, mat, (hash(b.id, 10, seed) - 0.5) * 0.1 + (fbm(x, y, 170, seed + 6, 2) - 0.5) * 0.14);
  });
}

/** Onde o relevo da rocha acaba e onde ela vira só sombra (px para dentro) */
const FLAT = 54;
const DEEP = 104;
/** Distância entre estalactites e o maior comprimento */
const DRIP = { step: 31, max: 62 };

/**
 * Rocha: blocos que somem no breu. O contorno sai torto em cima e dos lados (o desenho passa até ~16 px do teto do jogo);
 * o chão continua exato. Do teto pendem estalactites, menores onde a passagem é baixa. `face` = outra pedra no lugar da
 * lascada: (x, y) => { h, mat, tone }.
 */
export function caveRock(R, look, { w, inside, outside, top, above, under }, face = null) {
  const { moss = 0, seed } = look;
  const stone = chipped(seed + 101, { w: 66, h: 40, chip: 0.46 });
  const { win } = R;
  const paint = (x, y, d, edge) => {
    if (d > DEEP) return R.set(x, y, 0, face ? face(x, y).mat : 'pedra', -0.67);
    if (face) {
      const s = face(x, y);
      const shade = -0.17 * smooth(10, 38, d) - 0.5 * smooth(24, DEEP, d);
      return R.set(x, y, (s.h * (1 - 0.5 * smooth(18, 90, d)) - 6 * (1 - smooth(0, 9, edge))) * (1 - smooth(FLAT - 16, FLAT, d)), s.mat, shade + s.tone);
    }
    const { h: rise, b, dark: deep } = stone(x, y);
    let h = 4 + rise * 1.15 * (1 - 0.7 * smooth(18, 90, d)) - 6 * (1 - smooth(0, 9, edge));
    let mat = deep ? 'junta' : hash(b.id, 8, seed) < 0.26 ? 'pedraClara' : 'pedra';
    if (!deep && fbm(x, y * 0.5, 50, seed + 107) > 0.61) mat = 'pedraUmida';
    if (moss && d < 40 && fbm(x, y, 28, seed + 113) + moss * (b.v < -0.1 ? 1 : 0.4) - d * 0.004 > 0.9) {
      mat = 'musgo';
      h += 0.8;
    }
    const dark = -0.17 * smooth(10, 38, d) - 0.5 * smooth(24, DEEP, d);
    R.set(x, y, h * (1 - smooth(FLAT - 16, FLAT, d)), mat, dark + (hash(b.id, 10, seed) - 0.5) * 0.12);
  };
  R.area(win.x, win.y, win.x + win.w, win.y + win.h, (x, y) => {
    const i = y * w + x;
    const d = inside[i];
    if (d) return paint(x, y, d, top[i] < 40 ? 20 : d + bulge(x, y, seed));
    const [o, up, down] = [outside[i], above[i], under[i]];
    if (down <= o + 2 || down < 12) return; // perto do chão: o piso fica exato
    // Bojo do teto e das paredes
    const swell = up <= o + 3 ? bulge(x, y, seed) * clamp((up + down) / 130, 0.25) : bulge(x, y, seed) * 0.35;
    if (o < swell) return paint(x, y, 1, swell - o);
    drip(R, x, y, w, above, up + down, seed);
  });
}
/** Quanto a rocha avança além do contorno do jogo (px) */
const bulge = (x, y, seed) => Math.max(0, fbm(x, y * 0.6, 40, seed + 9) * 34 - 9);

/** Estalactite do trecho de teto em que (x, y) está, se houver */
function drip(R, x, y, w, above, free, seed) {
  const up = above[y * w + x];
  if (up > DRIP.max + 12) return;
  for (let k = Math.floor(x / DRIP.step) - 1; k <= Math.floor(x / DRIP.step) + 1; k++) {
    const row = y - up; // cada altura de teto tem as suas
    if (hash(k, row, seed + 15) < 0.3) continue;
    const cx = Math.round((k + 0.15 + 0.7 * hash(k, row, seed + 16)) * DRIP.step);
    if (above[y * w + cx] !== up) continue;
    const long = (10 + hash(k, row, seed + 17) ** 2 * DRIP.max) * clamp(free / 240, 0.2);
    const r = (3 + long * 0.13) * Math.max(0, 1 - up / long) ** 0.75 + (up < 14 ? (14 - up) * 0.3 : 0);
    const u = (x + 0.5 - cx + (noise(0, y, 9, k + seed) - 0.5) * 2) / r;
    if (up > long || Math.abs(u) >= 1) continue;
    const ridge = (fbm(x * 2, y * 0.5, 6, k + 9) - 0.5) * 2;
    R.max(
      x,
      y,
      3 + Math.sqrt(1 - u * u) * r * 0.9 + ridge,
      up > long - 7 || hash(k, 3, seed) < 0.3 ? 'pedraUmida' : 'pedraClara',
      0.05 - 0.1 * (up / long),
    );
  }
}

/**
 * Chão de terra batida: beirada clara e lisa em cima da rocha, com seixos, musgo e capim. `ground` = material dela;
 * `turf` = quanto o capim fecha (0 a 1).
 */
export function earthFloor(R, x0, x1, y0, { moss = 0, seed, ground = 'pedraClara', turf = 0 }) {
  const ty = y0 / T;
  R.area(x0, y0, x1, y0 + 22, (x, y) => {
    const v = y - y0;
    const corner = Math.min(x - x0, x1 - 1 - x);
    if (corner < 4 && v < 3 - corner) return; // quina redonda
    const thick = 8 + fbm(x, ty, 22, seed + 70) * 11;
    if (v > thick) return v < thick + 3 ? R.touch(x, y, { tone: -0.16 }) : undefined;
    const pebble = noise(x, y, 5, seed + 71) > 0.72 && v > 1 ? 1.5 : 0;
    const crackAt = Math.abs(((x + fbm(x, y, 9, seed + 73) * 14) % 47) - 20) < 0.8 && v > 1;
    const h = (v < 3 ? 2.4 + v : 5.6 - smooth(thick - 6, thick, v) * 3.4) + pebble + (fbm(x, y, 7, seed + 72) - 0.5) * 1.8 - (crackAt ? 2 : 0);
    const mossy = moss && fbm(x, y0 + v * 0.6, 30, seed + 77) + moss + turf * (v < 5 ? 0.5 : 0.1) > 0.76 && v < thick - 2;
    R.set(x, y, h, mossy ? 'musgo' : pebble && ground !== 'pedraClara' ? 'pedraClara' : ground, v < 2 ? 0.17 : 0.03 - v * 0.008);
  });
  if (moss) grass(R, x0, x1, y0, seed, ty, turf);
}
/** Tufos de capim em cima do chão e fios pendurados na beira */
function grass(R, x0, x1, y0, seed, ty, turf) {
  R.area(x0, y0, x1, y0 + 1, (x) => {
    const lush = fbm(x, ty, 34, seed + 78, 2) + turf * 0.18;
    if (lush > 0.56 && hash(x, ty, 80) < 0.7) {
      const tall = 2 + Math.floor(hash(x, ty, 81) * 9 * smooth(0.54, 0.72, lush));
      const lean = (hash(x, ty, 82) - 0.5) * 0.5;
      for (let j = 0; j < tall; j++) R.max(Math.round(x + lean * j), y0 - 1 - j, 6 - j * 0.2, 'musgo', 0.02 + j * 0.02);
    } else if (lush < 0.4) {
      const n = Math.floor(hash(x, ty, 79) ** 2 * 14);
      for (let j = 0; j < n; j++) R.max(x, y0 + 8 + j, 9 - (j % 3) * 0.3, 'musgo', -j * 0.02);
    }
  });
}

/** Coluna natural (estalactite que encontrou a estalagmite): larga nas pontas, estreita no meio */
export function stalagnate(R, cx, y0, y1, r, { seed = cx, h0 = 2 } = {}) {
  const tall = y1 - y0;
  const waist = 0.42 + hash(seed, 1) * 0.16;
  R.area(cx - r * 2.4, y0, cx + r * 2.4 + 1, y1, (x, y) => {
    const v = (y - y0) / tall;
    const flare = 0.62 + 1.5 * Math.abs(v - waist) ** 2.6 * 3 + (fbm(seed, y, 26, seed) - 0.5) * 0.5;
    const radius = r * Math.min(2.2, flare);
    const u = (x + 0.5 - cx - (fbm(y, seed, 60, seed + 2) - 0.5) * r * 0.9) / radius;
    if (Math.abs(u) >= 1) return;
    // Pregas verticais do calcário escorrido e anéis de crescimento
    const folds = Math.cos(Math.asin(u) * 6 + fbm(x, y * 0.4, 30, seed + 4) * 7) * 2.6;
    const rings = Math.sin(y * 0.3 + fbm(x, y, 24, seed + 6) * 11) * 0.7;
    const streak = fbm(x * 1.6, y * 0.18, 20, seed + 8);
    R.max(
      x,
      y,
      h0 + Math.sqrt(1 - u * u) * radius * 0.9 + folds + rings + (fbm(x, y, 7, seed + 9) - 0.5) * 1.6,
      streak > 0.58 ? 'pedraUmida' : streak < 0.42 ? 'pedraClara' : 'pedra',
      -0.02 - 0.1 * u * u,
    );
  });
}

/** Boca de gruta: rasgo irregular na parede, aberto para a paisagem; `bottom` corta reto embaixo (piso) */
export function grotto(R, cx, cy, rx, ry, { seed = 1, bottom = Infinity } = {}) {
  const pad = 26;
  const m = Math.min(rx, ry);
  /** Distância (px, aproximada) para dentro do rasgo */
  const gap = (x, y) => {
    const [u, v] = [Math.abs(x - cx) / rx, (y - cy) / ry];
    return (1 - (u ** 2.3 + Math.abs(v) ** 2.3) ** (1 / 2.3)) * m + (fbm(x, y, 38, seed) - 0.5) * 34 + (fbm(x, y, 9, seed + 1) - 0.5) * 6;
  };
  R.area(cx - rx - pad, cy - ry - pad, cx + rx + pad, Math.min(bottom, cy + ry + pad), (x, y) => {
    const q = gap(x, y);
    if (q <= -16) return;
    if (q <= 0) return R.touch(x, y, { sink: -5 * smooth(-16, -3, q) + 4 * smooth(-3, 0, q), tone: 0.03 }); // lábio de pedra
    if (gap(x - 9, y - 6) > 0) return R.clear(x, y);
    R.set(x, y, -5 + (fbm(x, y, 8, seed + 3) - 0.5) * 3, 'pedraUmida', -0.13); // espessura da parede
  });
}
