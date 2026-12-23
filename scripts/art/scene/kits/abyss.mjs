// Kit da Fenda: feixes de basalto que seguram o teto, bocas de gruta que seguem as colunas da parede e tocos em degraus.
// `S` = Stage; `b` = tramo entre dois feixes. A parede é erguida pela fase (basaltWall, com a semente do look).
import { bundle, mouth, stumps } from '../basalt.mjs';
import { chain } from '../ornaments.mjs';

export const ABYSS_KIT = {
  chain,
  base() {},
  crown: () => 0,
  /** Feixe do teto de verdade até o piso */
  pier(S, x, y0, y1, r, opts) {
    const top = S.plan.ceilingAbove(x, y1 - 40) - 14;
    S.paint([x - r * 2, top, x + r * 2, y1], (R) => bundle(R, x, top, y1 + 3, r, { flare: 0.7, ...opts }));
  },
  bays: {
    /** Boca aberta para a paisagem; `top` = px acima do piso em que o arco nasce */
    mouth(S, b, { half = b.w / 2 - 6, top = 150, rise = half * 0.7, sill = 24, light = 0.6, dx = 0 } = {}) {
      const [cx, y] = [b.cx + dx, b.floor - top];
      S.paint([cx - half - 30, y - rise - 40, cx + half + 30, b.floor], (R) => mouth(R, cx, half, y, b.floor, { seed: S.look.seed, rise, sill }));
      S.light(cx, b.floor - top * 0.6, Math.max(half, top) * 1.7, 'glass', light);
    },
    stumps(S, b, { tall = 52, rows = 3 } = {}) {
      S.paint([b.x0 - 20, b.floor - tall * 1.4, b.x1 + 20, b.floor + 4], (R) =>
        stumps(R, b.x0 - 14, b.x1 + 14, () => b.floor, b.seed, { tall, rows }),
      );
    },
  },
};
