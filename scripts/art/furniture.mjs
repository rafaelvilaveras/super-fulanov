// Os móveis das telas e do HUD: a adaga do cursor, os cantos das molduras, o aro do retrato, os ícones e as marcas de acerto. Os metais
// são os das medalhas: ferro no Ato 1, bronze com pérolas no Ato 2 (sufixos -1 e -2).
import { BUTTONS } from './buttons.mjs';
import { develop, mat } from './develop.mjs';
import { MATS } from './medals.mjs';
import { model, move, render } from './sculpt.mjs';

const { cos, sin, PI } = Math;
const METAL = { 1: { base: 'ferro', field: 'fundo', stud: 'latao' }, 2: { base: 'bronze', field: 'mar', stud: 'nacar' } };
const OWN = {
  ...MATS,
  sangue: mat(0xb0182c, { spec: 0.7, gloss: 14, light: 0xff9a80, shadow: 0x28040e, cool: 0.5 }),
  couro: mat(0x5a2a22, { spec: 0.12, shadow: 0x180810 }),
};

// ---------------------------------------------------------------- esculpidos
/** Adaga deitada, com a ponta para a direita */
function dagger(m) {
  m.part('couro', { k: 0.2 }, (g) => {
    for (let i = 0; i < 5; i++) g.ball([-9.6 + i * 1.7, 0, 0], [1.15, 1.5, 1.4]);
  });
  m.part('ouro', { k: 0.5 }, (g) => {
    g.ball([-12.4, 0, 0], [1.9, 2, 1.8]);
    for (const s of [-1, 1]) g.cone([-1.4, 0, 0], [-0.6, s * 3.4, 0], 1.3, 1.05).cone([-0.6, s * 3.4, 0], [1.2, s * 5.2, 0], 1.05, 0.7);
  });
  m.part('aco', {}, (g) =>
    g.pol(
      [
        [-0.6, -2.1],
        [9, -1.8],
        [15.6, 0],
        [9, 1.8],
        [-0.6, 2.1],
      ],
      0.9,
      0.7,
      0,
    ),
  );
}
/** Canto de moldura: duas chapas em lança e o cravo na quina; sx, sy = para onde fica o lado de dentro */
const corner = (act, sx, sy) => (m) => {
  const { base, stud } = METAL[act];
  m.part(base, { k: 0.4, bump: [0.4, 0.35] }, (g) => {
    const arm = [
      [0, -1.9],
      [11, -1.9],
      [15.4, 0],
      [11, 1.9],
      [0, 1.9],
    ];
    g.pol(
      arm.map(([x, y]) => [x * sx, y]),
      0.8,
      0.4,
      0,
    ).pol(
      arm.map(([x, y]) => [y, x * sy]),
      0.8,
      0.4,
      0,
    );
    g.ball([0, 0, 0.6], [3.6, 3.6, 1.7]);
  });
  m.part(stud, {}, (g) =>
    g
      .ball([0, 0, 2], act === 1 ? [1.7, 1.7, 1.3] : [2, 2, 1.7])
      .ball([9 * sx, 0, 0.9], 0.75)
      .ball([0, 9 * sy, 0.9], 0.75),
  );
};
/** Aro do retrato: argola rebitada com quatro pontas */
const ring = (act) => (m) => {
  const { base, field, stud } = METAL[act];
  m.part(base, { k: 0.5, bump: [0.4, 0.35] }, (g) => {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * 2 * PI;
      g.cone([cos(a) * 15, sin(a) * 15, 0], [cos(a) * 20.4, sin(a) * 20.4, 0], 3, 0.5);
    }
  });
  m.part(field, { bump: [0.4, 0.5] }, (g) => g.cyl([0, 0, -2], [0, 0, 0.4], 15, 0.3));
  m.part(base, { bump: [0.35, 0.35] }, (g) => g.ring([0, 0, 1], [0, 0, 1], 15.4, 1.9));
  m.part(stud, {}, (g) => {
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * 2 * PI;
      g.ball([cos(a) * 15.4, sin(a) * 15.4, 2.8], act === 1 ? 0.95 : 1.15);
    }
  });
};
// Os controles na tela do celular (src/controls/touch.ts): por dentro são vazados, para o jogo aparecer
/** Argola cravejada de um botão; `r` = raio do meio dela */
const hoop =
  (act, r, studs, thick = 2) =>
  (m) => {
    const { base, stud } = METAL[act];
    m.part(base, { bump: [0.35, 0.35] }, (g) => g.ring([0, 0, 1], [0, 0, 1], r, thick));
    m.part(stud, {}, (g) => {
      for (let i = 0; i < studs; i++) {
        const a = ((i + 0.5) / studs) * 2 * PI;
        g.ball([cos(a) * r, sin(a) * r, 1.4 + thick], act === 1 ? 1.1 : 1.35);
      }
    });
  };
