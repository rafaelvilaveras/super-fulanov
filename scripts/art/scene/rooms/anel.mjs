// Arena Anel de Câmaras: o cenário em cima da planta de scripts/maps/anel.mjs (medidas em tiles). Um palácio que o mar
// cercou, com um ofício em cada câmara: em cima, os espelhos, o trono e o jardim; no meio, a galeria envidraçada; embaixo, o
// cofre, a capela e as bombas. No poço do centro desce o pêndulo do grande relógio, parado na hora em que a água chegou.
import { cornice, wall as stoneWall } from '../architecture.mjs';
import { pedestal } from '../bulwarks.mjs';
import { skeletonClock, sunPendulum, vaultDoor, weight } from '../clockwork.mjs';
import { bracketed, strutted } from '../decks.mjs';
import { organ } from '../gothic.mjs';
import { gauge, pipe, valve } from '../ironwork.mjs';
import { IRON } from '../kits/iron.mjs';
import { PALACE_KIT } from '../kits/palace.mjs';
import { RING } from '../looks-arena.mjs';
import { RUST } from '../looks.mjs';
import { crownScene, glasshouse, panels, tapestry, whaleScene } from '../manueline.mjs';
import { anemone, kelp, reef, ribbons } from '../marine.mjs';
import { fbm } from '../noise.mjs';
import { TILE as T } from '../plan.mjs';
import { ARENA_VIEW, Stage } from '../stage.mjs';
import { sunkenCity } from '../vistas/deep.mjs';
import { palaceTowers } from '../vistas/palace.mjs';

const [LEFT, RIGHT, BOTH] = [{ left: true }, { right: true }, { left: true, right: true }];
/** Plataformas presas às colunas, sem pés: [coluna, linha, de que lado] */
const HELD = [
  [4, 6, LEFT],
  [13, 8, LEFT],
  [21, 11, RIGHT],
  [22, 5, RIGHT],
  [44, 7, BOTH],
  // Na galeria: as duas sacadas e os degraus que não encostam na rocha
  [26, 25, BOTH],
  [68, 25, BOTH],
  [9, 23, RIGHT],
  [88, 26, LEFT],
  [46, 22, LEFT],
  [51, 25, RIGHT],
  [14, 37, LEFT],
  [21, 34, RIGHT],
  [21, 40, RIGHT],
  [74, 37, LEFT],
  [74, 43, BOTH],
  [80, 40, LEFT],
  [81, 34, LEFT],
  // Os degraus dos poços continuam pelas câmaras de baixo
  ...[32, 35, 38, 41, 44].flatMap((y, i) => [4, 46, 88].map((x) => (i % 2 ? [x + 5, y, RIGHT] : [x, y, LEFT]))),
];
/** Pedestais das colunas da galeria, que servem de cobertura: [coluna, linha] (2 x 2) */
const PEDESTALS = [18, 38, 60, 80].map((x) => [x, 26]);
const look = {
  ...RING,
  regions: [
    { skin: 'marble', x0: 0, y0: 0, x1: 100, y1: 49 },
    { skin: 'cave', x0: 72, y0: 18, x1: 88, y1: 20 },
    { skin: 'hoard', x0: 12, y0: 47, x1: 28, y1: 49 },
    { skin: 'dais', x0: 38, y0: 47, x1: 62, y1: 49 },
    { skin: 'brick', x0: 71, y0: 30, x1: 100, y1: 49 },
  ],
  deck(tx, ty) {
    const held = HELD.find(([x, y]) => x === tx && y === ty)?.[2];
    if (held) return tx > 71 && ty > 30 ? strutted(held) : bracketed(held);
    if (tx >= 72 && tx < 88 && ty < 18) return 'coral';
    return [39, 55].includes(tx) && ty === 11 ? 'luster' : 'balcony';
  },
};
const s = new Stage('arena-01', look, PALACE_KIT, {
  chunks: [4, 2],
  view: ARENA_VIEW,
  tombs: PEDESTALS.flatMap(([x, y]) => [0, 1].map((i) => [x, y + i, 2])),
  far: (w, h) =>
    sunkenCity(w, h, look.far, {
      seed: 23,
      floor: 0.95,
      spires: 0.6,
      kelps: false,
      bright: 0.6,
      whales: [
        [0.86, 0.2, 200, -1],
        [0.36, 0.4, 170, 1],
      ],
    }),
  mid: (w, h) => palaceTowers(w, h, look.mid, { seed: 6 }),
});
const px = (tiles) => Math.round(tiles * T);
/** Caixa em tiles => em px */
const box = (x0, y0, x1, y1) => [px(x0), px(y0), px(x1), px(y1)];
/** Parede de uma câmara com outra pedra: `map` = material por material; `stones` = outra alvenaria */
const reface = (x0, y0, x1, y1, map, { stones = look.wallStones, relief = look.wallRelief } = {}) => {
  const area = box(x0, y0, x1, y1);
  return s.paint(area, (R, where) => {
    stoneWall(R, ...area, s.stonesOf({ seed: look.seed, wallStones: stones }), { seed: look.seed, relief, moss: 0.02, where });
    R.area(...area, (x, y) => {
      const i = R.at(x, y);
      const mat = i >= 0 && map[R.names[R.mat[i]]];
      if (mat) R.touch(x, y, { mat });
    });
  });
};
/** Lampiões presos à parede: [coluna, linha] */
const sconces = (...list) => {
  for (const [x, y] of list) s.torch(px(x), px(y));
};
/** Luzes soltas do mesmo tipo: [coluna, linha, raio, força] */
const glow = (kind, ...list) => {
  for (const [x, y, r, force = 1] of list) s.light(px(x), px(y), r, kind, force);
};
const banner = (x, row, w, long, picture, field) =>
  s.paint(box(x - 3, row - 0.6, x + 3, row + long / T + 1), (R) => tapestry(R, px(x), px(row), w, long, { seed: px(x + row), picture, field }));
