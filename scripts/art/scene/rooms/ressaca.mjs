// Fase 9, Praia da Ressaca: o cenário em cima da planta de scripts/maps/ressaca.mjs (medidas em tiles). A areia em que o mar o
// largou, no fim da tarde; a gruta dos contrabandistas debaixo da falésia de giz; o alto do penhasco, onde um cavaleiro morreu
// de joelhos; e a praia de lá, com a baleia, os navios encalhados, o casco virado do altar e o portão do Porto.
import { arch, column, wall as stoneWall } from '../architecture.mjs';
import { crumble } from '../gothic.mjs';
import { hold, mast, spar } from '../harbor.mjs';
import { SHORE } from '../looks-sea.mjs';
import { kelp, net, reef, ribbons, rope, sail } from '../marine.mjs';
import { fbm, hash } from '../noise.mjs';
import { tendrils } from '../organic.mjs';
import { chain, opening } from '../ornaments.mjs';
import { TILE as T } from '../plan.mjs';
import { ruin } from '../ruins.mjs';
import { chalkWall, hangingPlanks, strandedWhale, upturnedKeel, wreckFrames } from '../shoreline.mjs';
import { Stage } from '../stage.mjs';
import { gloaming, skerries } from '../vistas/shore.mjs';

/** Linhas do chão: a primeira praia, o alto do penhasco e a praia de lá; onde a areia vira o cais velho */
const [SHOREROW, CLIFF, FAR_SHORE, QUAY] = [26, 16, 20, 178];
const HULL = { x0: 136, x1: 149, top: 14, bottom: 18 };
const BOAT = [18, 25, 3];
const CARGO = [23, 24, 3];
const look = {
  ...SHORE,
  regions: [
    { skin: 'seacave', x0: 0, y0: 0, x1: 95, y1: 40 },
    {
      skin: 'strand',
      x0: 0,
      y0: SHOREROW,
      x1: 28,
      y1: 40,
      buried: [
        ['bottle', 11.6, 34, 1],
        ['hull', 13.3, 60, 4],
        ['skull', 18.2, 36, 5],
        ['anchor', 21.6, 52, 6],
        ['bones', 25.2, 40, 9],
      ],
    },
    { skin: 'bluff', x0: 74, y0: CLIFF, x1: 95, y1: 40 },
    {
      skin: 'strand',
      x0: 95,
      y0: FAR_SHORE,
      x1: QUAY,
      y1: 40,
      buried: [
        ['bones', 97.4, 40, 11],
        ['bottle', 101.6, 34, 2],
        ['anchor', 107.4, 54, 13],
        ['skull', 112.2, 38, 14],
        ['hull', 119.4, 56, 15],
        ['bones', 128.4, 42, 16],
        ['skull', 155.8, 36, 17],
        ['hull', 159.6, 58, 18],
        ['bottle', 167.6, 36, 3],
        ['bones', 169.8, 50, 19],
      ],
    },
    { skin: 'bluff', x0: 114, y0: 16, x1: 118, y1: FAR_SHORE },
    { skin: 'bluff', x0: 171, y0: 17, x1: 175, y1: FAR_SHORE },
    { skin: 'hull', x0: HULL.x0, y0: HULL.top, x1: HULL.x1, y1: HULL.bottom },
  ],
};
const kit = { chain, bays: {} };
const s = new Stage('ressaca', look, kit, {
  chunks: [8, 2],
  // Céu: a linha de cima toda e a coluna da esquerda, que é mar; o bote e a carga são objetos
  tombs: [[0, 0, 192], ...Array.from({ length: 30 }, (_, i) => [0, i + 1, 1]), BOAT, CARGO, [CARGO[0], CARGO[1] + 1, CARGO[2]]],
  far: (w, h) => gloaming(w, h, look.far),
  mid: (w, h) => skerries(w, h, look.mid),
});
const px = (v) => Math.round(v * T);
const back = { front: false };
/** Parede de giz no fundo de uma gruta (tiles); `edge(x, y)` = até onde ela vai */
const cavern = (x0, y0, x1, y1, seed, edge = () => true) =>
  s.paint([px(x0), px(y0), px(x1), px(y1)], (R, where) =>
    chalkWall(R, px(x0), px(y0), px(x1), px(y1), { seed, where: (x, y) => edge(x, y) && where(x, y) }),
  );
