// Capitulares dos títulos: romanas de traço largo, com pontas em lâmina e um espinho no meio das hastes. São formas
// contínuas (a caixa alta tem 100 de altura, com a linha de base no 100), passadas para pixels aqui e esculpidas em relevo
// em fonts.mjs; por isso servem em qualquer tamanho, do cartão de uma fase ao nome do jogo.

const THICK = 17;
const THIN = 6.5;
const { abs, hypot, min, max, atan2, cos, sin, PI } = Math;
const rad = (deg) => (deg * PI) / 180;
const mix = (a, b, k) => a + (b - a) * k;

// Cada forma responde se o ponto está dentro dela (`false`) ou não; a letra é a soma das suas formas.
/** Haste de (x0, y0) a (x1, y1), cortada na horizontal; `f0`/`f1` = quanto as pontas se abrem; as pontas têm um leve rabo de andorinha */
const stem = (x0, y0, x1 = x0, y1 = 100, { w = THICK, f0 = 1, f1 = 1, w1 = w } = {}) => {
  const reach = 17;
  return (x, y) => {
    if (y < y0 || y > y1) return false;
    const k = (y - y0) / (y1 - y0);
    const top = max(0, 1 - (y - y0) / reach) ** 2.1 * f0;
    const foot = max(0, 1 - (y1 - y) / reach) ** 2.1 * f1;
    const half = mix(w, w1, k) / 2 + 7.5 * (top + foot);
    const off = abs(x - mix(x0, x1, k)) / half;
    if (off > 1) return false;
    const notch = 3.4 * (1 - off);
    return !(f0 && y < y0 + notch) && !(f1 && y > y1 - notch);
  };
};
/** Traço fino reto, de qualquer inclinação */
const hair =
  (x0, y0, x1, y1, w = THIN, w1 = w) =>
  (x, y) => {
    const [dx, dy] = [x1 - x0, y1 - y0];
    const k = ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy);
    return k >= 0 && k <= 1 && abs((x - x0) * dy - (y - y0) * dx) / hypot(dx, dy) <= mix(w, w1, k) / 2;
  };
/** Polígono cheio */
const poly =
  (...pts) =>
  (x, y) => {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [[xi, yi], [xj, yj]] = [pts[i], pts[j]];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
/** Braço deitado que acaba numa lâmina virada para cima ou para baixo (`up`/`down` = altura dela) */
const arm = (x0, x1, y, { up = 0, down = 0 } = {}) => {
  const s = Math.sign(x1 - x0);
  const parts = [hair(x0, y, x1, y)];
  if (up) parts.push(poly([x1 - s * 15, y], [x1 + s * 1, y], [x1 + s * 4, y - up], [x1 - s * 1, y - up * 0.45]));
  if (down) parts.push(poly([x1 - s * 15, y], [x1 + s * 1, y], [x1 + s * 4, y + down], [x1 - s * 1, y + down * 0.45]));
  return (x, y2) => parts.some((p) => p(x, y2));
};
/** Curva: arco de elipse de `a0` a `a1` graus (0 = direita, 90 = embaixo), grossa dos lados e fina em cima e embaixo */
const bowl = (cx, cy, rx, ry, a0 = 0, a1 = 360, { thick = THICK + 1, thin = THIN, tilt = -14 } = {}) => {
  const [from, span] = [rad(a0), rad(a1 - a0)];
  return (x, y) => {
    const a = atan2((y - cy) / ry, (x - cx) / rx);
    const along = (((a - from) % (2 * PI)) + 2 * PI) % (2 * PI);
    if (along > span) return false;
    const w = mix(thin, thick, abs(cos(a - rad(tilt))) ** 1.7);
    // `rx`/`ry` são a borda de fora; o traço cresce para dentro
    const r = hypot((x - cx) / rx, (y - cy) / ry);
    const local = hypot(cos(a) * rx, sin(a) * ry);
    return r <= 1 && (1 - r) * local <= w;
  };
};
/** Curva livre com a grossura dada em cada ponto [x, y, w] */
const brush = (...pts) => {
  const fine = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(pts.length - 1, i + 2)]];
    for (let k = 0; k < 1; k += 1 / 14)
      fine.push(
        [0, 1, 2].map(
          (n) =>
            0.5 *
            (2 * p1[n] +
              (p2[n] - p0[n]) * k +
              (2 * p0[n] - 5 * p1[n] + 4 * p2[n] - p3[n]) * k * k +
              (3 * p1[n] - p0[n] - 3 * p2[n] + p3[n]) * k ** 3),
        ),
      );
  }
  fine.push(pts.at(-1));
  return (x, y) => fine.some(([px, py, w]) => (x - px) ** 2 + (y - py) ** 2 <= (w / 2) ** 2);
};
/** Losango (pontos, dois-pontos) */
const gem = (cx, cy, r) => (x, y) => abs(x - cx) + abs(y - cy) <= r;
/** Espinho no meio de uma haste */
const thorn = (x, y, side, long = 9) => poly([x, y - 9], [x + side * long, y], [x, y + 9]);

