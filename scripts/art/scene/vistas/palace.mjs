// Paisagem do Palácio Inundado: as outras torres dele, lá fora, no azul: bulbos com gomos, sacadas em anel, arcobotantes e
// umas poucas janelas ainda acesas. A cidade ao longe é a de deep.mjs.
import { ogive } from '../architecture.mjs';
import { cylinder, paint } from '../distance.mjs';
import { Ink } from '../ink.mjs';
import { clamp, fbm, hash, noise, smooth } from '../noise.mjs';
import { chainable, shoal, strand } from './deep.mjs';

/** Torre do palácio: fuste com cordões, sacada em anel, tambor, bulbo de gomos e a esfera na ponta */
function spire(ink, cx, top, half, base, seed, tone) {
  const crownY = top + half * 1.9;
  const deck = crownY + half * 1.6;
  const shade = (dx, r) => cylinder(dx, r) * 0.2;
  // Fuste, com dois cordões e janelas em ogiva
  ink.rect(cx - half - 2, deck, cx + half + 2, base, (x, y) => {
    const ring = (y - deck) % 88 < 5;
    const c = shade(x + 0.5 - cx, half + (ring ? 2 : 0));
    if (c === null || Number.isNaN(c)) return null;
    const row = Math.floor((y - deck) / 88);
    const [u, v] = [x + 0.5 - cx - (hash(row, 1, seed) - 0.5) * half * 0.7, y - deck - row * 88];
    const gap = ogive(0, 44, half * 0.24, half * 0.4)(u, v);
    if (gap > 0 && v < 66 && v > 20) return hash(row, 2, seed) < 0.26 ? 0.86 : tone - 0.13;
    const twist = Math.abs((((x - cx) * 0.5 + y * 0.32 + 4000) % 14) - 7) < 1 && hash(seed, 9) < 0.4 ? -0.05 : 0;
    return tone + c + (ring ? 0.06 : 0) + twist + (gap > -2.4 && v < 66 ? 0.05 : 0) + (fbm(x, y, 12, seed) - 0.5) * 0.05;
  });
  for (let row = 0; row < (base - deck) / 88; row++)
    if (hash(row, 2, seed) < 0.26) {
      const [x, y] = [cx + (hash(row, 1, seed) - 0.5) * half * 0.7, deck + row * 88];
      ink.rect(x - half * 0.24, y + 30, x + half * 0.24, y + 66, (px, py, had) => (had > 0.8 ? 0.72 + 0.2 * smooth(y + 66, y + 34, py) : null), 1);
    }
  // Sacada em anel, com mísulas
  ink.poly(
    [
      [cx - half * 1.5, deck - 6],
      [cx + half * 1.5, deck - 6],
      [cx + half, deck + half * 0.8],
      [cx - half, deck + half * 0.8],
    ],
    (x) => tone + shade(x + 0.5 - cx, half * 1.6) - 0.02,
  );
  ink.rect(cx - half * 1.56, deck - 9, cx + half * 1.56, deck - 5, tone + 0.09);
  for (let x = cx - half * 1.5; x < cx + half * 1.5; x += 5) ink.rect(x, deck - 19, x + 1.6, deck - 8, tone + 0.02);
  ink.rect(cx - half * 1.56, deck - 20, cx + half * 1.56, deck - 18, tone + 0.08);
  // Tambor e o bulbo, mais largo que ele
  ink.rect(
    cx - half * 0.8,
    crownY,
    cx + half * 0.8,
    deck - 5,
    (x, y) => tone + shade(x + 0.5 - cx, half * 0.82) - ((x - Math.floor(cx) + 400) % 9 < 3 && y > crownY + 9 ? 0.1 : 0),
  );
  const tall = half * 1.7;
  for (let y = 0; y < tall; y++) {
    const t = y / tall; // 0 na ponta
    const r = half * 1.12 * Math.sin(Math.PI * t ** 0.62 * 0.86) ** 0.9;
    for (let x = -r; x <= r; x++) {
      const gore = Math.abs(((Math.asin(clamp(x / r, -1, 1)) / Math.PI) * 9 + 50) % 1);
      ink.dot(cx + x, crownY - tall + y, tone + 0.02 + cylinder(x, r) * 0.24 - (gore < 0.16 ? 0.07 : 0));
    }
  }
  ink.line(cx, crownY - tall - half * 0.7, cx, crownY - tall + 3, 0.8, tone + 0.05);
  for (const [rx, ry] of [
    [1, 1],
    [0.35, 1],
    [1, 0.32],
  ])
    for (let a = 0; a < 6.3; a += 0.12)
      ink.dot(cx + Math.cos(a) * rx * half * 0.24, crownY - tall - half * 0.5 + Math.sin(a) * ry * half * 0.24, tone + 0.12);
}
/** Arcobotante entre duas torres: rampa com arco embaixo e um parapeito em cima */
function flyer(ink, [xa, ya], [xb, yb], seed, tone) {
  const long = xb - xa;
  ink.rect(xa, Math.min(ya, yb) - 12, xb, Math.max(ya, yb) + long * 0.5, (x, y) => {
    const t = (x + 0.5 - xa) / long;
    const deck = ya + (yb - ya) * t;
    const v = y - deck;
    if (v < 0) return v > -11 && ((x + 400) % 6 < 2 || v < -9) ? tone + 0.05 : null;
    const arch = 7 + Math.abs(t * 2 - 1) ** 2.2 * long * 0.36;
    if (v > arch) return null;
    return tone + (v < 3 ? 0.08 : 0) - (v / arch) * 0.06 + (fbm(x, y, 10, seed) - 0.5) * 0.05;
  });
}

