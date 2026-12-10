// Monstros do Ato 2 (Cidade afogada), olhando para a direita, no mesmo estilo volumétrico (volume.mjs).
// Tamanho dos quadros e ordem das animações batem com src/art/sprites.ts e src/art/anims.ts.
import { canvas, ramp } from './volume.mjs';

const MATS = {
  bloat: ramp(0x8a9a84, { sat: 0.45 }),
  bloatDark: ramp(0x5a6a5a, { sat: 0.5 }),
  kelp: ramp(0x2e5a34, { sat: 0.7 }),
  rag: ramp(0x3e4a4a, { sat: 0.4 }),
  bronze: ramp(0x5e8070, { sat: 0.5 }),
  shell: ramp(0x9a4a3a, { sat: 0.8 }),
  shellDark: ramp(0x5a2a24, { sat: 0.7 }),
  jelly: ramp(0x7a6ab8, { sat: 0.6 }),
  eel: ramp(0x3a4a3e, { sat: 0.6 }),
  eelBelly: ramp(0x8a8a6a, { sat: 0.5 }),
  barnacle: ramp(0xa8a090, { sat: 0.35 }),
  barnDark: ramp(0x5a5448, { sat: 0.4 }),
  veil: ramp(0x9ab0b8, { sat: 0.35 }),
  hair: ramp(0x1e2a2a, { sat: 0.4 }),
  fish: ramp(0x2a3440, { sat: 0.5 }),
  fishBelly: ramp(0x5a5a50, { sat: 0.4 }),
  maw: ramp(0x2a0e14, { sat: 0.8 }),
  bone: ramp(0xc8bea0, { sat: 0.5 }),
  coral: ramp(0xc8604e, { sat: 0.9 }),
};
const GLOW = 0x7ff0e0;
const PALE = 0xe8fffa;
const TOOTH = 0xe8e0c8;

const frame = (w, h, paint) => {
  const c = canvas(w, h);
  paint(c);
  return c.finish(MATS);
};
const frames = (fn, n) => Array.from({ length: n }, (_, i) => fn(i));

// ---------- Afogado (48×48): 0-1 andando, 2 agarrando ----------
// Corpo inchado e curvado, algas penduradas, braços compridos que agarram
function drowned(i) {
  return frame(48, 48, (c) => {
    const grab = i === 2;
    const step = i === 1 ? 2 : 0;
    c.limb([22, 32], [19 - step, 46], 2.6, 'bloatDark');
    c.limb([19 - step, 46], [23 - step, 46], 1.4, 'bloatDark');
    c.tube([22, 33], [26, 16], [6, 7.5, 6.5], 'bloat');
    c.limb([24, 32], [27 + step, 46], 2.8, 'bloat');
    c.limb([27 + step, 46], [31 + step, 46], 1.5, 'bloat');
    for (const [x, y, l] of [[20, 18, 10], [23, 17, 14], [27, 20, 9]]) c.limb([x, y], [x - 2, y + l], 0.8, 'kelp');
    c.limb([19, 30], [29, 30], 1.6, 'rag');
    // cabeça pendendo para a frente
    c.blob(30, 13, 5.5, 5, 'bloat');
    c.dot(33, 12, PALE);
    c.dot(34, 14, 0x1a1414);
    c.line([31, 16], [35, 16], 0x2a1a1a);
    // braço: caído ou esticado para agarrar
    if (grab) {
      c.limb([27, 20], [38, 22], 2.2, 'bloat');
      c.limb([38, 22], [46, 21], 1.9, 'bloat');
      c.limb([46, 21], [47, 18], 0.8, 'bloatDark');
      c.limb([46, 21], [47, 24], 0.8, 'bloatDark');
    } else {
      c.limb([27, 20], [31, 30], 2.2, 'bloat');
      c.limb([31, 30], [33, 38 - step], 1.9, 'bloat');
    }
  });
}

