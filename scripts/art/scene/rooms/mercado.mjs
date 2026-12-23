// Fase 10, Mercado Submerso: o cenário em cima da planta de scripts/maps/mercado.mjs (medidas em tiles). A galeria de ferro
// e vidro dos mercadores, aberta para o outro lado dela e para o céu do fim da tarde; a rua dos peixeiros, de tijolo; e o
// salão dos arpoadores, com a baleia pendurada. Tudo o que fica abaixo da linha 19 está debaixo d'água até o ralo abrir.
import { azulejos, bracket, caravel, clockFace, eelColumn, glassRoof, hangingSign, harpoonRack, ironArch, ironBeam, ironColumn } from '../arcade.mjs';
import { lanternString, pendulum, shoalPicture, shopfront, strung, whaleBones } from '../arcade.mjs';
import { joined } from '../distance.mjs';
import { gateway } from '../harbor.mjs';
import { gear } from '../ironwork.mjs';
import { MARKET_KIT } from '../kits/market.mjs';
import { MARKET } from '../looks-sea.mjs';
import { anemone, antler, kelp, reef, ribbons, rope } from '../marine.mjs';
import { hash } from '../noise.mjs';
import { TILE as T } from '../plan.mjs';
import { Stage } from '../stage.mjs';
import { arcadeAcross, drownedArcade, duskRoofs } from '../vistas/market.mjs';
import { drownedSea } from '../vistas/sea.mjs';
import { culvert, outfall, pilaster } from '../waterworks.mjs';

const look = {
  ...MARKET,
  regions: [
    { skin: 'brick', x0: 0, y0: 0, x1: 132, y1: 38 },
    { skin: 'loft', x0: 108, y0: 0, x1: 132, y1: 38 },
  ],
  deck: (tx, ty) => (tx >= 108 ? (ty === 28 ? 'wood' : 'rope') : ty === 30 ? 'iron' : ty === 17 ? 'canopy' : ty === 16 ? 'awning' : 'gallery'),
};
const s = new Stage('mercado', look, MARKET_KIT, {
  chunks: [8, 2],
  tombs: [[14, 0, 46]], // a primeira linha da galeria é o telhado de vidro
  far: (w, h) =>
    joined(
      duskRoofs(w, h, look.far, { seed: 4, horizon: 156, moon: [560, 62, 25] }),
      drownedSea(w, h, look.far, { horizon: 392, moon: [1140, 250, 20], beacon: [1362, 104] }),
      910,
      40,
    ),
  mid: (w, h) => arcadeAcross(w, h, look.mid, { seed: 3, to: 1372 }),
  deep: (w, h) => drownedArcade(w, h, look.deep, { seed: 2 }),
});

// ---------- vestíbulo, debaixo da sala do relógio ----------
s.hall(1, 14, 12, 18, {
  piers: [1.5, 4.7, 10.3, 13.5],
  r: 10,
  base: 30,
  torches: [1, 2],
  bays: [null, ['panel', { cols: 12, rows: 8, y: 142, picture: caravel }], ['panel', { cols: 5, rows: 6, y: 118 }]],
});
s.paint([1.4 * T, 13 * T, 4.8 * T, 18 * T], (R) => gateway(R, Math.round(3.1 * T), 27, 18 * T, { tall: 74, open: true, seed: 3 }));
s.put('sacks', [2, 4], 11.4, 17, { front: false }).put('basket', ['laranja', 2], 12.6, 17);

