// Itens do chão, power-ups e alvos de treino, esculpidos em 3D (sculpt.mjs) na linha "Relíquias de ferro" (escolha do
// usuário): sangue em frascos cintados, couraças rebitadas, poderes em gaiolas de ferro. A munição tem um desenho por arma
// e, no Ato 2, um por magia. Cada item é um punhado de quadros: balança de um lado para o outro (o líquido fica no nível)
// ou, nos poderes, dá uma volta sem emenda. Saem num atlas só (items.png), animados por src/art/items.ts.
import { develop, mat } from './develop.mjs';
import { model, noise3, render, rotM } from './sculpt.mjs';

const glow = (base, light = 0xffffff, shadow = 0x101030) => mat(base, { glow: true, light, shadow, warm: 0.7, cool: 0.5 });
const MATS = {
  ferro: mat(0x4c515c, { spec: 0.5, gloss: 14, warm: 0.1 }),
  aco: mat(0x8b95a4, { spec: 0.65, gloss: 18, warm: 0.08 }),
  latao: mat(0xb58a3e, { spec: 0.6, gloss: 14 }),
  ouro: mat(0xd6a43a, { spec: 0.7, gloss: 16, light: 0xfff2c0 }),
  cobre: mat(0xb4683a, { spec: 0.5, gloss: 14 }),
  oliva: mat(0x5c6440, { spec: 0.2 }),
  negro: mat(0x2c3038, { spec: 0.4, gloss: 14 }),
  madeira: mat(0x7a5636),
  cortica: mat(0x9a6c42),
  couro: mat(0x6a4228, { spec: 0.15 }),
  pano: mat(0x8a1f2a),
  osso: mat(0xc9b894),
  corda: mat(0xa08a5c),
  palha: mat(0xb08c48),
  estopa: mat(0x8c7450),
  vidro: mat(0x9cc2cc, { spec: 0.9, gloss: 20, light: 0xffffff, shadow: 0x1c3844 }),
  sangue: mat(0xb0142a, { spec: 0.9, gloss: 18, light: 0xffa48c, shadow: 0x2c0410, cool: 0.5 }),
  vermelho: mat(0xb8262c, { spec: 0.35, gloss: 12 }),
  verde: mat(0x3e6a3c, { spec: 0.35, gloss: 12 }),
  laranja: mat(0xd8782c, { spec: 0.35, gloss: 12 }),
  ciano: glow(0x4ad8f4, 0xc8faff, 0x0a5a80),
  azul: glow(0x2f74e8, 0x8ccaff, 0x0c1c70),
  ambar: glow(0xf4a028, 0xffe48c, 0x8a2c08),
  rubro: glow(0xe02440, 0xff8c80, 0x5c0418),
  palido: glow(0x9ab4cc, 0xf0faff, 0x2c3c58),
  esmeralda: glow(0x2cb468, 0x9cf4b0, 0x0a4a38),
  // Ato 2
  nacar: mat(0xb8d2cc, { spec: 0.6, gloss: 10, light: 0xfff0f8, shadow: 0x243850 }),
  concha: mat(0xc89a86, { spec: 0.3, gloss: 10 }),
  coral: mat(0xe0705a, { spec: 0.25 }),
  gelo: mat(0x8cd4ee, { spec: 0.9, gloss: 16, light: 0xffffff, shadow: 0x1c3c78 }),
  alga: mat(0x4a7048),
  ovo: mat(0x58c0ac, { spec: 0.8, gloss: 14, light: 0xf0fff4, shadow: 0x0c3a48 }),
  tinta: mat(0x5a3a94, { spec: 0.7, gloss: 14, light: 0xe0b8ff, shadow: 0x140826 }),
  enguia: mat(0x3a6a72, { spec: 0.6, gloss: 12 }),
  agua: glow(0x5fe0d4, 0xd0fff4, 0x0c5a70),
};

/** Quadro quadrado de trabalho; o item é desenhado em volta do meio */
export const RELIC_SIZE = 64;
const C = RELIC_SIZE / 2;
const rings = (g, n, fn) => {
  for (let i = 0; i < n; i++) fn((i / n) * Math.PI * 2, i);
  return g;
};
/** Líquido: do nível `y` para baixo a superfície é de outro material. O nível não acompanha o balanço do frasco. */
const filled =
  (y, liquid, wave = 0) =>
  (p) =>
    p[1] - C > y + Math.sin((p[0] - C) * 0.5 + wave) * 0.5 ? liquid : null;
const worn =
  (material, limit = 0.62, scale = 0.35) =>
  (p) =>
    noise3(p[0] * scale, p[1] * scale, p[2] * scale) > limit ? material : null;
/** Reflexo no vidro */
const shine = (m, pts, z) => pts.forEach(([x, y]) => m.spot([x, y, z], 0xf6ffff, { glow: false }));

// ---------------------------------------------------------------- vida
function flask(m, r, y, wave, band) {
  const neck = y - r;
  m.part('vidro', { k: 1.6, paint: filled(y - r * 0.3, 'sangue', wave) }, (g) =>
    g.ball([0, y, 0], r).cone([0, neck + 1, 0], [0, neck - 4.4, 0], 2.5, 2.3),
  );
  m.part('vidro', {}, (g) => g.ring([0, neck - 4.6, 0], [0, 1, 0], 2.5, 0.8));
  m.part('cortica', { bump: [0.3, 0.8] }, (g) => g.cyl([0, neck - 4, 0], [0, neck - 8, 0], 2, 0.6));
  m.part(band, {}, (g) =>
    g
      .ring([0, y, 0], [0, 1, 0], r + 0.1, 0.8)
      .ring([0, y, 0], [1, 0, 0], r + 0.1, 0.8)
      .ring([0, neck + 0.6, 0], [0, 1, 0], 2.9, 0.8),
  );
  m.part(band, {}, (g) => g.ball([0, y, r], [1.7, 1.7, 1.2]).cyl([0, y + r - 0.6, 0], [0, y + r + 1.4, 0], r * 0.55, 0.5));
  shine(
    m,
    [
      [-r * 0.5, y - r * 0.5],
      [-r * 0.5 - 1, y - r * 0.5 + 1],
      [-r * 0.5 - 1, y - r * 0.5 + 2],
    ],
    r,
  );
}
function vial(m, x, y, wave) {
  m.push(rotM(), [x, y, 0]);
  m.part('vidro', { k: 1, paint: filled(y - 1.4, 'sangue', wave) }, (g) =>
    g.cyl([0, 7, 0], [0, -3, 0], 3.5, 1.8).cone([0, -3, 0], [0, -7, 0], 2.6, 1.7),
  );
  m.part('cortica', { bump: [0.3, 0.8] }, (g) => g.cyl([0, -7, 0], [0, -10.6, 0], 1.9, 0.5));
  m.part('ferro', {}, (g) => g.ring([0, -6.2, 0], [0, 1, 0], 2.2, 0.7).ring([0, 5.6, 0], [0, 1, 0], 3.5, 0.7));
  shine(
    m,
    [
      [-2, -1],
      [-2, 0],
    ],
    3.4,
  );
  m.pop();
}

