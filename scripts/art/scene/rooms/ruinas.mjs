// Arena Ruínas Suspensas: o cenário em cima da planta de scripts/maps/ruinas.mjs (medidas em tiles). Pedaços de uma catedral
// pendurados por correntes acima das nuvens, com o sol se pondo atrás da rosácea que ficou de pé.
import { hindcroft, litter, redTree, stump, wheel } from '../aloft.mjs';
import { shipChain } from '../abyssal.mjs';
import { arch, column, wall } from '../architecture.mjs';
import { crumble, tracery } from '../gothic.mjs';
import { ivy } from '../greenery.mjs';
import { stoneKit } from '../kits/stone.mjs';
import { ALOFT } from '../looks-arena.mjs';
import { fbm } from '../noise.mjs';
import { opening } from '../ornaments.mjs';
import { TILE as T } from '../plan.mjs';
import { ARENA_VIEW, Stage } from '../stage.mjs';
import { cloudStrip, duskAbove, flotsam } from '../vistas/aloft.mjs';

/** Os três pedaços: o sólido do mapa [x0, y0, x1, y1] e os pilares da cripta que sobrou embaixo */
const LEFT = { slab: [6, 26, 28, 28], piers: [[10.2, 30, 118], [16.4, 36, 176], [23.2, 28, 96]] };
const RIGHT = { slab: [68, 26, 90, 28], piers: [[72.4, 28, 90], [79.2, 36, 168], [85.6, 30, 124]] };
const MIDDLE = { slab: [33, 29, 63, 31], piers: [[37, 28, 84], [43.6, 34, 150], [51, 40, 204], [58.6, 30, 110]] };
/** Espaço em volta de cada um onde a pele pinta */
const piece = ({ slab: [x0, y0, x1, y1], piers }) => ({ skin: 'adrift', x0: x0 - 2, y0, x1: x1 + 2, y1: y1 + 9, slab: [x0, y0, x1, y1], piers });
const PIECES = [LEFT, RIGHT, MIDDLE];

const look = { ...ALOFT, regions: PIECES.map(piece) };
/** Tocos de coluna que servem de cobertura: [coluna, linha de cima] */
const STUMPS = [[18, 24], [77, 24], [36, 27], [59, 27]];
const s = new Stage('ruinas', look, stoneKit({ flutes: 5 }), {
  chunks: [4, 2],
  view: ARENA_VIEW,
  tombs: [
    // A borda do mapa é céu
    [0, 0, 96],
    ...Array.from({ length: 41 }, (_, i) => [[0, i + 1, 1], [95, i + 1, 1]]).flat(),
    ...STUMPS.flatMap(([x, y]) => [[x, y, 1], [x, y + 1, 1]]),
  ],
  far: (w, h) => duskAbove(w, h, look.far, { horizon: 430, sun: [718, 372, 34] }),
  mid: (w, h) =>
    flotsam(w, h, look.mid, {
      line: 760,
      sun: 1008,
      pieces: [
        ['nave', 1790, 640, 1.0, 0.3, { chains: [-50, 52], bays: 2 }],
        ['nave', 1210, 250, 0.6, 0.05, { chains: [-44, 48], bays: 2 }],
        ['steeple', 560, 330, 0.7, 0.1, { chains: [-30, 30], lean: -0.05 }],
        ['nave', 900, 600, 0.8, 0.2, { chains: [-52, 56] }],
        ['steeple', 1500, 430, 1.25, 0.45, { chains: [-34, 34], lean: 0.1 }],
        ['nave', 300, 470, 1.5, 0.7, { chains: [-60, 58] }],
      ],
    }),
});
const px = (tiles) => Math.round(tiles * T);
const box = (x0, y0, x1, y1) => [px(x0), px(y0), px(x1), px(y1)];
const [SIDE, CENTER] = [px(26), px(29)];

// O mar de nuvens que anda: atrás de tudo e, embaixo, na frente de quem cai: [linha de cima, quanto anda com a câmera, vento
// (px/s), na frente?]
s.mist([730, 0.62, 7], (w) => cloudStrip(w, 420, look.mid, { line: 80, cell: 40, seed: 3, near: 0.66 }));
s.mist([1130, 1, 13, 1], (w) => cloudStrip(w, 220, look.mid, { line: 74, cell: 44, seed: 8, near: 0.86 }));

// ---------- correntes: sobem de cada pedaço até sumir no céu ----------
const hold = (tx, row, id, link = 40) =>
  s.hang([px(tx) - link, 0, px(tx) + link, px(row) + 24], (R) => shipChain(R, px(tx), 0, px(row) + 14, { link, r: link * 0.135, seed: id, h0: 2 }));
hold(7.3, 26, 3);
hold(26.9, 26, 5);
hold(69.1, 26, 8);
hold(88.7, 26, 11);
hold(34.1, 29, 14);
hold(61.9, 29, 17);
for (const p of PIECES) s.paint(box(p.slab[0] - 2, p.slab[1], p.slab[2] + 2, p.slab[3] + 9), (R) => hindcroft(R, look, p, p === RIGHT ? -34 : 34, -4));
for (const [x, y] of STUMPS) s.block(box(x - 1, y, x + 2, y + 2), (R) => stump(R, px(x + 0.5), px(y), px(y + 2), T / 2, x));