// ---------- galeria dos mercadores ----------
const G = { x0: 14 * T, x1: 60 * T, eave: 104, floor: 30 * T };
/** Colunas de ferro (px) */
const [A, B, C, D, E, F, Z] = [14.5, 21, 28, 42, 48, 54, 59.5].map((x) => Math.round(x * T));
/** Pisos em que cada coluna se apoia, do telhado para baixo (linhas do mapa) */
const ORDERS = [
  [A, [21]],
  [B, [6, 14, 24]],
  [C, [6, 14, 27]],
  [D, [6, 14, 30]],
  [E, [6, 12, 30]],
  [F, [6, 12, 30]],
  [Z, [9, 30]],
];
const UNDER = 17; // grossura das sacadas
s.paint([G.x0, 0, G.x1, G.floor], (R) => R.area(G.x0, 0, G.x1, G.floor, (x, y) => R.clear(x, y)));
s.paint([G.x0, 0, G.x1, G.floor], (R) => {
  const bays = ORDERS.map(([x]) => x);
  glassRoof(R, G.x0, G.x1, 0, G.eave, bays, { seed: 5, broken: 0.36 });
  ironBeam(R, G.x0, G.x1, G.eave, { seed: 2 });
  bays.slice(1).forEach((x, i) => ironArch(R, bays[i] + 7, x - 7, G.eave + 13, x === D ? 74 : 40, { seed: i }));
  for (const [x, rows] of ORDERS)
    rows.forEach((row, i) => ironColumn(R, x, i ? rows[i - 1] * T + UNDER : G.eave + 13, row * T, i === rows.length - 1 ? 8 : 6, { seed: x + i }));
  // Debaixo das sacadas: arcos rendados entre as colunas e mãos-francesas nas pontas
  for (const [xa, xb, row, drop] of [
    [B, C, 6, 40],
    [E, F, 6, 40],
    [B, C, 14, 54],
    [D, E, 14, 48],
    [E, F, 12, 48],
    [F, Z, 9, 46],
  ])
    ironArch(R, xa + 7, xb - 7, row * T + UNDER, drop, { seed: xa });
  for (const [x, row, side, reach] of [
    [B, 6, -1, 74],
    [C, 6, 1, 54],
    [D, 6, -1, 84],
    [D, 6, 1, 28],
    [E, 6, -1, 28],
    [D, 14, -1, 28],
  ])
    bracket(R, x, row * T + UNDER, side, reach, { seed: x + row });
});
/** Lojas: [x0, x1, linha do piso, opções]; as de cima ainda acesas, as de baixo afogadas */
const SHOPS = [
  [B + 12, C - 12, 14, { paint: 'lojaVinho', sign: 'enguia', goods: 'vidros', door: -1 }],
  [D + 12, E - 11, 14, { paint: 'lojaVerde', sign: 'lua', goods: 'relogios' }],
  [E + 12, F - 11, 12, { paint: 'lojaOcre', sign: 'balanca', goods: 'tecidos', door: -1 }],
  [F + 12, Z - 10, 9, { paint: 'lojaAzul', sign: 'concha', goods: 'vidros' }],
  [A + 16, 20 * T - 6, 21, { paint: 'lojaAzul', sign: 'peixe', state: 'dark' }],
  [B + 10, 26 * T - 6, 24, { paint: 'lojaOcre', sign: 'bota', state: 'shut', door: 0 }],
  [D + 14, 47 * T - 5, 30, { paint: 'lojaVinho', sign: 'ancora', state: 'dark' }],
  [49 * T + 6, F - 12, 30, { paint: 'lojaVerde', sign: 'chave', state: 'open', door: -1 }],
];
const SHOP = 122;
SHOPS.forEach(([x0, x1, row, opts], i) => {
  const [floor, lit] = [row * T, !opts.state];
  s.paint([x0 - 8, floor - SHOP - 12, x1 + 8, floor], (R) => shopfront(R, x0, x1, floor, { tall: SHOP, seed: 20 + i * 7, ...opts }));
  if (lit) s.light((x0 + x1) / 2, floor - 52, 160, 'candle', 0.95);
});
/** Em cima do telhado das lojas, o que não coube dentro: [objeto, argumentos, loja, fração da largura] */
for (const [name, args, i, at] of [
  ['crate', [11, 3], 0, 0.2],
  ['basket', ['concha', 5], 0, 0.42],
  ['barrel', [4], 0, 0.8],
  ['rolls', [2], 1, 0.4],
  ['crate', [12, 9], 1, 0.82],
  ['sacks', [3, 7], 2, 0.34],
  ['crate', [10, 12], 2, 0.76],
  ['crabPot', [3], 3, 0.24],
  ['amphora', [6], 3, 0.6],
  ['crabPot', [8], 5, 0.3],
  ['crate', [12, 17], 6, 0.6],
])
  s.back.push([name, args, Math.round(SHOPS[i][0] + (SHOPS[i][1] - SHOPS[i][0]) * at), SHOPS[i][2] * T - SHOP - 7]);