// ---------- Caranguejo-sino (48×48): 0-1 andando fechado, 2 aberto (garras erguidas), 3 golpe ----------
// Um sino de bronze afundado serve de casca; fechado, o sino o protege
function crab(i) {
  return frame(48, 48, (c) => {
    const open = i >= 2;
    const snap = i === 3;
    const leg = i === 1 ? 1.5 : 0;
    for (let k = 0; k < 3; k++) {
      const x = 14 + k * 8;
      c.limb([x, 40], [x - 4 + leg * (k % 2 ? 1 : -1), 47], 1.1, 'shellDark');
    }
    c.blob(24, 39, 12, 5, 'shell');
    c.dot(30, 36, 0x101010);
    c.dot(33, 36, 0x101010);
    if (open) {
      const reach = snap ? 8 : 0;
      c.limb([30, 38], [36 + reach, 30], 1.6, 'shell');
      c.blob(39 + reach, 27, 4, 3, 'shell');
      c.limb([39 + reach, 25], [44 + reach, snap ? 26 : 22], 1, 'shellDark');
    }
    // o sino (sobe quando abre)
    const lift = open ? 6 : 0;
    c.tube([24, 38 - lift], [24, 20 - lift], [11, 9, 7, 6], 'bronze');
    c.blob(24, 19 - lift, 6, 3.5, 'bronze');
    c.limb([24, 15 - lift], [24, 13 - lift], 1.2, 'bronze');
    c.line([14, 33 - lift], [34, 33 - lift], 0x2a3a32);
    c.line([16, 27 - lift], [32, 27 - lift], 0x8ad8b8);
  });
}

// ---------- Água-viva (48×48): 0-1 flutuando, 2 carregando a descarga ----------
function jelly(i) {
  return frame(48, 48, (c) => {
    const charge = i === 2;
    const bob = i === 1 ? 1 : 0;
    for (let k = 0; k < 5; k++) {
      const x = 14 + k * 5;
      for (let s = 0; s < 4; s++) c.limb([x + Math.sin(s + k + i) * 1.5, 22 + s * 5 + bob], [x + Math.sin(s + 1 + k + i) * 1.5, 27 + s * 5 + bob], 0.6, 'jelly');
    }
    c.blob(24, 16 + bob, 13, 9, 'jelly');
    c.blob(24, 15 + bob, 7, 5, charge ? 'bone' : 'jelly');
    for (const [x, y] of [[18, 14], [24, 11], [30, 14], [21, 19], [27, 19]]) c.dot(x, y + bob, charge ? PALE : GLOW);
    if (charge) for (const [a, b] of [[[8, 10], [4, 6]], [[40, 10], [44, 6]], [[10, 26], [5, 30]], [[38, 26], [43, 30]]]) c.line(a, b, PALE);
  });
}

// ---------- Enguia (64×24): 0 escondida (só a cabeça), 1-2 bote ----------
function eel(i) {
  return frame(64, 24, (c) => {
    const out = i > 0;
    const len = out ? 52 : 12;
    const head = 8 + len;
    if (out)
      for (let k = 0; k < len; k += 3) c.blob(8 + k, 12 + Math.sin(k * 0.25 + i) * 2, 4, 4, k % 6 ? 'eel' : 'eelBelly');
    c.blob(head - 4, 12, 6, 4.5, 'eel');
    c.blob(head, 13, 4, 3, 'maw');
    for (let k = 0; k < 4; k++) c.dot(head - 2 + k, 11, TOOTH);
    c.dot(head - 5, 10, GLOW);
    c.limb([head - 9, 8], [head - 14, 5], 0.8, 'eelBelly');
  });
}

// ---------- Craca (48×48): 0 fechada, 1 aberta, 2 disparando ----------
function barnacle(i) {
  return frame(48, 48, (c) => {
    const open = i > 0;
    for (const [x, r, h] of [[12, 5, 8], [36, 5, 7], [20, 6, 10], [30, 6, 9]]) c.tube([x, 47], [x, 47 - h], [r, r * 0.6], 'barnDark');
    c.tube([24, 47], [24, 30], [10, 8, 5], 'barnacle');
    for (let k = 0; k < 5; k++) c.line([16 + k * 4, 46], [19 + k * 2, 32], 0x6a6458);
    if (open) {
      c.blob(24, 29, 4.5, 2.5, 'maw');
      for (let k = 0; k < 5; k++) c.limb([22 + k, 29], [18 + k * 3, i === 2 ? 16 : 21], 0.5, 'coral');
      if (i === 2) c.blob(24, 24, 2, 2, 'bone');
    } else c.limb([20, 30], [28, 30], 1.2, 'barnDark');
  });
}

