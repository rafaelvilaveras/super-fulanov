// Objetos do Palácio Inundado (Ato 2), no mesmo formato de props.mjs: o trono de concha, as estátuas da corte, o que sobrou
// do baile e o tesouro.
import { model, noise3, rotM } from '../sculpt.mjs';
import { hash as H } from './noise.mjs';

const TAU = Math.PI * 2;
/** Mármore da corte: veios finos e escorridos de umidade; o limo só sobe do pé (`green` = até que linha) */
const marble = (seed, k = 1.4, green = Infinity) => ({
  k,
  bump: [0.7, 0.2],
  paint: (p) => {
    const n = noise3(p[0] * 0.09 + seed, p[1] * 0.07, p[2] * 0.09);
    if (p[1] > green && n < 0.3 + (p[1] - green) * 0.012) return 'limo';
    const vein = Math.abs(noise3(p[0] * 0.07 + n * 2 + seed, p[1] * 0.045, p[2] * 0.07) - 0.5);
    return vein < 0.012 ? 'veio' : noise3(p[0] * 0.2 + seed, p[1] * 0.03, p[2] * 0.2) > 0.8 ? 'pedraUmida' : null;
  },
});
/** Dourado gasto: aqui e ali aparece a madeira de baixo */
const gilt = (seed = 0, limit = 0.74) => ({
  k: 1,
  bump: [0.3, 0.5],
  paint: (p) => (noise3(p[0] * 0.22 + seed, p[1] * 0.2, p[2] * 0.2) > limit ? 'madeira2' : null),
});
const wood = (seed = 0) => ({ bump: [0.3, 0.3], paint: (p) => (noise3(p[0] * 0.12 + seed, p[1] * 0.5, p[2] * 0.2) > 0.62 ? 'madeira2' : null) });
/** Tufo de coral em (x, y, z), de `n` galhos com `tall` px */
function tuft(m, [x, y, z], n, tall, seed, mat = 'coral') {
  for (let i = 0; i < n; i++) {
    const a = (i / Math.max(1, n - 1) - 0.5) * 1.7 + (H(i, 1, seed) - 0.5) * 0.3;
    const long = tall * (0.6 + H(i, 2, seed) * 0.5);
    const tip = [x + Math.sin(a) * long, y - Math.cos(a) * long, z + H(i, 3, seed) * 4];
    m.part(mat, { k: 0.6, bump: [0.4, 0.5] }, (g) => {
      g.cone([x, y, z], tip, 2, 1.3);
      for (const s of [-1, 1]) {
        const b = a + s * (0.5 + H(i, 4 + s, seed) * 0.4);
        const from = [x + Math.sin(a) * long * 0.55, y - Math.cos(a) * long * 0.55, z + 1];
        g.cone(from, [from[0] + Math.sin(b) * long * 0.4, from[1] - Math.cos(b) * long * 0.4, z + 2], 1.4, 1);
      }
    });
  }
}
/**
 * Vieira em pé: a dobradiça em (0, 0, 0) e as nervuras abertas para cima até `r` px, com sulcos entre elas; `curl` = quanto
 * a borda vem para a frente
 */
function shell(m, r, { mat = 'concha', n = 9, spread = 1.3, curl = 0.2, seed = 1 } = {}) {
  const at = (a, t) => [Math.sin(a) * r * t, -Math.cos(a) * r * t * (1 - 0.07 * Math.abs(a)), t * t * r * curl];
  const wide = (spread * r) / n; // meia largura de uma nervura na borda
  m.part(mat, { k: r * 0.03 }, (g) => {
    for (let i = 0; i < n - 1; i++) {
      const a = ((i + 0.5) / (n - 1) - 0.5) * 2 * spread;
      const [p, q] = [at(a, 0.1), at(a, 0.9)];
      g.cone([p[0], p[1], p[2] - r * 0.05], [q[0], q[1], q[2] - r * 0.07], r * 0.04, wide * 0.9);
    }
  });
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - 0.5) * 2 * spread;
    m.part(
      mat,
      { k: 0.4, bump: [0.5, 0.24], paint: mat === 'concha' ? (p) => (noise3(p[0] * 0.1 + seed, p[1] * 0.1, i) > 0.84 ? 'pedraUmida' : null) : null },
      (g) => {
        for (let k = 0; k < 4; k++) g.cone(at(a, 0.08 + k * 0.23), at(a, 0.31 + k * 0.23), wide * (0.24 + 0.17 * k), wide * (0.41 + 0.17 * k));
      },
    );
  }
  m.part(mat, { k: 1.4 }, (g) => g.ball([0, 0, r * 0.04], [r * 0.19, r * 0.13, r * 0.12]).box([0, r * 0.05, 0], [r * 0.3, r * 0.05, r * 0.08], 1));
}

