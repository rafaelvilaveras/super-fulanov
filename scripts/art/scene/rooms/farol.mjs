// Fase 11, Farol Afundado: o cenário em cima da planta de scripts/maps/farol.mjs (medidas em tiles). Só a lanterna passa
// da água: as janelas da torre dão para o fundo do mar, e a maré que entra apaga os lampiões andar por andar. O olho rúnico
// fica no meio da lente; ao acertá-lo, o farol acende (`beacon`, src/systems/Beacon.ts).
import { wall as stoneWall } from '../architecture.mjs';
import { ironBeam } from '../arcade.mjs';
import { caveWall } from '../cavern.mjs';
import { gateway } from '../harbor.mjs';
import { casementAt, LIGHT_KIT, port, whitewash } from '../kits/lighthouse.mjs';
import {
  brassGear,
  copperPipe,
  dado,
  diamondGlass,
  driveWeight,
  fresnel,
  governor,
  lensTable,
  oilTank,
  parapet,
  railing,
  shaft,
  spiralStair,
  steamPlant,
  winch,
} from '../lightworks.mjs';
import { LIGHTHOUSE } from '../looks-sea.mjs';
import { kelp, reef, ribbons } from '../marine.mjs';
import { TILE as T } from '../plan.mjs';
import { Stage } from '../stage.mjs';
import { tempest, undertow } from '../vistas/lighthouse.mjs';

/** Tiles da torre: paredes de dentro, eixo (o da lente) e os pisos */
const [WEST, EAST, AXIS] = [11, 38, 24.5];
const look = {
  ...LIGHTHOUSE,
  light: { ...LIGHTHOUSE.light, weather: { rain: 1, wind: -0.42, storm: [9, 19], horizon: 235, behind: 17 * T } },
  regions: [
    { skin: 'cave', x0: 0, y0: 18, x1: 8, y1: 80 },
    { skin: 'cave', x0: 41, y0: 18, x1: 48, y1: 80 },
    { skin: 'cave', x0: 0, y0: 64, x1: 11, y1: 80 },
    { skin: 'dome', x0: 10, y0: 0, x1: 39, y1: 6 },
    { skin: 'mullion', x0: 10, y0: 6, x1: 11, y1: 17 },
    { skin: 'mullion', x0: 38, y0: 6, x1: 39, y1: 17 },
    { skin: 'lantern', x0: 0, y0: 17, x1: 48, y1: 18 },
    ...[
      [WEST, 63, EAST],
      [WEST, 52, EAST],
      [WEST, 41, EAST],
      [WEST, 32, 18],
      [31, 23, EAST],
    ].map(([x0, y0, x1]) => ({ skin: 'storey', x0, y0, x1, y1: y0 + 1 })),
  ],
  deck: (tx, ty) => (ty < 17 || (ty < 30 && ty > 18) ? 'iron' : ty < 41 || (ty > 63 && tx >= WEST) ? 'gantry' : 'wood'),
};
/** Blocos sólidos desenhados como objeto: [x, y, largura, altura] */
const SOLIDS = { boiler: [21, 72, 7, 5], tankA: [24, 60, 5, 3], tankB: [17, 58, 6, 5], cask: [16, 61, 1, 2] };
const rows = ([x, y, w, h]) => Array.from({ length: h }, (_, i) => [x, y + i, w]);
const s = new Stage('farol', look, LIGHT_KIT, {
  chunks: [2, 4],
  tombs: [...Object.values(SOLIDS).flatMap(rows), ...rows([0, 0, 10, 17]), ...rows([39, 0, 9, 17])],
  far: (w, h) =>
    tempest(w, h, look.far, {
      whales: [
        [0.2, 0.34, 190, 1],
        [0.8, 0.5, 120, -1],
      ],
    }),
  mid: (w, h) => undertow(w, h, look.mid, { seed: 3 }),
});
const px = (tiles) => Math.round(tiles * T);
const block = ([x, y, w, h], draw) =>
  s.block([x * T - 14, y * T - 2, (x + w) * T + 14, (y + h) * T], (R) => draw(R, x * T, y * T, (x + w) * T, (y + h) * T));
/** Andar da torre: cal, barra pintada e o teto */
const storey = (top, floor, base = 58) => {
  whitewash(s, WEST * T - 12, top * T - 4, EAST * T + 12, floor * T);
  s.hall(WEST, EAST, top, floor, { piers: [WEST + 0.4, EAST - 0.4], r: 11, base, torches: false });
};
const stair = (tx, top, floor, gaps = []) =>
  s.paint([px(tx) - 52, top * T - 30, px(tx) + 52, floor * T], (R) =>
    spiralStair(R, px(tx), 42, top * T, floor * T, { seed: Math.round(tx * 7), gaps: gaps.map(([a, b]) => [a * T, b * T]) }),
  );
