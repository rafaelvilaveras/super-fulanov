// Fase 5, Fundição Rubra: o cenário em cima da planta de scripts/maps/fundicao.mjs (medidas em tiles). Tijolo coberto de
// fuligem, altos-fornos, panelas em trilhos e metal derretido caindo por trás dos arcos.
import { foundryHall, foundryWorks } from '../distance.mjs';
import { pipe, plates } from '../ironwork.mjs';
import { FOUNDRY_KIT } from '../kits/foundry.mjs';
import { FOUNDRY } from '../looks.mjs';
import { doorway, shutDoor } from '../ornaments.mjs';
import { TILE as T } from '../plan.mjs';
import { Stage } from '../stage.mjs';

const look = FOUNDRY;
const s = new Stage('fundicao', look, FOUNDRY_KIT, {
  chunks: [8, 2],
  far: (w, h) => foundryHall(w, h, look.far),
  mid: (w, h) => foundryWorks(w, h, look.mid),
});
const gate = (draw, tx, floor, half = 32, spring = 54) =>
  s.paint([tx * T - half - 24, floor * T - spring - half - 24, tx * T + half + 24, floor * T], (R) =>
    draw(R, Math.round(tx * T), half, floor * T - spring, half * 0.98, floor * T, { seed: tx }),
  );

// ---------- portaria ----------
s.hall(1, 14, 17, 24, { piers: [1.6, 5.8, 13.2], r: 11, base: 34, bays: [null, ['window', { half: 62, sill: 40 }]], torches: [1] });
gate(shutDoor, 3.7, 24, 30, 52);
s.put('crate', [13, 2], 11.9, 23, { front: false }).put('crate', [9, 5], 12.5, 23).put('ingots', [2, false], 10.4, 23);

// ---------- galeria dos cadinhos ----------
s.hall(14, 46, 8, 26, {
  piers: [14.7, 21.4, 28.6, 36.6, 45.2],
  bays: [['blast', { r: 78 }], ['arch', { pour: 'metal', shift: -16 }], ['window'], ['blast', { r: 82 }]],
  torches: [2, 4],
});
FOUNDRY_KIT.rail(s, 14 * T, 46 * T, 11 * T, 8 * T, [Math.round(31.6 * T), Math.round(33.8 * T)], 4);
s.dangle('lantern', [], 19, 20).dangle('lantern', [], 38, 20.2);
s.put('crucible', [], 34.4, 25).put('anvil', [2], 30, 25).put('bellows', [], 42.6, 25, { front: false }).put('ingots', [4, true], 36.8, 25);

// ---------- rio de metal ----------
s.hall(46, 64, 5, 26, {
  piers: [46.6, 52.4, 58.2, 63.4],
  bays: [['arch'], ['arch', { pour: 'metal', shift: -36 }], ['arch']],
  base: 0,
  torches: [0, 3],
});
FOUNDRY_KIT.rail(s, 46 * T, 64 * T, 8 * T, 5 * T, [Math.round(49.4 * T), Math.round(61 * T)], 9);

// ---------- câmara do Plasma ----------
s.hall(64, 77, 17, 25, {
  piers: [64.6, 70.4, 76.4],
  r: 11,
  base: 34,
  bays: [[['plates', { rows: 2 }]], ['niche', { half: 62, height: 78 }]],
  torches: [1],
});
s.put('anvil', [3], 67.5, 24, { front: false }).put('candles', [5, 3], 71.6, 24).put('candles', [4, 8], 75.7, 24);

// ---------- nave da forja ----------
s.hall(77, 84, 4, 27, { piers: [77.6, 83.6], pier: { iron: true }, bays: ['pipes'], torches: [1] });
// em cima, ao longo da passarela
s.hall(84, 99, 4, 15, { piers: [84.7, 91.4, 98.2], bays: ['window', ['blast', { r: 80 }]], torches: [0, 2] });
s.dangle('chandelier', [], 88.1, 6.2);
s.hall(99, 120, 11, 15, {
  piers: [99.7, 106.6, 113.4, 119.3],
  r: 10,
  base: 0,
  pier: { iron: true },
  bays: ['louver', 'pipes', 'louver'],
  torches: false,
});
s.dangle('lantern', [], 101.8, 12.2).dangle('lantern', [], 111, 12.2).dangle('lantern', [], 117.6, 12.2);
// embaixo, a lava larga e os fornos
s.hall(84, 120, 16, 27, {
  piers: [84.7, 92.9, 99.7, 106.2, 112.6, 119.3],
  bays: [['arch', { half: 90, pour: 'metal' }], ['arch', { half: 78 }], ['blast', { r: 80 }], ['boiler', { h: 88 }], 'gears'],
  torches: [2, 4],
});
s.put('crucible', [], 109, 26).put('coal', [46, 5], 101.2, 26).put('cart', ['brasa', 4], 115.4, 26, { front: false });

// ---------- portão, com a cela do olho por cima ----------
s.paint([121 * T, 13 * T, 124 * T, 16 * T], (R) => plates(R, 121 * T, 13 * T, 124 * T, 16 * T, { seed: 5, gone: 0 }));
s.paint([120 * T, 24 * T, 125 * T, 27 * T], (R) =>
  pipe(
    R,
    [
      [120 * T, 24 * T + 14],
      [125 * T, 24 * T + 14],
    ],
    6,
    { seed: 8 },
  ),
);

// ---------- forno velho e a escada ----------
s.hall(125, 140, 12, 27, {
  piers: [125.7, 131, 136, 139.6],
  bays: [['niche', { half: 60, height: 96 }], ['arch', { pour: 'metal' }], 'louver'],
  torches: [1, 3],
});
s.put('candles', [5, 4], 126.7, 26).put('candles', [3, 9], 129.7, 26);
s.hall(140, 149, 12, 24, { piers: [140.7, 145], bays: ['furnace'], torches: [1] });
gate(doorway, 147.6, 21, 32, 54);
s.put('coal', [36, 8], 141, 23).put('bucket', [3], 144.2, 23);

// ---------- câmaras secretas ----------
s.put('ingots', [6, false], 104.3, 9).put('crate', [10, 7], 103.7, 9, { front: false });
s.put('barrel', [3], 115.4, 29, { front: false }).put('crate', [11, 4], 114.4, 29, { front: false }).put('bones', [6, 5], 112.6, 29);
s.put('barrel', [8], 142, 26, { front: false }).put('ingots', [9, false], 143.8, 26);

const junk = [
  ['ingots', [3, false], 20],
  ['coal', [34, 6], 20],
  ['barrel', [1], 15],
  ['bucket', [1], 11],
  ['crate', [11, 2], 17],
  ['rubble', [6, 34, 3], 26],
  ['ingots', [8, true], 20],
  ['barrel', [5, true], 15],
  ['crate', [9, 5], 14],
  ['bones', [5, 4], 26],
];
for (const [x0, x1, row] of [
  [15, 46, 25],
  [64, 76, 24],
  [84, 118, 14],
  [99, 118, 26],
  [135, 140, 26],
])
  s.scatter(x0, x1, row, junk, { every: 190, seed: row });
s.foreground(['hooks'], ['pipes', 'cogs', 'grille']);

export default s;
