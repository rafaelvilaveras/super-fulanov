// Fase 4, Fosso do Abismo: o cenário em cima da planta de scripts/maps/fosso.mjs (medidas em tiles). A cripta desabou
// dentro de uma caverna sem fundo: ruínas na boca, cogumelos que brilham e os ossos de um gigante.
import { CAVERN_KIT } from '../kits/cavern.mjs';
import { CAVERN } from '../looks.mjs';
import { doorway, shutDoor } from '../ornaments.mjs';
import { TILE as T } from '../plan.mjs';
import { Stage } from '../stage.mjs';
import { abyss, stoneForest } from '../vistas/cave.mjs';

const look = CAVERN;
const s = new Stage('fosso', look, CAVERN_KIT, {
  chunks: [8, 3],
  far: (w, h) => abyss(w, h, look.far),
  mid: (w, h) => stoneForest(w, h, look.mid),
});
const door = (draw, tx, floor, half = 32, spring = 54) =>
  s.paint([tx * T - half - 24, floor * T - spring - half - 24, tx * T + half + 24, floor * T], (R) =>
    draw(R, Math.round(tx * T), half, floor * T - spring, half * 0.98, floor * T, { seed: tx }),
  );
const shrooms = (list) => list.forEach(([tx, row, n, seed, size, opts]) => CAVERN_KIT.glow(s, tx, row, n, seed, size, opts));

// ---------- boca da caverna: a última parede da cripta ----------
s.hall(1, 22, 10, 20, {
  piers: [1.2, 6.6, 13.8, 21],
  bays: [
    ['ruin', { h: 190, half: 30 }],
    [
      ['ruin', { h: 130 }],
      ['roots', {}],
    ],
    ['grotto', { rx: 86, ry: 104, y: 150 }],
  ],
  torches: [1],
});
door(shutDoor, 3.6, 20, 30, 50);
s.put('drum', [3], 9.4, 19).put('rubble', [8, 50, 5], 11.6, 19).put('camp', [1], 14.6, 19).put('lantern', [], 16.2, 17.8, { front: false });

// ---------- abismo ----------
s.hall(22, 58, 5, 42, {
  piers: [22.6, 31.2, 40.6, 49.4, 57.4],
  r: 17,
  bays: [
    [
      ['grotto', { rx: 118, ry: 300, y: 720 }],
      ['roots', { long: 150 }],
    ],
    ['grotto', { rx: 104, ry: 190, y: 1010 }],
    [
      ['grotto', { rx: 112, ry: 330, y: 640 }],
      ['roots', { long: 120, n: 2 }],
    ],
    ['roots', { long: 140 }],
  ],
  torches: false,
});
s.beam(27 * T, 60, 5 * T, 42 * T, 0.34).beam(46 * T, 70, 5 * T, 42 * T, 0.3);
shrooms([
  [24.2, 41, 5, 2, 1.4],
  [31.6, 41, 4, 5, 1],
  [40.4, 41, 6, 7, 1.2],
  [47, 37, 4, 9, 1],
  [53.6, 41, 3, 11, 2.4, { front: false }],
  [56.8, 41, 5, 13, 1.2],
  [51.2, 18, 4, 15, 1],
  [33.4, 22, 4, 17, 0.9],
]);
s.put('bones', [12, 4, 80, 1.6], 35.4, 41).put('stalagmite', [4, 3, 30], 26.6, 41, { front: false }).put('stalagmite', [3, 8, 22], 44, 41);

// ---------- gruta dos cogumelos ----------
s.hall(58, 75, 34, 41, { piers: [58.6, 71.6], r: 12, bays: ['roots'], torches: false });
shrooms([
  [60.2, 41, 5, 21, 1.4],
  [63.2, 39, 3, 23, 2.5, { front: false }],
  [69, 39, 4, 25, 1.7, { front: false }],
  [70.2, 39, 6, 27, 1],
  [73, 40, 5, 29, 1.3],
]);
s.put('camp', [4], 64.4, 39);

// ---------- salão do gigante ----------
s.hall(75, 119, 5, 40, {
  piers: [75.6, 86.4, 104.6, 117],
  r: 18,
  bays: [
    [
      ['grotto', { rx: 120, ry: 250, y: 560 }],
      ['roots', { n: 3, long: 130 }],
    ],
    [
      ['grotto', { rx: 240, ry: 210, y: 900 }],
      ['ribs', { x0: 88.6 * T, x1: 102.6 * T, y: 440, slope: 120, n: 9, r: 10, neck: [107 * T, 40 * T - 170] }],
    ],
    ['grotto', { rx: 130, ry: 150, y: 420 }],
  ],
  torches: false,
});
s.beam(93 * T, 90, 4 * T, 40 * T, 0.36)
  .beam(113.4 * T, 34, 7 * T, 18 * T, 0.42)
  .light(112.4 * T, 16.6 * T, 120, 'glass', 0.8);
s.put('titanSkull', [1, 2.3], 110.4, 39, { front: false, flip: true });
shrooms([
  [79.4, 40, 4, 31, 1.5],
  [84, 44, 6, 33, 1.6],
  [89, 39, 3, 35, 1.2],
  [98.8, 44, 5, 37, 1.4],
  [104, 44, 5, 39, 1.3],
  [113, 39, 3, 41, 2.2, { front: false }],
  [92, 17, 4, 43, 0.9],
]);
s.put('stalagmite', [3, 5, 30], 87.4, 44).put('bones', [9, 6, 70, 1.3], 101.4, 42);

// ---------- subida até a fundição ----------
s.hall(121, 135, 26, 39, {
  piers: [121.8, 130.6],
  r: 13,
  bays: [
    [
      ['grotto', { rx: 96, ry: 84, y: 150 }],
      ['roots', {}],
    ],
  ],
  torches: false,
});
s.hall(135, 153, 21, 35, {
  piers: [135.4, 141.4, 147.2],
  r: 14,
  bays: [
    ['grotto', { rx: 78, ry: 120, y: 200 }],
    ['ruin', { h: 170, half: 36 }],
  ],
  torches: [2],
});
door(doorway, 151.4, 32, 30, 52);
s.light(151.4 * T, 31 * T, 150, 'ember', 1);
shrooms([
  [122.8, 39, 5, 51, 1.4],
  [128.4, 39, 4, 53, 1.8, { front: false }],
  [133.6, 37, 5, 55, 1],
  [137.4, 41, 6, 57, 1.5],
  [142, 34, 3, 59, 1.1],
]);
s.put('stalagmite', [4, 11, 26], 138.8, 41);

// ---------- câmaras secretas ----------
shrooms([
  [17.6, 41, 4, 61, 1.2],
  [110.4, 20, 3, 63, 0.8],
]);
s.put('bones', [6, 13], 15.4, 41).put('urn', [3], 11.8, 41, { front: false }).put('camp', [6], 106, 20, { front: false });

const junk = [
  ['stalagmite', [3, 2, 16], 20],
  ['rubble', [6, 34, 3], 26],
  ['bones', [5, 4], 26],
  ['stalagmite', [2, 9, 20], 16],
  ['rubble', [5, 26, 8], 22],
];
for (const [x0, x1, row] of [
  [2, 21, 19],
  [23, 57, 41],
  [88, 98, 39],
  [105, 117, 39],
  [122, 134, 38],
  [140, 152, 33],
])
  s.scatter(x0, x1, row, junk, { every: 170, seed: row });
s.foreground(['stalactites', 'roots'], ['shrooms', 'stalagmites'], { every: 380 });

export default s;
