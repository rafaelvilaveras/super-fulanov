// Gore: pedaços de corpo já girados (nada gira na tela), manchas de sangue em três tons de cinza (o jogo tinge com a cor
// do sangue de cada um) e a fuligem das explosões.
import { mat } from './develop.mjs';
import { plot, solid, TAU, wobble } from './glow.mjs';

const { cos, sin, abs, max, hypot, atan2 } = Math;
const range = (n) => Array.from({ length: n }, (_, i) => i);

const BONE = {
  osso: mat(0xd6c8a6, { spec: 0.2, gloss: 10, bias: 0.05 }),
  dente: mat(0xece4cc, { spec: 0.4, gloss: 12 }),
  oco: mat(0x1c0f10),
  olho: mat(0xe8e2d0, { spec: 0.9, gloss: 16, bias: 0.05 }),
};
/** Carne de cada bicho: vermelha, de larva/cuspidor e a dos afogados */
const FLESH = {
  red: { ...BONE, carne: mat(0xa8323a, { spec: 0.75, gloss: 14 }), tripa: mat(0xc86a62, { spec: 0.85, gloss: 14 }), pele: mat(0x8a5a50, { spec: 0.3 }) },
  pus: { ...BONE, carne: mat(0x9aa03a, { spec: 0.8, gloss: 14 }), tripa: mat(0xc2c070, { spec: 0.85, gloss: 14 }), pele: mat(0x7a7a48, { spec: 0.3 }) },
  sea: { ...BONE, carne: mat(0x4a6a78, { spec: 0.85, gloss: 14 }), tripa: mat(0x7a98a4, { spec: 0.9, gloss: 14 }), pele: mat(0x5a7470, { spec: 0.35 }) },
};
/** Cada pedaço cabe num círculo de ~8 px de raio */
const PIECES = {
  naco: (m) => {
    m.part('carne', { k: 1.6, bump: [0.5, 0.5] }, (g) => g.ball([0, 0, 0], [4.6, 3.6, 3.4]).ball([2.4, 1.6, 0.6], 2.6));
    m.part('pele', { k: 0.8, bump: [0.3, 0.6] }, (g) => g.ball([-1.6, -2, 0.4], [3.4, 1.8, 3]));
    m.part('osso', {}, (g) => g.cone([3.4, 1, 1], [6, 2.6, 1], 1.1, 0.9));
  },
  posta: (m) => {
    m.part('carne', { k: 1.4, bump: [0.6, 0.45] }, (g) => g.box([0, 0, 0], [4, 2.4, 2.2], 1.2, [10, 0, 14]).ball([-3, 1, 0.6], 2));
    m.part('tripa', { k: 0.5 }, (g) => g.cone([3, 0.6, 1], [6.4, 2.4, 1], 0.9, 0.4));
  },
  osso: (m) => {
    m.part('osso', { k: 0.6 }, (g) => g.cone([-5, 0, 0], [4, 0, 0], 1.1, 1).ball([-5.8, -1, 0], 1.7).ball([-5.8, 1.1, 0], 1.6));
    m.part('carne', { k: 1, bump: [0.4, 0.6] }, (g) => g.cone([2.6, 0, 0], [5.6, 0.4, 0], 2, 1.4));
  },
  costelas: (m) => {
    m.part('osso', { k: 0.3 }, (g) => {
      g.cone([-5, -2.6, 0], [5, -3, 0], 1.1, 0.9);
      for (const k of range(4)) g.cone([-4 + k * 2.6, -2.6, 0.2], [-3.2 + k * 2.8, 1, 2.2], 0.75, 0.65).cone([-3.2 + k * 2.8, 1, 2.2], [-3.6 + k * 2.8, 4 - (k % 2), 1], 0.65, 0.4);
    });
    m.part('carne', { k: 0.8, bump: [0.4, 0.5] }, (g) => g.ball([-3.4, -2.4, -0.6], [2.4, 1.8, 1.4]).ball([2, -2, -0.8], [2.6, 1.6, 1.2]));
  },
  cranio: (m) => {
    m.part('osso', { k: 0.9 }, (g) => g.ball([-0.6, -1, 0], [4.6, 4.2, 4]).box([2.2, 2.8, 0], [2.2, 1.4, 2.2], 0.7));
    m.part('oco', {}, (g) => g.ball([2, -0.6, 3], [1.5, 1.5, 1.2]).ball([4.4, 1, 1.6], [0.7, 0.8, 1]));
    m.part('dente', {}, (g) => g.box([3, 4, 1], [1.5, 0.5, 1.4], 0.2));
    m.part('carne', { k: 0.8, bump: [0.5, 0.5] }, (g) => g.ball([-3.4, 2.4, 0.6], [2.4, 1.8, 2.4]));
  },
  mao: (m) => {
    m.part('pele', { k: 0.6 }, (g) => {
      g.box([0, 0, 0], [2.2, 1.9, 1], 0.8);
      for (const k of range(4)) g.cone([1.8, -1.6 + k * 1.1, 0], [5 - abs(k - 1.4) * 0.8, -2.4 + k * 1.5, 0.6 + (k % 2)], 0.75, 0.55);
      g.cone([-0.6, 1.6, 0.4], [1.8, 4.2, 1.2], 0.8, 0.6);
    });
    m.part('carne', { k: 0.8, bump: [0.5, 0.6] }, (g) => g.ball([-3, 0, 0], [1.9, 1.7, 1.4]));
    m.part('osso', {}, (g) => g.cone([-3.6, 0, 0.4], [-6, 0.3, 0.4], 0.8, 0.7));
  },
  tripas: (m) =>
    m.part('tripa', { k: 0.35 }, (g) => {
      const at = (k) => [-5.6 + k * 1.15, 2.6 * sin(k * 1.35), 1.6 * cos(k * 1.7)];
      for (const k of range(10)) g.cone(at(k), at(k + 1), 1.5, 1.4);
    }),
  olho: (m) => {
    m.part('olho', {}, (g) => g.ball([1.4, 0, 0], 3));
    m.part('carne', { k: 0.5 }, (g) => g.cone([-1.2, 0.2, 0], [-6, 1.6, 0], 0.9, 0.35).ball([-1, 0.2, -0.4], [1.2, 2, 2]));
    m.part('oco', {}, (g) => g.ball([3.4, -0.4, 1.8], [1, 1.2, 1]));
  },
};

