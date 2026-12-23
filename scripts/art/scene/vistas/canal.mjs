// Paisagens dos Canais: o vazio debaixo da cidade (viadutos de tijolo que somem na névoa), a arcada do outro lado da
// eclusa e, embaixo d'água, os andares afogados. `floodedVaults` serve também às Cisternas.
import { ogive } from '../architecture.mjs';
import { paint } from '../distance.mjs';
import { clamp, fbm, hash, noise, smooth } from '../noise.mjs';

/**
 * Viaduto de vários andares visto de frente, apoiado até embaixo: brilho na alvenaria, ou null no vazio. `step` = distância
 * entre pilares, `tier` = altura do andar, `pier` = meia largura do pilar, `top` = linha do primeiro andar; `crest(vão)` =
 * andar em que cada vão começa (os de cima ruíram).
 */
function viaduct(x, y, { step, tier, pier, top = 0, head = 16, tone, seed, brick = 9, grout = 0.03, crest = () => 0 }) {
  const level = Math.floor((y - top) / tier);
  const bay = Math.floor(x / step);
  if (level < crest(bay)) return null;
  const ry = y - top - level * tier;
  const [left, right] = [x - bay * step, (bay + 1) * step - x];
  // Pontas e beirais rompidos, tijolo por tijolo
  const row = Math.floor(y / brick);
  const bite = brick * Math.round(hash(row, bay, seed + 4) * 1.4) + fbm(bay, y, 40, seed + 4) * pier * 0.7 - 5;
  if ((level < crest(bay - 1) && left < bite) || (level < crest(bay + 1) && right < bite)) return null;
  if (level === crest(bay) && worn(bay, seed) && ry < fbm(Math.floor(x / brick) * brick, 1, 30, seed + 5) * head * 1.2 - 3) return null;
  const half = step / 2 - pier;
  const cx = (bay + 0.5) * step;
  const rise = Math.min(half * 0.98, tier * 0.55);
  const spring = head + 8 + rise;
  const gap = ogive(cx, spring, half, rise)(x + 0.5, ry + 0.5);
  if (ry >= head && gap > 0) return null;
  const grain = (fbm(x, y, 11, seed) - 0.5) * 0.06;
  if (ry < head) return tone + grain + (ry < 2 ? 0.12 : ry < 5 ? 0.06 : ry > head - 4 ? -0.05 : 0);
  const joint = y % brick < 1 || (x + (Math.floor(y / brick) % 2) * brick) % (brick * 2) < 1;
  const u = half - Math.abs(x + 0.5 - cx); // negativo dentro do pilar
  const rim = gap > -brick * 0.7 && ry < spring + 2;
  const impost = Math.abs(ry - spring) < 3 && u < 1;
  const side = u < 0 ? (x < cx ? -1 : 1) * 0.05 * smooth(0, pier, -u) : 0;
  return (
    tone +
    grain +
    side +
    (impost ? 0.07 : 0) +
    (rim ? 0.05 : 0) -
    (joint && !rim ? grout : 0) +
    (hash(Math.floor((x + (Math.floor(y / brick) % 2) * brick) / (brick * 2)), Math.floor(y / brick), seed) - 0.5) * grout
  );
}
/** O beiral de cima desse vão ruiu? */
const worn = (bay, seed) => hash(bay, 3, seed) < 0.5;
/** Lampiões presos aos pilares de um viaduto: [clarão, chama] no ponto */
function lamps(x, y, { step, tier, top = 0, crest = () => 0, seed, reach, chance = 0.4, at = 0.42, size = 1.6 }) {
  let [glow, core] = [0, 0];
  const level = Math.floor((y - top) / tier);
  const n = Math.round(x / step);
  for (let l = level - 1; l <= level + 1; l++)
    for (let k = n - 1; k <= n + 1; k++) {
      if (hash(k, l, seed) > chance || l < Math.max(crest(k - 1), crest(k))) continue;
      const d = Math.hypot(x + 0.5 - k * step, (y + 0.5 - top - (l + at) * tier) * 1.1);
      glow = Math.max(glow, Math.exp(-((d / reach) ** 2) * 2.2));
      if (d < size) core = 1;
    }
  return [glow, core];
}
/** Alturas variadas: entre `from` e `to` andares abaixo do primeiro, em trechos de uns três vãos */
const ruined = (from, to, seed, run = 2.6) => {
  const memo = new Map();
  return (b) => {
    if (!memo.has(b)) memo.set(b, Math.round(from + (to - from) * clamp((fbm(b + 400, 1, run, seed) - 0.3) * 2.4)));
    return memo.get(b);
  };
};