// ---------- a rosácea, com as travessas onde se pisa ----------
const ROSE = { cx: 1536, cy: 640, r: 336 };
s.paint([ROSE.cx - ROSE.r - 2, ROSE.cy - ROSE.r - 2, ROSE.cx + ROSE.r + 2, ROSE.cy + ROSE.r + 2], (R) => wheel(R, ROSE.cx, ROSE.cy, ROSE.r, { seed: 5 }));
hold(44.4, 10.4, 21, 34);
hold(55.4, 13.2, 23, 34);
s.light(ROSE.cx, ROSE.cy - 40, 1500, 'sun', 0.8);

// ---------- à esquerda: um trecho de nave e a árvore ----------
/** Parede em ruína sobre um dos pedaços: `line(x)` = até que linha ela ficou de pé */
const ruin = (x0, x1, top, line, draw) =>
  s.paint([px(x0), top, px(x1), SIDE], (R) => {
    wall(R, px(x0), top, px(x1), SIDE, s.wallStones, { seed: look.seed, relief: look.wallRelief, moss: 0.04, gone: 0.03 });
    draw(R);
    crumble(R, px(x0), top, px(x1), SIDE, s.wallStones, line, 9);
  });
/** Janela alta com o que sobrou do rendilhado */
const lancet = (R, tx, half, tall, rise, { gone = 0.16, sill = 40, lights = 2 } = {}) => {
  const cx = px(tx);
  opening(R, cx, half, SIDE - tall, rise, SIDE, { seed: cx, sill });
  tracery(R, cx, half, SIDE - tall, rise, SIDE - sill, { lights, seed: cx, gone, bar: 2.6 });
};
const hump = (x, at, wide, tall) => tall * Math.exp(-(((x / T - at) / wide) ** 2));
ruin(
  8.6,
  26.2,
  430,
  (x) => SIDE - (96 + hump(x, 11.6, 2.9, 250) + hump(x, 17.4, 2.2, 130) + hump(x, 25.4, 1.6, 60) + (fbm(x, 3, 60, 4) - 0.5) * 70),
  (R) => {
    lancet(R, 11.7, 50, 156, 78);
    lancet(R, 16.2, 50, 156, 78, { gone: 0.3 });
    lancet(R, 21.4, 50, 120, 78, { gone: 0.4 });
    for (const [c, tall] of [[9.3, 250], [13.95, 330], [18.7, 210], [24.2, 130]]) column(R, px(c), SIDE - tall, SIDE, 13, { flutes: 5 });
    ivy(R, px(8.6), SIDE - 320, px(14), SIDE - 60, 5, { cover: 0.42 });
    ivy(R, px(17.4), SIDE - 210, px(21), SIDE - 40, 9, { cover: 0.4 });
  },
);
s.hang([px(16), 380, px(33), SIDE + 6], (R) => redTree(R, px(24.9), SIDE, 116, 7, { lean: 0.3 }));
s.hang([px(6), SIDE - 14, px(28), SIDE + 1], (R) => (litter(R, px(19), px(27.6), SIDE, 3), litter(R, px(9), px(15), SIDE, 8, { thick: 3 })));

// ---------- à direita: o que ficou do campanário ----------
const BELL = { cx: px(78.6), half: 84, spring: 138, rise: 112 };
ruin(
  73.6,
  88,
  330,
  (x) => SIDE - (70 + hump(x, 76.6, 2.4, 330) + hump(x, 81.4, 1.9, 270) + hump(x, 85.6, 1.7, 90) + (fbm(x, 9, 50, 6) - 0.5) * 60),
  (R) => {
    const { cx, half, spring, rise } = BELL;
    const gap = arch(R, cx, SIDE - spring, half, rise, SIDE, { seed: 7, band: 20, h0: 2 });
    R.area(cx - half - 1, SIDE - spring - rise - 1, cx + half + 2, SIDE, (x, y) => gap(x + 0.5, y + 0.5) > 0 && R.clear(x, y));
    for (const side of [-1, 1]) column(R, cx + side * (half + 36), SIDE - 340, SIDE, 15, { flutes: 6 });
    lancet(R, 85, 34, 92, 52, { gone: 0.3, sill: 34 });
    ivy(R, px(80.6), SIDE - 330, px(84), SIDE - 30, 12, { cover: 0.45 });
  },
);
s.back.push(['bell', [1.55, 2], BELL.cx, SIDE - BELL.spring - BELL.rise + 14]);

// ---------- luz de perto: velas e braseiros ----------
for (const [tx, row, id, deck] of [
  [9.6, 25, 3],
  [22.4, 25, 5],
  [73.2, 25, 7],
  [86.6, 25, 9],
  [40.4, 28, 11],
  [55.6, 28, 13],
  [44, 12, 15, true],
  [51.8, 12, 17, true],
])
  s.put('candelabra', [5, id], tx, row, { front: false, deck });
s.put('angel', [1], 34.9, 28, { front: false }).put('angel', [2], 61.1, 28, { front: false, flip: true });

// No cartão-postal, a rosácea contra o sol
s.postcard(21, 10, 7);

export default s;
