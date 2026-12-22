// Skins das armas do cheat MARINE (fuzileiro com a armadura azul do Bastião): formas pesadas no estilo
// gótico-militar, com nomes e desenhos próprios. Acabamento B "Azul do capítulo" (escolha do usuário, 2026-12-10):
// carcaça no azul da armadura, frisos dourados, metal escuro. Mk II acende luzes e a boca; Mk III escurece a carcaça e
// carrega a energia. O desenho é plano (origem no cabo, x ao longo do cano) e inflate.mjs enche de volume.
import { mat, mixLab } from './develop.mjs';
import { inflate } from './inflate.mjs';

const DARK = 0x16141a;
const GLOW = 0x9ad8ff;
const HOT = 0xe8f8ff;

// Peças comuns
const box = (p, x0, x1, y, h, m) => p.tube([x0, y], [x1, y], [h, h], m);
const pistolGrip = (p, m = 'metal') => {
  p.limb([0.4, -0.4], [-0.6, 3.2], 1.3, m);
  p.limb([-0.6, 3.2], [0.2, 3.4], 1, m);
};
/** Selo de cera com tira de pergaminho pendurada */
const seal = (p, x, y) => {
  p.limb([x, y], [x - 0.6, y + 4], 0.6, 'parch');
  p.blob(x, y, 1.3, 1.3, 'seal');
};

