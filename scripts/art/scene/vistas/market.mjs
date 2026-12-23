// Paisagens do Mercado Submerso: os telhados da cidade ao anoitecer, o outro lado da galeria (que corre com a câmera) e,
// embaixo d'água, os andares afogados dela.
import { ogive } from '../architecture.mjs';
import { paint } from '../distance.mjs';
import { Ink } from '../ink.mjs';
import { clamp, fbm, hash, noise, smooth } from '../noise.mjs';
import { chainable, shoal, strand } from './deep.mjs';

/** Casa alta com telhado de duas águas ou mansarda, chaminés e janelas (algumas acesas); `tone` = distância */
function townhouse(ink, x, base, w, tall, tone, seed, lit) {
  const top = base - tall;
  const wall = (px, py) => tone + (fbm(px, py, 16, seed) - 0.5) * 0.04 - ((px - x) / w) * 0.03;
  ink.rect(x, top, x + w, base + 200, wall);
  const pitch = w * (0.4 + hash(seed, 1) * 0.3);
  const roof = (px, py) => tone - 0.035 + (Math.floor(py / 4) % 2 ? 0.012 : 0) + (px < x + w / 2 ? 0.02 : 0);
  if (hash(seed, 2) < 0.6)
    ink.poly(
      [
        [x - 4, top + 1],
        [x + w / 2, top - pitch],
        [x + w + 4, top + 1],
      ],
      roof,
    );
  else
    ink.poly(
      [
        [x - 3, top + 1],
        [x + w * 0.16, top - pitch * 0.7],
        [x + w * 0.84, top - pitch * 0.7],
        [x + w + 3, top + 1],
      ],
      roof,
    );
  for (const k of [0, 1]) {
    if (hash(seed, 3 + k) < 0.35) continue;
    const cx = x + w * (0.24 + k * 0.5);
    ink
      .rect(cx - 3, top - pitch * 0.72 - 9, cx + 4, top - pitch * 0.2, tone - 0.01)
      .rect(cx - 4, top - pitch * 0.72 - 11, cx + 5, top - pitch * 0.72 - 8, tone + 0.02);
  }
  const cols = Math.max(2, Math.floor(w / 15));
  for (let wy = top + 10, r = 0; wy < base + 120; wy += 22, r++)
    for (let c = 0; c < cols; c++) {
      const wx = x + ((c + 0.5) / cols) * w - 3;
      const on = hash(c, r, seed + 7) < lit;
      ink.rect(wx, wy, wx + 6, wy + 11, on ? 0.72 - hash(c, r, seed) * 0.2 : tone - 0.06, on ? 1 : 0);
      ink.rect(wx + 2.5, wy, wx + 3.5, wy + 11, tone - 0.03);
    }
}
/** Torre com relógio aceso ou campanário */
function belfry(ink, x, base, half, tall, tone, seed, dial) {
  const top = base - tall;
  ink.rect(x - half, top, x + half, base + 100, (px, py) => tone - ((px - x) / half) * 0.02 + ((py - top) % 40 < 3 ? 0.035 : 0));
  ink.rect(x - half - 3, top - 3, x + half + 3, top + 3, tone + 0.04);
  ink.poly(
    [
      [x - half - 1, top - 2],
      [x, top - half * 3.6],
      [x + half + 1, top - 2],
    ],
    tone - 0.03,
  );
  ink.line(x, top - half * 3.6, x, top - half * 3.6 - 12, 0.6, tone);
  if (dial)
    ink
      .disc(x, top + half * 1.2, half * 0.62, 0.86, 1)
      .line(x, top + half * 1.2, x, top + half * 0.8, 0.6, tone)
      .line(x, top + half * 1.2, x + half * 0.34, top + half * 1.3, 0.6, tone);
  else
    ink.poly(
      [
        [x - half * 0.45, top + half * 2.2],
        [x - half * 0.45, top + half * 0.9],
        [x, top + half * 0.4],
        [x + half * 0.45, top + half * 0.9],
        [x + half * 0.45, top + half * 2.2],
      ],
      tone - 0.08,
    );
}

