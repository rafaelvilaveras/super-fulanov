// Magias do Ato 2 (Cidade afogada): as 10 armas do Ato 1 viram magias, na mesma tecla e com o mesmo papel.
// Formato "Bestiário vivo" (escolha do usuário, 2026-12-10): cada magia é uma criatura do abismo segurada pela cauda ou
// pela concha. O desenho é plano (SHAPES, pincel limb/blob/tube/dot/line; origem na mão, x ao longo do cano) e `magic`
// enche cada peça de volume, uma apoiada na outra, com pele molhada. Mk II acende as pintas; Mk III é a versão abissal.
// Materiais: body (pele), dark (escuro), accent (espinhos/nadadeiras), core (brilho), flesh (carne), belly (barriga/osso).
import { mat } from './develop.mjs';
import { noise3, rotM } from './sculpt.mjs';
import { whipHandle } from './whip.mjs';

const GLOW = 0x7ff0e0;
const gem = (p, x, y, r) => {
  p.blob(x, y, r, r, 'core');
  p.dot(x - r * 0.35, y - r * 0.35, 0xffffff);
};
const polar = (cx, cy, a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
const spiral = (p, cx, cy, R, turns, mat, w = 0.5) => {
  let prev = null;
  for (let i = 0; i <= turns * 14; i++) {
    const a = (i / 14) * Math.PI * 2,
      r = R * (1 - i / (turns * 14 + 2));
    const pt = [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.85];
    if (prev) p.limb(prev, pt, w, mat);
    prev = pt;
  }
};
// saw (Chicote de Maré): o cabo vem de whip.mjs (gen-sprites troca MAGIC_ART.saw)
const SHAPES = {
  shotgun: {
    forend: [5, -1],
    paint: (p) => {
      // peixe-leão: leque de espinhos
      p.tube([-6, -1], [6, -1], [0.5, 1.2], 'body');
      p.blob(10, -1, 4.5, 2.6, 'body');
      p.blob(10, 0.2, 3.5, 1.2, 'belly');
      for (const a of [-2.4, -2.0, -1.6, -1.2]) p.tube([9, -2], polar(9, -2, a, 7), [0.7, 0.2], 'accent');
      for (const a of [1.2, 1.6, 2.0]) p.tube([9, 0.5], polar(9, 0.5, a, 5), [0.6, 0.2], 'accent');
      p.tube([13, -1], [16, -1], [1.2, 0.6], 'body');
      p.dot(13, -2, 0x101010);
      gem(p, 15.5, -1, 0.8);
    },
  },
  dshotgun: {
    forend: [4, -1],
    paint: (p) => {
      // ouriço na ponta de um osso
      p.limb([-6, -1], [7, -1], 0.9, 'belly');
      p.blob(-6.4, -1, 1.3, 1.3, 'belly');
      for (let k = 0; k < 14; k++) p.tube([12, -1], polar(12, -1, (k / 14) * Math.PI * 2, 7.5), [0.8, 0.15], 'dark');
      p.blob(12, -1, 4, 4, 'accent');
      gem(p, 12, -1, 1.6);
    },
  },
  mg: {
    forend: [6, -1],
    paint: (p) => {
      // peixe-agulha
      p.tube([-6, -1], [2, -1], [0.4, 1], 'body');
      p.tube([-7, -3], [-5, -1], [0.3, 0.6], 'accent');
      p.tube([-7, 1], [-5, -1], [0.3, 0.6], 'accent');
      p.tube([2, -1], [16, -1], [1.6, 1.4], 'body');
      p.tube([2, -0.2], [16, -0.2], [0.7, 0.6], 'belly');
      p.tube([16, -1], [27, -1], [1.0, 0.2], 'dark');
      p.dot(15, -2, 0x101010);
      for (let x = 4; x < 15; x += 2.5) p.dot(x, -2, GLOW);
    },
  },
  grenade: {
    forend: [4, -1],
    paint: (p) => {
      // baiacu inflado
      p.tube([-6, -1], [5, -1], [0.5, 1.1], 'body');
      p.tube([-7, -3], [-5.5, -1], [0.3, 0.6], 'body');
      p.tube([-7, 1], [-5.5, -1], [0.3, 0.6], 'body');
      p.blob(11, -1, 6, 5.5, 'belly');
      p.blob(11, -3, 5, 3.4, 'body');
      for (let k = 0; k < 10; k++) {
        const [x, y] = polar(11, -1, (k / 10) * Math.PI * 2, 6);
        p.tube([x, y], polar(11, -1, (k / 10) * Math.PI * 2, 7.6), [0.4, 0.1], 'dark');
      }
      p.dot(14, -3, 0x101010);
      p.dot(16.5, -0.5, 0x101010);
      gem(p, 11, 0.5, 1.1);
    },
  },
  rocket: {
    forend: [6, -1],
    paint: (p) => {
      // lula: segura pela cabeça, tentáculos atrás
      for (let k = 0; k < 5; k++) p.tube([6, -2.4 + k * 1.1], [-6, -3.5 + k * 2], [0.8, 0.25], 'flesh');
      p.tube([5, -1], [20, -1], [3.2, 2.6, 0.6], 'flesh');
      p.tube([16, -3.5], [21, -1], [0.9, 0.2], 'accent');
      p.tube([16, 1.5], [21, -1], [0.9, 0.2], 'accent');
      p.blob(8.5, -2.4, 1.3, 1.3, 'belly');
      p.dot(8.8, -2.5, 0x101010);
      gem(p, 13, -1, 1.2);
    },
  },
  lightning: {
    forend: [7, -1],
    paint: (p) => {
      // enguia elétrica esticada, boca aberta
      let prev = [-6, -1];
      for (let i = 1; i <= 16; i++) {
        const pt = [-6 + i * 1.5, -1 + Math.sin(i * 0.9) * 1.3];
        p.limb(prev, pt, 0.9 + i * 0.04, 'dark');
        prev = pt;
      }
      p.tube([18, -1], [24, -2], [1.7, 1.2], 'dark');
      p.tube([18, 0], [24, 1.5], [1.2, 0.6], 'dark');
      p.dot(21, -2.6, 0xfff0a0);
      for (let x = -3; x < 17; x += 3) p.dot(x, -1 + Math.sin(((x + 6) / 1.5) * 0.9) * 1.3, 0xfff0a0);
      gem(p, 24.5, -0.5, 0.9);
    },
  },
  rail: {
    forend: [10, -1],
    paint: (p) => {
      // chifre de narval em espiral
      p.blob(-6, -1, 3, 2.2, 'body');
      p.tube([-4, -1], [30, -1], [1.7, 1.3, 0.2], 'belly');
      for (let x = -2; x < 27; x += 2.2) p.line([x, -2.2 + x / 30], [x + 1.4, 0.2 - x / 30], 0x8a7a5a);
      p.dot(-7, -1.8, 0x101010);
      gem(p, 2, -1, 0.9);
    },
  },
  plasma: {
    forend: [5, -1],
    paint: (p) => {
      // peixe-pescador: a isca é o orbe
      p.tube([-6, -1], [4, -1], [0.5, 1.2], 'dark');
      p.blob(9, 0, 5, 4, 'dark');
      p.tube([5, 1.5], [14, 1.5], [0.9, 0.9], 'flesh');
      for (let x = 6; x < 14; x += 1.6) p.tube([x, 1.2], [x + 0.4, -0.6], [0.4, 0.1], 'belly');
      p.limb([8, -3.5], [12, -8], 0.45, 'dark');
      p.limb([12, -8], [16, -6], 0.4, 'dark');
      gem(p, 16.5, -5, 2.6);
      p.dot(7, -1.5, 0xfff0a0);
    },
  },
  disintegrator: {
    forend: [5, -1],
    paint: (p) => {
      // náutilo grande com tentáculos na boca
      p.tube([-6, -1], [5, -1], [0.7, 1.1], 'flesh');
      p.blob(11, -1, 6.2, 6.2, 'belly');
      spiral(p, 11, -1, 5.6, 2, 'accent', 0.55);
      for (let k = 0; k < 4; k++) p.tube([16, -2.6 + k * 1.2], [20, -3.5 + k * 2], [0.6, 0.2], 'flesh');
      gem(p, 11, -1, 1.3);
    },
  },
};

export const MAGIC_IDS = ['saw', ...Object.keys(SHAPES)];
/** Mão de apoio de cada magia, a partir da outra mão */
export const MAGIC_FOREND = { saw: [4, -1], ...Object.fromEntries(Object.entries(SHAPES).map(([id, s]) => [id, s.forend])) };

const WET = { spec: 0.5, gloss: 12, warm: 0.1 };
/** Pele molhada por nível: natural, acesa e abissal (negra com veias rosa) */
export const MAGIC_MATS = (t) => ({
  body: mat([0x5f8688, 0x3f8496, 0x2a3350][t], WET),
  dark: mat([0x3c5054, 0x1c6472, 0x2c2044][t], WET),
  accent: mat([0xc05a48, 0xe8703e, 0x8a3270][t], { spec: 0.25, gloss: 9 }),
  flesh: mat([0xb0785c, 0xcc8058, 0x4a3048][t], WET),
  belly: mat([0xcfc4a0, 0xe0d4ac, 0x5a5070][t], { spec: 0.35, gloss: 10 }),
  core: mat([0xa8d8dc, 0x74f0dc, 0xff62d0][t], { glow: true }),
  pinta: mat([0x7ff0e0, 0x7ff0e0, 0xff7ada][t], { glow: true }),
  bone: mat([0xc4b38e, 0xd2c094, 0x3a3444][t], { spec: 0.2 }),
  sinew: mat([0x7a4a3e, 0x3a6a70, 0x24485a][t], WET),
  fin: mat([0x8a9aa0, 0x46a0a8, 0x2c5066][t], WET),
  grip: mat([0x5a4a3e, 0x4a3a30, 0x24202c][t]),
  eye: mat([0xc8d8e0, 0x9af0e4, 0x7ff0e0][t], { glow: true }),
});

const LIGHTS = new Set([0x7ff0e0, 0xfff0a0, 0xffffff, 0xe8fffa, 0xff6ad8]);
/** Põe a magia no modelo com a cauda em `pivot`, girada `ang` graus; t = nível (0 a 2) */
export function magic(m, id, t, pivot, ang = 0, roll = 0) {
  m.push(rotM(0, 0, ang), [pivot[0], pivot[1], pivot[2] ?? 0]);
  m.push(rotM(roll, 0, 0));
  let i = 0;
  const pecas = []; // superfícies já desenhadas: a peça nova apoia em cima delas
  const topo = (x, y) => {
    let z = -9;
    for (const q of pecas) {
      const v = q(x, y);
      if (v > z) z = v;
    }
    return z;
  };
  const sobe = (x, y, r) => Math.max(0, topo(x, y) + 0.45 - r * 0.6) + i++ * 0.01;
  const pele = (mt) => ({
    k: 0.9,
    bump: [0.12, 0.6],
    paint:
      t && !['core', 'bone', 'eye', 'grip'].includes(mt)
        ? (p) => (noise3(p[0] * 0.62 + 7, p[1] * 0.62 + 3, p[2] * 0.62) > (t === 2 ? 0.77 : 0.8) ? 'pinta' : null)
        : null,
  });
  const cone = (a, b, ra, rb) => {
    const za = sobe(a[0], a[1], ra),
      zb = sobe(b[0], b[1], rb);
    pecas.push((x, y) => {
      const ex = b[0] - a[0],
        ey = b[1] - a[1],
        u = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))),
        r = ra + (rb - ra) * u,
        d = Math.hypot(x - a[0] - ex * u, y - a[1] - ey * u);
      return d > r ? -9 : za + (zb - za) * u + Math.sqrt(r * r - d * d);
    });
    return [[a[0], a[1], za], [b[0] + 0.01, b[1], zb], ra, rb];
  };
  const P = {
    limb: (a, b, r, mt) => {
      const c = cone(a, b, Math.max(0.55, r), Math.max(0.55, r));
      m.part(mt, pele(mt), (g) => g.cone(...c));
    },
    blob: (x, y, rx, ry, mt) => {
      const X = Math.max(0.6, rx),
        Y = Math.max(0.6, ry),
        Z = Math.min(X, Y) * 0.85,
        z0 = sobe(x, y, Z);
      pecas.push((u, v) => {
        const d = ((u - x) / X) ** 2 + ((v - y) / Y) ** 2;
        return d > 1 ? -9 : z0 + Z * Math.sqrt(1 - d);
      });
      m.part(mt, pele(mt), (g) => g.ball([x, y, z0], [X, Y, Z]));
    },
    tube: (a, b, radii, mt) => {
      const q = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      const cs = [];
      for (let k = 0; k < radii.length - 1; k++)
        cs.push(cone(q(k / (radii.length - 1)), q((k + 1) / (radii.length - 1)), Math.max(0.5, radii[k]), Math.max(0.32, radii[k + 1])));
      m.part(mt, pele(mt), (g) => cs.forEach((c) => g.cone(...c)));
    },
    dot: (x, y, c0) => {
      const c = c0 === 0xfff0a0 ? [0xfff0a0, 0x7ff0e0, 0xff6ad8][t] : c0;
      m.spot([x, y, 9], c, { glow: LIGHTS.has(c), bias: 9 });
    },
    line: (a, b, c) => {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.6) || 1;
      for (let k = 0; k <= n; k++) m.spot([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, 9], c, { glow: LIGHTS.has(c), bias: 9 });
    },
  };
  (id === 'saw' ? whipHandle(t) : SHAPES[id].paint)(P);
  m.pop();
  m.pop();
}
