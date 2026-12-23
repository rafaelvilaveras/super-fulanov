// Fase 8, Porto Naufragado: o cenário em cima da planta de scripts/maps/porto.mjs (medidas em tiles). Tudo ao ar livre,
// numa noite de tempestade: o cais velho, os píeres, o navio de popa para cima, a ilhota da capela, a torre da barra e o
// porto de dentro.
import { arch, column, wall as stoneWall } from '../architecture.mjs';
import { crumble, tracery } from '../gothic.mjs';
import { crane, gateway, hold, mast, spar, warehouse } from '../harbor.mjs';
import { HARBOR } from '../looks-sea.mjs';
import { kelp, net, reef, ribbons, rope } from '../marine.mjs';
import { fbm, hash } from '../noise.mjs';
import { chain, doorway, opening } from '../ornaments.mjs';
import { TILE as T } from '../plan.mjs';
import { casement, planking } from '../skins.mjs';
import { Stage } from '../stage.mjs';
import { sunkenCity } from '../vistas/deep.mjs';
import { anchorage } from '../vistas/harbor.mjs';
import { drownedSea } from '../vistas/sea.mjs';

/** Linhas do cais, da superfície do mar e do fundo */
const [QUAY, SEA, BED] = [21, 22, 34];
const look = {
  ...HARBOR,
  open: true,
  regions: [
    { skin: 'house', x0: 0, y0: 0, x1: 15, y1: 15 },
    { skin: 'house', x0: 122, y0: 0, x1: 140, y1: 12 },
    { skin: 'cave', x0: 24, y0: 31, x1: 37, y1: 36 },
    { skin: 'cave', x0: 58, y0: 25, x1: 73, y1: 36 },
    { skin: 'cave', x0: 87, y0: 30, x1: 108, y1: 36 },
    { skin: 'hull', x0: 37, y0: 19, x1: 58, y1: 34 },
  ],
  light: { ...HARBOR.light, weather: { rain: 1, wind: -0.3, storm: [8, 17], horizon: 342 } },
};
const s = new Stage(
  'porto',
  look,
  { chain, bays: {} },
  {
    chunks: [8, 2],
    tombs: [[15, 0, 107]], // a primeira linha é céu
    far: (w, h) => drownedSea(w, h, look.far, { horizon: 342, moon: [560, 178, 21], beacon: [1180, 74] }),
    mid: (w, h) => anchorage(w, h, look.mid, { sea: 474 }),
    deep: (w, h) => sunkenCity(w, h, look.deep, { seed: 3, bright: 0.32, whales: [[0.42, 0.34, 230, 1]] }),
  },
);
/** Fachada entre as colunas x0 e x1, do piso `floor` até `up` px acima dele */
const facade = (x0, x1, floor, up, opts) =>
  s.paint([x0 * T - 26, floor * T - up - 150, x1 * T + 26, floor * T], (R, where) =>
    warehouse(R, x0 * T, x1 * T, floor * T, floor * T - up, { stones: s.baseStones, where, ...opts }),
  );
const lamp = (tx, row, tall = 84, opts) => s.put('dockLamp', [tall, Math.round(tx)], tx, row, { front: false, ...opts });
/** Bandeirola em farrapos que o vento estica para a esquerda */
const pennant = (R, x, y, long, seed, mat = 'lona') =>
  R.area(x - long, y - 12, x, y + 26, (px, py) => {
    const t = (x - px) / long;
    const mid = y + Math.sin(t * 7 + seed) * 5 * t + t * 5;
    const half = 8 * (1 - t * 0.55);
    if (Math.abs(py - mid) > half || t > 0.72 + 0.28 * hash(Math.floor((py - mid + 40) / 4), seed)) return;
    R.max(px, py, 6 + Math.sin(t * 9 + seed) * 2.4, mat, -t * 0.08);
  });