// ---------------------------------------------------------------- armadura
/** Couraça; `plate` = metal, `trim` = filetes */
function cuirass(m, k, plate, trim) {
  m.part(plate, { k: 3.2 * k, bump: [0.25, 0.4] }, (g) =>
    g
      .ball([-4 * k, -4 * k, 1], [6.2 * k, 7 * k, 5.4 * k])
      .ball([4 * k, -4 * k, 1], [6.2 * k, 7 * k, 5.4 * k])
      .ball([0, 4.6 * k, 0.6], [7.6 * k, 7 * k, 5.2 * k])
      .ball([0, -13 * k, 1], [5.4 * k, 4.4 * k, 7 * k], undefined, true)
      .ball([-13.4 * k, -5 * k, 0], [4.8 * k, 5.6 * k, 7 * k], undefined, true)
      .ball([13.4 * k, -5 * k, 0], [4.8 * k, 5.6 * k, 7 * k], undefined, true)
      .box([0, 15.4 * k, 0], [14 * k, 4 * k, 10 * k], 0.4, undefined, true),
  );
  m.part(trim, { k: 0.4 }, (g) => g.cone([0, -7 * k, 6.4 * k], [0, 9.6 * k, 5.4 * k], 0.75, 0.6));
  m.part(trim, {}, (g) => {
    for (const s of [-1, 1])
      for (const [x, y, z] of [
        [7.4, 3, 3.6],
        [6.8, 8, 3.2],
        [3.4, -8.6, 5.4],
      ])
        g.ball([s * x * k, y * k, z * k], 0.85);
  });
  m.part('couro', { k: 0.5 }, (g) => {
    for (const s of [-1, 1]) g.cone([s * 6.4 * k, -9.4 * k, 1.6], [s * 5.6 * k, -11 * k, -3], 1.5, 1.3);
    g.ring([0, 10.4 * k, 0], [0, 1, 0], 6.6 * k, 1.1);
  });
}

