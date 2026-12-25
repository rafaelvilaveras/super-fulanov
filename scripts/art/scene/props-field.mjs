// Objetos do Campo Santo: as covas abertas às pressas, os soldados enterrados ali e o que ficou deles.
import { model, noise3, rotM } from '../sculpt.mjs';
import { hash as H } from './noise.mjs';

const stain =
  (mat, scale, limit, seed = 0) =>
  (p) =>
    noise3(p[0] * scale[0] + seed, p[1] * scale[1], p[2] * scale[2]) > limit ? mat : null;
const plank = (seed) => ({ bump: [0.35, 0.34], paint: stain('madeira2', [0.12, 0.4, 0.2], 0.56, seed) });
const old = (seed) => ({
  bump: [0.45, 0.3],
  paint: (p) =>
    noise3(p[0] * 0.13 + seed, p[1] * 0.1, p[2] * 0.13) > 0.73 ? 'musgo' : noise3(p[0] * 0.08 + seed, p[1] * 0.05, 4) > 0.6 ? 'pedraUmida' : null,
});
/** Capacete do fuzileiro, com a correia solta */
function helmet(m, at, turn = [0, 24, 0], cloth = 'farda') {
  m.push(rotM(...turn), at);
  m.part(cloth, { k: 1.4, bump: [0.35, 0.5], paint: stain('fardaEscura', [0.26, 0.26, 0.26], 0.56, 3) }, (g) =>
    g.ball([0, 0, 0], [6.8, 5.6, 6.4]).ball([0, 3.8, 0], [7.4, 1.5, 7]).box([0, 8.2, 0], [9, 3.6, 9], 0.4, undefined, true),
  );
  m.part('fardaEscura', {}, (g) => g.box([5.4, -1.4, 1.6], [1.5, 1.7, 1.9], 0.4).ring([0, 2.4, 0], [0, 1, 0], 7, 0.5));
  m.pop();
}