// ---------- cais de chegada, debaixo do balanço do sobrado ----------
s.paint([0, 14 * T, 15.6 * T, QUAY * T], (R, where) => {
  stoneWall(R, 0, 14 * T, 15 * T, QUAY * T, s.baseStones, { seed: 4, moss: 0.2, where });
  R.area(15 * T - 10, 14 * T, 15 * T, QUAY * T, (x, y) => R.set(x, y, 5 + (fbm(x, y, 8, 3) - 0.5) * 2 - (y % 34 < 2 ? 2 : 0), 'pedraClara', 0.03));
  gateway(R, 5.4 * T, 30, QUAY * T, { tall: 92, seed: 3 });
  // Janelas da taverna
  for (const [cx, top, lit, seed] of [
    [9.9, 17.9, true, 2],
    [12.7, 15.7, true, 5],
    [2.3, 16.4, false, 8],
  ])
    R.area(cx * T - 30, top * T - 10, cx * T + 30, top * T + 50, (x, y) => {
      const p = casement(x - Math.round(cx * T) + 17, y - Math.round(top * T), 34, 38, { lit, seed, shutters: 9 });
      if (p) R.set(x, y, p.h + 1, p.mat, p.tone);
    });
  spar(R, 0, 15 * T + 5, 15 * T, 15 * T + 5, 5, { h0: 6, seed: 2 });
  for (const x of [14, 7.4 * T, 14.55 * T]) {
    spar(R, x, QUAY * T, x, 15 * T, 5.4, { h0: 6, seed: x });
    for (const side of x > 14 * T ? [-1] : [-1, 1]) spar(R, x, 17.2 * T, x + side * 40, 15 * T + 6, 3.4, { h0: 5, seed: x + side });
  }
});
s.light(9.9 * T, 18.5 * T, 120, 'glass', 0.8).light(12.7 * T, 16.3 * T, 120, 'glass', 0.8);
s.dangle('lantern', [], 3.6, 16.4);
s.put('barrel', [2], 1.4, 20, { front: false })
  .put('barrel', [5], 2.1, 20)
  .put('crate', [12, 3], 7.9, 20, { front: false })
  .put('amphora', [4, true], 8.8, 20);
s.put('barrel', [7], 12.5, 20, { front: false }).put('coil', [2], 13.6, 20);
facade(15.4, 21.3, QUAY, 122, { seed: 7, doors: [17.2 * T], roof: 'shed', ground: 66 });
s.put('crate', [13, 6], 15.9, 20, { front: false }).put('crabPot', [3], 16.6, 20).put('crabPot', [8], 19.4, 20, { front: false });
lamp(20.3, 20, 96);
s.put('bollard', [2], 22.9, 20);
s.hang([20 * T, 12 * T, 27 * T, QUAY * T], (R) => {
  const [hx, hy] = crane(R, 21.9 * T, QUAY * T, { tall: 206, reach: 112, drop: 92, seed: 4 });
  // Carga na rede
  R.area(hx - 20, hy - 4, hx + 21, hy + 34, (x, y) => {
    const [u, v] = [(x + 0.5 - hx) / 19, (y + 0.5 - hy - 15) / 17];
    const q = u * u + v * v;
    const bag = v < 0 ? Math.abs(u) < 0.25 + (v + 1) * 0.75 : true;
    if (q > 1 || !bag) return;
    const mesh = (x + y + 400) % 8 < 1 || (x - y + 800) % 8 < 1;
    R.max(x, y, 8 + Math.sqrt(1 - q) * 9 + (mesh ? 1 : -0.6), mesh ? 'corda' : fbm(x, y, 12, 5) > 0.5 ? 'madeira' : 'madeira2', mesh ? 0.04 : -0.1);
  });
});
// Sótão do sobrado (segredo)
s.paint([3 * T, 10 * T, 12 * T, 15 * T], (R, where) => {
  R.area(3 * T, 10 * T, 12 * T, 15 * T, (x, y) => {
    if (!where(x, y)) return;
    const p = planking(x, y, 12, { row: 10, long: 80 });
    R.set(x, y, p.h, p.mat, p.tone - 0.06);
  });
  for (const x of [4.4, 7.4, 10.4]) spar(R, x * T, 13 * T, x * T, 10 * T, 4, { h0: 3, seed: x });
  spar(R, 3 * T, 10.5 * T, 12 * T, 10.5 * T, 4, { h0: 4, seed: 9 });
});
s.put('chest', [true, 3], 6.1, 12)
  .put('candles', [4, 3], 8.2, 12)
  .put('crate', [10, 9], 11, 12, { front: false })
  .put('coil', [5], 3.6, 12, { front: false });