// ---------------------------------------------------------------- munição do Ato 1
const cartridge = (m, x, y, z, len, r = 0.85) => {
  m.part('latao', {}, (g) => g.cyl([x, y, z], [x, y - len, z], r, 0.25));
  m.part('cobre', { k: 0.3 }, (g) => g.cone([x, y - len, z], [x, y - len - r * 2.6, z], r * 0.85, 0.25));
};
const shell = (m, x, y, z, color, len = 7.6) => {
  m.part('latao', {}, (g) => g.cyl([x, y, z], [x, y - 2.2, z], 2.05, 0.3));
  m.part(color, {}, (g) => g.cyl([x, y - 2.2, z], [x, y - len, z], 1.85, 0.5));
  m.part('negro', {}, (g) => g.cyl([x, y - len + 0.3, z], [x, y - len - 0.15, z], 1, 0.1));
};
const AMMO = {
  /** Caixa de fita: tampa aberta e cartuchos saindo pelo lado */
  mg(m) {
    const P = { bump: [0.2, 0.3], paint: worn('ferro', 0.68) };
    m.part('oliva', P, (g) => g.box([-1, 4, 0], [9, 6.6, 5], 0.7).box([-1, 0.6, 0.6], [7.6, 4, 3.8], 0.2, undefined, true));
    m.part('oliva', P, (g) => g.box([-1, -6, -5.4], [9.2, 4.6, 0.8], 0.4, [-14, 0, 0]));
    m.part('ferro', {}, (g) => g.box([-1, 4, 5.2], [2, 1.6, 0.7], 0.3).box([-1, -2.2, 5], [9.3, 0.7, 0.7], 0.2));
    m.part('ambar', {}, (g) => g.box([-6.6, 6.4, 5.1], [1.3, 1.3, 0.35], 0.1));
    for (let i = 0; i < 6; i++) cartridge(m, -6.4 + i * 2.2, 0.2, 1.4, 4);
    for (let i = 0; i < 6; i++) {
      const a = i / 5;
      m.push(rotM(0, 0, 62 + a * 26), [6.4 + Math.sin(a * 2.6) * 4.6, -4 + a * 13.6, 2]);
      cartridge(m, 0, 2.2, 0, 4);
      m.pop();
    }
  },
  /** Cartuchos vermelhos de pé numa bandeja */
  shotgun(m) {
    for (const [x, z] of [
      [-6.6, -2.6],
      [-2.2, -2.6],
      [2.2, -2.6],
      [6.6, -2.6],
      [-4.4, 2],
      [0, 2],
      [4.4, 2],
    ])
      shell(m, x, 5.6, z, 'vermelho', 11);
    m.part('ferro', { bump: [0.2, 0.4], paint: worn('cobre', 0.7) }, (g) =>
      g.box([0, 6.4, 0], [10.4, 3.6, 5.8], 0.6).box([0, 3.4, 0], [9.4, 3, 4.8], 0.2, undefined, true),
    );
    m.part('latao', {}, (g) => g.box([0, 6.8, 5.9], [4.2, 1.5, 0.4], 0.2));
  },
  /** Bandoleira enrolada com cartuchos verdes, mais grossos */
  dshotgun(m) {
    m.part('couro', { bump: [0.25, 0.4] }, (g) => g.ring([0, 1, -2], [0, 0.32, 1], 8.6, 2.5));
    rings(null, 9, (a) => {
      const [x, y] = [Math.cos(a) * 8.6, 1 + Math.sin(a) * 8.6];
      m.push(rotM(0, 0, (a * 180) / Math.PI + 90), [x, y, 1.4 - Math.sin(a) * 2.6]);
      m.part('latao', {}, (g) => g.cyl([0, 4, 0], [0, 2, 0], 1.75, 0.3));
      m.part('verde', {}, (g) => g.cyl([0, 2, 0], [0, -3.6, 0], 1.6, 0.5));
      m.pop();
    });
    m.part('ouro', {}, (g) => g.box([0, 1, 2], [2.6, 2.6, 0.8], 0.5).box([0, 1, 2.4], [1.4, 1.4, 1], 0.2, undefined, true));
  },
  /** Três granadas de ponta sextavada, cintadas */
  grenade(m) {
    for (const [x, z, y] of [
      [-5.4, 0, 0],
      [5.4, 0, 0],
      [0, 3.6, 1.4],
    ]) {
      m.part('aco', {}, (g) => g.cyl([x, y + 9, z], [x, y - 1, z], 3.7, 0.6));
      m.part('negro', {}, (g) => g.ring([x, y + 4, z], [0, 1, 0], 3.6, 0.6));
      m.part('laranja', {}, (g) => g.ring([x, y - 1, z], [0, 1, 0], 3.2, 1.1));
      m.part('ouro', { k: 0.6 }, (g) => g.cone([x, y - 2, z], [x, y - 8.4, z], 3, 0.8));
    }
    m.part('couro', {}, (g) => g.box([0, 7, 2], [9.8, 1.2, 5.6], 1));
  },
  /** Dois foguetes de ponta guiada, amarrados */
  rocket(m) {
    for (const [x, tilt] of [
      [-4, -9],
      [4, 9],
    ]) {
      m.push(rotM(0, 0, tilt), [x, 2, x < 0 ? 1.6 : -1.6]);
      m.part('oliva', { bump: [0.15, 0.4] }, (g) => g.cyl([0, 9, 0], [0, -7, 0], 2.9, 0.5));
      m.part('laranja', { k: 0.6 }, (g) => g.cone([0, -7.6, 0], [0, -13.4, 0], 2.6, 0.9));
      m.part('ciano', {}, (g) => g.ring([0, -7, 0], [0, 1, 0], 2.8, 0.5));
      for (const a of [0, 90, 180, 270])
        m.part('negro', {}, (g) =>
          g.box([Math.cos((a * Math.PI) / 180) * 3.8, 8.4, Math.sin((a * Math.PI) / 180) * 3.8], [1.9, 2.6, 0.45], 0.3, [0, -a, 0]),
        );
      m.pop();
    }
    m.part('couro', {}, (g) => g.box([0, 3, 0], [7.2, 1.2, 5.4], 1));
    m.part('latao', {}, (g) => g.box([0, 3, 5.4], [1.5, 1.6, 0.6], 0.3));
  },
  /** Pilha com bobina: cobre em volta de um núcleo aceso */
  lightning(m) {
    m.part('negro', {}, (g) => g.box([0, 7, 0], [8, 4, 5], 0.8));
    m.part('ciano', {}, (g) => g.cyl([0, 4, 0], [0, -8, 0], 2, 0.6));
    for (let i = 0; i < 5; i++) m.part('cobre', {}, (g) => g.ring([0, 1.6 - i * 2.3, 0], [0.06, 1, 0], 3.9, 0.95));
    m.part('aco', {}, (g) => g.cyl([0, -8, 0], [0, -10.4, 0], 3, 0.6).cone([-5.6, 4, 2], [-5.6, -1, 2], 0.8).cone([5.6, 4, 2], [5.6, -1, 2], 0.8));
    m.part('ciano', {}, (g) => g.ball([-5.6, -2, 2], 1.1).ball([5.6, -2, 2], 1.1).box([0, 7, 5.1], [4, 0.7, 0.3], 0.2));
  },
  /** Estojo aberto com dois dardos de tungstênio */
  rail(m) {
    m.part('ferro', { bump: [0.15, 0.4] }, (g) => g.box([0, 7.4, 0], [11.6, 2.6, 5], 0.8));
    m.part('latao', {}, (g) => g.box([-8, 7.4, 5.1], [1.3, 1.3, 0.5], 0.2).box([8, 7.4, 5.1], [1.3, 1.3, 0.5], 0.2));
    // De pé, presos por braçadeiras
    for (const [x, tall] of [
      [-6.4, 0],
      [0, 2.4],
      [6.4, 0],
    ]) {
      m.part('aco', { k: 0.4 }, (g) => g.cyl([x, 5, 0], [x, -5 - tall, 0], 2, 0.3).cone([x, -5 - tall, 0], [x, -11.4 - tall, 0], 1.9, 0.25));
      m.part('ciano', {}, (g) => g.ring([x, -1.4 - tall, 0], [0, 1, 0], 1.9, 0.8).ring([x, 1.4 - tall * 0.4, 0], [0, 1, 0], 1.9, 0.6));
      m.part('negro', {}, (g) => g.ring([x, 4, 0], [0, 1, 0], 2, 0.9));
    }
  },
  /** Cilindro de plasma entre tampas de aço */
  plasma(m, t) {
    m.part('azul', { k: 1.4 }, (g) => {
      g.cyl([0, 6, 0], [0, -6, 0], 2.6, 1);
      for (let i = 0; i < 4; i++) g.ball([Math.cos(t * 6.28 + i * 1.6) * 2.2, -5 + i * 3.4, Math.sin(t * 6.28 + i * 1.6) * 2.2], 2);
    });
    for (const y of [-8.4, 8]) m.part('aco', {}, (g) => g.cyl([0, y + 1.8, 0], [0, y - 1.8, 0], 6.2, 0.7).ring([0, y, 0], [0, 1, 0], 6.1, 0.8));
    rings(null, 4, (a) =>
      m.part('ferro', {}, (g) =>
        g.cone([Math.cos(a + 0.8) * 5.6, 7, Math.sin(a + 0.8) * 5.6], [Math.cos(a + 0.8) * 5.6, -7, Math.sin(a + 0.8) * 5.6], 0.85),
      ),
    );
    m.part('latao', {}, (g) => g.ring([0, -11.6, 0], [0, 0, 1], 2, 0.7));
  },
  /** Munição geral: caixote reforçado com um pouco de tudo */
  all(m, t) {
    for (const x of [-7.6, -4.4]) shell(m, x, 2, 1.6, 'vermelho', 10);
    m.push(rotM(0, 0, 14), [1, 0, -1]);
    m.part('oliva', {}, (g) => g.cyl([0, 5, 0], [0, -8, 0], 2.4, 0.4));
    m.part('laranja', { k: 0.5 }, (g) => g.cone([0, -8.4, 0], [0, -13, 0], 2.2, 0.8));
    m.pop();
    m.part('azul', {}, (g) => g.cyl([7, 2, 1], [7, -4.6, 1], 2.4, 0.8));
    m.part('aco', {}, (g) => g.cyl([7, -4.4, 1], [7, -6.6, 1], 2.9, 0.5));
    for (let i = 0; i < 3; i++) cartridge(m, 1.6 + i * 1.9 - (i > 1 ? 0.4 : 0), 1.6, 4.4, 4.6);
    m.part('madeira', { bump: [0.35, 0.35], paint: (p) => (Math.abs(((p[1] + 60) % 4.4) - 2.2) > 2 ? 'couro' : null) }, (g) =>
      g.box([0, 6, 0], [11.4, 5.4, 6.4], 0.5).box([0, 1.6, 0], [10.2, 3, 5.2], 0.2, undefined, true),
    );
    m.part('ouro', {}, (g) => {
      for (const x of [-11, 11]) g.box([x, 6, 0], [1, 5.8, 6.8], 0.4);
      g.ball([0, 6, 6.6], [2.2, 2.2, 0.9]);
    });
    m.part(t % 0.5 < 0.25 ? 'ambar' : 'ouro', {}, (g) => g.box([0, 6, 7.2], [0.5, 1.4, 0.4], 0.1).box([0, 6, 7.2], [1.4, 0.5, 0.4], 0.1));
  },
};