// ---------- Carpideira afogada (48×48): 0-1 flutuando, 2 grito ----------
function banshee(i) {
  return frame(48, 48, (c) => {
    const scream = i === 2;
    const bob = i === 1 ? 1 : 0;
    for (let k = 0; k < 4; k++) c.limb([20 + k * 2, 26 + bob], [16 + k * 3 + Math.sin(k + i) * 2, 46], 1.4, 'veil');
    c.tube([24, 30 + bob], [24, 14 + bob], [6, 5, 4], 'veil');
    // cabelo comprido escorrendo
    for (let k = 0; k < 5; k++) c.limb([22 + k, 6 + bob], [16 + k * 2, 26 + bob], 1, 'hair');
    c.blob(25, 9 + bob, 4.5, 5, 'veil');
    c.dot(27, 8 + bob, GLOW);
    c.blob(28, 12 + bob, scream ? 2 : 1, scream ? 3 : 1, 'maw');
    if (scream) for (let r = 4; r < 14; r += 4) for (let a = -0.7; a <= 0.7; a += 0.2) c.dot(30 + Math.cos(a) * r, 12 + bob + Math.sin(a) * r, PALE);
    c.limb([24, 18 + bob], [scream ? 34 : 30, scream ? 14 : 26], 1, 'veil');
  });
}

// ---------- Pescador abissal (64×64): 0-1 andando, 2 boca aberta (preparo), 3 mordida ----------
function angler(i) {
  return frame(64, 64, (c) => {
    const open = i >= 2;
    const bite = i === 3;
    const step = i === 1 ? 2 : 0;
    // nadadeiras-pernas
    c.limb([22, 50], [18 - step, 63], 2.4, 'fish');
    c.limb([34, 50], [38 + step, 63], 2.4, 'fish');
    c.blob(28, 40, 18, 15, 'fish');
    c.blob(30, 46, 13, 7, 'fishBelly');
    // espinhos do dorso
    for (let k = 0; k < 4; k++) c.limb([16 + k * 5, 28], [13 + k * 5, 21], 0.8, 'bone');
    // boca e dentes
    const gape = bite ? 4 : open ? 9 : 3;
    c.blob(44, 42, 8, gape, 'maw');
    for (let k = 0; k < 6; k++) {
      c.limb([38 + k * 2.4, 42 - gape], [38 + k * 2.4, 42 - gape + 3], 0.5, 'bone');
      c.limb([38 + k * 2.4, 42 + gape], [38 + k * 2.4, 42 + gape - 3], 0.5, 'bone');
    }
    c.dot(38, 33, PALE);
    // isca acesa na ponta da haste
    c.limb([30, 26], [40, 12], 0.8, 'fish');
    c.limb([40, 12], [48, 14], 0.7, 'fish');
    c.blob(49, 15, 2.2, 2.2, 'bone');
    c.dot(49, 15, PALE);
    c.dot(48, 14, GLOW);
  });
}

