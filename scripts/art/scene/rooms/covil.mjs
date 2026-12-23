// Fase 7, Covil da Abominação: o cenário em cima da planta de scripts/maps/covil.mjs (medidas em tiles). Uma catedral
// engolida: da nave de pedra desce-se por uma garganta para dentro da carne; uma capela resiste inteira antes do coração.
import { joined } from '../distance.mjs';
import { gullet, infection, jaw, socket } from '../flesh.mjs';
import { balcony, rose } from '../gothic.mjs';
import { fangs, FLESH_KIT } from '../kits/flesh.mjs';
import { stoneKit } from '../kits/stone.mjs';
import { LAIR } from '../looks.mjs';
import { tendrils } from '../organic.mjs';
import { doorway, shutDoor } from '../ornaments.mjs';
import { TILE as T } from '../plan.mjs';
import { Stage } from '../stage.mjs';
import { cathedralCity, crimsonArcade } from '../vistas/cathedral.mjs';
import { drownedSea, pilings } from '../vistas/sea.mjs';

const RED = ['vidroVermelho', 'vidroVermelho', 'vidroAmbar'];
const HOLY = ['vidroVermelho', 'vidroAzul', 'vidroAmbar'];
/** Tomado pela carne: a nave do meio em diante com a galeria, a garganta, o ventre com o ninho e a câmara do coração */
const taken = infection(
  [
    [27, -2, 78, 19],
    [36, 10, 43, 30],
    [8, 20, 76, 42],
    [88, 12, 126, 42],
  ],
  5,
);
const look = { ...LAIR, flesh: taken, deck: (tx, ty) => (tx < 36 && ty < 20 ? 'rope' : 'bone') };
/** Cores do mar lá fora: ao longe e nas estacas */
const SEA = [
  [0x070b12, 0x7b98a6],
  [0x101a22, 0xdfeee6],
];
const PILES = [0x05070c, 0x33434e];
const stone = stoneKit({ cluster: true, skulls: true, glass: RED });
const s = new Stage('covil', look, stone, {
  chunks: [8, 2],
  far: (w, h) =>
    joined(
      cathedralCity(w, h, look.far, { rose: 206, sun: [345, 122, 34], step: 400, first: 160 }),
      drownedSea(w, h, SEA, { horizon: 318, moon: [1352, 236, 20], beacon: [1226, 70] }),
      1000,
      160,
    ),
  mid: (w, h) => joined(crimsonArcade(w, h, look.mid, { floor: 420 }), pilings(w, h, PILES, { floor: 610, from: 1700 }), 1740, 40),
});
const door = (draw, tx, floor, half = 32, spring = 54) =>
  s.paint([tx * T - half - 24, floor * T - spring - half - 24, tx * T + half + 24, floor * T], (R) =>
    draw(R, Math.round(tx * T), half, floor * T - spring, half * 0.98, floor * T, { seed: tx }),
  );
/** Tentáculos na parede a partir de (tx, ty), entre os ângulos `from` e `to` */
const creep = (tx, ty, reach, opts) =>
  s.paint([tx * T - reach * 1.4, ty * T - reach * 1.4, tx * T + reach * 1.4, ty * T + reach * 1.4], (R) =>
    tendrils(R, tx * T, ty * T, { reach, ...opts }),
  );
const cocoon = (tx, row, seed, size = 1) => s.dangle('cocoon', [seed, size], tx, row, { kit: FLESH_KIT });

// ---------- nave engolida ----------
s.hall(1, 36, 6, 17, {
  piers: [1.4, 7.6, 14.2, 22.2, 32.4],
  r: 19,
  vault: 84,
  base: 54,
  bays: [
    null,
    ['window', { half: 70, up: 34, lights: 2, sill: 60, gone: 0.2, bar: 3, beam: 0.24 }],
    ['window', { half: 92, up: 40, lights: 3, sill: 60, gone: 0.26, bar: 3.2, beam: 0.24 }],
    ['niche', { half: 48, tall: 108, prop: 'saint', args: ['headless', 5] }],
  ],
  torches: [0, 1, 2],
});
door(shutDoor, 4.5, 17, 40, 62);
s.paint([24 * T, 6 * T, 31 * T, 11 * T], (R) =>
  rose(R, 27.3 * T, 8.5 * T, 58, { petals: 12, seed: 4, colors: ['vidroVermelho', 'vidroAmbar', 'vidroVermelho'], h0: 3 }),
);
s.light(27.3 * T, 8.5 * T, 190, 'glass', 0.9);
s.paint([23 * T - 6, 11 * T - 40, 32 * T + 6, 11 * T + 90], (R) => balcony(R, 23 * T, 32 * T, 11 * T, { rail: 0, seed: 7 }));
creep(36, 15, 300, { n: 11, r: 11, seed: 3, from: Math.PI * 0.82, to: Math.PI * 1.3, h0: 5 });
creep(34, 6, 240, { n: 8, r: 9, seed: 8, from: Math.PI * 0.6, to: Math.PI * 1.02, h0: 5 });
s.put('pew', [1], 9.4, 16)
  .put('pew', [2], 11.8, 16)
  .put('pew', [4], 17.4, 16)
  .put('drum', [3], 24.4, 16)
  .put('rubble', [9, 60, 5], 22.8, 16)
  .put('confessional', [2], 12.8, 16, { front: false });
