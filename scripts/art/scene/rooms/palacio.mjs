// Fase 13, Palácio Inundado: o cenário em cima da planta de scripts/maps/palacio.mjs (medidas em tiles). Em cima, os salões
// secos: vestíbulo, escadaria, baile e trono, com o mar do lado de fora das janelas; embaixo, por onde o lustre caiu, a
// galeria das estátuas, o jardim de inverno e o cofre real.
import { caveWall, grotto } from '../cavern.mjs';
import { drape, organ } from '../gothic.mjs';
import { PALACE_KIT } from '../kits/palace.mjs';
import { PALACE } from '../looks-sea.mjs';
import { balusters, crownScene, glasshouse, lobedRise, panels, portal, rigging, shellNiche, surf, tapestry, whaleScene } from '../manueline.mjs';
import { anemone, antler, brainCoral, kelp, reef, ribbons, seaFan, shelfCoral, tubeCoral } from '../marine.mjs';
import { hash } from '../noise.mjs';
import { TILE as T } from '../plan.mjs';
import { Stage } from '../stage.mjs';
import { sunkenCity } from '../vistas/deep.mjs';
import { palaceTowers } from '../vistas/palace.mjs';

const look = {
  ...PALACE,
  regions: [
    { skin: 'marble', x0: 0, y0: 0, x1: 128, y1: 46 },
    { skin: 'dais', x0: 104, y0: 12, x1: 125, y1: 16 },
    // O buraco do lustre, com a borda quebrada, e o entulho que caiu junto
    { skin: 'breach', x0: 41, y0: 14, x1: 51, y1: 21 },
    { skin: 'cave', x0: 43, y0: 34, x1: 49, y1: 35 },
    // O jardim já é do mar
    { skin: 'cave', x0: 0, y0: 34, x1: 36, y1: 46 },
    { skin: 'hoard', x0: 90, y0: 28, x1: 99, y1: 35 },
  ],
  // Os três lustres (o que caiu inclusive) e, no buraco, o que sobrou do piso
  deck: (tx, ty) => ([40, 47, 76, 44].includes(tx) && ty !== 17 ? 'luster' : 'balcony'),
};
const s = new Stage('palacio', look, PALACE_KIT, {
  chunks: [4, 2],
  far: (w, h) =>
    sunkenCity(w, h, look.far, {
      seed: 11,
      floor: 0.93,
      spires: 0.6,
      kelps: false,
      bright: 0.56,
      whales: [
        [0.24, 0.3, 170, 1],
        [0.72, 0.42, 120, -1],
      ],
    }),
  mid: (w, h) => palaceTowers(w, h, look.mid, { seed: 3 }),
  deep: (w, h) => sunkenCity(w, h, look.deep, { seed: 5, floor: 0.95, spires: 0.6, bright: 0.52, whales: [[0.5, 0.34, 150, 1]] }),
});
const px = (tiles) => Math.round(tiles * T);
/** Canteiro de algas e corais no fundo entre as colunas a e b, no piso `row` */
const garden = (a, b, row, seed, { size = 18, every = 70, weeds = 90, tall = 100 } = {}) => {
  const bed = (x) => s.ground(x / T, row - 0.5);
  s.hang([a * T, (row - 7) * T, b * T, row * T + 8], (R) => {
    ribbons(R, a * T, b * T, row * T, 16, seed, { every: 8 });
    reef(R, a * T + 10, b * T - 10, (x) => bed(x) + 4, seed, { every, size });
    if (weeds)
      for (let x = a * T + 26, i = 0; x < b * T - 18; x += weeds * (0.6 + hash(i, 3, seed)), i++)
        kelp(R, Math.round(x), bed(x) + 6, tall * (0.6 + hash(i, 4, seed) * 0.8), seed * 7 + i);
  });
};
/** Luz fria perdida na água: [x, y, raio] */
const spores = (...list) => {
  for (const [x, y, r = 130] of list) s.light(x * T, y * T, r * 1.3, 'spore', 0.26);
};
const anemones = (...list) => {
  for (const [x, y, r = 8] of list) {
    s.hang([x * T - 30, y * T - 34, x * T + 30, y * T + 10], (R) => anemone(R, x * T, y * T, r, Math.round(x * 3), { h0: 6, lit: 'polipo' }));
    s.light(x * T, y * T - 10, 110, 'spore', 0.8);
  }
};
/** Balaustrada atrás de quem passa, da coluna a até b, no piso `row` */
const rail = (a, b, row, seed = a) => s.hang([a * T - 4, row * T - 34, b * T + 4, row * T], (R) => balusters(R, a * T, b * T, row * T, { seed }));
/** Coral que já entrou pela parede: [função, x, y, ...resto] em tiles, na frente dela */
const invade = (x, y, reach, draw) => s.hang([(x - reach) * T, (y - reach) * T, (x + reach) * T, (y + reach) * T], (R) => draw(R, px(x), px(y)));