const LETTERS = {
  A: [
    stem(47, -5, 13, 100, { w: 7, w1: 8, f0: 0 }),
    stem(46, -5, 84, 100, { f0: 0 }),
    hair(28, 62, 48, 75, 6),
    hair(48, 75, 68, 60, 6),
    hair(27, -2, 52, -2, 7),
  ],
  B: [
    stem(18, 0),
    thorn(10, 50, -1),
    bowl(30, 25, 31, 26.5, -90, 90),
    hair(14, 2, 32, 2),
    hair(18, 48, 34, 48),
    bowl(32, 73, 36, 28.5, -90, 90),
    hair(14, 98, 34, 98),
  ],
  C: [bowl(52, 50, 44, 52, 42, 312), poly([76, 6], [87, 2], [84, 34], [78, 26], [70, 14])],
  D: [stem(18, 0), thorn(10, 50, -1), bowl(32, 50, 52, 51.5, -90, 90), hair(12, 2, 34, 2), hair(12, 98, 34, 98)],
  E: [stem(18, 0), thorn(10, 50, -1), arm(14, 62, 3, { down: 20 }), arm(18, 50, 49, { up: 11, down: 11 }), arm(14, 66, 97, { up: 23 })],
  F: [stem(18, 0), thorn(10, 50, -1), arm(14, 63, 3, { down: 22 }), arm(18, 51, 50, { up: 11, down: 12 })],
  G: [
    bowl(52, 50, 44, 52, 52, 312),
    poly([76, 6], [87, 2], [84, 32], [78, 25], [70, 14]),
    stem(80, 54, 80, 100, { f1: 0, f0: 0.9 }),
    hair(56, 94, 80, 92, 9),
  ],
  H: [stem(18, 0), stem(78, 0), hair(18, 49, 78, 49), thorn(10, 49, -1), thorn(86, 49, 1)],
  I: [stem(20, 0), thorn(12, 50, -1), thorn(28, 50, 1)],
  J: [stem(40, 0, 40, 84, { f1: 0 }), brush([40, 80, 17], [36, 97, 13], [23, 108, 8], [8, 106, 5]), gem(9, 101, 9), thorn(48, 46, 1)],
  K: [stem(18, 0), thorn(10, 50, -1), stem(76, 0, 30, 56, { w: 7.5, f1: 0 }), stem(38, 42, 82, 100, { f0: 0 })],
  L: [stem(18, 0), thorn(10, 46, -1), arm(14, 65, 97, { up: 27 })],
  M: [stem(17, 0, 13, 100, { w: 8 }), stem(17, 0, 54, 88, { f0: 0.4, f1: 0 }), stem(94, 0, 54, 88, { w: 8, f0: 0, f1: 0 }), stem(94, 0, 96, 100)],
  N: [stem(16, 0, 14, 100, { w: 8 }), stem(16, 0, 80, 102, { f0: 0.5, f1: 0 }), stem(80, 0, 80, 102, { w: 8, f1: 0 })],
  O: [bowl(50, 50, 45, 52)],
  P: [stem(18, 0), thorn(10, 54, -1), bowl(30, 29, 35, 30.5, -90, 90), hair(14, 2, 32, 2), hair(22, 56, 32, 56)],
  Q: [bowl(50, 50, 45, 52), brush([48, 82, 7], [62, 92, 14], [80, 110, 13], [100, 116, 4])],
  R: [stem(18, 0), thorn(10, 52, -1), bowl(30, 27, 34, 28.5, -90, 90), hair(14, 2, 32, 2), hair(22, 52, 34, 52), stem(40, 51, 84, 101, { f0: 0 })],
  S: [
    brush([68, 14, 6], [52, 2, 7], [28, 6, 13], [20, 24, 18], [36, 42, 18], [58, 56, 18], [70, 76, 18], [58, 95, 12], [36, 100, 7], [16, 88, 6]),
    poly([60, 4], [74, 0], [73, 30], [66, 20]),
    poly([24, 97], [9, 102], [11, 70], [18, 81]),
  ],
  T: [stem(46, 3, 46, 100, { f0: 0 }), arm(46, 86, 3, { down: 24 }), arm(46, 6, 3, { down: 24 }), thorn(54, 50, 1), thorn(38, 50, -1)],
  U: [stem(18, 0, 18, 66, { f1: 0 }), bowl(47, 64, 37.5, 38, 0, 180, { thick: 17 }), stem(80, 0, 80, 68, { w: 8, f1: 0 }), thorn(10, 44, -1)],
  V: [stem(12, 0, 50, 103, { f1: 0 }), stem(86, 0, 50, 103, { w: 8, f1: 0 })],
  W: [
    stem(10, 0, 40, 103, { f1: 0 }),
    stem(70, 0, 40, 103, { w: 8, f0: 0, f1: 0 }),
    stem(66, 0, 95, 103, { f1: 0 }),
    stem(126, 0, 95, 103, { w: 8, f1: 0 }),
  ],
  X: [stem(14, 0, 80, 100), stem(80, 0, 12, 100, { w: 8 })],
  Y: [stem(10, 0, 48, 58, { f1: 0 }), stem(86, 0, 48, 58, { w: 8, f1: 0 }), stem(48, 48, 48, 100, { f0: 0 })],
  Z: [arm(74, 10, 3, { down: 22 }), stem(68, 2, 16, 98, { f0: 0, f1: 0, w: 15 }), arm(8, 76, 97, { up: 24 })],
  0: [bowl(38, 50, 34, 52)],
  1: [stem(30, 0, 30, 100, { f0: 0 }), poly([24, 0], [38, 0], [30, 16], [5, 31], [3, 22]), arm(30, 8, 97, { up: 6 }), arm(30, 52, 97, { up: 6 })],
  2: [brush([8, 26, 5], [12, 8, 9], [32, 1, 9], [54, 12, 16], [54, 34, 17], [34, 62, 12], [10, 94, 8]), gem(12, 26, 8), arm(6, 66, 96, { up: 22 })],
  3: [
    brush([10, 16, 5], [24, 3, 8], [44, 5, 13], [54, 22, 15], [42, 40, 11], [24, 47, 7]),
    brush([30, 46, 7], [52, 54, 14], [60, 76, 17], [44, 97, 13], [20, 100, 7], [7, 88, 6]),
    gem(11, 85, 9),
  ],
  4: [stem(52, 0, 52, 100, { f0: 0.2 }), stem(50, 0, 6, 68, { w: 7, f0: 0, f1: 0 }), hair(2, 69, 74, 69, 8)],
  5: [
    arm(18, 62, 4, { up: 14 }),
    hair(18, 3, 14, 46, 7),
    brush([14, 44, 7], [36, 38, 12], [58, 54, 16], [60, 76, 17], [44, 97, 13], [20, 100, 7], [7, 88, 6]),
    gem(11, 85, 9),
  ],
  6: [bowl(39, 69, 33, 33), brush([60, 3, 5], [36, 10, 10], [18, 34, 15], [13, 62, 15])],
  7: [arm(66, 6, 4, { down: 24 }), stem(62, 2, 26, 100, { f0: 0, w: 9, w1: 17 })],
  8: [bowl(38, 25, 28, 27.5, 0, 360, { thick: 15 }), bowl(38, 73, 34, 29.5)],
  9: [bowl(39, 32, 33, 33), brush([18, 98, 5], [42, 91, 10], [60, 67, 15], [65, 38, 15])],
  '·': [gem(12, 52, 13)],
  '.': [gem(12, 92, 12)],
  ',': [gem(12, 92, 12), brush([16, 96, 9], [14, 110, 6], [6, 118, 3])],
  ':': [gem(12, 34, 12), gem(12, 88, 12)],
  '-': [hair(4, 53, 38, 53, 10)],
  '–': [hair(4, 53, 66, 53, 8)],
  '+': [hair(4, 54, 56, 54, 9), hair(30, 28, 30, 80, 9)],
  '!': [poly([5, 0], [27, 0], [19, 66], [13, 66]), gem(16, 90, 11)],
  '?': [brush([8, 22, 5], [16, 5, 9], [36, 1, 10], [54, 16, 15], [48, 36, 14], [32, 50, 10], [28, 66, 7]), gem(11, 24, 8), gem(28, 90, 11)],
  "'": [poly([6, -2], [24, -2], [17, 28], [13, 28])],
  '’': [gem(14, 6, 11), brush([19, 8, 8], [17, 22, 6], [9, 30, 3])],
  '(': [bowl(46, 50, 40, 66, 130, 230, { thick: 12, thin: 4, tilt: 0 })],
  ')': [bowl(-10, 50, 40, 66, -50, 50, { thick: 12, thin: 4, tilt: 0 })],
  '/': [hair(6, 106, 52, -8, 8)],
  '%': [bowl(24, 24, 21, 26, 0, 360, { thick: 9, thin: 4 }), bowl(84, 76, 21, 26, 0, 360, { thick: 9, thin: 4 }), hair(28, 104, 80, -4, 6)],
  '&': [
    brush(
      [88, 98, 7],
      [64, 90, 14],
      [34, 50, 17],
      [24, 20, 13],
      [40, 2, 8],
      [56, 16, 11],
      [46, 38, 9],
      [18, 56, 11],
      [10, 78, 16],
      [28, 99, 11],
      [56, 92, 7],
      [76, 58, 6],
    ),
    hair(64, 57, 90, 57, 6),
  ],
};
/** Acentos centrados no zero, com a base no −9 */
const ACCENTS = {
  '\u0301': [poly([-7, -12], [-1, -9], [18, -32], [6, -35])],
  '\u0300': [poly([7, -12], [1, -9], [-18, -32], [-6, -35])],
  '\u0302': [poly([-22, -12], [-16, -9], [0, -23], [16, -9], [22, -12], [2, -36], [-2, -36])],
  '\u0303': [brush([-24, -15, 5], [-15, -26, 10], [0, -21, 11], [14, -16, 9], [24, -28, 5])],
  '\u0308': [gem(-14, -21, 10), gem(14, -21, 10)],
  '\u0327': [brush([4, 100, 8], [9, 112, 9], [2, 124, 8], [-10, 124, 5])],
};
const ACCENTED = 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ';