const pipes = (points, r = 5, seed = 1) => {
  const at = points.map(([x, y]) => [px(x), px(y)]);
  const [xs, ys] = [at.map((p) => p[0]), at.map((p) => p[1])];
  s.paint([Math.min(...xs) - 12, Math.min(...ys) - 12, Math.max(...xs) + 12, Math.max(...ys) + 12], (R) => copperPipe(R, at, r, { seed }));
};

// ---------- cais de chegada: gruta no recife ----------
s.paint([0, 64 * T, WEST * T, 75 * T], (R, where) => caveWall(R, 0, 64 * T, WEST * T, 75 * T, { seed: 12, moss: 0.1, where }));
s.paint([9.6 * T, 69 * T, 13.4 * T, 74 * T], (R) => gateway(R, px(11.4), 34, 74 * T, { tall: 104, open: true, seed: 5 }));
s.put('dockLamp', [96, 4], 1.8, 73, { front: false })
  .put('boat', [5, true, 0], 4.4, 73, { front: false })
  .put('coil', [6], 7.8, 73)
  .put('crabPot', [2], 10.4, 73, { front: false });
s.hang([T, 73 * T - 40, 11 * T, 74 * T + 8], (R) => reef(R, T + 10, 10 * T, () => 74 * T + 4, 4, { every: 120, size: 12 }));
s.put('candles', [3, 4], 3, 67).put('chest', [true, 6], 6.2, 67, { front: false });

// ---------- casa da caldeira ----------
storey(64, 77, 0);
stair(35.5, 63, 77, [[67, 70]]);
port(s, px(15.3), px(67.4), 27, { broken: true });
port(s, px(20.1), px(68.6), 27, { broken: true });
port(s, px(31), px(67.2), 27, { broken: true });
pipes(
  [
    [17.8, 64],
    [17.8, 70.6],
    [21, 70.6],
  ],
  6,
  3,
);
pipes(
  [
    [28.6, 64],
    [28.6, 74.6],
    [28, 74.6],
  ],
  5,
  4,
);
pipes(
  [
    [22.4, 64],
    [22.4, 66],
    [25.4, 66],
    [25.4, 64],
  ],
  4,
  6,
);
block(SOLIDS.boiler, (R, x0, y0, x1, y1) => steamPlant(R, x0, y0, x1, y1, { top: y0 - 4, seed: 3 }));
s.paint([25 * T, 64 * T, 28 * T, 72 * T], (R) => steamPlant(R, SOLIDS.boiler[0] * T, 72 * T, 28 * T, 77 * T, { top: 64 * T, seed: 3 }));
s.light(23.4 * T, 74.4 * T, 170, 'ember', 1.1);
s.put('coal', [], 13.6, 73, { front: false }).put('bucket', [], 17.6, 74);
s.torch(px(12.1), px(71.4)).torch(px(24.4), px(69)).torch(px(33), px(72));
s.hang([WEST * T, 75 * T, EAST * T, 77 * T + 6], (R) => {
  ribbons(R, 28 * T, EAST * T, 77 * T, 18, 4, { every: 8 });
  reef(R, 28 * T + 10, EAST * T - 10, () => 77 * T + 4, 9, { every: 80, size: 13 });
});

// ---------- depósito de óleo ----------
storey(53, 63);
stair(13.5, 52, 63, [[55.6, 57.4]]);
port(s, px(26), px(56.2), 27);
port(s, px(33.6), px(56.2), 27);
for (const [name, seed, level] of [
  ['tankA', 3, 0.7],
  ['tankB', 5, 0.35],
  ['cask', 8, 0],
])
  block(SOLIDS[name], (R, x0, y0, x1, y1) => oilTank(R, x0, y0, x1, y1, { seed, level }));
pipes(
  [
    [20, 58.2],
    [20, 54.4],
    [29.8, 54.4],
    [29.8, 62.4],
    [29, 62.4],
  ],
  5,
  7,
);
pipes(
  [
    [31, 53],
    [31, 62.9],
  ],
  4,
  9,
);
s.put('oilCans', [3, 2], 30.8, 62)
  .put('crate', [13, 4], 33, 62, { front: false })
  .put('oilCans', [2, 6], 33, 62, { front: false, lift: 27 })
  .put('barrel', [5], 37.1, 62, { front: false });
s.back.push(['lifebuoy', [2], px(36.6), px(57.6)]);
s.torch(px(16.4), px(57)).torch(px(23.6), px(57.6)).torch(px(31), px(58.4));

