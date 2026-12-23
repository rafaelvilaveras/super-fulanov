// Chicote de Maré (Ato 2, tecla 1): versão A "Espinha de enguia" (escolha do usuário entre 3, 2026-12-09).
// Vértebras amarradas por tendão. Mk II: discos acesos entre os ossos e barbatana farpada.
// Mk III: espinha negra com veias elétricas e cabeça de enguia na ponta.
// Aqui saem o cabo (a arma na mão: magic.mjs enche de volume) e os pedaços do golpe, um desenho por ângulo, no formato
// de shots.mjs: quadro 0 grosso, 1 médio, 2 fino e 3 a ponta. Quem monta o golpe é src/entities/WhipLash.ts.
import { mat } from './develop.mjs';
import { solid } from './glow.mjs';

const TIERS = [
  {
    osso: mat(0xd2c3a0, { spec: 0.25, gloss: 10, bias: 0.05 }),
    tendao: mat(0x8a5044, { spec: 0.5, gloss: 12 }),
    fio: mat(0x9aaab2, { spec: 0.6, gloss: 12, bias: 0.04 }),
    luz: mat(0x7ff0e0, { glow: true }),
  },
  {
    osso: mat(0xe0d4ac, { spec: 0.3, gloss: 10, bias: 0.05 }),
    tendao: mat(0x2f7c80, { spec: 0.6, gloss: 12 }),
    fio: mat(0x4ab4bc, { spec: 0.7, gloss: 12, bias: 0.05 }),
    luz: mat(0x9af6ea, { glow: true }),
  },
  {
    osso: mat(0x4a4458, { spec: 0.8, gloss: 14, bias: 0.05 }),
    tendao: mat(0x245060, { spec: 0.6, gloss: 12 }),
    fio: mat(0x3a6a84, { spec: 0.9, gloss: 14, bias: 0.05 }),
    luz: mat(0x7ff0e0, { glow: true }),
  },
];
const SIZE = 42;

/** Vértebra com as apófises para trás; `k` = grossura (a corrente afina até a ponta) */
const vertebra = (t, k) => (m) => {
  m.part('tendao', {}, (g) => g.cyl([-5, 0, 0], [5, 0, 0], 0.95 * k + 0.25, 0.3));
  m.part('osso', { k: 0.5 }, (g) => {
    g.ball([0, 0, 0], [2.3 * k + 0.3, 2.8 * k, 2.8 * k]);
    for (const s of [-1, 1]) g.cone([0, s * 1.8 * k, 0], [-2 * k, s * 6 * k, 0.4], 1.15 * k, 0.4);
    if (k > 0.7) g.cone([-0.4, 0, 2 * k], [-1.6, 0.4, 4.2 * k], 0.9 * k, 0.4);
  });
  if (t) m.part('luz', {}, (g) => g.ball([3, 0, 0], [0.8, 1.5 * k, 1.5 * k]));
  if (t === 2) m.part('luz', {}, (g) => g.box([0, -0.2, 2.6 * k], [2.4, 0.45, 0.5], 0.2));
};

/** Ponta: gancho de barbatana (Mk I), farpado e aceso (Mk II) ou a cabeça da enguia de boca aberta (Mk III) */
const tip = (t) => (m) => {
  m.part('tendao', {}, (g) => g.cone([-4, 0, 0], [6, 0, 0], 1, 0.8));
  if (t < 2) {
    m.part('osso', { k: 0.5 }, (g) => g.ball([0, 0, 0], [2, 1.8, 1.8]).cone([5, 0, 0], [8, -0.6, 0], 1.5, 1.2));
    m.part('fio', { k: 0.6 }, (g) => {
      g.cone([7, -0.4, 0], [13, -1.6, 0], 1.4, 1).cone([13, -1.6, 0], [15.6, -5.6, 0], 1, 0.3);
      if (t) g.cone([8, 0.4, 0], [5, 4.6, 0.6], 0.9, 0.3).cone([10.6, 0, 0], [9.6, 4.6, 0.4], 0.8, 0.3);
      else g.cone([8, 0.2, 0], [6, 3.4, 0.4], 0.8, 0.3);
    });
    if (t) for (const [x, y] of [[4, 0], [11, -1.2], [14.8, -4.4]]) m.part('luz', {}, (g) => g.ball([x, y, 1.6], 0.95));
    return;
  }
  m.part('fio', { k: 1, bump: [0.2, 0.7] }, (g) => {
    g.cone([1, 0, 0], [7, -0.4, 0], 1.8, 3.1).ball([8.4, -0.8, 0], [3.6, 2.8, 3]);
    g.cone([10, -1.8, 0], [15.6, -3.4, 0], 1.6, 0.8).cone([9.4, 1.4, 0], [14.6, 3.8, 0], 1.3, 0.6);
    g.cone([4, -2.4, 0], [0, -5.6, 0], 1, 0.3);
  });
  m.part('osso', {}, (g) => {
    for (const [x, y, s] of [[12, -1.2, 1], [14, -2, 1], [11.6, 1.4, -1], [13.4, 2.4, -1]]) g.cone([x, y, 1], [x + 0.5, y + s * 1.7, 1], 0.5, 0.2);
  });
  m.part('luz', {}, (g) => g.ball([9.2, -2, 2.6], 1).box([3, -0.2, 2.6], [3, 0.45, 0.5], 0.2));
};

/** Pedaços por nível: whip, whip-mk2, whip-mk3 */
export const WHIP_PARTS = Object.fromEntries(
  TIERS.map((mats, t) => {
    const builds = [...[1, 0.8, 0.62].map((k) => vertebra(t, k)), tip(t)];
    return [`whip${t ? `-mk${t + 1}` : ''}`, { turns: 'aim', frames: builds.length, fps: 0, draw: (ang, f) => solid(SIZE, ang, mats, builds[f]) }];
  }),
);

const GLOW = 0x7ff0e0;
/** Desenho do cabo no nível t (recebe o pincel do magic.mjs) */
export const whipHandle = (t) => (p) => {
  p.limb([-6, -1], [5, -1], 1.1, 'grip');
  for (const x of [-3, 0, 3]) p.limb([x, -2.2], [x, 0.2], 0.5, 'sinew');
  p.blob(-7, -1, 2.2, 1.9, 'bone'); // crânio no pomo
  p.dot(-7.5, -1.5, t ? GLOW : 0x141016);
  p.blob(6, -1, 1.6, 1.6, 'bone');
  // ponta enrolada pendurada
  let prev = [7, -1];
  for (let i = 1; i <= 5; i++) {
    const pt = [7 + i * 1.4, -1 + i * 1.3];
    p.limb(prev, pt, 0.45, 'sinew');
    p.blob(pt[0], pt[1], 0.9, 0.8, 'bone');
    prev = pt;
  }
  if (t === 2) p.dot(prev[0], prev[1], GLOW);
};