// Quiosque do meio: a coluna de vidro com as enguias segura o toldo em que se pisa
const K = { x: 35 * T, half: 42, top: 17 * T + 26, floor: G.floor };
s.paint([31 * T, K.top - 10, 39 * T, K.floor], (R) => {
  for (const side of [-1, 1]) {
    const x = K.x + side * 112;
    ironColumn(R, x, K.top, K.floor, 5, { seed: x, plinth: 20 });
    bracket(R, x, K.top + 6, -side, 44, { seed: x });
  }
  eelColumn(R, K.x, K.half, K.top, K.floor, { seed: 8, eels: 5 });
});
s.light(K.x, 20.4 * T, 210, 'spore', 1)
  .light(K.x, 24 * T, 220, 'spore', 1)
  .light(K.x, 28 * T, 210, 'spore', 0.9);

// Lanternas de papel de coluna a coluna, o luar que entra pelos vidros quebrados e a tabuleta da entrada
const LIGHTS = { Rubro: 'ember', Ambar: 'candle', Jade: 'spore' };
for (const [a, b, sag, n, kinds, glow, dead] of [
  [[B, 7.5 * T], [C, 7.5 * T], 26, 6, ['Rubro', 'Ambar', 'Rubro', 'Jade'], [1, 4]],
  [[C, 8 * T], [D, 8 * T], 62, 11, ['Ambar', 'Rubro', 'Jade', 'Rubro'], [1, 5, 9], [3]],
  [[C, 11.2 * T], [D, 11.4 * T], 58, 10, ['Rubro', 'Ambar', 'Jade'], [1, 5, 8], [6]],
  [[D, 7.7 * T], [E, 7.7 * T], 24, 5, ['Jade', 'Ambar', 'Rubro'], [2]],
  [[A, 10.6 * T], [B, 9.6 * T], 30, 5, ['Ambar', 'Rubro', 'Ambar', 'Jade'], [1, 3]],
  [[E, 13.9 * T], [F, 13.9 * T], 28, 5, ['Rubro', 'Jade', 'Ambar'], [2]],
  [[F, 11 * T], [Z, 11 * T], 26, 5, ['Ambar', 'Rubro'], [1, 3]],
]) {
  s.hang([a[0] - 6, Math.min(a[1], b[1]) - 6, b[0] + 6, Math.max(a[1], b[1]) + sag + 30], (R) => lanternString(R, a, b, sag, n, kinds, { dead }));
  const at = strung(a, b, sag, n);
  for (const i of glow) s.light(at[i][0], at[i][1] + 10, 110, LIGHTS[kinds[i % kinds.length]], 0.8);
}
s.beam(19 * T, 46, 60, 16 * T, 0.3)
  .beam(32 * T, 60, 60, 17 * T, 0.36)
  .beam(38.4 * T, 40, 60, 17 * T, 0.26)
  .beam(57 * T, 40, 60, 9 * T, 0.3);
s.light(32 * T, 3.4 * T, 220, 'moon', 0.8)
  .light(19 * T, 4 * T, 200, 'moon', 0.7)
  .light(56.6 * T, 3 * T, 180, 'moon', 0.7);
s.hang([14 * T, 8 * T, 18 * T, 16 * T], (R) => hangingSign(R, A + 6, 11.4 * T, 1, 'peixe', { mat: 'lojaVinho', seed: 4 }));

