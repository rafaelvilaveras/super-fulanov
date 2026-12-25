// As medalhas das 16 fases (passagem entre as fases e seletor FASES), a corrente que as liga e o lacre dos 100%. São
// relevos esculpidos em 3D (sculpt.mjs): ferro rebitado no Ato 1; bronze esverdeado com cordame no Ato 2.
import { develop, mat } from './develop.mjs';
import { model, noise3, render, rotM, scale } from './sculpt.mjs';

const glow = (base, light, shadow) => mat(base, { glow: true, light, shadow, warm: 0.7, cool: 0.5 });
export const MATS = {
  ferro: mat(0x5a5f6c, { spec: 0.5, gloss: 14, warm: 0.1 }),
  fundo: mat(0x272630, { spec: 0.15, gloss: 8 }),
  aco: mat(0x9aa4b2, { spec: 0.65, gloss: 18, warm: 0.08 }),
  latao: mat(0xb58a3e, { spec: 0.6, gloss: 14 }),
  ouro: mat(0xd9a83c, { spec: 0.75, gloss: 16, light: 0xfff2c0 }),
  osso: mat(0xd0c09c, { spec: 0.15 }),
  pedra: mat(0x8d8f98, { spec: 0.1 }),
  carne: mat(0x8c3038, { spec: 0.5, gloss: 12 }),
  pano: mat(0x75606c, { spec: 0.08 }),
  breu: mat(0x120e14),
  bronze: mat(0x6f7c58, { spec: 0.5, gloss: 12, light: 0xf0e0a0, shadow: 0x0c2830 }),
  mar: mat(0x14333a, { spec: 0.2, gloss: 8, shadow: 0x04101c }),
  onda: mat(0x2f9498, { spec: 0.7, gloss: 12, light: 0xd0fff4, shadow: 0x0a3450, warm: 0.1 }),
  corda: mat(0xa8925e),
  nacar: mat(0xc4dcd6, { spec: 0.6, gloss: 10, light: 0xfff0f8, shadow: 0x243850 }),
  coral: mat(0xe0705a, { spec: 0.3 }),
  lacre: mat(0xa3182c, { spec: 0.7, gloss: 12, light: 0xff9c88, shadow: 0x24040c, cool: 0.5 }),
  fita: mat(0x7c1424, { spec: 0.1 }),
  brasa: glow(0xf49030, 0xffeca0, 0xa02c0c),
  rubro: glow(0xc01c30, 0xff5a48, 0x5c0818),
  vela: glow(0xf4c060, 0xfff4c8, 0x94480c),
  palido: glow(0x9ab4cc, 0xf0faff, 0x2c3c58),
  agua: glow(0x4fd8cc, 0xd8fff4, 0x0c5a70),
};

export const MEDAL = 48;
const C = MEDAL / 2;
const TAU = Math.PI * 2;
const { sin, cos } = Math;
/** Chama fn(ângulo, i) `n` vezes em volta do círculo, a partir de cima */
const around = (n, fn, from = 0) => {
  for (let i = 0; i < n; i++) fn(((i + from) / n) * TAU - TAU / 4, i);
};

