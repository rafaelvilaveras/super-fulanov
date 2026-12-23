// Paisagens das Cisternas: a floresta de colunas que some na névoa, com lamparinas penduradas e a luz que desce pelas bocas
// dos poços. Embaixo d'água, a mesma floresta, com os fachos já fracos e os cardumes (`drowned`).
import { ogive } from '../architecture.mjs';
import { cylinder, paint } from '../distance.mjs';
import { clamp, fbm, hash, noise, smooth } from '../noise.mjs';

/**
 * Fileira de colunas com arcos de tijolo em cima, andar sobre andar: brilho no ponto, ou null no vazio. `step` = distância
 * entre elas, `tier` = altura do andar, `r` = raio do fuste, `top` = linha do primeiro andar, `off` = desvio de lado.
 */
function colonnade(x, y, { step, tier, r, top, off, tone, seed, gone = 0.12 }) {
  const level = Math.floor((y - top) / tier);
  const ry = y - top - level * tier;
  const n = Math.round((x - off) / step);
  const dx = x + 0.5 - off - n * step;
  const id = hash(n, level, seed);
  const half = step / 2 - r * 0.9;
  const rise = half * 0.96;
  const head = r * 1.1;
  const spring = head + rise;
  const slab = tier - r * 0.9;
  const grain = (fbm(x, y, 9, seed) - 0.5) * 0.06;
  // Laje entre os andares e o tijolo por cima dos arcos
  if (ry > slab) return tone + 0.05 + grain - (ry > tier - 2 ? 0.08 : 0);
  if (ry < spring) {
    const cx = off + (n + (dx < 0 ? -0.5 : 0.5)) * step;
    const gap = ogive(cx, spring, half, rise)(x + 0.5, ry + 0.5);
    if (gap <= 0) {
      const brick = Math.max(3, r * 0.42);
      const joint = y % brick < 1 || (x + (Math.floor(y / brick) % 2) * brick) % (brick * 2) < 1;
      return tone + grain - 0.04 + (gap > -r * 0.5 ? 0.07 : 0) - (joint ? 0.035 : 0);
    }
    return null;
  }
  const cap = ry - spring;
  // Umas caíram: sobra o toco, com o capitel ainda preso no alto
  const stump = id < gone && level > 0 ? slab - tier * (0.12 + 0.3 * hash(n, level, seed + 1)) + fbm(x, 1, r, seed) * r : -1;
  if (stump > 0 && cap > r * 1.5 && ry < stump) return null;
  const foot = slab - ry;
  const wide = cap < r * 0.4 ? r * 1.5 : cap < r * 1.3 ? r * (1.42 - 0.4 * (cap / (r * 1.3))) : foot < r * 0.5 ? r * 1.45 : foot < r ? r * 1.2 : r;
  const c = cylinder(dx, wide);
  if (c === null) return null;
  const drum = (ry + Math.floor(id * 40)) % (r * 3.4) < 1 ? 0.05 : 0;
  return tone + grain + c * 0.17 - drum + (hash(n, level, seed + 2) - 0.5) * 0.05;
}

/** Os planos da floresta, do mais distante ao mais perto */
const forest = (seed, scale = 1, tones = [0.48, 0.34, 0.2]) =>
  [0.34, 0.58, 1].map((k, i) => ({
    step: 148 * k * scale,
    tier: 372 * k * scale,
    r: (5 + 10 * k) * scale,
    top: -372 * k * scale * [0.3, 0.12, 0.42][i],
    off: [11, 47, 90][i],
    tone: tones[i],
    seed: seed + i * 7,
  }));

/** Lamparinas penduradas dos arcos: [clarão, chama, corrente, distância até a mais perto] no ponto */
function lamps(x, y, p, chance, reach) {
  let [glow, core, cord, near] = [0, 0, 0, [99, 99]];
  const level = Math.floor((y - p.top) / p.tier);
  const bay = Math.floor((x - p.off) / p.step);
  for (let l = level - 1; l <= level + 1; l++)
    for (let b = bay - 1; b <= bay + 1; b++) {
      if (hash(b, l, p.seed + 30) > chance) continue;
      const [lx, ly] = [p.off + (b + 0.5) * p.step, p.top + (l + 0.34 + 0.2 * hash(b, l, p.seed + 31)) * p.tier];
      const [dx, dy] = [x + 0.5 - lx, y + 0.5 - ly];
      const d = Math.hypot(dx, dy);
      if (d < Math.hypot(...near)) near = [dx, dy];
      glow = Math.max(glow, Math.exp(-((d / reach) ** 2) * 2));
      if (d < Math.min(2.4, p.r * 0.16 + 0.6)) core = 1;
      if (Math.abs(x + 0.5 - lx) < 0.6 && y < ly && y > p.top + l * p.tier + p.r) cord = 1;
    }
  return [glow, core, cord, near];
}

