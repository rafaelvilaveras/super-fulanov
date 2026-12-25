// Sala de treino: o cenário em cima da planta de scripts/maps/treino.mjs (medidas em tiles). A sala de armas da fortaleza,
// de manhã: madeirame, janelões para o mar de nuvens, armas e escudos na parede e a distância marcada de dez em dez passos.
import { boarding, crest, easel, ruler, stockade, straw, truss } from '../armory.mjs';
import { stoneKit } from '../kits/stone.mjs';
import { DRILL } from '../looks-arena.mjs';
import { TILE as T } from '../plan.mjs';
import { ARENA_VIEW, Stage } from '../stage.mjs';
import { duskAbove } from '../vistas/aloft.mjs';
import { ramparts } from '../vistas/ramparts.mjs';
import { IRON } from '../kits/iron.mjs';

const look = DRILL;
const s = new Stage('training', look, stoneKit({ flutes: 0 }), {
  chunks: [3, 1],
  view: ARENA_VIEW,
  loose: true,
  tombs: [0, 1, 2].map((i) => [30, 19 + i, 2]),
  far: (w, h) => duskAbove(w, h, look.far, { horizon: 372, sun: [800, 262, 30] }),
  mid: (w, h) => ramparts(w, h, look.mid, { seed: 3, line: 430 }),
});
const px = (tiles) => Math.round(tiles * T);
/** Caixa em tiles => em px */
const box = (x0, y0, x1, y1) => [px(x0), px(y0), px(x1), px(y1)];
const behind = { front: false };

/** Pilares; entre eles, um tramo com janelão e outro com armas */
const PIERS = [1.5, 11, 20.7, 31, 41, 50.4, 58.5];
/** Linha do tirante das tesouras */
const TIE = 5.4;
s.paint(box(1, 1, 59, TIE), (R, where) => boarding(R, px(1), px(59), px(1), px(TIE), { seed: 5, where }));
const daylight = ['window', { half: 104, rise: 116, up: -96, lights: 3, sill: 34, bottom: px(16), beam: 0, gone: 0, bar: 2.8 }];
s.hall(1, 59, 1, 22, {
  piers: PIERS,
  r: 15,
  base: 54,
  crown: false,
  torches: false,
  bays: [null, daylight, null, daylight, null, daylight],
});
PIERS.slice(1).forEach((x, i) =>
  s.paint(box(PIERS[i] - 1, 0.5, x + 1, TIE + 3.4), (R) => truss(R, px(PIERS[i]), px(x), px(TIE), px(1.2), { seed: i * 7 + 3 })),
);
for (const x of [15.8, 36, 54.4]) {
  s.beam(px(x), 100, px(8), px(22), 0.44, { sun: true, lean: -0.42 });
  s.light(px(x), px(11), 330, 'sun', 1).light(px(x - 4.4), px(20.6), 280, 'sun', 0.6);
}

// ---------- armas, escudos e estandartes entre as janelas ----------
const { rack, banner } = IRON.bays;
const bay = (i) => ({
  x0: px(PIERS[i]) + 24,
  x1: px(PIERS[i + 1]) - 24,
  base: px(22) - 62,
  top: px(6),
  cx: px((PIERS[i] + PIERS[i + 1]) / 2),
  seed: 11 + i * 5,
});
/** Um escudo por ordem: [coluna, linha, figura, tinta] */
const SHIELDS = [
  [7.7, 12.9, 'ancora', 'azulOrdem'],
  [9.8, 12.9, 'gota', 'rubroOrdem'],
  [24.6, 12.9, 'martelo', 'verdeOrdem'],
  [28.9, 12.9, 'sol', 'ouroOrdem'],
  [45.15, 11.2, 'gota', 'rubroOrdem'],
  [48.3, 11.2, 'ancora', 'azulOrdem'],
];
SHIELDS.forEach(([x, row, charge, field], i) =>
  s.paint([px(x) - 30, px(row) - 6, px(x) + 30, px(row) + 74], (R) => crest(R, px(x), px(row), 52, charge, field, { seed: i })),
);
for (const [i, x] of [
  [0, 3.9],
  [2, 26.75],
  [4, 42.8],
]) {
  rack(s, bay(i), { rows: 1 });
  banner(s, { ...bay(i), cx: px(x), seed: 31 + i }, { w: 40, length: 196, y: px(6.8) });
  s.light(px(x + 1.6), px(13), 260, 'candle', 0.4).light(bay(i).cx, px(17.4), 210, 'candle', 0.42);
}

// ---------- o chão ----------
s.block(box(30, 19, 32, 22), (R) => stockade(R, ...box(30, 19, 32, 22), 4));
// A régua começa onde se nasce (coluna 3,5) e conta um passo por tile
const MARKS = [
  [10, 'X'],
  [20, 'XX'],
  [30, 'XXX'],
  [40, 'XL'],
  [50, 'L'],
];
s.block([px(3.5), px(22) + 20, px(58.5), px(22) + 48], (R) => ruler(R, px(3.5), px(58.5), px(22) + 34, T, MARKS));
s.hang(box(55, 17, 59, 22), (R) => easel(R, px(57), px(22), 34, { seed: 6 }));
s.put('candelabra', [5, 3], 2.7, 21, behind)
  .put('barrel', [2], 4.8, 21, behind)
  .put('barrel', [5], 5.8, 21, behind)
  .put('crate', [13, 3], 8.4, 21, behind)
  .put('anvil', [1], 18.4, 21, behind)
  .put('crate', [12, 6], 28.6, 21, behind)
  .put('drum', [1], 36.6, 21, behind)
  .put('table', [2], 46.6, 21, behind)
  .put('stool', [1], 48.4, 21, behind)
  .put('barrel', [7], 49.4, 21, behind);
for (const [a, b, row, id] of [
  [12.4, 16.4, 22, 3],
  [22.6, 26.2, 22, 5],
  [27.6, 30, 22, 8],
  [32, 34.6, 22, 9],
  [38.2, 42.4, 22, 12],
  [50.4, 54.2, 22, 15],
  [55.4, 58.8, 22, 17],
])
  s.hang(box(a, row - 0.6, b, row), (R) => straw(R, px(a), px(b), px(row), id));

export default s;