/** Base do analógico: a argola e uma ponta para cada lado */
const compass = (act, r) => (m) => {
  hoop(act, r, 12, 2.2)(m);
  m.part(METAL[act].base, { k: 0.4 }, (g) => {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * 2 * PI;
      const at = (d, s) => [cos(a) * d - sin(a) * s, sin(a) * d + cos(a) * s];
      g.pol([at(r - 12, -5.5), at(r - 5, 0), at(r - 12, 5.5), at(r - 10.5, 0)], 0.9, 0.5, 0.4);
    }
  });
};
/** O punho do analógico: um umbo de escudo */
const grip = (act, r) => (m) => {
  const { base, field, stud } = METAL[act];
  m.part(field, { bump: [0.4, 0.5] }, (g) => g.ball([0, 0, -1], [r - 1, r - 1, 5]));
  m.part(base, { bump: [0.35, 0.35] }, (g) => g.ring([0, 0, 1], [0, 0, 1], r, 2).ring([0, 0, 3.4], [0, 0, 1], r * 0.5, 1.1));
  m.part(stud, {}, (g) => {
    g.ball([0, 0, 4], [2.6, 2.6, 2]);
    for (let i = 0; i < 6; i++) g.ball([cos((i / 3) * PI) * r, sin((i / 3) * PI) * r, 3.2], act === 1 ? 1 : 1.2);
  });
};
/** Divisa que aponta para (cos a, sin a), com o bico em `at` */
const chevron = (g, a, [x, y], long, thick) => {
  const turn = ([u, v]) => [x + cos(a) * u - sin(a) * v, y + sin(a) * u + cos(a) * v];
  const [back, wide] = [-long * 0.62, long];
  for (const s of [1, -1]) {
    const arm = [
      [0, 0],
      [back, s * wide],
      [back - thick, s * wide],
      [-thick * 1.5, 0],
    ].map(turn);
    g.pol(s > 0 ? arm : arm.reverse(), 1, 0.5, 0);
  }
};
const leap = (m) => m.part('osso', {}, (g) => (chevron(g, -PI / 2, [0, -10], 9, 4), chevron(g, -PI / 2, [0, 0], 9, 4)));
const rush = (m) => {
  m.part('osso', {}, (g) => (chevron(g, 0, [11, 0], 8, 4), chevron(g, 0, [2, 0], 8, 4)));
  m.part('ouro', {}, (g) => [-4.5, 0, 4.5].forEach((y) => g.cone([-12 + Math.abs(y) * 0.5, y, 0], [-7.4 - Math.abs(y) * 0.6, y, 0], 0.5, 0.9)));
};
const trade = (m) =>
  m.part('osso', {}, (g) => {
    for (const s of [1, -1]) {
      g.cone([-s * 8, s * 4, 0], [s * 3, s * 4, 0], 1.2);
      const head = [
        [s * 9.5, s * 4],
        [s * 2.5, s * 8.6],
        [s * 2.5, -s * 0.6],
      ];
      g.pol(head, 1, 0.5, 0);
    }
  });
const halt = (m) => m.part('osso', {}, (g) => g.box([-3.6, 0, 0], [1.9, 6.4, 1.4], 0.4).box([3.6, 0, 0], [1.9, 6.4, 1.4], 0.4));

