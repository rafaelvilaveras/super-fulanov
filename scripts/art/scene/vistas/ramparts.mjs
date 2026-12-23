// Paisagem da sala de treino: as outras torres da fortaleza, de manhã, acima do mar de nuvens (o céu é o de aloft.mjs).
import { cylinder, paint } from '../distance.mjs';
import { Ink } from '../ink.mjs';
import { clamp, fbm, hash, smooth } from '../noise.mjs';
import { chainable } from './deep.mjs';

/** Muralha com ameias entre x0 e x1; `y` = o caminho de ronda */
function curtain(ink, x0, x1, y, base, seed, tone) {
  ink.rect(x0, y - 9, x1, base, (x, yy) => {
    const v = yy - y;
    if (v < 0 && (x - x0 + 400) % 17 > 10) return null; // vão entre as ameias
    const block = hash(Math.floor((x + (Math.floor(v / 9) % 2) * 9) / 18), Math.floor(v / 9), seed);
    const arch = v > 5 && v < 13 && Math.hypot(((x + 400) % 13) - 6, v - 13) > 5.4;
    return tone + (v > 2 && v < 5 ? 0.06 : 0) + (arch ? 0.03 : v > 5 && v < 13 ? -0.06 : 0) + (block - 0.5) * 0.035;
  });
}
/** Torre redonda: fuste, balcão de matacães com ameias e o telhado em cone (ou uma bandeira, sem ele) */
function tower(ink, cx, top, half, base, seed, tone, { roof = true } = {}) {
  const wide = half * 1.26;
  const shade = (x, r) => cylinder(x + 0.5 - cx, r) * 0.22;
  ink.rect(cx - half, top, cx + half, base, (x, y) => {
    const row = Math.floor((y - top) / 62);
    const slot = Math.abs(x + 0.5 - cx - (hash(row, 1, seed) - 0.5) * half) < half * 0.09 + 0.7 && (y - top) % 62 > 34 && (y - top) % 62 < 52;
    return slot ? tone - 0.16 : tone + shade(x, half) + (hash(Math.floor((x + (Math.floor(y / 8) % 2) * 7) / 14), Math.floor(y / 8), seed) - 0.5) * 0.035;
  });
  ink.rect(cx - wide, top - 14, cx + wide, top + 12, (x, y) => {
    const v = y - top + 14;
    if (v < 9 && (x - Math.floor(cx) + 400) % 13 > 7) return null;
    if (v > 18 && (x - Math.floor(cx) + 400) % 9 > 5) return null;
    return tone + shade(x, wide) + (v > 9 && v < 12 ? 0.07 : 0) - (v > 18 ? 0.07 : 0);
  });
  const peak = top - 14 - (roof ? half * 2.9 : 0);
  if (roof)
    ink.poly(
      [
        [cx - wide * 0.86, top - 12],
        [cx + wide * 0.86, top - 12],
        [cx, peak],
      ],
      (x, y) => tone - 0.05 + shade(x, wide * 0.9 * clamp((y - peak) / (top - 12 - peak), 0.05, 1)) + ((Math.floor(y / 5) + Math.floor(x / 6)) % 2) * 0.02,
    );
  // Mastro com uma flâmula que o vento leva para a direita
  ink.line(cx, peak - half * 1.1, cx, peak + 2, 0.6, tone - 0.06);
  const long = half * (1.5 + hash(seed, 4));
  for (let u = 0; u < long; u++) {
    const y = peak - half * 1.05 + Math.sin(u * 0.24 + seed) * 1.8 + u * 0.1;
    const tall = half * 0.5 * (1 - u / long) + 0.6;
    ink.rect(cx + 1 + u, y, cx + 2 + u, y + tall, tone + 0.05 + Math.sin(u * 0.4 + seed) * 0.04, 1);
  }
}

/** Três planos de muralhas e torres que sobem das nuvens, com o vazio transparente. `colors` = pedra na névoa e panos ao sol */
export function ramparts(w, h, colors, { seed = 1, line = h * 0.62 } = {}) {
  const planes = [0, 1, 2].map((i) => {
    const ink = chainable(new Ink(w, h));
    const [tone, size] = [0.62 - i * 0.16, 0.7 + i * 0.42];
    let last = null;
    for (let x = -60 + i * 70, k = 0; x < w + 140; k++) {
      const id = seed * 90 + i * 31 + k;
      const half = (13 + hash(id, 1) * 11) * size;
      const top = line - (h * (0.1 + 0.3 * hash(id, 2)) - i * 46) * (0.9 + i * 0.12);
      const wall = line + 22 + i * 34 + (hash(id, 3) - 0.5) * 26;
      if (last !== null && hash(id, 5) < 0.74) curtain(ink, last, x, wall, h, id, tone - 0.03);
      tower(ink, x, top, half, h, id, tone, { roof: hash(id, 6) < 0.66 });
      last = x;
      x += half * 2 + (70 + hash(id, 7) * 170) * size;
    }
    return ink;
  });
  return paint(w, h, colors, 0.6, (x, y) => {
    for (let i = 2; i >= 0; i--) {
      const hit = planes[i].read(x, y);
      if (!hit) continue;
      // O pé de cada plano some nas nuvens
      const depth = y - line - 40 - i * 74 + (fbm(x, y * 1.8, 60, seed + i) - 0.5) * 90;
      const mist = smooth(-30, 90, depth);
      if (mist > 0.98) return null;
      return [clamp(hit[0] + mist * 0.34, 0.04, 0.97), hit[1] > 0 ? 1 : 0.12];
    }
    return null;
  });
}
