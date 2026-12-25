// Fase 1, Campo Santo: o cenário em cima da planta de scripts/maps/campo.mjs (medidas em tiles). Um cemitério a céu aberto,
// debaixo do eclipse: as covas dos soldados no alto, os jazigos das famílias no terraço de baixo, a casa do coveiro, a
// capela sem teto do altar e o mausoléu em que o piso cedeu.
import { cornice, wall as stoneWall } from '../architecture.mjs';
import { graveWall, plinthBlock, vault } from '../burial.mjs';
import { crumble, rose } from '../gothic.mjs';
import { deadTree, ivy } from '../greenery.mjs';
import { spar } from '../harbor.mjs';
import { stoneKit } from '../kits/stone.mjs';
import { GRAVEYARD } from '../looks.mjs';
import { fbm, hash, smooth } from '../noise.mjs';
import { opening, skullFrieze } from '../ornaments.mjs';
import { TILE as T } from '../plan.mjs';
import { ruin } from '../ruins.mjs';
import { casement, planking } from '../skins.mjs';
import { Stage } from '../stage.mjs';
import { eclipsedSky, hillside } from '../vistas/eclipse.mjs';

/** Linhas do chão: o alto do cemitério e o terraço de baixo */
const [HIGH, LOW] = [22, 26];
const TOMBS = [
  [17, 21, 3],
  [90, 25, 2],
  [97, 25, 2],
  [147, 25, 2],
];
const PLINTH = [23, 20, 27, 22];
/** Lápides: [objeto, argumentos, coluna, quem está embaixo ('shut', 'rotten', 'risen' ou null), na frente dos outros] */
const HIGH_GRAVES = [
  ['marker', [1], 13.7, null],
  ['marker', [6, false], 16.2, 'shut'],
  ['headstone', ['round', 2], 21.4, 'shut'],
  ['headstone', ['cross', 1], 28.3, 'rotten'],
  ['marker', [3], 34.2, 'shut'],
  ['marker', [5], 41.2, 'risen'],
  ['headstone', ['slab', 3], 43.5, null],
  ['headstone', ['round', 7], 47.9, 'rotten'],
  ['marker', [8], 51.9, 'shut'],
];
const LOW_GRAVES = [
  ['headstone', ['obelisk', 5], 73.4, null],
  ['headstone', ['cross', 6], 82.1, 'shut'],
  ['headstone', ['round', 8], 84.9, 'risen'],
  ['headstone', ['slab', 9], 88.4, 'shut'],
  ['headstone', ['cross', 11], 93.3, 'rotten'],
  ['headstone', ['round', 12], 95.3, null],
  ['headstone', ['round', 13], 137.6, 'shut'],
  ['headstone', ['cross', 14], 140.4, 'rotten'],
  ['headstone', ['slab', 15], 145.2, null],
  ['headstone', ['obelisk', 16], 150.4, 'shut'],
  ['headstone', ['round', 17], 154.2, 'risen'],
  ['headstone', ['cross', 18], 157.2, null],
];
/** O que está enterrado debaixo das lápides entre as colunas x0 e x1 */
const under = (list, x0, x1) =>
  list.flatMap(([, , tx, who], i) => (who && tx > x0 && tx < x1 ? [[who, tx - 1.15, 40 + Math.round(hash(i, 3, 5) * 16), i + 3]] : []));