/** Telhados da cidade ao anoitecer: céu violeta com nuvens rasgadas, lua atrás delas, fumaça e três fileiras de casas */
export function duskRoofs(w, h, colors, { seed = 1, horizon = h * 0.62, moon: [mx, my, mr] = [w * 0.2, horizon * 0.42, 24] } = {}) {
  const rows = [
    { tone: 0.42, base: horizon + 6, size: 0.7, lit: 0.12 },
    { tone: 0.3, base: horizon + 56, size: 1, lit: 0.24 },
    { tone: 0.17, base: horizon + 130, size: 1.5, lit: 0.34 },
  ].map(({ tone, base, size, lit }, i) => {
    const ink = new Ink(w, h);
    for (let x = -30, k = 0; x < w + 20; k++) {
      const s = seed * 300 + i * 70 + k;
      const wide = (34 + hash(s, 1) * 34) * size;
      townhouse(ink, x, base, wide, (46 + hash(s, 2) * 56) * size, tone + (hash(s, 5) - 0.5) * 0.03, s, lit);
      if (hash(s, 3) < 0.13) belfry(ink, x + wide * 0.5, base, 9 * size, (110 + hash(s, 4) * 50) * size, tone - 0.01, s, i === 1);
      x += wide - 3 + (hash(s, 6) < 0.24 ? 14 * size : 0);
    }
    return ink;
  });
  return paint(w, h, colors, 0.8, (x, y) => {
    const v = y / horizon;
    // Céu: escuro no alto, claro perto dos telhados
    let out = 0.2 + 0.5 * smooth(-0.1, 1.05, v) ** 1.6;
    const d = Math.hypot(x + 0.5 - mx, y + 0.5 - my);
    out += 0.34 * Math.exp(-((d / (mr * 3.4)) ** 2));
    const cloud = fbm(x * 0.55, y * 1.7, 74, seed + 40);
    const bank = smooth(0.5, 0.68, cloud);
    out += -0.13 * bank + 0.12 * smooth(0.44, 0.52, cloud) * (1 - bank) * (0.4 + 0.9 * Math.exp(-((d / 190) ** 2)));
    let heat = 0.35 * smooth(0.55, 1, v) * (1 - bank * 0.5);
    if (d < mr) [out, heat] = [0.93 - (fbm(x, y, 9, 3) > 0.58 ? 0.09 : 0) - bank * 0.32, 0.5];
    rows.forEach((ink, i) => {
      const hit = ink.read(x, y);
      if (!hit) return;
      // Névoa entre uma fileira e outra
      const mist = smooth(0, 90, y - horizon + 20 - i * 40) * [0.16, 0.12, 0.05][i];
      [out, heat] = [hit[0] + (hit[1] ? 0 : mist), hit[1] || 0.16 * (1 - i * 0.4)];
    });
    return [clamp(out, 0.02, 0.98), clamp(heat)];
  });
}

/** Coluna de ferro ao longe, com anel e capitel */
const post = (ink, x, y0, y1, r, tone) => {
  ink.rect(x - r, y0, x + r, y1, (px) => tone - ((px + 0.5 - x) / r) * 0.045);
  for (const [y, k] of [
    [y0, 2.1],
    [y0 + 5, 1.7],
    [y0 + 10, 1.3],
    [y1 - 9, 1.7],
    [y1 - 4, 2.1],
  ])
    ink.rect(x - r * k, y, x + r * k, y + 4, tone + 0.02);
  for (let y = y0 + 60; y < y1 - 30; y += 74) ink.rect(x - r * 1.5, y, x + r * 1.5, y + 3, tone + 0.05);
};
/** Lanterna de papel ao longe: miolo claro e halo pontilhado */
const lamp = (ink, x, y, r) => {
  ink.disc(x, y, r * 3.4, (px, py, had) => {
    const d = Math.hypot(px + 0.5 - x, py + 0.5 - y) / (r * 3.4);
    const base = Number.isNaN(had) ? null : had;
    return base === null ? null : base + 0.16 * (1 - d) ** 2;
  });
  ink.oval(x, y, r, r * 1.2, 0.86, 1);
};

/**
 * O outro lado da galeria: arcos de ferro em três andares, sacadas, vitrines acesas, toldos e fios de lanternas. `roof` =
 * calha do telhado de vidro; `floors` = linhas (px) dos pisos, de cima para baixo; no andar do alto vê-se o céu.
 */