// ---------- quarto dos faroleiros ----------
whitewash(s, 4 * T - 10, 47 * T, WEST * T, 52 * T, { keep: 0.56 });
s.hall(4, WEST, 47, 52, { piers: [4.4, 10.8], r: 9, base: 40, torches: false });
storey(42, 52);
stair(35.6, 41, 52);
casementAt(s, px(18.6), 24, px(45.4), px(48.4), { floor: 52 * T });
casementAt(s, px(30.6), 24, px(45.6), px(48.8), { floor: 52 * T });
s.put('bunk', [2], 17.6, 51, { front: false }).put('table', [], 21.4, 51, { front: false }).put('stool', [], 23.4, 51);
s.put('shelf', [2, 4], 26.4, 51, { front: false }).put('stove', [292, 3], 29, 51, { front: false }).light(px(29), px(51.2), 120, 'ember', 1);
s.put('telescope', [2], 32.4, 51, { front: false });
s.back.push(['oilskins', [3], px(14.9), px(47.4)], ['lifebuoy', [5], px(24.4), px(44.2)]);
s.torch(px(15.6), px(45.6)).torch(px(24.2), px(47.6)).torch(px(33.2), px(47.4));
s.torch(px(10.2), px(49)).put('barrel', [3], 9.6, 51, { front: false }).put('crate', [12, 6], 4.8, 51, { front: false });
s.put('candles', [3, 2], 2.4, 51).put('candles', [3, 7], 41.4, 51).put('chest', [true, 3], 39.7, 51, { front: false });

// ---------- casa das máquinas ----------
const HALL = { top: 18, floor: 41 };
storey(HALL.top, HALL.floor);
stair(16.5, 17, 41, [
  [20.4, 23],
  [34, 36.4],
]);
casementAt(s, px(13.4), 22, px(26.4), px(30), { floor: 32 * T });
casementAt(s, px(13.6), 22, px(35), px(38.4), { floor: 41 * T });
casementAt(s, px(34.6), 24, px(27.4), px(32), { floor: 41 * T, beam: 0.3 });
casementAt(s, px(35.4), 22, px(35.6), px(39), { floor: 41 * T });
port(s, px(34.6), px(20.4), 25);
port(s, px(20.6), px(20.4), 25);
s.paint([WEST * T, HALL.top * T, EAST * T, HALL.floor * T], (R) => {
  const x = px(AXIS);
  // Rodas da parede e os eixos que as ligam ao mastro
  brassGear(R, px(20.6), px(25.2), 74, 32, { seed: 3, spokes: 6 });
  brassGear(R, px(23.4), px(28.6), 40, 18, { seed: 5 });
  brassGear(R, px(29), px(23), 46, 20, { seed: 8 });
  brassGear(R, px(30.6), px(32.6), 78, 34, { seed: 2, spokes: 6 });
  brassGear(R, px(27.2), px(35), 34, 15, { seed: 6, spokes: 4 });
  shaft(R, px(23.4), px(30.6), px(32.6), 5, { seed: 4, h0: 8 });
  // Mastro que gira a lente
  copperPipe(
    R,
    [
      [x, HALL.top * T],
      [x, px(36.4)],
    ],
    8,
    { seed: 9, h0: 11, skin: (a, b) => ((a * 7 + b) % 97 < 12 ? 'azinhavre' : 'latao') },
  );
  brassGear(R, x, px(28.6), 24, 12, { seed: 4, spokes: 0, h0: 15 });
  brassGear(R, x, px(32.6), 26, 12, { seed: 7, spokes: 0, h0: 15 });
  // Movimento: armação de ferro com o carretel e o regulador
  const [a, b, top, floor] = [px(21), px(28), px(36.2), HALL.floor * T];
  dado(R, a, b, floor, 2, {});
  for (const c of [a, b])
    R.area(c - 7, top, c + 8, floor, (p, q) =>
      R.max(p, q, 12 + Math.sqrt(Math.max(0, 1 - ((p + 0.5 - c) / 8) ** 2)) * 4 + ((q - top) % 40 < 6 ? 1.6 : 0), 'ferroPintado'),
    );
  ironBeam(R, a - 12, b + 12, top - 6, { h0: 12, seed: 3, tall: 14 });
  ironBeam(R, a - 12, b + 12, floor - 14, { h0: 12, seed: 5, tall: 14 });
  winch(R, px(23), px(39.2), 34, 18, { seed: 2, h0: 10 });
  brassGear(R, px(25.6), px(38.6), 44, 20, { seed: 1, h0: 12 });
  brassGear(R, px(27.1), px(37.4), 18, 9, { seed: 4, spokes: 4, h0: 14 });
  governor(R, px(22), top - 5, { h0: 10 });
});
s.hang([px(26.2), HALL.top * T, px(27.8), px(31)], (R) =>
  driveWeight(R, px(27), HALL.top * T, px(30.4), { chain: LIGHT_KIT.chain, seed: 2, h0: 12 }),
);
s.put('oilCans', [2, 4], 30.4, 40).put('barrel', [8], 18.8, 40, { front: false }).put('oilCans', [1, 7], 31.9, 22);
for (const [x, y] of [
  [18.6, 37.6],
  [31.8, 37.4],
  [18.8, 29.4],
  [27.6, 27],
  [31.9, 20.2],
  [23, 19.8],
  [12, 29.2],
])
  s.torch(px(x), px(y));