const SHAPES = {
  // Pistola de projéteis: corpo quadrado grosso, cano curto com freio
  pistol: {
    name: 'Pistola de Projéteis',
    forend: [3, 1.6],
    paint: (p) => {
      pistolGrip(p, 'casing');
      box(p, -2, 7, -1.8, 1.8, 'casing');
      box(p, 7, 10.5, -1.8, 1.1, 'metal');
      p.limb([0, -3.9], [5, -3.9], 0.5, 'trim');
      p.dot(11, -1.8, DARK);
    },
  },
  // Fuzil de projéteis-foguete: caixa grossa, carregador curvo, cano curto com freio
  mg: {
    name: 'Fuzil de Projéteis',
    forend: [8, 0.6],
    paint: (p) => {
      pistolGrip(p, 'casing');
      box(p, -7, -1, -1.6, 1.8, 'casing');
      box(p, -1, 10, -2, 2.8, 'casing');
      p.tube([4, 1], [5.5, 5.2], [1.6, 1.4], 'metal');
      p.limb([5.5, 5.2], [3.8, 6.4], 1.2, 'metal');
      box(p, 10, 17, -2.4, 1.2, 'metal');
      box(p, 17, 19.5, -2.4, 1.8, 'metal');
      p.dot(20.2, -2.4, DARK);
      p.limb([0, -5.3], [7, -5.3], 0.7, 'trim');
      for (const x of [1, 3, 5, 7]) p.dot(x, -2.6, 0x1a1a1e);
      seal(p, 9, -1);
    },
  },
  // Escopeta de assalto: caixa com bomba grossa e cano protegido
  shotgun: {
    name: 'Escopeta de Assalto',
    forend: [9, 0.8],
    paint: (p) => {
      pistolGrip(p, 'casing');
      box(p, -7, 0, -1.4, 1.8, 'casing');
      box(p, 0, 7, -1.8, 2.3, 'casing');
      box(p, 7, 21, -2.6, 1, 'metal');
      box(p, 7, 16, -0.4, 1.4, 'metal');
      p.limb([8, 0.6], [12, 0.6], 1.4, 'trim');
      for (let x = 9; x < 20; x += 2.5) p.dot(x, -2.6, DARK);
      p.dot(21.6, -2.6, DARK);
    },
  },
  // Escopeta de dois canos empilhados e caixa de cartuchos ao lado
  dshotgun: {
    name: 'Escopeta Gêmea',
    forend: [8, 1],
    paint: (p) => {
      pistolGrip(p, 'casing');
      box(p, -8, 0, -1.2, 2, 'casing');
      box(p, 0, 6, -1.6, 2.6, 'casing');
      box(p, 6, 19, -3, 1, 'metal');
      box(p, 6, 19, -0.6, 1, 'metal');
      p.line([6, -1.8], [19, -1.8], 0x1a1a1e);
      p.blob(3, 1.8, 2.2, 1.6, 'trim');
      p.dot(19.6, -3, DARK);
      p.dot(19.6, -0.6, DARK);
      seal(p, -3, 0.6);
    },
  },
  // Lança-granadas pesado: tubo largo, carregador em caixa
  grenade: {
    name: 'Lança-granadas Pesado',
    forend: [9, 2.4],
    paint: (p) => {
      pistolGrip(p, 'casing');
      box(p, -6, 0, -1.6, 1.8, 'casing');
      box(p, 0, 8, -2, 3, 'casing');
      p.tube([3, 1.4], [3.4, 5], [2.2, 2], 'metal');
      box(p, 8, 17, -2.2, 2.6, 'metal');
      p.limb([16.5, -5], [16.5, 0.6], 0.9, 'trim');
      p.blob(17.6, -2.2, 0.8, 1.8, 'glass');
    },
  },
  // Lança-mísseis em caixa: dois tubos, mira lateral, dois cabos
  rocket: {
    name: 'Lança-mísseis',
    forend: [8.3, 2.6],
    paint: (p) => {
      p.limb([0, 0.3], [-0.5, 3.2], 1.2, 'casing');
      p.limb([8, 0.3], [8.5, 3.2], 1.2, 'casing');
      box(p, -9, 21, -3, 3.2, 'casing');
      for (const y of [-4.4, -1.4]) {
        p.blob(21.4, y, 1, 1.2, 'metal');
        p.dot(21.8, y, DARK);
      }
      p.limb([2, -7], [7, -7], 0.8, 'metal');
      p.blob(7.5, -7, 1, 1, 'glass');
      p.line([-8, -3], [20, -3], 0x1a1a1e);
      p.limb([12, -6.4], [12, 0.4], 0.8, 'trim');
      seal(p, -4, 0);
    },
  },
  // Fuzil de arco: caixa com bobinas expostas e forquilha elétrica na boca
  lightning: {
    name: 'Fuzil de Arco',
    forend: [6, 0.6],
    paint: (p) => {
      pistolGrip(p, 'casing');
      box(p, -6, 0, -1.6, 1.8, 'casing');
      box(p, 0, 7, -2, 2.6, 'casing');
      p.limb([7, -2], [15, -2], 0.9, 'metal');
      for (const x of [8, 10, 12]) p.blob(x, -2, 1, 2.6, 'trim');
      p.limb([15, -2], [19, -4.5], 0.6, 'metal');
      p.limb([15, -2], [19, 0.5], 0.6, 'metal');
      p.dot(19.4, -4.5, 0x9ad8ff);
      p.dot(19.4, 0.5, 0x9ad8ff);
      p.dot(18, -2, 0xc8ecff);
    },
  },
  // Fuzil de precisão longo: cano comprido com aletas, luneta grande
  rail: {
    name: 'Fuzil de Agulha',
    forend: [11, 0.8],
    paint: (p) => {
      pistolGrip(p, 'casing');
      box(p, -8, -1, -1.6, 1.8, 'casing');
      box(p, -1, 8, -2, 2.4, 'casing');
      p.limb([8, -2], [27, -2], 0.8, 'metal');
      for (let x = 9; x < 20; x += 2) p.limb([x, -3.4], [x, -0.6], 0.45, 'metal');
      p.tube([0, -5.8], [8, -5.8], [1.2, 1.3], 'metal');
      p.blob(8.4, -5.8, 0.7, 1.2, 'glass');
      p.dot(27.6, -2, 0xd4f28a);
      seal(p, 4, -0.4);
    },
  },
  // Arma de plasma: bobina grande com aletas de resfriamento e núcleo aceso
  plasma: {
    name: 'Fuzil de Plasma',
    forend: [8, 0.8],
    paint: (p) => {
      pistolGrip(p, 'casing');
      box(p, -6, 0, -1.6, 1.8, 'casing');
      box(p, 0, 5, -2, 2.4, 'casing');
      p.tube([5, -2], [13, -2], [3.2, 3.2], 'metal');
      for (let x = 6; x < 13; x += 1.6) p.limb([x, -5.6], [x, 1.6], 0.45, 'casing');
      p.blob(9.5, -2, 1.8, 1.8, 'glass');
      box(p, 13, 17, -2, 1.3, 'metal');
      p.dot(17.6, -2, 0x9ad8ff);
    },
  },
  // Arma térmica: dois bocais curtos e largos, tanque de combustível atrás
  disintegrator: {
    name: 'Fuzil Térmico',
    forend: [7, 1.6],
    paint: (p) => {
      pistolGrip(p, 'casing');
      p.tube([-7, -2.6], [-1, -2.6], [2.4, 2.4], 'trim');
      box(p, -1, 7, -2.4, 2.8, 'casing');
      p.tube([7, -4], [14, -4], [1.3, 1.8], 'metal');
      p.tube([7, -0.8], [14, -0.8], [1.3, 1.8], 'metal');
      p.blob(14.4, -4, 0.7, 1.6, 'glass');
      p.blob(14.4, -0.8, 0.7, 1.6, 'glass');
      p.limb([1, -5.6], [6, -5.6], 0.7, 'metal');
    },
  },
};

