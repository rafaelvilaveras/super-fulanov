// Fase 14, Fenda Abissal: o cenário em cima da planta de scripts/maps/fenda.mjs (medidas em tiles). O terraço do palácio
// acaba no abismo que engole o mar; embaixo, as chaminés do fundo, a baleia que virou jardim, a bolsa de ar com o sino de
// mergulho e a gruta de colunas da Mãe das Marés. Depois dela, a corrente leva para a praia, com o dia nascendo.
import { shipChain } from '../abyssal.mjs';
import { arch, wall as stoneWall } from '../architecture.mjs';
import { basaltWall, bundle, mouth, stumps } from '../basalt.mjs';
import { ABYSS_KIT } from '../kits/abyss.mjs';
import { ABYSS } from '../looks-sea.mjs';
import { balusters, portal } from '../manueline.mjs';
import { anemone, antler, brainCoral, kelp, reef, ribbons, seaFan, shelfCoral, tubeCoral } from '../marine.mjs';
import { fbm, hash } from '../noise.mjs';
import { giantRibs } from '../organic.mjs';
import { TILE as T } from '../plan.mjs';
import { masonry } from '../relief.mjs';
import { Stage } from '../stage.mjs';
import { brink, skies, trench } from '../vistas/abyss.mjs';

const look = {
  ...ABYSS,
  // Onde o magma ainda corre debaixo do fundo (junto às chaminés): [x, y, raio] em px
  embers: [
    [19.9, 46.6, 210],
    [24.8, 46.8, 150],
    [36, 46.6, 230],
    [44.6, 47, 120],
  ].map(([x, y, r]) => [x * T, y * T, r]),
  regions: [
    { skin: 'basalt', x0: 0, y0: 0, x1: 128, y1: 48 },
    { skin: 'brokenEnd', x0: 0, y0: 0, x1: 18, y1: 22 },
    // Debaixo das chaminés e do jardim a pedra ainda está quente
    { skin: 'ember', x0: 14, y0: 40, x1: 62, y1: 48 },
    { skin: 'cave', x0: 114, y0: 14, x1: 128, y1: 48 },
  ],
  deck: (_, ty) => (ty === 28 ? 'shelf' : 'coral'),
};
const { seed } = look;
const s = new Stage('fenda', look, ABYSS_KIT, {
  chunks: [4, 2],
  // Céu: a linha de cima toda, e a coluna do fim da praia
  tombs: [[1, 0, 35], [109, 0, 19], ...Array.from({ length: 13 }, (_, i) => [127, i + 1, 1])],
  far: (w, h) => skies(w, h, look.far, { at: 834, moon: [452, 100, 23], sun: [1226, 44, 26], beacon: [1046, 60] }),
  mid: (w, h) =>
    brink(w, h, look.mid, {
      rim: 340,
      x1: 1010,
      cave: { box: [1010, 430, 1700, h], vx: 1448, vy: 704, half: 210, roof: 230, floor: 92 },
      isles: [
        [1812, 60, 58, 344],
        [1962, 34, 32, 336],
        [2122, 84, 78, 356],
        [2292, 44, 46, 340],
      ],
    }),
  deep: (w, h) =>
    trench(w, h, look.deep, {
      seed: 4,
      floor: (x) => (x < 900 ? 770 : x < 1100 ? 770 + (x - 900) : 990),
      vents: [
        [0.16, 120, 1],
        [0.33, 90, 2],
        [0.44, 150, 1],
        [0.62, 110, 1],
        [0.8, 130, 2],
        [0.92, 100, 1],
      ],
      serpents: [[0.13, 0.32, 360, 1]],
      whales: [[0.72, 0.3, 190, -1]],
    }),
});
// Por onde o mar despenca, na paisagem do meio: o jogo faz a água descer
s.flow = [0, 280, 1010, 948];
const px = (tiles) => Math.round(tiles * T);
/** Caixa em tiles => em px */
const box = (x0, y0, x1, y1) => [px(x0), px(y0), px(x1), px(y1)];
/** Paredão de basalto, um pouco para dentro da rocha dos lados; `tier` = linha em que as colunas finas de cima começam (tiles) */
const cliff = (x0, y0, x1, y1, { tier = null, ...opts } = {}) => {
  const area = box(x0 - 0.4, y0, x1 + 0.4, y1);
  return s.paint(area, (R, where) => basaltWall(R, ...area, { seed, moss: 0.12, tier: tier === null ? null : px(tier), where, ...opts }));
};
/** Fresta entre as colunas, de onde a água jorra: `row` = a beirada de baixo */
const spout = (x, row, id, w = 23) => {
  const [cx, y] = [px(x), px(row)];
  const roof = (a) => {
    const k = Math.floor((a - cx + 200) / 9);
    return y - 34 * Math.sqrt(Math.max(0, 1 - (((k + 0.5) * 9 - 200) / (w + 3)) ** 2)) * (0.62 + 0.5 * hash(k, id, 5));
  };
  s.paint([cx - w - 8, y - 44, cx + w + 8, y + 8], (R) =>
    R.area(cx - w - 6, y - 42, cx + w + 6, y + 6, (a, b) => {
      if (Math.abs(a + 0.5 - cx) > w || b < roof(a)) return;
      if (b < y) return R.set(a, b, -9, 'junta', -0.2);
      R.set(a, b, 4 - (b - y) * 0.8, 'pedraUmida', 0.3 - (b - y) * 0.05); // a beirada, gasta e molhada
    }),
  );
  return s.pour(cx, y - 2, 'water', { front: true, land: true });
};
/** Boca de gruta: centro, meia largura, linha em que o arco nasce e piso */
const cavity = (cx, half, top, floor, { light = 0.6, ...opts } = {}) => {
  s.paint(box(cx - half - 1.4, top - half - 1.4, cx + half + 1.4, floor), (R) => mouth(R, px(cx), px(half), px(top), px(floor), { seed, ...opts }));
  if (light) s.light(px(cx), px((top + floor) / 2), px(half) * 2.2, 'glass', light);
};
const rubbleSteps = (x0, x1, row, id, opts) =>
  s.paint(box(x0, row - 5, x1, row + 0.2), (R) => stumps(R, px(x0), px(x1), (x) => s.ground(x / T, row - 0.5), id, opts));