// ---------- vestíbulo ----------
s.hall(1, 19, 9, 18, {
  piers: [1.4, 5, 10.3, 14.5, 18.6],
  r: 12,
  vault: 62,
  base: 40,
  torches: [1, 3],
  bays: [
    ['door', { half: 30, tall: 92, posts: false }],
    ['sea', { half: 44, tall: 62, posts: false }],
    ['shrine', { half: 38, kind: 1 }],
    ['sea', { half: 38, tall: 62, posts: false }],
  ],
});
s.put('vase', [0, 1], 10.9, 17, { front: false }).put('vase', [1, 2], 16.2, 17).put('candles', [5, 3], 13.6, 17);
s.put('candelabra', [5, 2], 4.6, 17, { front: false });

// ---------- escadaria nobre ----------
s.hall(19, 32, 4, 18, { piers: [19.3, 31.7], r: 15, vault: 104, base: 0, torches: false, bays: [null] });
s.paint([19 * T, 13.4 * T, 32 * T, 18 * T], (R, where) =>
  panels(R, 19 * T, 32 * T, 13.4 * T, 18 * T, { seed: 5, step: 64, rows: [1], h0: 1.6, where }),
);
s.paint([22 * T, 4 * T, 29 * T, 13.4 * T], (R) => {
  portal(R, px(25.5), 82, 9.6 * T, 13.4 * T, { sill: 0, seed: 7 });
  rigging(R, px(25.5), 82, 9.6 * T, 13.4 * T);
});
s.light(25.5 * T, 9 * T, 230, 'glass', 0.9).beam(25.5 * T, 82, 7 * T, 16 * T, 0.42);
for (const [cx, picture, field] of [
  [21.2, crownScene, 'pano'],
  [29.8, whaleScene, 'lapis'],
])
  s.paint([(cx - 2) * T, 7.4 * T, (cx + 2) * T, 13 * T], (R) => tapestry(R, px(cx), px(7.8), 62, 150, { picture, field, seed: px(cx) }));
for (const [a, b, row] of [
  [19, 21, 18],
  [21, 24, 17],
  [24, 27, 16],
  [27, 30, 15],
  [30, 33, 14],
])
  rail(a, b, row);
s.put('candelabra', [5, 7], 22.4, 16, { front: false }).put('candelabra', [5, 9], 28.6, 14, { front: false });

// ---------- salão de baile ----------
s.hall(32, 89, 4, 14, {
  piers: [32.7, 38.7, 43.3, 48.8, 54.7, 60.6, 71.4, 77.3, 82.9, 88.5],
  r: 13,
  vault: 80,
  base: 42,
  torches: [1, 3, 5, 6, 8],
  bays: ['sea', ['mirror', { half: 34 }], ['sea', { half: 54 }], 'mirror', 'sea', null, 'sea', 'mirror', 'sea'],
});
// O órgão dos músicos, atrás do estrado
s.paint([61 * T, 4 * T, 71 * T, 12 * T], (R) => organ(R, px(66), 12 * T, 116, px(6.4), 9));
s.chime('organ', [px(66) - 116, px(6.8), px(66) + 116, px(12)]);
s.put('harp', [2], 63.9, 11, { front: false })
  .put('candelabra', [5, 11], 61.7, 12, { front: false })
  .put('candelabra', [5, 12], 70.4, 12, { front: false });