/** As torres a meia distância, com o vazio transparente. `colors` = pedra na água e as janelas acesas */
export function palaceTowers(w, h, colors, { seed = 1 } = {}) {
  const planes = [0.34, 0.22].map((tone, i) => {
    const ink = chainable(new Ink(w, h));
    const list = [];
    for (let x = -30 + i * 90, k = 0; x < w + 60; k++) {
      const id = seed * 60 + i * 23 + k;
      const half = (15 + hash(id, 1) * 11) * (0.8 + i * 0.4);
      list.push([x + half, h * (0.05 + 0.42 * hash(id, 2)) + i * 40, half, id]);
      x += half * 2 + (90 + hash(id, 3) * 190) * (0.8 + i * 0.4);
    }
    list.slice(1).forEach(([x, top, half, id], k) => {
      const [px, ptop, phalf] = list[k];
      const [a, b] = [ptop + phalf * 6 + hash(id, 5) * 160, top + half * 6 + hash(id, 6) * 160];
      if (hash(id, 4) < 0.62 && x - px < 330) flyer(ink, [px + phalf - 2, Math.max(a, b - 60)], [x - half + 2, Math.max(b, a - 60)], id, tone - 0.02);
    });
    for (const [x, top, half, id] of list) spire(ink, x, top, half, h, id, tone);
    return ink;
  });
  const near = chainable(new Ink(w, h));
  for (let k = 0; k < w / 210; k++)
    shoal(near, hash(k, 1, seed + 50) * w, h * (0.12 + hash(k, 2, seed + 50) * 0.7), 12 + Math.floor(hash(k, 3, seed) * 16), k + seed, 0.42);
  for (let k = 0; k < w / 60; k++)
    if (fbm(k * 60, 3, 200, seed + 9) > 0.54) strand(near, k * 60 + hash(k, 4, seed) * 30, h, h * (0.16 + 0.4 * hash(k, 5, seed)), k + seed, 0.1);
  return paint(w, h, colors, 0.7, (x, y) => {
    const light = Math.exp((-y / h) * 1.7);
    const front = near.read(x, y);
    if (front) return [front[0] * (0.5 + 0.7 * light), 0];
    const [far, close] = planes.map((ink) => ink.read(x, y));
    const hit = close ?? far;
    if (!hit) return null;
    const ray = smooth(0.52, 0.82, noise(x + y * 0.42, 1, 40, seed + 40));
    const lit = hit[1] > 0;
    return [clamp(hit[0] + (lit ? 0 : 0.2 * light + ray * 0.08 * light), 0.03, 0.98), lit ? 1 : ray * 0.4 * light];
  });
}
