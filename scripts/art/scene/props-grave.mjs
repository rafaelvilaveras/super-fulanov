// Objetos do cemitério e das criptas: lápides, anjo, poço, gradil, candelabro, capim e um monge que não saiu da mesa.
import { model, noise3, rotM } from '../sculpt.mjs';
import { hash as H } from './noise.mjs';

/** Pedra velha: úmida em faixas e com musgo embaixo */
const old =
  (seed, y1, wet = 0.6) =>
  (p) => {
    if (noise3(p[0] * 0.14 + seed * 3, p[1] * 0.12, p[2] * 0.14) > 0.7 - Math.max(0, p[1] - y1 + 14) * 0.02) return 'musgo';
    return noise3(p[0] * 0.1 + seed, p[1] * 0.06, p[2] * 0.1) > wet ? 'pedraUmida' : null;
  };
/** Monte de terra em volta do pé */
const mound = (m, cx, y1, half, seed) =>
  m.part('terra', { k: 3, bump: [0.8, 0.35], paint: (p) => (noise3(p[0] * 0.3 + seed, 0, p[2] * 0.3) > 0.5 ? 'musgo' : null) }, (g) =>
    g.ball([cx, y1 + 1, 0], [half, 3, 9]).ball([cx + half * 0.4, y1 + 1, 3], [half * 0.6, 2.4, 7]),
  );

