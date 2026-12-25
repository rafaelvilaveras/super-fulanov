// Fase 2, Masmorras de Ferro: o cenário em cima da planta de scripts/maps/masmorras.mjs (medidas em tiles). Prisão
// empilhada em três andares, com o brilho da fornalha subindo pelas janelas gradeadas.
import { ironArcade, prisonWell } from '../distance.mjs';
import { louver, pipe } from '../ironwork.mjs';
import { IRON } from '../kits/iron.mjs';
import { RUST } from '../looks.mjs';
import { doorway, shutDoor } from '../ornaments.mjs';
import { TILE as T } from '../plan.mjs';
import { Stage } from '../stage.mjs';

const look = RUST;
const s = new Stage('masmorras', look, IRON, {
  chunks: [6, 2],
  far: (w, h) => prisonWell(w, h, look.far),
  mid: (w, h) => ironArcade(w, h, look.mid),
});
const arch = (draw, half, spring) => (S, b) =>
  S.paint([b.cx - half - 24, b.floor - spring - half - 24, b.cx + half + 24, b.floor], (R) =>
    draw(R, b.cx, half, b.floor - spring, half * 0.98, b.floor, { seed: b.seed }),
  );

// ---------- andar de cima ----------
s.hall(1, 15, 5, 11, {
  piers: [1.6, 5.5, 11, 14.4],
  r: 11,
  base: 34,
  bays: [arch(shutDoor, 34, 52), 'rack', ['window', { half: 32, sill: 40 }]],
  torches: [1],
});
s.put('table', [1], 9.5, 10, { front: false }).put('stool', [2], 7.2, 10, { front: false });

s.hall(15, 47, 2, 12, { piers: 5, bays: ['cells', 'window', 'cells', 'window'], torches: [0, 2, 4] });
s.dangle('cage', [], 24.4, 4).dangle('cage', [], 39.4, 4.6, { flip: true }).chain(18.4, 5).chain(32.6, 4.4).chain(43.5, 5.5);

s.hall(47, 56, 6, 11, { piers: [47.6, 55.4], r: 11, base: 30, bays: [['niche', { half: 62, height: 62 }]], torches: false });
s.put('candles', [5, 7], 48.8, 10).put('candles', [4, 9], 54.1, 10);

s.hall(56, 70, 3, 11, { piers: [56.6, 63, 69.4], pier: { iron: true }, bays: ['gears', ['gears', { r: 46 }]], torches: [0, 2] });

s.hall(70, 99, 2, 12, {
  piers: [70.7, 77.4, 84.2, 90.4, 98.3],
  r: 16,
  bays: ['window', [['banner'], ['shackles', { y: 262 }]], 'window', 'cells'],
  torches: [0, 1, 3, 4],
});
s.dangle('chandelier', [], 80.8, 3.4);
s.put('block', [1], 76, 11).put('maiden', [1], 82.4, 11, { front: false }).put('bones', [7, 3], 93.4, 11).chain(74, 5).chain(94.5, 6);

// ---------- andar do meio ----------
s.hall(78, 93, 15, 24, { piers: [78.6, 84.4, 92.4], bays: [['niche', { half: 58, height: 96 }], 'furnace'], torches: [2] });
s.put('candles', [4, 3], 79.2, 23).put('coal', [40, 2], 91, 23).put('cart', ['carvao', 1], 85.2, 23, { front: false });
s.hall(62, 78, 18, 24, {
  piers: 4,
  r: 11,
  base: 34,
  pier: { iron: true },
  bays: ['pipes', [['louver'], ['plates', { rows: 1 }]], 'pipes'],
  torches: [1],
});

s.hall(36, 62, 14, 25, { piers: 5, bays: [['rack', { rows: 2 }], 'window', 'banner', ['rack', { rows: 2 }]], torches: [0, 2, 4] });
s.dangle('lantern', [], 43.4, 17).dangle('lantern', [], 58.3, 17.4);
s.put('crate', [13, 1], 38, 24, { front: false })
  .put('crate', [10, 4], 39, 24)
  .put('barrel', [2], 60.8, 24)
  .put('barrel', [5], 59.8, 24, { front: false })
  .put('anvil', [1], 53.6, 24)
  .put('crate', [12, 6], 49, 24, { front: false });

s.hall(14, 36, 16, 24, { piers: 4, bays: [['shackles', { y: 640 }], 'doors', [['shackles', { y: 630 }]]], torches: [0, 1, 3] });
s.put('torment', [1], 24.6, 23, { front: false })
  .put('brazier', [], 17, 23)
  .put('maiden', [3], 34, 23, { front: false })
  .put('bucket', [2], 27.6, 23)
  .put('stool', [4, true], 21.4, 23);