// Nas sacadas: a feira que ficou
s.put('stall', ['lona', 'peixe', 1], 26, 5, { deck: true, front: false }).put('basket', ['peixe', 3], 28.6, 5, { deck: true });
// O varal vai pendurado do telhado
s.back.push(['fishRack', [6, 3], Math.round(20.6 * T), 4 * T + 6]);
s.hang([18.6 * T, G.eave, 22.6 * T, 4.4 * T], (R) => {
  for (const x of [19.4, 21.8]) rope(R, [x * T, G.eave + 12], [x * T, 4 * T + 6], 0, { r: 1.1, h0: 4 });
});
s.put('sacks', [3, 2], 36.2, 5, { deck: true, front: false }).put('rolls', [5], 40.8, 5, { deck: true, front: false });
s.put('crate', [12, 5], 52, 5, { deck: true, front: false }).put('scales', [2], 52, 5, { deck: true, front: false, lift: 25 });
s.put('basket', ['laranja', 1], 21.9, 13, { deck: true }).put('basket', ['peixe', 8], 47.2, 13, { deck: true });
s.put('barrel', [3], 53.4, 11, { deck: true }).put('basket', ['concha', 4], 55, 8, { deck: true });
// Varas em que o passadiço se pendura do telhado, longe das colunas
s.hang([18 * T, G.eave, 44 * T, 6 * T + 6], (R) => {
  for (const x of [18.4, 29.6, 34.4, 38])
    ironColumn(R, Math.round(x * T), G.eave + 13, 6 * T + 4, 2, { seed: x, plinth: 0, capital: false, ring: 40, h0: 4 });
});

// Fundo da galeria: coral, algas e o ralo que esvazia tudo
s.paint([54.6 * T, 24 * T, 60 * T, 30 * T], (R) => {
  culvert(R, 57 * T, 58, 27.6 * T, 56, G.floor, { seed: 6, rings: 3, depth: 12, h0: 2, barred: true, broken: 0.15 });
});
const bed = (x, from = 20) => s.ground(x / T, from);
s.hang([14 * T, 20 * T, 60 * T, G.floor + 8], (R) => {
  for (const [a, b, y, seed] of [
    [14, 20, 21, 3],
    [20, 26, 24, 5],
    [26, 29, 27, 7],
    [29, 47, 30, 9],
    [49, 60, 30, 13],
  ]) {
    ribbons(R, a * T, b * T, y * T, 20, seed, { every: 7 });
    reef(R, a * T + 14, b * T - 12, (x) => bed(x) + 4, seed, { every: 92, size: 17 });
  }
  for (const [tx, tall] of [
    [19.4, 90],
    [25.2, 110],
    [28.6, 150],
    [30.2, 190],
    [40.4, 170],
    [41.9, 120],
    [47.8, 160],
    [53.9, 210],
    [59.2, 180],
  ])
    kelp(R, Math.round(tx * T), bed(tx * T) + 6, tall, Math.round(tx * 9));
  for (const [x, y, r] of [
    [B - 6, 22.8 * T, 7],
    [C + 7, 25.4 * T, 7],
    [D + 7, 27.7 * T, 8],
    [E - 7, 26.2 * T, 6],
    [F + 6, 28 * T, 8],
  ])
    anemone(R, x, y, r, x, { h0: 9 });
});
s.put('stall', ['lonaAzul', 'concha', 4], 44.6, 29).put('basket', ['concha', 9], 41.2, 29, { front: false });
s.put('crate', [13, 7], 30.2, 29, { front: false }).put('amphora', [4, true, true], 38.8, 29).put('barrel', [15], 53, 29);
s.put('crate', [12, 28], 58.6, 29, { front: false }).put('rubble', [7, 40, 3, 16], 55.6, 29);
for (const [tx, ty] of [
  [16.4, 20.4],
  [23, 23.4],
  [30, 29],
  [45.6, 29.2],
  [51.6, 29],
  [57, 27.6],
])
  s.light(tx * T, ty * T, 130, 'spore', 0.7);