export function arcadeAcross(w, h, colors, { seed = 1, step = 196, roof = 92, floors = [214, 372, 530, 690], from = 0, to = w } = {}) {
  const ink = new Ink(w, h);
  const tone = 0.2;
  const n = Math.ceil((to - from) / step);
  floors.forEach((floor, level) => {
    const above = level ? floors[level - 1] + 13 : roof;
    const tall = floor - above;
    for (let b = 0; b < n; b++) {
      const [xa, xb] = [from + b * step, from + (b + 1) * step];
      const cx = (xa + xb) / 2;
      const s = seed * 50 + level * 17 + b;
      if (!level) {
        // Armação do telhado
        for (let x = xa; x < xb; x += step / 7) ink.rect(x, 0, x + 1.3, roof, tone + 0.02);
        for (const k of [0.12, 0.34, 0.64]) ink.rect(xa, roof * k, xb, roof * k + 1.8, tone + 0.02);
        ink.rect(xa, roof - 11, xb, roof, (px, py) => tone + (py < roof - 9 ? 0.12 : 0.04));
        ink.rect(xa - 3, 0, xa + 3, roof, tone + 0.05);
      }
      if (level) {
        // Loja: parede, vitrine acesa ou apagada, tabuleta e toldo
        const shop = tall - 34;
        const lit = hash(s, 1) < 0.62;
        ink.rect(xa, above, xb, floor, (px, py) => tone - 0.075 + (fbm(px, py, 18, s) - 0.5) * 0.03);
        const [wa, wb, wt] = [xa + 20, xb - 20, floor - Math.min(74, shop)];
        ink.rect(wa - 6, wt - 14, wb + 6, floor, tone - 0.03).rect(wa - 9, wt - 17, wb + 9, wt - 13, tone + 0.04);
        ink.rect(
          wa,
          wt,
          wb,
          floor - 16,
          (px, py) =>
            ((px - wa) | 0) % 17 < 1.4 || py < wt + 2
              ? tone - 0.05
              : lit
                ? 0.62 - 0.26 * Math.hypot((px - cx) / (wb - wa), (py - wt - 30) / 60)
                : tone - 0.12,
          lit ? 1 : 0,
        );
        if (lit)
          for (let k = 0; k < 7; k++) {
            const gx = wa + 6 + k * ((wb - wa - 12) / 6);
            const gt = 9 + hash(s, k, 4) * 18;
            ink.rect(gx - 4, floor - 16 - gt, gx + 4, floor - 16, tone - 0.09).disc(gx, floor - 16 - gt, 3.4, tone - 0.09);
          }
        if (hash(s, 2) < 0.55)
          for (let k = 0; k < (wb - wa + 16) / 10; k++) {
            const ax = wa - 8 + k * 10;
            ink
              .poly(
                [
                  [ax + 2, wt - 6],
                  [ax + 11, wt - 6],
                  [ax + 10, wt + 10],
                  [ax, wt + 10],
                ],
                tone + (k % 2 ? 0.13 : 0.01),
                0.3,
              )
              .oval(ax + 5, wt + 10, 5, 4, tone + (k % 2 ? 0.1 : -0.01), 0.3);
          }
      }
      // Arco abatido com renda nos cantos
      const [half, drop] = [step / 2 - 5, Math.min(46, tall * 0.34)];
      for (let x = Math.floor(xa); x < xb; x++) {
        const u = (x + 0.5 - cx) / half;
        const y = above + 6 + drop * (1 - Math.sqrt(Math.max(0, 1 - u * u)));
        ink.rect(x, y, x + 1, y + 3 + Math.abs(u) ** 6 * 12, tone + 0.05);
        if (x % 6 < 1) ink.rect(x, above, x + 1, y, tone + 0.01);
      }
    }
    // Piso com viga e guarda-corpo
    ink.rect(
      from,
      floor,
      to,
      floor + 13,
      (px, py) => tone + (py < floor + 2 ? 0.13 : py > floor + 10 ? 0.07 : (px - from) % 22 < 3 && py > floor + 4 && py < floor + 8 ? 0.13 : 0.02),
    );
    if (level < floors.length - 1) {
      ink.rect(from, floor - 24, to, floor - 21, tone + 0.09);
      for (let x = from; x < to; x += 7) ink.rect(x, floor - 21, x + 1, floor, tone + 0.03);
    }
    for (let b = 0; b <= n; b++) post(ink, from + b * step, above, floor, 5, tone + 0.05);
  });
  // Fios de lanternas de uma coluna a outra, em alturas alternadas
  for (let b = 0; b < n; b++)
    for (const level of [1, 2]) {
      if (hash(b, level, seed + 9) < 0.3) continue;
      const [xa, xb] = [from + b * step + 5, from + (b + 1) * step - 5];
      const y = floors[level - 1] + 26 + hash(b, level, seed) * 14;
      ink.sag(xa, y, xb, y + 6, 20, tone - 0.04);
      for (let k = 0; k < 5; k++) {
        const t = (k + 0.5) / 5;
        lamp(ink, xa + (xb - xa) * t, y + 6 * t + Math.sin(t * Math.PI) * 20 + 6, 3.4);
      }
    }
  return paint(w, h, colors, 0.6, (x, y) => {
    if (x < from || x >= to) return null;
    const hit = ink.read(x, y);
    return hit && [clamp(hit[0], 0.02, 0.98), hit[1]];
  });
}

