// Objetos das cavernas: cogumelos que brilham, estalagmites, a cabeça do gigante e o que sobrou de uma expedição.
import { model, noise3, rotM } from '../sculpt.mjs';
import { hash as H } from './noise.mjs';

/** Moita de cogumelos luminosos; `size` = 1 (joelho) a 3 (maior que uma pessoa) */
function mushrooms(n = 5, seed = 1, size = 1) {
  const m = model();
  const w = Math.round(30 + 26 * size);
  const h = Math.round(14 + 30 * size);
  const [cx, y1] = [w / 2, h - 2];
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n - 0.5;
    const tall = (9 + H(i, seed) * 17 - Math.abs(k) * 9) * size;
    const [x, z] = [cx + k * (w - 16 - 6 * size), (H(i, seed + 1) - 0.5) * 9 * size];
    const [tx, r] = [x + (H(i, seed + 2) - 0.5) * 7 * size, (3.2 + H(i, seed + 3) * 2.6) * size];
    const top = y1 - tall;
    const fat = 0.8 + 0.5 * size;
    m.part('caule', { k: 1, bump: [0.3, 0.5] }, (g) =>
      g
        .cone([x, y1, z], [(x + tx) / 2 + 0.6, y1 - tall * 0.55, z], fat * 1.25, fat)
        .cone([(x + tx) / 2 + 0.6, y1 - tall * 0.55, z], [tx, top + 1, z], fat, fat * 0.85),
    );
    m.push(rotM(6, 0, (tx - x) * 2.4), [tx, top, z]);
    m.part('esporo', { bump: [0.3, 0.8] }, (g) => g.cyl([0, r * 0.28, 0], [0, r * 0.06, 0], r * 0.84, 0.4));
    m.part(
      'chapeu',
      { k: 0.6, bump: [0.25, 0.4], paint: (p) => (noise3(p[0] * 0.5 + i * 7, p[1] * 0.5, p[2] * 0.5) > 0.72 ? 'esporo' : null) },
      (g) => g.ball([0, 0, 0], [r, r * 0.72, r]).box([0, r, 0], [r * 2, r, r * 2], 0, undefined, true),
    );
    m.pop();
  }
  return { w, h, ox: cx, oy: y1 + 1, m };
}

/** Estalagmites no chão */
function stalagmite(n = 3, seed = 1, tall = 24) {
  const m = model();
  const w = 20 + n * 9;
  const y1 = tall + 6;
  const damp = (p) => (noise3(p[0] * 0.2 + seed, p[1] * 0.1, p[2] * 0.2) > 0.6 ? 'pedraUmida' : null);
  for (let i = 0; i < n; i++) {
    const x = w / 2 + ((i + 0.5) / n - 0.5) * (w - 16);
    const h = tall * (0.45 + 0.55 * H(i, seed)) * (1 - Math.abs((i + 0.5) / n - 0.5) * 0.7);
    const r = 3 + h * 0.13;
    m.part('pedraClara', { k: 1.4, bump: [0.7, 0.35], paint: damp }, (g) =>
      g
        .cone([x, y1, 0], [x + 1, y1 - h * 0.55, 0], r, r * 0.55)
        .cone([x + 1, y1 - h * 0.55, 0], [x + 0.4, y1 - h, 0], r * 0.55, 0.7)
        .ball([x, y1, 0], [r * 1.5, 2, r * 1.3]),
    );
  }
  return { w, h: y1 + 2, ox: w / 2, oy: y1 + 1, m };
}