// ---------------------------------------------------------------- munição do Ato 2 (uma oferenda por magia)
/** Concha em leque aberta para cima, com caneluras */
function scallop(m, y, r, material = 'concha') {
  m.part(material, { k: 0.8 }, (g) => {
    for (let i = -4; i <= 4; i++) {
      const a = (i / 4) * 1.15;
      g.cone([0, y + r * 0.5, 0], [Math.sin(a) * r, y - Math.cos(a) * r * 0.42, 3.4 - Math.abs(i) * 0.4], 1.6, 1.9);
    }
    g.ball([0, y + r * 0.55, 0], [3.4, 2, 3]);
  });
}
const OFFERING = {
  /** Agulhas de Coral: feixe de espinhos amarrado com alga */
  mg(m) {
    for (let i = -3; i <= 3; i++)
      m.part(i % 2 ? 'coral' : 'laranja', { k: 0.3 }, (g) =>
        g.cone([i * 0.9, 9, (i % 2) * 1.5], [i * 3.1, -10 + Math.abs(i) * 1.4, (i % 2) * 1.5], 1.5, 0.25),
      );
    m.part('alga', { bump: [0.3, 0.6] }, (g) =>
      g.ring([0, 4.4, 0], [0, 1, 0], 3.4, 1.4).ring([0, 6.6, 0], [0.1, 1, 0], 3, 1.2).cone([3, 5.6, 2], [6.4, 9.6, 2.4], 0.9, 0.4),
    );
  },
  /** Leque de Gelo: cristais abertos em leque sobre uma concha */
  shotgun(m) {
    scallop(m, 6, 9);
    for (let i = -2; i <= 2; i++) {
      const a = i * 0.46;
      const L = 14 - Math.abs(i) * 1.7;
      m.part('gelo', {}, (g) =>
        g
          .cone([Math.sin(a) * 3, 5, 2], [Math.sin(a) * L * 0.8, 4 - Math.cos(a) * L * 0.8, 2], 1.6, 2.1)
          .cone([Math.sin(a) * L * 0.8, 4 - Math.cos(a) * L * 0.8, 2], [Math.sin(a) * L, 4 - Math.cos(a) * L, 2], 2, 0.2),
      );
      m.spot([Math.sin(a) * L * 0.7 - 1, 4 - Math.cos(a) * L * 0.7, 4.4], 0xffffff, { glow: false });
    }
  },
  /** Rajada de Granizo: concha cheia de pedras de gelo */
  dshotgun(m) {
    for (const [x, y, z, r] of [
      [-5, 0, 0, 4],
      [4.6, 0.6, 0.4, 4.2],
      [0, -4.6, -1, 4.2],
      [0, 1.6, 4, 4.2],
      [-3.4, -7.6, -2, 2.4],
      [5.4, -5.6, -1, 2.6],
    ])
      m.part('gelo', { bump: [0.6, 0.5] }, (g) => g.ball([x, y, z], r));
    m.part('concha', { k: 1.2, paint: (p) => (Math.abs((Math.atan2(p[0] - C, p[1] - C + 8) * 9) % 1) < 0.24 ? 'nacar' : null) }, (g) =>
      g.ball([0, 4, 0], [11, 8, 8]).box([0, -6, 0], [14, 8, 12], 0.4, undefined, true),
    );
  },
  /** Bolhas Abissais: cacho de ovos translúcidos */
  grenade(m) {
    for (const [x, y, z, r] of [
      [-5, 3.4, 0, 5],
      [5, 3.6, 0.6, 5],
      [0, -4, -0.6, 5.2],
      [0.4, 5, 4.4, 3.4],
    ]) {
      m.part('ovo', {}, (g) => g.ball([x, y, z], r));
      m.part('tinta', {}, (g) => g.ball([x + 0.6, y + 0.8, z + r * 0.72], [r * 0.36, r * 0.36, r * 0.36]));
      shine(
        m,
        [
          [x - r * 0.45, y - r * 0.45],
          [x - r * 0.45 + 1, y - r * 0.45],
        ],
        z + r,
      );
    }
    m.part('alga', { k: 0.6 }, (g) => g.cone([-3, 9, 0], [-8, 11, 1], 1, 0.4).cone([2, 9, 0], [8, 11, 1], 1, 0.4));
  },
  /** Torpedo de Tinta: bolsa violeta com tentáculos */
  rocket(m, t) {
    m.part('tinta', { k: 2.4 }, (g) => g.ball([0, -1, 0], [6.6, 7.6, 6]).cone([0, -7, 0], [0, -12, 0], 3, 1.4));
    m.part('corda', {}, (g) => g.ring([0, -9.4, 0], [0, 1, 0], 2.6, 0.9));
    for (let i = -2; i <= 2; i++) {
      const s = Math.sin(t * 6.28 + i) * 1.2;
      m.part('tinta', { k: 0.6 }, (g) =>
        g.cone([i * 2, 5, 1], [i * 3 + s, 9.4, 2], 1.4, 0.9).cone([i * 3 + s, 9.4, 2], [i * 3.6 - s, 13, 1], 0.9, 0.35),
      );
    }
    for (const s of [-1, 1]) m.part('ambar', {}, (g) => g.ball([s * 2.8, 1.4, 5.2], [1.4, 1.7, 0.9]));
    shine(
      m,
      [
        [-3, -4],
        [-3, -3],
        [-2, -5],
      ],
      6,
    );
  },
  /** Enguia: filhote enrolado, com o dorso aceso */
  lightning(m) {
    // Duas voltas no chão e o pescoço erguido como o de uma serpente
    const coil = Array.from({ length: 16 }, (_, i) => {
      const a = 0.4 + i * 0.78;
      const r = 9.4 - i * 0.24;
      return [Math.cos(a) * r, 8 + Math.sin(a) * r * 0.34 - i * 0.42, Math.sin(a) * r * 0.8];
    });
    const neck = [coil[15], [-3, -1, 3], [1.6, -5, 3], [0.4, -9.6, 3.4]];
    m.part('enguia', { k: 0.7 }, (g) => {
      for (let i = 1; i < coil.length; i++) g.cone(coil[i - 1], coil[i], 0.8 + i * 0.13, 0.9 + i * 0.13);
      for (let i = 1; i < neck.length; i++) g.cone(neck[i - 1], neck[i], 2.6, 2.4);
      g.ball([0.6, -10.4, 4.4], [3.6, 2.8, 4]);
    });
    m.part('ciano', {}, (g) => {
      for (let i = 1; i < 15; i += 2) if (coil[i][2] > -2) g.ball([coil[i][0], coil[i][1] - 0.4, coil[i][2] + 1.3 + i * 0.1], 1);
      for (const [x, y, z] of [
        [-2.6, -1.6, 5.6],
        [0.8, -5, 5.6],
      ])
        g.ball([x, y, z], 1);
    });
    m.part('ambar', {}, (g) => g.ball([-1, -11, 7.4], 0.95).ball([2.4, -11, 7.4], 0.95));
  },
  /** Arpão: três pontas de osso amarradas */
  rail(m) {
    for (const [x, tilt] of [
      [-4.4, -13],
      [0, 0],
      [4.4, 13],
    ]) {
      m.push(rotM(0, 0, tilt), [x, 1, x ? 0 : 2]);
      m.part('osso', { k: 0.5 }, (g) =>
        g
          .cone([0, 10, 0], [0, -6, 0], 1.3, 1.2)
          .cone([0, -6, 0], [0, -12, 0], 1.7, 0.25)
          .cone([0, -8, 0], [-3.4, -3.6, 0], 0.8, 0.3)
          .cone([0, -8, 0], [3.4, -3.6, 0], 0.8, 0.3),
      );
      m.pop();
    }
    m.part('corda', { bump: [0.4, 0.9] }, (g) => g.box([0, 5, 1], [6, 1.6, 3], 1.4).box([0, 8, 1], [5, 1, 2.6], 0.9));
  },
  /** Orbe Bioluminescente: pérola acesa numa anêmona */
  plasma(m, t) {
    m.part('agua', {}, (g) => g.ball([0, -3.6, 0], 5.6 + Math.sin(t * 6.28) * 0.3));
    rings(null, 9, (a, i) => {
      const s = Math.sin(t * 6.28 + i * 1.4) * 0.9;
      m.part(i % 2 ? 'coral' : 'concha', { k: 0.8 }, (g) =>
        g
          .cone([Math.cos(a) * 3, 8, Math.sin(a) * 3], [Math.cos(a) * 7 + s, 2, Math.sin(a) * 6], 1.8, 1.3)
          .cone([Math.cos(a) * 7 + s, 2, Math.sin(a) * 6], [Math.cos(a) * 6.4 - s, -4, Math.sin(a) * 5], 1.3, 0.9),
      );
    });
    m.part('concha', { bump: [0.4, 0.4] }, (g) => g.ball([0, 9, 0], [6, 3, 5]));
  },
  /** Munição geral: ostra gigante aberta com a pérola acesa */
  all(m, t) {
    m.part('nacar', { k: 1 }, (g) => g.ball([0, -4, -5], [12, 9, 4], [-24, 0, 0]).ball([0, -4, -1.6], [10, 7.6, 3.6], [-24, 0, 0], true));
    m.part('concha', { bump: [0.6, 0.4] }, (g) => g.ball([0, 7, 0], [12.4, 5.4, 8]).box([0, 1, 0], [15, 3, 11], 0.3, undefined, true));
    m.part('coral', { k: 1.4 }, (g) => g.ball([0, 4.4, 1], [9.6, 1.8, 5.6]));
    m.part('agua', {}, (g) => g.ball([0, 0.4, 2], 3.8 + Math.sin(t * 6.28) * 0.25));
    shine(
      m,
      [
        [-1.6, -1.4],
        [-1.6, -0.4],
      ],
      6.4,
    );
    m.part('gelo', {}, (g) => g.ball([-6, 2.4, 3], 2));
    m.part('ovo', {}, (g) => g.ball([6.2, 2.4, 3], 2.2));
  },
};