// ---------- píeres ----------
s.afloat('boat', [3, false, -4], 30.9, { dip: 9 }).afloat('buoy', [9, 2], 36.5, { dip: 14 });
s.put('crabPot', [4], 25.2, 20, { deck: true }).put('coil', [9], 28.4, 20, { deck: true });

// ---------- navio naufragado ----------
const DECK = { bow: 25 * T, waist: 23 * T, poop: 19 * T };
s.hang([31 * T, 0, 62 * T, 26 * T], (R) => {
  mast(R, 48.6 * T, DECK.waist, 610, { lean: -96, yard: 210, at: 0.6, cloth: 150, seed: 3, shrouds: 64 });
  // Traquete partido: o pé fincado no convés e o resto pendurado pelos cabos
  spar(R, 41 * T, DECK.bow, 39.6 * T, 19.6 * T, 8, { h0: 5, seed: 6, end: 7 });
  spar(R, 38.4 * T, 25.9 * T, 32.6 * T, 21.6 * T, 7, { h0: 5, seed: 7, end: 3 }); // gurupés
  const line = { r: 0.9, h0: 4, mat: 'rede' };
  rope(R, [39.6 * T, 19.7 * T], [46.3 * T, 9.2 * T], 22, line);
  rope(R, [45.6 * T, 6 * T], [57.6 * T, 18.9 * T], 14, line);
  rope(R, [45.4 * T, 5 * T], [32.9 * T, 21.8 * T], 26, line);
  // Amurada do castelo de popa, com a lanterna grande
  for (let x = 50 * T + 6; x < 58 * T; x += 17) spar(R, x, DECK.poop + 2, x, DECK.poop - 24, 2.2, { h0: 5, seed: x });
  spar(R, 50 * T - 2, DECK.poop - 25, 58 * T + 6, DECK.poop - 27, 3.4, { h0: 7, seed: 8 });
  spar(R, 57.5 * T, DECK.poop, 58.3 * T, DECK.poop - 66, 3, { h0: 6, seed: 11, end: 2 });
  pennant(R, 45.4 * T, 1.7 * T, 64, 3, 'lonaAzul');
});
s.back.push(['lantern', [], Math.round(58.4 * T), DECK.poop - 66]);
s.light(58.4 * T, DECK.poop - 44, 190, 'candle', 1.1);
s.put('helm', [2], 52.4, 18, { front: false }).put('barrel', [11], 55.6, 18, { front: false }).put('coil', [7], 54.3, 18);
s.back.push(['figurehead', [24, 1], Math.round(36.7 * T), 27.3 * T, true]);
// Camarote
s.paint([50 * T, 20 * T, 57 * T, 23 * T], (R, where) => {
  R.area(50 * T, 20 * T, 57 * T, 23 * T, (x, y) => {
    if (!where(x, y)) return;
    const p = planking(x, y, 31, { row: 8, long: 66 });
    R.set(x, y, p.h, p.mat, p.tone - 0.05);
  });
  for (const cx of [52.2, 55.4])
    R.area(cx * T - 24, 20.3 * T, cx * T + 24, 21.8 * T, (x, y) => {
      const p = casement(x - Math.round(cx * T) + 14, y - Math.round(20.45 * T), 28, 26, { lit: false, seed: 3, shutters: 6 });
      if (p) R.set(x, y, p.h + 1, p.mat, p.tone);
    });
  for (const x of [51.2, 53.8, 56.8]) spar(R, x * T, 23 * T, x * T, 20 * T, 3.4, { h0: 3, seed: x });
});
s.dangle('lantern', [], 53.8, 20.6);
// Porão
const HOLD = { x0: 40, y0: 27, x1: 57, y1: 32 };
s.paint([39.6 * T, 22.6 * T, HOLD.x1 * T, HOLD.y1 * T], (R, where) => {
  hold(R, 44.4 * T, 22.7 * T, 47.6 * T, HOLD.y0 * T + 6, { seed: 9, ribs: 0, where });
  hold(R, 39.6 * T, 26.7 * T, HOLD.x1 * T, HOLD.y1 * T, {
    seed: 5,
    where,
    holes: [
      [43.8 * T, 29.6 * T, 40, 27],
      [49.4 * T, 28.9 * T, 56, 32],
    ],
  });
});
s.light(45.8 * T, 23.6 * T, 190, 'moon', 0.9).beam(46 * T, 26, 22 * T, 32 * T, 0.34);
s.light(49.4 * T, 28.9 * T, 210, 'moon', 0.7).light(43.8 * T, 29.6 * T, 150, 'moon', 0.55);
s.put('cannon', [2, true], 44, 31, { front: false })
  .put('barrel', [12], 45.7, 31, { front: false })
  .put('crate', [12, 14], 48.6, 31, { front: false });