/** Pontos repartidos por uma linha quebrada em 3D: [[x, y, z], ...] → `n` pontos */
function along(path, n) {
  const legs = path.slice(1).map((p, i) => Math.hypot(...p.map((v, k) => v - path[i][k])));
  const total = legs.reduce((a, v) => a + v, 0);
  return Array.from({ length: n }, (_, i) => {
    let [d, k] = [((i + 0.5) / n) * total, 0];
    while (k < legs.length - 1 && d > legs[k]) d -= legs[k++];
    return path[k].map((v, j) => v + ((path[k + 1][j] - v) * d) / legs[k]);
  });
}
/** Cabeça do gigante, meio enterrada, com a mandíbula caída; olha para a esquerda */
function titanSkull(seed = 1, size = 1) {
  const m = model();
  const k = (...v) => v.map((n) => n * size);
  const r = 42;
  const [cx, cy, y1] = k(94, 68, 134);
  const old = (p) => {
    const n = noise3((p[0] * 0.07) / size + seed, (p[1] * 0.05) / size, (p[2] * 0.07) / size);
    if (n > 0.7 && p[1] > cy - 6) return 'pedraUmida';
    return n < 0.24 ? 'musgo' : null;
  };
  const bone = { k: 6 * size, bump: [1.2, 0.2 / size], paint: old };
  m.push(rotM(0, 34, -6), [cx, cy, 0]);
  // Crânio baixo e comprido, testa em viseira, maçã do rosto e focinho; órbitas, têmporas e nariz cavados
  m.part('ossada', bone, (g) =>
    g
      .ball(k(14, -10, 0), k(r, r * 0.86, r * 0.78))
      .ball(k(-14, -16, 0), k(27, 14, 27))
      .cone(k(-30, -8, -20), k(-30, -8, 20), 7 * size, 7 * size)
      .cone(k(-30, 16, 24), k(10, 14, 33), 5.4 * size, 4.6 * size)
      .cone(k(-30, 16, -24), k(10, 14, -33), 5.4 * size, 4.6 * size)
      .ball(k(-34, 22, 0), k(19, 14, 18))
      .cone(k(4, 27, 21), k(-34, 29, 17), 5 * size, 5.4 * size)
      .cone(k(-34, 29, 17), k(-48, 28, 5), 5.4 * size, 5 * size)
      .cone(k(-48, 28, 5), k(-46, 28, -12), 5 * size, 5 * size)
      .ball(k(-36, 5, 15), k(14, 11.5, 11.5), undefined, true)
      .ball(k(-36, 5, -15), k(14, 11.5, 11.5), undefined, true)
      .ball(k(2, 6, 35), k(17, 12, 7), undefined, true)
      .ball(k(-52, 17, 0), k(9, 10, 6), undefined, true),
  );
  m.part('breu', {}, (g) => g.ball(k(-22, 4, 0), k(16, 13, 24)).ball(k(-38, 18, 0), k(12, 9, 6)));
  along(
    [
      [2, 29, 22],
      [-34, 31, 19],
      [-50, 30, 6],
      [-49, 30, -8],
    ],
    13,
  ).forEach((p, i) => {
    if (i !== 8 && i !== 3)
      m.part('ossada', { bump: [0.4, 0.3] }, (g) => g.cone(k(...p), k(p[0], p[1] + 7 + H(i, seed) * 3, p[2]), 2.6 * size, 1.5 * size));
  });
  m.pop();
  // Mandíbula caída no chão
  m.push(rotM(0, 34, 5), [cx - 6 * size, y1 - 12 * size, 0]);
  m.part('ossada', { ...bone, k: 4 * size }, (g) => {
    for (const s of [-1, 1])
      g.cone(k(32, -22, s * 27), k(24, 1, s * 25), 4.6 * size, 6.4 * size).cone(k(24, 1, s * 25), k(-24, 4, s * 14), 6.4 * size, 5.6 * size);
    g.cone(k(-24, 4, -14), k(-31, 4, 0), 5.6 * size, 6 * size).cone(k(-31, 4, 0), k(-24, 4, 14), 6 * size, 5.6 * size);
  });
  along(
    [
      [16, 0, 25],
      [-22, 2, 15],
      [-32, 2, 3],
      [-31, 2, -8],
    ],
    12,
  ).forEach((p, i) => {
    if (i !== 4 && i !== 9)
      m.part('ossada', { bump: [0.4, 0.3] }, (g) => g.cone(k(...p), k(p[0], p[1] - 9 - H(i, seed + 4) * 3, p[2]), 2.5 * size, 1.4 * size));
  });
  m.pop();
  return { w: Math.round(160 * size), h: Math.round(y1) + 4, ox: Math.round(80 * size), oy: Math.round(y1) + 1, m };
}

/** O que sobrou da expedição: mochila, manta enrolada e picareta */
function camp(seed = 1) {
  const m = model();
  const y1 = 32;
  const worn = (p) => (noise3(p[0] * 0.3 + seed, p[1] * 0.3, p[2] * 0.3) > 0.62 ? 'madeira2' : null);
  m.part('couro', { k: 2, bump: [0.5, 0.4], paint: worn }, (g) =>
    g
      .box([20, y1 - 9, 0], [8, 9, 6], 3)
      .ball([20, y1 - 18, 0], [8, 4, 6])
      .box([20, y1 - 6, 7], [5, 4, 2], 1.4),
  );
  m.part('latao', {}, (g) => g.box([20, y1 - 12, 7.4], [1.2, 1.4, 0.8], 0.3));
  m.part('pano', { k: 1, bump: [0.4, 0.5] }, (g) => g.cyl([31, y1 - 5, 4], [52, y1 - 5, 0], 5, 1.4));
  m.part('corda', {}, (g) => g.ring([36, y1 - 5, 3.2], [1, 0, -0.2], 5.2, 0.8).ring([47, y1 - 5, 1], [1, 0, -0.2], 5.2, 0.8));
  m.part('madeira', { bump: [0.3, 0.4] }, (g) => g.cone([6, y1 - 1, 5], [15, y1 - 27, -2], 1.3, 1.2));
  m.part('ferro', { k: 0.6 }, (g) => g.cone([15, y1 - 27, -2], [5, y1 - 28, 2], 1.8, 0.5).cone([15, y1 - 27, -2], [24, y1 - 22, -4], 1.8, 0.5));
  return { w: 58, h: y1 + 2, ox: 29, oy: y1 + 1, m };
}

export const CAVE_PROPS = { mushrooms, stalagmite, titanSkull, camp };
