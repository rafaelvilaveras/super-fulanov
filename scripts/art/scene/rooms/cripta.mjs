// Fase 1, Cripta dos Esquecidos: o cenário desenhado em cima da planta de scripts/maps/cripta.mjs (1 tile = 32 px; as
// medidas aqui são em px do mundo). Mudou a planta, confira aqui o que ficou no lugar errado e rode `pnpm gen:scenes`.
import { arch, column, cornice, crack, loculi, wall as stoneWall } from '../architecture.mjs';
import { moonlitNave, ruinedArcade } from '../distance.mjs';
import { wallVisible } from '../layers.mjs';
import { LIMESTONE } from '../looks.mjs';
import { hash } from '../noise.mjs';
import { arcade, banner, chain, doorway, niche, opening, root, skullFrieze, stainedGlass, web } from '../ornaments.mjs';
import { boneRose, boneWall } from '../ossuary.mjs';
import { masonry } from '../relief.mjs';

const look = LIMESTONE;
const wallStones = masonry(look.seed, look.wallStones);
const baseStones = masonry(look.seed + 18, look.baseStones);

/** Parede do fundo inteira, com a arquitetura de cada sala */
function wall(R, fields) {
  const where = wallVisible(fields);
  stoneWall(R, 0, 0, fields.w, fields.h, wallStones, { seed: look.seed, moss: look.moss * 0.8, relief: look.wallRelief, where });
  /** Barrado de pedras grandes com cornija, apoiado no chão em `floor` */
  const base = (x0, x1, floor, height = 46) => {
    stoneWall(R, x0, floor - height, x1, floor, baseStones, { seed: look.seed + 18, h0: 1.4, moss: look.moss, where });
    cornice(R, x0, x1, floor - height - 6, 8, { seed: x0, h0: 2.4 });
  };
  /** Colunas no mesmo piso, com arcos cegos entre elas quando há `rise` */
  const row = (xs, top, floor, r, { flutes = 0, rise = 0 } = {}) => {
    for (const x of xs) column(R, x, top, floor, r, { flutes });
    if (rise) for (let i = 1; i < xs.length; i++) arch(R, (xs[i - 1] + xs[i]) / 2, top, (xs[i] - xs[i - 1]) / 2 - 6, rise, top + 2, { seed: 61 + i, band: 8, h0: 0.4 });
  };

  // ---------- em cima ----------
  // Entrada desabada e passagem
  base(160, 576, 608, 40);
  row([176, 560], 402, 608, 13);
  opening(R, 492, 40, 500, 58, 608, { seed: 41 });
  loculi(R, 200, 470, 1, 2, { seed: 5 });
  for (let i = 0; i < 5; i++) crack(R, 300 + i * 26, 384 + i * 7, 60 + i * 9, 70 + i, 2.6, i % 2 ? 1 : -1);
  base(576, 704, 608, 40);
  row([592, 688], 450, 608, 11);

  // Nave dos túmulos: quatro tramos
  base(704, 1536, 608, 52);
  cornice(R, 704, 1536, 214, 11, { seed: 17 });
  arcade(R, 712, 1528, 225);
  loculi(R, 763, 366, 2, 5, { w: 60, h: 28, seed: 21 });
  opening(R, 1039, 72, 372, 104, 608, { seed: 43 });
  opening(R, 1245, 72, 372, 104, 608, { seed: 47 });
  niche(R, 1452, 46, 300, 62, 384, { seed: 51 });
  niche(R, 1452, 44, 510, 40, 556, { seed: 53, depth: 9 });
  row([730, 936, 1142, 1348, 1522], 246, 608, 15, { flutes: 6, rise: 78 });
  banner(R, 1348, 300, 34, 140, 12);

  // Capela
  base(1536, 1920, 544, 34);
  cornice(R, 1536, 1920, 366, 9, { seed: 71 });
  stainedGlass(R, 1744, 42, 446, 62, 506, { seed: 73 });
  for (const x of [1624, 1862]) {
    niche(R, x, 24, 456, 36, 510, { seed: x, band: 9 });
    cornice(R, x - 30, x + 31, 508, 8, { seed: x + 1, h0: 4 });
  }
  row([1556, 1682, 1806, 1906], 380, 544, 9);

  // Ponte partida: arcada gigante aberta para a paisagem
  base(1920, 2656, 544, 30);
  cornice(R, 1920, 2656, 168, 12, { seed: 81 });
  arcade(R, 1928, 2424, 180);
  opening(R, 2046, 92, 336, 130, 544, { seed: 83 });
  opening(R, 2290, 100, 330, 128, 640, { seed: 85 });
  opening(R, 2536, 92, 336, 110, 544, { seed: 87 });
  for (const x of [1938, 2168, 2414, 2642]) column(R, x, 206, x > 2100 && x < 2420 ? 640 : 544, 18, { flutes: 7 });

  // Átrio do portão
  base(2656, 3168, 608, 48);
  cornice(R, 2656, 3168, 270, 12, { seed: 91 });
  arcade(R, 2664, 3160, 282);
  for (const x of [2772, 3004]) niche(R, x, 56, 420, 84, 606, { seed: x, band: 13, depth: 9 });
  opening(R, 2888, 30, 408, 58, 556, { seed: 95 });
  row([2690, 2852, 2924, 3084, 3154], 300, 608, 13, { flutes: 5 });
  banner(R, 2852, 340, 30, 130, 7);

  // ---------- ossuário ----------
  // Buraco e a sala onde se cai
  cornice(R, 2432, 2528, 668, 8, { seed: 3 });
  loculi(R, 2452, 696, 1, 5, { w: 56, h: 26, gap: 10, seed: 91, sealed: 0.2 });
  base(2272, 2752, 1120, 44);
  cornice(R, 2272, 2432, 912, 9, { seed: 101 });
  cornice(R, 2528, 2752, 912, 9, { seed: 103 });
  loculi(R, 2325, 950, 1, 3, { seed: 33 });
  niche(R, 2641, 50, 1006, 58, 1118, { seed: 107, depth: 9 });
  row([2294, 2414], 940, 1120, 12, { rise: 24 });
  row([2546, 2736], 940, 1120, 12, { rise: 24 });

  // Capela dos ossos: rosácea de crânios atrás do altar
  base(1792, 1984, 1120, 40);
  base(1984, 2272, 1088, 34);
  cornice(R, 1792, 2272, 846, 10, { seed: 111 });
  skullFrieze(R, 1792, 2272, 866);
  loculi(R, 1830, 936, 2, 3, { seed: 37 });
  niche(R, 2128, 66, 976, 86, 1086, { seed: 113, band: 14, depth: 9 });
  boneRose(R, 2128, 962, 42);
  row([1812, 1968], 886, 1120, 13, { flutes: 5 });
  row([2036, 2220], 886, 1088, 13, { flutes: 5 });
  column(R, 2260, 886, 1088, 8);

  // Passagem baixa
  base(1600, 1792, 1120, 34);
  loculi(R, 1637, 992, 2, 2, { seed: 41 });
  row([1616, 1776], 976, 1120, 11);

  // Grande ossuário: tramos de ossos empilhados
  base(1056, 1600, 1120, 26);
  cornice(R, 1056, 1600, 880, 11, { seed: 121 });
  arcade(R, 1064, 1592, 891);
  boneWall(R, 1094, 1191, 958, 1088, 3);
  niche(R, 1278, 46, 1008, 54, 1118, { seed: 123, depth: 9 });
  boneWall(R, 1366, 1463, 958, 1088, 7);
  boneWall(R, 1502, 1566, 958, 1088, 11);
  row([1074, 1210, 1346, 1482, 1586], 912, 1120, 15, { flutes: 6, rise: 40 });

  // Passagem dos espinhos e galeria dos jazigos
  base(864, 1056, 1120, 26);
  row([884, 1040], 946, 1120, 11);
  for (let i = 0; i < 4; i++) crack(R, 920 + i * 30, 932 + i * 5, 60 + i * 12, 170 + i, 2.6, i % 2 ? 1 : -1);
  base(416, 864, 1120, 22);
  cornice(R, 416, 864, 912, 9, { seed: 131 });
  loculi(R, 468, 948, 2, 4, { w: 62, h: 27, seed: 43, sealed: 0.24 });
  loculi(R, 677, 948, 2, 4, { w: 62, h: 27, seed: 47, sealed: 0.24 });
  row([434, 640, 846], 922, 1120, 13, { flutes: 5, rise: 30 });

  // Câmara da chave: o guardião no nicho grande
  base(128, 416, 1120, 34);
  cornice(R, 128, 416, 880, 10, { seed: 141 });
  skullFrieze(R, 128, 416, 900);
  niche(R, 272, 62, 1000, 74, 1118, { seed: 143, band: 14, depth: 10 });
  boneWall(R, 164, 194, 960, 1080, 13);
  boneWall(R, 352, 384, 960, 1080, 17);
  row([146, 400], 922, 1120, 12, { flutes: 5 });

  // Poço de atalho
  for (const y of [500, 700]) cornice(R, 32, 128, y, 8, { seed: y });
  loculi(R, 52, 536, 1, 1, { seed: 51 });
  loculi(R, 52, 752, 1, 2, { seed: 53 });

  // ---------- depois do portão ----------
  // Patamar, com o último vitral
  base(3200, 3712, 608, 46);
  cornice(R, 3200, 4416, 334, 11, { seed: 151 });
  arcade(R, 3208, 4408, 345);
  stainedGlass(R, 3312, 42, 470, 62, 530, { seed: 153 });
  opening(R, 3484, 50, 464, 66, 608, { seed: 155 });
  opening(R, 3632, 46, 464, 62, 608, { seed: 157 });
  row([3222, 3404, 3562, 3700], 378, 608, 14, { flutes: 5 });

  // Salão da saída: arcada alta
  base(3712, 4416, 800, 52);
  opening(R, 3946, 66, 540, 112, 800, { seed: 161 });
  opening(R, 4132, 66, 540, 112, 800, { seed: 163 });
  opening(R, 4312, 58, 540, 104, 800, { seed: 165 });
  column(R, 3746, 378, 672, 12, { flutes: 5 });
  row([3856, 4038, 4226, 4396], 378, 800, 18, { flutes: 7 });
  banner(R, 4038, 440, 38, 150, 21);
  banner(R, 4226, 440, 38, 150, 23);

  // Vestíbulo e a porta para as Masmorras
  base(4416, 4576, 800, 46);
  base(4576, 4736, 768, 40);
  cornice(R, 4416, 4736, 462, 11, { seed: 171 });
  arcade(R, 4424, 4728, 473);
  niche(R, 4500, 44, 640, 62, 798, { seed: 173, band: 13, depth: 9 });
  row([4436, 4564], 506, 800, 13, { flutes: 5 });
  doorway(R, 4686, 34, 712, 44, 768, { seed: 175 });
  banner(R, 4612, 540, 34, 120, 25);

  // ---------- câmaras secretas ----------
  loculi(R, 852, 1166, 5, 1, { w: 54, h: 27, seed: 57, sealed: 0.1 });
  boneWall(R, 3830, 4010, 236, 286, 19);

  for (let i = 0; i < 26; i++) crack(R, 200 + hash(i, 1, 7) * 2900, 200 + hash(i, 2, 7) * 300, 30 + hash(i, 3, 7) * 70, 200 + i, 2, hash(i, 4, 7) < 0.5 ? 1 : -1);
  for (let i = 0; i < 18; i++) crack(R, 60 + hash(i, 1, 8) * 2600, 880 + hash(i, 2, 8) * 160, 24 + hash(i, 3, 8) * 50, 240 + i, 2, hash(i, 4, 8) < 0.5 ? 1 : -1);
  for (let i = 0; i < 14; i++) crack(R, 3240 + hash(i, 1, 9) * 1440, 340 + hash(i, 2, 9) * 340, 30 + hash(i, 3, 9) * 70, 270 + i, 2, hash(i, 4, 9) < 0.5 ? 1 : -1);
}