const metal = (c, o) => mat(c, { hard: true, bias: -0.3, gain: 1.3, span: 1.2, warm: 0.06, ...o });
export const MARINE_MATS = (t) => ({
  casing: metal(t >= 2 ? mixLab(0x2e4f94, 0x101014, 0.42) : 0x2e4f94, { spec: 0.35, gloss: 12, bias: -0.22 }),
  metal: metal(0x3a3d46, { spec: 0.45, gloss: 14 }),
  trim: metal(0xc89a3a, { spec: 0.5, gloss: 14, warm: 0.2, bias: -0.2 }),
  seal: mat(0x8a2020, { spec: 0.3 }),
  parch: mat(0xc8b88e),
  glass: mat(GLOW, { glow: true }),
});
export const MARINE_IDS = Object.keys(SHAPES);
export const MARINE_FOREND = Object.fromEntries(Object.entries(SHAPES).map(([id, s]) => [id, s.forend]));
const LIGHTS = new Set([GLOW, HOT, 0x9ad8ff, 0xc8ecff, 0xd4f28a]);

/** Pincel que anota a ponta da arma e o alto da carcaça (onde acendem as luzes dos níveis) */
function watch(p) {
  const seen = { tip: 0, axis: -2, casing: [] };
  const mark = (x, y, r, mt) => {
    if (x + r > seen.tip) Object.assign(seen, { tip: x + r, axis: y });
    if (mt === 'casing') seen.casing.push([x, y - r]);
  };
  return {
    seen,
    pen: {
      ...p,
      limb: (a, b, r, mt) => {
        p.limb(a, b, r, mt);
        mark(a[0], a[1], r, mt);
        mark(b[0], b[1], r, mt);
      },
      blob: (x, y, rx, ry, mt) => {
        p.blob(x, y, rx, ry, mt);
        mark(x, y, rx, mt);
      },
      tube: (a, b, radii, mt) => {
        p.tube(a, b, radii, mt);
        mark(a[0], a[1], radii[0], mt);
        mark(b[0], b[1], radii[radii.length - 1], mt);
      },
    },
  };
}
/** Põe a arma no modelo com o cabo em `pivot`, girada `ang` graus; t = nível (0 a 2) */
export function marineGun(m, id, t, pivot, ang = 0) {
  const lit = {
    paint(p) {
      const { pen, seen } = watch(p);
      SHAPES[id].paint(pen);
      if (t < 1) return;
      const xs = seen.casing.map(([x]) => x);
      const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
      // luzes na carcaça: pontos espaçados no Mk II, filete no Mk III
      for (let x = Math.ceil(x0 + 1); x < x1; x += t >= 2 ? 1 : 3) p.dot(x, seen.axis + 1, GLOW);
      p.blob(seen.tip - 0.6, seen.axis, t >= 2 ? 1.3 : 0.9, t >= 2 ? 1.3 : 0.9, 'glass');
      if (t >= 2) {
        p.dot(seen.tip - 0.6, seen.axis, HOT);
        p.line([x1, seen.axis - 0.5], [seen.tip - 2, seen.axis - 0.5], GLOW);
      }
    },
  };
  inflate(m, lit, t, pivot, ang, { roll: 14, lights: LIGHTS });
}