// ---------- sala do trono ----------
/** Trono: encosto de concha gigante, assento de veludo, dois cavalos-marinhos de ouro nos braços; o coral já o tomou */
function throne(seed = 1) {
  const m = model();
  const [cx, y1] = [82, 152];
  // Estrado
  m.part('pedraClara', marble(seed, 0.6, y1 - 5), (g) => g.box([cx, y1 - 4, 0], [50, 4, 30], 1).box([cx, y1 - 11, -2], [43, 3.4, 25], 1));
  m.part('dourado', gilt(seed), (g) => g.box([cx, y1 - 7.4, 28], [48, 0.8, 1], 0.4).box([cx, y1 - 14, 22], [42, 0.8, 1], 0.4));
  // Encosto, com uma fieira de pérolas de ouro na borda
  m.push(rotM(-5, 0, 0), [cx, y1 - 50, -16]);
  shell(m, 78, { seed, n: 11, spread: 1.24, curl: 0.16 });
  const lip = (a, r = 86) => [Math.sin(a) * r, -Math.cos(a) * r * (1 - 0.07 * Math.abs(a)), 13];
  m.part('dourado', gilt(seed + 3, 0.8), (g) => {
    for (let i = 0; i < 16; i++) g.cone(lip(((i / 16) * 2 - 1) * 1.36), lip((((i + 1) / 16) * 2 - 1) * 1.36), 2.4);
    for (let i = 0; i < 11; i++) g.ball(lip((i / 10 - 0.5) * 2 * 1.24, i === 5 ? 92 : 89), i === 5 ? 7 : 4.2);
  });
  m.part('perola', {}, (g) => g.ball([0, -92, 20], [4, 4, 3]));
  m.pop();
  // Assento, almofada e saia
  m.part('marmore', marble(seed + 2, 1), (g) => g.box([cx, y1 - 30, 0], [31, 17, 18], 1.4));
  m.part('dourado', gilt(seed + 5), (g) => {
    g.box([cx, y1 - 45, 1], [33, 1.6, 19], 0.6);
    for (const s of [-1, 0, 1]) g.ball([cx + s * 19, y1 - 30, 18], [6, 8, 1.6]);
  });
  m.part('pano', { k: 3, bump: [0.7, 0.14] }, (g) => g.box([cx, y1 - 51, 3], [27, 5.4, 16], 4.6).ball([cx, y1 - 54, 3], [22, 4, 13]));
  for (const s of [-1, 1])
    m.part('dourado', {}, (g) => g.ball([cx + s * 26, y1 - 48, 17], 2.4).cone([cx + s * 26, y1 - 46, 17], [cx + s * 26, y1 - 39, 18], 1.6, 0.8));
  // Cavalos-marinhos
  for (const s of [-1, 1]) {
    const x = cx + s * 39;
    m.part('dourado', { ...gilt(seed + 7 + s), k: 2 }, (g) => {
      g.cone([x, y1 - 16, 8], [x + s * 4, y1 - 30, 9], 3, 5.4)
        .cone([x + s * 4, y1 - 30, 9], [x + s * 1, y1 - 47, 9], 5.4, 6.6)
        .cone([x + s * 1, y1 - 47, 9], [x + s * 5, y1 - 62, 9], 6.6, 4)
        .cone([x + s * 5, y1 - 62, 9], [x + s * 2, y1 - 72, 10], 4, 5)
        .cone([x + s * 1, y1 - 72, 11], [x - s * 11, y1 - 67, 13], 3.8, 2);
      g.ring([x - s * 3, y1 - 17, 9], [0, 0, 1], 5, 2.2);
    });
    m.part('dourado', gilt(seed + 9), (g) => {
      for (let i = 0; i < 6; i++) g.cone([x + s * (6 + i * 0.4), y1 - 34 - i * 7, 8], [x + s * (14 - i * 0.4), y1 - 38 - i * 7.4, 6], 1.6, 0.7);
      for (let i = 0; i < 3; i++) g.cone([x + s * (i * 2 - 1), y1 - 75, 10], [x + s * (i * 4 - 2), y1 - 83 + i, 9], 1.3, 0.6);
    });
    m.part('breu', {}, (g) => g.ball([x - s * 1.4, y1 - 73.6, 15], 1.1));
  }
  tuft(m, [cx + 40, y1 - 14, 20], 5, 30, seed + 1, 'coral');
  tuft(m, [cx + 28, y1 - 14, 24], 4, 18, seed + 2, 'coralRosa');
  tuft(m, [cx - 46, y1 - 8, 24], 4, 20, seed + 3, 'coralRoxo');
  return { w: 168, h: y1 + 2, ox: cx, oy: y1, m };
}

/**
 * Estátua da corte, de manto até os pés, no pedestal: `kind` 0 = rei com tridente, 1 = rainha de véu com a concha acesa,
 * 2 = navegador com a esfera armilar, 3 = sem cabeça, com um tufo de coral no lugar
 */
