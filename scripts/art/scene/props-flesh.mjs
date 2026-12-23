// Objetos da carne (Covil, Fenda): ovos acesos, casulos pendurados, tentáculos que brotam do chão e postas de carne.
import { model, noise3, rotM } from '../sculpt.mjs';
import { hash as H } from './noise.mjs';

/** Ninhada: ovos translúcidos com a cria acesa por dentro; `hatched` = quantos já se abriram */
function eggs(n = 5, seed = 1, { size = 1, hatched = 1 } = {}) {
  const m = model();
  const w = Math.round((26 + n * 9) * size);
  const y1 = Math.round(38 * size);
  const cx = w / 2;
  m.part('gengiva', { k: 3, bump: [0.8, 0.3] }, (g) => {
    g.ball([cx, y1, 0], [w * 0.42, 4 * size, 10 * size]);
    for (let i = 0; i < n + 2; i++) g.ball([cx + (H(i, seed + 30) - 0.5) * w * 0.8, y1 - 1, 6 * size], [5 * size, 3 * size, 4 * size]);
  });
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n - 0.5;
    const s = size * (0.72 + 0.5 * H(i, seed) - Math.abs(k) * 0.4);
    const [x, z] = [cx + k * (w - 20 * size), (H(i, seed + 1) - 0.5) * 12 * size];
    const [rx, ry] = [6.4 * s, 9.6 * s];
    const y = y1 - ry * 0.9;
    const open = i >= n - hatched;
    const lit = (p) => {
      const [u, v] = [(p[0] - x) / rx, (p[1] - y) / ry];
      const vein = Math.abs(noise3(p[0] * 0.2 + i * 9, p[1] * 0.2, p[2] * 0.2 + seed) - 0.5) < 0.035;
      if (vein) return 'veia';
      return Math.hypot(u * 1.25 + 0.1, (v - 0.12) * 1.15) < 0.62 + 0.24 * noise3(p[0] * 0.3, p[1] * 0.3, seed) ? 'ovoAceso' : null;
    };
    m.push(rotM(0, 0, k * 26 + (H(i, seed + 2) - 0.5) * 16), [x, y, z]);
    const body = (g) => g.ball([0, 0, 0], [rx, ry, rx]);
    if (open) {
      m.part('ovo', { k: 0.6, bump: [0.3, 0.4] }, (g) => body(g).ball([0, -ry * 0.72, rx * 0.3], [rx * 0.8, ry * 0.5, rx * 1.2], undefined, true));
      m.part('breu', {}, (g) => g.ball([0, -ry * 0.2, 0], [rx * 0.76, ry * 0.42, rx * 0.8]));
      for (const a of [-1, 0.2, 1])
        m.part('tendao', { k: 0.5 }, (g) =>
          g.cone([a * rx * 0.74, -ry * 0.44, 1], [a * rx * 1.35, -ry * (1.05 - Math.abs(a) * 0.2), 2], 1.3 * s, 0.5),
        );
    } else m.part('ovo', { k: 0.6, bump: [0.3, 0.4], paint: (p) => lit(p) }, (g) => body(g));
    m.pop();
  }
  return { w, h: y1 + 3, ox: cx, oy: y1 + 1, m };
}

/** Casulo pendurado, com o crânio e a mão da vítima para fora; o apoio é em cima, onde o tendão o segura */
function cocoon(seed = 1, size = 1) {
  const m = model();
  const k = (...v) => v.map((n) => n * size);
  const [w, h] = [Math.round(46 * size), Math.round(92 * size)];
  const cx = w / 2;
  const at = (x, y, z) => [cx + x * size, y * size, z * size];
  const wrap = (p) => {
    const s = noise3(p[0] * 0.09 + seed, (p[1] + p[0] * 0.5) * 0.24, p[2] * 0.12);
    return s > 0.68 ? 'tendao' : s < 0.24 ? 'carneEscura' : null;
  };
  m.part('gengiva', { k: 5 * size, bump: [0.9, 0.24], paint: wrap }, (g) =>
    g
      .cone(at(0, 0, 0), at(0, 16, 0), 2 * size, 4 * size)
      .ball(at(0, 32, 0), k(12.5, 17, 11))
      .ball(at(1, 58, 0), k(10.5, 21, 9.5))
      .cone(at(1, 74, 0), at(0, 84, 0), 5 * size, 1.4 * size),
  );
  // Cintas de tendão que apertam o embrulho
  for (let i = 0; i < 5; i++) {
    const y = 22 + i * 11 + (H(i, seed) - 0.5) * 5;
    const r = 12.4 - Math.abs(y - 34) * 0.11;
    m.part('tendao', { bump: [0.3, 0.4] }, (g) => g.ring(at(0.5, y, 0), [0.24 * (H(i, seed + 1) - 0.5) * 3, 1, 0.1], r * size, 1.1 * size));
  }
  // Rosto que ficou de fora: crânio de boca aberta
  m.part('osso', { k: 1.2 * size, bump: [0.3, 0.5] }, (g) =>
    g
      .ball(at(-3, 27, 9), k(6, 6.6, 5.4))
      .box(at(-3, 34.6, 10.6), k(3.4, 1.7, 2.6), 0.8)
      .ball(at(-5.4, 27.4, 14.4), k(1.8, 2, 2), undefined, true)
      .ball(at(-0.6, 27.4, 14.4), k(1.8, 2, 2), undefined, true),
  );
  m.part('breu', {}, (g) =>
    g
      .ball(at(-5.2, 27.4, 12), k(1.7, 1.9, 1.4))
      .ball(at(-0.8, 27.4, 12), k(1.7, 1.9, 1.4))
      .ball(at(-3, 32.6, 12), k(2, 1, 1.4)),
  );
  // Braço pendente
  m.part('osso', { k: 0.5 }, (g) => {
    g.cone(at(9, 46, 6), at(13, 57, 8), 1.5 * size, 1.1 * size);
    for (const f of [-1.6, 0, 1.6]) g.cone(at(13, 57, 8), at(13.4 + f, 63 - Math.abs(f) * 0.8, 8), 0.8 * size, 0.6 * size);
  });
  for (const x of [-6, 4])
    m.part('muco', {}, (g) => g.cone(at(x, 76, 2), at(x, 86 + x * 0.4, 2), 0.9 * size, 0.6).ball(at(x, 87 + x * 0.4, 2), k(1.4, 1.9, 1.4)));
  return { w, h, ox: cx, oy: 0, m };
}