/** Cruz de tábuas no lugar da lápide; com `cap`, o capacete do morto e as placas dele */
function marker(seed = 1, cap = true) {
  const m = model();
  const [cx, y1] = [24, 58];
  m.push(rotM(0, (H(seed, 1) - 0.5) * 20, (H(seed, 2) - 0.5) * 15), [cx, y1, 0]);
  m.part('madeira', plank(seed), (g) => g.box([0, -24, 0], [2.3, 25, 1.7], 0.5));
  m.part('madeira', plank(seed + 4), (g) => g.box([0, -34, 1.6], [12.4, 2.3, 1.5], 0.5, [0, 0, (H(seed, 3) - 0.5) * 9]));
  m.part('corda', {}, (g) => g.cone([-2.8, -36.4, 3], [2.8, -31.6, 3], 0.8).cone([2.8, -36.4, 3], [-2.8, -31.6, 3], 0.8));
  if (cap) {
    helmet(m, [0.4, -47.4, 0], [6, 28, (H(seed, 4) - 0.4) * 22]);
    m.part('ferro', {}, (g) => g.cone([-2, -44, 4], [4.6, -31, 4.4], 0.4).cone([4.6, -31, 4.4], [5.2, -26, 4.4], 0.4));
    m.part('estanho', {}, (g) => g.box([5.4, -23.6, 4.6], [1.3, 2.2, 0.5], 0.4, [0, 0, 12]));
  }
  m.pop();
  m.part('terra', { k: 3, bump: [0.9, 0.35], paint: (p) => (noise3(p[0] * 0.3 + seed, 0, p[2] * 0.3) > 0.56 ? 'terraEscura' : null) }, (g) =>
    g.ball([cx, y1 + 1, 0], [15, 4, 8]).ball([cx + 7, y1 + 1, 4], [9, 3, 6]),
  );
  return { w: 48, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Monte de terra tirada de uma cova; `spade` = a pá ficou fincada nele */
function dirt(width = 64, seed = 1, spade = false) {
  const m = model();
  const w = width + 20;
  const [cx, y1] = [w / 2, 62];
  m.part(
    'terra',
    { k: 6, bump: [1.5, 0.3], paint: (p) => (noise3(p[0] * 0.24 + seed, p[1] * 0.24, p[2] * 0.24) > 0.56 ? 'terraEscura' : null) },
    (g) => {
      g.ball([cx - width * 0.05, y1 + 1, 0], [width * 0.46, 15, 13]);
      for (let i = 0; i < 6; i++) {
        const u = (i + 0.5) / 6 - 0.5;
        g.ball([cx + u * width, y1 - (1 - Math.abs(u) * 2) * 9, (H(i, seed) - 0.5) * 9], [8 + H(i, seed + 1) * 5, 5 + H(i, seed + 2) * 5, 8]);
      }
    },
  );
  for (let i = 0; i < 9; i++) {
    const u = H(i, seed + 3) - 0.5;
    const s = 1.3 + H(i, seed + 4) * 2.2;
    m.part(H(i, seed + 5) < 0.5 ? 'pedraClara' : 'terraEscura', { bump: [0.5, 0.5] }, (g) =>
      g.box([cx + u * width * 0.98, y1 - 1 - (1 - Math.abs(u) * 2) * 13, 9 - H(i, seed + 6) * 5], [s, s * 0.8, s], s * 0.4, [
        H(i, 7) * 60,
        H(i, 8) * 80,
        20,
      ]),
    );
  }
  if (spade) {
    m.push(rotM(0, 24, -13), [cx + 5, y1 - 11, 2]);
    m.part('madeira', plank(seed), (g) => g.cone([0, 4, 0], [0, -39, 0], 1.25, 1.15).cone([-4.6, -40, 0], [4.6, -40, 0], 1.2));
    m.part('ferro', { bump: [0.3, 0.4], paint: stain('ferrugem', [0.3, 0.3, 0.3], 0.5, seed) }, (g) =>
      g.box([0, 3, 0.4], [5.4, 7.4, 0.9], 0.8).cone([0, -4, 0], [0, -11, 0], 1.7),
    );
    m.pop();
  }
  return { w, h: y1 + 2, ox: Math.round(cx), oy: y1 + 1, m };
}

/** Contorno de um caixão de pé (ombros largos), com `k` = margem */
const casketShape = (k = 0) => [
  [-7 - k, -72 - k],
  [7 + k, -72 - k],
  [14 + k, -54],
  [8.4 + k, k],
  [-8.4 - k, k],
  [-14 - k, -54],
];
/**
 * Caixão: 'lid' (só a tampa, encostada), 'upright' (de pé e aberto, com o forro à mostra) ou 'bed' (deitado, aberto: a
 * borda baixa e o forro rasgado)
 */
function coffin(kind = 'lid', seed = 1, lean = 9) {
  const m = model();
  if (kind === 'bed') {
    const [cx, y1] = [52, 26];
    m.part('madeira2', plank(seed), (g) => g.box([cx, y1 - 6, -6], [45, 7, 1.2], 0.5).box([cx, y1 - 1.4, 1], [45, 1.4, 9], 0.4));
    m.part('forro', { k: 2, bump: [0.8, 0.3] }, (g) => {
      for (let i = 0; i < 7; i++) g.ball([cx - 36 + i * 12, y1 - 5 - H(i, seed) * 2.4, -3 + H(i, seed + 1) * 3], [8, 3, 5]);
    });
    m.part('madeira', plank(seed + 2), (g) => g.box([cx, y1 - 4.6, 9], [45, 5, 1.2], 0.5));
    for (const s of [-1, 1]) m.part('madeira', plank(seed + 5), (g) => g.box([cx + s * 45, y1 - 6, 1], [1.3, 7, 9], 0.5));
    for (const s of [-0.55, 0.05, 0.62])
      m.part('ferro', {}, (g) =>
        g.box([cx + s * 45, y1 - 4.8, 10.4], [1.3, 5.2, 0.5], 0.3).ring([cx + s * 45 + 7, y1 - 4, 10.8], [0, 0, 1], 2.4, 0.6),
      );
    return { w: 104, h: y1 + 2, ox: cx, oy: y1 + 1, m };
  }
  const [cx, y1] = [30, 84];
  m.push(rotM(4, kind === 'lid' ? 14 : 8, lean), [cx - lean * 0.5, y1 - 2, 0]);
  if (kind === 'lid') {
    m.part('madeira', plank(seed), (g) => g.pol(casketShape(), 1.8, 0.6));
    m.part('madeira2', plank(seed + 3), (g) => g.box([0, -44, 2.4], [1.7, 17, 0.8], 0.4).box([0, -51, 2.4], [6.6, 1.7, 0.8], 0.4));
    for (const y of [-10, -30, -66])
      m.part('ferro', { paint: stain('ferrugem', [0.3, 0.3, 0.3], 0.5, seed) }, (g) =>
        g.box([0, y, 2], [y === -66 ? 8.6 : 9.6 - y * 0.04, 1.2, 0.5], 0.3),
      );
  } else {
    m.part('madeira', plank(seed), (g) => g.pol(casketShape(1.6), 5, 0.6).pol(casketShape(-1.4), 5, 0.4, 3, true));
    m.part('forro', { bump: [0.7, 0.22] }, (g) => g.pol(casketShape(-1.4), 1, 0.6, -1.6));
    m.part('madeira2', plank(seed + 3), (g) => g.box([0, -1, 2.6], [9, 1.2, 3], 0.4));
  }
  m.pop();
  return { w: 60, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Fuzileiro que morreu sentado, encostado em alguma coisa, com o braço estendido no chão; olha para a direita */
function fallen(seed = 1) {
  const m = model();
  const [cx, y1] = [26, 42];
  const cloth = { k: 2, bump: [0.55, 0.32], paint: stain('fardaEscura', [0.24, 0.24, 0.24], 0.57, seed) };
  const armor = { k: 0.8, bump: [0.3, 0.4], paint: stain('ferrugem', [0.3, 0.3, 0.3], 0.7, seed) };
  // Perna de longe dobrada, a de perto esticada
  m.part('fardaEscura', cloth, (g) =>
    g.cone([cx - 6, y1 - 5, -4], [cx + 9, y1 - 14, -5], 4, 3.2).cone([cx + 9, y1 - 14, -5], [cx + 13, y1 - 2.4, -5], 3, 2.6),
  );
  m.part('coturno', { k: 1 }, (g) => g.cone([cx + 13, y1 - 3, -5], [cx + 18.5, y1 - 2, -5], 2.8, 2.2));
  m.part('farda', cloth, (g) =>
    g
      .ball([cx - 9, y1 - 5, 0], [6.4, 5, 6])
      .cone([cx - 6, y1 - 4.6, 4], [cx + 8, y1 - 3.8, 5], 4, 3.2)
      .cone([cx + 8, y1 - 3.8, 5], [cx + 21, y1 - 3, 5.4], 3, 2.5),
  );
  m.part('coturno', { k: 1 }, (g) => g.cone([cx + 21, y1 - 3, 5.4], [cx + 24, y1 - 7, 6.4], 2.7, 2.3));
  m.part('placa', armor, (g) => g.ball([cx + 9, y1 - 5, 7], [3.4, 3, 2.4]));
  // Tronco caído para trás, o colete e os bolsos
  m.part('farda', cloth, (g) => g.cone([cx - 9, y1 - 7, 0], [cx - 12, y1 - 21, 0], 6, 6.6).ball([cx - 12, y1 - 23, 0], [6.6, 4.6, 7]));
  m.part('placa', armor, (g) =>
    g.box([cx - 6.4, y1 - 17, 1], [1.8, 6.4, 6], 1, [0, 0, 12]).box([cx - 10, y1 - 25.4, 6], [3.6, 2, 2.6], 1, [0, 0, 8]),
  );
  for (const [dx, dy] of [
    [-4.4, -10],
    [-3.8, -13.6],
  ])
    m.part('fardaEscura', {}, (g) => g.box([cx + dx, y1 + dy, 5.4], [1.8, 1.6, 1.4], 0.5));
  // Braço de perto largado no chão, com a mão aberta em osso
  m.part('farda', cloth, (g) =>
    g.cone([cx - 11, y1 - 23, 7], [cx - 3, y1 - 11, 10], 3.3, 2.7).cone([cx - 3, y1 - 11, 10], [cx + 6, y1 - 3, 11], 2.6, 2),
  );
  m.part('osso', { k: 0.5 }, (g) => {
    g.ball([cx + 8, y1 - 2.4, 11], [1.8, 1.3, 1.7]);
    for (let i = 0; i < 4; i++)
      g.cone([cx + 9, y1 - 2.4, 9.8 + i * 0.8], [cx + 12.4 + (i % 2) * 0.8, y1 - 1.4 - (i === 0 ? 1.4 : 0), 9 + i * 1.3], 0.6, 0.45);
  });
  // A cabeça tombou para a frente: um crânio dentro do capacete
  m.part('osso', { k: 1 }, (g) =>
    g
      .cone([cx - 11, y1 - 27, 0], [cx - 8.4, y1 - 30, 0], 1.7)
      .ball([cx - 6.6, y1 - 32, 0.6], [4.4, 4.2, 4])
      .ball([cx - 4, y1 - 29.4, 0.6], [2.5, 1.9, 2.4]),
  );
  m.part('breu', {}, (g) => g.ball([cx - 3.4, y1 - 32.2, 3], [1.3, 1.3, 1.2]));
  helmet(m, [cx - 7.6, y1 - 35, 0.6], [0, 20, 20]);
  return { w: 60, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Túmulo baixo (2 blocos de largura, 1 de altura): laje com moldura, caveira e tíbias na frente, e a tampa rachada */
function cist(seed = 1, cracked = true) {
  const m = model();
  const [cx, y1] = [38, 36];
  const P = old(seed);
  m.part('pedraClara', P, (g) => g.box([cx, y1 - 2.2, 0], [32, 2.4, 13], 0.7));
  m.part('pedra', P, (g) => g.box([cx, y1 - 14, 0], [28.6, 10.4, 10.6], 0.6));
  for (const s of [-1, 1]) m.part('pedraClara', P, (g) => g.box([cx + s * 26, y1 - 14, 9.6], [3, 10.4, 1.8], 0.7));
  m.part('pedraClara', P, (g) => {
    g.box([cx, y1 - 28, 0], [33, 3.4, 14], 0.9);
    if (cracked)
      g.box([cx + 9 + H(seed, 1) * 6, y1 - 29, 6], [0.8, 5, 12], 0.2, [0, 18, 24], true).box(
        [cx + 31, y1 - 31, 11],
        [5, 4, 6],
        0.6,
        [10, 30, 26],
        true,
      );
  });
  // Caveira e tíbias cruzadas
  const [fx, fy] = [cx - 4 + H(seed, 2) * 8, y1 - 15];
  for (const s of [-1, 1])
    m.part('pedraClara', { k: 0.5 }, (g) =>
      g
        .cone([fx - 9, fy + s * 4.4 + 1.6, 11], [fx + 9, fy - s * 4.4 + 1.6, 11], 1.1)
        .ball([fx - 9.4, fy + s * 4.6 + 1.6, 11], 1.8)
        .ball([fx + 9.4, fy - s * 4.6 + 1.6, 11], 1.8),
    );
  m.part('pedraClara', { k: 1 }, (g) => g.ball([fx, fy - 1.6, 11.4], [4.7, 4.4, 3]).ball([fx, fy + 2.6, 11.4], [2.8, 2, 2.4]));
  for (const s of [-1, 1]) m.part('breu', {}, (g) => g.ball([fx + s * 1.8, fy - 0.8, 13.6], [1.2, 1.3, 1]));
  return { w: 76, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Lampião de campanha no chão, ainda aceso */
function fieldLamp(seed = 1) {
  const m = model();
  const [cx, y1] = [10, 24];
  m.part('ferro', { paint: stain('ferrugem', [0.4, 0.4, 0.4], 0.55, seed) }, (g) =>
    g
      .cyl([cx, y1 - 0.4, 0], [cx, y1 - 4, 0], 4.6, 0.8)
      .cyl([cx, y1 - 13, 0], [cx, y1 - 15.6, 0], 4.2, 1)
      .ball([cx, y1 - 16, 0], [2.6, 2, 2.6])
      .ring([cx, y1 - 18, 0], [0, 0, 1], 4.4, 0.6),
  );
  m.part('brasa', { k: 1 }, (g) => g.ball([cx, y1 - 8.6, 0], [2.9, 4.2, 2.9]));
  for (let i = 0; i < 4; i++) m.part('ferro', {}, (g) => g.cone([cx + (i - 1.5) * 2.5, y1 - 4, 3.2], [cx + (i - 1.5) * 2.5, y1 - 13, 3.2], 0.45));
  return { w: 20, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

export const FIELD_PROPS = { marker, dirt, coffin, fallen, cist, fieldLamp };