function monarch(kind = 0, seed = 1) {
  const m = model();
  const [cx, y1] = [38, 128];
  const f = y1 - 16;
  const fire = [];
  m.part('pedraClara', marble(seed + 9, 0.6), (g) =>
    g
      .box([cx, y1 - 3, 0], [23, 3, 15], 1)
      .box([cx, y1 - 9, 0], [18, 4, 12], 1)
      .box([cx, y1 - 14, 0], [21, 1.8, 14], 0.8),
  );
  m.part('dourado', gilt(seed, 0.6), (g) => g.box([cx, y1 - 9, 12.4], [11, 2.6, 0.6], 0.6));
  const wet = f - 12; // daqui para baixo, limo
  // Túnica bordada (barra e centro ainda com cor), pregas e o manto que cai dos ombros até o chão
  const cloth = (id, k) => {
    const { paint, ...stone } = marble(seed + id, k, wet);
    const hem = (p) => {
      const v = f - p[1];
      if (v > 5 && v < 11) return Math.abs(((p[0] + 400) % 8) - 4) + Math.abs(v - 8) < 2.6 ? 'dourado' : 'lapis';
      return v > 3.6 && v < 12.4 ? 'dourado' : null;
    };
    return { ...stone, paint: (p) => (noise3(p[0] * 0.2, p[1] * 0.2, seed) < 0.66 && hem(p)) || paint(p) };
  };
  m.part('marmore', cloth(0, 5), (g) =>
    g
      .cone([cx, f - 2, 0], [cx, f - 40, 0], 14.6, 10)
      .cone([cx, f - 40, 0], [cx, f - 60, 0], 10, 11)
      .ball([cx, f - 63, 0], [14, 6.4, 8.4]),
  );
  for (let i = -3; i <= 3; i++)
    m.part('marmore', cloth(i, 1), (g) => g.cone([cx + i * 3.7, f, 12.4 - Math.abs(i) * 1.6], [cx + i * 1.9, f - 42, 9 - Math.abs(i) * 0.9], 2, 0.9));
  for (const s of [-1, 1])
    m.part('pedraClara', marble(seed + 4 + s, 2.4, wet), (g) => {
      g.cone([cx + s * 11, f - 62, -1], [cx + s * 16, f - 34, -2], 5, 5.4).cone([cx + s * 16, f - 34, -2], [cx + s * 18, f - 1, -2], 5.4, 6.4);
      for (let k = 0; k < 3; k++) g.cone([cx + s * (10 + k * 3), f - 56, 4 - k * 2], [cx + s * (11 + k * 4.4), f, 5 - k * 2.4], 1.4, 1.9);
    });
  // Murça por cima dos ombros, com pregas, e a gola em rufo; o cordão com o medalhão
  m.part('pedraClara', marble(seed + 6, 1.4), (g) => {
    for (let i = -4; i <= 4; i++)
      g.cone([cx + i * 1.7, f - 66, 4 - Math.abs(i) * 0.5], [cx + i * 3.7, f - 55 + Math.abs(i) * 0.9, 8.4 - Math.abs(i) * 1.5], 2, 2.7);
  });
  if (kind !== 3)
    m.part('pedraClara', { bump: [0.3, 0.6] }, (g) => {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        g.ball([cx + Math.cos(a) * 6.4, f - 68.4, Math.sin(a) * 6], [2.6, 1.9, 2.6]);
      }
    });
  m.part('dourado', gilt(seed + 1, 0.7), (g) => {
    for (let i = 0; i < 6; i++) {
      const [a, b] = [(i / 6) * Math.PI, ((i + 1) / 6) * Math.PI];
      g.cone([cx + Math.cos(a) * 9, f - 58 + Math.sin(a) * 11, 9], [cx + Math.cos(b) * 9, f - 58 + Math.sin(b) * 11, 9], 0.9);
    }
    g.ball([cx, f - 45, 10.6], [3, 3.4, 1.4]);
    g.box([cx, f - 1.4, 2], [14, 1, 11], 0.6);
  });
  const head = f - 78;
  if (kind === 3) {
    m.part('pedraUmida', marble(seed + 8, 1), (g) => g.cone([cx, f - 66, 0], [cx + 1, f - 71, 0], 5, 4.4));
    tuft(m, [cx, f - 70, 1], 6, 22, seed, 'coral');
    tuft(m, [cx + 12, f - 64, 4], 3, 11, seed + 5, 'coralRosa');
  } else {
    m.part('pedraClara', marble(seed + 2, 2), (g) =>
      g
        .cone([cx, f - 66, 0], [cx, f - 72, 0], 4.6, 4.4)
        .ball([cx, head, 0], [7, 8.8, 7.6])
        .ball([cx, head + 5, 2], [5.4, 4.4, 5.4])
        .cone([cx, head - 2, 6.6], [cx, head + 2.4, 8.8], 1.2, 1.7),
    );
    m.part('veio', {}, (g) => {
      for (const s of [-1, 1]) g.cone([cx + s * 1.8, head - 0.6, 7.2], [cx + s * 4.6, head - 0.2, 6.2], 0.7);
      g.cone([cx - 1.8, head + 5.4, 7.6], [cx + 1.8, head + 5.4, 7.6], 0.5);
    });
  }
  const arm = (s, elbow, hand) =>
    m.part('marmore', marble(seed + 11 + s, 1.6), (g) => g.cone([cx + s * 12, f - 61, 1], elbow, 4.6, 5).cone(elbow, hand, 5, 3.6));
  /** Mão, por cima da manga */
  const palm = (hand) => m.part('pedraClara', {}, (g) => g.ball([hand[0], hand[1], hand[2] + 1.4], [2.8, 2.6, 2.6]));
  if (kind === 0) {
    // Barba em ondas e coroa alta
    m.part('pedraClara', marble(seed + 3, 1.6), (g) => {
      for (let i = -2; i <= 2; i++)
        g.cone([cx + i * 2.4, head + 4, 6.6 - Math.abs(i)], [cx + i * 1.7 + (i % 2), head + 15 - Math.abs(i) * 2, 8], 2.4, 1.3);
    });
    crown(m, cx, head - 7, 7.2, 8, seed);
    arm(1, [cx + 20, f - 48, 6], [cx + 21, f - 56, 12]);
    arm(-1, [cx - 16, f - 44, 7], [cx - 5, f - 40, 12]);
    palm([cx + 21, f - 57, 13]);
    palm([cx - 4, f - 40, 13]);
    m.part('dourado', gilt(seed + 2, 0.72), (g) => {
      g.cone([cx + 22, y1 - 15, 12], [cx + 22, head - 12, 12], 1.5).box([cx + 22, head - 11, 12], [7.4, 1.3, 1.3], 0.6);
      for (const s of [-1, 0, 1]) g.cone([cx + 22 + s * 7, head - 11, 12], [cx + 22 + s * 7.4, head - 23 - (s ? 0 : 5), 12], 1.3, 0.6);
    });
  } else if (kind === 1) {
    // Véu comprido por cima da coroa
    m.part('pedraClara', marble(seed + 3, 3), (g) => {
      g.ball([cx, head - 2, -3], [9, 9.4, 7]);
      for (const s of [-1, 1])
        g.cone([cx + s * 7, head - 2, -1], [cx + s * 12, f - 56, -2], 3.4, 4.6).cone([cx + s * 12, f - 56, -2], [cx + s * 13.6, f - 26, -4], 4.6, 5);
    });
    crown(m, cx, head - 7, 7, 6, seed);
    arm(1, [cx + 13, f - 47, 9], [cx + 3, f - 47, 16]);
    arm(-1, [cx - 13, f - 47, 9], [cx - 3, f - 47, 16]);
    palm([cx + 6, f - 45, 17]);
    palm([cx - 6, f - 45, 17]);
    m.push(rotM(-52, 0, 0), [cx, f - 47, 19]);
    shell(m, 12, { n: 7, seed });
    m.pop();
    m.part('perola', {}, (g) => g.ball([cx, f - 53, 21], 3.2));
    m.spot([cx - 1, f - 54, 25], 0xe8ffff);
  } else if (kind === 2) {
    // Gorro largo e barba curta
    m.part('pedraClara', marble(seed + 3, 1.4), (g) =>
      g
        .ball([cx, head - 7, -1], [11, 4.4, 10])
        .ball([cx + 2, head - 10, -2], [8, 4, 7])
        .ball([cx, head + 7, 4], [5, 4.4, 4.4]),
    );
    arm(1, [cx + 17, f - 44, 8], [cx + 13, f - 54, 16]);
    arm(-1, [cx - 16, f - 46, 6], [cx - 8, f - 36, 13]);
    palm([cx + 13, f - 55, 17]);
    palm([cx - 7, f - 36, 14]);
    m.part('dourado', gilt(seed + 2, 0.76), (g) => {
      const c = [cx + 14, f - 66, 18];
      g.ring(c, [0, 0, 1], 9, 1).ring(c, [1, 0, 0.35], 9, 0.8).ring(c, [0, 1, 0.3], 9, 0.8).ring(c, [0.42, 0.9, 0.2], 9.4, 1.4).ball(c, 2.6);
      g.cone([c[0], c[1] + 9, c[2]], [c[0], c[1] + 13, c[2]], 1.4);
    });
    m.part('linho', { bump: [0.3, 0.4] }, (g) => g.cyl([cx - 12, f - 34, 15], [cx - 2, f - 39, 16], 2.6, 0.4));
  } else {
    arm(1, [cx + 16, f - 46, 6], [cx + 6, f - 40, 12]);
    palm([cx + 5, f - 40, 13]);
    m.part('pedraUmida', marble(seed + 12, 1), (g) => g.cone([cx - 12, f - 62, 1], [cx - 17, f - 53, 4], 4.6, 4));
  }
  return { w: 78, h: y1 + 2, ox: cx, oy: y1 - 1, m, fire };
}
/** Coroa de pontas com a base em (x, y), raio r e altura `tall` */
function crown(m, x, y, r, tall, seed) {
  m.part('dourado', gilt(seed + 21, 0.8), (g) => {
    g.ring([x, y, 0], [0, 1, 0.08], r, 1.4);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.39;
      const [px, pz] = [Math.cos(a) * r, Math.sin(a) * r];
      g.cone([x + px, y, pz], [x + px * 1.16, y - tall, pz * 1.16], 1.7, 0.7).ball([x + px * 1.18, y - tall - 1, pz * 1.18], 1.2);
    }
  });
}
/** Guarda da porta: armadura vazia em cima do pedestal, com alabarda e elmo de concha */
function sentry(seed = 1) {
  const m = model();
  const [cx, y1] = [34, 116];
  const f = y1 - 10;
  const steel = { k: 1.2, bump: [0.3, 0.3], paint: (p) => (noise3(p[0] * 0.2 + seed, p[1] * 0.16, p[2] * 0.2) > 0.64 ? 'ferrugem' : null) };
  m.part('pedraClara', marble(seed + 9, 0.6), (g) => g.box([cx, y1 - 3, 0], [21, 3, 14], 1).box([cx, y1 - 8, 0], [17, 2.6, 12], 1));
  m.part('ferro', steel, (g) => {
    for (const s of [-1, 1]) {
      g.cone([cx + s * 6, f - 2, 2], [cx + s * 6, f - 18, 0], 4.2, 3.8).cone([cx + s * 6, f - 20, 0], [cx + s * 5.4, f - 36, 0], 4.4, 5.4);
      g.ball([cx + s * 6, f - 19, 2.6], [4, 4, 3.4]).ball([cx + s * 6.4, f - 2, 6], [4, 2.6, 6.4]);
      g.ball([cx + s * 14, f - 62, 0], [6.4, 5.6, 6.6]).cone([cx + s * 15, f - 58, 1], [cx + s * 16.6, f - 45, 4], 3.8, 3.4);
    }
    g.cone([cx + 16.6, f - 45, 4], [cx + 18, f - 53, 13], 3.4, 3).cone([cx - 16.6, f - 45, 4], [cx - 9, f - 37, 12], 3.4, 3);
    g.cone([cx, f - 44, 0], [cx, f - 58, 0], 8.4, 11).ball([cx, f - 56, 4], [9.6, 9, 7]);
    g.cone([cx, f - 65, 0], [cx, f - 69, 0], 5, 4.6).ball([cx, f - 76, 0], [7.2, 8.4, 7.6]);
  });
  // Saio de lápis-lazúli com a barra de ouro
  m.part('lapis', { k: 2, bump: [0.5, 0.2] }, (g) => g.cone([cx, f - 46, 0], [cx, f - 28, 0], 9, 12.6));
  m.part('dourado', gilt(seed), (g) => {
    g.ring([cx, f - 27, 0], [0, 1, 0], 12.4, 1.3).ring([cx, f - 46, 0], [0, 1, 0], 9, 1.5);
    g.ball([cx, f - 57, 10.6], [3.6, 4, 1.2]);
    for (const s of [-1, 1]) g.ring([cx + s * 14, f - 59, 0], [s * 0.6, 1, 0], 6, 0.9);
  });
  m.part('breu', {}, (g) => g.box([cx, f - 77, 7.4], [5, 0.9, 1], 0.3).box([cx, f - 72.6, 7.2], [0.7, 3, 1], 0.3));
  m.push(rotM(-10, 0, 0), [cx, f - 81, -2]);
  shell(m, 15, { n: 7, seed, mat: 'dourado' });
  m.pop();
  m.part('madeira', wood(seed), (g) => g.cone([cx + 19, y1 - 8, 13], [cx + 19, f - 92, 13], 1.4));
  m.part('ferro', { ...steel, k: 0.4 }, (g) =>
    g
      .cone([cx + 19, f - 92, 13], [cx + 19, f - 104, 13], 1.8, 0.5)
      .box([cx + 24, f - 88, 13], [4.6, 5.6, 0.8], 0.6)
      .ball([cx + 31, f - 88, 13], [4.4, 9, 3], undefined, true)
      .cone([cx + 18, f - 89, 13], [cx + 11, f - 86, 13], 1.8, 0.6),
  );
  return { w: 70, h: y1 + 2, ox: cx, oy: y1 - 1, m };
}