/** Folhas: chave → { size: [w, h], frames } (somadas às do Ato 1 em scripts/gen-sprites.mjs) */
// ---------- Mãe das Marés (chefe do Ato 2, 128×112): 0-1 parada, 2 grito, 3 braços erguidos, 4 pancada ----------
// Afogada colossal que sobe de um monte de tentáculos e algas; coroa de coral com olhos turquesa acesos
function tidemother(i) {
  return frame(128, 112, (c) => {
    const sway = i === 1 ? 2 : 0;
    const scream = i === 2;
    const raise = i === 3;
    const slam = i === 4;
    // tentáculos da base (atrás e na frente)
    for (let k = 0; k < 7; k++) {
      const x = 24 + k * 13;
      const tip = x + (k % 2 ? 10 : -10) + (k % 3 === 0 ? sway : -sway);
      c.limb([x + 6, 84], [tip, 108], 4.2 - (k % 2) * 0.8, k % 2 ? 'eel' : 'bloatDark');
      c.limb([tip, 108], [tip + (k % 2 ? 6 : -6), 111], 1.6, 'eel');
    }
    c.blob(64, 90, 44, 16, 'eel');
    c.blob(64, 94, 34, 9, 'eelBelly');
    // corais e cracas grudados na base
    for (const [x, y, r] of [[34, 86, 4], [90, 84, 5], [56, 96, 3], [76, 92, 3.5]]) c.blob(x, y, r, r * 0.8, 'coral');
    for (const [x, y] of [[44, 92], [84, 96], [66, 86]]) c.blob(x, y, 3, 2.4, 'barnacle');
    // tronco inchado
    c.tube([64, 84], [62, 40], [24, 26, 20], 'bloat');
    c.blob(62, 56, 16, 12, 'bloatDark');
    // costelas aparecendo
    for (let k = 0; k < 4; k++) c.line([50, 52 + k * 6], [74, 50 + k * 6], 0x4a5a48);
    // braços
    const arm = (side) => {
      const sx = 62 + side * 20;
      if (raise) {
        c.limb([sx, 42], [sx + side * 14, 22], 6, 'bloat');
        c.limb([sx + side * 14, 22], [sx + side * 18, 4], 5, 'bloat');
        for (let f = -1; f <= 1; f++) c.limb([sx + side * 18, 4], [sx + side * (18 + f * 4), 0], 1.4, 'bloatDark');
      } else if (slam) {
        c.limb([sx, 42], [sx + side * 24, 62], 6, 'bloat');
        c.limb([sx + side * 24, 62], [sx + side * 30, 88], 5, 'bloat');
        for (let f = -1; f <= 1; f++) c.limb([sx + side * 30, 88], [sx + side * (30 + f * 4), 94], 1.4, 'bloatDark');
      } else if (scream) {
        c.limb([sx, 42], [sx + side * 26, 40], 6, 'bloat');
        c.limb([sx + side * 26, 40], [sx + side * 40, 30], 5, 'bloat');
        for (let f = -1; f <= 1; f++) c.limb([sx + side * 40, 30], [sx + side * 46, 28 + f * 4], 1.4, 'bloatDark');
      } else {
        c.limb([sx, 42], [sx + side * 16, 62 + sway], 6, 'bloat');
        c.limb([sx + side * 16, 62 + sway], [sx + side * 18, 80], 5, 'bloat');
      }
    };
    arm(-1);
    arm(1);
    // cabeça e cabelo de algas
    const hy = 26 + (slam ? 6 : 0);
    for (let k = 0; k < 9; k++) {
      const x = 46 + k * 4.5;
      c.limb([x, hy - 8], [x + (k < 4 ? -8 : 8) - sway, hy + 28 + (k % 3) * 6], 1.6, k % 2 ? 'kelp' : 'hair');
    }
    c.blob(62, hy, 13, 14, 'bloat');
    // coroa de coral
    for (let k = 0; k < 5; k++) {
      const x = 52 + k * 5;
      c.limb([x, hy - 10], [x + (k - 2) * 2, hy - 22 - (k % 2) * 5], 1.6, 'coral');
    }
    for (const [x, y] of [[54, hy - 18], [62, hy - 26], [70, hy - 18]]) {
      c.blob(x, y, 2, 2, 'bone');
      c.dot(x, y, GLOW);
    }
    // olhos acesos e boca
    c.blob(57, hy - 1, 2.6, 2, 'maw');
    c.blob(67, hy - 1, 2.6, 2, 'maw');
    c.dot(57, hy - 1, GLOW);
    c.dot(67, hy - 1, GLOW);
    c.dot(58, hy - 1, PALE);
    c.dot(68, hy - 1, PALE);
    const gape = scream ? 6 : slam ? 3 : 1.5;
    c.blob(62, hy + 7, 5, gape, 'maw');
    for (let k = 0; k < 4; k++) c.limb([59 + k * 2, hy + 7 - gape], [59 + k * 2, hy + 9 - gape], 0.5, 'bone');
  });
}

export const MONSTER_SHEETS_2 = {
  drowned: { size: [48, 48], frames: frames(drowned, 3) },
  crab: { size: [48, 48], frames: frames(crab, 4) },
  jelly: { size: [48, 48], frames: frames(jelly, 3) },
  eel: { size: [64, 24], frames: frames(eel, 3) },
  barnacle: { size: [48, 48], frames: frames(barnacle, 3) },
  banshee: { size: [48, 48], frames: frames(banshee, 3) },
  angler: { size: [64, 64], frames: frames(angler, 4) },
  tidemother: { size: [128, 112], frames: frames(tidemother, 5) },
};
