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

// ---------- estilhaços: a armadura do Cavaleiro e o sino da Carapaça ----------
const HARD = {
  aco: mat(0x545b6a, { spec: 0.6, gloss: 13, hard: true, shadow: 0x120a20, light: 0xe8f0ff }),
  aco2: mat(0x363c4a, { spec: 0.45, gloss: 12, hard: true, shadow: 0x0e0818 }),
  ferrugem: mat(0x693524, { spec: 0.12, shadow: 0x1c0a18 }),
  osso: BONE.osso,
  oco: BONE.oco,
  bronze: mat(0x9a7444, { spec: 0.6, gloss: 11, hard: true, shadow: 0x241428, light: 0xffe6b0 }),
  zinabre: mat(0x4f9c8c, { spec: 0.25, shadow: 0x0e2838, light: 0xc8fff0 }),
  madeira: mat(0x5c4634, { shadow: 0x1a1020 }),
  coral: mat(0xb8483c, { shadow: 0x34102c, light: 0xffc0a0 }),
};
/** Manchas de ferrugem (ou de zinabre) espalhadas na chapa */
const gasto = (cor, corte, semente) => (p) => (wobble(p[0] * 0.34 + semente, p[1] * 0.34, p[2] * 0.2 + semente) > corte ? cor : null);
/** Casca curva: um gomo de bola oca de raio `r`, cortado torto */
const casca = (g, r, semente) =>
  g
    .ball([0, r * 0.55, 0], [r, r, r])
    .ball([0, r * 0.55 + 1.5, 0], [r - 1.2, r - 1, r - 1.2], undefined, true)
    .box([0, r * 1.02, 0], [r * 2, r * 0.72, r * 2], 0.2, [0, 0, 6 + semente * 5], true)
    .box([r * 0.95, 0, 0], [r * 0.4, r * 2, r * 2], 0.2, [0, 0, 24 + semente * 9], true)
    .box([-r * 0.95, 0, 0], [r * 0.34, r * 2, r * 2], 0.2, [0, 0, -14 - semente * 11], true);
const chapa = (cor, borda, semente) => (m) => m.part(cor, { bump: [0.2, 0.4], paint: gasto(borda, 0.3, semente) }, (g) => casca(g, 11 - (semente % 3), semente % 4));
const SHARDS = {
  aco: {
    placa: chapa('aco', 'ferrugem', 1),
    lasca: chapa('aco2', 'ferrugem', 6),
    // o elmo coroado de espigões
    elmo: (m) => {
      m.part('aco', { k: 1, bump: [0.2, 0.4], paint: gasto('ferrugem', 0.34, 3) }, (g) => g.ball([0, 0, 0], [6.4, 6.8, 6]).box([3.4, 4.6, 0], [3.4, 2.4, 3], 0.8));
      m.part('oco', {}, (g) => g.box([5.4, -0.4, 1.4], [1.6, 0.9, 3.6], 0.3));
      for (const k of range(5)) m.part('osso', {}, (g) => g.cone([-4 + k * 2.2, -5.6, 1.6 - (k % 2) * 3], [-7 + k * 3.4, -11.6 - (k % 2) * 1.6, 2 - (k % 2) * 4], 1.1, 0.25));
    },
    ombreira: (m) => {
      for (const k of range(3)) m.part(k === 1 ? 'aco2' : 'aco', { bump: [0.2, 0.4], paint: gasto('ferrugem', 0.32, k) }, (g) => g.ball([0, k * 3.4 - 2, k * 0.8], [8.6 - k, 4.6 - k * 0.5, 6 - k * 0.6]));
      m.part('osso', {}, (g) => g.cone([-2, -5, 1], [-5, -12, 2], 1.5, 0.3).cone([2.4, -5, 1], [3, -11, 2], 1.4, 0.3));
    },
    espigao: (m) => m.part('osso', { bump: [0.2, 0.5] }, (g) => g.cone([-6, 0, 0], [0, -0.8, 0], 2, 1.5).cone([0, -0.8, 0], [7.4, 1, 0], 1.5, 0.25)),
  },
  bronze: {
    caco: chapa('bronze', 'zinabre', 4),
    lasca: chapa('zinabre', 'bronze', 9),
    // pedaço grosso da beira
    beira: (m) =>
      m.part('bronze', { k: 1, bump: [0.2, 0.4], paint: gasto('zinabre', 0.05, 2) }, (g) => {
        for (const k of range(6)) {
          const a = -0.9 + k * 0.3;
          g.cone([cos(a) * 20 - 18, sin(a) * 20, 0], [cos(a + 0.3) * 20 - 18, sin(a + 0.3) * 20, 0], 2.7, 2.7);
        }
        g.box([-4, 0, 0], [3.6, 8.4, 1], 0.4);
      }),
    // a coroa de alças, com o resto da travessa
    alca: (m) => {
      m.part('bronze', { k: 0.8, paint: gasto('zinabre', 0.1, 7) }, (g) => g.ball([0, 3, 0], [6.4, 2.6, 6]).ring([0, -1.6, 0], [0, 0, 1], 4, 1.5).ring([0, -1, 0], [1, 0, 0.2], 4, 1.5));
      m.part('madeira', { bump: [0.4, 0.5] }, (g) => g.box([0, -5, 0], [8.4, 1.8, 2], 0.5, [0, 0, 8]));
    },
    coral: (m) =>
      m.part('coral', { k: 0.6, bump: [0.4, 0.6] }, (g) =>
        g.cone([-5, 3, 0], [0, 0, 0], 1.7, 1.4).cone([0, 0, 0], [5, -5, 1], 1.4, 0.7).cone([0, 0, 0], [6.4, 1.8, 0], 1.3, 0.6).cone([2.8, -2.8, 0.6], [2.4, -7, 0], 0.9, 0.5),
      ),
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
  ...Object.entries(SHARDS).flatMap(([kind, pieces]) =>
    Object.entries(pieces).map(([name, build]) => [`gib-${kind}-${name}`, { turns: 'still', frames: TURNS, fps: 0, draw: (_, f) => solid(46, (f / TURNS) * 360, HARD, build, { style: { inner: 1 } }) }]),
  ),
  ['splat-p', { turns: 'still', frames: 8, fps: 0, draw: (_, f) => splat(14, 2.4, f + 1, 0) }],
  ['splat-m', { turns: 'still', frames: 8, fps: 0, draw: (_, f) => splat(30, 6, f + 11, f % 3) }],
  ['splat-g', { turns: 'still', frames: 6, fps: 0, draw: (_, f) => splat(52, 11, f + 31, 1 + (f % 3)) }],
  ['soot-g', { turns: 'still', frames: 3, fps: 0, draw: (_, f) => soot(110, f + 1) }],
  ['soot-m', { turns: 'still', frames: 3, fps: 0, draw: (_, f) => soot(58, f + 5) }],
]);
void TAU;
