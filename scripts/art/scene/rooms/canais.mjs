// Fase 9, Canais da Maré: o cenário em cima da planta de scripts/maps/canais.mjs (medidas em tiles). Galerias de esgoto
// nas pontas e, no meio, a grande eclusa: três câmaras de arcos sobre arcos, entre as comportas abertas. Tudo o que fica
// abaixo da linha 11 vai para debaixo d'água quando ela enche.
import { cornice, wall as stoneWall } from '../architecture.mjs';
import { caveWall, grotto } from '../cavern.mjs';
import { gear, pipe, valve } from '../ironwork.mjs';
import { CANAL_KIT } from '../kits/canal.mjs';
import { CANAL } from '../looks-sea.mjs';
import { anemone, kelp, reef, ribbons } from '../marine.mjs';
import { hash } from '../noise.mjs';
import { TILE as T } from '../plan.mjs';
import { Stage } from '../stage.mjs';
import { canalArches, floodedVaults, undercity } from '../vistas/canal.mjs';
import { culvert, lockGate, lunette, outfall, pilaster, promenade, rungs, tideGauge } from '../waterworks.mjs';

const look = {
  ...CANAL,
  deck: (tx, ty) => (ty >= 24 && tx < 31 ? 'rope' : tx >= 34 && tx < 78 && ty > 11 && ty < 39 ? 'gantry' : 'iron'),
  regions: [{ skin: 'cave', x0: 0, y0: 24, x1: 31, y1: 44 }],
};
const s = new Stage('canais', look, CANAL_KIT, {
  chunks: [8, 2],
  far: (w, h) => undercity(w, h, look.far, { seed: 3 }),
  mid: (w, h) => canalArches(w, h, look.mid, { seed: 2 }),
  deep: (w, h) => floodedVaults(w, h, look.deep, { seed: 5, bright: 0.32 }),
});

// ---------- galeria de cima, a oeste ----------
s.hall(1, 34, 3, 10, {
  piers: [1.5, 5.5, 9.5, 13.4, 19.6, 24.2, 28.8, 33.4],
  r: 13,
  vault: 58,
  base: 40,
  bays: [
    ['door', { at: -12 }],
    ['tunnel', { half: 38, tall: 74, barred: true }],
    ['niche', { prop: null, half: 34, tall: 78 }],
    ['tunnel', { half: 70, tall: 66, bottom: 14 * T, beam: 0.3 }],
    'pipes',
    [['skylight'], ['sluice', { at: 34 }]],
    ['tunnel', { half: 46, tall: 70, barred: true, broken: 0.7 }],
  ],
});
s.put('barrel', [3], 6.3, 9, { front: false }).put('crate', [11, 4], 8.8, 9, { front: false }).put('coil', [3], 12.9, 9);
s.put('rubble', [6, 34, 3, 14], 26.9, 9, { front: false })
  .put('crabPot', [6], 20.6, 9, { front: false })
  .put('barrel', [8], 31.4, 9, { front: false });
s.dangle('lantern', [], 16.5, 6.2);