/** A cisterna para além dos arcos, no ar: névoa clara embaixo, fachos das bocas dos poços e lamparinas */
export function columnForest(w, h, colors, { seed = 1 } = {}) {
  const planes = forest(seed);
  return paint(w, h, colors, 0.8, (x, y) => {
    const slant = x - y * 0.22;
    const beam = smooth(0.62, 0.86, noise(slant, 1, 66, seed + 5)) * (1 - smooth(h * 0.25, h * 0.8, y));
    let v = 0.5 + 0.12 * smooth(0, h * 0.4, y) - 0.2 * smooth(h * 0.5, h, y) + (fbm(x, y * 2, 110, seed + 6) - 0.5) * 0.22 + beam * 0.22;
    let heat = 0;
    planes.forEach((p, i) => {
      const [glow, core, cord] = lamps(x, y, p, [0.3, 0.34, 0.4][i], [12, 20, 34][i]);
      const hit = colonnade(x, y, p);
      if (hit !== null) [v, heat] = [hit + beam * (0.12 - i * 0.04) + glow * 0.26 + (fbm(x, y * 2, 70, seed + 8 + i) - 0.5) * 0.08, glow];
      else if (cord) v = p.tone;
      else if (glow > 0.02) [v, heat] = [v + glow * 0.12, Math.max(heat, glow * 0.8)];
      if (core) [v, heat] = [0.97, 1];
    });
    return [clamp(v, 0.02, 0.98), heat];
  });
}

/** Fileira de colunas a meia distância, no ar e na água: só ela, com o vazio transparente */
export function nearColumns(w, h, colors, { seed = 1, scale = 1.9 } = {}) {
  const p = { step: 148 * scale, tier: 372 * scale, r: 14 * scale, top: -230, off: 60, tone: 0.32, seed: seed + 3, gone: 0.2 };
  return paint(w, h, colors, 0.5, (x, y) => {
    const [glow, core, cord, [dx, dy]] = lamps(x, y, p, 0.4, 48);
    if (core) return [0.98, 1];
    // Lampião: vidro aceso entre a tampa e o fundo de ferro
    if (Math.abs(dx) < 4.5 - Math.max(0, -dy - 5) * 0.9 && dy > -10 && dy < 8) return dy < -5 || dy > 5 || Math.abs(dx) > 3.4 ? [0.12, 0] : [0.62, 1];
    const hit = colonnade(x, y, p);
    if (hit !== null) return [hit + glow * 0.26, glow];
    return cord ? [0.16, 0] : null;
  });
}

/** Debaixo d'água: colunas que somem no verde, raios da superfície, cardumes e o lodo do fundo */
export function drownedColumns(w, h, colors, { seed = 1, bright = 0.36 } = {}) {
  const planes = forest(seed + 40, 1.15, [0.36, 0.25, 0.13]);
  const school = new Map();
  for (let k = 0; k < w / 90; k++) {
    const [sx, sy, n, dir] = [
      hash(k, 1, seed + 40) * w,
      h * (0.06 + 0.8 * hash(k, 2, seed + 40)),
      8 + Math.floor(hash(k, 3, seed) * 14),
      hash(k, 4, seed) < 0.5 ? 1 : -1,
    ];
    for (let i = 0; i < n; i++) {
      const a = hash(i, 1, k + seed) * Math.PI * 2;
      const r = hash(i, 2, k + seed) ** 0.6;
      const [fx, fy] = [Math.round(sx + Math.cos(a) * r * 40), Math.round(sy + Math.sin(a) * r * 13)];
      for (let q = 0; q < 4; q++) school.set(fy * w + fx + q * dir, 0.5 + hash(i, 3, k) * 0.16);
      school.set((fy - 1) * w + fx - dir, 0.42).set((fy + 1) * w + fx - dir, 0.42);
    }
  }
  return paint(w, h, colors, 0.8, (x, y) => {
    const light = Math.exp((-y / h) * 2.4);
    const slant = x + y * 0.4;
    const ray = smooth(0.52, 0.82, noise(slant, 1, 38, seed + 70) * 0.65 + noise(slant, 2, 12, seed + 71) * 0.35) * Math.exp((-y / h) * 3);
    let out = 0.2 + bright * light + ray * 0.18 + (fbm(x, y * 1.5, 90, seed + 72) - 0.5) * 0.14;
    // Medusas: pontos de luz fria perdidos na distância
    let heat = ray * 0.8;
    planes.forEach((p, i) => {
      const [glow, core] = lamps(x, y, p, 0.16, [9, 15, 24][i]);
      const hit = colonnade(x, y, { ...p, gone: 0.26 });
      const veil = [0.55, 0.3, 0.1][i];
      if (hit !== null) out = out * veil + (hit + 0.16 * light + ray * 0.1) * (1 - veil);
      if (glow > 0.02) [out, heat] = [out + glow * 0.16, Math.max(heat, glow)];
      if (core) [out, heat] = [0.9, 1];
    });
    const f = school.get(y * w + x);
    if (f) out = f * (0.45 + 0.6 * light);
    if (y < 3) out += 0.1;
    return [clamp(out, 0.02, 0.98), heat];
  });
}
