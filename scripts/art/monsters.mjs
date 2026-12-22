// A Abominação, forma 1 (olhando para a direita), no pincel volumétrico "realista sujo" (volume.mjs). As formas 2 e 3
// ficam em bosses.mjs; os outros monstros do Ato 1 são esculturas (beasts.mjs e undead.mjs). Tamanho do quadro e ordem
// das animações batem com src/art/sprites.ts e anims.ts.
import { canvas, ramp } from './volume.mjs';

const MATS = {
  flesh: ramp(0x8a5a52, { sat: 0.7 }),
  bone: ramp(0xc8bea0, { sat: 0.5 }),
  maw: ramp(0x3a1014, { sat: 0.8 }),
  eye: ramp(0xd8cfb4, { sat: 0.4 }),
  acid: ramp(0x7ab83a, { sat: 0.9 }),
};
const DARK = 0x150c0e;
const VEIN = 0x4a2440;

const frame = (w, h, paint) => {
  const c = canvas(w, h);
  paint(c);
  return c.finish(MATS);
};

// ---------- A Abominação (128×112): 0-1 parada, 2 vômito, 3 erguendo o tentáculo, 4 pancada ----------
function abomination(i) {
  return frame(128, 112, (c) => {
    const breathe = i === 1 ? 2 : 0;
    c.blob(44, 104, 12, 7, 'flesh');
    c.blob(84, 104, 12, 7, 'flesh');
    c.limb([24, 70], [8, 92], 4.6, 'flesh');
    c.limb([8, 92], [12, 106], 4, 'flesh');
    c.blob(64, 72 + breathe / 2, 45, 35 + breathe / 2, 'flesh');
    c.blob(36, 52, 17, 15, 'flesh');
    c.blob(92, 52, 19, 17, 'flesh');
    c.blob(64, 40 - breathe, 21, 17, 'flesh');
    for (const pts of [[[30, 60], [40, 74], [34, 90]], [[96, 64], [88, 78], [98, 92]], [[60, 28], [66, 40], [58, 52]]])
      for (let k = 1; k < pts.length; k++) c.line(pts[k - 1], pts[k], VEIN);
    for (const [x, y, r] of [[22, 66, 2.6], [104, 74, 3], [48, 92, 2.2], [86, 90, 2.2], [74, 30, 1.8]]) c.blob(x, y, r, r, 'acid');
    for (const [x, y, r] of [[50, 44, 5], [78, 42, 6], [64, 58, 4], [98, 56, 4], [32, 60, 4], [86, 26, 3]]) {
      c.blob(x, y, r, r, 'eye');
      c.blob(x + (i === 1 ? 1 : 0), y, r * 0.55, r * 0.55, 'acid');
      c.dot(x + (i === 1 ? 1 : 0), y, DARK);
    }
    const open = i === 2 ? 16 : i === 4 ? 12 : 9;
    c.blob(64, 82, 24, open, 'maw');
    for (let t = 0; t < 8; t++) {
      const x = 45 + t * 6;
      c.limb([x, 82 - open + 1.5], [x + 1, 82 - open + 5], 1, 'bone');
      c.limb([x + 3, 82 + open - 1.5], [x + 2, 82 + open - 5], 1, 'bone');
    }
    if (i === 2) c.blob(64, 86, 12, 6, 'acid');
    const right = i === 3 ? [[104, 66], [120, 40], [112, 14]] : i === 4 ? [[104, 70], [122, 96], [126, 108]] : [[104, 70], [120, 94], [116, 106]];
    c.limb(right[0], right[1], 5, 'flesh');
    c.limb(right[1], right[2], 4.4, 'flesh');
    const [tx, ty] = right[2];
    for (const o of [-4, 0, 4]) c.limb([tx, ty], [tx + o, ty + (i === 3 ? -6 : 5)], 1, 'bone');
  });
}

/** Folhas: chave → { size: [w, h], frames (grades de cores) } */
export const MONSTER_SHEETS = {
  abomination: { size: [128, 112], frames: [0, 1, 2, 3, 4].map(abomination) },
};