// ---------------------------------------------------------------- poderes do PvP
/** Gaiola de ferro: aro de frente, um meridiano que gira por trás e garras em cima e embaixo; o miolo fica à vista */
function cage(m, material, turn) {
  const r = 11;
  m.part(material, { bump: [0.2, 0.5] }, (g) => g.ring([0, 0, 0], [0, 0, 1], r, 1.25));
  m.push(rotM(0, turn, 0));
  m.part(material, {}, (g) => g.ring([0, 0, 0], [1, 0, 0], r - 0.4, 0.75));
  m.pop();
  m.part(material, { k: 0.8 }, (g) => {
    for (const s of [-1, 1]) {
      g.cone([0, s * r, 0], [0, s * (r + 4.6), 0], 2.4, 0.4);
      for (const e of [-1, 1]) g.cone([0, s * (r + 0.6), 1], [e * 4.2, s * (r - 3), 2.6], 1.4, 0.6);
      g.ball([s * r, 0, 0], 1.9);
    }
  });
  m.part('ouro', {}, (g) => g.ball([-r, 0, 1.6], 0.95).ball([r, 0, 1.6], 0.95));
}
const CORES = {
  /** Dano x3: três lâminas de cristal em volta de um miolo */
  quad(m, t) {
    m.push(rotM(18, t * 120, 0));
    m.part('azul', { k: 1.2 }, (g) =>
      rings(g.ball([0, 0, 0], 3.6), 3, (a) =>
        g
          .cone([Math.cos(a) * 2, 0, Math.sin(a) * 2], [Math.cos(a) * 8, -5.6, Math.sin(a) * 8], 2.6, 0.3)
          .cone([Math.cos(a) * 2, 0, Math.sin(a) * 2], [Math.cos(a) * 6.6, 6, Math.sin(a) * 6.6], 2.2, 0.3),
      ),
    );
    m.pop();
  },
  /** Velocidade: ampulheta de luz com asas */
  haste(m, t) {
    m.push(rotM(0, 0, t * 180));
    m.part('ambar', { k: 0.8 }, (g) => g.cone([0, -4.4, 0], [0, 0, 0], 4.4, 0.9).cone([0, 4.4, 0], [0, 0, 0], 4.4, 0.9));
    m.part('ouro', {}, (g) => g.cyl([0, -5.6, 0], [0, -7.4, 0], 5.6, 0.4).cyl([0, 5.6, 0], [0, 7.4, 0], 5.6, 0.4));
    m.pop();
  },
  /** Regeneração: coração que bate */
  regen(m, t) {
    const beat = 1 + 0.13 * Math.max(0, Math.sin(t * 12.57)) * (t < 0.5 ? 1 : 0.5);
    m.part('rubro', { k: 2.4 }, (g) =>
      g
        .ball([-3.3 * beat, -2.6 * beat, 0], [4.1 * beat, 4.3 * beat, 3.6])
        .ball([3.3 * beat, -2.6 * beat, 0], [4.1 * beat, 4.3 * beat, 3.6])
        .cone([0, 0.4, 0], [0, 7.4 * beat, 0], 4.2 * beat, 0.5),
    );
  },
  /** Invisibilidade: máscara pálida que some e volta */
  invis(m, t) {
    m.push(rotM(0, Math.sin(t * 6.28) * 38, 0));
    m.part('palido', { k: 1.6 }, (g) =>
      g
        .ball([0, -1.4, 0], [6.4, 7, 3.8])
        .cone([0, 3.4, 0.4], [0, 7, 0], 3.6, 1.8)
        .ball([-2.8, -1.6, 3], [2, 1.7, 3], undefined, true)
        .ball([2.8, -1.6, 3], [2, 1.7, 3], undefined, true)
        .ball([0, 4.4, 3], [2, 0.9, 3], undefined, true),
    );
    m.part('negro', {}, (g) => g.ball([0, 0.4, -0.6], [5, 6, 2.4]));
    m.pop();
  },
  /** Escudo: broquel esmeralda girando */
  shield(m, t) {
    m.push(rotM(0, t * 180, 0));
    m.part('esmeralda', { k: 0.6 }, (g) =>
      g.pol(
        [
          [-6.4, -6.4],
          [0, -8],
          [6.4, -6.4],
          [6, 1.4],
          [0, 8.4],
          [-6, 1.4],
        ],
        1.7,
        0.8,
      ),
    );
    m.part('ouro', {}, (g) => g.box([0, -0.4, 0], [0.8, 6.6, 2.3], 0.3).box([0, -2.6, 0], [5, 0.8, 2.3], 0.3));
    m.pop();
  },
  /** Mega vida: coração de vidro cheio de sangue, coroado de ouro */
  mega(m, t) {
    const beat = 1 + 0.1 * Math.max(0, Math.sin(t * 12.57)) * (t < 0.5 ? 1 : 0.5);
    m.part('sangue', { k: 3, paint: (p) => (noise3(p[0] * 0.3, p[1] * 0.3 - t * 0, 3) > 0.72 ? 'rubro' : null) }, (g) =>
      g
        .ball([-4.4 * beat, -2 * beat, 0], [5.8 * beat, 6 * beat, 5])
        .ball([4.4 * beat, -2 * beat, 0], [5.8 * beat, 6 * beat, 5])
        .cone([0, 2, 0], [0, 10.4 * beat, 0], 5.8 * beat, 0.8),
    );
    m.part('ouro', { k: 0.4 }, (g) => {
      g.ring([0, -8.4, 0], [0, 1, 0], 5, 1.1);
      rings(g, 5, (a) => g.cone([Math.cos(a) * 5, -8.6, Math.sin(a) * 5], [Math.cos(a) * 5.8, -13.4, Math.sin(a) * 5.8], 1.1, 0.4));
    });
    m.part('ambar', {}, (g) => g.ball([0, -11.4, 0], [1.8, 2.8, 1.8]));
    m.part('ouro', { k: 0.3 }, (g) =>
      g.cone([-9.4, -1, 3], [0, 4.4, 6.4], 0.6).cone([0, 4.4, 6.4], [9.4, -1, 3], 0.6).cone([0, 4.4, 6.4], [0, 11, 2], 0.6),
    );
    shine(
      m,
      [
        [-6, -5],
        [-7, -4],
        [-7, -3],
      ],
      6,
    );
  },
};