// Alçapão e a câmara embaixo dele
s.put('chest', [false, 5, true], 49.4, 32, { front: false }).put('amphora', [8, true, true], 46, 32);
s.hang([43 * T, 31 * T, 51 * T, 33 * T + 6], (R) => {
  reef(R, 43 * T + 8, 51 * T - 8, () => 33 * T + 3, 23, { every: 50, size: 15 });
  for (const [x, y, r] of [
    [43.5, 31.6, 7],
    [50.6, 31.4, 7],
  ])
    anemone(R, x * T, y * T, r, x, { h0: 6 });
});
s.light(44.4 * T, 32.2 * T, 100, 'spore', 0.9).light(49.6 * T, 32.2 * T, 100, 'spore', 0.7);

// ---------- sala do relógio ----------
s.hall(5, 14, 1, 6, { piers: [5.4, 13.6], r: 9, base: 26, torches: false });
s.halls.pop(); // nada na frente do mostrador
const DIAL = { x: Math.round(10.5 * T), y: Math.round(3.25 * T), r: 55 };
s.paint([5 * T, 1 * T, 14 * T, 6 * T], (R) => {
  gear(R, 6.9 * T, 2.1 * T, 27, 14, { seed: 0.3, h0: 3 });
  gear(R, 8.3 * T, 3.1 * T, 15, 9, { seed: 0.7, h0: 5, spokes: 4 });
  gear(R, 13 * T, 2 * T, 22, 12, { seed: 0.1, h0: 3 });
  clockFace(R, DIAL.x, DIAL.y, DIAL.r, { at: [7, 22], seed: 4 });
  pendulum(R, 13 * T, 2 * T, 4.8 * T, 10, { lean: 5 });
});
s.light(DIAL.x, DIAL.y, 190, 'moon', 1).beam(DIAL.x, DIAL.r * 0.9, DIAL.y - 40, 6 * T, 0.32);
s.light(6.2 * T, 4.4 * T, 120, 'candle', 0.9).back.push(['sconce', [2], Math.round(5.9 * T), Math.round(4.4 * T)]);
s.put('chest', [true, 4], 1.7, 5, { front: false }).put('candles', [4, 6], 3.4, 5);

// ---------- rua dos peixeiros ----------
const STREET = { r: 10, base: 0, torches: false };
s.hall(60, 80, 21, 29, {
  ...STREET,
  piers: [60.6, 65.2, 69.4, 74.6, 79.4],
  bays: [
    ['shop', { paint: 'lojaVinho', sign: 'enguia', state: 'dark' }],
    ['tunnel', { half: 42, tall: 92, sill: 44, barred: true, broken: 0.35, beam: 0 }],
    [
      ['shop', { paint: 'lojaAzul', sign: 'peixe', state: 'shut', door: -1 }],
      ['sign', { at: 74, y: 24 * T, side: -1, sign: 'peixe', mat: 'lojaAzul' }],
    ],
    ['tunnel', { half: 46, tall: 92, sill: 30, barred: true, broken: 0.8, beam: 0 }],
  ],
});
s.hall(80, 90, 19, 29, { ...STREET, piers: [80.5, 89.5], r: 12, bays: [['tunnel', { half: 100, tall: 128, sill: 20, beam: 0.2, rings: 3 }]] });
s.hall(90, 108, 21, 29, {
  ...STREET,
  piers: [90.6, 95.2, 99.4, 103.8, 107.5],
  bays: [
    ['shop', { paint: 'lojaVerde', sign: 'concha', state: 'open' }],
    ['panel', { cols: 8, rows: 8, y: 150, picture: shoalPicture, gone: 0.14 }],
    ['shop', { paint: 'lojaOcre', sign: 'ancora', state: 'dark', door: -1 }],
    ['tunnel', { half: 38, tall: 92, sill: 44, barred: true, broken: 0.5, beam: 0 }],
  ],
});
s.put('fountain', [3], 84.9, 28, { front: false });
s.put('dockLamp', [104, 5], 81.6, 28, { front: false }).put('dockLamp', [104, 9], 88.4, 28, { front: false, flip: true });
s.put('stall', ['lonaOcre', 'concha', 6], 68.2, 28)
  .put('crabPot', [5], 63.4, 28)
  .put('basket', ['concha', 7], 71.6, 28)
  .put('crate', [12, 33], 77.6, 28)
  .put('barrel', [26], 78.5, 28, { front: false });