s.put('candelabra', [5, 1], 6.8, 16, { front: false })
  .put('candles', [6, 2], 2.4, 16)
  .put('bones', [7, 7, 50], 19, 16)
  .put('candles', [4, 9], 24, 10);
s.put('gristle', [3], 31.4, 16).put('eggs', [5, 4], 33.6, 16).put('feelers', [5, 6], 34.8, 16, { front: false });
s.dangle('chandelier', [], 10.9, 9.6);
s.dangle('censer', [], 18.2, 10.4);
cocoon(33.8, 7.4, 2, 0.9);

// ---------- garganta: uma bocarra no meio da catedral ----------
s.paint([36 * T, 15 * T, 42 * T, 26 * T], (R) => gullet(R, 36 * T - 6, 42 * T + 6, 16 * T, 26 * T, 5));
s.hang([36 * T - 20, 5 * T, 42 * T + 20, 9 * T], (R) =>
  jaw(R, [36 * T, 6 * T + 6], [42 * T, 6 * T + 6], Math.PI / 2, { n: 6, size: [48, 10], seed: 4 }),
);
fangs(s, 36, 42, 17.4, 21.4, { n: 5, size: [30, 7.5], seed: 3 });
s.light(39 * T, 20 * T, 200, 'spore', 0.4);

// ---------- galeria ----------
s.hall(42, 76, 8, 17, {
  kit: FLESH_KIT,
  piers: [42.5, 50, 58, 66, 72.6],
  r: 11,
  torches: false,
  bays: [
    [
      [
        'pods',
        {
          list: [
            [-54, 128, 27],
            [40, 146, 32, 'monk'],
          ],
        },
      ],
    ],
    [
      ['gut', { w: 130, h: 74, up: 34, dx: 20 }],
      ['eyes', { list: [[-34, 168, 21]] }],
    ],
    [
      ['pods', { list: [[-4, 150, 34]] }],
      [
        'eyes',
        {
          list: [
            [-80, 96, 11],
            [80, 170, 13],
          ],
        },
      ],
    ],
    [['gut', { w: 116, h: 100, up: 60, r: 11 }]],
  ],
});
s.paint([73 * T, 10 * T, 78 * T, 15 * T], (R) => socket(R, 75.5 * T, 12.5 * T, 24, 3));
s.put('eggs', [6, 11], 45.4, 16)
  .put('feelers', [6, 12, 30], 51.8, 16, { front: false })
  .put('gristle', [5, 1.1], 56.6, 16)
  .put('eggs', [4, 13], 64.8, 16)
  .put('feelers', [4, 14], 70.8, 16, { front: false });
cocoon(56.5, 9.2, 5);
cocoon(63.4, 8.6, 8, 0.8);
cocoon(70.4, 9.4, 11);

// ---------- ninho ----------
s.hall(10, 36, 24, 34, {
  kit: FLESH_KIT,
  piers: [10.6, 19, 27.8, 35.4],
  r: 12,
  torches: false,
  bays: [
    [
      [
        'eyes',
        {
          list: [
            [4, 206, 24],
            [-66, 140, 11],
            [62, 134, 13],
          ],
        },
      ],
    ],
    [
      [
        'pods',
        {
          list: [
            [-62, 150, 30, 'monk'],
            [52, 176, 34],
          ],
        },
      ],
    ],
    [
      ['gut', { w: 130, h: 96, up: 96, r: 12, dx: 20 }],
      ['eyes', { list: [[-70, 214, 15]] }],
    ],
  ],
});
s.put('eggs', [8, 21, { size: 1.3 }], 12.6, 33)
  .put('feelers', [6, 22, 34], 17.4, 33, { front: false })
  .put('eggs', [6, 23], 21.2, 33)
  .put('gristle', [7, 1.2], 24.8, 33)
  .put('eggs', [7, 25, { size: 1.15, hatched: 2 }], 28.4, 33)
  .put('feelers', [5, 26], 32, 33, { front: false });
cocoon(12.1, 25.2, 14);
cocoon(23.9, 26.2, 17);
cocoon(33.2, 25.4, 20, 0.9);

// ---------- ventre ----------
s.hall(42, 76, 24, 34, {
  kit: FLESH_KIT,
  piers: [44.4, 54, 66.6, 75.2],
  r: 13,
  torches: false,
  bays: [
    [['eyes', { list: [[-10, 196, 40]] }]],
    [
      [
        'pods',
        {
          list: [
            [-128, 150, 28],
            [-4, 206, 38, 'monk'],
            [124, 158, 30],
          ],
        },
      ],
    ],
    [
      ['gut', { w: 170, h: 110, up: 104, r: 13 }],
      ['eyes', { list: [[84, 236, 14]] }],
    ],
  ],
});
s.pour(46.9 * T, 24 * T, 'blood', { front: true }).pour(62.4 * T, 24 * T, 'blood', { front: true });
s.put('eggs', [5, 31], 44, 33)
  .put('feelers', [6, 32, 30], 53, 33, { front: false })
  .put('gristle', [9], 55.6, 33)
  .put('eggs', [6, 33], 71.2, 33)
  .put('feelers', [5, 34], 74.4, 33, { front: false });