/** Pendurados: correntes, raízes que furam o teto e teias nos cantos */
function hung(R, whole) {
  for (const [x, y0, y1] of [[2450, 200, 420], [2512, 200, 330]]) chain(R, x, y0, y1);
  if (whole) for (const { draw } of cords.values()) draw(R);
  // [x, y, comprimento, grossura, variação]
  const roots = [
    [296, 384, 90, 4, 3], [318, 384, 60, 3, 5], [440, 384, 110, 4, 7], [424, 384, 50, 2.4, 9], [470, 384, 40, 2, 10], [240, 384, 44, 2.4, 12],
    [980, 160, 120, 4, 11], [1010, 160, 70, 3, 13], [1330, 160, 90, 3.4, 14], [1400, 160, 60, 2.6, 15],
    [1590, 352, 40, 2.4, 29], [1800, 352, 30, 2, 31],
    [2000, 128, 100, 4, 17], [2070, 128, 60, 3, 18], [2380, 128, 130, 4.4, 19], [2560, 192, 80, 3, 21],
    [2740, 224, 90, 3.4, 23], [2960, 224, 60, 2.6, 25], [3100, 224, 100, 3.6, 27],
    [2310, 896, 60, 3, 33], [2590, 896, 80, 3.4, 35], [2700, 896, 44, 2.4, 37], [1660, 960, 40, 2.4, 39], [1540, 864, 60, 3, 41], [1120, 864, 50, 2.6, 43],
    [900, 928, 54, 2.8, 45], [580, 896, 70, 3, 47], [770, 896, 50, 2.6, 49], [330, 864, 50, 2.6, 51], [44, 320, 150, 3.4, 53], [104, 320, 90, 3, 55],
    [3270, 320, 80, 3.4, 57], [3540, 320, 110, 4, 59], [3580, 320, 60, 2.6, 61], [3900, 320, 90, 3.4, 63], [4270, 320, 130, 4, 65], [4300, 320, 70, 3, 67], [4470, 448, 60, 3, 69],
  ];
  for (const [x, y, length, r, seed] of roots) root(R, x, y, length, r, seed);
  // [x, y, tamanho, para onde abre]
  const webs = [
    [161, 385, 40, 1, 1], [577, 449, 28, 1, 1], [705, 161, 54, 1, 1], [1535, 161, 50, -1, 1], [1537, 353, 34, 1, 1], [2655, 193, 44, -1, 1], [3167, 225, 48, -1, 1],
    [2273, 897, 40, 1, 1], [2751, 897, 46, -1, 1], [1793, 833, 40, 1, 1], [1601, 961, 34, 1, 1], [1599, 865, 40, -1, 1], [417, 897, 40, 1, 1], [415, 865, 36, -1, 1], [127, 321, 40, -1, 1],
    [3201, 321, 44, 1, 1], [4415, 321, 50, -1, 1], [4735, 449, 48, -1, 1], [833, 1153, 26, 1, 1], [4063, 225, 28, -1, 1],
  ];
  for (const [x, y, r, sx, sy] of webs) web(R, x, y, r, sx, sy, x);
}