// ---------------------------------------------------------------- melhorias da campanha
/** Tanque de vida: relicário de sangue entre colunas de ferro, com um coração aceso no meio */
function tank(m, wave) {
  m.part('vidro', { paint: filled(-6, 'sangue', wave) }, (g) => g.cyl([0, 8, 0], [0, -8, 0], 6.4, 1.6));
  m.part('rubro', { k: 1 }, (g) => g.ball([-1.7, -0.4, 6.2], [2, 2, 1]).ball([1.7, -0.4, 6.2], [2, 2, 1]).cone([0, 0.6, 6.2], [0, 3.6, 6], 1.7, 0.4));
  for (const y of [9.4, -9.4]) m.part('ferro', { bump: [0.2, 0.4] }, (g) => g.cyl([0, y + 1.6, 0], [0, y - 1.6, 0], 8.4, 0.7));
  for (const y of [7.4, -7.4]) m.part('ouro', {}, (g) => g.ring([0, y, 0], [0, 1, 0], 7, 0.8));
  rings(null, 4, (a) =>
    m.part('ferro', {}, (g) =>
      g.cone([Math.cos(a + 0.78) * 7.4, 8, Math.sin(a + 0.78) * 7.4], [Math.cos(a + 0.78) * 7.4, -8, Math.sin(a + 0.78) * 7.4], 1),
    ),
  );
  m.part('ouro', { k: 0.5 }, (g) => g.ball([0, -12, 0], 1.8).cone([0, -13, 0], [0, -16, 0], 0.9, 0.4).box([0, -14.6, 0], [2, 0.6, 0.6], 0.2));
  shine(
    m,
    [
      [-4, -5],
      [-4, -4],
      [-4, -3],
      [-4, 0],
    ],
    6.4,
  );
}
/** Pulo duplo: greva alada, asas de osso batendo */
function greave(m, flap) {
  m.part('ferro', { k: 1.4, bump: [0.2, 0.4] }, (g) =>
    g.cone([0, -10, 0], [0, 4, 0], 4.4, 3.4).ball([0, 7, 1], [4, 3.6, 4.4]).cone([0, 8.4, 2], [7.4, 9, 5], 3.4, 2.2),
  );
  m.part('ouro', {}, (g) =>
    g.ring([0, -11, 0], [0, 1, 0], 4.6, 1).ring([0, 3.6, 0], [0, 1, 0], 3.8, 0.8).cone([0.6, -9, 4.2], [0.4, 2, 3.6], 0.8, 0.5),
  );
  m.part('couro', {}, (g) => g.box([2.6, 11.8, 3], [6.6, 1, 3.6], 0.6));
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const a = 0.5 + i * 0.36 + flap;
      const L = 13.6 - i * 2;
      m.part('osso', { k: 0.6 }, (g) =>
        g
          .cone(
            [s * 3.4, -7 + i * 2.6, -1],
            [s * (3.4 + Math.cos(a - 0.5) * L * 0.6), -7 + i * 2.6 - Math.sin(1.4 - a * 0.5) * L * 0.55, -2.4],
            1.3,
            1,
          )
          .cone(
            [s * (3.4 + Math.cos(a - 0.5) * L * 0.6), -7 + i * 2.6 - Math.sin(1.4 - a * 0.5) * L * 0.55, -2.4],
            [s * (3.4 + L * 0.95), -9 + i * 3.4 - Math.sin(1.2 - a * 0.6) * L * 0.6, -3],
            1,
            0.25,
          ),
      );
    }
}
/** Investida: barbatana de nácar rasgando uma onda acesa */
function fin(m, t) {
  m.part('nacar', { k: 1.2, paint: (p) => (Math.abs(((p[0] * 0.5 + p[1] * 0.32 + 60) % 2.6) - 1.3) < 0.24 ? 'concha' : null) }, (g) =>
    g.cone([-5, 7, 0], [2, -4, 0], 4, 2.8).cone([2, -4, 0], [10, -13, 0], 2.8, 0.4).cone([2, 5, 0], [9, -3, 0], 3, 0.4),
  );
  m.part('ouro', {}, (g) => g.cone([-8, 7.4, 1], [4, 8, 2], 1.6, 1.2).ball([-3, 7.4, 3.4], 1.4));
  for (let i = 0; i < 3; i++) {
    const s = Math.sin(t * 6.28 + i * 2);
    m.part('agua', { k: 0.7 }, (g) => g.cone([-14 + i * 1.6 + s * 1.2, -4 + i * 4.4, 0], [-6 + i * 1.8, -5 + i * 4.6, 0], 0.35, 1.1));
  }
  m.part('agua', { k: 1.4 }, (g) => {
    for (let i = 0; i < 8; i++) g.ball([-12 + i * 3.4, 11 + Math.sin(i * 1.1 + t * 6.28) * 1.1, 1.4], [2.3, 1.5, 2.2]);
  });
}

