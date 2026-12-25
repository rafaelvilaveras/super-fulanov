// Fase 3, Catedral Profana: o cenário em cima da planta de scripts/maps/catedral.mjs (medidas em tiles). A pedra é quase
// negra; a cor vem dos vitrais vermelhos e da cidade em brasa lá fora.
import { cornice, loculi } from '../architecture.mjs';
import { balcony, drape, organ, rose } from '../gothic.mjs';
import { stoneKit } from '../kits/stone.mjs';
import { CRIMSON } from '../looks.mjs';
import { doorway, shutDoor, stainedGlass } from '../ornaments.mjs';
import { TILE as T } from '../plan.mjs';
import { Stage } from '../stage.mjs';
import { cathedralCity, crimsonArcade } from '../vistas/cathedral.mjs';

const RED = ['vidroVermelho', 'vidroVermelho', 'vidroAmbar'];
const HOLY = ['vidroVermelho', 'vidroAzul', 'vidroAmbar'];
const look = CRIMSON;
const kit = stoneKit({ cluster: true, skulls: true, glass: RED });
const s = new Stage('catedral', look, kit, {
  chunks: [8, 2],
  far: (w, h) => cathedralCity(w, h, look.far),
  mid: (w, h) => crimsonArcade(w, h, look.mid),
});
const door = (draw, tx, floor, half = 32, spring = 54) =>
  s.paint([tx * T - half - 24, floor * T - spring - half - 24, tx * T + half + 24, floor * T], (R) =>
    draw(R, Math.round(tx * T), half, floor * T - spring, half * 0.98, floor * T, { seed: tx }),
  );
/** Vitral solto: centro (tile), meia largura, linha onde nasce o arco e base (tiles) */
const pane = (tx, half, spring, bottom, colors = RED, force = 0.8) => {
  const [cx, sy, by] = [Math.round(tx * T), Math.round(spring * T), Math.round(bottom * T)];
  s.paint([cx - half - 26, sy - half * 1.5 - 26, cx + half + 26, by], (R) =>
    stainedGlass(R, cx, half, sy, Math.round(half * 1.45), by, { seed: cx, colors }),
  );
  s.light(cx, sy, half * 2.8, 'glass', force);
};
const curtain = (x0, x1, y0, y1, open, seed) =>
  s.hang([x0 * T - 8, y0 * T - 8, x1 * T + 8, y1 * T + 12], (R) => drape(R, Math.round(x0 * T), Math.round(x1 * T), y0 * T, y1 * T, seed, { open }));

// ---------- nártex ----------
s.hall(1, 17, 28, 36, {
  piers: [1.4, 6.2, 11, 16.2],
  r: 13,
  vault: 60,
  bays: [null, ['niche', { half: 42, tall: 100, args: [2] }], ['banner', { length: 110, y: 28 * T + 84 }]],
  torches: [1, 2],
});
door(shutDoor, 3.8, 36, 36, 58);
s.put('font', [2], 10.9, 35).put('candles', [5, 2], 6.4, 35);

// ---------- nave ----------
s.hall(17, 62, 19, 38, {
  piers: [18, 25.2, 32.4, 47.4, 54.6, 61.4],
  r: 21,
  vault: 128,
  base: 58,
  bays: [
    [
      ['glass', { half: 50, up: 66, bottom: 28 * T, colors: HOLY, beam: 0 }],
      ['niche', { half: 46, tall: 84, rise: 56, args: [3] }],
    ],
    [['glass', { half: 50, up: 66, bottom: 28 * T, beam: 0 }]],
    // A parede do meio foi embora com o piso: um janelão de quatro lancetas para a cidade em brasa
    [['window', { half: 176, rise: 216, up: 40, lights: 4, sill: 34, bottom: 37 * T, gone: 0.16, bar: 3.6, beam: 0.22 }]],
    [['glass', { half: 50, up: 66, bottom: 28 * T, beam: 0 }]],
    [
      ['glass', { half: 48, up: 66, bottom: 28 * T, colors: HOLY, beam: 0 }],
      ['niche', { half: 48, tall: 128, prop: 'saint', args: ['headless', 4] }],
    ],
  ],
  torches: false,
});
for (const [x0, x1, row] of [
  [19, 30, 32],
  [46, 56, 32],
  [20, 29, 26],
  [47, 56, 26],
])
  s.paint([x0 * T - 6, row * T - 40, x1 * T + 6, row * T + 90], (R) => balcony(R, x0 * T, x1 * T, row * T, { seed: x0 + row }));
