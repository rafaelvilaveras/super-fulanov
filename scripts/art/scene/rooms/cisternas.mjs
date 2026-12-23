// Fase 12, Cisternas Profundas: o cenário em cima da planta de scripts/maps/cisternas.mjs (medidas em tiles). A sala das
// colunas, com a água parada e as lamparinas de barro boiando; embaixo, três andares afogados, cada um mais velho e mais
// fundo que o outro, até a nave cujas colunas se apoiam em cabeças de pedra.
import { cornice, wall as stoneWall } from '../architecture.mjs';
import { caveWall, grotto } from '../cavern.mjs';
import { pipe, valve } from '../ironwork.mjs';
import { CISTERN_KIT } from '../kits/cistern.mjs';
import { CISTERN } from '../looks-sea.mjs';
import { anemone, kelp, reef, ribbons } from '../marine.mjs';
import { hash } from '../noise.mjs';
import { TILE as T } from '../plan.mjs';
import { Stage } from '../stage.mjs';
import { columnForest, drownedColumns, nearColumns } from '../vistas/cistern.mjs';
import { brickArch, culvert, lunette, outfall, pilaster, rungs, tideGauge } from '../waterworks.mjs';

const look = {
  ...CISTERN,
  deck: 'iron',
  regions: [
    { skin: 'cave', x0: 79, y0: 28, x1: 104, y1: 60 },
    { skin: 'cave', x0: 5, y0: 43, x1: 79, y1: 60 },
  ],
};
const s = new Stage('cisternas', look, CISTERN_KIT, {
  chunks: [4, 3],
  far: (w, h) => columnForest(w, h, look.far, { seed: 3 }),
  mid: (w, h) => nearColumns(w, h, look.mid, { seed: 2 }),
  deep: (w, h) => drownedColumns(w, h, look.deep, { seed: 5 }),
});
const px = (tiles) => Math.round(tiles * T);
/** Boca de esgoto que despeja na água */
const spill = (tx, ty, r) => {
  const [cx, cy] = [px(tx), px(ty)];
  s.paint([cx - r * 2.4, cy - r * 2, cx + r * 2.4, cy + r * 2 + 50], (R) => outfall(R, cx, cy, r, { seed: cx, h0: 5, grate: r > 15 }));
  s.pour(cx, cy + r + 1, 'water', { front: true });
};
/** Canteiro de algas, corais e anêmonas acesas no fundo entre as colunas a e b, no piso `row` */
const garden = (a, b, row, seed, { size = 18, every = 70, weeds = 90, tall = 100 } = {}) => {
  const bed = (x) => s.ground(x / T, row - 0.5);
  s.hang([a * T, (row - 7) * T, b * T, row * T + 8], (R) => {
    ribbons(R, a * T, b * T, row * T, 18, seed, { every: 7 });
    reef(R, a * T + 10, b * T - 10, (x) => bed(x) + 4, seed, { every, size });
    if (weeds)
      for (let x = a * T + 26, i = 0; x < b * T - 18; x += weeds * (0.6 + hash(i, 3, seed)), i++)
        kelp(R, Math.round(x), bed(x) + 6, tall * (0.6 + hash(i, 4, seed) * 0.8), seed * 7 + i);
  });
};
/** Luz fria das anêmonas: [x, y, raio] */
const spores = (...list) => {
  for (const [x, y, r = 130] of list) s.light(x * T, y * T, r, 'spore', 0.8);
};
const anemones = (...list) => {
  for (const [x, y, r = 8] of list) {
    s.hang([x * T - 30, y * T - 34, x * T + 30, y * T + 10], (R) => anemone(R, x * T, y * T, r, Math.round(x * 3), { h0: 6, lit: 'polipo' }));
    s.light(x * T, y * T - 10, 110, 'spore', 0.8);
  }
};

// ---------- galeria de entrada e o vazadouro ----------
s.hall(1, 18, 4, 10, {
  piers: [1.4, 5.7, 9.6, 13.6, 17.4],
  r: 12,
  vault: 52,
  base: 38,
  bays: ['gauge', ['void', { sill: 34 }], ['niche', { prop: null, half: 36, tall: 74 }], [['skylight'], ['sluice', { at: 34 }]]],
});
s.put('amphora', [4, false], 6.6, 9, { front: false }).put('barrel', [5], 15.6, 9, { front: false }).put('coil', [3], 16.6, 9);
s.put('drums', [2, 5, false], 13.2, 9, { front: false });
s.paint([2 * T, 10 * T, 5 * T, 58 * T], (R, where) => {
  stoneWall(R, 2 * T, 10 * T, 5 * T, 58 * T, s.baseStones, { seed: 9, h0: 0.6, moss: 0.3, where });
  rungs(R, 2.5 * T, 10 * T, 57 * T, { seed: 6, h0: 5 });
  tideGauge(R, 4.6 * T, 12 * T, 56 * T, { seed: 4, h0: 5 });
  for (let y = 15; y < 56; y += 9) cornice(R, 2 * T, 5 * T, y * T, 9, { seed: y });
});
for (let y = 14; y < 57; y += 7) s.light(3.5 * T, y * T, 130, 'glass', 0.7);