/** Tochas: [x, y do fogo] */
const torches = [
  [262, 520], [640, 524], [936, 470], [1348, 476], [1938, 420], [2642, 420], [2852, 486], [3066, 486],
  [2414, 1012], [2546, 1012], [1968, 996], [1616, 1034], [1482, 1000], [1210, 1000], [1040, 1010], [846, 1004], [640, 1004], [434, 1004], [146, 1004],
  [80, 440], [80, 668],
  [3404, 482], [3700, 482], [3856, 626], [4226, 640], [4564, 634],
];
/** Pontos de salvar: o altar fica atrás do jogador que volta ali */
const altars = [[1744, 544], [2128, 1088], [3312, 608]];
/** Velas soltas: [x, y do chão ou da prateleira, quantas, variação] */
const candleSpots = [
  [905, 608, 4, 3], [1180, 608, 4, 4], [3130, 608, 4, 6], [772, 608, 4, 8],
  [2700, 1120, 5, 10], [2580, 1120, 4, 11], [2350, 1120, 4, 12], [2006, 1088, 5, 13], [2246, 1088, 4, 14], [1840, 1120, 4, 15],
  [1310, 1120, 4, 17], [1246, 1120, 5, 18], [560, 1120, 4, 19], [744, 1120, 4, 20], [214, 1120, 5, 21], [330, 1120, 5, 22],
  [3230, 608, 4, 23], [3576, 608, 4, 24], [4470, 800, 5, 25], [4530, 800, 4, 26], [4610, 768, 4, 27],
  [1150, 1216, 4, 28], [4044, 288, 4, 29],
];
/** Velas nos nichos da capela */
const nicheCandles = [[1624, 509, 5, 1624], [1862, 509, 5, 1862]];
/** Lustres e gaiolas: [x, y de onde pendem, linha do teto, espelhado] */
const chandeliers = [[1245, 246, 160], [1890, 872, 832], [1414, 894, 864], [4132, 370, 320]].map(([x, y, top]) => [['chandelier', [], x, y], top]);
const cages = [[2470, 262, 192], [962, 940, 928, true]].map(([x, y, top, flip]) => [['cage', [], x, y, flip], top]);
/** A corrente de cada um (Stage.cords) */
const cords = new Map([...chandeliers, ...cages].map(([item, top]) => {
  const [, , x, y] = item;
  return [item, { x, top, foot: y + 2, draw: (R) => chain(R, x, top, y + 2) }];
}));