const behind = { front: false };
const mirrored = { front: false, flip: true };

// ---------- a sala dos espelhos ----------
reface(2, 2, 28, 18, { pedra: 'prata', pedraClara: 'prataClara', pedraUmida: 'prata' });
s.hall(2, 28, 2, 18, {
  piers: [3.5, 12.5, 20.5, 26.5],
  r: 15,
  vault: 104,
  base: 44,
  torches: false,
  wells: false,
  bays: [
    ['sea', { half: 84, tall: 190, beam: 0.4, light: 1 }],
    ['mirror', { half: 70 }],
    ['mirror', { half: 58 }],
  ],
});
s.dangle('chandelier', [], 10.9, 5.2).dangle('chandelier', [], 19.6, 4.4);
glow('moon', [16.5, 11, 270, 0.9], [23.5, 12, 250, 0.9], [8, 14.5, 260, 0.6]);
s.put('candelabra', [5, 3], 13.8, 17, behind)
  .put('candelabra', [5, 5], 19.2, 17, behind)
  .put('vase', [0, 1], 21.9, 17, behind)
  .put('vase', [1, 4], 25.4, 17, behind)
  .put('sentry', [3], 27.3, 17, mirrored)
  .put('vase', [2, 6], 5.2, 5, { front: false, deck: true });

// ---------- o salão do trono ----------
s.hall(30, 70, 2, 18, {
  piers: [30.7, 37.2, 43.5, 56.5, 62.8, 69.3],
  r: 17,
  vault: 112,
  base: 48,
  torches: [1, 4],
  wells: false,
  bays: [
    ['sea', { half: 68, tall: 200, beam: 0.36 }],
    ['tapestry', { long: 236, w: 112 }],
    null,
    ['tapestry', { long: 236, w: 112, scene: 'whale', field: 'lapis' }],
    ['sea', { half: 68, tall: 200, beam: 0.36 }],
  ],
});
s.paint(box(43, 7, 57, 18), (R) => skeletonClock(R, px(50), px(12.9), 128, { time: [3, 48], gone: [7], seed: 4 }));
s.chime('clock', [px(50) - 110, px(12.9) - 110, px(50) + 110, px(12.9) + 110]);
s.put('throne', [1], 50, 6, { front: false, deck: true })
  .put('candelabra', [5, 31], 46.4, 6, { front: false, deck: true })
  .put('candelabra', [5, 33], 53.6, 6, { front: false, deck: true });
