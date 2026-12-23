// Arena Masmorra Profunda: o cenário em cima da planta de scripts/maps/profunda.mjs (medidas em tiles). Um lugar em cada
// andar, para ninguém se perder: a prisão de ferro, com tochas; o ossário, à luz de velas; e a gruta, acesa por cogumelos.
import { charnel, strongbox } from '../bulwarks.mjs';
import { ironArcade, prisonWell, stacked } from '../distance.mjs';
import { gear, girder } from '../ironwork.mjs';
import { CAVERN_KIT } from '../kits/cavern.mjs';
import { IRON } from '../kits/iron.mjs';
import { stoneKit } from '../kits/stone.mjs';
import { DEPTHS } from '../looks-arena.mjs';
import { TILE as T } from '../plan.mjs';
import { ARENA_VIEW, Stage } from '../stage.mjs';
import { stoneForest } from '../vistas/cave.mjs';
import { rungs } from '../waterworks.mjs';

const look = DEPTHS;
const CRYPT = stoneKit({ flutes: 5, skulls: true });
/** Pilares de cobertura: [coluna, linha de cima] (3 de altura, 2 de largura); os da gruta são pedra bruta */
const COVER = [
  [20, 9, strongbox],
  [62, 9, strongbox],
  [20, 21, charnel],
  [62, 21, charnel],
];
/** Linha da paisagem do meio em que a prisão vira caverna */
const CAVE_LINE = 450;
const s = new Stage('profunda', look, IRON, {
  chunks: [4, 2],
  view: ARENA_VIEW,
  tombs: COVER.flatMap(([x, y]) => [0, 1, 2].map((i) => [x, y + i, 2])),
  far: (w, h) => prisonWell(w, h, look.far),
  mid: (w, h) => stacked(ironArcade(w, CAVE_LINE + 30, look.mid), stoneForest(w, h - CAVE_LINE, look.mid), CAVE_LINE),
});
const px = (tiles) => Math.round(tiles * T);
for (const [x, y, draw] of COVER) s.block([px(x), px(y), px(x + 2), px(y + 3)], (R) => draw(R, px(x), px(y), px(x + 2), px(y + 3), x + y));

/** Onde ficam as colunas dos dois andares de cima; entre elas, na ordem, os tramos (null = atrás de pilar ou grade) */
const PIERS = [1.4, 5.6, 10.4, 15.1, 19.6, 22.4, 29.5, 31.5, 39.5, 44.5, 52.5, 54.5, 61.6, 64.4, 69, 73.6, 78.4, 82.6];

// ---------- a prisão ----------
/** O guincho que move a corrente do poço central */
const winch = (S, b) => {
  const y = b.top + 62;
  S.paint([b.x0 - 6, b.top, b.x1 + 6, b.floor], (R) => {
    gear(R, b.cx - 14, y, 42, 16, { seed: 0.2 });
    gear(R, b.cx + 38, y + 32, 22, 9, { seed: 0.6, h0: 6, spokes: 4 });
    girder(R, b.x0, b.x1, y + 58, 12, { h0: 3, seed: 5 });
  });
};
s.hall(1, 83, 4, 12, {
  piers: PIERS,
  r: 12,
  base: 34,
  wells: false,
  bays: [['doors', { count: 1, ajar: 0 }], 'louver', 'window', 'cells', null, ['window', { half: 78 }], null, 'boiler', winch, ['window', { half: 78 }], null, ['rack', { rows: 1 }], null, 'cells', 'window', 'louver', ['doors', { count: 1 }]],
  torches: [1, 4, 6, 9, 12, 16],
});
s.dangle('cage', [], 25.6, 5.6)
  .dangle('cage', [], 57.4, 5.2, { flip: true })
  .dangle('cage', [], 71.2, 5.8)
  .chain(13, 6.4)
  .chain(34.4, 5.8)
  .chain(48.6, 6.2)
  .chain(66.4, 5.6);
s.put('maiden', [1], 17.6, 11, { front: false })
  .put('barrel', [2], 28.2, 11, { front: false })
  .put('crate', [12, 6], 27.2, 11, { front: false })
  .put('torment', [1], 56, 11, { front: false })
  .put('brazier', [], 60.2, 11, { front: false })
  .put('block', [1], 67.2, 11, { front: false })
  .put('stool', [2], 3.6, 11, { front: false });

