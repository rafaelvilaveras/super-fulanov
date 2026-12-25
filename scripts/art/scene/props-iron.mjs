// Objetos da Fortaleza enferrujada, no mesmo formato de props.mjs: guarita, celas, sala de tortura, arsenal e fundição.
import { model, noise3, rotM } from '../sculpt.mjs';
import { hash as H } from './noise.mjs';

const rust = (seed = 0, limit = 0.6) => ({
  bump: [0.3, 0.4],
  paint: (p) => (noise3(p[0] * 0.22 + seed, p[1] * 0.2, p[2] * 0.2) > limit ? 'ferrugem' : null),
});
const wood = (seed = 0) => ({ bump: [0.35, 0.3], paint: (p) => (noise3(p[0] * 0.14 + seed, p[1] * 0.5, p[2] * 0.2) > 0.58 ? 'madeira2' : null) });
const FLAME = 0xffc860;
const wick = (m, x, y, z) => {
  m.spot([x, y - 1, z], 0xfff0b0);
  m.spot([x, y - 2, z], FLAME);
  m.spot([x, y - 3, z], 0xf08a30);
};

/** Barril com aros; `open` = sem tampa */
export function barrel(seed = 1, open = false) {
  const m = model();
  const [cx, y1] = [15, 36];
  if (open) m.push(rotM(-14, 0, 0), [0, 0, 0]);
  m.part('madeira', wood(seed), (g) => {
    g.cone([cx, y1 - 16, 0], [cx, y1 - 1, 0], 12, 9.6)
      .cone([cx, y1 - 16, 0], [cx, y1 - 31, 0], 12, 9.6)
      .box([cx, y1 - 41, 0], [14, 9, 14], 0, undefined, true);
    if (open) g.cyl([cx, y1 - 36, 0], [cx, y1 - 24, 0], 8.2, 0.3, true);
  });
  for (const [y, r] of [
    [-5, 10.9],
    [-12, 12.1],
    [-21, 12.1],
    [-28, 10.6],
  ])
    m.part('ferro', rust(seed), (g) => g.ring([cx, y1 + y, 0], [0, 1, 0], r, 0.9));
  for (let i = -2; i <= 2; i++) m.part('madeira2', {}, (g) => g.box([cx + i * 4.6, y1 - 16, 11.8 - i * i * 1.2], [0.35, 14, 0.5], 0.2));
  m.part(open ? 'breu' : 'madeira2', open ? {} : wood(seed), (g) =>
    g.cyl([cx, y1 - (open ? 25 : 31), 0], [cx, y1 - (open ? 26 : 32.4), 0], 8.4, 0.4),
  );
  return { w: 30, h: 38, ox: cx, oy: y1 + 1, m };
}
/** Caixote pregado; `size` = meia largura */
export function crate(size = 13, seed = 1) {
  const m = model();
  const [cx, y1] = [size + 5, size * 2 + 6];
  m.push(rotM(0, 14 + H(seed, 1) * 18, 0), [cx, y1 - size, 0]);
  m.part('madeira2', wood(seed), (g) => g.box([0, 0, 0], [size - 1, size - 0.4, size - 1], 0.4));
  const s = size;
  m.part('madeira', wood(seed + 3), (g) => {
    for (const y of [-s + 2, s - 2]) g.box([0, y, s - 0.6], [s, 2, 1], 0.4).box([s - 0.6, y, 0], [1, 2, s], 0.4);
    for (const x of [-s + 2, s - 2]) g.box([x, 0, s - 0.4], [2, s, 1], 0.4);
    g.box([s - 0.4, 0, s - 2], [1, s, 2], 0.4);
    g.box([0, 0, s - 0.6], [s * 1.18, 1.8, 0.9], 0.4, [0, 0, 45]);
  });
  m.part('ferro', {}, (g) => {
    for (const x of [-s + 2, s - 2]) for (const y of [-s + 2, s - 2]) g.ball([x, y, s + 0.8], 0.7);
  });
  m.pop();
  return { w: cx * 2, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}
/** Mesa da guarda: tampo grosso, vela, caneco e papéis */
export function table(seed = 1) {
  const m = model();
  const [cx, y1] = [32, 42];
  for (const x of [cx - 24, cx + 24])
    m.part('madeira', wood(seed), (g) =>
      g
        .box([x, y1 - 12, 6], [2, 12, 2], 0.5)
        .box([x, y1 - 12, -6], [2, 12, 2], 0.5)
        .box([x, y1 - 6, 0], [1.4, 1.4, 7], 0.4),
    );
  m.part('madeira', wood(seed + 2), (g) => g.box([cx, y1 - 25.6, 0], [29, 1.8, 11], 0.5));
  m.part('madeira2', wood(seed), (g) => g.box([cx, y1 - 6, 0], [24, 1.2, 1.4], 0.3));
  m.part('osso', { bump: [0.4, 0.3] }, (g) =>
    g.box([cx - 6, y1 - 27.7, 6], [6, 0.4, 4], 0.2, [0, 16, 0]).box([cx - 1, y1 - 28, 4], [5, 0.4, 4], 0.2, [0, -20, 0]),
  );
  m.part('latao', {}, (g) => g.cyl([cx + 12, y1 - 27.4, 4], [cx + 12, y1 - 33, 4], 2.4, 0.4).ring([cx + 15, y1 - 30, 4], [0, 0, 1], 1.8, 0.5));
  m.part('cera', { k: 1 }, (g) => g.ball([cx - 18, y1 - 27.6, 3], [3.4, 0.9, 3]).cyl([cx - 18, y1 - 27, 3], [cx - 18, y1 - 34, 3], 1.7, 0.4));
  wick(m, cx - 18, y1 - 34.4, 3);
  return { w: 64, h: 44, ox: cx, oy: y1 + 1, m, fire: [[cx - 18, y1 - 36]] };
}
/** Banqueta */
export function stool(seed = 1, fallen = false) {
  const m = model();
  const [cx, y1] = [13, 22];
  m.push(fallen ? rotM(0, 20, 84) : rotM(0, 20, 0), fallen ? [cx - 1, y1 - 7, 0] : [cx, y1, 0]);
  const y0 = fallen ? 8 : 0;
  m.part('madeira', wood(seed), (g) => {
    for (const [x, z] of [
      [-6, 4],
      [6, 4],
      [0, -6],
    ])
      g.cone([x, y0, z], [x * 0.6, y0 - 15, z * 0.6], 1.3);
    g.cyl([0, y0 - 15, 0], [0, y0 - 17.4, 0], 8, 0.5);
  });
  m.pop();
  return { w: 26, h: 24, ox: cx, oy: y1 + 1, m };
}
/** Lanterna de ferro pendurada (o topo é onde pendura) */
export function lantern() {
  const m = model();
  const cx = 11;
  m.part('ferro', rust(2), (g) =>
    g
      .ring([cx, 4, 0], [0, 0, 1], 2.6, 0.7)
      .cone([cx, 7, 0], [cx, 13, 0], 1.6, 6.6)
      .cyl([cx, 28, 0], [cx, 30, 0], 6.4, 0.6)
      .ring([cx, 13.6, 0], [0, 1, 0], 6.4, 0.7),
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    m.part('ferro', {}, (g) => g.cone([cx + Math.cos(a) * 5.8, 14, Math.sin(a) * 5.8], [cx + Math.cos(a) * 5.8, 28, Math.sin(a) * 5.8], 0.6));
  }
  m.part('cera', {}, (g) => g.cyl([cx, 28, 0], [cx, 23, 0], 2, 0.4));
  wick(m, cx, 23, 6);
  return { w: 22, h: 32, ox: cx, oy: 2, axis: [cx, 4], m, fire: [[cx, 22]] };
}
/** Cavalete de tortura: mesa de rolos com correntes */
export function torment(seed = 1) {
  const m = model();
  const [cx, y1] = [46, 44];
  const W = wood(seed);
  for (const x of [cx - 34, cx + 34]) for (const z of [-7, 7]) m.part('madeira', W, (g) => g.box([x, y1 - 13, z], [2.4, 13, 2.2], 0.5));
  m.part('madeira', W, (g) => g.box([cx, y1 - 25, 8], [38, 2, 2], 0.5).box([cx, y1 - 25, -8], [38, 2, 2], 0.5));
  for (let i = 0; i < 7; i++) m.part('madeira2', wood(i), (g) => g.box([cx - 27 + i * 9, y1 - 25.4, 0], [2.6, 1, 8], 0.3));
  for (const s of [-1, 1]) {
    m.part('madeira', W, (g) => g.cyl([cx + s * 37, y1 - 27, -10], [cx + s * 37, y1 - 27, 11], 3.6, 0.5));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.5;
      m.part('ferro', rust(seed), (g) => g.cone([cx + s * 37, y1 - 27, 12], [cx + s * 37 + Math.cos(a) * 9, y1 - 27 + Math.sin(a) * 9, 13], 0.9));
    }
    for (let i = 0; i < 5; i++)
      m.part('ferro', {}, (g) => g.ring([cx + s * (32 - i * 3.4), y1 - 28 + (i === 4 ? 0.6 : 0), 3], i % 2 ? [0, 1, 0] : [0, 0, 1], 1.7, 0.55));
  }
  m.part('sangue', { k: 1.4 }, (g) =>
    g
      .ball([cx - 6, y1 - 26.8, 4], [7, 0.7, 4])
      .ball([cx + 4, y1 - 26.8, 6], [4, 0.6, 3])
      .ball([cx - 4, y1 - 22, 10.2], [1, 4, 0.5]),
  );
  return { w: 92, h: 46, ox: cx, oy: y1 + 1, m };
}
/** Dama de ferro entreaberta, com espinhos por dentro */
export function maiden(seed = 1) {
  const m = model();
  const [cx, y1] = [26, 88];
  const I = rust(seed, 0.58);
  m.part('ferro', I, (g) => g.box([cx - 2, y1 - 3, 0], [15, 3, 11], 0.8));
  m.part('ferro', { ...I, k: 3 }, (g) =>
    g
      .cone([cx - 2, y1 - 6, -3], [cx - 2, y1 - 40, -3], 13, 15)
      .cone([cx - 2, y1 - 40, -3], [cx - 2, y1 - 58, -3], 15, 9)
      .ball([cx - 2, y1 - 70, -3], [9, 10.5, 8.4]),
  );
  m.part('breu', {}, (g) => g.box([cx - 1, y1 - 34, 9.4], [8, 26, 3], 2.4));
  for (let i = 0; i < 9; i++)
    m.part('ferro', {}, (g) => g.cone([cx - 6 + (i % 3) * 4.6, y1 - 14 - i * 5, 9], [cx - 5 + (i % 3) * 4.6, y1 - 14 - i * 5, 15], 1, 0.3));
  // Rosto fundido na tampa
  m.part('ferro', { k: 1 }, (g) =>
    g
      .ball([cx - 1, y1 - 69, 4.6], [4.6, 6, 2.6])
      .ball([cx - 3, y1 - 70.6, 6.8], [1.5, 0.9, 1], undefined, true)
      .ball([cx + 1.6, y1 - 70.6, 6.8], [1.5, 0.9, 1], undefined, true)
      .box([cx - 0.6, y1 - 65.4, 7], [2, 0.6, 1], 0.2, undefined, true),
  );
  // Folha da porta, aberta para a direita
  m.push(rotM(0, 58, 0), [cx + 12, y1 - 34, 5]);
  m.part('ferro', I, (g) => g.box([6, 0, 0], [6.6, 27, 1.6], 1.2));
  for (let i = 0; i < 8; i++)
    m.part('ferro', {}, (g) => g.cone([4 + (i % 2) * 5, -20 + i * 5.6, -1], [4 + (i % 2) * 5, -20 + i * 5.6, -7], 0.9, 0.3));
  m.pop();
  for (const y of [-14, -36, -54])
    m.part('latao', {}, (g) => g.ring([cx - 2, y1 + y, -3], [0, 1, 0], 14.6 + (y === -36 ? 0.6 : y === -54 ? -4 : 0), 0.8));
  return { w: 60, h: 90, ox: cx, oy: y1 + 1, m };
}
/** Cepo do carrasco com o machado fincado */
export function block(seed = 1) {
  const m = model();
  const [cx, y1] = [24, 50];
  m.part('madeira', { ...wood(seed), bump: [0.6, 0.3] }, (g) =>
    g.cyl([cx - 4, y1, 0], [cx - 4, y1 - 17, 0], 11, 1).box([cx - 4, y1 - 20, 8], [5, 4, 8], 3, undefined, true),
  );
  m.part('madeira2', {}, (g) => g.ring([cx - 4, y1 - 17, 0], [0, 1, 0], 7, 0.4).ring([cx - 4, y1 - 17.2, 0], [0, 1, 0], 3.4, 0.4));
  m.part('ferro', rust(seed), (g) => g.ring([cx - 4, y1 - 5, 0], [0, 1, 0], 11.3, 0.9));
  m.part('sangue', { k: 1.6 }, (g) =>
    g
      .ball([cx - 6, y1 - 17, 6], [5, 0.8, 4])
      .ball([cx - 9, y1 - 12, 10], [1.2, 5, 1])
      .ball([cx - 2, y1 - 13, 11], [1, 4, 0.8]),
  );
  m.push(rotM(0, 0, 34), [cx - 1, y1 - 17, 2]);
  m.part('madeira', wood(seed + 1), (g) => g.cone([0, -4, 0], [0, -34, 0], 1.3, 1.5));
  m.part('ferro', { spec: 0.4 }, (g) =>
    g.box([-3, -4, 0], [5, 4.6, 1.2], 0.6).box([-7, -2.4, 0], [3, 6.6, 0.7], 0.5).box([4, -5, 0], [2, 2, 1.4], 0.5),
  );
  m.pop();
  return { w: 54, h: 52, ox: cx, oy: y1 + 1, m };
}
/** Vagonete de carvão; `load`: 'carvao' ou 'brasa' */
export function cart(load = 'carvao', seed = 1) {
  const m = model();
  const [cx, y1] = [28, 40];
  const I = rust(seed, 0.52);
  for (const x of [cx - 13, cx + 13]) {
    m.part('ferro', I, (g) => g.cyl([x, y1 - 6, 9], [x, y1 - 6, 11.6], 6, 0.6).ring([x, y1 - 6, 11.8], [0, 0, 1], 5.2, 0.9));
    m.part('breu', {}, (g) => g.ball([x, y1 - 6, 12.4], 1.3));
  }
  m.part('ferro', I, (g) => g.box([cx, y1 - 12, 0], [20, 1.8, 9], 0.5));
  m.part('ferro', { ...I, k: 1 }, (g) => g.box([cx, y1 - 21, 0], [21, 8, 10], 1.6).box([cx, y1 - 29.4, 0], [23, 1.4, 12], 0.6));
  for (const x of [-15, -5, 5, 15])
    m.part('ferro', {}, (g) =>
      g
        .box([cx + x, y1 - 21, 10.4], [1.2, 8, 0.8], 0.3)
        .ball([cx + x, y1 - 15.4, 11.4], 0.8)
        .ball([cx + x, y1 - 26, 11.4], 0.8),
    );
  m.part(load, { k: 0.8, bump: [0.8, 0.3] }, (g) => {
    for (let i = 0; i < 17; i++)
      g.box(
        [cx - 18 + (i % 9) * 4.5 + H(i, seed) * 2, y1 - 31.4 - H(i, seed + 1) * 4 * (1 - Math.abs((i % 9) - 4) / 5), 5 - (i > 8 ? 9 : 0)],
        [2.8, 2.4, 2.8],
        0.6,
        [H(i, 3) * 60, H(i, 4) * 90, H(i, 5) * 50],
      );
  });
  return { w: 56, h: 42, ox: cx, oy: y1 + 1, m };
}
/** Monte de carvão */
export function coal(width = 46, seed = 1, tall = 1) {
  const m = model();
  const [w, y1] = [width + 12, 12 + Math.round(16 * tall)];
  const cx = w / 2;
  m.part('carvao', { k: 0.5, bump: [0.8, 0.3] }, (g) => {
    for (let i = 0; i < width * 0.9 * tall; i++) {
      const u = H(i, seed) * 2 - 1;
      const k = 1 - Math.abs(u);
      const s = 1.8 + H(i, seed + 1) * 2.4;
      g.box([cx + (u * width) / 2, y1 - s * 0.7 - H(i, seed + 2) * k * 17 * tall, H(i, seed + 3) * 9 * (1 - k * 0.4)], [s, s * 0.8, s], 0.7, [
        H(i, 4) * 60,
        H(i, 5) * 90,
        H(i, 6) * 50,
      ]);
    }
  });
  return { w, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}
/** Bigorna sobre um toco, com o martelo */
export function anvil(seed = 1) {
  const m = model();
  const [cx, y1] = [22, 36];
  m.part('madeira', { ...wood(seed), bump: [0.5, 0.3] }, (g) => g.cyl([cx, y1, 0], [cx, y1 - 14, 0], 10, 0.8));
  m.part('ferro', rust(seed), (g) => g.ring([cx, y1 - 11, 0], [0, 1, 0], 10.2, 0.8));
  m.part('ferro', { bump: [0.25, 0.3], k: 0.6 }, (g) =>
    g
      .box([cx, y1 - 15.6, 0], [8, 1.8, 5], 0.6)
      .box([cx, y1 - 19, 0], [4, 3, 3.4], 1)
      .box([cx + 1, y1 - 24.4, 0], [10.4, 3, 4.4], 0.6)
      .cone([cx - 9, y1 - 24.8, 0], [cx - 19, y1 - 26, 0], 2.8, 0.5),
  );
  m.push(rotM(0, 10, -14), [cx + 3, y1 - 28.6, 3]);
  m.part('madeira', wood(3), (g) => g.cone([-1, 0, 0], [15, 0, 0], 0.9));
  m.part('ferro', {}, (g) => g.box([-2, 0, 0], [2.2, 2, 4], 0.5));
  m.pop();
  return { w: 46, h: 38, ox: cx, oy: y1 + 1, m };
}
/** Cadinho de metal derretido num berço de ferro */
export function crucible(seed = 1) {
  const m = model();
  const [cx, y1] = [30, 56];
  const I = rust(seed, 0.55);
  for (const s of [-1, 1])
    m.part('ferro', I, (g) =>
      g
        .box([cx + s * 22, y1 - 16, 0], [2.6, 16, 4], 0.6)
        .box([cx + s * 22, y1 - 1.6, 0], [5, 1.6, 9], 0.6)
        .cyl([cx + s * 24, y1 - 32, 0], [cx + s * 17, y1 - 32, 0], 2.8, 0.4),
    );
  m.push(rotM(-19, 0, 0), [cx, y1 - 32, 0]); // inclinado: vê-se o metal lá dentro
  m.part('ferro', { ...I, k: 2 }, (g) =>
    g.cone([0, 18, 0], [0, -10, 0], 11, 17.4).ball([0, 18, 0], [11, 5, 11]).box([0, -20, 0], [22, 9, 22], 0, undefined, true),
  );
  m.part('ferro', {}, (g) => g.ring([0, -10.6, 0], [0, 1, 0], 17.2, 1.7).ring([0, 4, 0], [0, 1, 0], 14.8, 1.1));
  m.part('brasa', { bump: [0.3, 0.5] }, (g) => g.cyl([0, -10.4, 0], [0, -11.4, 0], 15.4, 0.6).ball([10, -4, 14.6], [1.6, 8, 1.2]));
  m.pop();
  return { w: 60, h: 58, ox: cx, oy: y1 + 1, m };
}
/** Lingotes empilhados; `hot` = os de cima ainda em brasa */
export function ingots(seed = 1, hot = false) {
  const m = model();
  const [cx, y1] = [24, 24];
  for (const [row, n] of [
    [0, 4],
    [1, 3],
    [2, 2],
  ])
    for (let i = 0; i < n; i++)
      m.part(hot && row === 2 ? 'brasa' : H(i, row, seed) < 0.3 ? 'latao' : 'ferro', rust(i + row, 0.66), (g) =>
        g.box([cx + (i - (n - 1) / 2) * 10.4, y1 - 3 - row * 6, 4 - row], [4.8, 2.8, 8], 0.9),
      );
  return { w: 48, h: 26, ox: cx, oy: y1 + 1, m };
}
/** Balde com alça */
export function bucket(seed = 1) {
  const m = model();
  const [cx, y1] = [11, 24];
  m.part('madeira', wood(seed), (g) => g.cone([cx, y1 - 1, 0], [cx, y1 - 12, 0], 6, 7.6).cyl([cx, y1 - 12, 0], [cx, y1 - 18, 0], 6.2, 0.2, true));
  for (const [y, r] of [
    [-3, 6.7],
    [-10, 7.6],
  ])
    m.part('ferro', rust(seed), (g) => g.ring([cx, y1 + y, 0], [0, 1, 0], r, 0.6));
  m.part('ferro', {}, (g) => g.ring([cx, y1 - 13, 0], [0, 0.35, 1], 7.6, 0.5));
  return { w: 22, h: 26, ox: cx, oy: y1 + 1, m };
}
/** Fole de couro apontado para a direita */
export function bellows(seed = 1) {
  const m = model();
  const [cx, y1] = [32, 36];
  m.part('madeira2', wood(seed), (g) => g.box([cx - 12, y1 - 6, 0], [2, 6, 8], 0.4).box([cx + 8, y1 - 6, 0], [2, 6, 8], 0.4));
  m.part('madeira', wood(seed + 1), (g) => g.box([cx - 4, y1 - 13, 0], [18, 1.4, 9], 0.5).box([cx - 5, y1 - 26, 0], [18, 1.4, 9], 0.5, [0, 0, -13]));
  for (let i = 0; i < 3; i++)
    m.part('couro', { bump: [0.4, 0.3] }, (g) => g.box([cx - 7 + i, y1 - 16 - i * 3, 0], [14 - i, 1.7, 8.6], 1.2, [0, 0, -4 * i]));
  m.part('ferro', rust(seed), (g) => g.cone([cx + 13, y1 - 14, 0], [cx + 28, y1 - 13, 0], 3, 1.6));
  return { w: 66, h: 38, ox: cx, oy: y1 + 1, m };
}

export const IRON_PROPS = { barrel, crate, table, stool, lantern, torment, maiden, block, cart, coal, anvil, crucible, ingots, bucket, bellows };