/** Canteiro de algas e corais no fundo, da coluna a até b, no piso `row` */
const garden = (a, b, row, id, { size = 20, every = 62, weeds = 90, tall = 100, kinds } = {}) => {
  const bed = (x) => s.ground(x / T, row - 0.5);
  s.hang(box(a, row - 7, b, row + 0.3), (R) => {
    ribbons(R, px(a), px(b), px(row), 16, id, { every: 8 });
    reef(R, px(a) + 10, px(b) - 10, (x) => bed(x) + 4, id, { every, size, ...(kinds ? { kinds } : {}) });
    if (weeds)
      for (let x = px(a) + 26, i = 0; x < px(b) - 18; x += weeds * (0.6 + hash(i, 3, id)), i++)
        kelp(R, Math.round(x), bed(x) + 6, tall * (0.6 + hash(i, 4, id) * 0.8), id * 7 + i);
  });
};
/** Luzes frias perdidas na água: [x, y, raio] */
const spores = (...list) => {
  for (const [x, y, r = 130] of list) s.light(px(x), px(y), r * 1.3, 'spore', 0.28);
};
/** Anêmonas acesas: [x, y, raio, rosa?] */
const anemones = (...list) => {
  for (const [x, y, r = 8, pink] of list) {
    s.hang(box(x - 1, y - 1.1, x + 1, y + 0.3), (R) =>
      anemone(R, px(x), px(y), r, Math.round(x * 3), { h0: 6, lit: pink ? 'polipoRosa' : 'polipo', mat: pink ? 'coralRoxo' : 'coralRosa' }),
    );
    s.light(px(x), px(y) - 10, 112, pink ? 'polyp' : 'spore', 0.8);
  }
};
const smoker = (x, row, id, tall, force = 1) =>
  s.put('smoker', [id, tall], x, row, { front: false }).light(px(x), s.ground(x, row) - tall - 6, 150 + tall * 0.6, 'magma', force);
const worms = (x, row, n, id, opts) => s.put('tubeworms', [n, id], x, row, opts);
/** Ovas da Mãe: no chão (linha `row` do piso) ou penduradas do teto */
const brood = (x, row, n, id, { hang = false, pink = false, front = false } = {}) => {
  if (hang) s.back.push(['roe', [n, id, true], px(x), s.plan.ceilingAbove(px(x), px(row)) - 6, id % 2 === 1]);
  else s.put('roe', [n, id], x, row, { front });
  const y = hang ? s.plan.ceilingAbove(px(x), px(row)) + 44 : s.ground(x, row) - 18;
  return s.light(px(x), y, 128, pink ? 'polyp' : 'spore', 0.5);
};
/** Trecho sem salão de colunas, só para as silhuetas da frente acharem lugar */
const stretch = (x0, x1, top, floor) => s.hall(x0, x1, top, floor, { piers: [], base: 0, crown: false, torches: false });