/** Gota de sangue engastada: a vida */
function drop(m) {
  m.part('ouro', { k: 0.4 }, (g) =>
    g.ring([0, 1.4, 0], [0, 0, 1], 4.3, 0.75).cone([-3, -1.8, 0], [0, -6.8, 0], 0.8, 0.5).cone([3, -1.8, 0], [0, -6.8, 0], 0.8, 0.5),
  );
  m.part('sangue', { k: 1.4 }, (g) => g.ball([0, 1.6, 0.6], [3.5, 3.4, 2.6]).cone([0, -0.6, 0.6], [0, -5.2, 0], 2.2, 0.4));
  m.spot([-1.6, 0.2, 8], 0xffd8c8);
}
/** Escudo: a armadura */
function shield(m) {
  const rim = [
    [-5, -5.2],
    [0, -6.4],
    [5, -5.2],
    [4.8, 0.6],
    [2.8, 4],
    [0, 6.4],
    [-2.8, 4],
    [-4.8, 0.6],
  ];
  m.part('aco', {}, (g) => g.pol(rim, 1, 0.6, 0));
  m.part('energia', {}, (g) =>
    g.pol(
      rim.map(([x, y]) => [x * 0.62, y * 0.62]),
      0.8,
      0.5,
      1.1,
    ),
  );
  m.part('aco', {}, (g) => g.cone([0, -4.6, 2.2], [0, 4.6, 2.2], 0.55).cone([-3.6, -1, 2.2], [3.6, -1, 2.2], 0.55));
}
/** Caveira pequena: os abates */
function skull(m) {
  m.part('osso', { k: 1.2 }, (g) => g.ball([0, -1.4, 0], [4.8, 4.2, 3]).ball([0, 2.6, 0.4], [2.9, 2, 2.2]));
  m.part('breu', {}, (g) => g.ball([-1.9, -0.6, 2.8], [1.35, 1.35, 1]).ball([1.9, -0.6, 2.8], [1.35, 1.35, 1]).ball([0, 1.5, 3], [0.6, 0.8, 0.6]));
  m.part('breu', {}, (g) => g.cone([-0.9, 4.6, 2.4], [-0.9, 3.4, 2.6], 0.3).cone([0.9, 4.6, 2.4], [0.9, 3.4, 2.6], 0.3));
}
/** Olho num triângulo de ferro: os segredos */
function secret(m) {
  m.part('ouro', { k: 0.5 }, (g) =>
    g.cone([-5.4, 3.8, 0], [0, -5.4, 0], 0.9).cone([0, -5.4, 0], [5.4, 3.8, 0], 0.9).cone([-5.4, 3.8, 0], [5.4, 3.8, 0], 0.9),
  );
  m.part('osso', {}, (g) => g.ball([0, 1, 0], [2.6, 1.7, 1.2]));
  m.part('rubro', {}, (g) => g.ball([0, 1, 1.2], [1.1, 1.3, 0.8]));
}
/** Ampulheta: o tempo */
function hourglass(m) {
  m.part('ouro', {}, (g) =>
    g
      .box([0, -5.6, 0], [4, 0.9, 2], 0.4)
      .box([0, 5.6, 0], [4, 0.9, 2], 0.4)
      .cone([-3.4, -5, 0], [-3.4, 5, 0], 0.55)
      .cone([3.4, -5, 0], [3.4, 5, 0], 0.55),
  );
  m.part('nacar', { k: 0.5 }, (g) => g.cone([0, -4.4, 0], [0, -0.4, 0], 2.7, 0.5).cone([0, 4.4, 0], [0, 0.4, 0], 2.7, 0.5));
  m.part('brasa', {}, (g) => g.cone([0, -2.2, 0.8], [0, -0.4, 0.8], 1.5, 0.4).cone([0, 4.2, 0.8], [0, 2.4, 0.8], 2.2, 0.8));
}
/** Chama: a fúria */
function fury(m) {
  m.part('sangue', { k: 1.6 }, (g) =>
    g
      .ball([0, 2.6, 0], [4.6, 3.8, 2.2])
      .cone([-0.8, 1.4, 0], [0.8, -7.2, 0], 3.1, 0.4)
      .cone([2.8, 1.8, 0], [4.8, -2.6, 0], 1.7, 0.4)
      .cone([-3, 1.8, 0], [-4.6, -1.8, 0], 1.6, 0.4),
  );
  m.part('brasa', { k: 1 }, (g) => g.ball([0, 3.4, 2.4], [2.7, 2.4, 1.2]).cone([-0.2, 2.4, 2.4], [0.6, -3.2, 2], 2, 0.4));
}
/** Boca aberta, só dentes: a fome */
function hunger(m) {
  m.part('carne', { k: 0.8 }, (g) => g.ring([0, 0, 0], [0, 0, 1], 5.2, 1.7));
  m.part('breu', {}, (g) => g.cyl([0, 0, -1.4], [0, 0, 0], 4.6, 0.3));
  m.part('osso', {}, (g) => {
    for (const s of [-1, 1])
      for (const [x, long] of [
        [-2.7, 2.6],
        [0, 3.6],
        [2.7, 2.6],
      ])
        g.cone([x, s * 4.6, 1.2], [x * 0.86, s * (4.6 - long), 1], 1.15, 0.25);
  });
}
const energia = mat(0x3f9ec8, { spec: 0.6, gloss: 14, light: 0xe0fbff, shadow: 0x0a2440 });