for (const [x, y] of [
  [25.2, 34.4],
  [32.4, 28.6],
  [47.4, 34.4],
  [54.6, 28.6],
  [18, 24.4],
  [61.4, 33.4],
])
  s.torch(x * T, y * T);
s.put('confessional', [1], 28.9, 37, { front: false })
  .put('pew', [1], 20.6, 37)
  .put('pew', [2], 23.4, 37)
  .put('pew', [3], 31, 37)
  .put('pew', [4], 50.4, 37)
  .put('pew', [5], 53, 37)
  .put('confessional', [2], 57.4, 37, { front: false });
s.put('rubble', [10, 64, 5, 1.4], 35.4, 40).put('bones', [9, 7, 60, 1.4], 44.4, 40).put('drum', [3], 33, 37).put('rubble', [8, 50, 9], 47, 37);
s.dangle('chandelier', [], 24.4, 22.6).dangle('chandelier', [], 52, 22.6).dangle('censer', [], 36.6, 26.4).dangle('censer', [], 43.4, 25.6);
s.put('candelabra', [5, 1], 27.6, 31, { front: false })
  .put('candelabra', [5, 3], 48, 31, { front: false })
  .put('candles', [5, 5], 21.4, 25)
  .put('candles', [4, 6], 55, 25);
curtain(33.2, 35.4, 21.4, 31.6, 0, 3);
curtain(44.6, 46.8, 21.4, 31, 0, 7);

// ---------- cruzeiro e torre do sino ----------
s.hall(62, 68, 27, 38, {
  piers: [63, 67.4],
  r: 13,
  vault: 56,
  base: 40,
  bays: [['glass', { half: 42, up: 26, bottom: 38 * T - 66, colors: HOLY, force: 0.9, beam: 0.34 }]],
  torches: false,
});
s.hall(74, 77, 27, 38, { piers: [74.6, 76.6], r: 11, base: 40, bays: [], torches: [0] });
s.put('candelabra', [5, 7], 63.4, 37, { front: false })
  .put('candelabra', [5, 8], 67, 37, { front: false })
  .put('candles', [6, 9], 64, 37)
  .put('candles', [5, 11], 66.4, 37);
for (const row of [10, 15, 20, 25]) s.paint([68 * T, row * T, 74 * T, row * T + 12], (R) => cornice(R, 68 * T, 74 * T, row * T, 9, { seed: row }));
for (const row of [11.6, 16.6, 21.6]) pane(71, 26, row + 1.5, row + 3.1, RED, 0.7);
s.paint([68 * T, 27 * T, 74 * T, 38 * T], (R) => loculi(R, 68 * T + 36, 29 * T, 2, 3, { w: 56, h: 27, seed: 71, sealed: 0.5 }));
for (const [x, row] of [
  [69.3, 36],
  [72.8, 32],
])
  s.chain(x, row); // cordas dos sinos
s.torch(68.8 * T, 24 * T).torch(73.2 * T, 14 * T);