// ---------------------------------------------------------------- os dois aros
function ironDisc(m) {
  m.part('ferro', { bump: [0.4, 0.4] }, (g) => {
    around(8, (a) => g.cone([cos(a) * 17, sin(a) * 17, 0], [cos(a) * 22, sin(a) * 22, 0], 2.6, 0.5));
    g.cyl([0, 0, -2], [0, 0, 1.6], 18.6, 0.8);
  });
  m.part('fundo', { bump: [0.5, 0.5] }, (g) => g.cyl([0, 0, -1], [0, 0, 2], 15.4, 0.3));
  m.part('ferro', { bump: [0.3, 0.4] }, (g) => g.ring([0, 0, 1.6], [0, 0, 1], 16.6, 1.7));
  m.part('latao', {}, (g) => around(8, (a) => g.ball([cos(a) * 16.6, sin(a) * 16.6, 3.2], 1.15), 0.5));
}
function bronzeDisc(m) {
  m.part('bronze', { k: 1, bump: [0.5, 0.35] }, (g) => {
    around(12, (a) => g.ball([cos(a) * 17, sin(a) * 17, 0], [4.2, 4.2, 2]));
    g.cyl([0, 0, -2], [0, 0, 1.4], 17.4, 0.8);
  });
  m.part('mar', { bump: [0.5, 0.5] }, (g) => g.cyl([0, 0, -1], [0, 0, 1.9], 15, 0.3));
  // Cordame: gomos inclinados em volta do campo
  m.part('corda', { k: 0.3 }, (g) =>
    around(30, (a) => {
      const [x, y] = [cos(a) * 15.8, sin(a) * 15.8];
      const [tx, ty] = [-sin(a) * 1.3 + cos(a) * 0.8, cos(a) * 1.3 + sin(a) * 0.8];
      g.cone([x - tx, y - ty, 1.9], [x + tx, y + ty, 1.9], 1.25);
    }),
  );
  m.part('nacar', {}, (g) => around(12, (a) => g.ball([cos(a) * 19.4, sin(a) * 19.4, 1.8], 1), 0.5));
}