s.put('harpsichord', [1], 57.4, 13, { front: false }).put('stool', [2], 55.2, 13, { front: false });
s.put('vase', [2, 5], 51.4, 13, { front: false }).put('vase', [0, 8], 72.8, 13, { front: false }).put('vase', [1, 4], 79.8, 13, { front: false });
s.put('candles', [6, 3], 40.2, 13).put('candles', [4, 7], 74, 13).put('stool', [4], 59.9, 13);
// Lustres acesos, com o que caiu preso no buraco
for (const [tx, row] of [
  [40, 7],
  [47, 5],
  [76, 7],
]) {
  const n = tx === 47 ? 4 : 5;
  const lit = Array.from({ length: n }, (_, i) => ['candles', [1, i + tx], px(tx + i + 0.5), px(row + 1)]);
  s.back.push(...lit);
  s.light((tx + n / 2) * T, (row + 1) * T, 240, 'candle', 1.1).fedBy(...lit);
}
rail(38.6, 43.4, 14);
// O coral entrou por onde o vidro cedeu
invade(43.7, 14, 3, (R, x, y) => {
  antler(R, x - 22, y + 2, 44, 5, { mat: 'coral' });
  antler(R, x + 2, y + 2, 26, 9, { mat: 'coralRosa' });
});
invade(48.6, 14, 3, (R, x, y) => {
  seaFan(R, x + 26, y + 2, 34, 4, { mat: 'coralRoxo' });
  brainCoral(R, x + 6, y, 15, 7, {});
});
invade(88, 14, 3, (R, x, y) => tubeCoral(R, x - 14, y, 30, 5, 6, { mat: 'coralRosa' }));

// ---------- câmara da patente, em cima do salão ----------
s.paint([49 * T, 1 * T, 56 * T, 3 * T], (R, where) => panels(R, 49 * T, 56 * T, T, 3 * T, { seed: 9, step: 56, rows: [1], where }));
s.put('treasure', [3, 20], 49.9, 2, { front: false }).put('candles', [4, 5], 53, 2).put('candles', [3, 8], 55.4, 2);

// ---------- galeria das estátuas ----------
s.hall(36, 64, 20, 35, {
  piers: [36.6, 42.2, 48.4, 54.6, 60.4, 63.6],
  r: 15,
  vault: 104,
  base: 44,
  torches: false,
  bays: [
    ['shrine', { half: 50, tall: 124, kind: 0 }],
    ['sea', { half: 62, tall: 150, crest: true, beam: 0.34 }],
    ['shrine', { half: 50, tall: 124, kind: 2 }],
    ['sea', { half: 58, tall: 150, beam: 0.34 }],
    ['panels', { rows: [0.24, 0.52, 0.24] }],
  ],
});
s.put('fallenLuster', [3], 46.4, 33, { front: false })
  .put('rubble', [7, 44, 4, 18], 43.9, 33, { front: false })
  .put('rubble', [5, 30, 8, 12], 48.2, 34);
s.put('monarch', [3, 5], 58.8, 31, { front: false }).put('vase', [1, 7], 61.6, 34, { front: false }).put('oldDiver', [2], 37.7, 34, { front: false });
garden(36, 43, 35, 3, { every: 60, tall: 90 });
garden(49, 56, 35, 7, { every: 60, tall: 110 });
garden(60, 64, 35, 12, { every: 52, weeds: 0 });
anemones([42.4, 35, 9], [55.6, 35], [48.9, 35], [63.2, 35]);
spores([38, 30, 160], [58, 28, 160], [45.6, 31, 170]);
s.light(46 * T, 21 * T, 260, 'candle', 0.8); // a luz do baile que desce pelo buraco
s.beam(46 * T, 46, 19 * T, 34 * T, 0.34);