const look = {
  ...GRAVEYARD,
  regions: [
    {
      skin: 'loam',
      x0: 0,
      y0: 0,
      x1: 54,
      y1: 36,
      buried: [
        ...under(HIGH_GRAVES, 0, 54),
        ['skull', 25.6, 44, 3],
        ['bones', 26.6, 60, 5],
        ['skull', 36.2, 52, 8],
        ['bones', 45.6, 66, 9],
        ['skull', 53.1, 40, 6],
      ],
    },
    ...[
      [5, 13],
      [30, 33],
      [37, 40],
    ].map(([x0, x1]) => ({ skin: 'grave', x0, y0: 23, x1, y1: 27 })),
    { skin: 'loam', x0: 64, y0: LOW, x1: 107, y1: 27 },
    {
      skin: 'loam',
      x0: 64,
      y0: LOW,
      x1: 101,
      y1: 36,
      buried: [...under(LOW_GRAVES, 64, 99), ['bones', 68.4, 58, 11], ['skull', 77.4, 46, 12], ['shut', 89.8, 44, 21], ['bones', 97.6, 52, 14]],
    },
    {
      skin: 'loam',
      x0: 124,
      y0: LOW,
      x1: 159,
      y1: 36,
      buried: [...under(LOW_GRAVES, 124, 159), ['skull', 133.4, 48, 15], ['rotten', 146.7, 46, 23]],
    },
    { skin: 'house', x0: 107, y0: 17, x1: 124, y1: 23 },
    { skin: 'storey', x0: 109, y0: LOW, x1: 123, y1: 27 },
  ],
};
const kit = stoneKit({ flutes: 5 });
const s = new Stage('campo', look, kit, {
  chunks: [8, 2],
  tombs: [[0, 0, 172], ...TOMBS, ...[20, 21].map((row) => [PLINTH[0], row, PLINTH[2] - PLINTH[0]])], // a primeira linha é céu
  far: (w, h) => eclipsedSky(w, h, look.far, { sun: [430, 214, 42], horizon: 330, city: 980, abbeyAt: 1560 }),
  mid: (w, h) => hillside(w, h, look.mid, { base: 458, chapels: [820, 2210], bare: [360, 500] }),
});
const px = (v) => Math.round(v * T);
const tree = (tx, floor, tall, seed, lean) =>
  s.hang([px(tx) - tall * 1.4, floor * T - tall * 2.2, px(tx) + tall * 1.4, floor * T + 4], (R) =>
    deadTree(R, px(tx), floor * T, tall, seed, { lean }),
  );
const graves = (list, floor) => {
  for (const [name, args, tx] of list) s.put(name, args, tx, floor - 1, { front: false });
};
/** Fundo de terra de uma cova */
const pit = (x0, y0, x1, y1, seed) =>
  s.paint([x0 * T, y0 * T, x1 * T, y1 * T], (R, where) => graveWall(R, x0 * T, y0 * T, x1 * T, y1 * T, { seed, where }));
const vines = (x0, y0, x1, y1, seed, cover) =>
  s.paint([px(x0), px(y0), px(x1), px(y1) + 8], (R) => ivy(R, px(x0), px(y0), px(x1), px(y1), seed, { cover }));

// ---------- a cova em que ele acorda ----------
pit(5, HIGH, 13, 25, 3);
s.put('coffin', ['bed', 1], 7.1, 24, { front: false }).put('coffin', ['lid', 1, 9], 10.05, 24, { front: false });
s.put('fieldLamp', [1], 12.5, 21.9, { front: false });
s.put('dirt', [70, 1, true], 15, 21, { front: false });
graves(HIGH_GRAVES, HIGH);
s.tomb(TOMBS[0], 'knight', 2);
tree(18.6, HIGH, 118, 5, 0.8);

// ---------- o monumento e a cova vazia ----------
s.block([PLINTH[0] * T - 4, PLINTH[1] * T - 2, PLINTH[2] * T + 4, PLINTH[3] * T], (R) =>
  plinthBlock(R, PLINTH[0] * T, PLINTH[1] * T, PLINTH[2] * T, PLINTH[3] * T, 4),
);
s.back.push(['angel', [3], px(25), PLINTH[1] * T]);
s.put('candles', [5, 4], 22.4, 21).put('candles', [4, 9], 27.6, 21);
pit(30, HIGH, 33, 25, 7);
s.put('coffin', ['upright', 2, -6], 30.9, 24, { front: false });
s.put('dirt', [54, 3], 34.9, 21, { front: false });

// ---------- a vala com as lanças do gradil ----------
pit(37, HIGH, 40, 24, 11);
s.put('fence', [10, 2], 36.2, 21, { front: false }).put('fence', [11, 7], 42.3, 21, { front: false });
tree(39, HIGH, 104, 9, -0.7);

// ---------- o soldado morto, na capela em ruínas ----------
s.put('fallen', [1], 44.5, 21, { front: false }).put('fieldLamp', [4], 46.9, 21);
ruin(s, 47.2, 54.3, HIGH, 14, (t) => 74 + 170 * smooth(0, 0.5, t) + 20 * t, { windows: [[50.6, 54, 104, 3, 34]], columns: [48.5, 52.7] });
vines(51.8, 14.4, 54.2, 20, 5, 0.6);
s.put('candelabra', [5, 2], 53.3, 21, { front: false }).put('pew', [3], 49.4, 21, { front: false });
s.beam(50.6 * T, 54, 16 * T, HIGH * T, 0.2, { lean: 0.5 });