// ---------- o terraço: a última parede do palácio e a balaustrada que o abismo levou ----------
stretch(1, 18, 1, 14);
/** Pedra do palácio, em vez da do lugar */
const recast = { pedra: 'marmore', pedraClara: 'marfim', pedraUmida: 'veio', musgo: 'limo' };
s.paint(box(0.6, 0, 9.4, 14), (R, where) => {
  const blocks = masonry(77, { hMin: 24, hMax: 27, wMin: 44, wMax: 66, split: 0.02, wobble: 0.6 });
  const whole = (x, y) => {
    const row = Math.floor(y / 26);
    return x < px(7.4) + (hash(row, 3, 5) - 0.5) * 54 - (y < px(6) ? (px(6) - y) * 0.42 : 0) + (fbm(x, y, 16, 5) - 0.5) * 16;
  };
  R.within(box(0.6, 0, 9.4, 14), () => {
    stoneWall(R, px(0.6), 0, px(9.4), px(14), blocks, { seed: 9, relief: 0.6, moss: 0.06, where: (x, y) => whole(x, y) && where(x, y) });
    // A porta por onde se sai do palácio e as janelas do andar de cima
    portal(R, px(2.9), 40, px(11.4), px(14), { sill: 0, seed: 3 });
    arch(R, px(5.8), px(6.4), 17, 22, px(8.3), { seed: 4, h0: 3 });
    R.area(px(5.8) - 17, px(6.4) - 24, px(5.8) + 17, px(8.3), (x, y) => {
      const v = (px(6.4) - y) / 22;
      if (v < 1 && Math.abs(x + 0.5 - px(5.8)) < 17 * Math.sqrt(1 - Math.max(0, v) ** 1.7)) R.clear(x, y);
    });
    R.area(...box(0.6, 0, 9.4, 14), (x, y) => {
      const i = R.at(x, y);
      const mat = i >= 0 && recast[R.names[R.mat[i]]];
      if (mat) R.touch(x, y, { mat });
    });
  });
});
s.light(px(2.9), px(12), 190, 'candle', 0.9).light(px(2.9), px(8), 420, 'moon', 0.7);
s.hang(box(6.8, 12.6, 13.4, 14), (R) => {
  balusters(R, px(7), px(10.6), px(14), { seed: 3, every: 60, gone: 0.1 });
  balusters(R, px(11.5), px(12.9), px(14), { seed: 8, every: 46, gone: 0.4 });
});
s.put('vase', [0, 3], 5.4, 13, { front: false })
  .put('drums', [2, 4, false], 9.2, 13, { front: false })
  .put('rubble', [6, 40, 3, 16], 13.2, 13, { front: false })
  .put('rubble', [4, 24, 7, 9], 11.4, 13)
  .put('drums', [1, 7, false], 15.2, 13, { front: false });
s.put('candles', [4, 3], 1.7, 13);
s.light(px(10), px(6), 620, 'moon', 0.9).light(px(26), px(9), 620, 'moon', 0.9);

