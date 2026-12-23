// Fase 6, Claustro dos Lamentos: o cenário em cima da planta de scripts/maps/claustro.mjs (medidas em tiles). Duas
// galerias em volta de um jardim sob a lua, com as criptas embaixo; perto da saída, a carne do Covil já tomou a pedra.
import { TOMBS } from '../../../maps/claustro.mjs';
import { column } from '../architecture.mjs';
import { crumble, rose, tracery } from '../gothic.mjs';
import { deadTree, ivy } from '../greenery.mjs';
import { stoneKit } from '../kits/stone.mjs';
import { CLOISTER } from '../looks.mjs';
import { fbm, hash } from '../noise.mjs';
import { tendrils } from '../organic.mjs';
import { doorway, opening, shutDoor } from '../ornaments.mjs';
import { TILE as T } from '../plan.mjs';
import { Stage } from '../stage.mjs';
import { graveyard, moonlitSky } from '../vistas/night.mjs';

/** O jardim: de onde até onde (colunas), e o chão (linha) */
const GARDEN = { x0: 30, x1: 90, floor: 16 };
const look = { ...CLOISTER, earth: [[GARDEN.x0, GARDEN.floor, GARDEN.x1, GARDEN.floor + 1]] };
const kit = stoneKit({ flutes: 5 });
const s = new Stage('claustro', look, kit, {
  chunks: [8, 2],
  tombs: [[GARDEN.x0, 0, GARDEN.x1 - GARDEN.x0], ...TOMBS], // a primeira linha do jardim é céu
  far: (w, h) => moonlitSky(w, h, look.far, { moon: [700, 152, 34] }),
  mid: (w, h) => graveyard(w, h, look.mid),
});
const door = (draw, tx, floor, half = 32, spring = 54) =>
  s.paint([tx * T - half - 24, floor * T - spring - half - 24, tx * T + half + 24, floor * T], (R) =>
    draw(R, Math.round(tx * T), half, floor * T - spring, half * 0.98, floor * T, { seed: tx }),
  );

// ---------- galeria oeste ----------
s.hall(1, 30, 7, 16, {
  piers: [1.5, 6.6, 12.4, 18.2, 24, 29.4],
  r: 13,
  vault: 70,
  bays: [null, ['window', { lights: 2 }], ['niche', { args: [3], candles: true }], ['window', { lights: 2 }], ['fresco', { h: 84 }]],
  torches: [1, 3],
});
door(shutDoor, 4, 16, 30, 50);
s.put('drum', [4], 7.6, 15).put('urn', [2], 10.4, 15).put('candelabra', [5, 2], 24.9, 15, { front: false });