// ---------------------------------------------------------------- emblemas (cabem num círculo de 13 px)
const EMBLEMS = {
  campo(m) {
    // O eclipse por trás da lápide, na terra remexida
    m.part('vela', {}, (g) => {
      g.ring([0, -4.4, 2.4], [0, 0, 1], 7.4, 1);
      around(16, (a, i) => g.cone([cos(a) * 7.8, -4.4 + sin(a) * 7.8, 2.2], [cos(a) * (i % 2 ? 9.2 : 10.6), -4.4 + sin(a) * (i % 2 ? 9.2 : 10.6), 2], 0.8, 0.2));
    });
    m.part('breu', {}, (g) => g.cyl([0, -4.4, 1], [0, -4.4, 2.8], 6.6, 0.4));
    m.part('pedra', { bump: [0.4, 0.5] }, (g) => g.box([0, 4, 4], [5, 5.6, 1.7], 0.5).cyl([0, -1.4, 2.4], [0, -1.4, 5.7], 5, 0.5));
    m.part('breu', {}, (g) => g.box([0, 1.6, 6.2], [0.75, 4.2, 0.8], 0.2).box([0, -0.2, 6.2], [2.7, 0.75, 0.8], 0.2));
    m.part('ferro', { k: 1.4, bump: [0.8, 0.5] }, (g) =>
      g.ball([-7, 10, 4], [4.2, 2, 2.6]).ball([0, 10.6, 5], [6, 2, 2.8]).ball([7, 10, 4], [4, 2.2, 2.6]),
    );
  },
  cripta(m) {
    m.part('osso', { k: 2.4, bump: [0.3, 0.4] }, (g) =>
      g.ball([0, -3.4, 3], [9.4, 8.6, 6]).ball([0, 4, 3.4], [5.6, 4, 4.4]).ball([-6.2, 1.4, 4], [2.6, 2, 2.6]).ball([6.2, 1.4, 4], [2.6, 2, 2.6]),
    );
    m.part('breu', { k: 0.6 }, (g) => {
      for (const s of [-1, 1]) g.ball([s * 3.7, -1.4, 7.8], [2.7, 2.5, 1.8], [0, 0, s * 18]);
      g.cone([0, 1.6, 8.8], [-0.9, 3.8, 8], 0.5, 0.9).cone([0, 1.6, 8.8], [0.9, 3.8, 8], 0.5, 0.9);
    });
    m.part('osso', {}, (g) => {
      for (let i = -2; i <= 2; i++) g.box([i * 1.95, 7.9 - Math.abs(i) * 0.4, 5.6 - Math.abs(i) * 0.5], [0.8, 1.9, 1], 0.5);
    });
    for (const s of [-1, 1]) m.spot([s * 3.7, -1.2, 12], 0xff8a4a);
  },
  masmorras(m) {
    // Arco de pedra com a grade descida e o cadeado
    m.part('pedra', { bump: [0.4, 0.5] }, (g) => {
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI + (i / 8) * Math.PI;
        g.ball([cos(a) * 9.8, -1.6 + sin(a) * 9.4, 3], [2.4, 2.4, 2.2]);
      }
      for (const s of [-1, 1]) g.box([s * 9.8, 4.4, 3], [2.2, 5.4, 2], 0.7);
    });
    m.part('aco', {}, (g) => {
      for (const x of [-5.4, -1.8, 1.8, 5.4]) {
        const top = -1.6 - Math.sqrt(Math.max(0, 81 - x * x)) + 1;
        g.cone([x, top, 3.6], [x, 8, 3.6], 1, 1).cone([x, 8, 3.6], [x, 11.4, 3.6], 1.2, 0.2);
      }
      for (const y of [-4.6, 5.6]) g.cone([-7.4, y, 2.8], [7.4, y, 2.8], 0.8);
    });
    m.part('ferro', {}, (g) => g.ring([0, -1.8, 5.4], [0, 0, 1], 2.4, 0.8));
    m.part('ouro', {}, (g) => g.box([0, 1.8, 5.8], [3.6, 3, 1.6], 0.8));
    m.part('breu', {}, (g) => g.ball([0, 1.2, 7.6], [0.9, 0.9, 0.6]).cone([0, 1.4, 7.4], [0, 3.2, 7.4], 0.45));
  },
  catedral(m) {
    // Rosácea: pétalas de vidro vermelho presas no ferro
    m.part('ferro', { k: 0.4 }, (g) => {
      g.ring([0, 0, 2.6], [0, 0, 1], 12, 1.2).ring([0, 0, 3], [0, 0, 1], 4, 1.1);
      around(8, (a) => g.cone([cos(a) * 4, sin(a) * 4, 3], [cos(a) * 12, sin(a) * 12, 2.8], 0.85), 0.5);
      around(8, (a) => g.ring([cos(a) * 8.8, sin(a) * 8.8, 2.8], [0, 0, 1], 2.9, 0.55));
    });
    m.part('rubro', {}, (g) => {
      g.ball([0, 0, 2.6], [3.1, 3.1, 1.2]);
      around(8, (a) => g.ball([cos(a) * 8.8, sin(a) * 8.8, 2], [2.5, 2.5, 1]));
    });
    m.part('vela', {}, (g) => g.ball([0, 0, 3.6], [1.3, 1.3, 0.8]));
  },
  fosso(m) {
    // A goela do abismo: dentes de pedra em cima e embaixo, e quem cai no meio
    const teeth = (pts, y0) =>
      m.part('pedra', { k: 1, bump: [0.5, 0.5] }, (g) => pts.forEach(([x, r, y]) => g.cone([x, y0, 2.6], [x * 0.94, y, 4], r, 0.4)));
    teeth(
      [
        [-9, 2.6, -2.4],
        [-4.6, 2.8, 0.6],
        [0.2, 2.9, -3],
        [4.8, 2.8, 1.4],
        [9.2, 2.5, -1.8],
      ],
      -9.6,
    );
    teeth(
      [
        [-9.4, 2.6, 4.6],
        [-5, 2.7, 6.2],
        [0.4, 3, 3.4],
        [5.2, 2.7, 6.6],
        [9.4, 2.4, 5],
      ],
      10.4,
    );
    m.part('palido', {}, (g) =>
      g
        .ball([-0.2, -0.6, 5.4], 1.1)
        .cone([-0.2, 0.2, 5.4], [0.3, 2, 5.4], 0.7, 0.5)
        .cone([-0.2, 0.4, 5.4], [-2.2, -0.9, 5.4], 0.42)
        .cone([0, 0.4, 5.4], [2.2, -0.5, 5.4], 0.42),
    );
  },
  fundicao(m) {
    // Roda dentada com a chama no meio
    m.part('latao', { bump: [0.3, 0.4] }, (g) => {
      g.ring([0, 0, 2.6], [0, 0, 1], 9.6, 1.8);
      around(8, (a) => g.box([cos(a) * 11.8, sin(a) * 11.8, 2.6], [1.7, 1.7, 1.4], 0.4, [0, 0, (a * 360) / TAU]));
    });
    m.part('brasa', { k: 2.2, paint: (p) => (p[1] - C > 1.6 && Math.abs(p[0] - C) < 2.6 ? 'vela' : null) }, (g) =>
      g
        .ball([0, 3.6, 4], [5, 4.4, 2.6])
        .cone([-1.4, 1, 4], [0.6, -4.6, 4], 3.2, 1.6)
        .cone([0.6, -4.6, 4], [-1, -9.6, 4], 1.6, 0.4)
        .cone([3.4, 1.6, 4], [4.4, -3.4, 4], 1.8, 0.3)
        .cone([-3.6, 2, 4], [-4.6, -2, 4], 1.6, 0.3),
    );
  },
  claustro(m) {
    // Monge de capuz sob o arco, com a vela nas mãos
    m.part('pedra', { bump: [0.4, 0.5] }, (g) => {
      for (const s of [-1, 1]) {
        g.box([s * 10, 5, 2.6], [1.7, 6.4, 1.8], 0.6);
        for (let i = 0; i <= 5; i++) {
          const k = i / 5;
          g.ball([s * (10 - 10 * k ** 1.7), -1.4 - 10.6 * sin((k * Math.PI) / 2), 2.6], [2, 2, 1.9]);
        }
      }
    });
    m.part('pano', { k: 2, bump: [0.5, 0.35] }, (g) =>
      g.cone([0, -5.4, 3.6], [0, 1, 3.8], 2.6, 4.6).ball([0, -3.6, 4], [4.4, 5, 3.6]).cone([0, 3, 3.6], [0, 11, 3], 5, 6.8),
    );
    m.part('breu', {}, (g) => g.ball([0, -2.4, 7], [2.7, 3.4, 1.6]));
    m.part('osso', { k: 0.8 }, (g) => g.ball([-1, 6, 8.2], [1.4, 1.7, 1.2]).ball([1, 6, 8.2], [1.4, 1.7, 1.2]));
    m.part('nacar', {}, (g) => g.cyl([0, 5.4, 9], [0, 2.8, 9], 0.8, 0.2));
    m.part('vela', {}, (g) => g.cone([0, 2.2, 9.2], [0, 0.4, 9.2], 0.9, 0.3));
    for (const s of [-1, 1]) m.spot([s * 1.2, -2.6, 12], 0xf4c060);
  },
  covil(m) {
    // O olho na carne, com cílios de osso
    m.part('carne', { k: 2, bump: [1, 0.35] }, (g) => {
      g.ball([0, 0, 1.8], [12.4, 10.6, 2.6]);
      for (const s of [-1, 1])
        for (let i = 0; i <= 6; i++) {
          const k = (i / 6) * 2 - 1;
          g.ball([k * 10.6, s * (6.6 * cos((k * Math.PI) / 2) + 0.4), 4], [2.6, 2, 2.4]);
        }
    });
    m.part('osso', { k: 0.6, paint: (p) => (Math.abs(noise3(p[0] * 0.45, p[1] * 0.45, 3) - 0.5) < 0.035 ? 'carne' : null) }, (g) =>
      g.ball([0, 0, 2.4], [8.6, 5.6, 4.6]),
    );
    m.part('rubro', {}, (g) => g.ball([0, 0, 5], [4.4, 4.4, 2.8]));
    m.part('breu', {}, (g) => g.ball([0, 0, 7.4], [1.1, 3.6, 1]));
    m.part('osso', {}, (g) => {
      for (const s of [-1, 1])
        for (const x of [-6, 0, 6]) g.cone([x, s * (8.4 - Math.abs(x) * 0.32), 4], [x * 1.3, s * (12.8 - Math.abs(x) * 0.4), 3], 1, 0.2);
    });
    m.spot([-2, -2, 12], 0xffffff);
  },
  ressaca(m) {
    // A onda que se dobra e a garra que ela deixou na areia
    const crest = [[-12, 8.4, 3.4], [-9.4, 1.6, 3.6], [-6.4, -4.4, 3.4], [-1.4, -8.6, 3], [4.2, -8.4, 2.4], [7.6, -5, 1.8], [6.4, -1.8, 1.2], [3.6, -2.2, 0.8]];
    m.part('onda', { k: 1.4, bump: [0.35, 0.5] }, (g) => crest.slice(1).forEach(([x, y, r], i) => g.cone([crest[i][0], crest[i][1], 3.4], [x, y, 3.6], crest[i][2], r)));
    m.part('nacar', {}, (g) => crest.slice(3).forEach(([x, y, r]) => g.ball([x + 0.6, y - r * 0.6, 5.4], [1.5, 1, 1])));
    m.part('corda', { k: 1.6, bump: [0.7, 0.4] }, (g) => g.ball([-2, 11, 3.4], [9, 2, 2.4]).ball([7, 10.8, 3.4], [5, 1.8, 2.4]));
    m.part('carne', { k: 1.4, bump: [0.7, 0.4] }, (g) => {
      g.ball([3.4, 8.4, 4.6], [4, 2.6, 2.4]);
      for (const [x, y, x1, y1] of [[0.4, 7.6, -1.8, 3.4], [3.4, 7, 3, 1.8], [6.6, 7.6, 8.2, 3.6]]) g.cone([x, y, 5], [x1, y1, 5.4], 1.6, 1.2);
    });
    m.part('osso', {}, (g) => {
      for (const [x, y, x1, y1] of [[-1.8, 3.4, 0, 0.2], [3, 1.8, 5.2, -0.8], [8.2, 3.6, 10.6, 1.6]]) g.cone([x, y, 5.6], [x1, y1, 6], 1.1, 0.15);
    });
  },
  porto(m) {
    m.part('ouro', { k: 1.2, bump: [0.2, 0.4] }, (g) => {
      g.cone([0, -7, 3.6], [0, 8.6, 3.6], 1.5, 1.8);
      for (const s of [-1, 1]) {
        g.cone([0, 9.4, 3.6], [s * 5.4, 7.6, 3.6], 1.9, 1.6).cone([s * 5.4, 7.6, 3.6], [s * 9.4, 2.2, 3.6], 1.6, 1.1);
        g.cone([s * 9.6, 1.6, 3.6], [s * 6.4, 3.4, 3.6], 1.5, 0.4).cone([s * 9.6, 1.6, 3.6], [s * 11.4, 4.8, 3.6], 1.3, 0.4);
      }
      g.ring([0, -9.4, 3.6], [0, 0, 1], 2.2, 0.95);
    });
    m.part('ferro', {}, (g) => g.cone([-6, -4.8, 4.6], [6, -4.8, 4.6], 1.2).ball([-6.4, -4.8, 4.6], 1.6).ball([6.4, -4.8, 4.6], 1.6));
    m.part('corda', { k: 0.4 }, (g) => {
      for (let i = 0; i < 16; i++) {
        const k = i / 15;
        g.ball([sin(k * 7.4) * 3.4 + 0.6, -8 + k * 15, 5 + cos(k * 7.4) * 2.2], 0.95);
      }
    });
  },
  canais(m) {
    // A roda que abre a comporta, sobre a água que corre
    m.part('latao', { k: 0.5 }, (g) => {
      g.ring([0, -2.4, 4], [0, 0, 1], 8, 1.4).ball([0, -2.4, 4.6], [2.5, 2.5, 2]);
      around(6, (a) => {
        g.cone([cos(a) * 2, -2.4 + sin(a) * 2, 4], [cos(a) * 8, -2.4 + sin(a) * 8, 4], 0.95);
        g.ball([cos(a) * 10.4, -2.4 + sin(a) * 10.4, 4], 1.35).cone([cos(a) * 8, -2.4 + sin(a) * 8, 4], [cos(a) * 10, -2.4 + sin(a) * 10, 4], 0.7);
      });
    });
    m.part('agua', { k: 0.6 }, (g) => {
      for (const [y, x0, x1, p] of [
        [7.6, -10, 10, 0],
        [10.8, -7, 7, 1.6],
      ])
        for (let x = x0; x < x1; x += 1) g.cone([x, y + sin(x * 0.75 + p) * 1, 4.6], [x + 1, y + sin((x + 1) * 0.75 + p) * 1, 4.6], 0.85);
    });
  },
  mercado(m) {
    // A balança, pendendo para um lado
    m.part('ouro', { k: 0.6 }, (g) => {
      g.cone([0, -9.6, 3.4], [0, 8.4, 3.4], 1.1, 1.3).ball([0, -10.4, 3.6], 1.6);
      g.cone([-9.4, -5, 4], [9.4, -8, 4], 1.05);
      g.ball([0, 10, 3.4], [5.4, 1.5, 2.6]).ball([0, 8.4, 3.4], [2.6, 1.3, 2]);
    });
    for (const [x, y, load] of [
      [-9, 4.4, true],
      [9, 0.6, false],
    ]) {
      const top = x < 0 ? -5 : -8;
      m.part('corda', {}, (g) => g.cone([x, top, 4], [x - 3.6, y - 0.6, 4], 0.45).cone([x, top, 4], [x + 3.6, y - 0.6, 4], 0.45));
      if (load)
        m.part('nacar', {}, (g) =>
          g
            .ball([x - 1.2, y - 1.2, 4.4], 1.5)
            .ball([x + 1.2, y - 1.1, 4.4], 1.5)
            .ball([x, y - 2.8, 4.8], 1.4),
        );
      m.part('ouro', {}, (g) => g.ball([x, y, 4], [4.4, 3.4, 3]).box([x, y - 3.4, 4], [6, 3.2, 5], 0.2, undefined, true));
      if (load) m.part('ouro', {}, (g) => g.cone([x - 4.2, y, 5], [x + 4.2, y, 5], 0.6));
      else m.part('ouro', {}, (g) => g.cone([x - 4.2, y, 5], [x + 4.2, y, 5], 0.6));
    }
  },
  farol(m) {
    m.part('vela', {}, (g) => {
      for (const s of [-1, 1])
        g.pol(
          [
            [s * 2.4, -7.2],
            [s * 12.4, -11],
            [s * 13, -4.2],
          ],
          0.5,
          0.2,
          2.2,
        );
    });
    m.part('nacar', { bump: [0.3, 0.4], paint: (p) => (((p[1] - C + 40) / 4.4) % 2 < 1 ? 'coral' : null) }, (g) =>
      g.cone([0, -2.6, 4], [0, 8.6, 4], 2.6, 4),
    );
    m.part('ferro', {}, (g) => {
      g.cyl([0, -3.4, 4], [0, -4.6, 4], 4.2, 0.4);
      for (const x of [-2.4, 2.4]) g.cone([x, -4.6, 5], [x, -9.4, 5], 0.55);
      g.cone([0, -10, 4], [0, -13, 4], 3.4, 0.4);
    });
    m.part('vela', {}, (g) => g.ball([0, -7, 4.4], [2, 2.3, 2]));
    m.part('pedra', { k: 1.4, bump: [0.8, 0.5] }, (g) =>
      g.ball([-4, 10.6, 3.4], [4, 2.4, 2.6]).ball([3.6, 11, 3.4], [4.6, 2.2, 2.6]).ball([0, 9.6, 5], [3.4, 2, 2]),
    );
  },
  cisternas(m) {
    // A gota que cai entre as colunas
    m.part('pedra', { bump: [0.3, 0.5] }, (g) => {
      for (const s of [-1, 1]) {
        g.cone([s * 8.6, -6, 3], [s * 8.6, 8, 3], 1.9, 2.1);
        g.box([s * 8.6, -8, 3.2], [3.2, 1.3, 2.6], 0.5).box([s * 8.6, 9, 3.2], [3, 1.2, 2.6], 0.5);
      }
      for (let i = 0; i <= 6; i++) {
        const a = Math.PI + (i / 6) * Math.PI;
        g.ball([cos(a) * 8, -8.4 + sin(a) * 4, 2.6], [1.8, 1.7, 1.8]);
      }
    });
    m.part('agua', { k: 1.6 }, (g) => g.ball([0, 1.2, 5], [3.8, 3.9, 3]).cone([0, -1, 5], [0, -6.6, 5], 2.4, 0.3));
    m.part('agua', {}, (g) => {
      for (let x = -5; x < 5; x++) g.cone([x, 8.8 + x * x * -0.04, 4], [x + 1, 8.8 + (x + 1) * (x + 1) * -0.04, 4], 0.6);
      for (let x = -3; x < 3; x++) g.cone([x, 11.2, 4], [x + 1, 11.2, 4], 0.5);
    });
    m.spot([-1.6, 0.4, 12], 0xffffff, { h: 2 });
  },
  palacio(m) {
    m.part('ouro', { k: 0.8, bump: [0.2, 0.4] }, (g) => {
      for (let i = -4; i <= 4; i++) g.ball([i * 2.3, 7 + (16 - i * i) * 0.06, 5 - Math.abs(i) * 0.4], [1.8, 2.2, 1.6]);
      for (const [x, h] of [
        [-9.4, -4.4],
        [-4.8, -6.6],
        [0, -9],
        [4.8, -6.6],
        [9.4, -4.4],
      ])
        g.cone([x * 0.86, 5.4, 4.6], [x, h + 1.4, 4], 2.1, 0.5);
    });
    m.part('nacar', {}, (g) => {
      for (const [x, h] of [
        [-9.4, -4.4],
        [-4.8, -6.6],
        [0, -9],
        [4.8, -6.6],
        [9.4, -4.4],
      ])
        g.ball([x, h, 4.4], x ? 1.4 : 1.8);
      for (const x of [-7.4, 7.4]) g.ball([x, 7.2, 6.4], 1.1);
    });
    m.part('coral', {}, (g) => g.ball([0, 7.6, 7.2], [2.2, 1.8, 1.4]));
    m.part('agua', {}, (g) => {
      for (const s of [-1, 1]) g.ball([s * 4.3, 7.6, 6.8], [1.3, 1.3, 1]);
    });
  },
  fenda(m) {
    // Concha em caracol, com a luz do fundo na boca
    m.part(
      'nacar',
      {
        k: 0.7,
        bump: [0.2, 0.4],
        paint: (p) => (sin(Math.atan2(p[1] - C, p[0] - C) * 11 + Math.hypot(p[0] - C, p[1] - C) * 0.5) > 0.82 ? 'coral' : null),
      },
      (g) => {
        for (let i = 0; i < 44; i++) {
          const k = i / 43;
          const a = 0.5 + k * TAU * 2.1;
          const r = 1.2 + k ** 1.25 * 8.6;
          g.ball([cos(a) * r, sin(a) * r - 0.4, 3 + (1 - k) * 2.4], 0.9 + k * 3.1);
        }
      },
    );
    m.part('breu', {}, (g) => g.ball([9.4, 5.6, 5.6], [2.6, 2.2, 2.2], [0, 0, 30]));
    m.part('agua', {}, (g) => g.ball([9, 5.2, 7.2], [1.5, 1.4, 1]));
  },
};