s.dangle('cage', [], 32, 18.4);
s.hall(5, 12, 17, 24, { piers: [5.6, 11.5], r: 11, bays: [['doors', { count: 2, ajar: 1 }]], torches: [1] });

// ---------- andar de baixo ----------
s.hall(1, 22, 30, 38, { piers: [1.6, 9, 19, 21.6], bays: ['louver', ['niche', { half: 70, height: 84 }], 'plain'], torches: [1, 2] });
s.put('candles', [5, 5], 11.6, 37).put('barrel', [7], 18, 37, { front: false }).put('rubble', [7, 38, 3], 4.4, 37);
s.hall(22, 42, 28, 38, { piers: [22.6, 34.4, 41.4], pier: { iron: true }, bays: [['boiler', { h: 104 }], 'pipes'], torches: [2] });
s.put('coal', [52, 4, 1.2], 23.9, 37).put('cart', ['brasa', 2], 40, 37, { front: false });
s.hall(42, 51, 31, 38, { piers: [42.6, 50.5], pier: { iron: true }, bays: ['gears'], torches: [0] });
s.hall(51, 63, 28, 38, { piers: [51.7, 57, 62.3], bays: ['cells', 'doors'], torches: [0, 2] });
s.hall(63, 80, 26, 38, { piers: [63.6, 71.4, 79.3], r: 16, bays: ['window', 'window'], torches: [2] });
s.dangle('cage', [], 54.6, 30.4)
  .dangle('cage', [], 66, 28)
  .dangle('cage', [], 71.3, 26.4, { flip: true })
  .dangle('cage', [], 77.4, 29.4)
  .chain(60, 31)
  .chain(74, 28.6);
s.put('bones', [9, 6, 70, 1.6], 66, 37).put('bones', [6, 8], 77, 37);
s.hall(82, 93, 29, 38, { piers: [82.6, 88, 92.4], bays: ['cells', 'doors'], torches: [1] });
s.put('plinth', [], 86.5, 37).put('bones', [6, 2], 83.8, 37);

// Poço de atalho: canos na parede e respiros
s.paint([94 * T, 12 * T, 98 * T, 38 * T], (R) => {
  pipe(
    R,
    [
      [94.5 * T, 12 * T],
      [94.5 * T, 34 * T],
      [93 * T, 34 * T],
    ],
    6,
    { seed: 7 },
  );
  pipe(
    R,
    [
      [97.4 * T, 14 * T],
      [97.4 * T, 38 * T],
    ],
    4,
    { seed: 9 },
  );
  for (const y of [16, 23, 30]) louver(R, 95.2 * T, y * T, 48, 34, { seed: y });
});
s.torch(96 * T, 21 * T).torch(96 * T, 28.4 * T);

// ---------- depois do portão ----------
s.hall(100, 118, 3, 12, {
  piers: [100.7, 105.6, 110.6, 114, 117.6],
  bays: [['niche', { half: 56, height: 92 }], 'window', 'banner', arch(doorway, 34, 54)],
  torches: [1, 3],
});
s.put('candles', [5, 11], 101.4, 11).put('statue', [2], 112.3, 11, { front: false });

// ---------- câmaras secretas ----------
s.put('crate', [11, 3], 29, 14, { front: false }).put('crate', [9, 8], 28.2, 14).put('barrel', [4], 33.2, 14, { front: false });
s.put('barrel', [6], 6.4, 40, { front: false }).put('crate', [10, 2], 7.4, 40).put('bones', [5, 9], 10.6, 40);

const junk = [
  ['rubble', [6, 34, 3], 26],
  ['barrel', [1], 15],
  ['crate', [11, 2], 17],
  ['bucket', [1], 11],
  ['bones', [5, 4], 26],
  ['crate', [9, 5], 14],
  ['barrel', [3, true], 15],
  ['rubble', [8, 44, 9], 30],
  ['stool', [6, true], 13],
  ['bones', [6, 15], 26],
];
for (const [x0, x1, row] of [
  [16, 46, 11],
  [57, 98, 11],
  [62, 92, 23],
  [36, 61, 24],
  [14, 35, 23],
  [2, 41, 37],
  [51, 79, 37],
  [104, 116, 11],
])
  s.scatter(x0, x1, row, junk, { every: 170, seed: row });
s.foreground(['hooks'], ['pipes', 'cogs', 'grille']);

export default s;