// ---------- salão de baile ----------
/** Harpa de ouro, com cordas arrebentadas */
function harp(seed = 1) {
  const m = model();
  const [cx, y1] = [30, 96];
  m.push(rotM(0, 24, 0), [cx, y1, 0]);
  const G = { ...gilt(seed, 0.72), k: 1.4 };
  m.part('dourado', G, (g) => {
    g.box([2, -3, 0], [16, 3, 8], 1.4);
    g.cone([-17, -6, 0], [-18, -76, 0], 2.8, 2.4).ball([-18, -80, 0], [4, 4.4, 4]);
    for (let i = 0; i < 5; i++) g.ring([-17 - i * 0.2, -14 - i * 15, 0], [0, 1, 0], 2.8, 1);
    // Pescoço em S
    g.cone([-18, -80, 0], [-8, -86, 0], 3, 3)
      .cone([-8, -86, 0], [2, -78, 0], 3, 2.8)
      .cone([2, -78, 0], [12, -72, 0], 2.8, 3)
      .cone([12, -72, 0], [20, -74, 0], 3, 3.6);
    g.ring([22, -77, 0], [0, 0, 1], 4, 1.7);
  });
  m.part('madeira', wood(seed), (g) => g.cone([20, -72, 0], [2, -7, 0], 3.4, 6.4));
  for (let i = 0; i < 9; i++) {
    if (H(i, 1, seed) < 0.24) continue;
    const t = i / 8;
    const [ax, ay] = [-14 + t * 31, -81 + Math.sin(t * Math.PI) * 5 + t * 9];
    const by = -8 - t * 58;
    m.part('linho', {}, (g) => g.cone([ax, ay, 0.6], [2.6 + (-7 - by) * -0.0 + t * 15, by, 0.6], 0.42));
  }
  m.pop();
  return { w: 62, h: y1 + 2, ox: cx, oy: y1, m };
}
/** Cravo: caixa pintada, tampa aberta com uma marinha por dentro, teclado e pernas torneadas */
function harpsichord(seed = 1) {
  const m = model();
  const [cx, y1] = [56, 84];
  m.push(rotM(9, -18, 0), [cx, y1, 0]);
  m.part('madeira2', wood(seed), (g) => {
    for (const [x, z] of [
      [-40, 9],
      [36, 9],
      [-38, -11],
      [36, -11],
    ])
      g.cone([x, 0, z], [x, -10, z], 1.8, 3).cone([x, -10, z], [x, -20, z], 3, 1.8).cone([x, -20, z], [x, -30, z], 1.8, 3.2);
    g.box([-2, -7, -1], [38, 1.2, 1.6], 0.5);
  });
  m.part('lapis', { bump: [0.3, 0.3], paint: (p) => (noise3(p[0] * 0.2 + seed, p[1] * 0.2, p[2] * 0.2) > 0.7 ? 'madeira2' : null) }, (g) =>
    g.box([0, -38, 0], [46, 8, 14], 0.8),
  );
  m.part('dourado', gilt(seed), (g) => {
    for (const y of [-31, -45]) g.box([0, y, 14.2], [46, 0.8, 0.6], 0.3);
    for (const x of [-34, -12, 10, 32]) g.ring([x, -38, 14.4], [0, 0, 1], 3.8, 0.8);
  });
  // Teclado do lado de quem toca
  m.part('madeira2', wood(seed + 1), (g) => g.box([-45, -40, 2], [7, 2, 13], 0.5));
  for (let i = 0; i < 9; i++) m.part(i % 3 === 1 ? 'breu' : 'osso', {}, (g) => g.box([-46, -42.6, -9 + i * 2.7], [6, 0.9, 1.1], 0.2));
  // Tampa aberta, com o mar pintado
  m.push(rotM(24, 0, 0), [0, -46, -13]);
  const local = m.local();
  m.part(
    'linho',
    {
      paint: (p) => {
        const [x, y] = local(p);
        const edge = Math.abs(x) > 42 || y > -2.6 || y < -30;
        if (edge) return 'dourado';
        const wave = Math.sin(x * 0.42 + Math.floor(y / 4) * 1.6) * 1.6;
        return y > -17
          ? (y + wave + 60) % 4 < 1.6
            ? 'linho'
            : 'lapis'
          : Math.hypot(x - 18, y + 23) < 4
            ? 'dourado'
            : y < -20 + noise3(x * 0.2, 1, seed) * 5
              ? 'espelho'
              : null;
      },
    },
    (g) => g.box([0, -16, 0], [45, 16, 1], 0.6),
  );
  m.pop();
  m.part('madeira2', {}, (g) => g.cone([30, -46, 8], [26, -66, -10], 0.8));
  m.pop();
  return { w: 114, h: y1 + 2, ox: cx, oy: y1 - 2, m };
}
/** Lustre que despencou: aros tortos no chão, cristais espalhados e um pedaço da corrente; as velas apagadas */
function fallenLuster(seed = 1) {
  const m = model();
  const [cx, y1] = [66, 74];
  m.push(rotM(20, 0, -13), [cx, y1 - 26, 0]);
  const G = { ...gilt(seed, 0.7), k: 1 };
  m.part('dourado', G, (g) => {
    g.ring([0, 8, 0], [0, 1, 0], 46, 2.8).ring([0, -14, 0], [0, 1, 0], 27, 2.2).cone([0, 14, 0], [0, -34, 0], 3.6, 2.4);
    for (const [y, r] of [
      [4, 6.4],
      [-14, 5.4],
      [-28, 4.6],
    ])
      g.ball([0, y, 0], [r, r * 0.8, r]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      g.cone([0, 4, 0], [Math.cos(a) * 46, 8, Math.sin(a) * 46], 1.5, 1.7).cone([0, -28, 0], [Math.cos(a) * 27, -14, Math.sin(a) * 27], 1.1);
    }
  });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.1;
    const [x, z] = [Math.cos(a) * 46, Math.sin(a) * 46];
    m.part('dourado', gilt(seed + i), (g) => g.cone([x, 8, z], [x, 3, z], 1.5, 3.2));
    if (H(i, 1, seed) < 0.7) m.part('cera', {}, (g) => g.cyl([x, 3, z], [x, -5 - H(i, 2, seed) * 5, z], 1.9, 0.5));
    if (z > -20)
      m.part('cristal', {}, (g) => g.cone([x, 12, z], [x, 17 + H(i, 3, seed) * 6, z], 1.3, 2.2).ball([x, 19 + H(i, 3, seed) * 6, z], [2, 2.8, 2]));
  }
  m.pop();
  for (let i = 0; i < 9; i++) {
    const [x, z] = [cx - 56 + i * 14 + H(i, 5, seed) * 8, 26 + H(i, 6, seed) * 10];
    m.part('cristal', {}, (g) => g.ball([x, y1 - 2, z], [2.6 + H(i, 7, seed) * 1.6, 2, 2], [0, 40 * i, 20]));
  }
  for (let i = 0; i < 7; i++)
    m.part('ferro', { bump: [0.3, 0.4] }, (g) =>
      g.ring([cx - 14 - i * 5.4, y1 - 58 + Math.min(i, 5) * 8 + (i > 5 ? 3 : 0), 4], i % 2 ? [1, 0.4, 0] : [0, 0.4, 1], 3.4, 1.1),
    );
  return { w: 134, h: y1 + 3, ox: cx, oy: y1, m };
}