for (const tx of [39, 55]) {
  for (let i = 0; i < 6; i++) s.back.push(['candles', [1, i + tx], px(tx + i + 0.5), px(11)]);
  glow('candle', [tx + 3, 11, 280, 1.2]);
}
glow('candle', [50, 13.4, 300, 0.7]);
s.put('sentry', [2], 41.6, 17, behind)
  .put('sentry', [5], 58.4, 17, mirrored)
  .put('vase', [2, 5], 39, 17, behind)
  .put('vase', [2, 8], 61, 17, behind)
  .put('candles', [5, 7], 44.6, 17)
  .put('candles', [5, 9], 55.4, 17);

// ---------- o jardim de inverno ----------
s.paint(box(72, 2, 98, 18), (R, where) => glasshouse(R, px(72), px(98), px(2), px(18), { bay: 139, arch: 74, row: 66, seed: 9, where }));
for (const [x, half] of [
  [76.4, 70],
  [84.8, 80],
  [93.4, 70],
])
  s.beam(px(x), half, px(3), px(17), 0.32);
glow('glass', [76, 7, 330, 0.8], [85, 6, 330, 0.8], [94, 8, 330, 0.8]);
glow('spore', [75.6, 16, 210, 0.7], [82, 15.6, 230, 0.7], [86.4, 16.4, 220, 0.8], [96.8, 16, 190, 0.7], [76.5, 8.6, 180, 0.8], [83.5, 11.6, 180, 0.8]);
s.put('planter', [0, 3], 75.6, 17, behind)
  .put('planter', [2, 5], 80.6, 17, behind)
  .put('fountain', [], 85.7, 17, behind)
  .put('planter', [3, 4], 97.2, 17, behind);
s.hang(box(72, 11, 88, 18.4), (R) => {
  ribbons(R, px(72), px(88), px(18), 16, 5, { every: 8 });
  reef(R, px(72) + 12, px(88) - 16, () => px(18) + 4, 7, { every: 62, size: 20 });
  for (const [x, tall] of [
    [73.2, 150],
    [77.4, 90],
    [79, 190],
    [81.9, 120],
    [87.4, 170],
  ])
    kelp(R, px(x), px(18) + 6, tall, Math.round(x * 7));
});
for (const [x, y] of [
  [78.4, 18],
  [82.6, 18],
  [96.4, 18],
]) {
  s.hang(box(x - 1, y - 1.1, x + 1, y + 0.3), (R) => anemone(R, px(x), px(y), 9, Math.round(x * 3), { h0: 6, lit: 'polipo' }));
  glow('spore', [x, y - 0.3, 110, 0.8]);
}
// Algas que pendem da sacada de correntes
s.hang(box(88.6, 6.3, 95.4, 9.4), (R) => ribbons(R, px(89), px(95), px(6.5), 62, 31, { every: 6, down: true, h0: 3 }));