s.put('amphora', [6, true, true], 49.6, 31).put('chest', [true, 5, true], 53, 31, { front: false }).put('bones', [6, 4], 46.8, 31);
s.light(56 * T, 31 * T, 110, 'spore', 0.8);

// ---------- ilhota da capela ----------
const CHAPEL = { x0: 61.2, x1: 70.2, top: 9.4 };
s.paint([60 * T, CHAPEL.top * T - 40, 72 * T, QUAY * T], (R, where) => {
  const [x0, x1, floor, cx] = [CHAPEL.x0 * T, CHAPEL.x1 * T, QUAY * T, 64 * T];
  stoneWall(R, x0, CHAPEL.top * T - 30, x1, floor, s.wallStones, { seed: 14, moss: 0.2, where });
  // Abside aberta para o mar atrás do altar, e a janela que sobrou ao lado
  opening(R, cx, 62, floor - 118, 78, floor, { seed: 5, sill: 0 });
  tracery(R, cx, 62, floor - 118, 78, floor, { lights: 3, seed: 5, gone: 0.2 });
  opening(R, 68.2 * T, 26, floor - 108, 34, floor, { seed: 8, sill: 56 });
  tracery(R, 68.2 * T, 26, floor - 108, 34, floor - 56, { lights: 2, seed: 9, gone: 0.1 });
  for (const c of [61.5, 66.7, 69.8]) column(R, Math.round(c * T), floor - 224, floor, 11, { flutes: 5 });
  crumble(R, x0 - 24, CHAPEL.top * T - 40, x1 + 24, floor, s.wallStones, (x) => {
    const t = (x / T - 64) / 4.6;
    return floor - 262 + 74 * Math.max(0, Math.abs(t)) ** 1.5 + (fbm(x, 5, 40, 13) - 0.5) * 46 + (x > 66.8 * T ? 34 : 0);
  });
});
s.put('candelabra', [5, 2], 61.9, 20, { front: false }).put('candelabra', [5, 6], 66.1, 20, { front: false }).put('candles', [5, 3], 68.2, 20);
s.put('anchor', [2], 71.6, 20, { front: false }).put('bollard', [5], 60.5, 20).put('headstone', ['cross', 3], 69.6, 20, { front: false });
s.hang([57 * T, 16 * T, 61 * T, 24 * T], (R) => rope(R, [57.4 * T, 18.4 * T], [60.5 * T, 20.7 * T], 26, { r: 1.5, h0: 6 }));

// ---------- torre da barra ----------
s.paint([73 * T, 16.6 * T, 79 * T, QUAY * T], (R, where) => {
  stoneWall(R, 73 * T, 16.6 * T, 79 * T, QUAY * T, s.wallStones, { seed: 21, moss: 0.24, where });
  arch(R, 76 * T, 18.9 * T, 82, 54, QUAY * T, { band: 12, seed: 4, h0: 3 });
});
// O alto da torre, atrás da parte de pedra maciça
const TOWER = { x0: 73.3 * T, x1: 78.7 * T, top: 4.4 * T };
s.paint([TOWER.x0 - 14, TOWER.top - 40, TOWER.x1 + 14, 13 * T + 12], (R) => {
  const { x0, x1, top } = TOWER;
  stoneWall(R, x0, top, x1, 13 * T + 12, s.wallStones, { seed: 23, moss: 0.1 });
  R.area(x0 - 9, top - 26, x1 + 9, top + 16, (x, y) => {
    const merlon = (x - x0 + 9) % 37 < 22;
    if (y < top - 4 && !merlon) return;
    const course = (y - top + 40) % 13 < 1 || (x - x0 + 9) % 37 < 1;
    R.set(x, y, 6 - (course ? 1.8 : 0) - (y > top + 12 ? 2 : 0) + (fbm(x, y, 8, 4) - 0.5) * 1.6, 'pedraClara', y > top + 10 ? -0.12 : 0.02);
  });
  for (const cy of [6.6, 9.8]) {
    opening(R, 76 * T, 12, cy * T + 22, 17, cy * T + 58, { seed: cy, sill: 6 });
    R.area(
      76 * T - 12,
      cy * T,
      76 * T + 12,
      cy * T + 54,
      (x, y) => !R.mat[Math.max(0, R.at(x, y))] && R.set(x, y, -3, 'janela', -0.05 - Math.abs(x - 76 * T) * 0.008),
    );
  }
});
s.light(76 * T, 7.4 * T, 130, 'glass', 0.7).light(76 * T, 10.6 * T, 130, 'glass', 0.7);
s.hang([66 * T, 0, 77 * T, 5 * T], (R) => {
  spar(R, 76 * T, TOWER.top, 76 * T, TOWER.top - 96, 2.6, { h0: 5, seed: 3, end: 1.6 });
  pennant(R, 76 * T, TOWER.top - 84, 76, 5);
});
s.torch(79.9 * T, 18.3 * T);