// ---------- sala das colunas ----------
const BAYS = [18.9, 24.9, 31, 37.1, 43.2, 49.3, 55.4, 61.5, 67.6, 73.7, 78.6];
s.hall(18, 79, 4, 22, {
  piers: BAYS,
  r: 17,
  vault: 78,
  base: 0,
  torches: false,
  bays: [['void', { beam: 0.22 }], 'void', null, ['void', { beam: 0.3 }], 'void', 'void', null, ['void', { beam: 0.3 }], 'void', 'plain'],
});
// Dois panos fechados, com as bocas que ainda pingam; embaixo d'água, o arco por onde a água veio
for (const [cx, seed] of [
  [34.05, 3],
  [58.45, 7],
]) {
  s.paint([px(cx) - 90, 12 * T, px(cx) + 90, 22 * T], (R) =>
    culvert(R, px(cx), 58, 16.4 * T, 56, 22 * T, { seed, rings: 2, depth: 13, barred: true, broken: 0.5 }),
  );
  s.light(cx * T, 17 * T, 150, 'glass', 0.6);
}
spill(34.05, 7.7, 20);
spill(58.45, 7.7, 20);
s.paint([75 * T, 5 * T, 78.4 * T, 8 * T], (R) => lunette(R, 76.2 * T, 34, 7.3 * T, { seed: 8 }));
s.beam(76.2 * T, 28, 6.6 * T, 11 * T, 0.4);
/** O passadiço partido: pilares e arcos de tijolo embaixo de cada trecho */
for (const [x, n] of [
  [18, 7],
  [28, 9],
  [41, 8],
  [53, 9],
  [65, 5],
  [75, 5],
]) {
  const [a, b] = [x * T, Math.min(79, x + n) * T];
  const [cx, half] = [(a + b) / 2, (b - a) / 2 - 26];
  s.paint([a, 12 * T, b, 22 * T], (R, where) => {
    // Sem abrir vão: as colunas da sala passam por trás
    stoneWall(R, a, 12 * T, b, 12 * T + 24, s.baseStones, { seed: x, h0: 9, moss: 0.3, where });
    brickArch(R, cx, half, 12 * T + 22 + half * 0.42, half * 0.42, 12 * T + 24 + half * 0.42, { seed: x, rings: 1, h0: 11, quoin: 0 });
    for (const p of [a + 14, b - 14]) pilaster(R, p, 12 * T, 22 * T, 13, { seed: p, h0: 11 });
  });
}
for (const x of [24.9, 43.2, 61.5, 73.7]) s.torch(x * T, 7.6 * T);
s.dangle('lantern', [], 39, 7.4).dangle('lantern', [], 51.4, 8.4).dangle('lantern', [], 70.6, 7.8);
s.chain(27.4, 8.2).chain(64, 7.2);
// Lamparinas que boiam entre os trechos do passadiço, e as dos parapeitos
for (const [tx, n, seed] of [
  [26.4, 3, 1],
  [38.9, 4, 4],
  [51, 3, 7],
  [63.4, 2, 9],
  [72.4, 4, 12],
]) {
  s.afloat('lampBowls', [n, seed], tx, { front: true, dip: 5 });
  s.light(tx * T, 11.6 * T, 60 + n * 24, 'candle', 0.9);
}
s.put('candles', [5, 3], 19.6, 10).put('amphora', [3, false], 22.6, 10, { front: false }).put('drums', [2, 8, true], 34.6, 10, { front: false });
s.put('candles', [4, 9], 42.2, 10).put('urn', [], 47.8, 10, { front: false }).put('rubble', [6, 34, 3, 14], 55, 10, { front: false });
s.put('candles', [5, 12], 60.6, 10).put('crate', [12, 5], 66, 10, { front: false }).put('candles', [3, 14], 76.4, 10);
s.afloat('boat', [4, false, -3], 40.2, { dip: 9 });
garden(18, 31, 22, 3);
garden(37, 56, 22, 7);
garden(61, 71, 22, 12);
s.put('drums', [3, 2, true], 29.4, 21, { front: false })
  .put('colossus', [1, 5], 44.6, 21, { front: false })
  .put('drums', [2, 9, false], 66.6, 21, { front: false });