s.put('amphora', [9, true, true], 92.6, 28)
  .put('stall', ['lona', 'concha', 8], 97.6, 28)
  .put('crate', [13, 41], 101.9, 28)
  .put('crabPot', [14], 105.8, 28)
  .put('anchor', [4], 106.8, 28, { front: false });
s.hang([60 * T, 19 * T, 108 * T, 29 * T + 8], (R) => {
  ribbons(R, 60 * T, 108 * T, 29 * T, 20, 17, { every: 6 });
  reef(R, 60 * T + 20, 108 * T - 14, (x) => bed(x, 26) + 4, 19, { every: 88, size: 18 });
  for (let x = 61.4 * T, i = 0; x < 107 * T; x += 90 + hash(i, 3, 5) * 130, i++)
    kelp(R, Math.round(x), bed(x, 26) + 6, 80 + hash(i, 4, 5) * 90, 90 + i);
  for (const [x, y, r] of [
    [65.2, 24.6, 8],
    [74.6, 23.4, 7],
    [80.5, 25.6, 9],
    [89.5, 24.4, 8],
    [95.2, 26.2, 7],
    [103.8, 24.2, 8],
  ])
    anemone(R, x * T, y * T, r, x * 3, { h0: 8 });
  // Coral que tomou os braços dos postes
  antler(R, 81.6 * T + 8, 26.2 * T, 26, 3, { h0: 9 });
  antler(R, 88.4 * T - 8, 25.8 * T, 24, 6, { h0: 9, mat: 'coralRosa' });
  // Fios de lanternas apagadas, que boiam frouxas
  lanternString(R, [60.6 * T, 22.6 * T], [69.4 * T, 22.8 * T], 34, 7, ['Rubro'], { dead: [0, 1, 2, 3, 4, 5, 6] });
  lanternString(R, [69.4 * T, 22.8 * T], [79.4 * T, 22.4 * T], 40, 8, ['Rubro'], { dead: [0, 1, 2, 3, 4, 5, 6, 7] });
  lanternString(R, [90.6 * T, 22.6 * T], [99.4 * T, 22.8 * T], 36, 7, ['Rubro'], { dead: [0, 1, 2, 3, 4, 5, 6] });
});
for (const [tx, ty, r] of [
  [62.6, 28.4, 130],
  [67.2, 24.6, 150],
  [73, 28.2, 130],
  [77, 24.6, 150],
  [81, 26, 130],
  [85, 23, 230],
  [89, 25.4, 130],
  [93.4, 28.2, 130],
  [97.4, 24.4, 150],
  [101.2, 28.2, 130],
  [105.6, 24.6, 150],
])
  s.light(tx * T, ty * T, r, 'spore', 0.75);