/** Peça esculpida → [desenho, meia largura, meia altura] da tela (o apoio fica no meio) */
const SCULPTED = {
  adaga: [dagger, 18, 9],
  ...Object.fromEntries(
    [1, 2].flatMap((act) => [
      ...Object.entries({ no: [1, 1], ne: [-1, 1], so: [1, -1], se: [-1, -1] }).map(([at, [sx, sy]]) => [
        `canto-${at}-${act}`,
        [corner(act, sx, sy), 18, 18],
      ]),
      [`aro-${act}`, [ring(act), 24, 24]],
      [`toque-g-${act}`, [hoop(act, 38, 16, 2.4), 43, 43]],
      [`toque-m-${act}`, [hoop(act, 28.5, 12), 33, 33]],
      [`toque-p-${act}`, [hoop(act, 23.5, 10), 28, 28]],
      [`toque-pp-${act}`, [hoop(act, 16, 8, 1.7), 20, 20]],
      [`toque-base-${act}`, [compass(act, 44), 50, 50]],
      [`toque-punho-${act}`, [grip(act, 19), 24, 24]],
    ]),
  ),
  'toque-pulo': [leap, 14, 14],
  'toque-investida': [rush, 15, 12],
  'toque-troca': [trade, 13, 12],
  'toque-pausa': [halt, 9, 10],
  gota: [drop, 9, 10],
  furia: [fury, 9, 10],
  fome: [hunger, 9, 9],
  escudo: [shield, 9, 10],
  caveira: [skull, 9, 9],
  segredo: [secret, 9, 9],
  ampulheta: [hourglass, 8, 9],
};