// ---------- coro ----------
s.hall(77, 105, 30, 38, {
  piers: [77.8, 84.6, 91.4, 98.2, 104.2],
  r: 14,
  vault: 62,
  base: 0,
  bays: [
    ['glass', { half: 30, up: 20, bottom: 35 * T, force: 0.7, beam: 0.2 }],
    ['glass', { half: 30, up: 20, bottom: 35 * T, colors: HOLY, beam: 0.2 }],
    ['glass', { half: 30, up: 20, bottom: 35 * T, force: 0.7, beam: 0.2 }],
    null,
  ],
  torches: [0, 1, 2, 3],
});
for (const [i, tx] of [81.2, 88, 94.8].entries()) s.put('stalls', [5, i + 1], tx, 37, { front: false });
s.put('lectern', [1], 98.9, 37)
  .put('candelabra', [5, 13], 99.8, 37, { front: false })
  .put('candles', [5, 15], 86, 37)
  .put('bones', [6, 17], 92.6, 37);
s.paint([99 * T, 34 * T, 105 * T, 38 * T], (R) => loculi(R, 100 * T + 6, 35 * T + 6, 1, 2, { w: 60, h: 27, seed: 5, sealed: 0.2 }));

// ---------- campanário ----------
s.hall(34, 68, 3, 10, {
  piers: [34.8, 40.6, 46.4, 52.2, 58, 63.8, 67.4],
  r: 13,
  vault: 58,
  base: 0,
  bays: [
    ['window', { half: 60, up: 14, lights: 2, sill: 30, beam: 0.24 }],
    ['window', { half: 60, up: 14, lights: 2, sill: 30 }],
    ['window', { half: 60, up: 14, lights: 2, sill: 30 }],
    ['window', { half: 60, up: 14, lights: 2, sill: 30 }],
    ['window', { half: 60, up: 14, lights: 2, sill: 30 }],
    ['banner', { w: 30, y: 4 * T, length: 96 }],
  ],
  torches: [0, 2, 4],
});
s.back.push(['bell', [1.1, 1], 43.6 * T, 3 * T], ['bell', [1.5, 2], 55 * T, 3 * T], ['bell', [0.9, 3], 61 * T, 3 * T]);
s.put('candles', [5, 21], 37.4, 9).put('bones', [6, 23], 50.2, 9).put('barrel', [3], 65, 9, { front: false }).put('rubble', [6, 36, 7], 59.6, 9);
s.hall(74, 104, 3, 10, {
  piers: [74.7, 79.8, 85.3, 90.6, 95.8, 99.6],
  r: 13,
  vault: 58,
  base: 0,
  bays: [
    null,
    ['niche', { half: 44, tall: 86, rise: 60, prop: 'saint', args: ['book', 6] }],
    ['window', { half: 56, up: 14, lights: 2, sill: 30 }],
    ['window', { half: 56, up: 14, lights: 2, sill: 30 }],
    null,
  ],
  torches: [1, 3],
});
s.back.push(['bell', [1.2, 5], 97.6 * T, 3 * T]);
s.put('candelabra', [5, 25], 80.6, 9, { front: false }).put('candles', [5, 27], 84.6, 9).put('candles', [4, 28], 99.4, 9);
for (const row of [13, 18, 23, 28])
  s.paint([100 * T, row * T, 104 * T, row * T + 12], (R) => cornice(R, 100 * T, 104 * T, row * T, 9, { seed: row }));
pane(102, 24, 15.6, 17.4, RED, 0.6);
pane(102, 24, 25.6, 27.4, RED, 0.6);
s.torch(100.7 * T, 21 * T);

