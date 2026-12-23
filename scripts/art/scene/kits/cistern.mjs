// Kit das Cisternas: colunas de mármore com arcos de tijolo entre elas, quase sempre abertas para a floresta de colunas lá
// atrás. `S` = Stage; `H` = salão; `b` = tramo entre duas colunas.
import { column } from '../architecture.mjs';
import { culvert } from '../waterworks.mjs';
import { CANAL_KIT } from './canal.mjs';

/** Altura em que o plinto da cabeça de pedra recebe a coluna (px acima do piso; props-cistern.mjs) */
const HEAD = 121;

export const CISTERN_KIT = {
  ...CANAL_KIT,
  /** Coluna de mármore; `heads` = { índice pelo x: pose } das que se apoiam numa cabeça de colosso */
  pier(S, x, y0, y1, r, { seed = x, heads = {}, flutes = 0 } = {}) {
    const tile = Object.keys(heads).find((k) => Math.abs(k * 32 - x) < 17);
    const foot = tile ? y1 - HEAD : y1;
    S.paint([x - r - 12, y0, x + r + 13, foot], (R) => column(R, x, y0, foot, r, { seed, h0: 5, flutes, drum: 58 }));
    if (tile) S.back.push(['colossus', [heads[tile], seed % 11], x, y1, x % 2 === 1]);
  },
  bays: {
    ...CANAL_KIT.bays,
    /** Vão aberto do arco ao piso; `sill` = mureta embaixo, `barred` = grade */
    void(S, b, { bottom = b.floor, sill = 0, barred = false, broken = 0.6, light = 0.55, beam = 0 } = {}) {
      const { r, vault } = b.hall;
      const half = b.w / 2 + 7 + r * 0.3;
      const rise = Math.min(vault || half, half * 0.98);
      S.paint([b.cx - half - 40, b.top - rise - 40, b.cx + half + 40, bottom], (R) =>
        culvert(R, b.cx, half, b.top, rise, bottom, { seed: b.seed, rings: 2, depth: 9, sill, barred, broken, quoin: 6 }),
      );
      for (let y = b.top + 20; y < bottom - 40; y += 200) S.light(b.cx, y, half * 2, 'glass', light);
      if (beam) S.beam(b.cx, half * 0.7, b.top - rise * 0.6, bottom, beam);
    },
  },
};
