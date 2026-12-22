// Silhuetas do primeiro plano (andam a 1,3 da câmera): presas à borda de cima ou de baixo da tela, quase pretas. Baixas
// de propósito: nada aqui pode esconder o jogador ou um inimigo.
import { mat } from '../develop.mjs';
import { boneStack, skull } from './architecture.mjs';
import { PLANE } from '../normals.mjs';
import { Canvas } from './canvas.mjs';
import { fbm, hash, smooth } from './noise.mjs';
import { chain, root } from './ornaments.mjs';
import { Relief, reveal } from './relief.mjs';

/** Bloco de alvenaria quebrado; `up` = cresce do chão (senão desce do teto) */
function chunk(R, x0, y0, x1, y1, seed, up) {
  R.area(x0, y0, x1, y1, (x, y) => {
    const v = up ? y1 - y : y - y0;
    const edge = (y1 - y0) * (0.55 + 0.45 * fbm(x, 1, 30, seed)) - Math.abs(x - (x0 + x1) / 2) * 0.25;
    if (v > edge) return;
    const joint = y % 22 === 0 || (x + (Math.floor(y / 22) % 2) * 17) % 38 === 0;
    R.max(x, y, 4 - (joint ? 1.6 : 0) + fbm(x, y, 8, seed) * 2 - smooth(3, 0, edge - v) * 3, joint ? 'junta' : 'pedra');
  });
}
/** Capim e raízes que sobem do chão */
function weeds(R, w, h, n) {
  for (let k = 0; k < n; k++) {
    let x = 6 + hash(k, 1) * (w - 12);
    const tall = 18 + hash(k, 2) * 34;
    const lean = (hash(k, 3) - 0.5) * 0.7;
    for (let j = 0; j < tall; j++) {
      R.max(Math.round(x), h - 1 - j, 8, 'musgo');
      if (j < tall * 0.6) R.max(Math.round(x) + 1, h - 1 - j, 7.4, 'musgo', -0.05);
      x += lean * (j / tall) * 1.6;
    }
  }
}
/** Monte de crânios */
function skullPile(R, w, h) {
  for (let row = 3; row >= 0; row--)
    for (let k = 0; k < 11 - row * 2.4; k++) {
      const x = w / 2 + (k - (10 - row * 2.4) / 2) * 17 + (hash(k, row, 3) - 0.5) * 6;
      skull(
        R,
        Math.round(x),
        Math.round(h - 8 - row * 13 - hash(k, row) * 4),
        8.4 + hash(k, row, 5) * 1.6,
        12 - row * 3,
        hash(k, row, 7) < 0.5 ? 1 : -1,
      );
    }
  boneStack(R, 4, h, w - 24, 16, 20, 5);
}

/** Quadros: tamanho, borda em que se apoiam e o desenho */
const FRAMES = {
  roots: {
    w: 170,
    h: 130,
    edge: 'top',
    draw(R) {
      chunk(R, 0, 0, 170, 54, 5, false);
      for (const [x, y, length, r, seed] of [
        [30, 20, 74, 5, 3],
        [58, 24, 92, 6, 7],
        [84, 20, 58, 4, 11],
        [118, 20, 84, 5, 14],
        [146, 10, 52, 4, 17],
      ])
        root(R, x, y, length, r, seed);
    },
  },
  rubble: {
    w: 200,
    h: 66,
    edge: 'bottom',
    draw(R) {
      chunk(R, 10, 26, 90, 66, 9, true);
      chunk(R, 96, 38, 190, 66, 12, true);
      weeds(R, 200, 66, 60);
    },
  },
  skulls: { w: 204, h: 66, edge: 'bottom', draw: (R) => skullPile(R, 204, 66) },
  chains: {
    w: 120,
    h: 116,
    edge: 'top',
    draw(R) {
      chunk(R, 0, 0, 120, 30, 21, false);
      for (const [x, y1] of [
        [24, 82],
        [58, 104],
        [92, 64],
      ])
        chain(R, x, 6, y1);
    },
  },
};

/** Um quadro pronto: { w, h, edge, color, normal } sem margem do lado que encosta na borda */
export function silhouette(name, colors) {
  const { w, h, edge, draw } = FRAMES[name];
  const mats = Object.fromEntries(Object.entries(colors).map(([id, c]) => [id, mat(c, { span: 0.8 })]));
  for (const id of ['pedraClara', 'pedraUmida']) mats[id] = mats.pedra;
  const win = { x: 0, y: 0, w, h };
  const R = new Relief(win);
  draw(R);
  const canvas = new Canvas(win);
  canvas.paint(reveal(R, mats), PLANE.front);
  return { edge, ...canvas.cut(win) };
}