// ---------------------------------------------------------------- corrente e lacre
/** Trecho de corrente deitada, entre duas medalhas: um elo de frente, um de lado... (emenda nas pontas) */
function chain(m, metal) {
  for (let i = 0; i < 4; i++) {
    const x = -12 + i * 8;
    if (i % 2) m.part(metal, {}, (g) => g.cone([x - 4.4, 0, 1.4], [x + 4.4, 0, 1.4], 1.1));
    else
      m.part(metal, { k: 0.5 }, (g) => {
        for (const s of [-1, 1])
          g.cone([x - 2.6, s * 2.2, 0], [x + 2.6, s * 2.2, 0], 1)
            .cone([x + s * 4.4, -1, 0], [x + s * 4.4, 1, 0], 1)
            .cone([x + s * 2.8, -2.1, 0], [x + s * 4.4, -0.8, 0], 1)
            .cone([x + s * 2.8, 2.1, 0], [x + s * 4.4, 0.8, 0], 1);
      });
  }
}
/** Lacre de cera com duas pontas de fita: a fase fechada a 100% */
function seal(m) {
  for (const s of [-1, 1])
    m.part('fita', { bump: [0.3, 0.3] }, (g) =>
      g.pol(
        [
          [s * 1, 4],
          [s * 7, 4],
          [s * 10.6, 17.6],
          [s * 7.2, 15.4],
          [s * 4.6, 18.4],
        ],
        0.7,
        0.3,
        -2,
      ),
    );
  m.part('lacre', { k: 1.6, bump: [0.5, 0.35] }, (g) => {
    g.cyl([0, 0, -1], [0, 0, 1.6], 9.6, 1);
    around(9, (a, i) => g.ball([cos(a) * (9 + (i % 3) * 0.7), sin(a) * (9 + (i % 2) * 0.8), 0.4], [2.9, 2.9, 1.8]));
  });
  m.part('lacre', {}, (g) => g.ring([0, 0, 1.8], [0, 0, 1], 7.6, 0.8));
  m.part('ouro', { k: 0.8 }, (g) => {
    around(5, (a) => g.cone([0, 0, 2.6], [cos(a) * 5.4, sin(a) * 5.4, 2.4], 1.9, 0.3));
  });
}