// ---------- jardim, galeria e cofre ----------
/** Concha gigante entreaberta; com `pearl`, a pérola acesa lá dentro. `size` = escala */
function clam(seed = 1, pearl = true, size = 1) {
  const m = model();
  const [cx, y1] = [Math.round(50 * size), Math.round(66 * size)];
  const r = 42 * size;
  /** Uma valva, com a dobradiça atrás: gomos que descem dela até a borda em ziguezague; `up` = 1 em cima, -1 embaixo */
  const valve = (up, tilt) => {
    m.push(rotM(tilt, 0, 0), [cx, y1 - 21 * size, -12 * size]);
    const lip = (j) => {
      const a = (j / 12 - 0.5) * 2.5;
      return [Math.sin(a) * r, up * (j % 2 ? 5 : -3.6) * size, Math.cos(a) * r * 0.8];
    };
    m.part(
      'concha',
      { k: 3 * size, bump: [1, 0.2], paint: (p) => (noise3(p[0] * 0.1 + seed, p[1] * 0.12, p[2] * 0.1) > 0.72 ? 'limo' : null) },
      (g) => {
        for (let j = 0; j <= 12; j++) {
          const a = (j / 12 - 0.5) * 2.5;
          const fat = j % 2 ? 0.8 : 1;
          const mid = [Math.sin(a) * r * 0.74, -up * r * 0.3 * fat, Math.cos(a) * r * 0.62];
          g.cone([Math.sin(a) * r * 0.2, -up * r * 0.24, 0], mid, 4 * size, 5.4 * size * fat).cone(mid, lip(j), 5.4 * size * fat, 2.6 * size);
        }
      },
    );
    m.part('pedraClara', { k: 0.8 * size }, (g) => {
      for (let j = 0; j < 12; j++) g.cone(lip(j), lip(j + 1), 2.3 * size);
    });
    // Linhas de crescimento
    for (let k = 0; k < 3; k++)
      m.part('concha', { k: 0.6 }, (g) => {
        for (let j = 0; j < 12; j++) {
          const p = (i) => {
            const a = (i / 12 - 0.5) * 2.5;
            const t = 0.94 - k * 0.13;
            return [Math.sin(a) * r * t, -up * (r * (0.1 + k * 0.11) + (i % 2 ? 0 : 2.6 * size)), Math.cos(a) * r * 0.8 * t + 2 * size];
          };
          g.cone(p(j), p(j + 1), 1.5 * size);
        }
      });
    m.pop();
  };
  valve(-1, 4);
  // Manto: carne roxa em babados, com pintas acesas
  m.push(rotM(4, 0, 0), [cx, y1 - 24 * size, -9 * size]);
  m.part('coralRoxo', { k: 2.4 * size, bump: [1, 0.3] }, (g) => {
    for (let i = 0; i < 11; i++) {
      const a = (i / 10 - 0.5) * 2.3;
      g.ball([Math.sin(a) * r * 0.82, Math.sin(i * 2.6) * 2.4 * size, Math.cos(a) * r * 0.62], [6.4 * size, 3.6 * size, 6 * size]);
    }
    g.ball([0, 2 * size, r * 0.24], [r * 0.74, 5 * size, r * 0.36]);
  });
  for (let i = 0; i < 11; i++) {
    const a = (i / 10 - 0.5) * 2.2;
    m.part('polipo', {}, (g) =>
      g.ball(
        [Math.sin(a) * r * 0.84, (-2.2 + Math.sin(i * 2.6) * 2.4) * size, Math.cos(a) * r * 0.68 + 4 * size],
        [1.7 * size, 1.2 * size, 1.4 * size],
      ),
    );
  }
  m.pop();
  if (pearl) {
    m.part('perola', {}, (g) => g.ball([cx, y1 - 33 * size, 6 * size], 8.4 * size));
    m.spot([cx - 2.6 * size, y1 - 36.4 * size, 15 * size], 0xffffff);
  }
  valve(1, 40);
  return { w: cx * 2, h: y1 + 2, ox: cx, oy: y1 - 1, m };
}
/** Escafandrista antigo, sentado contra a parede: chegou antes de você. Uma anêmona saiu pela vigia do capacete */
function oldDiver(seed = 1) {
  const m = model();
  const [cx, y1] = [26, 45];
  const canvas = { k: 2, bump: [0.6, 0.3], paint: (p) => (noise3(p[0] * 0.17 + seed, p[1] * 0.15, p[2] * 0.17) > 0.68 ? 'limo' : null) };
  const copper = { k: 1, bump: [0.3, 0.3], paint: (p) => (noise3(p[0] * 0.2 + seed, p[1] * 0.18, p[2] * 0.2) > 0.54 ? 'azinhavre' : null) };
  m.part('linho', canvas, (g) => {
    g.cone([cx - 5, y1 - 7, -4], [cx - 7, y1 - 22, -5], 7.4, 8);
    // Uma perna esticada, a outra dobrada; um braço caído, o outro no colo
    g.cone([cx - 2, y1 - 5, 0], [cx + 12, y1 - 4, 7], 4.6, 4).cone([cx + 12, y1 - 4, 7], [cx + 23, y1 - 4, 8], 4, 3.4);
    g.cone([cx - 3, y1 - 6, 5], [cx + 7, y1 - 18, 11], 4.6, 4).cone([cx + 7, y1 - 18, 11], [cx + 10, y1 - 5, 13], 3.8, 3.4);
    g.cone([cx - 14, y1 - 23, -3], [cx - 18, y1 - 12, 2], 3.6, 3.2).cone([cx - 18, y1 - 12, 2], [cx - 19, y1 - 3, 7], 3.2, 2.8);
    g.cone([cx, y1 - 23, -2], [cx + 3, y1 - 13, 6], 3.6, 3.2).cone([cx + 3, y1 - 13, 6], [cx - 5, y1 - 9, 12], 3.2, 2.8);
  });
  m.part('piche', { k: 1 }, (g) =>
    g
      .box([cx + 24, y1 - 5, 8], [2.6, 5, 4], 1.6)
      .box([cx + 12, y1 - 2.2, 15], [5, 2.4, 4], 1.6)
      .ball([cx - 19, y1 - 1.8, 9], [2.6, 2, 3])
      .ball([cx - 7, y1 - 8.6, 13], [2.6, 2.4, 2.6]),
  );
  // Peitoral, capacete tombado e a mangueira partida
  m.part('latao', copper, (g) => {
    g.cone([cx - 7, y1 - 22, -4], [cx - 7, y1 - 27, -4], 9.4, 6);
    for (let i = 0; i < 5; i++) g.ball([cx - 14 + i * 3.6, y1 - 23.6 + Math.abs(i - 2) * -0.5, 4 - Math.abs(i - 2) * 1.5], 1);
  });
  m.push(rotM(8, 14, 12), [cx - 6, y1 - 35, -3]);
  m.part('latao', copper, (g) => {
    g.ball([0, 0, 0], [9.6, 9.6, 9.6]).ring([0, 7.6, 0], [0, 1, 0], 7, 1.5);
    g.ring([0, 0, 8], [0, 0, 1], 5.2, 1.4).ring([-9, -1, 2], [1, 0, 0.1], 3, 1).ring([0, -8.6, 3.4], [0, 1, -0.5], 2.6, 0.9);
    g.ball([0, 0, 10], [4.2, 4.2, 5], undefined, true);
  });
  m.part('breu', {}, (g) => g.ball([0, 0, 5.4], [4.6, 4.6, 2]));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const tip = [Math.cos(a) * 6.6 + 0.6, Math.sin(a) * 5.8, 13 + H(i, 1, seed) * 2];
    m.part('coralRosa', { k: 0.3 }, (g) => g.cone([Math.cos(a) * 1.8, Math.sin(a) * 1.8, 7], tip, 1.1, 0.9));
    m.spot([tip[0], tip[1], tip[2] + 1], 0xffb0d8);
  }
  m.pop();
  m.part('piche', { bump: [0.6, 0.9] }, (g) =>
    g
      .cone([cx - 13, y1 - 40, -8], [cx - 22, y1 - 36, -9], 1.3)
      .cone([cx - 22, y1 - 36, -9], [cx - 24, y1 - 24, -7], 1.3)
      .cone([cx - 24, y1 - 24, -7], [cx - 22, y1 - 17, -6], 1.3, 1),
  );
  return { w: 56, h: y1 + 2, ox: cx, oy: y1, m };
}
/** Vaso de porcelana branca com pintura em lápis-lazúli; `kind` 0 = inteiro, 1 = quebrado, 2 = com corais no lugar das flores */
function vase(kind = 0, seed = 1) {
  const m = model();
  const [cx, y1] = [20, kind === 2 ? 84 : 52];
  m.push(rotM(6, 0, 0), [cx, y1, 0]);
  const paint = (p) => {
    const [x, y, z] = m.at ? [p[0] - cx, p[1] - y1, p[2]] : p;
    const a = Math.atan2(x, z) * 3;
    if (Math.abs(y + 6) < 1 || Math.abs(y + 37) < 1.2 || Math.abs(y + 14) < 0.8) return 'lapis';
    if (y < -16 && y > -35) {
      // Peixes entre ondas
      const [u, v] = [((a * 1.9 + 60) % 3) - 1.5, (y + 25) / 5];
      if ((u / 0.9) ** 2 + v * v < 0.6 || (u > 0.7 && u < 1.2 && Math.abs(v) < (u - 0.6) * 1.4)) return 'lapis';
      if (Math.abs(y + 18.6 + Math.sin(a * 4) * 1) < 0.8) return 'lapis';
    }
    return null;
  };
  m.part('osso', { k: 2, bump: [0.2, 0.3], paint }, (g) => {
    g.cone([0, -1, 0], [0, -5, 0], 8, 6.4).cone([0, -5, 0], [0, -22, 0], 6.4, 14.4).cone([0, -22, 0], [0, -33, 0], 14.4, 10);
    if (kind !== 1) g.cone([0, -33, 0], [0, -42, 0], 8, 6.6).ring([0, -44, 0], [0, 1, 0], 7.4, 1.7).ball([0, -45, 0], [6, 2.6, 6], undefined, true);
    else g.ball([5, -38, 6], [13, 10, 12], undefined, true).ball([-8, -36, 8], [7, 6, 8], undefined, true);
  });
  m.part('breu', {}, (g) => g.ball([0, kind === 1 ? -29 : -43, 0], [kind === 1 ? 9 : 5.6, 1.4, kind === 1 ? 9 : 5.6]));
  m.pop();
  if (kind === 1)
    for (let i = 0; i < 4; i++)
      m.part('osso', { paint: (p) => (p[0] % 4 < 1.4 ? 'lapis' : null) }, (g) =>
        g.ball([cx - 15 + i * 10, y1 - 1.6, 14 + H(i, 1, seed) * 4], [3.4, 1.8, 2.6], [0, i * 50, 10]),
      );
  if (kind === 2) {
    tuft(m, [cx - 1, y1 - 42, 0], 5, 26, seed, 'coralRosa');
    tuft(m, [cx + 2, y1 - 42, 3], 4, 19, seed + 3, 'coral');
  }
  return { w: 42, h: y1 + 2, ox: cx, oy: y1, m };
}
/** Floreira de mármore do jardim de inverno; no lugar das plantas: 0 = bola de coral-cérebro, 1 = galhos, 2 = folhas de alga dura, 3 = seca */
function planter(kind = 0, seed = 1) {
  const m = model();
  const tall = [82, 88, 74, 44][kind];
  const [cx, y1] = [30, tall + 4];
  m.part('pedraClara', marble(seed, 1, y1 - 14), (g) =>
    g
      .box([cx, y1 - 2.4, 0], [15, 2.4, 11], 0.8)
      .cone([cx, y1 - 4, 0], [cx, y1 - 13, 0], 8, 4.6)
      .cone([cx, y1 - 13, 0], [cx, y1 - 22, 0], 5, 14)
      .cone([cx, y1 - 22, 0], [cx, y1 - 31, 0], 14.6, 15.6)
      .box([cx, y1 - 46, 0], [22, 12, 22], 0, undefined, true),
  );
  m.part('dourado', gilt(seed, 0.6), (g) => g.ring([cx, y1 - 23, 0], [0, 1, 0], 15, 1).ring([cx, y1 - 33.4, 0], [0, 1, 0], 16.6, 1.7));
  m.part('pedraClara', marble(seed + 1, 1), (g) => {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + 0.2;
      g.ball([cx + Math.cos(a) * 14.6, y1 - 27.4, Math.sin(a) * 14.6], [3, 3.6, 3]);
    }
  });
  m.part('areia', { bump: [1, 0.4] }, (g) => g.ball([cx, y1 - 33, 0], [14, 2.6, 13]));
  if (kind === 0) {
    m.part('coralMorto', { bump: [0.8, 0.4] }, (g) => g.cone([cx, y1 - 34, 0], [cx + 1, y1 - 48, 0], 3, 2.4));
    const maze = (p) => (Math.abs(noise3(p[0] * 0.2 + seed, p[1] * 0.2, p[2] * 0.2) - 0.5) < 0.07 ? 'algaRubra' : null);
    m.part('coralAmarelo', { k: 2, bump: [1.6, 0.26], paint: maze }, (g) => g.ball([cx + 1, y1 - 63, 0], [18, 17, 17]));
  } else if (kind === 1) {
    tuft(m, [cx - 5, y1 - 34, 1], 5, 36, seed, 'coral');
    tuft(m, [cx + 7, y1 - 34, 4], 4, 26, seed + 2, 'coralRosa');
  } else if (kind === 2)
    for (let i = 0; i < 9; i++) {
      const a = (i / 8 - 0.5) * 2.2;
      const long = 34 - Math.abs(a) * 7 + H(i, 1, seed) * 6;
      const mid = [cx + Math.sin(a) * long * 0.6, y1 - 34 - Math.cos(a * 0.8) * long * 0.75, (i % 3) * 3];
      const tip = [cx + Math.sin(a) * long * 0.98, y1 - 34 - Math.cos(a) * long * 0.98, (i % 3) * 3 + 2];
      m.part(i % 2 ? 'alga' : 'algaEscura', { k: 1, bump: [0.4, 0.4] }, (g) =>
        g.cone([cx + Math.sin(a) * 4, y1 - 34, 0], mid, 1.7, 3).cone(mid, tip, 3, 0.8),
      );
    }
  else tuft(m, [cx, y1 - 34, 0], 4, 9, seed, 'coralMorto');
  return { w: 62, h: y1 + 2, ox: cx, oy: y1, m };
}
/** Tesouro amontoado: moedas, taças, uma coroa e colares; `wide` = meia largura */
function treasure(seed = 1, wide = 30) {
  const m = model();
  const tall = Math.round(wide * 0.62);
  const [cx, y1] = [wide + 8, tall + 22];
  m.part('dourado', { k: 3, bump: [2.2, 0.62] }, (g) =>
    g.ball([cx, y1, 0], [wide, tall, wide * 0.6]).ball([cx - wide * 0.5, y1, 4], [wide * 0.6, tall * 0.6, wide * 0.5]),
  );
  for (let i = 0; i < wide * 1.3; i++) {
    // Moedas soltas por cima do monte
    const [u, v] = [H(i, 1, seed) * 2 - 1, H(i, 2, seed)];
    const x = cx + u * wide * 0.98;
    const y = y1 - Math.sqrt(Math.max(0, 1 - u * u)) * tall * (0.2 + v * 0.8) - 0.6;
    const z = Math.sqrt(Math.max(0, 1 - u * u)) * wide * 0.6 * (1 - v) + 2;
    m.part('dourado', {}, (g) => g.cyl([x, y, z], [x + (H(i, 3, seed) - 0.5) * 1.6, y - 1, z + H(i, 4, seed) * 1.2], 2.9, 0.4));
  }
  const goblet = (x, y, z, lean) => {
    m.push(rotM(0, 0, lean), [x, y, z]);
    m.part('dourado', { k: 0.8 }, (g) =>
      g
        .cyl([0, 0, 0], [0, -1, 0], 4.2, 0.6)
        .cone([0, -1, 0], [0, -7, 0], 1.2, 1)
        .ball([0, -12, 0], [5.2, 6, 5.2])
        .box([0, -18, 0], [8, 6, 8], 0, undefined, true),
    );
    m.part('pano', {}, (g) => g.ball([0, -9.4, 4.8], [1.4, 1.6, 0.8]));
    m.part('breu', {}, (g) => g.ball([0, -12.2, 0], [4.4, 0.7, 4.4]));
    m.pop();
  };
  goblet(cx - wide * 0.56, y1 - tall * 0.66, wide * 0.3, -14);
  if (wide > 24) goblet(cx + wide * 0.62, y1 - tall * 0.3, wide * 0.5, 74);
  m.push(rotM(12, 0, 16), [cx + wide * 0.16, y1 - tall * 0.98, 6]);
  crown(m, 0, 0, 7.4, 8, seed);
  m.part('pano', {}, (g) => g.ball([0, -1, 0], [6, 4.4, 6]));
  m.pop();
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    m.part('perola', {}, (g) => g.ball([cx - wide * 0.3 + t * wide * 0.7, y1 - tall * 0.66 + Math.sin(t * Math.PI) * tall * 0.34, wide * 0.55], 1.5));
  }
  for (let i = 0; i < 4; i++)
    m.part(['lapis', 'pano', 'cristal', 'alga'][i], {}, (g) =>
      g.ball([cx + (H(i, 6, seed) - 0.5) * wide * 1.4, y1 - 3 - H(i, 7, seed) * tall * 0.4, wide * 0.62], [2.4, 2, 1.6], [0, 0, i * 30]),
    );
  return { w: cx * 2, h: y1 + 2, ox: cx, oy: y1, m };
}

export const PALACE_PROPS = { throne, monarch, sentry, harp, harpsichord, fallenLuster, clam, oldDiver, vase, planter, treasure };