// ---------- jardim: arcada em ruínas ----------
const FLOOR = GARDEN.floor * T;
/** Altura que sobrou da parede (px acima do chão): alta junto das galerias, um rasgo no meio de cada lado */
const ruin = (x) => {
  const t = x / T;
  const hump = (at, w, d) => d * Math.exp(-(((t - at) / w) ** 2));
  return 178 + hump(30, 3.4, 90) + hump(90, 3.6, 100) - hump(42.6, 2.9, 118) - hump(76.5, 3.6, 124) - hump(60, 9, 60) + (fbm(x, 3, 90, 4) - 0.5) * 60;
};
s.paint([GARDEN.x0 * T, 0, GARDEN.x1 * T, FLOOR], (R, where) => {
  const bays = [32.7, 38.1, 47.4, 71.6, 81.2, 86.6];
  const [half, spring, rise] = [66, FLOOR - 92, 74];
  for (const c of bays) {
    const cx = Math.round(c * T);
    opening(R, cx, half, spring, rise, FLOOR, { seed: cx, sill: 34 });
    tracery(R, cx, half, spring, rise, FLOOR - 34, { lights: 3, seed: cx, gone: 0.16 });
  }
  for (const c of [30.2, 35.4, 40.8, 44.8, 50, 69, 74.2, 78.6, 83.9, 89.6]) column(R, Math.round(c * T), FLOOR - 196, FLOOR, 12, { flutes: 5 });
  crumble(R, GARDEN.x0 * T, 0, GARDEN.x1 * T, FLOOR, s.wallStones, (x) => FLOOR - ruin(x));
  ivy(R, 30 * T, FLOOR - 250, 37 * T, FLOOR - 40, 5, { cover: 0.62 });
  ivy(R, 45 * T, FLOOR - 190, 51 * T, FLOOR - 60, 7, { cover: 0.5 });
  ivy(R, 68 * T, FLOOR - 190, 74 * T, FLOOR - 50, 9, { cover: 0.55 });
  ivy(R, 82 * T, FLOOR - 260, 90 * T, FLOOR - 40, 11, { cover: 0.66 });
});
// Fachada da capela no meio do jardim, com a rosácea contra a lua
const FACADE = { cx: 59.5 * T, top: 96, half: 196 };
s.paint([FACADE.cx - FACADE.half - 20, 60, FACADE.cx + FACADE.half + 20, FLOOR], (R, where) => {
  const { cx, top, half } = FACADE;
  const gable = (x) => top + Math.max(0, Math.abs(x - cx) - 34) * 0.86 + (fbm(x, 5, 40, 13) - 0.5) * 34 + (x > cx + 70 ? 42 : 0);
  const stones = s.baseStones;
  R.area(cx - half, 60, cx + half, 14 * T, (x, y) => {
    if (!where(x, y)) return;
    const b = stones(x, y);
    if (y + (0.5 - b.v) * b.h < gable(x + (0.5 - b.u) * b.w)) return;
    const h = b.d <= 0 ? 1 : 4 + (hash(b.id, 1, 3) - 0.5) * 1.6 + Math.min(1.6, b.d * 0.7) + (fbm(x, y, 9, 21) - 0.5) * 2;
    R.set(
      x,
      y,
      h,
      b.d <= 0 ? 'junta' : hash(b.id, 8, 3) < 0.3 ? 'pedraClara' : fbm(x, y * 0.5, 50, 23) > 0.6 ? 'pedraUmida' : 'pedra',
      (hash(b.id, 10, 3) - 0.5) * 0.12,
    );
  });
  for (const c of [-150, 150]) {
    opening(R, cx + c, 26, 13 * T - 104, 40, 13 * T, { seed: c + 200, sill: 20 });
  }
  rose(R, cx, 262, 74, { petals: 12, seed: 5, gone: 0.1 });
  for (const c of [-106, 106]) column(R, cx + c, 236, 13 * T, 11, { flutes: 5 });
  ivy(R, cx - half, top + 60, cx - 60, 13 * T, 15, { cover: 0.66 });
  ivy(R, cx + 80, top + 130, cx + half, 13 * T, 17, { cover: 0.58 });
});
s.hang([36 * T, 60, 52 * T, FLOOR + 4], (R) => deadTree(R, 42.9 * T, FLOOR, 172, 3, { lean: 0.35 }));
s.hang(
  [70 * T, 90, 88 * T, FLOOR + 4],
  (R) => (deadTree(R, 76.9 * T, FLOOR, 150, 8, { lean: -0.5 }), deadTree(R, 88 * T, FLOOR, 96, 12, { lean: 0.7 })),
);
s.hang([62 * T, 180, 72 * T, 14 * T + 4], (R) => deadTree(R, 66.6 * T, 14 * T, 84, 14, { lean: 0.8 }));
s.tomb(TOMBS[0], 'knight', 2).tomb(TOMBS[1], 'plain', 5).tomb(TOMBS[2], 'broken', 3);
for (const [kind, seed, tx, row, front] of [
  ['cross', 1, 31.8, 15, false],
  ['round', 2, 33.6, 15],
  ['slab', 3, 39.6, 15, false],
  ['round', 4, 45.9, 15, false],
  ['obelisk', 5, 48.3, 15, false],
  ['cross', 6, 50.2, 15],
  ['round', 7, 68.8, 15, false],
  ['cross', 8, 73.9, 15, false],
  ['slab', 9, 77.9, 15],
  ['round', 10, 78.9, 15, false],
  ['cross', 12, 87.2, 15],
  ['round', 13, 88.6, 15, false],
])
  s.put('headstone', [kind, seed], tx, row, { front: Boolean(front ?? true) });
s.put('angel', [1], 53, 13, { front: false }).put('angel', [2], 65.4, 13, { front: false, flip: true });
s.put('well', [1], 85.2, 15, { front: false }).put('fence', [11, 2], 37, 15, { front: false }).put('fence', [9, 5], 72.4, 15, { front: false });
s.put('candles', [5, 3], 56.4, 12)
  .put('candles', [5, 7], 62.4, 12)
  .put('candelabra', [5, 4], 57.4, 12, { front: false })
  .put('candelabra', [5, 6], 61.6, 12, { front: false });
for (const [tx, r, force] of [
  [33, 420, 0.5],
  [45, 460, 0.6],
  [59.5, 420, 0.7],
  [74, 460, 0.6],
  [86, 420, 0.5],
])
  s.light(tx * T, 120, r, 'moon', force);