/** Tira de pano em farrapos que o vento leva para a direita, a partir de (x, y) */
const streamer = (R, x, y, long, seed, mat) =>
  R.area(x, y - 12, x + long, y + 26, (a, b) => {
    const t = (a - x) / long;
    const mid = y + Math.sin(t * 7 + seed) * 5 * t + t * 6;
    if (Math.abs(b - mid) > 8 * (1 - t * 0.55) || t > 0.7 + 0.3 * hash(Math.floor((b - mid + 40) / 4), seed)) return;
    R.max(a, b, 6 + Math.sin(t * 9 + seed) * 2.4, mat, -t * 0.08);
  });
/** Algas e corais no fundo, entre as colunas a e b, no piso `row` */
const garden = (a, b, row, seed, { size = 20, every = 46, tall = 80 } = {}) => {
  const bed = (x) => s.ground(x / T, row - 0.5);
  s.hang([px(a) - 20, px(row - 4), px(b) + 20, px(row) + 8], (R) => {
    ribbons(R, px(a), px(b), px(row), 20, seed, { every: 6 });
    reef(R, px(a) + 8, px(b) - 8, (x) => bed(x) + 4, seed, { every, size, kinds: [0, 1, 2, 4] });
    for (let x = px(a) + 20, i = 0; x < px(b) - 14; x += 50 + hash(i, 3, seed) * 60, i++)
      kelp(R, Math.round(x), bed(x) + 6, tall * (0.6 + hash(i, 4, seed) * 0.7), seed * 7 + i);
  });
};

// ---------- onde o mar o largou ----------
s.afloat('buoy', [9, 2], 3.2, { dip: 14 }).afloat('barrel', [4], 8.1, { dip: 20 });
s.hang([px(12.4), px(17), px(20), px(SHOREROW)], (R) => {
  // Mastro partido, fincado na areia, com o que sobrou da vela
  const [x, y] = [px(16.4), SHOREROW * T];
  spar(R, x, y + 2, x + 44, y - 196, 7.4, { h0: 5, seed: 3, end: 5 });
  const [yx, yy] = [x + 32, y - 142];
  sail(R, yx - 58, yy + 3, 108, 74, 5, { h0: 6 });
  spar(R, yx - 72, yy + 12, yx + 66, yy - 10, 3.4, { h0: 11, seed: 8 });
  rope(R, [x + 42, y - 190], [x - 70, y - 4], 12, { r: 1, h0: 4 });
  rope(R, [x + 42, y - 188], [x + 112, y - 34], 10, { r: 1, h0: 4 });
});
s.put('driftwood', [84, 1], 11.1, 25, back).put('jetsam', [3], 14.4, 25).put('crate', [13, 2], 15.4, 25, back).put('barrel', [2], 17.1, 25, back);
s.put('coil', [3], 13.4, 25).put('gristle', [2, 0.8], 9.9, 25);
s.back.push(['capsized', [1], px(BOAT[0] + BOAT[2] / 2), SHOREROW * T], ['cargo', [1], px(CARGO[0] + CARGO[2] / 2), SHOREROW * T]);
s.put('anchor', [2], 21.9, 25, back).put('jetsam', [1], 22.5, 25).put('gristle', [5, 0.9], 27.1, 25);

// ---------- o mergulho por baixo do penhasco ----------
cavern(27.4, SHOREROW, 50.6, 32.4, 5);
garden(28, 32, 32, 3);
garden(33, 45, 32, 5, { tall: 44 });
garden(46, 50, 32, 9);
s.put('amphora', [6, true, true], 34.6, 31)
  .put('chest', [false, 5, true], 42.6, 31, back)
  .put('cannon', [2, true], 44.4, 31, back)
  .put('bones', [6, 4], 36.6, 31, back);
