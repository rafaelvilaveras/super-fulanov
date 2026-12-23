// Objetos das Cisternas Profundas (Ato 2), no mesmo formato de props.mjs: as cabeças de pedra que servem de base às
// colunas, tambores de colunas caídas e as lamparinas de barro que boiam na água.
import { model, noise3, rotM } from '../sculpt.mjs';
import { hash as H } from './noise.mjs';

const TAU = Math.PI * 2;
/** Mármore velho: manchas de umidade e limo */
const marble = (seed, k = 1.4, green = 0.27) => ({
  k,
  bump: [1.3, 0.16],
  paint: (p) => {
    const n = noise3(p[0] * 0.06 + seed, p[1] * 0.05, p[2] * 0.06);
    return n < green ? 'limo' : n > 0.68 ? 'pedraUmida' : null;
  },
});

/**
 * Cabeça de colosso adormecido, com ondas no lugar da barba e do cabelo: `pose` 0 = de pé, 1 = deitada de lado, 2 = de
 * cabeça para baixo. De pé ou invertida, sustenta uma coluna em cima (o plinto é parte dela).
 */
function colossus(pose = 0, seed = 1) {
  const m = model();
  const [cx, y1] = [66, 124];
  const S = marble(seed, 4);
  m.push(rotM(4, pose === 1 ? 24 : -20, [0, 88, 180][pose]), [cx + (pose === 1 ? 2 : 0), y1 - (pose === 1 ? 45 : 54), 0]);
  // Crânio, maçãs, queixo; órbitas e têmporas cavadas
  m.part('pedraClara', S, (g) =>
    g
      .ball([0, -8, 0], [35, 42, 33])
      .ball([0, 20, 6], [25, 24, 24])
      .ball([-15, 8, 20], [11, 10, 9])
      .ball([15, 8, 20], [11, 10, 9])
      .ball([0, 39, 17], [11, 8, 9])
      .ball([-14, -5, 32], [11, 7, 7], undefined, true)
      .ball([14, -5, 32], [11, 7, 7], undefined, true),
  );
  // Testa franzida, nariz largo e gasto, pálpebras fechadas
  m.part('pedraClara', marble(seed, 2.4), (g) => {
    for (const s of [-1, 1]) g.cone([s * 3, -13, 33], [s * 25, -16, 23], 4.4, 3.2);
    g.cone([0, -13, 32], [0, 8, 40], 4, 6.4).ball([-6, 9, 35], [4, 3.6, 4]).ball([6, 9, 35], [4, 3.6, 4]);
  });
  m.part('pedraClara', marble(seed + 2, 1), (g) => {
    for (const s of [-1, 1]) g.ball([s * 14, -3, 27], [8.6, 6, 5]);
  });
  m.part('breu', {}, (g) => {
    for (const s of [-1, 1]) g.cone([s * 7, 0.6, 32], [s * 14, 2.4, 32.4], 0.7, 0.8).cone([s * 14, 2.4, 32.4], [s * 21, 0, 28.6], 0.8, 0.6);
  });
  // Boca entreaberta, de quem dorme (ou se afogou)
  m.part('breu', {}, (g) => g.ball([0, 21.4, 30], [9.4, 1.8, 3]));
  m.part('pedraClara', marble(seed, 1.4), (g) =>
    g
      .cone([-9, 21, 27], [0, 17.8, 32], 1.8, 2.6)
      .cone([0, 17.8, 32], [9, 21, 27], 2.6, 1.8)
      .cone([-8, 22.6, 27], [8, 22.6, 27], 2.2, 2.2)
      .ball([0, 25, 29], [7, 3, 3.6]),
  );
  // Cabelo e barba em cristas de onda, com as pontas enroladas
  for (let i = 0; i < 13; i++) {
    const a = -Math.PI * 0.96 + (i / 12) * Math.PI * 0.92;
    const [x, y] = [Math.cos(a) * 34, -10 + Math.sin(a) * 40];
    m.part('pedra', marble(seed + i, 2), (g) => {
      g.cone([x * 0.8, y * 0.86, 20], [x * 1.12, y * 1.02, 7], 6.4, 7.4).cone([x * 1.12, y * 1.02, 7], [x * 1.22, y * 0.98 + 8, 0], 7.4, 5);
      g.ring([x * 0.92, y * 0.92, 21], [0, 0.2, 1], 4.4, 1.7);
    });
  }
  for (let i = 0; i < 9; i++) {
    const t = i / 8 - 0.5;
    const x = t * 54;
    const y = 38 - Math.abs(t) * 34;
    const z = 21 - Math.abs(t) * 26;
    const drop = 15 + H(i, seed, 4) * 7 - Math.abs(t) * 6;
    m.part('pedra', marble(seed + i * 3, 2), (g) => {
      g.cone([x * 0.9, y - 6, z + 2], [x, y + drop * 0.5, z + 4], 5, 5.4).cone(
        [x, y + drop * 0.5, z + 4],
        [x + (t < 0 ? -4 : 4), y + drop, z],
        5.4,
        3,
      );
      g.ring([x + (t < 0 ? -2 : 2), y + drop * 0.8, z + 5], [0, 0, 1], 3.6, 1.5);
    });
  }
  m.pop();
  // Plinto por cima, onde a coluna se apoia (a que está deitada rolou de baixo da sua)
  if (pose !== 1) m.part('pedraClara', marble(seed + 9, 1, 0.2), (g) => g.box([cx, 6, 0], [31, 5, 25], 1).box([cx, 13, 0], [27, 3.4, 22], 2));
  return { w: 134, h: y1 + 2, ox: cx, oy: y1 - 1, m };
}