const medalsOfAct1 = Object.keys(EMBLEMS).indexOf('covil') + 1;
const medals = Object.entries(EMBLEMS).map(([room, emblem], i) => [
  room,
  (m) => {
    (i < medalsOfAct1 ? ironDisc : bronzeDisc)(m);
    emblem(m);
  },
]);
/** Peça → [desenho, vezes o tamanho]: a medalha grande é esculpida grande, não ampliada */
const PIECES = {
  ...Object.fromEntries(
    medals.flatMap(([room, draw]) => [
      [`medalha-${room}`, [draw, 1]],
      [`medalhao-${room}`, [draw, 2]],
    ]),
  ),
  'elos-1': [(m) => chain(m, 'ferro'), 1],
  'elos-2': [(m) => chain(m, 'bronze'), 1],
  lacre: [seal, 1.25],
  'lacre-menor': [seal, 0.5],
};
export const MEDALS = Object.keys(PIECES);

/** Uma peça pronta (atlas.mjs), com o apoio no meio */
export function medal(name) {
  const [draw, k] = PIECES[name];
  const m = model();
  m.push(rotM(), [C, C, 0]);
  draw(m);
  m.pop();
  if (k !== 1) {
    // A pintura das peças é escrita no tamanho 1
    for (const g of m.groups) {
      const { paint } = g;
      if (paint)
        g.paint = (p, n) =>
          paint(
            p.map((v) => v / k),
            n,
          );
    }
    scale(m, k);
  }
  const size = Math.ceil(MEDAL * k);
  return { ...develop(render(m, size, size, { ss: 3, shadowLen: 16 * Math.max(1, k) }), MATS), w: size, h: size, ox: C * k, oy: C * k };
}
