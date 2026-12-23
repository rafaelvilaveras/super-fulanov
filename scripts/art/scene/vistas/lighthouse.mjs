// Paisagens do Farol Afundado: só a lanterna passa da água. No alto, o mar aberto na tempestade; dali para baixo, o que se
// vê pelas janelas e vigias da torre.
import { paint, stacked } from '../distance.mjs';
import { Ink } from '../ink.mjs';
import { clamp, fbm, hash, noise, smooth } from '../noise.mjs';
import { chainable, shoal, sunkenCity } from './deep.mjs';
import { drownedSea } from './sea.mjs';

/** O fundo: mar e torres da cidade ao longe até `line` (a lâmina d'água); embaixo, as ruas afogadas. `colors` = céu, lua, água e raios de luz */
export function tempest(w, h, [sky, moonlight, water, rays], { horizon = 235, line = 365, whales = [] } = {}) {
  const above = drownedSea(w, line, [sky, moonlight], { horizon, moon: [w * 0.66, 84, 21], size: 0.72 });
  const below = sunkenCity(w, h - line, [water, rays], { seed: 7, floor: 0.95, whales, spires: 0.5, bright: 0.5 });
  return stacked(above, below, line);
}

/** Ondas de tempestade: crista aguda, vale redondo; altura (px acima de `y0`) em x */
const swell = (x, long, tall, seed) => {
  const drift = x + (fbm(x, seed, 90, seed) - 0.5) * 70;
  const t = Math.abs(((((drift / long + seed * 0.37) % 1) + 1) % 1) - 0.5) * 2; // 0 no vale, 1 na crista
  return tall * (t ** 2.2 * 0.8 + 0.2 * t) * (0.6 + 0.7 * fbm(x, seed + 3, 200, seed + 1));
};

/** Alga gigante: haste que ondula e folhas compridas, uma de cada lado */
function kelp(ink, x, base, tall, seed, tone) {
  const at = (k) => x + Math.sin(k * 0.021 + seed) * 12 * smooth(0, 160, k) + Math.sin(k * 0.008 + seed * 3) * 16 * (k / tall);
  for (let k = 0; k < tall; k += 1) ink.rect(at(k) - 1, base - k - 1, at(k) + 1.6, base - k, tone);
  for (let k = 14, i = 0; k < tall; k += 13 + hash(i, 1, seed) * 7, i++) {
    const [side, long] = [i % 2 ? 1 : -1, (17 + hash(i, 2, seed) * 13) * (1 - 0.45 * (k / tall))];
    const rise = 0.35 + hash(i, 3, seed) * 0.5;
    const shade = tone + (hash(i, 4, seed) - 0.4) * 0.05;
    const [bx, by] = [at(k) + side * long * 0.55, base - k - long * rise * 0.7];
    ink
      .line(at(k), base - k, bx, by, 1, shade, { end: 2.7 })
      .line(bx, by, bx + side * long * 0.45, by - long * rise * 0.1 + 3, 2.7, shade, { end: 0.4 });
  }
}

/**
 * O que está perto da torre: as cristas das ondas em `line`; logo abaixo delas uma cortina de água clara, que se desfaz a
 * partir de `clear`; no fundo, algas gigantes, cardumes e o recife. `colors` = água, espuma (e raios).
 */