// ---------- jardim de inverno ----------
s.paint([9 * T, 23 * T, 32 * T, 42 * T], (R, where) => glasshouse(R, 9 * T, 32 * T, 23 * T, 42 * T, { bay: 147, arch: 78, row: 66, seed: 4, where }));
s.paint([32 * T, 30 * T, 36 * T, 35 * T], (R, where) => panels(R, 32 * T, 36 * T, 30 * T, 35 * T, { seed: 21, step: 64, rows: [0.7, 0.3], where }));
for (const [x, y, half] of [
  [12.5, 27, 80],
  [20.5, 27, 90],
  [28, 27, 80],
])
  s.beam(x * T, half, y * T, 40 * T, 0.3).light(x * T, (y + 2) * T, 230, 'glass', 0.8);
s.put('planter', [0, 3], 29.6, 34, { front: false })
  .put('planter', [1, 5], 23.2, 37, { front: false })
  .put('planter', [2, 7], 27.2, 37, { front: false });
s.put('planter', [0, 9], 15.2, 41, { front: false })
  .put('planter', [1, 2], 21, 41, { front: false })
  .put('planter', [3, 4], 13.2, 38, { front: false });
s.put('fountain', [], 18.1, 41, { front: false });
garden(9, 14, 39, 21, { every: 40, tall: 70, size: 20 });
garden(14, 22, 42, 25, { every: 48, tall: 150, size: 22 });
garden(22, 28, 38, 31, { every: 46, tall: 130, size: 20 });
garden(28, 36, 35, 37, { every: 56, tall: 110 });
for (const [x, y, seed] of [
  [9.2, 28, 3],
  [31.8, 27, 8],
])
  invade(x, y, 3, (R, cx, cy) => shelfCoral(R, cx, cy, 4, seed, { mat: seed > 5 ? 'coralAmarelo' : 'coralRoxo' }));
anemones([10.4, 39], [19.6, 42, 10], [24.6, 38], [31, 35], [16.4, 42]);
spores([12, 33, 170], [18, 37, 170], [25, 33, 160], [30, 30, 150], [33.6, 33]);
// Atrás da parede falsa
s.paint([4 * T, 37 * T, 9 * T, 39 * T], (R, where) => {
  caveWall(R, 4 * T, 37 * T, 9 * T, 39 * T, { seed: 12, relief: 0.8, moss: 0.2, where });
  grotto(R, 6 * T, 38.2 * T, 54, 26, { seed: 4 });
});
s.put('clam', [5, true, 0.7], 7, 38, { front: false });
s.light(7 * T, 38 * T, 130, 'spore', 1, '128,1184');

// ---------- corredor do sorvedouro ----------
s.hall(64, 83, 30, 35, {
  piers: [64.6, 69.3, 74, 78.7, 82.7],
  r: 9,
  vault: 0,
  base: 30,
  torches: false,
  bays: [
    ['tapestry', { long: 92, y: 31 * T, sweep: -56, w: 58 }],
    ['sea', { half: 40, tall: 40, crest: false, posts: false, beam: 0 }],
    ['tapestry', { long: 92, y: 31 * T, sweep: -62, w: 58, scene: 'whale', field: 'lapis' }],
    ['shrine', { half: 34, tall: 86, kind: null }],
  ],
});
s.put('oldDiver', [4], 80.9, 34, { front: false, flip: true }).put('vase', [1, 9], 66.6, 34, { front: false });
spores([66, 33], [71.4, 32, 150], [76.6, 33], [81, 33]);
anemones([68.4, 35], [79.9, 35]);

// ---------- cofre real ----------
s.hall(85, 99, 24, 35, {
  piers: [85.5, 89.9, 98.6],
  r: 12,
  vault: 84,
  base: 0,
  torches: [0, 1, 2],
  bays: [['shrine', { half: 42, tall: 190, kind: 1 }], null],
});
s.paint([90 * T, 26 * T, 98.4 * T, 30 * T], (R) => shellNiche(R, px(94.3), 92, 28.6 * T, 30 * T, { seed: 3, band: 13 }));
s.put('chest', [true, 3], 86.4, 34).put('chest', [true, 6], 96.2, 28, { front: false });
s.put('treasure', [2, 26], 91.4, 28, { front: false }).put('treasure', [5, 18], 98.2, 28, { front: false });
s.put('candles', [6, 3], 90.6, 28).put('candles', [5, 9], 96.4, 27).put('candles', [4, 1], 92.4, 27);
s.light(94.4 * T, 26 * T, 220, 'candle', 1);
garden(85, 90, 35, 51, { every: 50, weeds: 0 });
anemones([89.6, 35]);

