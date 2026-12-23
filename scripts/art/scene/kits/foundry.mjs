// Kit da Fundição: o da Fortaleza enferrujada com a maquinaria pesada (altos-fornos, panelas em trilhos).
import { blastFurnace, ladle, rail } from '../ironwork.mjs';
import { IRON } from './iron.mjs';

export const FOUNDRY_KIT = {
  ...IRON,
  bays: {
    ...IRON.bays,
    /** Alto-forno do piso ao teto do tramo */
    blast(S, b, { r = Math.min(74, b.w / 2 - 6), top = b.top - 20 } = {}) {
      S.paint([b.cx - r - 24, top, b.cx + r + 24, b.floor], (R) => blastFurnace(R, b.cx, top, b.floor, r, { seed: b.seed }));
      S.light(b.cx, b.floor - r * 0.52, r * 2.9, 'ember', 1.2);
    },
    /** Panela cheia, pendurada do teto no meio do tramo */
    ladle(S, b, { r = 30, y = b.top + 90, dx = 0 } = {}) {
      const cx = b.cx + dx;
      S.hang([cx - r - 14, b.hall.top, cx + r + 14, y + r * 2], (R) => ladle(R, cx, y, r, { hook: b.hall.top, seed: b.seed }));
      S.light(cx, y - 6, r * 4.4, 'ember', 0.85);
    },
  },
  /** Trilho com carrinhos ao longo de um salão */
  rail: (S, x0, x1, y, top, trolleys, seed) => S.hang([x0, top, x1, y + 28], (R) => rail(R, x0, x1, y, top, { trolleys, seed })),
};
