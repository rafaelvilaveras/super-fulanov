// Kit da carne viva (Covil e, no Ato 2, a Fenda): costelas em arco no lugar de colunas e abóbadas, e a parede com bolsas,
// tripas e olhos. `S` = Stage; `H` = salão; `b` = tramo entre duas costelas.
import { backbone, gut, jaw, pod, ribArch, sinews } from '../flesh.mjs';
import { hash } from '../noise.mjs';
import { bezier, taper } from '../organic.mjs';
import { TILE as T } from '../plan.mjs';

export const FLESH_KIT = {
  /** Silhuetas do primeiro plano */
  front: [['tendons'], ['tusks']],
  /** Cordão de tendão, grosso nas pontas */
  chain(R, cx, y0, y1) {
    const bow = (hash(cx, 1) - 0.5) * 10;
    taper(R, bezier([cx, y0 - 4], [cx + bow, y0 + (y1 - y0) * 0.4], [cx + bow, y0 + (y1 - y0) * 0.7], [cx, y1]), 0, 0, {
      h0: 7,
      seed: cx,
      mat: (t, u) => (Math.abs(u) > 0.5 ? 'gengiva' : 'tendao'),
      radius: (t) => 1.8 + 4 * Math.exp(-t * 16) + 2 * Math.exp(-(1 - t) * 16),
    });
  },
  /** Espinha ao longo do teto */
  crown(S, H) {
    S.paint([H.x0, H.top - 40, H.x1, H.top + 50], (R) => backbone(R, H.x0 - 20, H.x1 + 20, H.top + 15, 24, H.seed));
    return 0;
  },
  /** Arco de costelas, dos pés até a espinha */
  span(S, xa, xb, H, foot) {
    S.paint([xa - 50, H.top - 10, xb + 50, Math.max(...foot) + 6], (R) => ribArch(R, xa + 5, xb - 5, H.top + 16, H.floor, H.r, { seed: xa, foot }));
  },

  bays: {
    /** Vítimas em bolsas acesas: `list` = [distância do meio (px), altura acima do piso, meia largura, tipo] */
    pods(S, b, { list = [[0, 110, 30]] } = {}) {
      list.forEach(([dx, up, r, kind = 'knight'], i) => {
        const [x, y] = [b.cx + dx, b.floor - up];
        S.paint([x - r - 16, y - r * 1.5 - 16, x + r + 16, y + r * 1.5 + 16], (R) => pod(R, x, y, r, { kind, seed: b.seed + i * 5 }));
        S.light(x, y, r * 3.4, 'spore', 0.6);
      });
    },
    gut(S, b, { w = b.w * 0.6, h = 90, up = 70, r = 10, dx = 0 } = {}) {
      const [x, y] = [b.cx + dx, b.floor - up];
      S.paint([x - w / 2 - r * 2, y - h - r * 2, x + w / 2 + r * 2, y + r * 2], (R) => gut(R, x - w / 2, y - h, x + w / 2, y, r, b.seed));
    },
    /** Olhos na parede: `list` = [distância do meio (px), altura acima do piso, raio] */
    eyes(S, b, { list = [[0, 130, 20]] } = {}) {
      for (const [dx, up, r] of list) S.eye((b.cx + dx) / T, (b.floor - up) / T, r);
    },
    /** Tendões esticados do teto ao chão */
    sinews(S, b, { n = 3 } = {}) {
      const lines = Array.from({ length: n }, (_, i) => {
        const x = b.x0 + ((i + 0.2 + 0.6 * hash(i, 1, b.seed)) / n) * b.w;
        const slant = (hash(i, 2, b.seed) - 0.5) * 90;
        return [x, S.plan.ceilingAbove(x, b.floor - 40) - 4, x + slant, S.ground((x + slant) / T, b.floor / T) + 3, 4 + hash(i, 3, b.seed) * 3];
      });
      S.hang([b.x0 - 60, b.hall.top - 10, b.x1 + 60, b.floor + 6], (R) => sinews(R, lines, b.seed));
    },
  },
};

/** Dentes nas duas beiradas de um poço, das linhas `from` a `to` (tiles), entre as colunas x0 e x1 */
export function fangs(S, x0, x1, from, to, { n = 5, size = [30, 7], seed = x0 } = {}) {
  const [xa, xb, ya, yb] = [x0 * T - 4, x1 * T + 4, from * T, to * T];
  S.hang([xa - 20, ya - 30, xa + 60, yb + 40], (R) => jaw(R, [xa, ya], [xa, yb], 0.34, { n, size, seed }));
  S.hang([xb - 60, ya - 30, xb + 20, yb + 40], (R) => jaw(R, [xb, ya], [xb, yb], Math.PI - 0.34, { n, size, seed: seed + 9 }));
}