// ---------- porto de dentro ----------
facade(80.4, 86.2, QUAY, 176, { seed: 15, doors: [84.6 * T], ground: 78, hoist: false });
s.put('barrel', [21], 80.2, 20, { front: false }).put('crate', [12, 22], 86, 20, { front: false }).put('bollard', [8], 86.6, 20);
s.hang([86 * T, 6 * T, 108 * T, QUAY * T], (R) => {
  // Postes com bandeirolas e redes que o vendaval estica
  for (const [x, tall, seed] of [
    [88.2, 300, 2],
    [95.6, 340, 5],
    [103.4, 290, 8],
  ]) {
    spar(R, x * T, QUAY * T + 2, x * T - 10, QUAY * T - tall, 4.6, { h0: 5, seed, end: 2.6 });
    pennant(R, x * T - 10, QUAY * T - tall + 14, 70, seed, ['lona', 'lonaOcre', 'lonaAzul'][seed % 3]);
  }
  rope(R, [88 * T, 13 * T], [95.3 * T, 11.6 * T], 34, { r: 1, h0: 4 });
  rope(R, [95.3 * T, 11.8 * T], [103.2 * T, 13.4 * T], 38, { r: 1, h0: 4 });
  for (let i = 0; i < 11; i++) {
    const t = (i + 0.5) / 11;
    const [x, y] = [88 * T + 7.3 * T * t, 13 * T - 1.4 * T * t + Math.sin(t * Math.PI) * 34];
    pennant(R, x, y + 6, 20, i, ['lonaOcre', 'lona', 'lonaAzul'][i % 3]);
  }
  net(R, 96.4 * T, 102.6 * T, 14.2 * T, 74, 4);
});
lamp(90.9, 20, 88, { deck: true }).put('crabPot', [12], 98.6, 20, { deck: true }).put('barrel', [23], 96.6, 20, { deck: true, front: false });
lamp(105.2, 20, 88, { deck: true, flip: true });
s.afloat('boat', [8, false, 5], 93, { dip: 10 }).afloat('buoy', [-8, 5], 100.9, { dip: 14 });

// ---------- cais de dentro ----------
facade(108.6, 114.4, QUAY, 214, { seed: 27, doors: [110.2 * T], ground: 80 });
facade(114.8, 121.6, QUAY, 158, { seed: 31, doors: [118 * T], ground: 80, roof: 'shed', hoist: false });
s.put('bollard', [9], 108.6, 20)
  .put('anchor', [6], 114.4, 20, { front: false })
  .put('crate', [14, 31], 117.4, 20, { front: false })
  .put('crate', [10, 33], 118.4, 20);
