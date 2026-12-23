// Kit da pedra lavrada (Claustro, Catedral, Covil e, no Ato 2, o Palácio): colunas com arcos entre elas, janelas com
// rendilhado, vitrais, nichos, jazigos, paredes de ossos e afrescos. `S` = Stage; `H` = salão; `b` = tramo entre colunas.
import { arch, column, cornice, crack, loculi, ogive, wall as stoneWall } from '../architecture.mjs';
import { fresco, rose, tracery } from '../gothic.mjs';
import { fbm, hash } from '../noise.mjs';
import { arcade, banner, chain, niche, opening, root, skullFrieze, stainedGlass, web } from '../ornaments.mjs';
import { boneRose, boneWall } from '../ossuary.mjs';

/** Folga de um arco em volta do vão */
const RIM = 26;
/** Caixa de um vão ogival, com a moldura */
const around = (cx, half, spring, rise, bottom) => [cx - half - RIM, spring - rise - RIM, cx + half + RIM, bottom];

/**
 * `flutes` = caneluras das colunas; `cluster` = pilar composto (coluna grossa com duas finas); `skulls` = friso de
 * crânios no barrado; `glass` = cores dos vitrais.
 */
export const stoneKit = ({ flutes = 5, cluster = false, skulls = false, glass } = {}) => ({
  chain,
  /** Barrado de pedras grandes com cornija */
  base(S, x0, x1, floor, height, seed) {
    S.paint([x0, floor - height - 12, x1, floor], (R, where) => {
      stoneWall(R, x0, floor - height, x1, floor, S.baseStones, { seed: S.look.seed + 18, h0: 1.4, moss: S.look.moss ?? 0, where });
      cornice(R, x0, x1, floor - height - 6, 8, { seed: seed + x0, h0: 2.4 });
      if (skulls && height > 34) skullFrieze(R, x0 + 6, x1 - 6, floor - height + 14, 5);
    });
  },
  /** Teto reto: cornija com friso de arquinhos (só cornija nos salões baixos). Com abóbada, as colunas param mais embaixo */
  crown(S, { x0, x1, top, tall, vault, seed }) {
    const drop = tall > 300 ? 40 : tall > 200 ? 16 : 6;
    if (vault) return Math.round(vault + 20);
    const frieze = tall > 230;
    S.paint([x0, top + drop, x1, top + drop + 44], (R) => {
      cornice(R, x0, x1, top + drop, 11, { seed });
      if (frieze) arcade(R, x0 + 8, x1 - 8, top + drop + 11);
    });
    return drop + (frieze ? 34 : 12);
  },
  /** Arco entre duas colunas, com o pano da abóbada mais fundo */
  span(S, xa, xb, { crown, vault, r }) {
    if (!vault) return;
    const [cx, half] = [Math.round((xa + xb) / 2), (xb - xa) / 2 - 4];
    const rise = Math.min(vault, half * 1.5);
    S.paint(around(cx, half, crown, rise, crown + 4), (R) => {
      const gap = ogive(cx, crown, half, rise);
      R.area(cx - half, crown - rise, cx + half, crown + 2, (x, y) => {
        const q = gap(x + 0.5, y + 0.5);
        if (q > 0) R.touch(x, y, { sink: 2.5, tone: q < 8 ? -0.12 : -0.05 });
      });
      arch(R, cx, crown, half, rise, crown + 2, { seed: S.look.seed + cx, band: Math.max(8, r * 0.8), h0: 1.5 });
    });
  },
  pier(S, x, y0, y1, r, { seed = x, flutes: cut = flutes, tone = 0 } = {}) {
    S.paint([x - r * 2.4 - 10, y0, x + r * 2.4 + 11, y1], (R) => {
      if (cluster)
        for (const s of [-1, 1])
          column(R, x + Math.round(s * r * 1.15), y0, y1, Math.round(r * 0.46), { h0: 2, drum: 60, seed: seed + s, tone: tone - 0.03 });
      column(R, x, y0, y1, cluster ? Math.round(r * 0.92) : r, {
        h0: cluster ? 5 : 3,
        flutes: r > 10 ? cut : 0,
        seed,
        tone,
        drum: cluster ? 48 : 27,
      });
    });
  },

  bays: {
    plain(S, b, { cracks = 2 } = {}) {
      S.paint([b.x0 - 20, b.top, b.x1 + 20, b.floor], (R) => {
        for (let i = 0; i < cracks; i++)
          crack(
            R,
            b.x0 + hash(i, 1, b.seed) * b.w,
            b.top + 20 + hash(i, 2, b.seed) * 80,
            40 + hash(i, 3, b.seed) * 70,
            b.seed + i,
            2.6,
            hash(i, 4, b.seed) < 0.5 ? 1 : -1,
          );
      });
    },
    /** Janela aberta para a paisagem; `up` = quanto a ponta passa da linha das colunas; `lights` = lancetas (0 = lisa) */
    window(
      S,
      b,
      {
        half = Math.min(66, b.w / 2 - 14),
        rise = half * 1.3,
        up = b.hall.vault * 0.45 - 16,
        sill = 26,
        lights = 0,
        beam = 0.3,
        gone,
        bar,
        bottom = b.floor,
      } = {},
    ) {
      const spring = Math.round(b.top - up + rise);
      S.paint(around(b.cx, half, spring, rise, bottom), (R) => {
        opening(R, b.cx, half, spring, rise, bottom, { seed: b.seed, sill });
        if (lights) tracery(R, b.cx, half, spring, rise, bottom - sill, { lights, seed: b.seed, gone, bar });
      });
      if (beam) S.beam(b.cx, half, spring - rise * 0.5, b.floor, beam);
    },
    /** Vitral aceso */
    glass(
      S,
      b,
      {
        half = Math.min(44, b.w / 2 - 14),
        rise = half * 1.45,
        up = b.hall.vault * 0.4 - 18,
        bottom = b.base - 12,
        colors = glass,
        beam = 0.3,
        force = 0.6,
      } = {},
    ) {
      const spring = Math.round(b.top - up + rise);
      S.paint(around(b.cx, half, spring, rise, bottom), (R) => stainedGlass(R, b.cx, half, spring, rise, bottom, { seed: b.seed, colors }));
      S.light(b.cx, spring, half * 2.6, 'glass', force);
      if (beam) S.beam(b.cx, half, spring, b.floor, beam);
    },
    /** Rosácea na parede: aberta, ou com vidros se houver `colors` */
    rose(S, b, { r = Math.min(70, b.w / 2 - 20), y = b.top + r + 24, petals = 12, colors, gone } = {}) {
      S.paint([b.cx - r - 16, y - r - 16, b.cx + r + 16, y + r + 16], (R) => rose(R, b.cx, y, r, { petals, seed: b.seed, colors, gone }));
      S.light(b.cx, y, r * 2.4, 'glass', colors ? 0.8 : 0.4);
    },
    /** Nicho no chão, com estátua ou outro objeto dentro (`prop` = null: vazio) */
    niche(
      S,
      b,
      {
        half = Math.min(46, b.w / 2 - 16),
        rise = half * 1.4,
        tall = 108,
        prop = 'statue',
        args = [b.seed % 9],
        flip = b.i % 2 === 1,
        candles = false,
        depth = 9,
        band = 13,
      } = {},
    ) {
      const spring = b.floor - tall;
      S.paint(around(b.cx, half, spring, rise, b.floor), (R) => niche(R, b.cx, half, spring, rise, b.floor - 2, { seed: b.seed, depth, band }));
      if (prop) S.back.push([prop, args, b.cx, b.floor, flip]);
      if (candles) for (const s of [-1, 1]) S.put('candles', [4, b.seed + s], (b.cx + s * (half + 8)) / 32, b.floor / 32 - 1);
    },
    /** Gavetas funerárias, tantas quantas couberem */
    loculi(S, b, { w = 56, h = 27, gap = 9, cols, rows, sealed, up = 14 } = {}) {
      const c = cols ?? Math.max(1, Math.floor((b.w - 4 + gap) / (w + gap)));
      const bottom = b.base - up;
      const n = rows ?? Math.max(1, Math.floor((bottom - b.top - 14 + gap) / (h + gap)));
      const [x0, y0] = [Math.round(b.cx - (c * (w + gap) - gap) / 2), Math.round(bottom - n * (h + gap) + gap)];
      S.paint([x0 - 4, y0 - 4, b.x1 + 20, bottom + 4], (R) => loculi(R, x0, y0, c, n, { w, h, gap, seed: b.seed, sealed }));
    },
    bones(S, b, { h = Math.min(130, b.base - b.top - 20), inset = 6, up = 8 } = {}) {
      S.paint([b.x0, b.base - h - up, b.x1, b.base], (R) => boneWall(R, b.x0 + inset, b.x1 - inset, b.base - h - up, b.base - up, b.seed));
    },
    boneRose(S, b, { r = 42, y = b.floor - 128 } = {}) {
      S.paint([b.cx - r - 10, y - r - 10, b.cx + r + 10, y + r + 10], (R) => boneRose(R, b.cx, y, r));
    },
    fresco(S, b, { h = 74, up = 14, inset = 3 } = {}) {
      S.paint([b.x0, b.base - h - up, b.x1, b.base], (R) => fresco(R, b.x0 + inset, b.base - h - up, b.x1 - inset, b.base - up, b.seed));
    },
    banner(S, b, { w = 36, length = Math.min(140, (b.floor - b.top) * 0.55), y = b.top + 24 } = {}) {
      S.paint([b.cx - w, y - 6, b.cx + w, y + length + 16], (R) => banner(R, b.cx, y, w, length, b.seed));
    },
    /** Arco cego: um vão murado, com a alvenaria mais fundo */
    blind(S, b, { half = Math.min(60, b.w / 2 - 14), rise = half * 1.2, tall = 96 } = {}) {
      const spring = b.floor - tall;
      S.paint(around(b.cx, half, spring, rise, b.floor), (R) => {
        const gap = ogive(b.cx, spring, half, rise);
        R.area(b.cx - half, spring - rise, b.cx + half + 1, b.floor, (x, y) => {
          if (gap(x + 0.5, y + 0.5) > 0) R.touch(x, y, { sink: 4, tone: -0.12 });
        });
        arch(R, b.cx, spring, half, rise, b.floor, { seed: b.seed, band: 12 });
      });
    },
  },
  /** Raízes que furam o teto entre as colunas x0 e x1 (tiles) */
  roots(S, x0, x1, row, { every = 110, long = 80, seed = x0 } = {}) {
    for (let x = x0 * 32 + 30, i = 0; x < x1 * 32 - 20; x += every * (0.5 + hash(i, 1, seed)), i++) {
      const y = S.plan.ceilingAbove(x, row * 32 + 8);
      const length = long * (0.35 + 0.8 * hash(i, 2, seed));
      const at = Math.round(x);
      S.hang([at - length * 0.6, y, at + length * 0.6, y + length * 1.2], (R) => root(R, at, y, length, 1.8 + hash(i, 3, seed) * 2.6, seed * 3 + i));
    }
  },
  /** Teias nos cantos do teto: [x, y, tamanho, para que lado abre] em tiles */
  webs(S, list) {
    for (const [tx, ty, r, side] of list) {
      const [x, y] = [Math.round(tx * 32) + side, ty * 32 + 1];
      S.hang([x - r * 1.3, y - 4, x + r * 1.3, y + r * 1.3], (R) => web(R, x, y, r, side, 1, x));
    }
  },
  /** Mancha escura que desce de um canto ou de uma goteira */
  stain(S, x, y, w, h) {
    S.paint([x - w, y, x + w, y + h], (R) =>
      R.area(x - w, y, x + w, y + h, (px, py) => {
        const u = Math.abs(px - x) / w;
        const v = (py - y) / h;
        if (u + v * 0.6 < fbm(px, py * 0.3, 18, x) + 0.35) R.touch(px, py, { tone: -0.1 * (1 - v) });
      }),
    );
  },
});