// ---------- o muro ----------
s.paint([54 * T, 16 * T, 58 * T, HIGH * T], (R, where) => {
  stoneWall(R, 54 * T, 16 * T, 58 * T, HIGH * T, s.baseStones, { seed: 21, moss: 0.24, where, h0: -2 });
  // A passagem dá para o céu: de longe se vê que há um portão nela
  opening(R, 56 * T, 58, 21 * T, 60, HIGH * T, { seed: 9, sill: 0 });
});
s.dangle('lantern', [], 55.1, 19.4);
s.put('headstone', ['obelisk', 22], 59.3, 21, { front: false }).put('candles', [5, 14], 60.6, 21).put('urn', [3], 62.3, 21, { front: false });

// ---------- terraço de baixo: o columbário e o primeiro jazigo ----------
s.paint([64 * T, 20 * T, 72 * T, LOW * T], (R, where) => {
  const top = LOW * T - 150;
  stoneWall(R, 64 * T, top, 71 * T, LOW * T, s.wallStones, { seed: 31, moss: 0.24, where });
  kit.bays.loculi(
    { paint: (box, draw) => draw(R) },
    { x0: 64.4 * T, x1: 70.6 * T, w: 6.2 * T, cx: 67.5 * T, top: top + 8, base: LOW * T - 18, seed: 5 },
    { rows: 3, up: 8 },
  );
  cornice(R, 63.8 * T, 71.2 * T, top - 6, 11, { seed: 7, h0: 5 });
  crumble(
    R,
    64 * T,
    top - 20,
    72 * T,
    LOW * T,
    s.wallStones,
    (x) => top - 12 + 130 * smooth(69.2 * T, 71.4 * T, x) + (fbm(x, 3, 30, 5) - 0.5) * 20,
    5,
  );
});
vines(64, 21, 66.4, 25, 7, 0.55);
s.put('candles', [4, 21], 66.2, 25).put('candles', [6, 23], 69.4, 25, { front: false });
graves(LOW_GRAVES, LOW);
const tomb = (tx, opts) =>
  s.paint([px(tx) - 104, LOW * T - 220, px(tx) + 104, LOW * T], (R, where) => vault(R, px(tx), LOW * T, { stones: s.baseStones, where, ...opts }));
tomb(78, { half: 82, tall: 118, seed: 3 });
vines(75.4, 21.4, 77, 25, 13, 0.5);
s.put('candelabra', [3, 4], 76.6, 25, { front: false }).put('candelabra', [3, 7], 79.4, 25, { front: false });
tree(83.6, LOW, 132, 12, 0.5);
s.put('angel', [5], 87, 25, { front: false });
s.back.push(['cist', [1], 91 * T, LOW * T], ['cist', [6, false], 98 * T, LOW * T]);
s.put('fence', [12, 9], 94.3, 25, { front: false });
tomb(103.4, { half: 74, tall: 108, seed: 8 });
s.put('candles', [5, 33], 101.4, 25, { front: false }).put('candles', [4, 35], 105.4, 25, { front: false });