/** O vazio debaixo da cidade: três planos de viadutos, fachos que descem dos respiros da rua e quedas d'água ao longe */
export function undercity(w, h, colors, { seed = 1 } = {}) {
  const planes = [
    {
      step: 52,
      tier: 96,
      pier: 6,
      top: -30,
      head: 9,
      tone: 0.5,
      seed: seed + 1,
      brick: 5,
      chance: 0.2,
      reach: 11,
      size: 1.1,
      crest: ruined(0, 3, seed + 21),
    },
    {
      step: 102,
      tier: 168,
      pier: 11,
      top: -110,
      head: 13,
      tone: 0.35,
      seed: seed + 2,
      brick: 7,
      chance: 0.3,
      reach: 20,
      size: 1.5,
      crest: ruined(0, 4.4, seed + 22),
    },
    {
      step: 188,
      tier: 274,
      pier: 20,
      top: -190,
      head: 19,
      tone: 0.19,
      seed: seed + 3,
      brick: 9,
      chance: 0.5,
      reach: 34,
      size: 2.2,
      crest: ruined(0.4, 3.6, seed + 23, 1.7),
    },
  ];
  return paint(w, h, colors, 0.8, (x, y) => {
    // Névoa: clara no meio da altura, com os fachos que caem dos respiros
    const slant = x - y * 0.3;
    const beam = smooth(0.58, 0.84, noise(slant, 1, 74, seed + 5)) * (1 - smooth(h * 0.2, h * 0.86, y));
    const mist = 0.36 + 0.28 * smooth(-60, h * 0.42, y) - 0.14 * smooth(h * 0.6, h * 1.1, y) + (fbm(x, y * 1.8, 120, seed + 6) - 0.5) * 0.26;
    let v = mist + beam * 0.24;
    let heat = 0;
    planes.forEach((p, i) => {
      const hit = viaduct(x, y, p);
      const [glow, core] = lamps(x, y, p);
      if (hit !== null) {
        v = hit + beam * (0.1 - i * 0.03) + glow * 0.24 + (fbm(x, y * 2, 70, seed + 8 + i) - 0.5) * 0.08 + 0.07 * smooth(h * 0.4, h, y);
        heat = glow * 0.9;
      } else if (glow > 0.02) [v, heat] = [v + glow * 0.12, Math.max(heat, glow * 0.7)];
      if (core) [v, heat] = [0.96, 1];
      if (i !== 1) return;
      // Quedas finas entre os planos de trás e o da frente
      for (let k = 0; k < 6; k++) {
        const cx = (k + 0.2 + 0.6 * hash(k, 1, seed + 30)) * (w / 6);
        const u = Math.abs(x + 0.5 - cx) / (1.4 + hash(k, 3, seed + 30) * 1.8 + y * 0.006);
        if (u < 1) [v, heat] = [Math.max(v, 0.68 + 0.24 * (noise(x * 2, y * 0.1, 3, k) - 0.5) - 0.16 * smooth(0, h, y)), 0];
      }
    });
    return [clamp(v, 0.02, 0.98), heat];
  });
}

