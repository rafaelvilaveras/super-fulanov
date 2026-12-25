// Objetos da Praia da Ressaca: o que a maré trouxe (o bote virado, a carga, os troncos, a carne do Covil) e quem já estava
// ali (o cavaleiro morto de joelhos e as espadas dos outros).
import { model, noise3, rotM } from '../sculpt.mjs';
import { hash as H } from './noise.mjs';

const stain =
  (mat, scale, limit, seed = 0) =>
  (p) =>
    noise3(p[0] * scale[0] + seed, p[1] * scale[1], p[2] * scale[2]) > limit ? mat : null;
const wood = (seed) => ({ bump: [0.4, 0.32], paint: stain('tabuaEscura', [0.1, 0.5, 0.2], 0.58, seed) });
const iron = (seed, limit = 0.55) => ({ bump: [0.3, 0.4], paint: stain('ferrugem', [0.24, 0.24, 0.24], limit, seed) });
/** Cracas soltas: [x, y, z, raio] */
const barnacles = (m, list) => {
  for (const [x, y, z, r] of list)
    m.part('craca', {}, (g) =>
      g.cone([x, y, z], [x, y - r * 0.2, z + r * 0.9], r, r * 0.6).ball([x, y - r * 0.2, z + r * 1.6], r * 0.42, undefined, true),
    );
};
/** Fio de alga que escorre de (x, y, z) por `long` px */
const weed = (m, x, y, z, long, seed) =>
  m.part('algaEscura', { k: 0.6, bump: [0.4, 0.6] }, (g) => {
    let [px, py] = [x, y];
    for (let i = 1; i <= 4; i++) {
      const [nx, ny] = [x + (H(i, seed) - 0.5) * 3.4, y + (long * i) / 4];
      g.cone([px, py, z], [nx, ny, z + 0.6], 1.5 - i * 0.2, 1.3 - i * 0.2);
      [px, py] = [nx, ny];
    }
  });