// ---------- casa do coveiro ----------
const HOUSE = { x0: 107, x1: 124, top: 21 };
s.paint([HOUSE.x0 * T, HOUSE.top * T, HOUSE.x1 * T, LOW * T], (R, where) => {
  const [x0, x1, floor] = [HOUSE.x0 * T, HOUSE.x1 * T, LOW * T];
  R.area(x0, HOUSE.top * T, x1, floor, (x, y) => {
    if (!where(x, y)) return;
    if (y > floor - 62) {
      const p = planking(x, y, 12, { row: 10, long: 84 }); // lambri
      return R.set(x, y, p.h + (y < floor - 57 ? 3 : 0), p.mat, p.tone - 0.02);
    }
    const bare = fbm(x, y, 24, 5) > 0.63;
    if (bare) return R.set(x, y, (x + Math.floor(y / 5) * 3) % 9 < 1 || y % 5 === 0 ? -1 : 0.4, 'barro', -0.1);
    R.set(x, y, 1.4 + (fbm(x, y, 9, 7) - 0.5) * 1.4, 'reboco', (fbm(x, y, 44, 8) - 0.5) * 0.16 - 0.03);
  });
  // Janelas por onde entra a luz do eclipse
  for (const [tx, seed] of [
    [112.3, 2],
    [118.6, 5],
  ])
    R.area(px(tx) - 30, 21.5 * T, px(tx) + 30, 23.4 * T, (x, y) => {
      const p = casement(x - px(tx) + 17, y - Math.round(21.7 * T), 34, 36, { lit: true, seed, shutters: 8 });
      if (p) R.set(x, y, p.h + 1.6, p.mat, p.tone);
    });
  for (const tx of [109.2, 115.5, 121.8]) {
    spar(R, tx * T, floor, tx * T, HOUSE.top * T, 5, { h0: 5, seed: tx });
    for (const side of [-1, 1]) spar(R, tx * T, 22.4 * T, tx * T + side * 34, HOUSE.top * T + 5, 3.2, { h0: 4, seed: tx + side });
  }
  spar(R, 109 * T, HOUSE.top * T + 6, 122 * T, HOUSE.top * T + 6, 5, { h0: 6, seed: 9 });
});
s.light(112.3 * T, 22.4 * T, 130, 'glass', 0.8).light(118.6 * T, 22.4 * T, 130, 'glass', 0.8);
s.beam(112.3 * T, 17, 21.7 * T, LOW * T, 0.22, { lean: 0.4 }).beam(118.6 * T, 17, 21.7 * T, LOW * T, 0.22, { lean: 0.4 });
s.dangle('lantern', [], 115.5, 22.2);
s.put('shelf', [2, 3], 110.4, 25, { front: false })
  .put('coffin', ['upright', 6, 5], 113.9, 25, { front: false, deck: true })
  .put('coffin', ['lid', 8, -8], 116.7, 25, { front: false, deck: true })
  .put('table', [2], 120, 25, { front: false })
  .put('stool', [2], 121.6, 25)
  .put('bucket', [3], 109.7, 25);

// ---------- porão e o segredo atrás da parede falsa ----------
s.paint([101 * T, 27 * T, 124 * T, 31 * T], (R, where) =>
  stoneWall(R, 101 * T, 27 * T, 124 * T, 31 * T, s.wallStones, { seed: 41, moss: 0.24, where }),
);
s.hall(109, 123, 27, 31, {
  piers: [109.6, 113.6, 118, 122.4],
  r: 10,
  base: 0,
  crown: false,
  vault: 34,
  bays: [null, ['loculi', { rows: 2, up: 4 }], null],
  torches: [2],
});
s.put('coffin', ['bed', 5], 116, 30, { front: false })
  .put('barrel', [3], 110.4, 30, { front: false })
  .put('crate', [12, 4], 111.5, 30)
  .put('bones', [6, 7], 118.9, 30, { front: false });
s.put('dirt', [44, 6], 121.6, 30, { front: false });
s.hall(102, 108, 28, 31, { piers: [], base: 0, crown: false, torches: false });
s.put('candles', [6, 41], 102.7, 30).put('bones', [9, 11, 60, 1.4], 106.2, 30).put('urn', [8], 103.4, 30, { front: false });
kit.roots(s, 102, 122, 28, { every: 130, long: 34 });
kit.webs(s, [
  [109, 27, 30, 1],
  [123, 27, 34, -1],
  [122, 21, 26, -1],
]);

// ---------- a capela sem teto do altar ----------
ruin(s, 125.2, 134.4, LOW, 51, (t) => 96 + 168 * Math.max(0, 1 - Math.abs(t - 0.44) * 2.1), {
  windows: [
    [129.4, 62, 112, 3, 0],
    [126.6, 24, 82, 2, 34],
    [132.3, 24, 82, 2, 34],
  ],
  columns: [125.6, 127.6, 131.2, 133.8],
});
vines(125.2, 20, 128, 25, 21, 0.55);
vines(131.6, 21, 134.4, 25, 23, 0.5);
s.beam(129.4 * T, 62, 19 * T, LOW * T, 0.2, { lean: 0.3 });
s.put('candelabra', [5, 6], 127.2, 25, { front: false })
  .put('candelabra', [5, 9], 131.8, 25, { front: false })
  .put('candles', [6, 45], 125.7, 25)
  .put('candles', [5, 47], 133.4, 25);