spores([20.4, 20.6], [30, 20.6], [39, 20.4, 150], [47, 20.6], [53.4, 20.6], [63, 20.6, 150], [69, 20.4]);
s.put('chest', [true, 6], 41.9, 2, { front: false }).put('candles', [4, 5], 46.3, 2);

// ---------- segundo andar: a cisterna baixa ----------
s.hall(6, 79, 24, 32, {
  piers: [6.6, 13, 18.6, 24.4, 30, 36.6, 42, 47.5, 53, 58.4, 65.6, 70.2, 75.4, 78.6],
  r: 15,
  vault: 60,
  base: 34,
  torches: false,
  bays: [
    'void',
    ['tunnel', { half: 46, tall: 104, barred: true }],
    'void',
    ['blind', { half: 50, tall: 90 }],
    'void',
    ['void', { barred: true }],
    ['tunnel', { half: 44, tall: 100, barred: true, broken: 0.8 }],
    'void',
    ['niche', { prop: 'colossus', args: [0, 3], half: 60, tall: 104, rise: 60 }],
    'void',
    'plain',
    'void',
    ['tunnel', { half: 30, tall: 96, barred: true }],
  ],
});
garden(6, 19, 32, 21, { tall: 80 });
garden(24, 46, 32, 25, { every: 86, tall: 80 });
garden(53, 79, 32, 31, { every: 90, tall: 80 });
s.put('drums', [3, 12, false], 20.6, 31, { front: false })
  .put('amphora', [6, true, true], 28.4, 31)
  .put('drums', [2, 15, true], 44.6, 31, { front: false });
s.put('chest', [false, 4, true], 68.4, 31, { front: false }).put('rubble', [8, 50, 5, 20], 75.6, 31, { front: false }).put('bones', [6, 3], 57.4, 31);
anemones([33.4, 30], [21.6, 32], [63.6, 30], [48.4, 32, 10], [70.4, 32], [14.4, 32, 10], [40.4, 32]);
spores([10, 28, 150], [28, 29], [54.6, 29.6], [73, 27, 160]);

// ---------- terceiro andar: a parede cedeu e a rocha aparece ----------
const CAVE = [26 * T, 34 * T, 47.4 * T, 43 * T];
s.hall(6, 79, 34, 43, {
  piers: [6.6, 13, 19.8, 26, 47.4, 54.6, 61, 67.4, 73.8, 78.6],
  r: 16,
  vault: 66,
  base: 36,
  torches: false,
  bays: [
    'void',
    ['tunnel', { half: 50, tall: 112, barred: true, broken: 0.8 }],
    'void',
    null,
    'void',
    ['blind', { half: 54 }],
    'void',
    ['tunnel', { half: 48, tall: 112, barred: true }],
    'void',
  ],
});
s.paint(CAVE, (R, where) => {
  caveWall(R, ...CAVE, { seed: 12, relief: 0.9, moss: 0.26, where });
  grotto(R, 31.6 * T, 39.6 * T, 96, 62, { seed: 4 });
  grotto(R, 44 * T, 38.6 * T, 62, 48, { seed: 9 });
});
garden(6, 22, 43, 41, { size: 22 });
garden(26, 48, 43, 45, { every: 48, size: 25, tall: 120 });
garden(54, 79, 43, 51, { size: 20, every: 80 });
s.put('drums', [3, 21, true], 10.6, 42, { front: false })
  .put('colossus', [1, 8], 59.4, 42, { front: false })
  .put('boat', [9, true, 0], 30.6, 42, { front: false });
s.put('amphora', [8, false, true], 69.4, 42).put('bones', [7, 9], 75.4, 42);
anemones([23.8, 41], [49, 41, 10], [36.8, 43, 10], [29, 43], [45.6, 43], [66.4, 43], [16, 43]);
spores([9, 40, 150], [31.6, 39, 180], [41, 40, 140], [55.6, 41], [62, 38, 150], [73, 40, 150]);

// ---------- o sifão e a câmara seca ----------
s.paint([79 * T, 32 * T, 99 * T, 43 * T], (R, where) => {
  caveWall(R, 79 * T, 32 * T, 99 * T, 43 * T, { seed: 31, relief: 0.8, moss: 0.24, where });
  grotto(R, 82.8 * T, 41 * T, 74, 34, { seed: 6 });
  grotto(R, 90.4 * T, 34.4 * T, 66, 46, { seed: 8 });
});
garden(79, 91, 43, 61, { every: 60, size: 17, tall: 60 });
s.put('candles', [6, 3], 91.6, 36)
  .put('candles', [5, 8], 94.4, 36)
  .put('mushrooms', [4, 5], 98.4, 36)
  .put('mushrooms', [3, 2], 97.4, 36, { front: false });