// ---------------------------------------------------------------- desenhados ponto a ponto
/** Mouse: inteiro, com um dos botões ou com a roda em ouro */
function mice() {
  const draw = (left, right, wheel) => [
    '..kkkkkkk..',
    `.k${left.repeat(3)}k${right.repeat(3)}k.`,
    `k${left.repeat(4)}${wheel}${right.repeat(4)}k`,
    `k${left.repeat(4)}${wheel}${right.repeat(4)}k`,
    `k${left.repeat(4)}${wheel}${right.repeat(4)}k`,
    `k${left.repeat(4)}k${right.repeat(4)}k`,
    'kkkkkkkkkkk',
    'kbbbbbbbbbk',
    'kbbbbbbbbbk',
    'kbbbbbbbbbk',
    'kdbbbbbbbdk',
    '.kdddddddk.',
    '..kkkkkkk..',
  ];
  return { rato: draw('b', 'b', 'i'), 'rato-esq': draw('g', 'b', 'i'), 'rato-dir': draw('b', 'g', 'i'), 'rato-roda': draw('b', 'b', 'g') };
}
const PALETTE = {
  ...{ '.': null, k: 0x08060a, w: 0xfff4dc, b: 0xe8dcc4, d: 0x9a8f86, i: 0x5a5064, g: 0xf2c46a, o: 0xb8782e, r: 0xe04048, s: 0x7a1622 },
  // Os botões: o plástico, a face do punho, o bronze e as cores dos símbolos
  ...{ c: 0x211b28, e: 0x4a4152, m: 0x6f8f6c, n: 0x8edb82, v: 0xf4705e, a: 0x7cb8f8, p: 0xec9ad4, t: 0x78e0b8 },
};
/** Cada linha é uma fileira de pixels (PALETTE) */
const DRAWN = {
  // Marca de acerto (um dos quatro cantos) e a de abate
  'mira-acerto': ['kk....', 'kwk...', '.kwk..', '..kwk.', '...kwk', '....kk'],
  // Botão do minimapa: olho aberto, semicerrado e fechado
  'olho-visible': [
    '....kkkkk....',
    '..kkbbbbbkk..',
    '.kbbkkkkkbbk.',
    'kbbkkgwgkkbbk',
    'kbbkkgggkkbbk',
    '.kbbkkkkkbbk.',
    '..kkbbbbbkk..',
    '....kkkkk....',
  ],
  'olho-partial': [
    '.............',
    '...kkkkkkk...',
    '.kkdddddddkk.',
    'kddddddddddk.',
    'kddkkgggkkddk',
    '.kddkkkkkddk.',
    '..kkdddddkk..',
    '....kkkkk....',
  ],
  'olho-hidden': [
    '.............',
    '.............',
    'kk.........kk',
    'kik.......kik',
    '.kiikkkkkiik.',
    '..kkiiiiikk..',
    '.kik.kik.kik.',
    '.kk..kik..kk.',
    '......k......',
  ],
  // Munição infinita
  infinito: ['..kkk...kkk..', '.kbbbk.kbbbk.', 'kbkkkbkbkkkbk', 'kbk..kbk..kbk', 'kbkkkbkbkkkbk', '.kbbbk.kbbbk.', '..kkk...kkk..'],
  // O mouse, com a parte de que se fala acesa
  ...mice(),
  // Corvos (ou gaivotas) ao longe, na tela de título: asas em cima, no meio e embaixo
  'corvo-0': ['k.......k', 'kk.....kk', '.kkk.kkk.', '...kkk...', '....k....'],
  'corvo-1': ['.........', '.........', 'kkkk.kkkk', '..kkkkk..', '....k....'],
  'corvo-2': ['.........', '...k.k...', '.kkkkkkk.', 'kk..k..kk', 'k.......k'],
  ...BUTTONS,
  // Setas dos valores que se trocam
  'seta-esq': ['...kk', '..kbk', '.kbbk', 'kbbbk', '.kbbk', '..kbk', '...kk'],
  'seta-dir': ['kk...', 'kbk..', 'kbbk.', 'kbbbk', 'kbbk.', 'kbk..', 'kk...'],
};
export const FURNITURE = [...Object.keys(SCULPTED), ...Object.keys(DRAWN)];

export function fitting(name) {
  if (DRAWN[name]) {
    const rows = DRAWN[name];
    const [w, h] = [rows[0].length + 2, rows.length + 2];
    const grid = () => Array.from({ length: h }, () => Array(w).fill(null));
    const color = grid();
    rows.forEach((row, y) => [...row].forEach((c, x) => (color[y + 1][x + 1] = PALETTE[c])));
    return { color, normal: grid(), glow: grid(), w, h, ox: w / 2, oy: h / 2 };
  }
  const [draw, hw, hh] = SCULPTED[name];
  const m = model();
  draw(m);
  move(m, hw, hh);
  return { ...develop(render(m, hw * 2, hh * 2, { ss: 4, shadowLen: 10 }), { ...OWN, energia }), w: hw * 2, h: hh * 2, ox: hw, oy: hh };
}