// ---------- a fenda: paredões de colunas dos dois lados, o mar despencando no meio ----------
stretch(18, 36, 14, 45);
/** Quanto cada paredão entra (tiles), da borda para o meio, conforme a linha */
const reach = (y) => 2.6 + 1.5 * Math.sin(y * 0.19 + 1) + (y > 38 ? (y - 38) * 0.34 : 0);
cliff(18, 1, 36, 45, {
  keep: (p, y) => {
    const row = y / T;
    const jut = (hash(p.id, 21, seed) - 0.5) * 2.2;
    const left = p.x / T - 18;
    const right = 36 - p.x / T;
    if (left < right) return left < reach(row) + jut && y > px(13.6) + hash(p.id, 22, seed) * 74 + left * 9;
    return right < (row < 13 ? 2.5 + Math.sin(row * 0.6) * 0.5 : reach(row + 7)) + jut && y > px(1.4) + hash(p.id, 23, seed) * 60 + right * 22;
  },
});
rubbleSteps(18, 24.6, 45, 3, { tall: 90, rows: 3 });
rubbleSteps(26.4, 36, 45, 8, { tall: 64, rows: 3 });
spout(34.9, 8.4, 3);
spout(33.7, 11.2, 8, 20);
s.beam(px(27), 150, px(14), px(31), 0.34).beam(px(23), 70, px(15), px(36), 0.3);
// A âncora que não achou fundo e a corrente dela
s.hang(box(30.6, 20.8, 35, 41), (R) => shipChain(R, px(32.9), px(20.8), px(40.6), { seed: 5, sway: 7 }));
s.put('titanAnchor', [1], 31.8, 44, { front: false });
smoker(19.9, 44, 1, 92, 1.1);
smoker(24.6, 44, 5, 58, 0.9);
smoker(35.2, 44, 9, 46, 0.7);
worms(22.4, 44, 14, 1, { front: false });
worms(27.9, 44, 10, 4, { front: false });
worms(34.4, 44, 8, 7);
garden(18, 23, 36, 21, { every: 46, weeds: 0, size: 18 });
garden(25, 32, 45, 23, { every: 80, weeds: 120, tall: 120 });
for (const [x, y, side, id] of [
  [18.1, 25.6, 1, 4],
  [35.9, 26.6, -1, 8],
  [18.1, 40, 1, 12],
  [35.9, 35.6, -1, 15],
])
  s.hang(box(x - 3, y - 3, x + 3, y + 3), (R) => {
    shelfCoral(R, px(x) + side * 12, px(y), 4, id, { mat: id % 2 ? 'coralAmarelo' : 'coralRoxo', wide: 30 });
    seaFan(R, px(x) + side * 4, px(y) + 44, 34, id + 1, { mat: 'coralRosa', angle: side * 1.1 });
  });
anemones([19, 27, 8], [32.4, 31, 9, true], [21.6, 36, 8], [28.6, 40, 8], [34.6, 31, 7]);
spores([22, 25, 160], [31, 27, 160], [25, 33, 170], [33, 37, 150], [28, 42, 160]);

// ---------- atrás da parede falsa: o que o palácio perdeu ----------
const LOST = '288,1024';
cliff(9, 32, 17, 36, { tier: 32.8 });
rubbleSteps(9, 12, 36, 14, { tall: 34, rows: 2 });
s.put('monarch', [1, 4], 15.4, 35, { front: false })
  .put('chest', [true, 5, true], 12.6, 35)
  .put('vase', [2, 6], 13.9, 35, { front: false })
  .put('clam', [3, true, 0.8], 10.4, 35, { front: false });
s.light(px(10.4), px(34.6), 150, 'spore', 1, LOST).light(px(14.4), px(34), 170, 'polyp', 0.6, LOST);
garden(12, 17, 36, 31, { every: 50, weeds: 0, size: 14 });

// ---------- jardim abissal: a baleia que caiu até aqui ----------
stretch(36, 53, 38, 45);
cliff(36, 36, 53, 45, { tier: 40 });
cavity(41.4, 2.7, 41.6, 45, { sill: 26, rise: 74, light: 0.7 });
cavity(50.2, 1.6, 42.6, 45, { sill: 20, rise: 36, light: 0.5 });
s.hang(box(35, 37, 53, 45), (R) => {
  giantRibs(R, { x0: px(37.6), y0: px(41), x1: px(47.6), y1: px(41.9), floor: px(45) + 4, n: 9, r: 5.4, seed: 7, broken: 0.3 });
  for (const [x, row, size, id, mat] of [
    [39.4, 41.1, 20, 3, 'coralRosa'],
    [42.6, 40.6, 26, 5, 'coral'],
    [45.4, 41, 18, 9, 'coralRoxo'],
  ])
    antler(R, px(x), px(row), size, id, { mat, h0: 12 });
});
s.put('titanSkull', [3, 0.62], 48.4, 44, { front: false, flip: true });
garden(36, 41, 45, 37, { every: 44, tall: 90, size: 22 });
garden(41, 53, 45, 41, { every: 54, weeds: 130, tall: 80, size: 20 });
worms(44.4, 44, 9, 11, { front: false });
worms(52, 44, 12, 13, { front: false });
smoker(37, 44, 3, 40, 0.7);
brood(41.6, 38.5, 8, 2, { hang: true });
brood(46.2, 40.5, 7, 5, { hang: true, pink: true });
brood(51.4, 40.5, 8, 8, { hang: true });
anemones([39.6, 44, 9, true], [43.2, 45, 8], [47.2, 45, 9], [50.9, 45, 8, true]);
spores([38, 40, 150], [44, 42, 160], [50, 42, 150]);

