// Kit da Fortaleza enferrujada (Masmorras e Fundição): tijolo miúdo, vigas rebitadas, colunas com colares de ferro,
// celas, canos e fornalhas. O que cada função recebe: `S` = Stage; `H` = salão; `b` = tramo entre duas colunas.
import { column, crack, wall as stoneWall } from '../architecture.mjs';
import {
  barArch,
  boiler,
  cellDoor,
  cells,
  collar,
  furnace,
  gauge,
  gear,
  girder,
  louver,
  pipe,
  plates,
  rack,
  shackles,
  stanchion,
  valve,
} from '../ironwork.mjs';
import { hash } from '../noise.mjs';
import { arcade, banner, chain, niche, opening } from '../ornaments.mjs';
import { TILE as T } from '../plan.mjs';

const ROUND = 0.98; // arco redondo: a altura é quase a meia largura

export const IRON = {
  chain,
  base(S, x0, x1, floor, height, seed) {
    S.paint([x0, floor - height - 60, x1, floor], (R, where) => {
      stoneWall(R, x0, floor - height, x1, floor, S.baseStones, { seed: S.look.seed + 18, h0: 1.4, where });
      girder(R, x0, x1, floor - height - 10, 12, { h0: 3, seed });
    });
  },
  /** Viga perto do teto, com friso de arquinhos e cano nos salões altos; devolve quanto ela desce do teto */
  crown(S, { x0, x1, top, tall, seed }) {
    const drop = tall > 290 ? 42 : tall > 200 ? 26 : 8;
    S.paint([x0, top, x1, top + drop + 110], (R) => {
      girder(R, x0, x1, top + drop, 16, { seed });
      if (tall > 290) arcade(R, x0 + 8, x1 - 8, top + drop + 16, 26, 10);
      if (tall > 200)
        pipe(
          R,
          [
            [x0 - 20, top + drop - 12],
            [x1 + 20, top + drop - 12],
          ],
          tall > 290 ? 7 : 5,
          { seed },
        );
    });
    return drop + (tall > 290 ? 32 : 18);
  },
  pier(S, x, y0, y1, r, { iron = false, seed = x } = {}) {
    S.paint([x - r - 10, y0, x + r + 10, y1], (R) => {
      if (iron) return stanchion(R, x, y0, y1, Math.round(r * 0.7), { seed });
      column(R, x, y0, y1, r, { seed });
      const step = Math.max(64, Math.round((y1 - y0) / 4));
      for (let y = y0 + 40; y < y1 - 34; y += step) collar(R, x, y, r);
    });
  },

  bays: {
    /** Parede lisa com rachaduras */
    plain(S, b, { cracks = 2 } = {}) {
      S.paint([b.x0 - 20, b.top, b.x1 + 20, b.floor], (R) => {
        for (let i = 0; i < cracks; i++)
          crack(
            R,
            b.x0 + hash(i, 1, b.seed) * b.w,
            b.top + 10 + hash(i, 2, b.seed) * 60,
            40 + hash(i, 3, b.seed) * 60,
            b.seed + i,
            2,
            hash(i, 4, b.seed) < 0.5 ? 1 : -1,
          );
      });
    },
    cells(S, b, { cols, rows, w = 54, h = 32, gap = 16 } = {}) {
      const n = cols ?? Math.max(1, Math.floor((b.w + gap - 10) / (w + gap)));
      const m = rows ?? Math.max(1, Math.floor((b.base - b.top - 12) / (h + gap + 2)));
      const [x0, y0] = [Math.round(b.cx - (n * (w + gap) - gap) / 2), b.base - 14 - m * (h + gap + 2) + gap + 2];
      S.paint([x0 - 6, y0 - 6, x0 + n * (w + gap), b.base], (R) => cells(R, x0, y0, n, m, { w, h, gap, seed: b.seed }));
    },
    /** Vão alto gradeado, aberto para a fornalha ao longe */
    window(S, b, { half = Math.min(76, b.w / 2 - 15), broken = 0.35, bottom = b.floor, drop = 24, sill = 24, shaft = 0.26 } = {}) {
      const rise = half * ROUND;
      const spring = b.top + drop + rise;
      S.paint([b.cx - half - 20, b.top, b.cx + half + 20, bottom], (R) => {
        opening(R, b.cx, half, spring, rise, bottom, { seed: b.seed, sill });
        barArch(R, b.cx, half, spring, rise, bottom, { broken, seed: b.seed, sill });
      });
      S.light(b.cx, spring + 30, half * 1.7, 'glass', 0.7);
      if (shaft) S.beam(b.cx, half, spring - rise * 0.6, b.floor, shaft);
    },
    /** Arco sem grade, aberto até o pé do tramo; `pour` = líquido que cai lá atrás ('metal'...) */
    arch(S, b, { half = Math.min(84, b.w / 2 - 12), drop = 20, bottom = b.floor, pour, shift = 0 } = {}) {
      const rise = half * ROUND;
      const spring = b.top + drop + rise;
      S.paint([b.cx - half - 20, b.top, b.cx + half + 20, bottom], (R) => opening(R, b.cx, half, spring, rise, bottom, { seed: b.seed, sill: 0 }));
      S.light(b.cx, spring + 30, half * 1.7, 'glass', 0.7);
      if (pour) S.pour(b.cx + shift, spring - rise - 8, pour);
    },
    /** Portas de cela; `ajar` = qual está entreaberta */
    doors(S, b, { count = Math.max(1, Math.floor(b.w / 74)), ajar = -1 } = {}) {
      for (let i = 0; i < count; i++) {
        const cx = Math.round(b.x0 + (b.w * (i + 0.5)) / count);
        S.paint([cx - 30, b.floor - 90, cx + 30, b.floor], (R) => cellDoor(R, cx, b.floor, { seed: b.seed + i, ajar: ajar === i }));
      }
    },
    shackles(S, b, { count = Math.max(1, Math.floor(b.w / 80)), y = b.base - 86 } = {}) {
      for (let i = 0; i < count; i++) {
        const cx = Math.round(b.x0 + (b.w * (i + 0.5)) / count);
        S.paint([cx - 24, y - 8, cx + 24, y + 70], (R) => shackles(R, cx, y, { seed: b.seed + i }));
      }
    },
    /** Armas penduradas em `rows` fileiras */
    rack(S, b, { rows = 1 } = {}) {
      for (let i = 0; i < rows; i++) {
        const y = b.base - 92 - i * 92;
        S.paint([b.x0, y - 8, b.x1, y + 90], (R) => rack(R, b.x0 + 4, b.x1 - 4, y, { seed: b.seed + i }));
      }
    },
    /** Feixe de canos com registro e manômetro */
    pipes(S, b) {
      const [l, r, y] = [b.x0 + 14, b.x1 - 14, b.base - 34 - (b.seed % 3) * 14];
      const mid = Math.round(b.cx + ((b.seed % 5) - 2) * 6);
      S.paint([b.x0 - 4, b.top - 30, b.x1 + 4, b.floor], (R) => {
        pipe(
          R,
          [
            [l, b.top - 30],
            [l, y],
            [r, y],
            [r, b.floor],
          ],
          6,
          { seed: b.seed },
        );
        pipe(
          R,
          [
            [mid, b.top - 30],
            [mid, y - 34],
            [l + 26, y - 34],
            [l + 26, b.floor],
          ],
          4,
          { seed: b.seed + 1, h0: 7 },
        );
        valve(R, r, y - 1, 9, { seed: b.seed % 7, h0: 15 });
        gauge(R, mid + 16, y - 58, 8, { seed: b.seed });
      });
    },
    plates(S, b, { rows = 3 } = {}) {
      const y0 = b.base - 8 - rows * 46;
      S.paint([b.x0, y0, b.x1, b.base], (R) => plates(R, b.x0 + 2, y0, b.x1 - 2, b.base - 8, { seed: b.seed }));
    },
    louver(S, b, { w = 56, h = 40, y = b.base - 100 } = {}) {
      S.paint([b.cx - w, y - 6, b.cx + w, y + h + 6], (R) => louver(R, Math.round(b.cx - w / 2), y, w, h, { seed: b.seed }));
    },
    /** Caldeira acesa, com a chaminé até o teto */
    boiler(S, b, { h = 96 } = {}) {
      const [x0, x1] = [b.x0 + 2, b.x1 - 2];
      S.paint([x0 - 10, b.hall.top, x1 + 10, b.floor], (R) => boiler(R, x0, x1, b.floor, { h, top: b.hall.top, seed: b.seed }));
      S.light(x0 + (x1 - x0) * 0.34, b.floor - h / 2 - 10, 150, 'ember', 1);
    },
    /** Boca de fornalha com fogo */
    furnace(S, b, { half = Math.min(46, b.w / 2 - 24), grate = true, height = half * 0.9 } = {}) {
      const spring = b.floor - 6 - height;
      S.paint([b.cx - half - 20, spring - half - 20, b.cx + half + 20, b.floor], (R) =>
        furnace(R, b.cx, half, spring, b.floor - 6, { seed: b.seed, grate }),
      );
      S.light(b.cx, b.floor - height * 0.8, half * 4.4, 'ember', 1.15);
    },
    /** Engrenagens encaixadas umas nas outras */
    gears(S, b, { r = Math.min(58, b.w * 0.3), y = b.base - r - 24 } = {}) {
      const [r2, r3] = [r * 0.62, r * 0.4];
      S.paint([b.x0 - 10, y - r - 60, b.x1 + 10, b.floor], (R) => {
        gear(R, b.x0 + r + 6, y, r, 18, { seed: 0.1 });
        gear(R, b.x0 + r + 6 + (r + r2) * 0.92, y - (r + r2) * 0.36, r2, 12, { seed: 0.4, h0: 5, spokes: 4 });
        gear(R, b.x0 + r + 6 + (r + r2) * 0.92 + (r2 + r3) * 0.3, y - (r + r2) * 0.36 + (r2 + r3) * 0.94, r3, 9, { seed: 0.2, h0: 2, spokes: 0 });
      });
    },
    /** Nicho redondo; `prop` = [nome, argumentos] do que fica nele */
    niche(S, b, { half = Math.min(52, b.w / 2 - 14), height = 74, bottom = b.floor, prop, depth = 9 } = {}) {
      const spring = bottom - height;
      S.paint([b.cx - half - 20, spring - half - 20, b.cx + half + 20, bottom], (R) =>
        niche(R, b.cx, half, spring, half * ROUND, bottom, { seed: b.seed, depth }),
      );
      if (prop) S.put(prop[0], prop[1] ?? [], b.cx / T, b.floor / T - 0.5, { front: false, lift: b.floor - bottom });
    },
    banner(S, b, { w = 38, length = Math.min(170, b.base - b.top - 40), y = b.top + 22 } = {}) {
      S.paint([b.cx - w, y - 6, b.cx + w, y + length + 16], (R) => banner(R, b.cx, y, w, length, b.seed));
    },
  },
};
