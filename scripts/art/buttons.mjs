// Os botões do controle e os da tela do celular em tamanho de texto, para as placas que ensinam e a tela CONTROLES. Cada peça é uma
// lista de fileiras de pixels, nas cores de PALETTE (furniture.mjs):
//   botao-<a b x y>, botao-<xis bola quadrado triangulo>, botao-<um dois tres quatro>   os da direita, de cada marca de controle
//   pad-<anda baixo mira cruz>    os analógicos (L e R) e o direcional; com o final -on, empurrados
//   dedo-<anda baixo pula ataca-1 ataca-2 braco investida troca pausa>   os da tela
const LETTERS = {
  a: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  b: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  x: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  xis: ['#.....#', '.#...#.', '..#.#..', '...#...', '..#.#..', '.#...#.', '#.....#'],
  bola: ['..###..', '.#...#.', '#.....#', '#.....#', '#.....#', '.#...#.', '..###..'],
  quadrado: ['#######', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '#######'],
  triangulo: ['...#...', '...#...', '..#.#..', '..#.#..', '.#...#.', '.#...#.', '#######'],
};
/** Letra pequena, para o punho dos analógicos */
const SMALL = { L: ['#..', '#..', '#..', '#..', '###'], R: ['##.', '#.#', '##.', '#.#', '#.#'] };

/** Desenhos do meio dos botões da tela, já nas cores deles */
const ICONS = {
  pula: ['....b....', '...bbb...', '..bb.bb..', '.bb...bb.', '....b....', '...bbb...', '..bb.bb..', '.bb...bb.'],
  // A arma de fogo, no Ato 1, e a lâmina, no 2
  'ataca-1': ['.bbbbbbbbb', 'bdddddddbb', 'bbbbbbbb..', '.bbb.d....', '.bbb.d....', 'bbb.d.....', 'bbb.......'],
  'ataca-2': [
    '.........bb',
    '........bwb',
    '.......bwb.',
    '......bwb..',
    '.....bwb...',
    '.g..bwb....',
    '.gggwb.....',
    '...ggb.....',
    '..o.gg.....',
    '.oo..gg....',
    'oo.........',
  ],
  braco: ['....rrrbb..', '..rrr...bb.', '.rrrr....b.', 'rrrrrrrbb..', 'rrrrr...bb.', 'rrrrrrrb.b.', '.rrrr..bb..', '...rrr..b..', '...........'],
  investida: ['b...b....', 'bb..bb...', '.bb..bb..', '..bb..bb.', '...bb..bb', '..bb..bb.', '.bb..bb..', 'bb..bb...', 'b...b....'],
  troca: ['..b......', '.bb......', 'bbbbbbbb.', '.bb......', '..b...b..', '......bb.', '.bbbbbbbb', '......bb.', '......b..'],
  pausa: ['bb..bb', 'bb..bb', 'bb..bb', 'bb..bb', 'bb..bb', 'bb..bb', 'bb..bb'],
};

const canvas = (r) => Array.from({ length: 2 * r + 1 }, () => Array(2 * r + 1).fill('.'));
const done = (grid) => grid.map((row) => row.join(''));
/** Disco de raio `r` em volta de (cx, cy): `edge` por fora, `face` dentro; `lit` clareia a beirada de cima */
function disc(grid, cx, cy, r, { edge = 'k', face, lit }) {
  grid.forEach((row, y) =>
    row.forEach((_, x) => {
      const [dx, dy] = [x - cx, y - cy];
      const d = Math.hypot(dx, dy);
      if (d > r + 0.35) return;
      row[x] = d > r - 0.65 ? edge : lit && d > r - 1.65 && dy < -Math.abs(dx) * 0.4 ? lit : face;
    }),
  );
}
/** Põe um desenho com o meio em (cx, cy); `ink` = a cor de quem só tem '#' */
function stamp(grid, rows, cx, cy, ink) {
  const [x0, y0] = [Math.round(cx - (rows[0].length - 1) / 2), Math.round(cy - (rows.length - 1) / 2)];
  rows.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && (grid[y0 + y][x0 + x] = ink ?? c)));
}

/** Botão redondo de plástico escuro, com o símbolo aceso */
function round(rows, ink) {
  const grid = canvas(8);
  disc(grid, 8, 8, 8, { face: 'c' });
  disc(grid, 8, 8, 7.2, { edge: 'i', face: 'c' });
  stamp(grid, rows, 8, 8, ink);
  return done(grid);
}