s.beam(47 * T, 90, 0, FLOOR, 0.16)
  .beam(60 * T, 110, 40, 13 * T, 0.2)
  .beam(77 * T, 100, 0, FLOOR, 0.16);
s.scatter(
  30.4,
  90,
  15,
  [
    ['grass', [16, 1, 40], 24],
    ['grass', [22, 4, 60], 34],
    ['rubble', [5, 30, 3], 22],
    ['grass', [12, 7, 26], 18],
  ],
  { every: 74, seed: 5 },
);

// ---------- galeria leste ----------
s.hall(90, 121, 6, 16, {
  piers: [90.6, 95.4, 101.8, 107.4, 113, 118.6],
  r: 14,
  vault: 82,
  bays: [
    ['window', { lights: 2 }],
    ['niche', { args: [6] }],
    ['window', { lights: 3 }],
    ['fresco', { h: 92 }],
    ['niche', { half: 40, prop: 'angel', args: [3] }],
  ],
  torches: [0, 2, 4],
});
s.put('candles', [5, 9], 92.6, 15).put('drum', [6], 105.6, 15).put('bones', [6, 3], 110.6, 15).put('urn', [7], 117.4, 15);

// ---------- depois do portão: a carne do Covil ----------
s.hall(123, 145, 7, 16, {
  piers: [123.6, 128.6, 133.8, 139, 144.4],
  r: 13,
  vault: 72,
  bays: [['glass', { half: 40 }], ['niche', { args: [8] }], ['loculi', { sealed: 0.2 }], null],
  torches: [1, 3],
});
s.paint([137 * T, 7 * T, 145 * T, 16 * T], (R) => {
  // Saem de trás do arco da porta, que é pintado depois
  tendrils(R, 142.6 * T, 14.4 * T, { n: 11, reach: 190, r: 8, seed: 5, from: Math.PI * 0.93, to: Math.PI * 2.07, start: 16, h0: -5 });
  tendrils(R, 142.6 * T, 14.4 * T, { n: 15, reach: 130, r: 4, seed: 8, from: Math.PI * 0.95, to: Math.PI * 2.05, start: 16, h0: -3 });
  tendrils(R, 145 * T, 8.2 * T, { n: 6, reach: 130, r: 6, seed: 9, from: Math.PI * 0.62, to: Math.PI * 1.06, h0: -1 });
});
door(doorway, 142.6, 16, 30, 52);
s.light(142.6 * T, 14.6 * T, 150, 'ember', 0.9);
s.put('urn', [9], 131.2, 15).put('bones', [9, 14, 60, 1.4], 137, 15);

// ---------- criptas: a capela onde se cai ----------
s.hall(40, 56, 25, 34, {
  piers: [40.7, 45.6, 48.4, 53.6, 55.4],
  r: 12,
  vault: 54,
  bays: [
    ['loculi', { rows: 4 }],
    null,
    [
      ['niche', { half: 60, rise: 76, tall: 96, prop: null, depth: 9 }],
      ['boneRose', { r: 40, y: 34 * T - 116 }],
    ],
    null,
  ],
  torches: [0, 3],
});
s.beam(43.5 * T, 44, 16 * T, 34 * T, 0.42).light(43.5 * T, 17 * T, 170, 'moon', 0.8);
s.put('rubble', [11, 70, 9, 1.3], 43.8, 33).put('pew', [2], 47, 33, { front: false }).put('candelabra', [5, 8], 54.4, 33, { front: false });
s.put('headstone', ['slab', 21], 41.6, 33, { front: false });

// ---------- ala oeste ----------
s.hall(34, 40, 25, 37, { piers: [34.4, 39.4], r: 10, bays: ['plain'], base: 30, torches: false });
s.hall(1, 34, 27, 38, {
  piers: [1.6, 6.2, 12, 17.6, 23.2, 28.8, 33.2],
  r: 15,
  vault: 80,
  bays: [
    ['niche', { half: 48, tall: 120, args: [1] }],
    ['bones', { h: 150 }],
    ['loculi', {}],
    ['niche', { args: [4], candles: true }],
    ['bones', { h: 150 }],
    ['loculi', { cols: 1 }],
  ],
  torches: [1, 3, 5],
});
s.put('plinth', [], 3.5, 37)
  .put('candles', [5, 21], 5.4, 37)
  .put('bones', [14, 31, 96, 1.8], 26.4, 37)
  .put('tomb', ['knight', 7], 15.4, 36, { front: false });