// ---------- abside: antessala, altar profanado, órgão e a rosácea ----------
s.hall(106, 118, 29, 38, {
  piers: [106.6, 111.6, 117],
  r: 14,
  vault: 62,
  base: 44,
  bays: [
    ['glass', { half: 40, up: 26, bottom: 38 * T - 64, colors: HOLY, beam: 0.34 }],
    ['niche', { half: 48, tall: 124, prop: 'saint', args: ['headless', 9] }],
  ],
  torches: [1],
});
s.hall(118, 148, 15, 38, {
  piers: [118.8, 126.4, 137.2],
  r: 20,
  vault: 110,
  base: 54,
  bays: [null, null],
  torches: false,
});
s.paint([128 * T, 15 * T, 137 * T, 27 * T], (R) =>
  rose(R, 131.9 * T, 21.2 * T, 100, { petals: 16, seed: 11, colors: ['vidroVermelho', 'vidroAmbar', 'vidroVermelho'], h0: 3 }),
);
s.light(131.9 * T, 21.2 * T, 330, 'glass', 1.1).beam(131.9 * T, 90, 21 * T, 38 * T, 0.34);
pane(129, 26, 28.4, 33.4, RED);
pane(131.9, 30, 28, 34, HOLY);
pane(134.8, 26, 28.4, 33.4, RED);
s.paint([117 * T, 15 * T, 127 * T, 30 * T], (R) => organ(R, 122 * T, 30 * T, 112, 16.6 * T, 3));
s.chime('organ', [122 * T - 112, 17 * T, 122 * T + 112, 30 * T]);
s.paint([118 * T - 6, 28 * T, 126 * T + 6, 34 * T], (R) => balcony(R, 118 * T, 126 * T, 30 * T, { rail: 0, seed: 9 }));
s.put('retable', [1], 131.9, 37, { front: false }).light(131.9 * T, 38 * T - 66, 190, 'candle', 1);
s.put('candelabra', [7, 31], 128.7, 37, { front: false })
  .put('candelabra', [7, 33], 135.1, 37, { front: false })
  .put('saint', ['sword', 5], 123.4, 37, { front: false })
  .put('font', [4], 126.2, 37)
  .put('bones', [12, 35, 80, 1.6], 135.4, 37);
s.torch(118.8 * T, 24.6 * T)
  .torch(126.4 * T, 24.6 * T)
  .torch(137.2 * T, 32.6 * T);
s.put('candelabra', [5, 45], 119.2, 29, { front: false }).put('candelabra', [5, 47], 125.2, 29, { front: false });
s.dangle('chandelier', [], 134.8, 18.4).dangle('censer', [], 127.4, 24);
curtain(136.6, 138, 16.4, 25.4, 0, 11);
// Patamar da saída
s.hall(138, 148, 15, 26, {
  piers: [139.4, 143.2, 147.2],
  r: 14,
  vault: 70,
  base: 40,
  crown: false,
  bays: [['glass', { half: 36, up: 26, bottom: 26 * T - 62 }], null],
  torches: [1],
});
door(doorway, 145.4, 26, 30, 52);
s.light(145.4 * T, 24 * T, 130, 'candle', 0.8)
  .put('candles', [5, 41], 141.2, 25)
  .put('candelabra', [5, 43], 139.9, 25, { front: false });

// ---------- câmaras secretas ----------
s.put('candles', [5, 51], 13.4, 20)
  .put('bones', [6, 53], 14.6, 20)
  .put('candles', [5, 55], 105.8, 9)
  .put('urn', [3], 108.4, 9)
  .put('candles', [4, 57], 132.6, 40)
  .put('bones', [8, 59], 134.4, 40);

kit.webs(s, [
  [1, 28, 44, 1],
  [17, 19, 60, 1],
  [62, 19, 60, -1],
  [34, 3, 44, 1],
  [104, 3, 44, -1],
  [118, 15, 56, 1],
  [148, 15, 50, -1],
  [105, 30, 34, -1],
]);
const junk = [
  ['rubble', [6, 34, 3], 26],
  ['bones', [5, 4], 26],
  ['candles', [4, 6], 14],
  ['rubble', [5, 26, 8], 22],
  ['urn', [5, true], 14],
];
for (const [x0, x1, row] of [
  [7, 16, 35],
  [19, 33, 37],
  [47, 61, 37],
  [78, 99, 37],
  [107, 117, 37],
  [119, 136, 37],
  [36, 66, 9],
  [83, 99, 9],
])
  s.scatter(x0, x1, row, junk, { every: 250, seed: row + x0 });
s.foreground(['drapes', 'chains'], ['spears', 'skulls'], { every: 440 });

export default s;