lamp(109.7, 20, 92);
s.paint([121 * T, 12 * T, 140 * T, 19 * T], (R, where) => {
  stoneWall(R, 121.4 * T, 12 * T, 140 * T, 19 * T, s.baseStones, { seed: 34, moss: 0.24, where });
  R.area(121.4 * T, 12 * T, 121.8 * T, 19 * T, (x, y) => R.set(x, y, 5 + (fbm(x, y, 8, 3) - 0.5) * 2 - (y % 34 < 2 ? 2 : 0), 'pedraClara', 0.03));
  for (const cx of [125.4, 130.9]) {
    opening(R, Math.round(cx * T), 48, 15.8 * T, 52, 19 * T, { seed: cx, sill: 22 });
    R.area(cx * T - 48, 14 * T, cx * T + 48, 19 * T - 22, (x, y) => {
      if (Math.abs(((x - cx * T + 400) % 16) - 8) < 1.6 && !R.mat[Math.max(0, R.at(x, y))])
        R.set(x, y, 1, fbm(x, y, 9, 4) > 0.5 ? 'ferrugem' : 'ferro');
    });
  }
  spar(R, 122 * T, 12 * T + 5, 140 * T, 12 * T + 5, 5, { h0: 6, seed: 41 });
  for (const x of [122.3, 128.1, 133.8]) {
    spar(R, x * T, 19 * T, x * T, 12 * T, 5.6, { h0: 6, seed: x });
    for (const side of [-1, 1]) spar(R, x * T, 14.4 * T, x * T + side * 44, 12 * T + 6, 3.4, { h0: 5, seed: x + side });
  }
  doorway(R, Math.round(137.6 * T), 44, 16.6 * T, 44, 19 * T, { seed: 5 });
});
s.dangle('lantern', [], 125.4, 13.4)
  .dangle('lantern', [], 131, 13.6)
  .light(137.8 * T, 17 * T, 170, 'candle', 0.9);
s.put('barrel', [41], 124.2, 18, { front: false }).put('amphora', [9], 128.9, 18, { front: false }).put('crabPot', [15], 133.2, 18, { front: false });
s.put('crate', [11, 44], 127.4, 14, { deck: true });

// ---------- fundo do mar ----------
const bed = (x) => s.ground(x / T, SEA + 1);
/** Algas e corais no fundo entre as colunas x0 e x1 */
const garden = (x0, x1, seed, opts = {}) =>
  s.hang([x0 * T - 30, SEA * T, x1 * T + 30, BED * T + 10], (R) => {
    ribbons(R, x0 * T, x1 * T, BED * T, 30, seed, { every: 5 });
    reef(R, x0 * T, x1 * T, (x) => bed(x) + 4, seed, { every: 40, size: 24, kinds: [0, 1, 2, 3, 4], ...opts });
    for (let x = x0 * T + 24, i = 0; x < x1 * T - 16; x += 60 + hash(i, 3, seed) * 70, i++)
      kelp(R, Math.round(x), bed(x) + 6, 120 + hash(i, 4, seed) * 170, seed * 7 + i);
  });
garden(24, 37, 5);
garden(58, 60, 9, { size: 18 });
garden(87, 108, 13);
s.put('anchor', [4], 26.3, 33, { front: false })
  .put('amphora', [12, true, true], 35.7, 32)
  .put('chest', [false, 8, true], 90.4, 33, { front: false })
  .put('amphora', [14, false, true], 94.2, 33);
s.put('boat', [12, true, 0], 103, 33, { front: false }).put('bones', [6, 8], 88.6, 33).put('cannon', [7, true], 30.4, 31, { front: false });
for (const [tx, ty] of [
  [29.6, 31.4],
  [34.2, 32.2],
  [91.6, 33],
  [98.8, 30.2],
  [105.8, 33],
])
  s.light(tx * T, ty * T, 130, 'spore', 0.6);

// ---------- luar e silhuetas ----------
for (const [tx, r, force] of [
  [19, 380, 0.5],
  [30, 460, 0.6],
  [43, 460, 0.6],
  [55, 440, 0.6],
  [66, 460, 0.65],
  [82, 440, 0.6],
  [94, 460, 0.6],
  [106, 440, 0.6],
  [117, 400, 0.5],
])
  s.light(tx * T, 10.4 * T, r, 'moon', force);
for (const [name, tx, row] of [
  ['rigging', 24, QUAY],
  ['piles', 31, QUAY],
  ['netting', 41, QUAY],
  ['piles', 59.4, QUAY],
  ['rigging', 71, QUAY],
  ['netting', 88, QUAY],
  ['piles', 97, QUAY],
  ['rigging', 106, QUAY],
  ['piles', 113, QUAY],
])
  s.silhouettes.push([name, Math.round(tx * T), row * T - 248]);
for (const [name, tx] of [
  ['kelps', 29],
  ['corals', 38],
  ['kelps', 92],
  ['corals', 101],
])
  s.silhouettes.push([name, Math.round(tx * T), 36 * T - 360]);

export default s;
