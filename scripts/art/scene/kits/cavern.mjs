// Kit das cavernas (Fosso e, no Ato 2, a Fenda): pedra bruta, colunas de calcário, bocas de gruta para o abismo, raízes,
// ruínas da cripta de cima e ossos de gigante. `S` = Stage; `H` = salão; `b` = tramo entre duas colunas.
import { arch, column, crack, wall as stoneWall } from '../architecture.mjs';
import { grotto, stalagnate } from '../cavern.mjs';
import { fbm, hash } from '../noise.mjs';
import { giantRibs } from '../organic.mjs';
import { root } from '../ornaments.mjs';
import { TILE as T } from '../plan.mjs';

/** Corda torcida, no lugar das correntes */
function cord(R, cx, y0, y1) {
  R.area(cx - 2, y0, cx + 3, y1, (x, y) => {
    const u = Math.abs(x - cx);
    if (u < 2) R.max(x, y, 5 - u * 0.8 - ((x - cx + y * 0.7 + 900) % 4 < 1 ? 0.9 : 0), 'corda');
  });
}

export const CAVERN_KIT = {
  chain: cord,
  base() {},
  crown: () => 0,
  /** Coluna natural, do teto de verdade (que é torto) até o piso */
  pier(S, x, y0, y1, r, { seed = x } = {}) {
    const top = S.plan.ceilingAbove(x, y1 - 40) - 10;
    S.paint([x - r * 2.5, top, x + r * 2.5, y1], (R) => stalagnate(R, x, top, y1 + 2, r, { seed }));
  },

  bays: {
    plain(S, b, { cracks = 2 } = {}) {
      S.paint([b.x0 - 20, b.top, b.x1 + 20, b.floor], (R) => {
        for (let i = 0; i < cracks; i++)
          crack(
            R,
            b.x0 + hash(i, 1, b.seed) * b.w,
            b.top + 30 + hash(i, 2, b.seed) * 90,
            50 + hash(i, 3, b.seed) * 80,
            b.seed + i,
            3,
            hash(i, 4, b.seed) < 0.5 ? 1 : -1,
          );
      });
    },
    /** Boca de gruta; `y` = centro (px acima do piso); `open` = desce até o piso */
    grotto(S, b, { rx = b.w / 2 - 6, ry = 96, y = ry + 34, dx = 0, open = false } = {}) {
      const [cx, cy] = [b.cx + dx, b.floor - y];
      S.paint([cx - rx - 26, cy - ry - 26, cx + rx + 26, open ? b.floor : cy + ry + 26], (R) =>
        grotto(R, cx, cy, rx, ry, { seed: b.seed, bottom: open ? b.floor : undefined }),
      );
      S.light(cx, cy, Math.min(rx, ry) * 1.7, 'glass', 0.55);
    },
    roots(S, b, { n = Math.ceil(b.w / 46), long = 90 } = {}) {
      for (let i = 0; i < n; i++) {
        const x = Math.round(b.x0 + ((i + 0.3 + 0.4 * hash(i, 1, b.seed)) / n) * b.w);
        const y = S.plan.ceilingAbove(x, b.floor - 40) - 4;
        const length = long * (0.4 + 0.8 * hash(i, 2, b.seed));
        S.hang([x - length * 0.6, y, x + length * 0.6, y + length * 1.2], (R) => root(R, x, y, length, 2.4 + hash(i, 3, b.seed) * 2.4, b.seed + i));
      }
    },
    /** Pedaço da cripta engolido pela rocha: parede de alvenaria com um arco cego e meia coluna */
    ruin(S, b, { h = 150, half = 34 } = {}) {
      const [x0, x1, y0] = [b.x0 + 4, b.x1 - 4, b.floor - h];
      S.paint([x0, y0 - 10, x1, b.floor], (R, where) => {
        const left = (x, y) =>
          y > y0 + (fbm(x, 3, 34, b.seed) - 0.3) * h * 0.7 && x > x0 + fbm(y, 5, 26, b.seed) * 26 && x < x1 - fbm(y, 9, 26, b.seed) * 26;
        stoneWall(R, x0, y0 - 10, x1, b.floor, S.baseStones, { seed: S.look.seed, h0: 3.5, moss: 0.12, where: (x, y) => left(x, y) && where(x, y) });
        if (b.w < half * 2 + 60) return;
        const spring = b.floor - 58;
        arch(R, b.cx, spring, half, half * 1.2, b.floor, { seed: b.seed, h0: 4 });
        R.area(b.cx - half, spring - half * 1.3, b.cx + half, b.floor, (x, y) => {
          const v = (spring - y) / (half * 1.2);
          if (v < 1 && Math.abs(x + 0.5 - b.cx) < half * Math.sqrt(1 - Math.max(0, v) ** 1.7))
            R.set(x, y, -4 + fbm(x, y, 9, 4) * 2, 'pedraUmida', -0.24);
        });
        column(R, x1 - 34, b.floor - h * 0.62, b.floor, 9, { h0: 5 });
      });
    },
    /** Caixa torácica do gigante, encostada na parede */
    ribs(S, b, { x0 = b.x0, x1 = b.x1, y = 150, slope = 20, n = 8, r = 6.4, neck } = {}) {
      const shape = { x0, y0: b.floor - y, x1, y1: b.floor - y + slope, floor: b.floor, n, r, neck, seed: b.seed };
      S.paint([x0 - 90, b.floor - y - 60, x1 + 260, b.floor], (R) => giantRibs(R, shape));
    },
  },
  /** Moita de cogumelos na coluna `tx`: objeto e luz; `size` de 1 a 3 */
  glow(S, tx, row, n, seed, size = 1, opts = {}) {
    S.put('mushrooms', [n, seed, size], tx, row, opts);
    S.light(tx * T, S.ground(tx, row) - 20 * size, 74 + 44 * size, 'spore', 0.75 + size * 0.1).fedBy(S.last);
  },
};