/** Tambores de uma coluna caída, enfileirados no chão; `n` = quantos, com o capitel na ponta se `cap` */
function drums(n = 3, seed = 1, cap = true) {
  const m = model();
  const r = 15;
  const w = n * 34 + (cap ? 46 : 14);
  const y1 = 46;
  let x = 8;
  for (let i = 0; i < n; i++) {
    const long = 24 + H(i, 1, seed) * 6;
    const [tilt, turn] = [(H(i, 2, seed) - 0.5) * 9, (H(i, 3, seed) - 0.5) * 24];
    m.push(rotM(0, turn, tilt), [x + long / 2, y1 - r - 1, (H(i, 4, seed) - 0.5) * 8]);
    m.part('pedraClara', marble(seed + i, 1), (g) => {
      g.cyl([-long / 2, 0, 0], [long / 2, 0, 0], r, 1.4);
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * TAU;
        g.cone(
          [-long / 2, Math.cos(a) * (r + 0.8), Math.sin(a) * (r + 0.8)],
          [long / 2, Math.cos(a) * (r + 0.8), Math.sin(a) * (r + 0.8)],
          1.5,
          1.5,
          true,
        );
      }
      g.ball([long * (H(i, 5, seed) - 0.5), -r, 6], [6, 4, 6], undefined, true);
    });
    m.pop();
    x += long + 3 + H(i, 6, seed) * 6;
  }
  if (cap) {
    m.push(rotM(8, -20, 74 + H(1, 7, seed) * 18), [x + 19, y1 - 21, 2]);
    m.part('pedraClara', marble(seed + 8, 2), (g) => g.cone([0, 12, 0], [0, -8, 0], 13, 20).box([0, -13, 0], [22, 4.4, 20], 1.2));
    m.part('pedra', marble(seed + 7, 1.4), (g) => {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        g.cone([Math.cos(a) * 14, 8, Math.sin(a) * 14], [Math.cos(a) * 22, -6, Math.sin(a) * 22], 4, 3).ball(
          [Math.cos(a) * 24, -6, Math.sin(a) * 24],
          [3.4, 3, 3.4],
        );
      }
    });
    m.pop();
  }
  return { w, h: y1 + 2, ox: Math.round(w / 2), oy: y1, m };
}

/** Lamparinas de barro que boiam, com um palmo de chama: promessas aos afogados */
function lampBowls(n = 3, seed = 1) {
  const m = model();
  const [w, y1] = [n * 22 + 8, 24];
  const fire = [];
  for (let i = 0; i < n; i++) {
    const x = 15 + i * 22 + (H(i, 1, seed) - 0.5) * 7;
    const z = (H(i, 2, seed) - 0.5) * 12;
    const r = 6 + H(i, 3, seed) * 2.4;
    m.push(rotM(14, 0, (H(i, 4, seed) - 0.5) * 9), [x, y1 - 5, z]);
    m.part(i % 3 === 1 ? 'barroClaro' : 'barro', { k: 1, bump: [0.4, 0.3] }, (g) =>
      g.ball([0, 0, 0], [r, 5.6, r]).box([0, -7, 0], [r + 2, 4.4, r + 2], 0, undefined, true),
    );
    m.part('barro', { bump: [0.3, 0.3] }, (g) => g.ring([0, -2.2, 0], [0, 1, 0], r - 0.4, 1));
    m.part('cera', {}, (g) => g.cyl([0, 0, 0], [0, -5, 0], 2.2, 0.6));
    m.pop();
    m.spot([x, y1 - 10.6, z], 0x3a2018, { glow: false });
    fire.push([Math.round(x), y1 - 11]);
  }
  return { w, h: y1 + 2, ox: Math.round(w / 2), oy: y1, m, fire };
}

export const CISTERN_PROPS = { colossus, drums, lampBowls };