export function undertow(w, h, colors, { line = 400, clear = 640, seed = 1 } = {}) {
  const rows = [
    { y: line - 16, long: 210, tall: 34, tone: 0.2, k: 1 },
    { y: line + 2, long: 260, tall: 42, tone: 0.32, k: 2 },
  ];
  const crests = rows.map(({ y, long, tall, k }) => Float32Array.from({ length: w }, (_, x) => y - swell(x, long, tall, seed + k * 5)));
  const ink = chainable(new Ink(w, h));
  // Recife no fundo e nos paredões, com leques de coral
  ink.rect(0, h - 260, w, h, (x, y, had) => {
    const top = h - 34 - fbm(x, 1, 120, seed + 11) * 120 - fbm(x, 2, 26, seed + 12) * 30;
    return y > top ? 0.1 + 0.1 * smooth(16, 0, y - top) + (fbm(x, y, 14, seed + 13) - 0.5) * 0.06 : Number.isNaN(had) ? null : had;
  });
  for (let k = 0; k < w / 46; k++) {
    const x = (k + hash(k, 1, seed + 20)) * 46;
    const top = h - 40 - fbm(x, 1, 120, seed + 11) * 120 - fbm(x, 2, 26, seed + 12) * 30;
    const [r, tone] = [16 + hash(k, 2, seed + 20) * 26, 0.13 + hash(k, 3, seed + 20) * 0.06];
    // Leque: galhos que saem de um pé
    if (hash(k, 4, seed + 20) < 0.7)
      for (let i = -4; i <= 4; i++) {
        const a = i * 0.24 + (hash(k, i + 9, seed) - 0.5) * 0.2;
        const long = r * (1.1 - Math.abs(i) * 0.07);
        const [bx, by] = [x + Math.sin(a) * long, top + 10 - Math.cos(a) * long];
        ink.line(x, top + 10, bx, by, 1.3, tone, { end: 0.6 });
        for (const s of [-1, 1]) ink.line(x + Math.sin(a) * long * 0.6, top + 10 - Math.cos(a) * long * 0.6, bx + s * 4, by + 6, 0.6, tone);
      }
    else
      ink.oval(
        x,
        top + 8,
        r * 0.8,
        r * 0.6,
        (px, py) => tone + 0.03 - ((py - top) / r) * 0.05 + (Math.floor((px + Math.sin(py * 0.4) * 3) / 4) % 2 ? 0.02 : 0),
      );
  }
  // Algas gigantes: umas vêm do fundo até perto da luz
  for (let k = 0; k < w / 38; k++) {
    const clump = fbm(k * 38, 3, 190, seed + 9);
    if (clump < 0.46) continue;
    kelp(
      ink,
      k * 38 + hash(k, 4, seed) * 24,
      h - 40,
      (h - clear) * (0.3 + 0.85 * hash(k, 5, seed)) * smooth(0.4, 0.6, clump),
      k + seed,
      0.12 + hash(k, 6, seed) * 0.07,
    );
  }
  for (let k = 0; k < w / 100; k++)
    shoal(ink, hash(k, 1, seed + 50) * w, clear + hash(k, 2, seed + 50) * (h - clear - 180), 12 + Math.floor(hash(k, 3, seed) * 20), k + seed, 0.5);
  return paint(w, h, colors, 0.9, (x, y) => {
    const front = crests[1][x];
    if (y < Math.min(front, crests[0][x])) {
      // Borrifo arrancado das cristas pelo vento
      const up = Math.min(front, crests[0][x]) - y;
      return up < 26 && noise(x + y * 1.7, y * 0.8, 2, seed + 30) > 0.8 + up * 0.007 ? [0.62, 0.8] : null;
    }
    const row = y >= front ? 1 : 0;
    const under = y - crests[row][x];
    const slope = crests[row][Math.min(w - 1, x + 4)] - crests[row][Math.max(0, x - 4)];
    const { tone } = rows[row];
    const depth = y - line;
    if (depth < 44 && under < 60) {
      // Dorso da onda: listras que seguem a crista, espuma na quina e escorrida
      const lace = fbm(x + slope * 3, under * 2.2, 13, seed + 31);
      const cap = under < 2.4 + 5 * smooth(0.35, 0.7, fbm(x, 1, 24, seed + 32)) - slope * 0.2;
      if (cap) return [0.86 - under * 0.03, 1];
      if (lace > 0.6 && under < 30) return [0.62 - under * 0.008, 0.8];
      const back = tone + 0.22 * Math.exp(-under / 14) + (slope > 0 ? 0.05 : -0.03) + (lace - 0.5) * 0.14;
      if (row === 0 || depth < 6) return [clamp(back), 0.1];
    }
    // Cortina de água: clara em cima, com raios inclinados; some em pontilhado
    const v = depth / (clear - line);
    const slant = x + y * 0.42;
    const ray = smooth(0.5, 0.8, noise(slant, 1, 40, seed + 40) * 0.65 + noise(slant, 2, 13, seed + 41) * 0.35);
    const gone = smooth(clear - 40, clear + 190, y) * 1.12 + (fbm(x, y, 60, seed + 42) - 0.5) * 0.3 * smooth(clear - 40, clear + 40, y);
    const mine = ink.read(x, y);
    if (mine) return [mine[0] + 0.12 * smooth(clear + 300, clear - 60, y), 0];
    if (depth > 0 && y < clear + 260 && gone < 0.02 + ((((x & 3) * 7 + (y & 3) * 5) % 16) + 0.5) / 16) {
      const bubble = noise(x, y, 2, seed + 43) > 0.93 && fbm(x, y, 34, seed + 44) > 0.56;
      return [
        clamp(0.62 * Math.exp(-v * 1.5) + 0.1 + ray * 0.2 * Math.exp(-v) + (fbm(x, y * 1.5, 70, seed + 45) - 0.5) * 0.14 + (bubble ? 0.2 : 0)),
        ray * 0.6,
      ];
    }
    return null;
  });
}