// ---------- o ossário ----------
s.hall(1, 83, 16, 24, {
  piers: PIERS,
  r: 12,
  base: 40,
  wells: false,
  kit: CRYPT,
  bays: ['loculi', null, ['niche', { candles: true }], 'loculi', null, ['bones', { h: 118 }], null, ['fresco', { h: 96 }], ['boneRose', { r: 46, y: px(24) - 150 }], ['loculi', { cols: 3 }], null, ['bones', { h: 118 }], null, 'loculi', ['niche', { prop: 'monk', args: [2], candles: true }], null, ['niche', { prop: 'angel', args: [1], tall: 92 }]],
  torches: false,
});
s.dangle('chandelier', [], 25.9, 17.2)
  .dangle('chandelier', [], 58, 17.2)
  .put('candelabra', [5, 3], 33.2, 23, { front: false })
  .put('candelabra', [5, 8], 50.6, 23, { front: false })
  .put('candelabra', [5, 5], 18.9, 23, { front: false })
  .put('candelabra', [5, 6], 65.2, 23, { front: false })
  .put('candles', [6, 4], 38.4, 23, { front: false })
  .put('candles', [6, 9], 45.4, 23, { front: false })
  .put('candles', [5, 12], 4.4, 23, { front: false })
  .put('candles', [5, 14], 79.6, 23, { front: false })
  .put('urn', [3], 11, 23, { front: false })
  .put('urn', [5], 73, 23, { front: false });

// ---------- a gruta ----------
s.hall(1, 83, 28, 36, {
  piers: [10.6, 22.8, 32.2, 39.2, 45, 60.8, 73.4],
  r: 15,
  kit: CAVERN_KIT,
  bays: [
    ['grotto', { rx: 132, ry: 78, y: 126 }],
    ['roots', { long: 66 }],
    ['ruin', { h: 134, half: 30 }],
    ['roots', { long: 60 }],
    [
      ['grotto', { rx: 190, ry: 92, y: 134 }],
      ['roots', { long: 70, n: 3 }],
    ],
    ['grotto', { rx: 140, ry: 80, y: 128 }],
  ],
  torches: false,
});
s.put('titanSkull', [1, 1.5], 50.4, 35, { front: false, flip: true });
/** Moitas de cogumelos: [coluna, quantos, variação, tamanho, na frente?] */
for (const [tx, n, seed, size, front = false] of [
  [4.4, 5, 2, 1.5],
  [12.4, 4, 5, 1.1],
  [18.6, 5, 7, 2],
  [27.4, 4, 9, 1.2],
  [36.4, 5, 11, 1.8],
  [46.4, 5, 13, 1.3],
  [56.4, 4, 17, 1.2],
  [65.6, 5, 19, 2],
  [71.8, 4, 21, 1.1],
  [79.4, 5, 23, 1.6],
])
  CAVERN_KIT.glow(s, tx, 35, n, seed, size, { front });
s.pour(px(26.4), px(28), 'water', { front: true }).pour(px(59.4), px(28), 'water', { front: true });

// ---------- os poços: por onde se passa de um andar para o outro ----------
for (const x of [8, 42, 76]) {
  s.paint([px(x) - 14, px(12), px(x) + 14, px(16)], (R) => rungs(R, px(x), px(12), px(16) + 20, { seed: x }));
  s.paint([px(x) - 14, px(24), px(x) + 14, px(28)], (R) => rungs(R, px(x), px(24), px(28) + 8, { seed: x + 1 }));
}

// ---------- tralha pelo chão ----------
for (const [row, list] of [
  [11, [['rubble', [6, 34, 3], 26], ['barrel', [1], 15], ['bucket', [1], 11], ['bones', [5, 4], 26], ['crate', [9, 5], 14]]],
  [23, [['bones', [6, 5], 26], ['rubble', [5, 26, 8], 22], ['bones', [5, 15], 26], ['urn', [2], 14]]],
  [35, [['stalagmite', [3, 2, 16], 20], ['bones', [5, 4], 26], ['stalagmite', [2, 9, 20], 16], ['rubble', [6, 34, 3], 26]]],
])
  s.scatter(1, 83, row, list, { every: 210, seed: row, front: false });

// No cartão-postal, a caveira de titã diante da cidade afundada
s.postcard(36, 25.5, 5);

export default s;