// [nome, argumentos, x, y do apoio, espelhado]
const back = [
  ...torches.map(([x, y]) => ['torch', [], x, y + 18]),
  ...altars.map(([x, y]) => ['altar', [], x, y]),
  ...nicheCandles.map(([x, y, n, seed]) => ['candles', [n, seed], x, y]),
  ...chandeliers.map(([item]) => item),
  ['statue', [1], 1452, 384], ['statue', [2], 2772, 608], ['statue', [3], 3004, 608, true],
  ['statue', [4], 2641, 1120, true], ['statue', [5], 1278, 1120], ['statue', [6], 272, 1120], ['statue', [7], 4500, 800],
  ...cages.map(([item]) => item),
  ['pew', [1], 1856, 1120], ['pew', [2], 1922, 1120],
  ['bones', [7, 21], 944, 1120], ['bones', [6, 22], 3440, 608],
];
const front = [
  ['tomb', ['plain', 1], 496, 576], ['tomb', ['knight', 2], 880, 576], ['tomb', ['broken', 3], 1360, 576],
  ...candleSpots.map(([x, y, n, seed]) => ['candles', [n, seed], x, y]),
  ['rubble', [9, 58, 3], 330, 608], ['rubble', [6, 34, 7], 410, 608], ['drum', [2], 214, 608],
  ['bones', [5, 2], 1560, 544], ['bones', [7, 5], 2064, 640], ['bones', [7, 8], 2222, 640], ['bones', [5, 9], 1104, 640], ['bones', [7, 12], 3040, 608],
  ['urn', [1], 796, 288], ['urn', [2, true], 1512, 384], ['urn', [3], 1816, 544], ['urn', [4], 1838, 544], ['urn', [5, true], 1672, 544],
  ['rubble', [8, 40, 11], 2384, 544], ['rubble', [7, 36, 13], 1986, 544], ['rubble', [6, 30, 17], 2584, 544], ['rubble', [6, 40, 19], 1185, 640],
  // Ossuário
  ['bones', [17, 31, 118, 2.4], 2480, 1120], ['rubble', [7, 40, 23], 2320, 1120], ['urn', [6], 2716, 1120], ['urn', [7, true], 2738, 1120],
  ['urn', [8], 2190, 1088], ['urn', [9], 2064, 1088], ['bones', [5, 33], 1700, 1120], ['bones', [9, 35, 70, 1.6], 1530, 1120], ['bones', [6, 37], 1140, 1120],
  ['rubble', [6, 34, 29], 1020, 1120], ['urn', [10], 480, 1120], ['urn', [11, true], 502, 1120], ['bones', [6, 39], 690, 1120], ['drum', [5], 810, 1120],
  ['plinth', [], 272, 1120], ['bones', [5, 41], 384, 1120],
  // Depois do portão
  ['rubble', [7, 40, 31], 3530, 608], ['urn', [12], 3660, 608], ['drum', [7], 3900, 800], ['rubble', [8, 50, 37], 3990, 800], ['bones', [7, 43], 4160, 800], ['rubble', [6, 34, 41], 4330, 800],
  // Segredos
  ['urn', [13], 860, 1216], ['urn', [14], 884, 1216], ['bones', [5, 45], 1010, 1216], ['rubble', [5, 30, 43], 3850, 288],
];