/** Mancha: bolha torta com respingos em volta; tons claros = sangue fresco, escuros = borda que secou */
function splat(size, r, seed, runs) {
  const c = size / 2;
  const drops = range(5 + (seed % 4)).map((k) => {
    const a = k * 2.4 + seed * 1.7;
    const d = r * (1.1 + 0.55 * abs(sin(seed * 3.1 + k * 5.3)));
    return [c + cos(a) * d, c + sin(a) * d * 0.9, 0.6 + 0.28 * r * 0.3 * abs(sin(k * 7.7 + seed))];
  });
  // Fios que escorreram
  const drips = range(runs).map((k) => [c + (k - (runs - 1) / 2) * r * 0.62 + sin(seed + k * 3) * 1.4, r * (0.9 + 0.7 * abs(sin(seed * 2 + k * 4)))]);
  return plot(size, size, (x, y) => {
    const [dx, dy] = [x - c, y - c];
    const a = atan2(dy, dx);
    const edge = r * (0.74 + 0.3 * wobble(cos(a) * 1.5 + seed * 3, sin(a) * 1.5, seed) + 0.16 * wobble(cos(a) * 4, sin(a) * 4 + seed, 3));
    let v = 1 - hypot(dx, dy) / max(edge, 0.5);
    for (const [px, py, pr] of drops) v = max(v, 1 - hypot(x - px, y - py) / pr);
    for (const [px, len] of drips) if (dy > 0 && dy < len) v = max(v, 1 - abs(x - px) / (0.95 - (dy / len) * 0.3) + 0.1);
    if (v <= 0) return null;
    const shine = v > 0.42 && wobble(x * 0.4 + seed, y * 0.4, 8) > 0.42;
    return [shine ? 0xffffff : v > 0.3 ? 0xd0d0d0 : 0x8c8c8c, shine ? 0.95 : 0.9];
  });
}

/** Fuligem: pó escuro pontilhado que clareia para fora, com riscos do estouro */
const soot = (size, seed) => {
  const c = size / 2;
  return plot(size, size, (x, y) => {
    const [dx, dy] = [x - c, y - c];
    const a = atan2(dy, dx);
    const ray = 0.72 + 0.28 * wobble(cos(a) * 3.4 + seed, sin(a) * 3.4, seed * 2) + 0.12 * sin(a * 9 + seed);
    const v = (1 - hypot(dx, dy) / ((c - 6) * ray)) * 1.25 + 0.2 * wobble(x * 0.2, y * 0.2, seed);
    const bayer = ([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(Math.floor(y) & 3) * 4 + (Math.floor(x) & 3)] + 0.5) / 16;
    if (v < bayer * 0.62) return null;
    return [0x0a0709, v > 0.75 ? 0.62 : 0.4];
  });
};

const TURNS = 12;
export const GORE = Object.fromEntries([
  // Um "giro" por quadro: o jogo escolhe pelo ângulo do pedaço
  ...Object.entries(FLESH).flatMap(([kind, mats]) =>
    Object.entries(PIECES).map(([name, build]) => [`gib-${kind}-${name}`, { turns: 'still', frames: TURNS, fps: 0, draw: (_, f) => solid(20, (f / TURNS) * 360, mats, build, { style: { inner: 1 } }) }]),
  ),
  ['splat-p', { turns: 'still', frames: 8, fps: 0, draw: (_, f) => splat(14, 2.4, f + 1, 0) }],
  ['splat-m', { turns: 'still', frames: 8, fps: 0, draw: (_, f) => splat(30, 6, f + 11, f % 3) }],
  ['splat-g', { turns: 'still', frames: 6, fps: 0, draw: (_, f) => splat(52, 11, f + 31, 1 + (f % 3)) }],
  ['soot-g', { turns: 'still', frames: 3, fps: 0, draw: (_, f) => soot(110, f + 1) }],
  ['soot-m', { turns: 'still', frames: 3, fps: 0, draw: (_, f) => soot(58, f + 5) }],
]);
void TAU;