// ---------- bolsa de ar: o poço, o sino pendurado sobre ele e o altar ----------
stretch(46, 61, 28, 37);
cliff(46, 28, 61, 37, { tier: 31.4 });
cliff(48, 37, 52, 40);
rubbleSteps(52, 61, 37, 17, { tall: 40, rows: 3 });
rubbleSteps(46, 48, 37, 19, { tall: 52, rows: 3 });
s.hang(box(49.4, 27.6, 50.8, 30.4), (R) => shipChain(R, px(50.05), px(27.6), px(29.7), { link: 26, r: 3.6, seed: 3 }));
s.back.push(['divingBell', [1], px(50.1), px(32.4), false]);
s.light(px(50.1), px(31.1), 230, 'candle', 1.1);
s.put('oldDiver', [6], 60.2, 36, { front: false, flip: true })
  .put('crate', [12, 4], 53.2, 36, { front: false })
  .put('candles', [5, 3], 54.9, 36, { front: false })
  .put('coil', [3], 52.6, 36);
s.dangle('lantern', [], 53.9, 32.4);
s.dangle('lantern', [], 59.6, 32.8);
s.hang(box(45.6, 33, 49, 37.3), (R) => {
  tubeCoral(R, px(46.6), px(37), 30, 5, 6, { mat: 'coralRosa' });
  brainCoral(R, px(47.5), px(37), 14, 4, {});
});
anemones([47.2, 37, 8], [52.2, 37, 7, true]);
spores([50, 38, 130]);

// ---------- a gruta da Mãe ----------
const [AX0, AX1, FLOOR] = [62, 99, 39];
cliff(61, 16, 100, FLOOR, { tier: 26 });
const HEART = 80.5;
cavity(HEART, 6.7, 32.5, FLOOR, { rise: 102, sill: 14, depth: 16, rough: 34, light: 0 });
s.hall(AX0, AX1, 20, FLOOR, { piers: [65.7, 71.7, 89.3, 95.3], r: 30, base: 0, crown: false, torches: false, bays: [null] });
s.halls.pop(); // na luta, nenhuma silhueta na frente
rubbleSteps(62, 73.4, FLOOR, 23, { tall: 62, rows: 3 });
rubbleSteps(87.6, 99, FLOOR, 27, { tall: 62, rows: 3 });
for (const [x, y] of [
  [69, 34],
  [92, 34],
  [75, 31],
  [86, 31],
  [80.5, 28],
])
  s.light(px(x), px(y) + 20, 96, 'spore', 0.42);
s.light(px(HEART), px(33.4), 480, 'glass', 1.15).light(px(HEART), px(23), 380, 'glass', 0.7);
s.beam(px(HEART - 1), 130, px(17), px(38.6), 0.34)
  .beam(px(HEART + 5), 60, px(18), px(38.6), 0.22)
  .beam(px(HEART - 9), 50, px(20), px(38.6), 0.2);
for (const [x, n, id, pink] of [
  [70.4, 10, 1],
  [74.6, 8, 4, true],
  [87, 9, 7],
  [91.4, 10, 2, true],
])
  brood(x, 21, n, id, { hang: true, pink });
brood(64, FLOOR - 0.5, 10, 11, { pink: true });
brood(68.4, FLOOR - 0.5, 12, 14);
brood(92.6, FLOOR - 0.5, 12, 17);
brood(97.4, FLOOR - 2.5, 9, 20, { pink: true });
s.hang(box(61, 20, 100, FLOOR + 0.3), (R) => {
  for (const [x, y, side, id] of [
    [62.1, 30.4, 1, 4],
    [98.9, 29.6, -1, 9],
    [62.1, 25, 1, 13],
    [98.9, 24.6, -1, 16],
  ]) {
    shelfCoral(R, px(x) + side * 14, px(y), 5, id, { mat: id % 2 ? 'coralAmarelo' : 'coralRoxo', wide: 34 });
    seaFan(R, px(x) + side * 2, px(y) + 50, 40, id + 2, { mat: 'coralRosa', angle: side * 1.05 });
  }
  reef(R, px(65.4), px(75), () => px(FLOOR) + 3, 51, { every: 90, size: 20, kinds: [0, 1, 2, 3] });
  reef(R, px(86), px(95.6), () => px(FLOOR) + 3, 57, { every: 90, size: 20, kinds: [0, 1, 2, 3] });
});
s.light(px(62.8), px(29.6), 210, 'polyp', 0.8).light(px(98.2), px(29), 210, 'polyp', 0.8);
spores([66, 26, 170], [95, 26, 170]);