/** Luz de cada coisa acesa: [x, y, raio, tipo, força] */
const lights = [
  ...torches.map(([x, y]) => [x, y - 10, 215, 'torch', 1]),
  ...altars.map(([x, y]) => [x, y - 52, 175, 'candle', 1.1]),
  ...nicheCandles.map(([x, y]) => [x, y - 19, 90, 'candle', 0.7]),
  ...chandeliers.map(([[, , x, y]]) => [x, y + 46, 210, 'candle', 1]),
  ...candleSpots.map(([x, y]) => [x, y - 16, 80, 'candle', 0.7]),
  [1744, 446, 109, 'glass', 0.6],
  [3312, 470, 109, 'glass', 0.6],
  [4696, 736, 130, 'ember', 0.9], // o fogo das Masmorras, lá embaixo
];

/** Velas que se quebram levam a luz delas, e lustre que balança anda com a dele: objeto → posições em `lights` */
const lit = torches.length + altars.length;
const lamps = new Map([
  ...nicheCandles.map((_, i) => [back[lit + i], [lit + i]]),
  ...chandeliers.map(([item], i) => [item, [lit + nicheCandles.length + i]]),
  ...candleSpots.map(([x, y], i) => [front.find(([name, , fx, fy]) => name === 'candles' && fx === x && fy === y), [lit + nicheCandles.length + chandeliers.length + i]]),
]);