tree(136, LOW, 124, 17, 0.7);

// ---------- a luta entre os túmulos ----------
ruin(s, 141.4, 156.4, LOW, 61, (t) => 150 + 96 * Math.cos(t * 9) + 44 * Math.sin(t * 21), {
  windows: [
    [144.5, 56, 108, 3, 30],
    [149.6, 56, 108, 3, 30],
    [154, 46, 104, 2, 30],
  ],
  columns: [142.2, 147, 152, 156],
});
vines(146, 18, 148.6, 25, 27, 0.55);
s.back.push(['cist', [3], 148 * T, LOW * T]);
s.put('candles', [5, 53], 142.5, 25).put('urn', [12, true], 152.6, 25).put('drum', [4], 155.6, 25, { front: false });
tree(157.9, LOW, 112, 23, -0.4);

// ---------- o mausoléu e o piso que cedeu ----------
s.paint([159 * T, 20 * T, 169 * T, 34 * T], (R, where) => {
  stoneWall(R, 159 * T, 20 * T, 169 * T, LOW * T, s.wallStones, { seed: 71, moss: 0.12, where });
  stoneWall(R, 163 * T, LOW * T, 168 * T, 34 * T, s.baseStones, { seed: 73, moss: 0.24, where });
  R.area(163 * T, LOW * T, 168 * T, 34 * T, (x, y) => R.touch(x, y, { tone: -0.34 * smooth(LOW * T, 33 * T, y) }));
});
s.hall(159, 169, 20, LOW, {
  piers: [159.7, 162.6, 168.4],
  r: 12,
  vault: 40,
  base: 40,
  wells: false,
  bays: [
    ['niche', { half: 30, tall: 74, args: [5] }],
    [(S, b) => S.paint([b.cx - 60, b.top, b.cx + 60, b.floor], (R) => rose(R, b.cx, 22.4 * T, 46, { petals: 10, seed: 5, gone: 0.1 }))],
  ],
  torches: [1],
});
s.light(165.5 * T, 22.4 * T, 150, 'glass', 0.8).beam(165.5 * T, 40, 22 * T, 34 * T, 0.32, { lean: 0.06 });
s.block([159 * T - 10, 18 * T, 169 * T, 20 * T + 6], (R) => {
  cornice(R, 159 * T - 7, 169 * T, 19 * T + 12, 14, { seed: 81, h0: 9 });
  skullFrieze(R, 159 * T + 8, 169 * T - 6, 19 * T - 4, 6);
});
s.put('rubble', [9, 56, 3], 161.9, 25).put('rubble', [6, 34, 7], 168.4, 25).put('rubble', [12, 96, 9, 1.4], 165.4, 33, { front: false });
kit.roots(s, 163, 168, 27, { every: 60, long: 70 });

// ---------- luz do eclipse, capim e silhuetas ----------
for (const [tx, row, r, force] of [
  [6, 13.5, 420, 0.6],
  [19, 12.6, 440, 0.7],
  [33, 12.6, 440, 0.7],
  [46, 13, 420, 0.65],
  [61, 14, 400, 0.6],
  [72, 16.6, 430, 0.66],
  [85, 16.6, 440, 0.66],
  [98, 16.6, 420, 0.62],
  [129.4, 16.4, 430, 0.7],
  [142, 16.4, 430, 0.66],
  [154, 16.4, 420, 0.66],
])
  s.light(tx * T, row * T, r, 'moon', force);
const weeds = [
  ['grass', [16, 1, 40], 24],
  ['grass', [22, 4, 60], 34],
  ['grass', [12, 7, 26], 18],
  ['rubble', [4, 24, 3], 18],
];
s.scatter(13, 54, 21, weeds, { every: 84, seed: 5 });
s.scatter(64, 107, 25, weeds, { every: 92, seed: 7 });
s.scatter(124, 159, 25, weeds, { every: 88, seed: 9 });
for (const [x0, x1, floor] of [
  [16, 54, HIGH],
  [64, 106, LOW],
  [124, 158, LOW],
])
  s.halls.push({ x0: x0 * T, x1: x1 * T, top: 0, floor: floor * T, seed: x0 });
s.halls = s.halls.filter((H) => H.top === 0);
s.foreground(['branches'], ['graves', 'spears'], { every: 520, seed: 3 });

export default s;