const SIDES = { cima: [0, -1], baixo: [0, 1], esq: [-1, 0], dir: [1, 0] };
/** Analógico visto de cima: a base com as quatro setas (as de `lit` em ouro) e o punho, que vai para `push` quando empurrado */
function stick(lit, push, { letter, ring = 'i' } = {}) {
  const grid = canvas(9);
  disc(grid, 9, 9, 9, { face: 'c' });
  disc(grid, 9, 9, 8.2, { edge: ring, face: 'c' });
  for (const [side, [sx, sy]] of Object.entries(SIDES))
    for (let k = 0; k < 2; k++)
      for (let s = -k; s <= k; s++) {
        const [along, across] = [6.4 - k, s];
        grid[Math.round(9 + sy * along + sx * across)][Math.round(9 + sx * along + sy * across)] = lit.includes(side) ? 'g' : ring;
      }
  const [px, py] = push ? SIDES[push].map((v) => v * 3) : [0, 0];
  disc(grid, 9 + px, 9 + py, 4, { face: 'e', lit: 'd' });
  if (letter) stamp(grid, SMALL[letter], 9 + px, 9 + py, 'b');
  else grid[9 + py][9 + px] = 'g';
  return done(grid);
}
/** O direcional */
function cross() {
  const grid = canvas(8);
  const inside = (x, y, r) => Math.min(Math.abs(x - 8), Math.abs(y - 8)) <= 2 + r && Math.max(Math.abs(x - 8), Math.abs(y - 8)) <= 6 + r;
  grid.forEach((row, y) => row.forEach((_, x) => (row[x] = inside(x, y, 0) ? 'e' : inside(x, y, 1) ? 'k' : '.')));
  for (const side of ['esq', 'dir']) {
    const [sx] = SIDES[side];
    for (let k = 0; k < 3; k++) for (let s = -k; s <= k; s++) if (Math.abs(s) < 3) grid[8 + s][8 + sx * (6 - k)] = 'g';
  }
  return done(grid);
}
/** Botão da tela: o aro de ferro (Ato 1) ou de bronze (Ato 2), com o desenho dentro */
function hoop(rows, act = 1) {
  const grid = canvas(9);
  disc(grid, 9, 9, 9, { face: 'c' });
  disc(grid, 9, 9, 8.2, { edge: act === 2 ? 'm' : 'i', face: 'c' });
  for (const [x, y] of [
    [9, 1],
    [17, 9],
    [9, 17],
    [1, 9],
  ])
    grid[y][x] = act === 2 ? 'w' : 'g';
  stamp(grid, rows, 9, 9);
  return done(grid);
}

/** Um analógico parado e empurrado */
const pushed = (name, lit, push, look) => ({ [name]: stick(lit, null, look), [`${name}-on`]: stick(lit, push, look) });

export const BUTTONS = {
  'botao-a': round(LETTERS.a, 'n'),
  'botao-b': round(LETTERS.b, 'v'),
  'botao-x': round(LETTERS.x, 'a'),
  'botao-y': round(LETTERS.y, 'g'),
  'botao-xis': round(LETTERS.xis, 'a'),
  'botao-bola': round(LETTERS.bola, 'v'),
  'botao-quadrado': round(LETTERS.quadrado, 'p'),
  'botao-triangulo': round(LETTERS.triangulo, 't'),
  // Os mesmos quatro, sem cor: nos controles da Nintendo as letras trocam de lugar
  'botao-um': round(LETTERS.b, 'b'),
  'botao-dois': round(LETTERS.a, 'b'),
  'botao-tres': round(LETTERS.y, 'b'),
  'botao-quatro': round(LETTERS.x, 'b'),
  ...pushed('pad-anda', ['esq', 'dir'], 'dir', { letter: 'L' }),
  ...pushed('pad-baixo', ['baixo'], 'baixo', { letter: 'L' }),
  ...pushed('pad-mira', Object.keys(SIDES), 'dir', { letter: 'R' }),
  'pad-cruz': cross(),
  ...pushed('dedo-anda', ['esq', 'dir'], 'dir'),
  ...pushed('dedo-baixo', ['baixo'], 'baixo'),
  ...pushed('dedo-cima', ['cima'], 'cima'),
  ...Object.fromEntries(
    Object.entries(ICONS).map(([name, rows]) => [`dedo-${name}`, hoop(rows, name === 'ataca-2' || name === 'braco' || name === 'investida' ? 2 : 1)]),
  ),
};