// ---------- a galeria ----------
/** Janela larga para o mar, que ocupa o vão todo */
const wide = ['sea', { half: 72, tall: 44, crest: false, posts: false, beam: 0.3, light: 0.9 }];
s.hall(4, 96, 21, 28, {
  piers: [12.4, 19, 25.68, 32.32, 39, 45.6, 54.4, 61, 67.68, 74.32, 81, 87.6],
  r: 12,
  vault: 40,
  base: 26,
  torches: false,
  wells: false,
  bays: [wide, wide, ['shrine', { half: 44, tall: 86, kind: 1 }], wide, wide, null, wide, wide, ['shrine', { half: 44, tall: 86, kind: 2 }], wide, wide],
});
for (const [x, y] of PEDESTALS) s.block(box(x, y, x + 2, y + 2), (R) => pedestal(R, ...box(x, y, x + 2, y + 2), x));
sconces([12.4, 25.4], [25.68, 23.6], [32.32, 23.6], [45.6, 25.6], [54.4, 23.4], [67.68, 23.6], [74.32, 23.6], [87.6, 24]);
s.put('vase', [0, 11], 14, 27, behind)
  .put('vase', [1, 12], 24.4, 27, behind)
  .put('candelabra', [5, 21], 33.8, 27, behind)
  .put('sentry', [4], 44.2, 27, behind)
  .put('sentry', [6], 55.8, 27, mirrored)
  .put('candelabra', [5, 22], 66.2, 27, behind)
  .put('vase', [1, 13], 75.8, 27, behind)
  .put('vase', [0, 14], 86, 27, behind);

// ---------- o cofre ----------
reface(2, 31, 28, 47, { pedra: 'cofre', pedraClara: 'cofreClaro', pedraUmida: 'cofre' });
s.hall(2, 28, 31, 47, { piers: [3.5, 12.5, 26.5], r: 15, vault: 104, base: 0, torches: [0, 1, 2], bays: [null, null] });
s.paint(box(12, 32, 28, 47), (R) => vaultDoor(R, px(20), px(39.6), 118, { seed: 3 }));
banner(8, 34.6, 84, 300, crownScene, 'pano');
glow('sun', [20, 45.4, 360, 1.1], [26, 44, 200, 0.7], [14, 45, 200, 0.7]);
s.dangle('chandelier', [], 19.4, 33.8);
s.put('treasure', [3, 30], 14, 46, behind)
  .put('treasure', [6, 24], 19.6, 46, behind)
  .put('treasure', [2, 32], 25.2, 46, behind)
  .put('chest', [true, 3], 22.4, 46, behind)
  .put('chest', [true, 6], 16.9, 46, behind)
  .put('treasure', [8, 20], 10.4, 46, behind)
  .put('chest', [false, 4], 7.6, 46, behind)
  .put('monarch', [1, 4], 27.1, 46, mirrored)
  .put('candles', [6, 3], 12.7, 46)
  .put('candles', [5, 9], 18.4, 46)
  .put('candles', [5, 5], 24.1, 46)
  .put('treasure', [5, 16], 24.6, 33, { front: false, deck: true })
  .put('chest', [true, 8], 22.3, 39, { front: false, deck: true });

// ---------- a capela ----------
reface(30, 31, 70, 47, { pedra: 'ameixa', pedraClara: 'ameixaClara', pedraUmida: 'ameixa' });
const PANES = ['vidroVermelho', 'vidroAzul', 'vidroAmbar'];
const pane = ['glass', { half: 66, colors: PANES, force: 0, beam: 0 }];
s.hall(30, 70, 31, 47, {
  piers: [30.7, 37.6, 45.5, 54.5, 62.4, 69.3],
  r: 16,
  vault: 112,
  base: 46,
  torches: false,
  bays: [pane, null, ['rose', { r: 128, colors: PANES, y: px(37.4) }], null, pane],
});
for (const x of [41.5, 58.5]) {
  s.paint(box(x - 4, 32, x + 4, 47), (R) => organ(R, px(x), px(47), 92, px(34), Math.round(x)));
  s.chime('organ', [px(x) - 92, px(34.4), px(x) + 92, px(47)]);
}
glow('polyp', [34.1, 38, 330, 1.1], [65.9, 38, 330, 1.1], [50, 41, 340, 0.8]);
for (const x of [34.1, 65.9]) s.beam(px(x), 62, px(35), px(47), 0.34, { sun: true });
s.beam(px(50), 110, px(34), px(47), 0.36, { sun: true });
s.put('candelabra', [5, 11], 38.2, 46, behind)
  .put('candelabra', [5, 14], 61.8, 46, behind)
  .put('candelabra', [5, 17], 45.2, 46, behind)
  .put('candelabra', [5, 19], 54.8, 46, behind)
  .put('candles', [6, 3], 31.8, 46)
  .put('candles', [6, 5], 68.2, 46)
  .put('candles', [5, 7], 42.8, 46)
  .put('candles', [5, 8], 57, 46)
  .put('saint', [1], 30.9, 46, behind)
  .put('saint', [2], 69.1, 46, mirrored);