for (const [tx, ty] of [
  [30, 29],
  [35, 30],
  [43, 30],
  [48, 28.6],
])
  s.light(tx * T, ty * T, 150, 'spore', 0.6);

// ---------- a gruta: a carne que veio com ele e a gaiola dos contrabandistas ----------
// No alto da fenda o giz termina lascado, camada por camada, contra o céu
const lip = (y) => 72.8 * T + (y - 11 * T) * 0.17 + (hash(Math.floor((y + 4 * Math.sin(y * 0.3)) / 13), 5) - 0.5) * 30 + (fbm(3, y, 7, 5) - 0.5) * 12;
cavern(45.4, 11, 75, 26.4, 7, (x, y) => y > CLIFF * T || x < lip(y));
s.paint([px(47), px(16), px(62), px(26)], (R) =>
  tendrils(R, px(54), px(24.6), { n: 13, reach: 150, r: 7, seed: 5, from: -Math.PI * 1.04, to: Math.PI * 0.04, start: 12 }),
);
s.put('remains', [1], 53.2, 25, back).put('gristle', [7, 1.1], 50.6, 25, back).put('gristle', [9, 0.8], 56.7, 25);
s.light(53.6 * T, 23.6 * T, 230, 'heart', 1.15);
s.put('crabPot', [4], 47, 25, back);
s.paint([px(57.6), px(16.6), px(60), px(26)], (R) => {
  spar(R, 58.7 * T, 26 * T, 58.7 * T, 17 * T, 5, { h0: 4, seed: 12 });
  spar(R, 57 * T, 18.4 * T, 60.4 * T, 18.2 * T, 4, { h0: 6, seed: 14 });
});
s.dangle('lantern', [], 57.6, 19.2);
s.put('barrel', [11], 58.2, 25, back).put('crate', [13, 7], 59.6, 25, back).put('coil', [6], 60.9, 25);
s.light(62 * T, 21.4 * T, 120, 'candle', 0.8);
s.put('chest', [true, 3], 64.4, 25, back).put('bones', [5, 9], 62.6, 25);
s.put('bones', [7, 13], 68.6, 25, back).put('jetsam', [4], 72.4, 25);
// A claridade que entra pelo alto da fenda
s.light(74.6 * T, 13 * T, 330, 'glass', 1)
  .light(71.6 * T, 19 * T, 210, 'glass', 0.6)
  .beam(75 * T, 34, 12 * T, 26 * T, 0.3, { lean: -0.32 });
// O esconderijo atrás da parede falsa
s.put('chest', [true, 8], 65.8, 15, back).put('candles', [5, 3], 63.2, 15).put('crate', [12, 9], 67.4, 15, back).put('coil', [8], 62.6, 15, back);

// ---------- o alto do penhasco ----------
s.put('kneeler', [1], 80.05, 15, back);
s.put('relic', [1], 77.2, 15, back)
  .put('relic', [2, true], 78.4, 15, back)
  .put('relic', [5], 83.3, 15, back)
  .put('relic', [7, true], 91.6, 15, back)
  .put('relic', [9], 76, 15, back);
ruin(s, 85, 91.4, CLIFF, 14, (t) => 206 - 150 * t + 40 * Math.sin(t * 13), { windows: [[87, 26, 118, 2, 40]], columns: [85.4] });
s.hang([px(74), px(6), px(96), px(CLIFF)], (R) => {
  for (const [x, tall, seed, mat] of [
    [82.2, 190, 3, 'pano'],
    [84.4, 224, 6, 'panoGasto'],
    [93.6, 170, 9, 'pano'],
  ]) {
    spar(R, x * T, CLIFF * T + 2, x * T + 9, CLIFF * T - tall, 3, { h0: 5, seed, end: 2 });
    streamer(R, x * T + 8, CLIFF * T - tall + 14, 92, seed, mat);
  }
});
s.put('rubble', [7, 44, 3], 90.6, 15);
// O que o mar trouxe até aqui em cima: onde a lâmina corta pela primeira vez
s.put('crate', [14, 41], 86.3, 15, back)
  .put('barrel', [42], 87.3, 15, back)
  .put('crate', [12, 43], 88.9, 15, back)
  .put('barrel', [44], 91.9, 15, back);