// ---------------------------------------------------------------- alvo de treino
/** Boneco de palha com alvo pintado; com `armor`, veste uma couraça */
function dummy(m, armor) {
  const straw = { k: 1.6, bump: [0.7, 0.55] };
  m.part('madeira', { bump: [0.3, 0.3] }, (g) =>
    g.cone([0, 21, 0], [0, 4, 0], 1.6).box([0, 21.6, 0], [8.4, 1.1, 3], 0.6).box([0, -7, -1.4], [14, 1.4, 1.3], 0.6),
  );
  m.part('estopa', straw, (g) => g.ball([0, -14.6, 0], [5.4, 6, 5.2]).cone([0, -4.6, 0], [0, 6, 0], 7, 5.6));
  m.part('palha', { k: 0.4 }, (g) => {
    for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) g.cone([s * 12, -7, i], [s * 17.4, -7 + i * 2.2, i * 1.4], 1, 0.4);
    for (let i = -3; i <= 3; i++) g.cone([i * 1.4, 10, 1], [i * 2, 15.6 - Math.abs(i) * 0.7, 1], 1, 0.4);
  });
  m.part('corda', {}, (g) => g.ring([0, -9, 0], [0, 1, 0], 3.4, 1).ring([0, 9.6, 0], [0, 1, 0], 4.8, 0.9));
  m.part('negro', {}, (g) =>
    g
      .box([-2, -15.6, 5], [1, 0.5, 0.6], 0.2, [0, 0, 45])
      .box([-2, -15.6, 5], [1, 0.5, 0.6], 0.2, [0, 0, -45])
      .box([2.2, -15.6, 5], [1, 0.5, 0.6], 0.2, [0, 0, 45])
      .box([2.2, -15.6, 5], [1, 0.5, 0.6], 0.2, [0, 0, -45])
      .box([0, -11.6, 5], [2, 0.4, 0.6], 0.2),
  );
  if (armor) {
    m.push(rotM(), [0, 0.6, 2.4]);
    cuirass(m, 0.98, 'aco', 'ouro');
    return m.pop();
  }
  for (const [r, color, z] of [
    [5.6, 'pano', 6.2],
    [3.8, 'osso', 6.7],
    [2, 'pano', 7.2],
  ])
    m.part(color, {}, (g) => g.cyl([0, 0.6, z - 1.2], [0, 0.6, z], r, 0.3));
}