// ---------- a grande eclusa ----------
const LOCK = { top: 3 * T, floor: 40 * T, high: 11 * T, low: 27 * T };
/** Passeios entre um andar de arcos e outro */
const [WALK, WALK2] = [17.5 * T, 31.2 * T];
/** Molduras das comportas: lintel, soleira e a folha aberta, encostada para o lado de fora */
const GATES = [
  { x0: 47 * T, x1: 50 * T, head: 7 * T, sill: 36 * T, leaf: [44.1 * T, 46.9 * T], hinge: 1 },
  { x0: 63 * T, x1: 66 * T, head: 6 * T, sill: 37 * T, leaf: [66.1 * T, 68.9 * T], hinge: -1 },
];
/** Câmaras: de onde até onde, o meio e a meia largura dos arcos grandes, e o meio dos arcos do fundo */
const CHAMBERS = [
  { x0: 34 * T, x1: 47 * T, cx: 1246, half: 110, low: [1246] },
  { x0: 50 * T, x1: 63 * T, cx: 1808, half: 146, low: [1704, 1912] },
  { x0: 66 * T, x1: 78 * T, cx: 2346, half: 110, low: [2346] },
];
s.paint([34 * T, LOCK.top, 78 * T, LOCK.floor], (R, where) => {
  for (const { x0, x1, cx, half, low } of CHAMBERS) {
    if (!R.touches(x0 - 10, LOCK.top, x1 + 10, LOCK.floor)) continue;
    // Embasamento e faixas de pedra
    stoneWall(R, x0, LOCK.floor - 74, x1, LOCK.floor, s.baseStones, { seed: 9, h0: 1.4, moss: 0.24, where });
    cornice(R, x0, x1, LOCK.top + 26, 10, { seed: 3 });
    for (const y of [WALK - 74, WALK2 - 66]) stoneWall(R, x0, y, x1, y + 20, s.baseStones, { seed: 5, h0: 1, moss: 0.2, where });
    culvert(R, cx, half, 10.2 * T, half * 0.98, WALK, { seed: cx, rings: 3, depth: 17, h0: 2 });
    culvert(R, cx, half, 24.4 * T, half * 0.98, WALK2, { seed: cx + 1, rings: 3, depth: 17, h0: 2 });
    for (const c of low) culvert(R, c, 62, 35.6 * T, 60, LOCK.floor, { seed: c, rings: 2, depth: 14, h0: 2, barred: c !== 1704, broken: 0.5 });
    // Pilastras que sobem do fundo ao teto, dos dois lados do arco
    for (const side of [-1, 1]) {
      const x = Math.round(cx + side * (half + 44));
      if (x - 16 < x0 || x + 16 > x1) continue;
      pilaster(R, x, LOCK.top + 36, WALK, 14, { seed: x });
      pilaster(R, x, WALK + 22, WALK2, 14, { seed: x + 1 });
    }
    promenade(R, x0, x1, WALK, { seed: x0 });
    promenade(R, x0, x1, WALK2, { seed: x0 + 1 });
  }
  for (const { x0, x1, head, sill, leaf, hinge } of GATES) {
    if (!R.touches(leaf[0] - 40, head, leaf[1] + 40, sill + T)) continue;
    stoneWall(R, x0 + 5, head, x1 - 5, sill + 4 * T, s.baseStones, { seed: x0, h0: 6, moss: 0.24, where });
    for (const x of [x0 + 8, x1 - 9]) pilaster(R, x, head, sill, 8, { seed: x, h0: 8 });
    lockGate(R, Math.round(leaf[0]), Math.round(leaf[1]), 9.6 * T, sill + 8, { hinge, seed: x0, h0: 7 });
  }
  // Respiros da rua nos cantos do alto
  for (const x of [1642, 1974]) lunette(R, x, 26, 5.5 * T, { seed: x });
});
/** Máquinas de içar as adufas, em cima das folhas, com as correntes que descem delas */
s.hang([43 * T, 4 * T, 70 * T, 10 * T], (R) => {
  for (const { leaf, hinge } of GATES) {
    const cx = Math.round((leaf[0] + leaf[1]) / 2) - hinge * 5;
    gear(R, cx, 7.7 * T, 34, 16, { seed: 0.2, h0: 7 });
    gear(R, cx + hinge * -44, 7 * T, 20, 10, { seed: 0.5, h0: 9, spokes: 4 });
    pipe(
      R,
      [
        [cx - 70, 6.1 * T],
        [cx + 66, 6.1 * T],
      ],
      5,
      { seed: cx },
    );
    CANAL_KIT.chain(R, cx + 33, Math.round(7.7 * T), Math.round(9.8 * T), 8);
  }
});
// Quedas que descem das molduras até a água, e as menores ao lado do arco do meio
for (const [cx, cy, r] of [
  [1552, 8.4 * T, 19],
  [2064, 7.5 * T, 19],
  [1630, 20.4 * T, 13],
  [1986, 20.4 * T, 13],
]) {
  s.paint([cx - r * 2.4, cy - r * 2, cx + r * 2.4, cy + r * 2 + 50], (R) => outfall(R, cx, cy, r, { seed: cx, h0: 9, grate: r > 15 }));
  s.pour(cx, cy + r + 1, 'water', { front: true });
}
s.paint([49 * T, 10 * T, 50 * T, 36 * T], (R) => tideGauge(R, 49.55 * T, 10.4 * T, 35.6 * T, { seed: 4, h0: 13 }));
s.paint([63 * T, 9 * T, 64.4 * T, 37 * T], (R) => rungs(R, 63.8 * T, 9 * T, 37 * T, { seed: 6, h0: 11 }));
for (const [x, y] of [
  [1108, 14.4],
  [1626, 14.6],
  [1990, 14.6],
  [2476, 14.2],
  [1118, 25],
  [1618, 25.4],
  [1998, 25.4],
  [2474, 25],
  [1424, 18.6],
  [2186, 18.6],
])
  s.torch(x, y * T);
