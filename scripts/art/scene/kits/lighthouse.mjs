// Kit do Farol: parede caiada com barra pintada, janelas fundas e vigias de latão. `S` = Stage; `b` = tramo.
import { dado, embrasure, limewash, porthole } from '../lightworks.mjs';
import { CANAL_KIT } from './canal.mjs';

export const LIGHT_KIT = {
  ...CANAL_KIT,
  base(S, x0, x1, floor, height, seed) {
    S.paint([x0, floor - height, x1, floor], (R, where) => dado(R, x0, x1, floor, height, { seed, where }));
  },
};

/** Cal na parede da torre (px); chamar antes das peças que vão por cima */
export const whitewash = (S, x0, y0, x1, y1, opts) =>
  S.paint([x0, y0, x1, y1], (R, where) => limewash(R, x0, y0, x1, y1, { seed: S.look.seed, where, ...opts }));

/** Vigia (px); `broken` = o mar entra por ela, com um jato que cai até a água */
export function port(S, cx, cy, r = 26, { broken = false, light = 'moon' } = {}) {
  S.paint([cx - r - 16, cy - r - 16, cx + r + 16, cy + r + 16], (R) => porthole(R, cx, cy, r, { seed: cx, broken }));
  S.light(cx, cy, r * 4.6, light, 0.8);
  if (broken) S.pour(cx + Math.round(r * 0.24), cy + 2, 'water', { front: true });
}

/** Janela funda (px): `half` = meia largura do vidro, `bottom` = peitoril */
export function casementAt(S, cx, half, spring, bottom, { beam = 0.24, floor = bottom + 90, ...opts } = {}) {
  S.paint([cx - half - 40, spring - half - 40, cx + half + 40, bottom + 14], (R) => embrasure(R, cx, half, spring, bottom, { seed: cx, ...opts }));
  S.light(cx, (spring + bottom) / 2, half * 5 + 40, 'moon', 0.8);
  if (beam) S.beam(cx, half, spring, floor, beam);
}