// ---------- salão dos arpoadores ----------
const HALL = { x0: 108 * T, x1: 130 * T, top: 6 * T, floor: 28 * T };
s.hall(108, 130, 6, 28, {
  piers: [108.6, 116.6, 123.6, 129.4],
  r: 13,
  base: 34,
  torches: false,
  bays: [
    ['mill', { half: 74, spring: 18.2 * T, bottom: 23.6 * T, beam: 0.34 }],
    ['mill', { half: 66, spring: 18.2 * T, bottom: 23.6 * T, beam: 0.34 }],
    ['mill', { half: 56, spring: 18.2 * T, bottom: 23.6 * T, beam: 0.3 }],
  ],
});
s.paint([HALL.x0, HALL.top, HALL.x1, 15 * T], (R) => {
  ironBeam(R, HALL.x0, HALL.x1, 7.5 * T, { seed: 8, tall: 16 });
  ironArch(R, 108.6 * T + 14, 116.6 * T - 14, 7.5 * T + 16, 44, { seed: 4 });
  ironArch(R, 116.6 * T + 14, 123.6 * T - 14, 7.5 * T + 16, 40, { seed: 5 });
  ironArch(R, 123.6 * T + 14, 129.4 * T - 14, 7.5 * T + 16, 34, { seed: 6 });
  // A saída: arco aberto para o mar
  culvert(R, 128.2 * T, 34, 10.2 * T, 33, 12 * T, { seed: 8, rings: 2, depth: 9 });
});
s.light(128.4 * T, 10.4 * T, 170, 'moon', 1).light(126 * T, 10.4 * T, 130, 'candle', 0.7);
s.hang([HALL.x0, HALL.top, HALL.x1, 16 * T], (R) => {
  const hooks = whaleBones(R, 109.8 * T, 10.6 * T, 398, { dir: 1, seed: 3 });
  for (const [x, y] of hooks) MARKET_KIT.chain(R, Math.round(x), 7.5 * T + 10, Math.round(y));
});
s.paint([HALL.x0, 23 * T, HALL.x1, HALL.floor], (R) => {
  harpoonRack(R, Math.round(112.4 * T), Math.round(114.3 * T), HALL.floor, { tall: 112, seed: 2 });
  harpoonRack(R, Math.round(118 * T), Math.round(120.2 * T), HALL.floor, { tall: 118, seed: 5 });
});
s.put('jawArch', [46, 122, 3], 110.5, 27, { front: false });
s.put('coil', [4], 112.2, 27).put('barrel', [31], 116.9, 27, { front: false }).put('barrel', [36], 117.8, 27);
s.put('tryPot', [2], 121.9, 27, { front: false }).light(121.9 * T, 27.4 * T, 130, 'ember', 1);
s.put('boat', [6, false, 0], 125.4, 27, { front: false }).put('crate', [13, 50], 128.6, 27, { front: false });
s.put('coil', [11], 128.4, 11).put('dockLamp', [92, 7], 126.4, 11, { front: false });
s.torch(116.6 * T, 24.6 * T)
  .torch(123.6 * T, 24.6 * T)
  .torch(108.9 * T, 23.4 * T)
  .torch(129.2 * T, 24.8 * T);
s.torch(116.6 * T, 13.6 * T)
  .torch(123.6 * T, 16.4 * T)
  .torch(108.9 * T, 12.6 * T)
  .torch(123.6 * T, 10 * T);
s.light(113 * T, 9.6 * T, 190, 'candle', 0.7);
s.hang([HALL.x0, HALL.top, HALL.x1, HALL.floor], (R) => rope(R, [108.8 * T, 12 * T], [116.6 * T, 13.4 * T], 40, { r: 1.4, h0: 5 }));
s.put('barrel', [44], 121.4, 30, { front: false }).put('chest', [true, 9], 119.6, 30, { front: false }).put('candles', [4, 9], 118.4, 30);

// ---------- silhuetas ----------
s.foreground(['lanterns', 'awnings', 'hooks'], ['baskets', 'corals'], { every: 520, seed: 6 });
for (const [name, tx, row] of [
  ['awnings', 16.4, 14],
  ['lanterns', 51, 14],
  ['awnings', 33, 6],
  ['kelps', 22, 30],
  ['corals', 37, 30],
  ['kelps', 51, 30],
])
  s.silhouettes.push([name, Math.round(tx * T), Math.max(0, row * T - 248)]);

export default s;