/** Bote emborcado (3 blocos de largura, 1 de altura): tábuas trincadas, a quilha em cima e um rombo no costado */
function capsized(seed = 1) {
  const m = model();
  const [cx, y1] = [54, 36];
  const STRAKES = 6;
  for (let i = 0; i < STRAKES; i++) {
    const t = i / (STRAKES - 1);
    const half = 51 - 13 * t ** 2.2;
    const y = y1 - 3 - t * 26;
    const z = 15 - 13 * t ** 1.6;
    const faded = i === 1;
    m.part(
      faded ? 'lonaAzul' : 'tabua',
      { k: 0.5, bump: [0.4, 0.3], paint: stain(faded ? 'tabua' : 'tabuaEscura', [0.09, 0.5, 0.2], faded ? 0.44 : 0.58, seed + i * 3) },
      (g) => {
        for (const s of [-1, 1])
          g.cone([cx, y, z], [cx + s * half * 0.7, y + 0.6, z * 0.8], 3.7, 3.4).cone(
            [cx + s * half * 0.7, y + 0.6, z * 0.8],
            [cx + s * half, y + 1.6, z * 0.2],
            3.4,
            2.4,
          );
        if (i > 0 && i < 4) g.ball([cx + 17, y1 - 13, 15], [8 + H(i, seed) * 4, 8, 14], undefined, true);
      },
    );
  }
  m.part('breu', {}, (g) => g.ball([cx + 17, y1 - 12, -1], [14, 10, 5]));
  // Cavernas que aparecem pelo rombo, a quilha e a roda de proa
  for (const x of [11, 20]) m.part('tabuaEscura', wood(seed + x), (g) => g.cone([cx + x, y1 - 1, 7], [cx + x + 1, y1 - 24, 3], 1.7));
  m.part('tabuaEscura', wood(seed + 9), (g) => g.box([cx, y1 - 32, 0], [40, 2, 2.6], 0.8).cone([cx + 40, y1 - 31, 0], [cx + 51, y1 - 9, 0], 2.6, 2));
  barnacles(
    m,
    Array.from({ length: 16 }, (_, i) => [
      cx - 44 + H(i, seed) * 88,
      y1 - 5 - H(i, seed + 1) * 19,
      15 - H(i, seed + 1) * 7,
      1 + H(i, seed + 2) * 1.1,
    ]),
  );
  for (let i = 0; i < 5; i++) weed(m, cx - 40 + i * 19 + H(i, seed + 5) * 9, y1 - 26 + H(i, seed + 6) * 6, 10, 9 + H(i, seed + 7) * 9, seed + i);
  return { w: 108, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Caixote com cantoneiras e travessa, o canto de cima à esquerda em (x, y) */
function box(m, x, y, w, h, seed, { iron: strap = false } = {}) {
  const [cx, cy, d] = [x + w / 2, y + h / 2, 13];
  const n = Math.max(2, Math.round(h / 10));
  for (let i = 0; i < n; i++)
    m.part('tabua', wood(seed + i * 2), (g) => g.box([cx, y + ((i + 0.5) * h) / n, 0], [w / 2 - 1, h / n / 2 - 0.5, d], 0.6));
  m.part('tabuaEscura', wood(seed + 20), (g) => {
    for (const s of [-1, 1]) g.box([cx + s * (w / 2 - 3), cy, 1.6], [3, h / 2, d], 0.6).box([cx, cy + s * (h / 2 - 2.6), 1.6], [w / 2, 2.6, d], 0.6);
    g.cone([x + 6, y + h - 5, d + 1], [x + w - 6, y + 5, d + 1], 2.2);
  });
  if (strap)
    m.part('ferro', iron(seed), (g) =>
      g.box([cx, cy - h * 0.18, 2.4], [w / 2 + 0.4, 1.4, d], 0.4).box([cx, cy + h * 0.24, 2.4], [w / 2 + 0.4, 1.4, d], 0.4),
    );
}
/** Carga de porão que encalhou (3 blocos de largura, 2 de altura): caixotes empilhados, amarrados por um cabo */
function cargo(seed = 1) {
  const m = model();
  const [cx, y1] = [54, 68];
  const [x0, top] = [cx - 48, y1 - 64];
  box(m, x0, top, 56, 65, seed, { iron: true });
  box(m, x0 + 57, top, 39, 31, seed + 5);
  box(m, x0 + 57, top + 32, 39, 33, seed + 9);
  m.part('corda', { bump: [0.4, 0.7] }, (g) => {
    for (const [a, b] of [
      [
        [x0 + 12, top - 1, 8],
        [x0 + 16, y1, 17],
      ],
      [
        [x0 + 70, top - 1, 8],
        [x0 + 66, y1, 17],
      ],
    ])
      g.cone(a, [a[0], a[1] + 2, 17], 1.3).cone([a[0], a[1] + 2, 17], b, 1.3);
    g.cone([x0 + 14, top + 34, 18], [x0 + 68, top + 40, 18], 1.2)
      .ball([x0 + 14, top + 34, 18], 2.4)
      .ball([x0 + 68, top + 40, 18], 2.4);
  });
  // A marca do dono, quase apagada
  m.part('lona', { paint: stain('tabua', [0.4, 0.4, 0.4], 0.5, seed) }, (g) =>
    g.ring([x0 + 28, top + 33, 14.6], [0, 0, 1], 9, 0.9).cone([x0 + 28, top + 24, 14.6], [x0 + 28, top + 44, 14.6], 0.9),
  );
  barnacles(
    m,
    Array.from({ length: 13 }, (_, i) => [x0 + 3 + H(i, seed + 3) * 90, y1 - 3 - H(i, seed + 1) ** 2 * 26, 16, 0.9 + H(i, seed + 2)]),
  );
  for (let i = 0; i < 4; i++) weed(m, x0 + 8 + i * 25 + H(i, seed) * 8, top + 1, 16, 12 + H(i, seed + 4) * 14, seed + i * 3);
  return { w: 108, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Tronco que o mar descascou, com as raízes para um lado */
function driftwood(long = 90, seed = 1) {
  const m = model();
  const [w, y1] = [long + 44, 34];
  const x0 = 16;
  const skin = { k: 2.4, bump: [0.7, 0.2], paint: stain('tabuaEscura', [0.06, 0.5, 0.3], 0.62, seed) };
  m.part('madeiraLavada', skin, (g) => {
    g.cone([x0 + 8, y1 - 8, 0], [x0 + long * 0.6, y1 - 6, 0], 7, 5).cone([x0 + long * 0.6, y1 - 6, 0], [x0 + long, y1 - 9, 0], 5, 2.4);
    g.cone([x0 + long * 0.55, y1 - 7, 2], [x0 + long * 0.72, y1 - 22, 6], 2.6, 1).cone(
      [x0 + long * 0.34, y1 - 8, 2],
      [x0 + long * 0.42, y1 - 19, 6],
      2.2,
      1.1,
    );
    for (let i = 0; i < 6; i++) {
      const a = 1.9 + i * 0.52;
      g.cone(
        [x0 + 8, y1 - 8, 0],
        [x0 + 8 + Math.cos(a) * (13 + H(i, seed) * 9), y1 - 8 - Math.sin(a) * (12 + H(i, seed + 1) * 11), (H(i, seed + 2) - 0.5) * 12],
        3,
        0.8,
      );
    }
  });
  weed(m, x0 + long * 0.45, y1 - 11, 5, 9, seed);
  return { w, h: y1 + 2, ox: Math.round(w / 2), oy: y1 + 1, m };
}

/**
 * Cavaleiro morto de joelhos, de cabeça baixa, com as duas mãos no punho de uma espada que já não está ali (o Montante é um
 * item do mapa); o mar tomou a armadura. Olha para a direita
 */
function kneeler(seed = 1) {
  const m = model();
  const [cx, y1] = [32, 62];
  const plate = {
    k: 1,
    bump: [0.35, 0.35],
    paint: (p) =>
      noise3(p[0] * 0.17 + seed, p[1] * 0.2, p[2] * 0.17) > 0.62 ? 'azinhavre' : noise3(p[0] * 0.3, p[1] * 0.26 + seed, 3) > 0.7 ? 'ferrugem' : null,
  };
  const mail = { k: 1.4, bump: [0.6, 0.9], paint: stain('ferrugem', [0.2, 0.2, 0.2], 0.55, seed) };
  // Capa em farrapos, dos ombros à areia
  m.part('pano', { k: 2.4, bump: [0.8, 0.22], paint: stain('panoGasto', [0.16, 0.07, 0.2], 0.55, seed) }, (g) => {
    g.cone([cx - 5, y1 - 40, -3], [cx - 13, y1 - 22, -3], 5, 6).cone([cx - 13, y1 - 22, -3], [cx - 20, y1 - 5, -2], 6, 5.4);
    for (let i = 0; i < 5; i++) g.cone([cx - 12 - i * 2.4, y1 - 14, -4 + i * 2], [cx - 14 - i * 4 - H(i, seed) * 3, y1 - 1, -4 + i * 2.4], 3.2, 1.5);
  });
  // Perna de longe com o pé no chão; a de perto ajoelhada
  m.part('estanhoVelho', plate, (g) =>
    g
      .cone([cx - 3, y1 - 20, -5], [cx + 12, y1 - 21, -6], 4.6, 4)
      .cone([cx + 12, y1 - 20, -6], [cx + 13, y1 - 4, -6], 3.6, 3)
      .cone([cx + 12, y1 - 2.4, -6], [cx + 19, y1 - 1.8, -6], 2.6, 1.8)
      .ball([cx + 13, y1 - 21, -4], [4.2, 4.2, 3]),
  );
  m.part('estanhoVelho', plate, (g) =>
    g
      .cone([cx - 5, y1 - 19, 4], [cx + 5, y1 - 6, 6], 5, 4.2)
      .ball([cx + 6, y1 - 5, 7], [4.6, 4.4, 4])
      .cone([cx + 3, y1 - 3.6, 6], [cx - 13, y1 - 3, 6], 3.6, 2.8)
      .cone([cx - 14, y1 - 3, 6], [cx - 18, y1 - 5, 6], 2.6, 1.8),
  );
  m.part('ferro', mail, (g) => g.cone([cx - 5, y1 - 21, 0], [cx - 4, y1 - 15, 0], 6.8, 7.4));
  // Tronco curvado para a frente
  m.part('estanhoVelho', plate, (g) => g.cone([cx - 5, y1 - 25, 0], [cx + 1, y1 - 37, 0], 6.4, 8));
  m.part('ferro', iron(seed), (g) => g.ring([cx - 4.6, y1 - 23.4, 0], [0.3, 1, 0], 7, 1.2));
  // Braço de longe, elmo baixo, braço de perto; as mãos juntas à frente
  const hands = [cx + 20, y1 - 30];
  m.part('estanhoVelho', plate, (g) =>
    g.cone([cx + 3, y1 - 39, -6], [cx + 12, y1 - 32, -7], 3.6, 3).cone([cx + 12, y1 - 32, -7], [hands[0], hands[1] - 1, -2], 2.8, 2.2),
  );
  m.push(rotM(0, 14, 32), [cx + 8, y1 - 45, 0]);
  m.part('estanhoVelho', plate, (g) =>
    g.ball([0, -1, 0], [6.4, 7, 6]).cone([0, 0, 0], [0.6, 6.4, 0], 6, 4.8).box([4.6, 0.4, 0], [2.8, 0.9, 6], 0.3, undefined, true),
  );
  m.part('breu', {}, (g) => g.ball([2, 0.4, 0], [4.2, 1, 4.6]));
  m.part('latao', { paint: stain('azinhavre', [0.3, 0.3, 0.3], 0.46, seed) }, (g) =>
    g.box([3, 0, 0], [3.4, 6.6, 0.8], 0.4).box([-0.4, -7, 0], [4.8, 1, 1.2], 0.6),
  );
  m.pop();
  m.part('estanhoVelho', plate, (g) =>
    g
      .ball([cx - 1, y1 - 40, 7], [6, 5.4, 4.6])
      .ball([cx + 0.4, y1 - 36.4, 8.4], [5, 3.4, 3.6])
      .cone([cx + 1, y1 - 37, 8], [cx + 9, y1 - 27, 9], 3.4, 3)
      .ball([cx + 9.4, y1 - 27, 9.4], 3.5)
      .cone([cx + 10, y1 - 27.4, 9], [hands[0] - 1, hands[1] + 1.4, 4], 2.9, 2.3),
  );
  m.part('ferro', mail, (g) => g.ball([hands[0], hands[1] - 1.4, -1], [2.8, 2.8, 2.6]).ball([hands[0] + 0.4, hands[1] + 2.4, 2.4], [2.8, 2.6, 2.6]));
  // O que o mar deixou
  barnacles(m, [
    [cx - 4, y1 - 42, 11, 1.7],
    [cx - 1, y1 - 44, 9.6, 1.2],
    [cx + 2, y1 - 41, 10.6, 1.1],
    [cx + 5, y1 - 6, 10, 1.7],
    [cx + 8, y1 - 4, 9, 1.2],
    [cx - 7, y1 - 4, 9, 1.4],
    [cx - 1, y1 - 31, 7.6, 1.5],
    [cx + 1, y1 - 28, 7, 1.1],
    [cx + 11, y1 - 25, 11, 1.2],
    [cx + 5, y1 - 50, 5, 1.2],
  ]);
  for (const [dx, dy, z, long] of [
    [-3, -37, 11, 15],
    [3, -36, 10, 10],
    [12, -26, 10, 11],
    [17, -28, 6, 13],
    [-9, -20, 6, 14],
  ])
    weed(m, cx + dx, y1 + dy, z, long, seed + dx);
  return { w: 64, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Espada velha fincada no chão, torta; com `helm`, o elmo do dono pendurado no punho */
function relic(seed = 1, helm = false) {
  const m = model();
  const [cx, y1] = [20, 60];
  m.push(rotM(0, 20, (H(seed, 1) - 0.5) * 34), [cx, y1 + 3, 0]);
  m.part('ferro', iron(seed, 0.5), (g) =>
    g.box([0, -20, 0], [2.7, 20, 0.9], 0.6).box([H(seed, 2) < 0.5 ? 3 : -3, -16 - H(seed, 3) * 14, 0], [1.4, 2, 3], 0.4, [0, 0, 30], true),
  );
  m.part('latao', { paint: stain('azinhavre', [0.3, 0.3, 0.3], 0.46, seed) }, (g) =>
    g.box([0, -41, 0], [8.4, 1.3, 1.6], 0.7).ball([0, -52.6, 0], 2.4),
  );
  m.part('couro', { bump: [0.4, 0.9] }, (g) => g.cone([0, -42, 0], [0, -51, 0], 1.6, 1.4));
  if (helm) {
    m.push(rotM(8, 24, 26), [3, -49, 3]);
    m.part('estanhoVelho', { k: 1, bump: [0.35, 0.35], paint: stain('ferrugem', [0.22, 0.22, 0.22], 0.54, seed) }, (g) =>
      g.ball([0, 0, 0], [6.2, 6.8, 5.8]).cone([0, 1, 0], [0, 7, 0], 5.8, 5).box([3.4, 1.6, 0], [4, 0.9, 7], 0.3, undefined, true),
    );
    m.part('breu', {}, (g) => g.ball([1.4, 1.6, 0], [4.2, 1, 4.4]));
    m.pop();
  }
  weed(m, -3, -40, 2, 9, seed);
  m.pop();
  return { w: 40, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Pedaço da Abominação que o mar trouxe junto com ele: um lombo aberto, com as costelas para cima e os tendões na areia */
function remains(seed = 1) {
  const m = model();
  const [cx, y1] = [60, 58];
  const flesh = {
    k: 5,
    bump: [1.1, 0.2],
    paint: (p) => {
      const n = noise3(p[0] * 0.13 + seed, p[1] * 0.16, p[2] * 0.13);
      return n > 0.66 ? 'gordura' : n < 0.34 ? 'carneEscura' : noise3(p[0] * 0.3, p[1] * 0.09 + seed, 7) > 0.68 ? 'tendao' : null;
    },
  };
  m.part('carne', flesh, (g) => {
    for (let i = 0; i < 8; i++) {
      const u = (i + 0.5) / 8 - 0.5;
      const r = (9 + H(i, seed) * 5) * (1 - Math.abs(u) * 1.1);
      g.ball([cx + u * 92, y1 - r * 0.5, (H(i, seed + 1) - 0.5) * 9], [r * 1.5, r, r * 1.1]);
    }
  });
  // A borda rasgada e o oco escuro de onde as costelas saem
  m.part('gengiva', { k: 2, bump: [0.7, 0.4] }, (g) => {
    for (let i = 0; i < 9; i++) g.ball([cx - 28 + i * 7, y1 - 11 - Math.sin((i / 8) * Math.PI) * 5 + (H(i, seed + 2) - 0.5) * 3, 9], [5, 2.6, 3.4]);
  });
  m.part('breu', { k: 3 }, (g) => g.ball([cx - 8, y1 - 9, 11], [17, 3.6, 3]).ball([cx + 15, y1 - 8.6, 10], [9, 2.8, 3]));
  // Costelas em arco, abertas para os dois lados, como uma mão de ossos
  for (let i = 0; i < 8; i++) {
    const u = (i + 0.5) / 8 - 0.5;
    const cut = H(i, seed + 3) < 0.3 ? 0.55 : 1;
    let [px, py] = [cx + u * 54, y1 - 11];
    m.part('osso', { k: 0.5, bump: [0.3, 0.4], paint: stain('dentina', [0.25, 0.2, 0.3], 0.56, i) }, (g) => {
      for (let k = 1; k <= 5 * cut; k++) {
        const t2 = k / 5;
        const [nx, ny] = [cx + u * 54 + u * 34 * Math.sin(t2 * 2.6), y1 - 11 - t2 * (40 - Math.abs(u) * 34)];
        g.cone([px, py, (i % 2) * 6 - 2], [nx, ny, (i % 2) * 6 - 2 + t2 * 4], 2.7 - t2, 2.6 - t2 * 1.2);
        [px, py] = [nx, ny];
      }
    });
  }
  // Tendões largados na areia, que procuram onde se agarrar
  for (let i = 0; i < 8; i++) {
    const s = i % 2 ? 1 : -1;
    const long = 13 + H(i, seed + 4) * 15;
    const [xa, z] = [cx + s * (30 + H(i, seed + 5) * 8), 4 + i];
    m.part(i % 3 ? 'tendao' : 'gengiva', { k: 1, bump: [0.4, 0.5] }, (g) =>
      g
        .cone([xa, y1 - 4, z], [xa + s * long * 0.45, y1 - 5 - H(i, 3) * 7, z + 2], 2.6, 1.8)
        .cone([xa + s * long * 0.45, y1 - 5 - H(i, 3) * 7, z + 2], [xa + s * long, y1 - 0.6, z + 3], 1.8, 0.7),
    );
  }
  return { w: 120, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** O que a última onda largou: estrela-do-mar, conchas, um punhado de alga e, às vezes, uma garrafa */
function jetsam(seed = 1) {
  const m = model();
  const [cx, y1] = [24, 14];
  m.part('algaEscura', { k: 1.6, bump: [0.7, 0.5], paint: stain('alga', [0.3, 0.3, 0.3], 0.56, seed) }, (g) => {
    for (let i = 0; i < 5; i++) g.ball([cx - 12 + i * 5, y1 - 0.6, H(i, seed) * 6 - 3], [4.4, 1.6 + H(i, seed + 1) * 1.4, 3]);
  });
  const [sx, tilt] = [cx + 12, H(seed, 4) * 70];
  m.push(rotM(-52, 0, tilt), [sx, y1 - 2.2, 4]);
  m.part('estrela', { k: 1.2, bump: [0.4, 0.9] }, (g) => {
    for (let i = 0; i < 5; i++) g.cone([0, 0, 0], [Math.cos(i * 1.257) * 6, Math.sin(i * 1.257) * 6, 0], 2, 0.8);
  });
  m.pop();
  for (let i = 0; i < 3; i++) {
    const x = cx - 18 + H(i, seed + 5) * 30;
    m.part(i % 2 ? 'concha' : 'fossil', { bump: [0.4, 0.8] }, (g) => g.ball([x, y1 - 1.4, 8], [2.7, 2.1, 1.7]));
  }
  if (H(seed, 6) < 0.5) {
    m.push(rotM(0, 20, 78), [cx - 6, y1 - 3, 6]);
    m.part('vidroGarrafa', { k: 0.8 }, (g) => g.cone([0, 6, 0], [0, -3, 0], 3).cone([0, -4, 0], [0, -9, 0], 1.5, 1.2));
    m.part('madeira', {}, (g) => g.cone([0, -9.6, 0], [0, -11, 0], 1.1));
    m.pop();
  }
  return { w: 48, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

export const SHORE_PROPS = { capsized, cargo, driftwood, kneeler, relic, remains, jetsam };