s.dangle('chandelier', [], 20.4, 30.4).dangle('cage', [], 9.4, 30);
s.put('urn', [11], 31.4, 37).put('urn', [12, true], 32.2, 37).put('rubble', [7, 40, 17], 21.2, 37);

// ---------- ala leste: fosso, refeitório e cofre ----------
s.hall(56, 60, 27, 34, { piers: [59.4], r: 11, bays: [], torches: [0] });
s.hall(60, 68, 26, 36, { piers: [60.8, 67.2], r: 10, base: 0, bays: ['loculi'], torches: false });
s.hall(68, 96, 25, 34, {
  piers: [68.6, 74.4, 80.2, 86, 91.8, 95.4],
  r: 14,
  vault: 66,
  bays: [['blind', {}], ['fresco', { h: 80 }], ['niche', { args: [2], candles: true }], ['fresco', { h: 80 }], null],
  torches: [0, 2, 4],
});
s.put('table', [1], 72, 33, { front: false }).put('monk', [1], 70.4, 33, { front: false }).put('monk', [2], 73.7, 33, { front: false, flip: true });
s.put('table', [2], 85.4, 33, { front: false })
  .put('monk', [3], 83.8, 33, { front: false })
  .put('stool', [2], 87.2, 33)
  .put('barrel', [2], 93.6, 33, { front: false });
s.dangle('chandelier', [], 77.4, 26.8).dangle('chandelier', [], 89, 26.8);
s.put('bones', [7, 23], 79.6, 33).put('urn', [14, true], 90.6, 33);
s.hall(96, 112, 24, 36, {
  piers: [96.6, 101.6, 106.8, 111.4],
  r: 15,
  vault: 74,
  bays: [
    ['bones', { h: 160 }],
    [
      ['blind', { half: 62, tall: 150 }],
      ['banner', { y: 36 * T - 250, length: 130 }],
    ],
    ['niche', { half: 48, tall: 128, args: [5] }],
  ],
  torches: [0, 1, 2],
});
s.put('plinth', [], 110.4, 35)
  .put('ingots', [2], 108.4, 35, { front: false })
  .put('candles', [6, 33], 107.6, 35)
  .put('urn', [16], 98, 35)
  .put('bones', [12, 41, 80, 1.5], 104, 35);

// ---------- poço da grade ----------
kit.webs(s, [
  [1, 7, 44, 1],
  [30, 7, 30, -1],
  [120, 6, 46, -1],
  [1, 27, 50, 1],
  [40, 25, 34, 1],
  [96, 24, 40, 1],
  [112, 24, 44, -1],
  [145, 7, 30, -1],
]);
s.hall(114, 118, 17, 36, { piers: [], base: 30, torches: false, crown: false });
s.torch(114.7 * T, 22.6 * T).torch(117.3 * T, 30.4 * T);

// ---------- câmaras secretas ----------
s.put('candles', [4, 51], 103.6, 4).put('bones', [5, 53], 101.8, 4, { front: false });
s.put('urn', [21], 26.4, 40).put('bones', [7, 55], 28.4, 40).put('candles', [4, 57], 21, 40);
kit.roots(s, 2, 29, 9, { every: 190, long: 60 });
kit.roots(s, 41, 55, 27, { every: 120, long: 60 });
kit.roots(s, 2, 33, 29, { every: 170, long: 84 });
kit.roots(s, 69, 111, 27, { every: 200, long: 70 });

const junk = [
  ['rubble', [6, 34, 3], 26],
  ['bones', [5, 4], 26],
  ['urn', [5, true], 14],
  ['rubble', [5, 26, 8], 22],
  ['drum', [5], 26],
];
for (const [x0, x1, row] of [
  [8, 29, 15],
  [91, 119, 15],
  [128, 138, 15],
  [9, 32, 37],
  [47, 55, 33],
  [69, 95, 33],
  [97, 110, 35],
])
  s.scatter(x0, x1, row, junk, { every: 230, seed: row + x0 });
s.halls.push({ x0: GARDEN.x0 * T, x1: GARDEN.x1 * T, top: 0, floor: FLOOR, seed: 1 });
s.foreground(['roots', 'chains'], ['rubble', 'skulls'], { every: 460 });
// No jardim, galhos em cima e lápides embaixo
s.silhouettes = s.silhouettes.map(([name, x, y]) => [
  x > GARDEN.x0 * T && x < GARDEN.x1 * T && y < 20 * T ? { roots: 'branches', chains: 'branches', rubble: 'graves', skulls: 'graves' }[name] : name,
  x,
  y,
]);

export default s;
