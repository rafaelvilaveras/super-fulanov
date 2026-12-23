// Kit do Palácio Inundado: colunas torsas com abóbadas de cabos, frisos de ondas, rodapé de lápis-lazúli e, entre as
// colunas, janelas para o mar, espelhos, tapeçarias, portas e nichos de concha. `S` = Stage; `H` = salão; `b` = tramo.
import {
  crownScene,
  doors,
  lobedRise,
  mirror,
  panels,
  portal,
  ribVault,
  rigging,
  shellNiche,
  surf,
  tapestry,
  twisted,
  whaleScene,
} from '../manueline.mjs';
import { stoneKit } from './stone.mjs';

const stone = stoneKit({ flutes: 0 });
const SCENES = { crown: crownScene, whale: whaleScene };
/** Altura do friso no alto dos salões */
const FRIEZE = 18;

export const PALACE_KIT = {
  ...stone,
  base(S, x0, x1, floor, height, seed) {
    S.paint([x0, floor - height, x1, floor], (R, where) => panels(R, x0, x1, floor - height, floor, { seed, step: 58, rows: [1], h0: 1.6, where }));
  },
  crown(S, { x0, x1, top, vault, seed }) {
    S.paint([x0, top, x1, top + FRIEZE], (R) => surf(R, x0, x1, top, { tall: FRIEZE, seed }));
    return vault ? vault + 22 : FRIEZE + 4;
  },
  span(S, xa, xb, { crown, vault, r }) {
    if (!vault) return;
    const [cx, half] = [Math.round((xa + xb) / 2), (xb - xa) / 2 - r * 0.3];
    S.paint([xa - 6, crown - vault - 12, xb + 6, crown + 40], (R) =>
      ribVault(R, cx, half, crown + 4, vault, { seed: xa, r: Math.min(5.4, 3 + r * 0.16), medal: Math.round(xa / 32) % 2 }),
    );
  },
  pier(S, x, y0, y1, r, { seed = x, gilt = true, belt = 0.52 } = {}) {
    S.paint([x - r - 14, y0, x + r + 15, y1], (R) => twisted(R, x, y0, y1, r, { seed, h0: 5, gilt, belt }));
  },
  bays: {
    ...stone.bays,
    /** Janela para o mar; `tall` = do peitoril até onde os lobos nascem */
    sea(
      S,
      b,
      {
        half = Math.min(56, b.w / 2 - 20),
        tall = 84,
        bottom = b.base,
        crest = true,
        posts = b.w > half * 2 + 46,
        grille = true,
        beam = 0.3,
        light = 0.7,
        sill = 0,
      } = {},
    ) {
      const spring = Math.round(bottom - tall);
      const top = spring - lobedRise(half);
      S.paint([b.cx - half - 40, top - 64, b.cx + half + 40, bottom], (R) => {
        portal(R, b.cx, half, spring, bottom, { seed: b.seed, sill, crest, posts });
        if (grille) rigging(R, b.cx, half, spring, bottom - sill, { globe: half > 34 });
      });
      if (light) S.light(b.cx, spring, half * 2.5, 'glass', light);
      if (beam) S.beam(b.cx, half, spring - half * 0.6, b.floor, beam);
    },
    mirror(S, b, { half = Math.min(36, b.w / 2 - 18), top = b.top + 22, bottom = b.base - 14 } = {}) {
      S.paint([b.cx - half - 14, top - 26, b.cx + half + 14, bottom + 14], (R) => mirror(R, b.cx, half, top, bottom, { seed: b.seed }));
    },
    tapestry(S, b, { w = Math.min(84, b.w - 26), long = 150, y = b.top + 14, scene = 'crown', field = 'pano', sweep = 0 } = {}) {
      const [reach, rod] = [w / 2 + Math.abs(sweep) + 12, Math.round(y)];
      S.paint([b.cx - reach, rod - 8, b.cx + reach, rod + long + 12], (R) =>
        tapestry(R, b.cx, rod, w, long, { seed: b.seed, picture: SCENES[scene], field, sweep }),
      );
    },
    /** Nicho de concha com uma estátua da corte (`kind` de props-palace.mjs; null = vazio) */
    shrine(S, b, { half = Math.min(46, b.w / 2 - 14), tall = 118, kind = b.i % 4, bottom = b.floor } = {}) {
      S.paint([b.cx - half - 24, bottom - tall - half - 24, b.cx + half + 24, bottom], (R) =>
        shellNiche(R, b.cx, half, bottom - tall, bottom, { seed: b.seed }),
      );
      if (kind !== null) S.back.push(['monarch', [kind, b.seed % 13], b.cx, bottom, b.i % 2 === 1]);
    },
    panels(S, b, { top = b.top + 12, bottom = b.base, rows, step } = {}) {
      const [x0, x1] = [b.x0 - 8, b.x1 + 8];
      S.paint([x0, top, x1, bottom], (R, where) => panels(R, x0, x1, top, bottom, { seed: b.seed, rows, step, where }));
    },
    door(S, b, { half = Math.min(44, b.w / 2 - 20), tall = 104, crest = false, posts = b.w > half * 2 + 46 } = {}) {
      const spring = b.floor - tall;
      S.paint([b.cx - half - 40, spring - lobedRise(half) - 64, b.cx + half + 40, b.floor], (R) => {
        portal(R, b.cx, half, spring, b.floor, { seed: b.seed, sill: 0, crest, posts });
        doors(R, b.cx, half, spring, b.floor, { seed: b.seed });
      });
    },
  },
};