// ---------- a casa das bombas ----------
const bricks = [{ pedra: 'tijolo', pedraClara: 'tijolo', pedraUmida: 'tijoloEscuro' }, { stones: RUST.wallStones, relief: 0.8 }];
const copper = (seed) => (x, y) => (fbm(x, y * 0.7, 18, seed) > 0.62 ? 'azinhavre' : 'cobre');
reface(72, 31, 98, 47, ...bricks);
s.hall(72, 98, 31, 47, {
  piers: [73.4, 80.4, 87.5, 96.5],
  r: 14,
  base: 40,
  kit: IRON,
  torches: false,
  bays: [['boiler', { h: 150 }], ['gears', { r: 74 }], null],
});
s.put('divingBell', [2], 84.6, 46, behind)
  .put('barrel', [2], 97.3, 46, behind)
  .put('coal', [2], 79.2, 46, behind)
  .put('crate', [13, 4], 72.8, 46, behind);
s.dangle('lantern', [], 78.8, 34).dangle('lantern', [], 86.8, 35.4).dangle('lantern', [], 72.7, 39);
glow('magma', [76, 44, 330, 1.1], [83.4, 44, 280, 0.7], [92, 43, 300, 0.8]);
glow('candle', [84, 35.6, 260, 0.7], [92, 35, 300, 0.7], [97, 39, 220, 0.6]);

// ---------- os poços ----------
for (const x of [4, 46])
  for (const [a, b] of [
    [18, 21],
    [28, 31],
  ])
    s.paint(box(x, a, x + 8, b), (R, where) => panels(R, px(x), px(x + 8), px(a), px(b), { seed: x + a, step: 64, rows: [1], where }));
banner(8, 19.4, 92, 250, whaleScene, 'lapis');
glow('candle', [8, 24, 230, 0.7]);
s.hang(box(46, 14, 54, 47), (R) => {
  sunPendulum(R, px(50), px(17.6), px(37.4), 54, { seed: 5 });
  weight(R, px(48.4), px(17.4), px(26.8), { seed: 2 });
  weight(R, px(51.6), px(17.4), px(23.4), { seed: 7 });
});
glow('candle', [50, 24.6, 260, 0.8]);
reface(88, 18, 96, 31, ...bricks);
s.paint(box(88, 17, 97, 47), (R) => {
  cornice(R, px(88), px(96), px(18), 12, { seed: 5 });
  const riser = (points, r, seed, h0) => pipe(R, points.map(([x, y]) => [px(x), px(y)]), r, { seed, h0, skin: copper(seed) });
  riser([[90.2, 18.4], [90.2, 46.4]], 15, 3, 5);
  riser([[91.9, 18.4], [91.9, 41], [94.6, 41], [94.6, 47]], 9, 8, 4);
  for (const [x, y, r] of [
    [90.2, 24.4, 17],
    [90.2, 37, 17],
    [91.9, 29.6, 13],
    [93.2, 41, 13],
  ])
    valve(R, px(x), px(y), r, { seed: y, h0: 20 });
  for (const [x, y] of [
    [93.4, 25.6],
    [89, 34],
    [92.9, 38.4],
  ])
    gauge(R, px(x), px(y), 11, { seed: y, h0: 8 });
});
s.pour(px(94.6), px(18), 'water', { front: true });
glow('glass', [94, 21, 260, 0.9], [94, 29, 240, 0.7]);

// ---------- as passagens ----------
sconces([29, 15.6], [71, 15.6], [29, 44.6], [71, 44.6]);

// No cartão-postal, o salão do grande relógio
s.postcard(30.5, 2, 6);

export default s;