// ---------- antecâmara ----------
s.hall(89, 99, 7, 14, {
  piers: [89.4, 93.8, 98.3],
  r: 12,
  vault: 52,
  base: 40,
  torches: [1],
  bays: [
    ['tapestry', { long: 116, y: 8.7 * T, w: 78, scene: 'whale', field: 'lapis' }],
    ['tapestry', { long: 116, y: 8.7 * T, w: 78 }],
  ],
});
s.put('sentry', [2], 95.2, 13, { front: false, flip: true }).put('sentry', [5], 97.4, 13, { front: false });
s.put('candelabra', [5, 21], 91.6, 13, { front: false });

// ---------- sala do trono ----------
s.hall(100, 127, 3, 14, {
  piers: [100.7, 106.9, 113.2, 125.2],
  r: 15,
  vault: 96,
  base: 46,
  torches: [0, 1],
  bays: [['sea', { half: 58, tall: 96 }], ['shrine', { half: 50, tall: 122, kind: 0 }], null],
});
const THRONE = 119.5;
s.paint([113 * T, 3 * T, 126 * T, 12 * T], (R) => {
  portal(R, px(THRONE), 104, 8.6 * T, 12 * T, { sill: 0, crest: false, posts: false, band: 18 });
  rigging(R, px(THRONE), 104, 8.6 * T, 12 * T, { globe: true });
});
s.light(THRONE * T, 7.4 * T, 280, 'glass', 1).beam(THRONE * T, 100, 5 * T, 13 * T, 0.46);
for (const [a, b] of [
  [113.9, 116.4],
  [122.6, 124.8],
])
  s.paint([a * T - 10, 5.6 * T, b * T + 10, 13 * T], (R) => drape(R, px(a), px(b), px(5.8), px(12.4), px(a)));
s.put('throne', [1], THRONE, 11, { front: false });
s.put('candelabra', [5, 31], 115.2, 12, { front: false }).put('candelabra', [5, 33], 123.8, 12, { front: false });
s.put('sentry', [7], 112.6, 13, { front: false, flip: true }).put('candles', [6, 13], 117.2, 11).put('candles', [5, 17], 121.8, 11);
s.put('treasure', [8, 22], 107.4, 13, { front: false }).put('vase', [2, 9], 105.6, 13, { front: false });
invade(126.6, 14, 3, (R, x, y) => {
  antler(R, x - 26, y + 2, 40, 15, { mat: 'coral' });
  tubeCoral(R, x - 6, y + 1, 26, 4, 8, { mat: 'coralRosa' });
});
// A porta por onde se desce à Fenda
s.paint([124.6 * T, 9 * T, 127 * T, 14 * T], (R) => portal(R, px(126.4), 30, 11.6 * T, 14 * T, { sill: 0, crest: false, posts: false }));
s.light(126.3 * T, 12.6 * T, 150, 'spore', 1.1);

// ---------- câmara sob o estrado ----------
s.paint([106 * T, 16 * T, 115 * T, 18 * T], (R, where) => panels(R, 106 * T, 115 * T, 16 * T, 18 * T, { seed: 31, step: 58, rows: [1], where }));
s.put('treasure', [4, 28], 107.4, 17, { front: false })
  .put('chest', [true, 9], 109.4, 17)
  .put('candles', [5, 23], 111.8, 17)
  .put('candles', [4, 27], 114.5, 17);

// ---------- silhuetas ----------
s.foreground(['swags', 'chains'], ['corals', 'rubble'], { every: 620, seed: 4 });

export default s;