// ---------- sala da lente ----------
const LAMP = { x: px(AXIS), y: px(10.5), floor: 17 * T };
s.paint([0, 0, s.plan.w, LAMP.floor], (R) => R.area(0, 0, s.plan.w, LAMP.floor, (x, y) => R.clear(x, y)));
s.paint([WEST * T, 6 * T, EAST * T, LAMP.floor], (R) => {
  diamondGlass(R, WEST * T, 6 * T + 12, EAST * T, LAMP.floor - 60, { seed: 4 });
  for (const tx of [WEST + 5.4, WEST + 10.6, EAST - 10.6, EAST - 5.4])
    R.area(px(tx) - 7, 6 * T, px(tx) + 8, LAMP.floor - 60, (x, y) => {
      const u = Math.abs(x + 0.5 - px(tx)) / 7.5;
      if (u < 1) R.set(x, y, 5 + Math.sqrt(1 - u * u) * 5 + ((y - 192) % 70 < 7 ? 1.6 : 0), (y - 192) % 70 < 7 ? 'latao' : 'ferroPintado');
    });
  ironBeam(R, WEST * T, EAST * T, 6 * T, { h0: 8, seed: 6, tall: 17 });
  parapet(R, WEST * T, EAST * T, LAMP.floor - 62, LAMP.floor, { seed: 7 });
  lensTable(R, LAMP.x, 78, LAMP.y + 104, { seed: 2, h0: 10 });
  fresnel(R, LAMP.x, 88, LAMP.y - 106, LAMP.y + 104, { seed: 3, h0: 9 });
});
s.halls.push({ x0: WEST * T, x1: EAST * T, top: 6 * T, floor: LAMP.floor, seed: 3 });
s.light(px(13), px(9), 260, 'moon', 0.8).light(px(33), px(9), 260, 'moon', 0.8);
s.light(LAMP.x, LAMP.y, 460, 'glass', 0.45, 'lanterna').light(LAMP.x, px(15), 260, 'glass', 0.6, 'lanterna');
s.put('telescope', [5], 13.4, 16, { front: false })
  .put('foghorn', [2], 29.2, 16, { front: false })
  .put('oilCans', [2, 9], 31.6, 16, { front: false });
s.put('stool', [], 34.2, 16, { front: false });
s.back.push(['sconce', [2], px(21.6), px(14.9)], ['sconce', [3], px(27.8), px(14.9)]);
s.light(px(21.6), px(14.2), 200, 'candle', 1).light(px(27.8), px(14.2), 200, 'candle', 1);
s.put('candles', [4, 2], 28.7, 4).put('chest', [true, 8], 34.2, 4, { front: false });

// ---------- varanda e a escada para as cisternas ----------
s.paint([0, 13 * T, 10 * T, LAMP.floor], (R) => {
  railing(R, 3 * T, 10 * T, LAMP.floor, { seed: 3, tall: 38 });
  // Guarita da escada, com telhado de cobre
  const [x1, y0] = [px(2.9), px(13.4)];
  stoneWall(R, 0, y0, x1, LAMP.floor, s.baseStones, { seed: 5, h0: 3 });
  R.area(0, y0 - 40, x1 + 12, y0 + 6, (x, y) => {
    const v = y - y0 + 40;
    if (x > 14 + v * 2.1) return;
    const seam = (x - v * 0.9 + 300) % 24 < 2;
    R.set(x, y, 8 + (seam ? 2 : 0) + (v > 40 ? 2 : 0), v > 40 ? 'latao' : (x * 5 + y * 3) % 71 < 14 ? 'cobre' : 'azinhavre', seam ? 0.05 : -0.02);
  });
  gateway(R, px(1.3), 27, LAMP.floor, { tall: 80, open: true, seed: 6 });
});
s.back.push(['sconce', [4], px(3.3), px(15.2)]);
s.light(px(3.3), px(14.6), 210, 'candle', 1.1).light(px(6), px(8), 330, 'moon', 0.8);
s.put('coil', [3], 8.4, 16, { front: false });
s.beacon = [LAMP.x, LAMP.y, 'lanterna'];

s.foreground(['rigging', 'hooks', 'chains'], ['piles', 'cogs'], { every: 640, seed: 4 });
export default s;