/** Lápide; `kind`: 'round' (arco com caveira), 'cross' (cruz de pedra), 'slab' (partida) ou 'obelisk' */
function headstone(kind = 'round', seed = 1) {
  const m = model();
  const [cx, y1] = [24, 58];
  const P = { bump: [0.55, 0.3], paint: old(seed, y1) };
  m.push(rotM(0, (H(seed, 2) - 0.5) * 30, (H(seed, 3) - 0.5) * 13), [cx, y1, 0]);
  const words = (y, half) => m.part('junta', {}, (g) => g.box([0, y, 4], [half, 0.55, 0.5], 0.1));
  if (kind === 'round' || kind === 'slab') {
    m.part('pedraClara', P, (g) => g.box([0, -14, 0], [11.4, 16, 3.6], 1).cyl([0, -29, -3.2], [0, -29, 3.2], 11.4, 1));
    if (kind === 'slab') m.part('pedraClara', P, (g) => g.box([9, -40, 0], [16, 12, 9], 1, [0, 0, 24], true));
    m.part('pedraClara', { bump: [0.3, 0.4] }, (g) => g.ring([0, -29, 3.2], [0, 0, 1], 9, 0.9));
    if (kind === 'round') {
      m.part('pedraClara', { k: 0.8 }, (g) => g.ball([0, -30, 3.6], [3.8, 3.6, 2]).ball([0, -26.4, 3.6], [2.4, 2, 1.6]));
      for (const s of [-1, 1]) m.part('breu', {}, (g) => g.ball([s * 1.5, -29.6, 5.4], [1, 1.1, 0.8]));
    }
    [-19, -15, -11].forEach((y, i) => words(y, 6.4 - i * 1.4));
  } else if (kind === 'cross') {
    m.part('pedraClara', P, (g) => g.box([0, -4, 0], [10, 5, 6], 1).box([0, -11, 0], [7, 3, 4.4], 0.8));
    m.part('pedraClara', P, (g) => g.box([0, -30, 0], [2.7, 20, 2.4], 0.8).box([0, -36, 0], [11, 2.7, 2.2], 0.8));
    m.part('pedraClara', P, (g) => g.ring([0, -36, 0], [0, 0, 1], 7, 1.3));
  } else {
    m.part('pedraClara', P, (g) => g.box([0, -5, 0], [10, 6, 8], 1).box([0, -13, 0], [8, 3, 6.4], 0.7));
    for (let i = 0; i < 6; i++) m.part('pedraClara', P, (g) => g.box([0, -18 - i * 5.6, 0], [6 - i * 0.55, 3.2, 5 - i * 0.45], 0.5));
    m.part('pedraClara', P, (g) => g.cone([0, -48, 0], [0, -54, 0], 3.4, 0.5));
    words(-24, 3);
    words(-28, 3);
  }
  m.pop();
  mound(m, cx, y1, 17, seed);
  return { w: 48, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Anjo que chora: asas caídas e as mãos no rosto, sobre pedestal */
function angel(seed = 1) {
  const m = model();
  const [cx, y1] = [44, 140];
  const paint = old(seed, y1, 0.62);
  const P = { bump: [0.4, 0.28], paint };
  m.part('pedraClara', P, (g) =>
    g
      .box([cx, y1 - 5, 0], [23, 5, 16], 1)
      .box([cx, y1 - 15, 0], [18, 6, 13], 0.8)
      .box([cx, y1 - 22.4, 0], [20, 1.8, 15], 0.7),
  );
  m.push(rotM(0, 16, 0), [cx, y1 - 24, 0]);
  // Asas: fileiras de penas compridas, fechadas atrás do corpo
  for (const s of [-1, 1])
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 7; i++) {
        const [x, y] = [s * (9 + i * 1.7 + row * 1.5), -66 + i * 3.4 + row * 9];
        m.part('pedraClara', { k: 0.8, bump: [0.3, 0.4], paint }, (g) =>
          g.cone(
            [s * (6 + i * 0.9), -64 + i * 2 + row * 7, -5],
            [x + s * (3 - i * 0.2), y + 22 + i * 4.4 - row * 7, -7 - i * 0.4],
            2.9 - row * 0.4,
            1.5,
          ),
        );
      }
  m.part('pedraClara', { k: 2, bump: [0.3, 0.3], paint }, (g) => {
    for (const s of [-1, 1]) g.cone([s * 5, -60, -5], [s * 15, -72, -7], 3.4, 3).cone([s * 15, -72, -7], [s * 21, -56, -8], 3, 1.6);
  });
  // Túnica com pregas
  m.part('pedraClara', { k: 5, bump: [0.55, 0.2], paint }, (g) =>
    g.cone([0, -1, 0], [0, -34, 0], 12, 7.4).cone([0, -34, 0], [0, -56, 0], 7.4, 8.4).ball([0, -58, 0], [10.5, 6, 7]),
  );
  for (let i = -3; i <= 3; i++) {
    const a = Math.abs(i);
    m.part('pedraClara', { k: 1.4, bump: [0.3, 0.3], paint }, (g) =>
      g.cone([i * 3.6, -0.5, 9 - a * 1.5], [i * 1.7, -32 - H(i + 9, seed) * 8, 6.4 - a * 0.7], 1.8, 1),
    );
  }
  // Cabeça baixa, cabelo e as mãos no rosto
  m.part('pedraClara', { k: 1.6, bump: [0.4, 0.4], paint }, (g) => g.cone([0, -62, 0], [1.4, -68, 2], 3.4, 3).ball([1.8, -72, 3], [5.6, 6.6, 6]));
  m.part('pedraUmida', { k: 1.2, bump: [0.7, 0.5] }, (g) =>
    g.ball([0.6, -74.4, 0.6], [6.6, 6, 6.4]).cone([-3, -72, -1], [-5, -61, -1], 3, 2).cone([4, -72, -1], [6, -62, 0], 3, 2),
  );
  m.part('pedraClara', { k: 1.4, bump: [0.3, 0.3], paint }, (g) => {
    for (const s of [-1, 1])
      g.cone([s * 9.6, -58, 2], [s * 9.4, -49, 8], 3.6, 3)
        .cone([s * 9.4, -49, 8], [s * 2.6 + 1.6, -69, 10], 3, 1.9)
        .ball([s * 2.2 + 1.8, -71.4, 9.4], [2.1, 3.2, 1.6]);
  });
  m.pop();
  return { w: 88, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Poço de pedra com telhadinho de tábuas, corda e balde */
function well(seed = 1) {
  const m = model();
  const [cx, y1] = [48, 100];
  const P = { bump: [0.5, 0.34], paint: old(seed, y1) };
  m.part('breu', {}, (g) => g.cyl([cx, y1 - 25, 0], [cx, y1 - 24, 0], 21, 0.4));
  for (let row = 0; row < 3; row++)
    for (let k = 0; k < 14; k++) {
      const a = ((k + (row % 2) * 0.5) / 14) * Math.PI * 2;
      const at = [cx + Math.cos(a) * 25, y1 - 4.4 - row * 8.4, Math.sin(a) * 20];
      m.part(H(k, row, seed) < 0.3 ? 'pedra' : 'pedraClara', P, (g) => g.box(at, [5.4, 4, 3.6], 1.3, [0, 90 - (a * 180) / Math.PI, 0]));
    }
  m.part('pedraClara', P, (g) => g.ring([cx, y1 - 27.6, 0], [0, 1, 0], 24, 3));
  const wood = { bump: [0.3, 0.35], paint: (p) => (noise3(p[0] * 0.3, p[1] * 0.1 + seed, p[2] * 0.3) > 0.56 ? 'madeira2' : null) };
  for (const s of [-1, 1]) m.part('madeira', wood, (g) => g.box([cx + s * 25, y1 - 50, 0], [2, 28, 2], 0.5));
  m.part('madeira', wood, (g) => g.cyl([cx - 28, y1 - 62, 0], [cx + 28, y1 - 62, 0], 2.6, 0.5));
  m.part('corda', {}, (g) =>
    g
      .ring([cx - 3, y1 - 62, 0], [1, 0, 0], 3.2, 0.8)
      .ring([cx, y1 - 62, 0], [1, 0, 0], 3.2, 0.8)
      .ring([cx + 3, y1 - 62, 0], [1, 0, 0], 3.2, 0.8)
      .cone([cx + 3, y1 - 59, 2], [cx + 3, y1 - 42, 2], 0.7),
  );
  m.part('madeira2', wood, (g) => g.cone([cx + 3, y1 - 42, 2], [cx + 3, y1 - 33, 2], 5, 4));
  m.part('ferro', {}, (g) => g.ring([cx + 3, y1 - 41, 2], [0, 1, 0], 5.2, 0.7).ring([cx + 3, y1 - 35, 2], [0, 1, 0], 4.6, 0.7));
  // Telhado de tábuas, com falhas
  for (let i = 0; i < 9; i++) {
    if (H(i, 5, seed) < 0.18) continue;
    const x = cx - 32 + i * 8;
    m.part(i % 3 ? 'madeira' : 'madeira2', wood, (g) =>
      g.box([x, y1 - 82 + H(i, 6, seed) * 1.6, 8], [3.7, 1.2, 12], 0.4, [-40, 0, (H(i, 7, seed) - 0.5) * 5]),
    );
  }
  m.part('madeira2', wood, (g) => g.cyl([cx - 36, y1 - 90, 0], [cx + 36, y1 - 90, 0], 2, 0.5));
  return { w: 96, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Gradil de ferro com lanças, entre dois pilaretes; `n` = quantas lanças */
function fence(n = 9, seed = 1) {
  const m = model();
  const y1 = 52;
  const w = n * 9 + 26;
  const rust = { paint: (p) => (noise3(p[0] * 0.3 + seed, p[1] * 0.3, p[2] * 0.3) > 0.6 ? 'ferrugem' : null) };
  for (const x of [8, w - 8]) {
    m.part('pedraClara', { bump: [0.5, 0.3], paint: old(seed + x, y1) }, (g) =>
      g
        .box([x, y1 - 18, 0], [5, 19, 5], 0.9)
        .box([x, y1 - 38, 0], [6.6, 2, 6.6], 0.7)
        .ball([x, y1 - 43, 0], [4.4, 4.4, 4.4]),
    );
  }
  m.part('ferro', rust, (g) => g.box([w / 2, y1 - 8, 0], [w / 2 - 12, 1, 1], 0.3).box([w / 2, y1 - 29, 0], [w / 2 - 12, 1, 1], 0.3));
  for (let i = 0; i < n; i++) {
    if (H(i, 1, seed) < 0.1) continue;
    const x = 17.5 + i * 9;
    const bend = H(i, 2, seed) < 0.18 ? (H(i, 3, seed) - 0.5) * 12 : 0;
    m.part('ferro', rust, (g) => g.cone([x, y1, 0], [x, y1 - 24, 0], 0.95).cone([x, y1 - 24, 0], [x + bend, y1 - 38, 0], 0.95));
    m.part('ferro', rust, (g) => g.cone([x + bend, y1 - 38, 0], [x + bend * 1.1, y1 - 44, 0], 2.2, 0.3).ball([x + bend, y1 - 37, 0], 1.6));
  }
  return { w, h: y1 + 2, ox: Math.round(w / 2), oy: y1 + 1, m };
}

/** Candelabro de ferro no chão, com `n` velas acesas (ímpar) */
function candelabra(n = 5, seed = 1) {
  const m = model();
  const [cx, y1] = [26, 96];
  const fire = [];
  m.part('ferro', { k: 0.8 }, (g) => {
    for (const [dx, z] of [
      [-10, 4],
      [10, 4],
      [0, -8],
    ])
      g.cone([cx, y1 - 12, 0], [cx + dx, y1 - 1, z], 1.3, 1.6);
    g.cone([cx, y1 - 10, 0], [cx, y1 - 64, 0], 1.4, 1.2);
    for (const y of [16, 36, 56]) g.ball([cx, y1 - y, 0], [2.6, 2, 2.6]);
  });
  for (let i = 0; i < n; i++) {
    const k = i - (n - 1) / 2;
    const [x, y] = [cx + k * 9, y1 - 66 + Math.abs(k) * 5];
    m.part('ferro', { k: 0.6 }, (g) => {
      if (k) g.cone([cx, y1 - 56, 0], [cx + k * 6, y1 - 53, 0], 1, 0.9).cone([cx + k * 6, y1 - 53, 0], [x, y + 1, 0], 0.9);
      g.cyl([x, y, 0], [x, y - 1.6, 0], 3.2, 0.4);
    });
    const tall = 6 + H(i, seed) * 9;
    m.part('cera', { k: 0.6, bump: [0.3, 0.6] }, (g) =>
      g
        .cyl([x, y - 1, 0], [x, y - 1 - tall, 0], 1.7, 0.4)
        .ball([x, y - 2, 0], [2.7, 1, 2.6])
        .cone([x + 1.8, y - 1, 1], [x + 1.9, y + 3 + H(i, seed + 2) * 4, 1], 0.8, 0.4),
    );
    fire.push([Math.round(x), Math.round(y - 2 - tall)]);
    const tip = y - 1.6 - tall;
    m.spot([x, tip, 0], 0x3a2018, { glow: false });
    for (const [dy, c] of [
      [1, 0xfff0b0],
      [2, 0xffc860],
      [3, 0xf08a30],
    ])
      m.spot([x, tip - dy, 0], c);
  }
  return { w: 52, h: y1 + 2, ox: cx, oy: y1 + 1, m, fire };
}

/** Moita de capim alto e seco */
function grass(n = 16, seed = 1, width = 40) {
  const m = model();
  const y1 = 26;
  const w = width + 16;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n - 0.5 + (H(i, 1, seed) - 0.5) * 0.08;
    const tall = (8 + H(i, 2, seed) * 13) * (1 - u * u * 2);
    const x = w / 2 + u * width;
    const lean = (H(i, 3, seed) - 0.4) * 9;
    m.part(H(i, 4, seed) < 0.3 ? 'corda' : 'musgo', {}, (g) =>
      g
        .cone([x, y1, H(i, 5, seed) * 6], [x + lean * 0.4, y1 - tall * 0.6, 2], 1, 0.75)
        .cone([x + lean * 0.4, y1 - tall * 0.6, 2], [x + lean, y1 - tall, 2], 0.75, 0.3),
    );
  }
  return { w, h: y1 + 2, ox: Math.round(w / 2), oy: y1 + 1, m };
}

/** Monge que virou esqueleto sentado, caído para a frente; olha para a direita */
function monk(seed = 1) {
  const m = model();
  const [cx, y1] = [26, 60];
  const cloth = { k: 3, bump: [0.7, 0.24], paint: (p) => (noise3(p[0] * 0.2 + seed, p[1] * 0.2, p[2] * 0.2) > 0.62 ? 'madeira2' : null) };
  m.part('madeira2', { bump: [0.3, 0.4] }, (g) =>
    g
      .box([cx - 5, y1 - 15, 0], [10, 1.4, 8], 0.5)
      .box([cx - 13, y1 - 7, 4], [1.3, 8, 1.3], 0.3)
      .box([cx + 3, y1 - 7, 4], [1.3, 8, 1.3], 0.3),
  );
  // Hábito: colo, costas curvadas e o capuz
  m.part('couro', cloth, (g) =>
    g
      .cone([cx - 6, y1 - 19, 0], [cx + 9, y1 - 18, 2], 7, 5.4)
      .cone([cx + 9, y1 - 18, 2], [cx + 10, y1 - 3, 2], 5.2, 6)
      .cone([cx - 6, y1 - 20, 0], [cx - 2, y1 - 38, 0], 8, 7.4)
      .ball([cx + 2, y1 - 45, 0], [6.6, 6.6, 6.4])
      .cone([cx - 1, y1 - 37, 6], [cx + 9, y1 - 28, 8], 3.4, 2.8),
  );
  m.part('breu', {}, (g) => g.ball([cx + 6, y1 - 44, 1.5], [4, 4.6, 4.4]));
  m.part('osso', { k: 0.8 }, (g) =>
    g
      .ball([cx + 5.6, y1 - 44.6, 2], [3.4, 3.6, 3.2])
      .ball([cx + 7.4, y1 - 41.4, 2.4], [2, 1.7, 2])
      .cone([cx + 10, y1 - 28, 8], [cx + 16, y1 - 27, 8], 0.9, 0.8),
  );
  m.part('breu', {}, (g) => g.ball([cx + 7.8, y1 - 45, 3.4], [1.1, 1.1, 1.2]));
  m.part('corda', {}, (g) => g.ring([cx - 5.4, y1 - 24, 0], [0.2, 1, 0], 7.6, 0.8));
  return { w: 52, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

export const GRAVE_PROPS = { headstone, angel, well, fence, candelabra, grass, monk };