// ---------------------------------------------------------------- lista
/** Balanço: a metade de ida; o jogo volta pelos mesmos quadros */
const SWAY = 7;
const sway = (paint, wide = 30, tilt = 7) => ({
  frames: SWAY,
  yoyo: true,
  draw(m, i) {
    const k = -Math.cos((Math.PI * i) / (SWAY - 1));
    m.push(rotM(8, wide * k, tilt * k), [C, C, 0]);
    paint(m, i / SWAY, k * 1.6);
    m.pop();
  },
});
/** Volta inteira, sem emenda */
const LOOP = 12;
const loop = (paint) => ({
  frames: LOOP,
  yoyo: false,
  draw(m, i) {
    m.push(rotM(8, 0, 0), [C, C, 0]);
    paint(m, i / LOOP);
    m.pop();
  },
});
const still = (paint) => ({ frames: 1, yoyo: false, draw: (m) => (m.push(rotM(4, -14, 0), [C, C, 0]), paint(m), m.pop()) });
const power = (id, material = 'ferro') => loop((m, t) => (CORES[id](m, t), id === 'mega' ? null : cage(m, material, t * 60)));

export const RELICS = {
  vial: sway((m, _t, wave) => vial(m, 0, 0, wave), 24, 10),
  flask: sway((m, _t, wave) => flask(m, 8, 3, wave, 'ferro')),
  flasks: sway((m, _t, wave) => {
    m.push(rotM(), [-4.6, 0, 0]);
    flask(m, 8.6, 2.6, wave, 'latao');
    m.pop();
    vial(m, 9, 3.6, wave);
    m.part('couro', {}, (g) => g.cone([1, 4, 6], [10, 5.4, 3.4], 1, 0.9));
  }),
  shard: sway((m) => {
    m.part('ferro', { k: 0.8, bump: [0.35, 0.4] }, (g) =>
      g.pol(
        [
          [-6, -6],
          [3, -7.4],
          [7, -2],
          [5, 5],
          [-1, 8],
          [-6.4, 3],
        ],
        1.7,
        0.7,
        0,
        false,
        1.2,
      ),
    );
    m.part('aco', {}, (g) => g.cone([-3.4, -4.6, 1.8], [2.6, 4.4, 1.8], 0.7, 0.5));
    m.part('ouro', {}, (g) => g.ball([-3.8, 1.6, 1.8], 1.1).ball([3.8, -3, 1.8], 1.1));
  }, 34),
  vest: sway((m) => cuirass(m, 1, 'ferro', 'aco')),
  heavy: sway((m) => {
    cuirass(m, 1.16, 'aco', 'ouro');
    m.part('pano', { k: 0.6, bump: [0.4, 0.3] }, (g) => g.box([0, 7.4, 7], [3.4, 8.4, 0.8], 0.6));
    m.part('ouro', {}, (g) => g.box([0, 14.6, 7.6], [3.5, 0.6, 0.6], 0.2).ring([0, -11.4, 1], [0, 1, 0.1], 5.8, 1.3));
    for (const s of [-1, 1]) {
      m.part('aco', { k: 0.8 }, (g) => g.ball([s * 11.6, -8, 0.6], [5, 4.6, 5]).ball([s * 13, -4.6, 0.6], [4, 3.6, 4.4]));
      m.part('ouro', {}, (g) => g.ring([s * 12.6, -6.4, 0.6], [s * 0.5, 1, 0], 4.6, 0.6).ball([s * 11.8, -9.6, 5], 1));
    }
  }, 26),
  ...Object.fromEntries(Object.entries(AMMO).map(([id, paint]) => [`ammo-${id}`, sway(paint, 26, 4)])),
  ...Object.fromEntries(Object.entries(OFFERING).map(([id, paint]) => [`offering-${id}`, sway(paint, 22, 5)])),
  quad: power('quad'),
  haste: power('haste'),
  regen: power('regen'),
  invis: power('invis'),
  shield: power('shield'),
  mega: power('mega'),
  tank: sway((m, _t, wave) => tank(m, wave), 30, 4),
  doublejump: loop((m, t) => greave(m, Math.sin(t * 6.28) * 0.34)),
  dash: loop(fin),
  dummy: still((m) => dummy(m, false)),
  'dummy-armor': still((m) => dummy(m, true)),
};

/** Um quadro pronto (atlas.mjs), com o ponto de apoio no meio do item */
export function relic(key, i) {
  const m = model();
  RELICS[key].draw(m, i);
  return { ...develop(render(m, RELIC_SIZE, RELIC_SIZE, { ss: 3 }), MATS), w: RELIC_SIZE, h: RELIC_SIZE, ox: C, oy: C };
}