s.beam(1642, 24, 4.8 * T, LOCK.low, 0.3)
  .beam(1974, 24, 4.8 * T, LOCK.low, 0.3)
  .beam(1246, 80, 7.4 * T, LOCK.low, 0.26)
  .beam(2346, 80, 7.4 * T, LOCK.low, 0.26);
for (const { cx, half } of CHAMBERS) for (const y of [10.5, 14.5, 24, 29]) s.light(cx, y * T, half * 1.9, 'glass', 0.62);
s.chain(48.5, 9.6).chain(52.3, 7.4).chain(61, 6.6);
// Fundo da eclusa
const bed = (x) => s.ground(x / T, 37);
s.hang([34 * T, 28 * T, 78 * T, LOCK.floor + 8], (R) => {
  for (const [a, b, seed] of [
    [34, 47, 3],
    [50, 63, 7],
    [66, 78, 11],
  ]) {
    ribbons(R, a * T, b * T, LOCK.floor, 22, seed, { every: 6 });
    reef(R, a * T + 10, b * T - 10, (x) => bed(x) + 4, seed, { every: 64, size: 19 });
    for (let x = a * T + 26, i = 0; x < b * T - 18; x += 70 + hash(i, 3, seed) * 80, i++)
      kelp(R, Math.round(x), bed(x) + 6, 90 + hash(i, 4, seed) * 130, seed * 7 + i);
  }
});
s.put('boat', [4, true, 0], 57.6, 39, { front: false })
  .put('barrel', [12], 36.6, 39, { front: false })
  .put('amphora', [5, true, true], 45.6, 39)
  .put('crate', [12, 9], 40.4, 39, { front: false });
s.put('chest', [false, 4, true], 64.6, 36, { front: false })
  .put('rubble', [9, 60, 5, 24], 51.8, 39, { front: false })
  .put('anchor', [3], 71.6, 39, { front: false })
  .put('amphora', [8, false, true], 76.4, 39)
  .put('bones', [6, 3], 48.4, 35);
for (const [tx, ty] of [
  [37.4, 38.6],
  [45, 38.2],
  [51.4, 38.8],
  [61.6, 38.4],
  [67.4, 38.8],
  [76.4, 38.2],
])
  s.light(tx * T, ty * T, 130, 'spore', 0.65);

// ---------- nicho da alavanca, bolsão de ar atrás da parede rachada ----------
s.paint([78 * T, 34 * T, 83 * T, 40 * T], (R) => {
  pilaster(R, 82.6 * T, 34 * T, 40 * T, 12, { seed: 3 });
  pipe(
    R,
    [
      [78 * T, 34.7 * T],
      [81.9 * T, 34.7 * T],
      [81.9 * T, 40 * T],
    ],
    6,
    { seed: 5 },
  );
  pipe(
    R,
    [
      [79.4 * T, 34 * T],
      [79.4 * T, 40 * T],
    ],
    4,
    { seed: 8, h0: 6 },
  );
  valve(R, 79.4 * T, 36.6 * T, 11, { seed: 3, h0: 13 });
});
s.torch(80.7 * T, 36.4 * T);
// ---------- câmaras escondidas da eclusa ----------
s.put('chest', [true, 6], 79.4, 16, { front: false }).put('candles', [4, 5], 82.3, 16);
s.put('amphora', [3, false, true], 67, 42, { front: false }).put('bones', [6, 5], 69.6, 42, { front: false });
s.hang([66 * T, 41 * T, 73 * T, 43 * T + 6], (R) => {
  reef(R, 66 * T + 8, 73 * T - 8, () => 43 * T + 3, 21, { every: 42, size: 15 });
  for (const [x, y, r] of [
    [66.4, 41.5, 6],
    [72.5, 41.4, 7],
  ])
    anemone(R, x * T, y * T, r, x, { h0: 6 });
});
s.light(67.2 * T, 42.2 * T, 100, 'spore', 0.8).light(71.6 * T, 42.2 * T, 100, 'spore', 0.6);