/** Letras prontas: caractere → { inside(x, y), box: [x0, y0, x1, y1] } em unidades da caixa alta */
function shapes(only) {
  const all = new Map();
  const add = (char, parts) => {
    const inside = (x, y) => parts.some((p) => p(x, y));
    let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9];
    for (let y = -45; y <= 135; y += 1)
      for (let x = -40; x <= 160; x += 1) if (inside(x, y)) [x0, y0, x1, y1] = [min(x0, x), min(y0, y), max(x1, x), max(y1, y)];
    all.set(char, { inside, box: [x0, y0, x1 + 1, y1 + 1] });
  };
  for (const [char, parts] of Object.entries(LETTERS)) if (!only || only.includes(char)) add(char, parts);
  if (only) return all;
  for (const char of ACCENTED) {
    const [base, accent] = char.normalize('NFD');
    const [x0, , x1] = all.get(base).box;
    const cx = base === 'E' ? 38 : (x0 + x1) / 2;
    add(char, [...LETTERS[base], ...ACCENTS[accent].map((p) => (x, y) => p(x - cx, y))]);
  }
  return all;
}

/**
 * Letras em pixels, na altura `cap` (px): caractere → { w, h, x, y, on, height }. `on` = tinta (0/1), `height` = distância até a
 * borda (px), que `carve` transforma em relevo; x/y = canto a partir do começo da letra e do topo da caixa alta. `only` = só
 * estas letras (sem acento).
 */
export function capitals(cap, only, over = 5) {
  const unit = 100 / cap;
  const out = new Map();
  for (const [char, { inside, box }] of shapes(only)) {
    const x0 = Math.floor(box[0] / unit);
    const y0 = Math.floor(box[1] / unit);
    const w = Math.ceil(box[2] / unit) - x0;
    const h = Math.ceil(box[3] / unit) - y0;
    const on = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let hits = 0;
        for (let j = 0; j < over; j++)
          for (let i = 0; i < over; i++) if (inside((x0 + x + (i + 0.5) / over) * unit, (y0 + y + (j + 0.5) / over) * unit)) hits++;
        on[y * w + x] = hits >= over * over * 0.46 ? 1 : 0;
      }
    out.set(char, { w, h, x: x0, y: y0, on });
  }
  return out;
}