s.put('stalagmite', [3, 3, 30], 91.2, 36, { front: false });
s.back.push(['lampBowls', [3, 5], px(88.9), 37 * T + 5]);
s.light(88.9 * T, 36.6 * T, 120, 'candle', 0.9);
spores([81, 41], [85, 41.4], [88.6, 41, 150], [97.8, 35.4, 130]);
s.light(93 * T, 34.4 * T, 190, 'glass', 0.8);

// ---------- quarto andar: a nave das cabeças ----------
s.hall(5, 79, 46, 58, {
  piers: [9.4, 15.6, 22.6, 29.4, 38.4, 45, 51.2, 61.2, 67.6, 74.4, 78.7],
  r: 18,
  vault: 92,
  base: 48,
  torches: false,
  pier: { heads: { 15.6: 2, 29.4: 0, 45: 2, 61.2: 0, 74.4: 2 } },
  bays: [
    'void',
    ['tunnel', { half: 62, tall: 150, barred: true, broken: 0.8 }],
    'void',
    'plain',
    'void',
    ['niche', { prop: null, half: 58, tall: 150, rise: 60 }],
    'void',
    'void',
    ['tunnel', { half: 60, tall: 150, barred: true }],
    'plain',
  ],
});
s.paint([5 * T, 53 * T, 9 * T, 58 * T], (R) => {
  pipe(
    R,
    [
      [5 * T, 53.8 * T],
      [8.6 * T, 53.8 * T],
      [8.6 * T, 58 * T],
    ],
    6,
    { seed: 5 },
  );
  valve(R, 7 * T, 53.8 * T, 12, { seed: 3, h0: 13 });
});
garden(10, 28, 58, 71, { size: 24, every: 76, tall: 150 });
garden(31, 52, 58, 77, { size: 24, every: 72, tall: 150 });
garden(60, 78, 58, 83, { size: 26, every: 66, tall: 150 });
s.put('drums', [4, 31, true], 34.4, 57, { front: false })
  .put('colossus', [1, 2], 68.6, 57, { front: false })
  .put('chest', [false, 8, true], 25.6, 57, { front: false });
s.put('drums', [3, 34, false], 49, 57, { front: false })
  .put('titanSkull', [3, 0.8], 40.6, 57, { front: false })
  .put('amphora', [5, true, true], 71.6, 57);
anemones([18.4, 56, 10], [32.6, 58, 10], [42.6, 58], [55.6, 55, 11], [53, 56], [65.6, 58, 10], [71, 58], [23.6, 58], [11.6, 58]);
spores([7, 56, 150], [15.6, 53, 150], [29.4, 53, 170], [45, 53, 170], [56, 52, 160], [61.4, 53, 170], [74.4, 53, 160]);
// Câmara de trás da parede rachada
s.paint([79 * T, 52 * T, 86 * T, 58 * T], (R, where) => caveWall(R, 79 * T, 52 * T, 86 * T, 58 * T, { seed: 41, relief: 0.8, moss: 0.2, where }));
s.put('chest', [true, 9, true], 81.6, 57, { front: false });
garden(80, 86, 58, 91, { every: 40, size: 18, weeds: 0 });
spores([81.4, 56], [84.8, 56.6]);

// ---------- galeria da saída ----------
s.hall(81, 103, 5, 11, {
  piers: [81.6, 86.8, 91.2, 95.6, 100.2],
  r: 13,
  vault: 50,
  base: 36,
  bays: [
    ['void', { sill: 34 }],
    ['niche', { prop: null, half: 38, tall: 70 }],
    [['skylight'], ['gauge', { at: 40 }]],
    ['void', { sill: 34 }],
  ],
});
s.put('candles', [5, 21], 83, 10).put('drums', [2, 25, true], 90.4, 10, { front: false }).put('amphora', [9, false], 94.4, 10, { front: false });
s.put('barrel', [31], 98, 10, { front: false }).put('candles', [4, 26], 96.8, 10);
s.paint([99.6 * T, 5 * T, 103 * T, 11 * T], (R) => culvert(R, 102.2 * T, 44, 8.8 * T, 43, 11 * T, { seed: 8, rings: 2, depth: 10 }));
s.light(102.4 * T, 9.6 * T, 180, 'candle', 1);

// ---------- silhuetas ----------
s.foreground(['chains', 'stalactites'], ['corals', 'kelps'], { every: 560, seed: 4 });

export default s;