/** Fachos de luar: [x, y, largura, altura, inclinação, força] */
const shafts = [
  [300, 20, 128, 588, 40, 0.34], [1000, 300, 90, 308, 120, 0.3], [1206, 300, 90, 308, 120, 0.3], [1716, 420, 60, 124, 46, 0.3],
  [1986, 230, 120, 314, 130, 0.28], [2220, 230, 130, 410, 150, 0.3], [2470, 250, 120, 294, 120, 0.26], [2872, 370, 36, 238, 60, 0.24],
  [2436, 520, 84, 600, 6, 0.34], // o que cai pelo buraco até o ossuário
  [3284, 440, 60, 168, 46, 0.3], [3454, 420, 70, 188, 80, 0.28], [3604, 420, 64, 188, 80, 0.26], [3910, 460, 90, 340, 140, 0.3], [4096, 460, 90, 340, 140, 0.3], [4280, 460, 80, 340, 130, 0.28],
];

/** Silhuetas na frente de tudo: [quadro, x, y da vista em que encosta na borda da tela] */
const UPPER = 358;
const LOWER = 874;
const HALL = 552;
const silhouettes = [
  ['rubble', 420, UPPER], ['roots', 905, UPPER], ['rubble', 1010, UPPER], ['roots', 1560, UPPER], ['rubble', 1890, UPPER], ['roots', 2300, UPPER],
  ['rubble', 2560, UPPER], ['roots', 2950, UPPER], ['rubble', 3070, UPPER], ['roots', 3640, UPPER],
  ['skulls', 2620, LOWER], ['chains', 2360, LOWER], ['skulls', 1700, LOWER], ['chains', 1560, LOWER], ['skulls', 1290, LOWER], 
  ['chains', 740, LOWER], ['skulls', 600, LOWER], ['skulls', 330, LOWER],
  ['roots', 3960, HALL], ['rubble', 4100, HALL], ['rubble', 4560, HALL],
];

export default {
  room: 'cripta',
  look,
  /** Em quantas colunas e linhas de pedaços a fase é dividida */
  chunks: [6, 2],
  /** Túmulos: blocos sólidos do jogo desenhados como objeto [x, y, largura] (tiles) */
  tombs: [[14, 18, 3], [26, 18, 3], [41, 18, 3]],
  far: () => moonlitNave(1680, 496, look.far),
  mid: () => ruinedArcade(2720, 640, look.mid),
  /** Os objetos frágeis quebram no jogo (loose.mjs) */
  loose: true,
  lamps,
  cords,
  wall, hung, back, front, torches, lights, shafts, silhouettes,
};