/** Viaduto do outro lado da eclusa, a meia distância: passeio com guarda-corpo em cima, lampiões e correntes nos vãos */
export function canalArches(w, h, colors, { seed = 1, step = 276, tier = 286, top = -70, from = 0, to = 3 } = {}) {
  const p = {
    step,
    tier,
    pier: 25,
    top,
    head: 26,
    tone: 0.3,
    seed: seed + 3,
    brick: 11,
    grout: 0.07,
    chance: 0.6,
    reach: 44,
    size: 2.6,
    crest: ruined(from, to, seed + 9, 1.5),
  };
  return paint(w, h, colors, 0.5, (x, y) => {
    const [glow, core] = lamps(x, y, p);
    if (core) return [0.98, 1];
    const level = Math.floor((y - top) / tier);
    const ry = y - top - level * tier;
    const bay = Math.floor(x / step);
    const lift = 0.09 * smooth(h * 0.3, h, y);
    const hit = viaduct(x, y, p);
    if (hit !== null) return [hit + lift + glow * 0.3, glow];
    // Guarda-corpo em cima do passeio de cada andar
    const up = tier - ry;
    if (
      (level + 1 > p.crest(bay) || (level + 1 === p.crest(bay) && !worn(bay, p.seed))) &&
      up < 25 &&
      hash(Math.floor(x / 36), level, seed + 8) > 0.12 &&
      (up > 22 || (up > 4 && up < 7) || x % 12 < 1.2 || x % 72 < 3)
    )
      return [p.tone + 0.02 + lift + glow * 0.2, glow];
    if (level >= p.crest(bay) && hash(bay, level, seed + 5) < 0.45) {
      const cx = (bay + 0.3 + 0.4 * hash(bay, level, seed + 6)) * step;
      const long = tier * (0.35 + 0.35 * hash(bay, level, seed + 7));
      if (ry < long && Math.abs(x + 0.5 - cx) < ((y >> 2) % 2 ? 0.8 : 1.8)) return [0.2 + lift, 0];
      if (ry >= long && Math.hypot(x + 0.5 - cx, (ry - long - 7) * 0.9) < 7) return [0.17 + lift, 0]; // gancho com moitão
    }
    return null;
  });
}

/**
 * Andares afogados: arcos e colunas que somem no verde, com os fachos que descem da superfície, cardumes e o entulho no
 * fundo. `step`/`tier` = tamanho dos arcos do plano da frente; `bright` = luz perto da superfície.
 */
export function floodedVaults(w, h, colors, { seed = 1, step = 190, tier = 330, bright = 0.42, slender = 1, ruin = 2.4 } = {}) {
  const planes = [0.38, 0.6, 1].map((k, i) => ({
    step: step * k,
    tier: tier * k,
    pier: (7 + 12 * k) * slender,
    top: -tier * k * (0.3 + i * 0.17),
    head: 8 + 12 * k,
    tone: [0.42, 0.28, 0.14][i],
    seed: seed + i,
    brick: 5 + 5 * k,
    crest: ruined(0, ruin / k, seed + 12 + i, 1.8 + i * 0.3),
  }));
  const school = new Map();
  for (let k = 0; k < w / 100; k++) {
    const [sx, sy, n, dir] = [
      hash(k, 1, seed + 40) * w,
      h * (0.1 + 0.7 * hash(k, 2, seed + 40)),
      9 + Math.floor(hash(k, 3, seed) * 15),
      hash(k, 4, seed) < 0.5 ? 1 : -1,
    ];
    for (let i = 0; i < n; i++) {
      const a = hash(i, 1, k + seed) * Math.PI * 2;
      const r = hash(i, 2, k + seed) ** 0.6;
      const [fx, fy] = [Math.round(sx + Math.cos(a) * r * 42), Math.round(sy + Math.sin(a) * r * 14)];
      for (let q = 0; q < 4; q++) school.set(fy * w + fx + q * dir, 0.5 + hash(i, 3, k) * 0.16);
      school.set((fy - 1) * w + fx - dir, 0.42).set((fy + 1) * w + fx - dir, 0.42);
    }
  }
  return paint(w, h, colors, 0.8, (x, y) => {
    const v = y / h;
    const light = Math.exp(-v * 2);
    const slant = x + y * 0.4;
    const ray = smooth(0.52, 0.82, noise(slant, 1, 38, seed + 70) * 0.65 + noise(slant, 2, 12, seed + 71) * 0.35) * Math.exp(-v * 2.6);
    let out = 0.2 + bright * light + ray * 0.16 + (fbm(x, y * 1.5, 90, seed + 72) - 0.5) * 0.14;
    planes.forEach((p, i) => {
      const heap = h - (10 + i * 12) - fbm(x + i * 300, 1, 60, seed + 50 + i) * (30 + i * 26);
      const hit = y > heap ? p.tone - 0.04 + (fbm(x, y, 9, seed + i) - 0.5) * 0.08 + (y < heap + 2 ? 0.08 : 0) : viaduct(x, y, p);
      if (hit === null) return;
      const veil = [0.6, 0.34, 0.12][i];
      out = out * veil + (hit + 0.18 * light + ray * 0.1) * (1 - veil);
    });
    const f = school.get(y * w + x);
    if (f) out = f * (0.5 + 0.6 * light);
    if (y < 3) out += 0.1;
    return [clamp(out, 0.02, 0.98), ray * 0.8];
  });
}