// ---------- túnel do fundo e a gruta ----------
const CAVE = [4.4 * T, 24.6 * T, 31 * T, 40 * T];
s.paint(CAVE, (R, where) => {
  caveWall(R, ...CAVE, { seed: 12, relief: 0.9, moss: 0.3, where });
  grotto(R, 22.6 * T, 36.6 * T, 86, 50, { seed: 4 });
  grotto(R, 10 * T, 30.2 * T, 74, 34, { seed: 9 });
});
s.hang([5 * T, 27 * T, 31 * T, 40 * T + 8], (R) => {
  ribbons(R, 16 * T, 31 * T, 40 * T, 26, 5, { every: 5 });
  reef(R, 16.2 * T, 30.8 * T, (x) => bed(x) + 4, 31, { every: 44, size: 24 });
  for (let x = 16.6 * T, i = 0; x < 30.6 * T; x += 54 + hash(i, 3, 8) * 60, i++) kelp(R, Math.round(x), bed(x) + 6, 80 + hash(i, 4, 8) * 90, 60 + i);
  for (const [x, y, r] of [
    [16.3, 34.2, 7],
    [30.5, 35.4, 8],
    [28.6, 33.8, 6],
    [13.2, 34.4, 6],
  ])
    anemone(R, x * T, y * T, r, x * 3, { h0: 6 });
});
s.put('mushrooms', [3, 1], 8.9, 32, { front: false }).put('mushrooms', [4, 5], 13.3, 32).put('stalagmite', [3, 3, 26], 5.4, 32, { front: false });
s.put('amphora', [15, true, true], 23.2, 39, { front: false })
  .put('boat', [9, true, 0], 20.6, 39, { front: false })
  .put('chest', [true, 7, true], 28.4, 39, { front: false });
for (const [tx, ty, r] of [
  [6.2, 31.6, 130],
  [13.4, 31.8, 130],
  [16.6, 34.6, 120],
  [18.8, 38.6, 140],
  [22.6, 36.6, 170],
  [27, 38.4, 140],
  [30.2, 35.6, 120],
  [10, 30, 150],
])
  s.light(tx * T, ty * T, r, 'spore', 0.75);
s.put('chest', [true, 11], 20.3, 26, { front: false }).put('candles', [4, 8], 22.6, 26, { front: false });

// ---------- galeria da saída, a leste ----------
s.hall(78, 127, 5, 11, {
  piers: [78.8, 82.4, 86.8, 91.3, 97.7, 102.2, 106.8, 111.2, 115.6, 120, 124.4],
  r: 12,
  vault: 42,
  base: 36,
  bays: [
    'gauge',
    ['blind', { half: 44, tall: 78 }],
    'pipes',
    ['tunnel', { half: 68, tall: 56, bottom: 15 * T, beam: 0.3 }],
    [
      ['sluice', { at: -26 }],
      ['outfall', { at: 24, r: 15, y: 8.6 * T }],
    ],
    ['door', {}],
    ['tunnel', { half: 44, tall: 58, barred: true }],
    ['skylight', { half: 34 }],
    'pipes',
    ['tunnel', { half: 44, tall: 58, barred: true, broken: 0.8 }],
  ],
});
s.put('crate', [12, 21], 81.4, 10, { front: false })
  .put('barrel', [24], 89.9, 10, { front: false })
  .put('coil', [12], 91, 10)
  .put('barrel', [31], 98.4, 10, { front: false });
s.put('crabPot', [18], 104.8, 10, { front: false })
  .put('rubble', [6, 34, 9, 14], 114, 10, { front: false })
  .put('crate', [11, 40], 121.4, 10, { front: false })
  .put('barrel', [44], 122.3, 10);
s.dangle('lantern', [], 94.5, 7.4);
s.paint([124.6 * T, 5 * T, 127 * T, 11 * T], (R) => culvert(R, 126.4 * T, 42, 8.9 * T, 42, 11 * T, { seed: 8, rings: 2, depth: 10 }));
s.light(126.6 * T, 9.6 * T, 180, 'candle', 1);
s.put('chest', [true, 14], 105.6, 4, { front: false }).put('candles', [4, 14], 102.8, 4);

// ---------- silhuetas ----------
s.foreground(['chains', 'hooks'], ['pipes', 'grille'], { every: 470, seed: 4 });
for (const [name, tx, row] of [
  ['chains', 42, 18],
  ['hooks', 57, 18],
  ['chains', 70, 18],
  ['kelps', 40, 40],
  ['corals', 55, 40],
  ['kelps', 72, 40],
  ['corals', 20, 40],
])
  s.silhouettes.push([name, Math.round(tx * T), row === 40 ? 44 * T - 360 : row * T - 248]);

export default s;