s.scatter(
  74,
  95,
  15,
  [
    ['grass', [16, 1, 40], 24],
    ['grass', [22, 4, 60], 34],
    ['rubble', [4, 24, 3], 18],
  ],
  { every: 74, seed: 5 },
);

// ---------- a baleia ----------
s.hang([px(94), px(9), px(114), px(FAR_SHORE)], (R) => strandedWhale(R, 98.6 * T, 112.6 * T, FAR_SHORE * T, 3));
s.put('crabPot', [6], 112.8, 19, back).put('jetsam', [6], 105.8, 19);

// ---------- o navio de pé na areia ----------
s.hang([px(115), px(4), px(136), px(FAR_SHORE)], (R) => {
  wreckFrames(R, 118.6 * T, 130.6 * T, FAR_SHORE * T, { tall: 150, dir: 1, seed: 5 });
  mast(R, 123.4 * T, FAR_SHORE * T - 8, 330, { lean: 88, yard: 140, at: 0.6, cloth: 92, seed: 6, shrouds: 44, h0: 3 });
});
s.put('barrel', [15], 120.6, 19, back).put('crate', [13, 16], 122, 19, back).put('anchor', [8], 131.6, 19, back).put('jetsam', [8], 125.2, 19);

// ---------- o altar, dentro do casco virado ----------
const PIT = { x0: 133, x1: 153, floor: 24 };
s.paint([px(PIT.x0), px(17.6), px(PIT.x1), px(PIT.floor)], (R, where) => {
  const [x0, x1, y0, y1] = [px(PIT.x0), px(PIT.x1), px(17.6), px(PIT.floor)];
  hold(R, x0, y0, x1, y1, {
    seed: 5,
    ribs: 46,
    where: (x, y) => where(x, y) && x > x0 + 30 + (fbm(x, y, 30, 3) - 0.5) * 70 && x < x1 - 30 + (fbm(x, y, 30, 4) - 0.5) * 70,
    holes: [
      [138.2 * T, 20.4 * T, 34, 22],
      [147.8 * T, 20 * T, 40, 25],
    ],
  });
});
s.hang([px(HULL.x0) - 8, px(HULL.top) - 12, px(HULL.x1) + 8, px(HULL.bottom) + 60], (R) => {
  hangingPlanks(R, px(HULL.x0) + 2, px(HULL.x1) - 2, px(HULL.bottom), 40, 7);
  for (const x of [136.4, 148.5]) spar(R, x * T, px(PIT.floor), x * T, px(HULL.bottom) - 4, 6.4, { h0: 9, seed: x });
});
s.block([px(HULL.x0), px(HULL.top) - 12, px(HULL.x1), px(HULL.bottom)], (R) => upturnedKeel(R, px(HULL.x0) + 6, px(HULL.x1) - 6, px(HULL.top), 5));
s.dangle('lantern', [], 138.6, 19.6).dangle('lantern', [], 146, 19.4);
s.light(138.2 * T, 20.4 * T, 150, 'glass', 0.6).light(147.8 * T, 20 * T, 160, 'glass', 0.6);
s.put('candelabra', [5, 2], 140.2, 23, back)
  .put('candelabra', [5, 6], 143.8, 23, back)
  .put('candles', [6, 9], 139, 23)
  .put('candles', [5, 12], 145.2, 23);
s.put('barrel', [21], 137.3, 23, back).put('crate', [14, 22], 150, 23, back).put('coil', [9], 136.6, 23);