/** Galeria afogada: três planos de arcos de ferro e toldos que somem na água, cardumes e algas; a linha 0 é a superfície */
export function drownedArcade(w, h, colors, { seed = 1, bright = 0.36 } = {}) {
  const planes = [
    { step: 92, tone: 0.37, r: 2.4, tier: 118 },
    { step: 138, tone: 0.27, r: 3.6, tier: 172 },
    { step: 206, tone: 0.17, r: 5.4, tier: 250 },
  ].map(({ step, tone, r, tier }, i) => {
    const ink = new Ink(w, h);
    const off = hash(i, 1, seed) * step;
    for (let y0 = h - 20 + i * 12 - tier; y0 > -tier; y0 -= tier)
      for (let x = off - step, b = 0; x < w + step; x += step, b++) {
        const s = seed * 90 + i * 37 + b + Math.round(y0);
        const [cx, half] = [x + step / 2, step / 2 - r];
        const gap = ogive(cx, y0 + 14 + half * 0.7, half, half * 0.7);
        ink.rect(x, y0, x + step, y0 + 14 + half * 0.7, (px, py) =>
          gap(px + 0.5, py + 0.5) > 0
            ? null
            : py > y0 + 9 && gap(px + 0.5, py + 0.5) < -5 && (px + py) % 7 > 2 && (px - py + 700) % 7 > 2
              ? null
              : tone + 0.02,
        );
        ink.rect(x, y0, x + step, y0 + 8, tone + 0.03);
        post(ink, x, y0, y0 + tier, r, tone);
        if (hash(s, 1) < 0.5) {
          // Toldo rasgado com a armação
          const [aw, ay] = [step * 0.62, y0 + tier * (0.52 + hash(s, 2) * 0.12)];
          for (let k = 0; k < aw / 9; k++) {
            if (hash(s, k, 3) < 0.2) continue;
            const ax = cx - aw / 2 + k * 9;
            ink.poly(
              [
                [ax + 1, ay],
                [ax + 9, ay],
                [ax + 10, ay + 13 + hash(s, k, 4) * 6],
                [ax, ay + 13],
              ],
              tone + (k % 2 ? 0.06 : -0.02),
            );
          }
          for (const e of [-1, 1]) ink.line(cx + (e * aw) / 2, ay, cx + (e * aw) / 2, y0 + tier, 0.8, tone - 0.03);
          ink.rect(cx - aw / 2 - 3, y0 + tier - 22, cx + aw / 2 + 3, y0 + tier - 2, tone - 0.05);
        }
      }
    return ink;
  });
  const near = chainable(new Ink(w, h));
  for (let k = 0; k < w / 110; k++)
    shoal(near, hash(k, 1, seed + 50) * w, h * (0.12 + hash(k, 2, seed + 50) * 0.6), 12 + Math.floor(hash(k, 3, seed) * 22), k + seed, 0.42);
  for (let k = 0; k < w / 30; k++) {
    const clump = fbm(k * 30, 3, 170, seed + 9);
    if (clump > 0.5)
      strand(
        near,
        k * 30 + hash(k, 4, seed) * 22,
        h,
        h * (0.3 + 0.6 * hash(k, 5, seed)) * smooth(0.46, 0.64, clump),
        k + seed,
        0.1 + hash(k, 6, seed) * 0.05,
      );
  }
  return paint(w, h, colors, 0.8, (x, y) => {
    const v = y / h;
    const light = Math.exp(-v * 1.9);
    const slant = x + y * 0.42;
    const ray = smooth(0.5, 0.82, noise(slant, 1, 34, seed + 70) * 0.65 + noise(slant, 2, 11, seed + 71) * 0.35) * Math.exp(-v * 2.6);
    let out = 0.15 + bright * light + ray * 0.17 + (fbm(x, y * 1.6, 90, seed + 72) - 0.5) * 0.12;
    planes.forEach((ink, i) => {
      const hit = ink.read(x, y);
      if (!hit) return;
      const veil = [0.6, 0.36, 0.13][i];
      out = out * veil + (hit[0] + 0.16 * light * (1 - i * 0.2) + ray * 0.1) * (1 - veil);
    });
    const front = near.read(x, y);
    if (front) out = front[0] * (0.5 + 0.7 * light) + (front[0] > 0.3 ? 0.14 * light : 0);
    if (y < 3) out += 0.1;
    return [clamp(out, 0.02, 0.98), ray * 0.8];
  });
}