// ---------- depois dela: a saída que estava tapada ----------
stretch(100, 108, 31, 37);
cliff(100, 31, 108, 45, { tier: 34 });
cliff(108, 40, 115, 45);
rubbleSteps(100, 104, 37, 33, { tall: 46, rows: 2 });
brood(105.8, 33, 6, 23, { hang: true });
s.put('oldDiver', [9], 103.2, 36, { front: false });
s.hang(box(103, 28, 108.6, 41), (R) => {
  shelfCoral(R, px(107.6), px(34.6), 4, 6, { mat: 'coralRoxo', wide: 30 });
  seaFan(R, px(107.9), px(37) + 34, 34, 9, { mat: 'coralRosa', angle: -1.1 });
});
anemones([103.7, 37, 8], [106.2, 45, 9], [112.4, 45, 9, true]);
garden(104, 115, 45, 61, { every: 52, tall: 110 });
spores([106, 41, 150]);
// A claridade que chama para a saída
s.light(px(111.6), px(42), 300, 'sun', 0.62);

// ---------- a subida para a luz ----------
cliff(109, 12, 115, 40, {
  keep: (p, y) => {
    const jut = (hash(p.id, 31, seed) - 0.5) * 1.6;
    const [left, right] = [p.x / T - 109, 115 - p.x / T];
    // Embaixo as duas paredes se encontram, em degraus
    const wide = 1 + 0.7 * Math.sin((y / T) * 0.23) + 0.62 * Math.max(0, y / T - 34.5);
    if (left < right) return left < wide + jut && y > px(13.4) + hash(p.id, 32, seed) * 40;
    return right < wide + 0.2 + jut && y > px(14.2) + hash(p.id, 33, seed) * 40;
  },
});
s.beam(px(113.4), 90, px(14.4), px(33), 0.6, { sun: true, lean: -0.2 }).beam(px(111.4), 44, px(14.6), px(27), 0.4, { sun: true, lean: -0.24 });
s.light(px(112), px(17), 300, 'sun', 0.8).light(px(112), px(24), 260, 'sun', 0.36);
spores([111, 31, 150]);
for (const [x, y, side, id] of [
  [109.1, 22, 1, 5],
  [114.9, 29, -1, 10],
  [109.1, 34, 1, 14],
])
  s.hang(box(x - 3, y - 3, x + 3, y + 3), (R) =>
    shelfCoral(R, px(x) + side * 12, px(y), 4, id, { mat: id % 2 ? 'coralAmarelo' : 'coralRosa', wide: 28 }),
  );

// ---------- a praia ----------
stretch(109, 128, 1, 14);
s.paint(box(107.6, 1, 110.6, 15), (R, where) =>
  basaltWall(R, ...box(107.6, 1, 110.6, 15), {
    seed,
    where,
    keep: (p, y) => p.x < px(109.5) + hash(p.id, 41, seed) * 26 && y > px(4) + hash(p.id, 42, seed) * 190,
  }),
);
s.paint(box(115, 8, 128, 14.2), (R) => {
  bundle(R, px(117.6), px(10.4), px(14) + 3, 40, { seed: 44, broken: 0.75 });
  bundle(R, px(127), px(9), px(14) + 3, 38, { seed: 47, broken: 0.7 });
});
s.put('boat', [4, false, 6], 123.4, 13, { front: false })
  .put('anchor', [3], 120.6, 13, { front: false })
  .put('coil', [6], 121.6, 13)
  .put('rubble', [5, 30, 11, 10], 116, 13);
s.put('grass', [], 118.9, 13).put('grass', [], 125.4, 13);
s.light(px(121), px(9), 620, 'sun', 1).light(px(113), px(8), 460, 'sun', 0.8);
s.beam(px(124), 150, px(1), px(14), 0.34, { sun: true, lean: -0.7 });

// ---------- silhuetas ----------
s.foreground(['organ'], ['stubs', 'towers', 'corals'], { every: 560, seed: 6 });

export default s;