// ---------- os varais dos pescadores ----------
s.hang([px(152), px(8), px(178), px(FAR_SHORE)], (R) => {
  const posts = [
    [155, 168],
    [159.4, 182],
    [164.2, 160],
    [168.8, 176],
  ];
  for (const [x, tall] of posts) spar(R, x * T, FAR_SHORE * T + 2, x * T + 5, FAR_SHORE * T - tall, 5, { h0: 5, seed: x, end: 3.4 });
  posts.slice(1).forEach(([x, tall], i) => {
    const [a, b] = [posts[i], [x, tall]];
    rope(R, [a[0] * T + 5, FAR_SHORE * T - a[1] + 10], [b[0] * T + 5, FAR_SHORE * T - b[1] + 10], 20, { r: 1.1, h0: 7 });
    net(R, a[0] * T + 16, b[0] * T - 8, FAR_SHORE * T - Math.min(a[1], b[1]) + 16, 62 + i * 9, 4 + i, { sag: 18, h0: 5 });
  });
});
s.put('boat', [8, false, 7], 157.4, 19, back)
  .put('crabPot', [12], 162.4, 19, back)
  .put('crabPot', [14], 163.5, 19)
  .put('barrel', [23], 167, 19, back)
  .put('driftwood', [70, 5], 169.6, 19, back)
  .put('jetsam', [9], 160.4, 19);

// ---------- o cais velho e o portão do Porto ----------
const GATE = { x0: 183, x1: 191, top: 9.6 };
s.paint([px(GATE.x0) - 16, px(GATE.top) - 44, 192 * T, px(FAR_SHORE)], (R, where) => {
  const [x0, x1, top, floor] = [px(GATE.x0), 192 * T, px(GATE.top), px(FAR_SHORE)];
  stoneWall(R, x0, top, x1, floor, s.baseStones, { seed: 21, moss: 0.24, where });
  opening(R, 188.3 * T, 62, 18 * T, 56, floor, { seed: 9, sill: 0 });
  arch(R, 188.3 * T, 18 * T, 62, 56, floor, { band: 13, seed: 4, h0: 4 });
  for (const x of [183.5, 185.8]) column(R, px(x), top + 26, floor, 12, { flutes: 0 });
  crumble(R, x0 - 16, top - 44, x1, floor, s.baseStones, (x) => top - 6 + 74 * Math.max(0, 1 - (x - x0) / 90) + (fbm(x, 3, 44, 13) - 0.5) * 34, 4);
});
s.put('dockLamp', [96, 3], 184.6, 19, back).put('dockLamp', [84, 7], 179.6, 19, back);
s.put('bollard', [2], 178.9, 19)
  .put('barrel', [31], 182, 19, back)
  .put('crate', [13, 32], 180.9, 19, back)
  .put('crate', [10, 33], 182.7, 19)
  .put('coil', [12], 186, 19);

// ---------- a última luz do dia, a claridade do temporal e as silhuetas ----------
s.light(-60, 23 * T, 800, 'sun', 1)
  .light(7 * T, 21 * T, 520, 'sun', 0.7)
  .light(20 * T, 19 * T, 460, 'sun', 0.5);
for (const [tx, row, r, force] of [
  [77, 7, 430, 0.66],
  [88, 7, 420, 0.62],
  [99, 9.4, 440, 0.66],
  [111, 9.4, 440, 0.66],
  [123, 9.4, 430, 0.62],
  [134, 9.4, 380, 0.5],
  [152, 9.4, 400, 0.56],
  [163, 9.4, 440, 0.64],
  [175, 9.4, 430, 0.62],
  [187, 9.4, 360, 0.5],
])
  s.light(tx * T, row * T, r, 'moon', force);
s.scatter(
  96,
  132,
  19,
  [
    ['jetsam', [11], 24],
    ['jetsam', [12], 24],
    ['grass', [12, 7, 26], 18],
  ],
  { every: 150, seed: 7 },
);
s.scatter(
  153,
  178,
  19,
  [
    ['jetsam', [14], 24],
    ['grass', [12, 9, 26], 18],
  ],
  { every: 150, seed: 9 },
);
for (const [name, tx, floor] of [
  ['piles', 22, SHOREROW],
  ['kelps', 33, 32],
  ['kelps', 45, 32],
  ['stalactites', 49, SHOREROW],
  ['stalagmites', 63, SHOREROW],
  ['netting', 118, FAR_SHORE],
  ['piles', 132, FAR_SHORE],
  ['rigging', 161, FAR_SHORE],
  ['piles', 177, FAR_SHORE],
])
  s.silhouettes.push([name, px(tx), floor * T - 248]);

export default s;