cocoon(56.4, 26, 23);
cocoon(69.6, 25.4, 26, 1.1);

// ---------- capela intacta ----------
s.hall(77, 89, 27, 34, {
  piers: [77.7, 80.5, 86.5, 88.4],
  r: 13,
  vault: 50,
  base: 42,
  bays: [null, ['glass', { half: 50, up: 26, bottom: 34 * T - 56, colors: HOLY, force: 1, beam: 0.34 }], null],
  torches: [0, 3],
});
s.put('candelabra', [5, 41], 81.4, 33, { front: false })
  .put('candelabra', [5, 43], 85.7, 33, { front: false })
  .put('candles', [6, 44], 79, 33)
  .put('candles', [5, 46], 87.6, 33);
creep(77, 28, 90, { n: 5, r: 6, seed: 12, from: -0.5, to: 1.1, h0: 5 });
creep(89, 28.4, 100, { n: 6, r: 6, seed: 15, from: Math.PI * 0.7, to: Math.PI * 1.2, h0: 5 });

// ---------- câmara do coração ----------
s.hall(90, 123, 17, 34, {
  kit: FLESH_KIT,
  r: 16,
  piers: [90.5, 101.2, 111.8, 122.5],
  torches: false,
  bays: [
    [
      [
        'pods',
        {
          list: [
            [-104, 176, 28],
            [110, 236, 32, 'monk'],
            [96, 440, 28],
          ],
        },
      ],
      [
        'eyes',
        {
          list: [
            [-46, 380, 34],
            [10, 130, 13],
          ],
        },
      ],
    ],
    null,
    [
      [
        'pods',
        {
          list: [
            [104, 180, 30, 'monk'],
            [-108, 240, 28],
            [-96, 430, 26, 'monk'],
          ],
        },
      ],
      [
        'eyes',
        {
          list: [
            [50, 380, 34],
            [-14, 136, 12],
          ],
        },
      ],
    ],
  ],
});
s.heart(106.5, 28.4, 64, { seed: 2, reach: 3.1 });
cocoon(92, 19.4, 31, 1.2);
cocoon(121, 19.8, 37, 1.2);
s.put('feelers', [6, 51, 24], 91.6, 33, { front: false })
  .put('feelers', [6, 53, 24], 121.6, 33, { front: false })
  .put('eggs', [5, 55], 98.2, 33, { front: false })
  .put('eggs', [5, 57], 114.8, 33, { front: false });

// ---------- a saída para o mar ----------
s.hall(124, 137, 26, 34, {
  piers: [124.8, 132.6, 136.6],
  r: 14,
  vault: 62,
  base: 44,
  bays: [['window', { half: 92, up: 36, lights: 3, sill: 44, gone: 0.2, bar: 3, beam: 0.3 }], null],
  torches: false,
});
door(doorway, 134.9, 34, 26, 48);
s.light(128.7 * T, 29 * T, 270, 'moon', 0.9).light(134.9 * T, 32 * T, 110, 'moon', 0.6);
s.put('rubble', [8, 50, 7], 126.4, 33).put('bones', [6, 9], 130.6, 33).put('candles', [4, 61], 132.4, 33);
creep(124, 30, 150, { n: 6, r: 8, seed: 21, from: -0.9, to: 0.8, h0: 5 });

// ---------- câmara secreta ----------
s.put('candles', [5, 71], 3.6, 33).put('urn', [3], 7.6, 33).put('bones', [6, 73], 6.8, 33).put('candles', [4, 75], 8.3, 33);

stone.webs(s, [
  [1, 6, 60, 1],
  [77, 27, 34, 1],
  [89, 27, 34, -1],
  [137, 26, 40, -1],
]);
s.scatter(
  6,
  26,
  16,
  [
    ['rubble', [6, 34, 3], 26],
    ['bones', [5, 4], 26],
    ['candles', [4, 6], 14],
    ['rubble', [5, 26, 8], 22],
  ],
  { every: 230, seed: 5 },
);
const guts = [
  ['eggs', [4, 81], 34],
  ['gristle', [83, 0.9], 28],
  ['bones', [6, 85], 28],
  ['feelers', [4, 87], 28],
  ['eggs', [3, 89, { size: 0.8 }], 28],
];
for (const [x0, x1, row] of [
  [43, 72, 16],
  [11, 35, 33],
  [43, 75, 33],
])
  s.scatter(x0, x1, row, guts, { every: 170, seed: row + x0 });
s.foreground(['drapes', 'chains'], ['skulls', 'spears'], { every: 420 });

export default s;