/** Tentáculos finos que brotam do chão e se curvam */
function feelers(n = 5, seed = 1, tall = 26) {
  const m = model();
  const w = 22 + n * 9;
  const y1 = Math.round(tall * 1.15) + 4;
  m.part('gengiva', { k: 2, bump: [0.5, 0.4] }, (g) => g.ball([w / 2, y1, 0], [w * 0.36, 2.4, 6]));
  for (let i = 0; i < n; i++) {
    const long = tall * (0.5 + 0.6 * H(i, seed));
    const lean = (H(i, seed + 1) - 0.5) * 2;
    let [x, y] = [w / 2 + ((i + 0.5) / n - 0.5) * (w - 18), y1];
    const z = (H(i, seed + 2) - 0.5) * 6;
    const r = 1.7 + long * 0.05;
    m.part(
      'gengiva',
      { k: 1, bump: [0.25, 0.7], paint: (p) => (noise3(p[0] * 0.5, p[1] * 0.4 + i * 5, p[2] * 0.5) > 0.66 ? 'tendao' : null) },
      (g) => {
        for (let k = 0; k < 6; k++) {
          const a = lean * (0.1 + k * 0.17) + Math.sin(k * 1.3 + i) * 0.2;
          const [nx, ny] = [x + (Math.sin(a) * long) / 6, y - (Math.cos(a) * long) / 6];
          g.cone([x, y, z], [nx, ny, z], r * (1 - k * 0.14), r * (1 - (k + 1) * 0.14));
          [x, y] = [nx, ny];
        }
      },
    );
    m.part('ovoAceso', {}, (g) => g.ball([x, y, z + 0.6], [r * 0.55 + 0.4, r * 0.55 + 0.4, r * 0.5 + 0.3]));
  }
  return { w, h: y1 + 3, ox: w / 2, oy: y1 + 1, m };
}

/** Monte de carne com ossos espetados */
function gristle(seed = 1, size = 1) {
  const m = model();
  const [w, y1] = [Math.round(58 * size), Math.round(26 * size)];
  const cx = w / 2;
  const marble = (p) => {
    const s = noise3(p[0] * 0.13 + seed, p[1] * 0.16, p[2] * 0.13);
    return s > 0.68 ? 'gordura' : s < 0.26 ? 'carneEscura' : null;
  };
  m.part('gengiva', { k: 4 * size, bump: [0.9, 0.24], paint: marble }, (g) => {
    for (let i = 0; i < 6; i++) {
      const u = (i + 0.5) / 6 - 0.5;
      const r = (7 + H(i, seed) * 5) * size * (1 - Math.abs(u) * 0.9);
      g.ball([cx + u * w * 0.8, y1 - r * 0.45, (H(i, seed + 1) - 0.5) * 8 * size], [r * 1.25, r, r]);
    }
  });
  for (let i = 0; i < 3; i++) {
    const x = cx + (H(i, seed + 2) - 0.5) * w * 0.6;
    const a = (H(i, seed + 3) - 0.5) * 1.6;
    const long = (13 + H(i, seed + 4) * 8) * size;
    m.part('osso', { k: 0.5, bump: [0.2, 0.5] }, (g) =>
      g
        .cone([x, y1 - 4 * size, 3], [x + Math.sin(a) * long, y1 - 4 * size - Math.cos(a) * long, 6], 1.8 * size, 1.2 * size)
        .ball([x + Math.sin(a) * long, y1 - 4 * size - Math.cos(a) * long, 6], 2.1 * size),
    );
  }
  return { w, h: y1 + 3, ox: cx, oy: y1 + 1, m };
}

export const FLESH_PROPS = { eggs, cocoon, feelers, gristle };
