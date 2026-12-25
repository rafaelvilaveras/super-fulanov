// Objetos da Cidade afogada (Ato 2), no mesmo formato de props.mjs: o cais, o que afundou e o que cresceu em cima.
import { model, noise3, rotM } from '../sculpt.mjs';
import { hash as H } from './noise.mjs';

const TAU = Math.PI * 2;
const planks = (seed = 0) => ({ bump: [0.4, 0.3], paint: (p) => (noise3(p[0] * 0.12 + seed, p[1] * 0.5, p[2] * 0.2) > 0.6 ? 'tabuaEscura' : null) });
const rust = (seed = 0, limit = 0.56) => ({
  bump: [0.35, 0.4],
  paint: (p) => (noise3(p[0] * 0.24 + seed, p[1] * 0.2, p[2] * 0.2) > limit ? 'ferrugem' : null),
});
/** Pedra com limo que sobe do chão (`y1`) até `up` px */
const slimy = (y1, up, seed = 0) => ({
  bump: [0.6, 0.3],
  paint: (p) => {
    const n = noise3(p[0] * 0.18 + seed, p[1] * 0.18, p[2] * 0.18);
    return y1 - p[1] < up * (0.4 + n) ? 'limo' : n > 0.62 ? 'pedraUmida' : null;
  },
});
const verdigris = (seed = 0, limit = 0.55) => ({
  bump: [0.25, 0.4],
  paint: (p) => (noise3(p[0] * 0.2 + seed, p[1] * 0.16, p[2] * 0.2) > limit ? 'azinhavre' : null),
});
/** Cracas soltas em cima de uma peça: [x, y, z, raio] */
const barnacles = (m, list) => {
  for (const [x, y, z, r] of list)
    m.part('craca', {}, (g) => g.cone([x, y, z], [x, y, z + r * 0.9], r, r * 0.6).ball([x, y, z + r * 1.6], r * 0.4, undefined, true));
};

/** Respiradouro: fenda no fundo com pedras em volta e uma luz verde de onde o ar escapa */
function vent(seed = 1) {
  const m = model();
  const [cx, y1] = [26, 22];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + H(i, 1, seed) * 0.4;
    const r = 3 + H(i, 2, seed) * 2.6;
    m.part(H(i, 3, seed) < 0.4 ? 'pedraClara' : 'pedra', slimy(y1, 5, seed + i), (g) =>
      g.ball(
        [cx + Math.cos(a) * 17, y1 - r * 0.7, Math.sin(a) * 10],
        [r * 1.2, r * (1 + H(i, 4, seed) * 0.7), r],
        [0, 0, (H(i, 5, seed) - 0.5) * 50],
      ),
    );
  }
  m.part('pedraUmida', slimy(y1, 3, seed), (g) =>
    g.cone([cx, y1 + 3, -2], [cx, y1 - 6, -2], 17, 10).ball([cx, y1 - 9, 0], [8, 6, 6], undefined, true),
  );
  m.part('polipo', {}, (g) => g.ball([cx, y1 - 5, 2], [7.4, 2.4, 4]));
  for (let i = 0; i < 6; i++) {
    const [x, z] = [cx - 12 + i * 4.8, 7 + H(i, 6, seed) * 3];
    const tall = 5 + H(i, 7, seed) * 8;
    m.part('coralRosa', { bump: [0.3, 0.5] }, (g) => g.cone([x, y1 - 2, z], [x + (H(i, 8, seed) - 0.5) * 6, y1 - 4 - tall, z], 1.5, 1.1));
    m.spot([x + (H(i, 8, seed) - 0.5) * 6, y1 - 6 - tall, z + 1], 0x9cffe4);
  }
  return { w: 52, h: y1 + 3, ox: cx, oy: y1 + 1, m };
}

// ---------- cais ----------
/** Cabeço de amarração, com voltas de cabo; `loose` = a ponta solta no chão */
function bollard(seed = 1, loose = true) {
  const m = model();
  const [cx, y1] = [22, 30];
  m.part('ferro', { ...rust(seed, 0.5), k: 1.4 }, (g) =>
    g
      .cyl([cx, y1, 0], [cx, y1 - 3, 0], 9, 1)
      .cone([cx, y1 - 3, 0], [cx, y1 - 19, 0], 5.6, 5)
      .ball([cx, y1 - 22, 0], [8.6, 4.4, 8.6]),
  );
  for (let i = 0; i < 4; i++) m.part('corda', { bump: [0.5, 0.8] }, (g) => g.ring([cx, y1 - 7 - i * 2.7, 0], [0.1 * (i % 2), 1, 0.08], 7, 1.5));
  if (loose)
    m.part('corda', { bump: [0.5, 0.8], k: 0.6 }, (g) =>
      g
        .cone([cx + 6, y1 - 7, 4], [cx + 12, y1 - 2.4, 7], 1.5)
        .cone([cx + 12, y1 - 2.4, 7], [cx + 18, y1 - 1.6, 6], 1.5)
        .cone([cx + 18, y1 - 1.6, 6], [cx + 20, y1 - 1.6, 1], 1.5),
    );
  return { w: 46, h: 32, ox: cx, oy: y1 + 1, m };
}
/** Rolo de cabo no chão */
function coil(seed = 1) {
  const m = model();
  const [cx, y1] = [16, 14];
  for (let i = 0; i < 4; i++)
    m.part('corda', { bump: [0.5, 0.8] }, (g) =>
      g.ring([cx + (H(i, 1, seed) - 0.5) * 1.6, y1 - 2 - i * 2.7, 0], [0.06, 1, 0.1], 11.4 - i * 0.5, 1.7),
    );
  return { w: 32, h: 16, ox: cx, oy: y1 + 1, m };
}
/** Âncora encostada, com um pedaço de corrente */
function anchor(seed = 1) {
  const m = model();
  const [cx, y1] = [34, 74];
  m.push(rotM(-8, 0, 16), [cx, y1 - 5, 0]);
  const I = { ...rust(seed, 0.5), k: 1.6 };
  m.part('ferro', I, (g) => {
    g.cone([0, 0, 0], [0, -52, 0], 3, 2.4).ring([0, -58, 0], [0, 0, 1], 4.6, 1.5);
    for (const s of [-1, 1]) {
      // Braços em arco
      let [px, py] = [0, 0];
      for (let i = 1; i <= 5; i++) {
        const a = (i / 5) * 1.25;
        const [x, y] = [s * Math.sin(a) * 24, -24 + Math.cos(a) * 24];
        g.cone([px, py, 0], [x, y, 0], 3, 2.6 - i * 0.2);
        [px, py] = [x, y];
      }
      g.box([s * 22, -17, 0], [1.6, 7, 6], 0.8, [0, 0, s * 30]);
    }
  });
  m.part('tabuaEscura', planks(seed), (g) =>
    g.cone([0, -46, -15], [0, -46, 0], 2.4, 3).cone([0, -46, 0], [0, -46, 15], 3, 2.4).box([0, -46, 0], [17, 2.6, 2.6], 1),
  );
  for (let i = 0; i < 9; i++)
    m.part('ferro', rust(seed + i), (g) =>
      g.ring([5 + Math.min(i, 3) * 2, -60 + Math.max(0, i - 1) * 3.7, 3], i % 2 ? [1, 0, 0] : [0, 0, 1], 2.5, 0.9),
    );
  m.pop();
  return { w: 76, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}
/** Cabeça de lampião: chapéu de ferro (topo em (x, y)), vidros entre varetas e a vela; devolve onde fica a chama */
function lampHead(m, x, y, seed) {
  m.part('ferro', rust(seed), (g) => {
    g.cone([x, y, 0], [x, y + 5, 0], 1.2, 5.4).cyl([x, y + 18, 0], [x, y + 19.6, 0], 5, 0.5);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      g.cone([x + Math.cos(a) * 4.6, y + 6, Math.sin(a) * 4.6], [x + Math.cos(a) * 4.6, y + 18, Math.sin(a) * 4.6], 0.55);
    }
  });
  // Nem o vidro nem o pavio brilham sozinhos: a chama é do jogo, e a água pode apagar o lampião
  m.part('vidroLampiao', {}, (g) => g.cyl([x, y + 6.4, -1.6], [x, y + 17.6, -1.6], 2.5, 0.8));
  m.part('cera', {}, (g) => g.cyl([x, y + 18, 0], [x, y + 14, 0], 1.8, 0.4));
  return [x, y + 13];
}
/** Lampião de parede: chapa, braço curvo e a lanterna em cima dele */
function sconce(seed = 1) {
  const m = model();
  const [cx, y1] = [12, 42];
  m.part('ferro', rust(seed + 1), (g) => {
    g.box([cx, y1 - 9, -3], [3.4, 8, 1.2], 1)
      .ball([cx, y1 - 1.6, -2], 2.2)
      .ball([cx, y1 - 16, -2], 1.8);
    g.cone([cx, y1 - 5, -1], [cx, y1 - 9, 6], 1.3).cone([cx, y1 - 9, 6], [cx, y1 - 16, 4], 1.3, 1.1);
  });
  const flame = lampHead(m, cx, y1 - 37, seed);
  m.part('latao', {}, (g) => g.ball([cx, y1 - 38, 0], 1.5));
  return { w: 24, h: y1 + 2, ox: cx, oy: y1, m, fire: [flame] };
}
/** Lampião do cais: poste torto com braço e a lanterna na ponta */
function dockLamp(tall = 84, seed = 1) {
  const m = model();
  const [cx, y1] = [14, tall + 8];
  const W = planks(seed);
  m.part('tabua', W, (g) => g.cone([cx, y1, 0], [cx + 1, y1 - tall, 0], 3.2, 2.4));
  m.part('pedra', slimy(y1, 6, seed), (g) => g.box([cx, y1 - 3, 0], [6.4, 3.4, 6], 1.2));
  m.part('ferro', rust(seed), (g) =>
    g
      .cone([cx, y1 - tall + 3, 0], [cx + 17, y1 - tall - 1, 0], 1.2)
      .cone([cx + 1, y1 - tall + 15, 0], [cx + 12, y1 - tall + 1, 0], 0.9)
      .ring([cx, y1 - tall + 6, 0], [0, 1, 0], 3.2, 0.8),
  );
  const [lx, ly] = [cx + 16, y1 - tall + 3];
  return { w: cx + 26, h: y1 + 2, ox: cx, oy: y1 + 1, m, fire: [lampHead(m, lx, ly, seed + 3)] };
}
/** Covo de pesca: gaiola de ripas em meia-lua, com rede */
function crabPot(seed = 1) {
  const m = model();
  const [cx, y1] = [20, 24];
  m.push(rotM(0, 24, 0), [cx, y1, 0]);
  const W = planks(seed);
  m.part('tabua', W, (g) => {
    for (const z of [-8, 0, 8]) g.box([0, -1, z], [15, 0.9, 1.3], 0.3);
    for (const x of [-14, 0, 14])
      for (let i = 0; i < 6; i++) {
        const [a, b] = [(i / 6) * Math.PI, ((i + 1) / 6) * Math.PI];
        g.cone([x, -2 - Math.sin(a) * 14, Math.cos(a) * 9], [x, -2 - Math.sin(b) * 14, Math.cos(b) * 9], 1.1);
      }
  });
  for (let i = 1; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    m.part('tabuaEscura', W, (g) => g.box([0, -2 - Math.sin(a) * 14, Math.cos(a) * 9], [15, 0.7, 0.8], 0.2));
  }
  for (let k = 0; k < 9; k++) m.part('rede', {}, (g) => g.cone([-13 + k * 3.2, -3, 8.6], [-13 + k * 3.2, -12, 6.4], 0.4));
  m.pop();
  return { w: 42, h: 26, ox: cx, oy: y1 + 1, m };
}
/** Bote de remos; `over` = emborcado no chão, `tilt` = adernado (graus) */
function boat(seed = 1, over = false, tilt = 0) {
  const m = model();
  const [cx, y1] = [56, over ? 30 : 34];
  m.push(over ? rotM(168, 6, 0) : rotM(-14, 8, tilt), [cx, y1 - (over ? 24 : 6), 0]);
  const W = planks(seed);
  // Meio casco em fiadas: cada tábua é uma linha de pontos mais aberta que a de baixo
  const rib = (t, k) => {
    const x = t * 47;
    const full = Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.4));
    const z = (4 + k * 4.2) * full;
    return [x * (0.82 + k * 0.05), 3 - k * 4.2 - Math.abs(t) ** 2.6 * (4 + k * 2), z];
  };
  for (let k = 0; k < 4; k++)
    for (const s of [-1, 1])
      m.part(k === 3 ? 'tabuaEscura' : 'tabua', { ...W, k: 1.2 }, (g) => {
        for (let i = 0; i < 10; i++) {
          const [a, b] = [rib((i / 10) * 2 - 1, k), rib(((i + 1) / 10) * 2 - 1, k)];
          g.cone([a[0], a[1], a[2] * s], [b[0], b[1], b[2] * s], k === 3 ? 2 : 3);
        }
      });
  m.part('breu', {}, (g) => g.ball([0, -2, 0], [36, 3, 9]));
  for (const x of [-20, 2, 24]) m.part('tabua', W, (g) => g.box([x, -9, 0], [3, 1, 14 - Math.abs(x) * 0.12], 0.4));
  if (!over)
    for (const s of [-1, 1])
      m.part('tabua', planks(seed + 4), (g) =>
        g.cone([-24, -11, s * 9], [30, -14, s * 13], 1.2).box([36, -14.4, s * 13.6], [7, 0.8, 2.6], 0.6, [0, s * 6, -3]),
      );
  m.pop();
  return { w: 112, h: y1 + 3, ox: cx, oy: y1 + 1, m };
}
/** Boia de sinal: tambor de ferro com gaiola e sino, tombada para o lado `lean` (graus) */
function buoy(lean = 9, seed = 1) {
  const m = model();
  const [cx, y1] = [26, 66];
  m.push(rotM(0, 0, lean), [cx, y1 - 10, 0]);
  const I = rust(seed, 0.54);
  m.part('lona', { ...I, k: 1 }, (g) => g.cone([0, 6, 0], [0, -10, 0], 7, 15).cyl([0, -10, 0], [0, -14, 0], 15.4, 1.4));
  m.part('ferro', I, (g) => {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.6;
      g.cone([Math.cos(a) * 11, -13, Math.sin(a) * 11], [Math.cos(a) * 3, -42, Math.sin(a) * 3], 1.1);
    }
    g.ring([0, -28, 0], [0, 1, 0], 7.2, 0.9).cyl([0, -42, 0], [0, -44, 0], 4.4, 0.6);
  });
  m.part('bronze', { ...verdigris(seed, 0.5), k: 1 }, (g) =>
    g.cone([0, -36, 0], [0, -26, 0], 2.4, 5).ring([0, -25.4, 0], [0, 1, 0], 5, 1).ball([0, -23.6, 0], 1.6),
  );
  barnacles(m, [
    [-6, 0, 9, 1.6],
    [2, 3, 8, 1.3],
    [7, -2, 9, 1.8],
    [-1, -3, 12, 1.2],
  ]);
  m.pop();
  return { w: 54, h: y1 + 2, ox: cx, oy: y1 - 2, axis: [cx, y1 - 10], m };
}
/** Roda do leme no pedestal */
function helm(seed = 1) {
  const m = model();
  const [cx, y1] = [26, 62];
  const W = planks(seed);
  m.part('tabuaEscura', W, (g) => g.box([cx, y1 - 14, -3], [5, 14, 3], 0.6).box([cx, y1 - 2, 0], [9, 2, 7], 0.6));
  const cy = y1 - 36;
  m.part('madeira', W, (g) => {
    g.ring([cx, cy, 2], [0, 0.05, 1], 15, 2).ball([cx, cy, 3], [4, 4, 3]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      g.cone([cx, cy, 2], [cx + Math.cos(a) * 22, cy + Math.sin(a) * 22, 2], 1.1, 1.3).ball(
        [cx + Math.cos(a) * 22, cy + Math.sin(a) * 22, 2],
        [1.9, 1.9, 1.9],
      );
    }
  });
  m.part('latao', {}, (g) => g.ball([cx, cy, 6], [2.2, 2.2, 1.4]).ring([cx, cy, 4.4], [0, 0.05, 1], 15, 0.6));
  return { w: 52, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}
/** Canhão de bordo na carreta, com balas empilhadas; `sunk` = tomado de cracas */
function cannon(seed = 1, sunk = false) {
  const m = model();
  const [cx, y1] = [34, 32];
  const W = planks(seed);
  for (const [x, z] of [
    [-14, 8],
    [12, 8],
    [-14, -8],
    [12, -8],
  ])
    m.part('tabuaEscura', W, (g) => g.cyl([cx + x, y1 - 4, z - 2], [cx + x, y1 - 4, z + 2], 4, 0.4));
  m.part('tabua', W, (g) => g.box([cx - 1, y1 - 8, 0], [19, 3, 7], 0.5).box([cx - 10, y1 - 13, 0], [8, 3, 7], 0.5));
  m.push(rotM(0, 0, -7), [cx, y1 - 18, 0]);
  m.part('bronze', { ...verdigris(seed, sunk ? 0.42 : 0.56), k: 1 }, (g) =>
    g
      .cone([-18, 0, 0], [24, 0, 0], 6.8, 4.6)
      .ring([24, 0, 0], [1, 0, 0], 4.6, 1.4)
      .ring([4, 0, 0], [1, 0, 0], 5.6, 1)
      .ring([-10, 0, 0], [1, 0, 0], 6.4, 1.1)
      .ball([-24, 0, 0], [3, 3, 3])
      .cone([-20, 0, 0], [-24, 0, 0], 4, 2),
  );
  m.part('breu', {}, (g) => g.ball([28.4, 0, 0], [1, 3, 3]));
  if (sunk)
    barnacles(m, [
      [-12, -2, 6, 1.8],
      [-6, 2, 6, 1.4],
      [8, -1, 5, 1.8],
      [14, 1, 4.6, 1.3],
      [0, 0, 6, 1.2],
    ]);
  m.pop();
  for (const [x, y] of [
    [-6, 0],
    [2, 0],
    [-2, -6],
  ])
    m.part('ferro', rust(seed), (g) => g.ball([cx + 27 + x, y1 - 4 + y, 8], 3.7));
  return { w: 72, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}
/** Baú; `open` = tampa aberta, com moedas; com limo se `sunk` */
function chest(open = true, seed = 1, sunk = false) {
  const m = model();
  const [cx, y1] = [22, open ? 36 : 26];
  m.push(rotM(0, 18, 0), [cx, y1, 0]);
  const W = sunk ? slimy(y1, 10, seed) : planks(seed);
  m.part('madeira', W, (g) => g.box([0, -7, 0], [15, 7, 10], 0.6));
  if (open) {
    m.part('madeira2', W, (g) => g.box([0, -19, -11], [15, 6.4, 1.6], 0.6, [-16, 0, 0]));
    m.part('ouro', { bump: [1.4, 0.7] }, (g) => g.ball([0, -13, 0], [13, 4, 8]));
    for (const [x, y, z] of [
      [-5, -17, 4],
      [3, -18, 2],
      [9, -15, 5],
      [-10, -15, 3],
    ])
      m.spot([x, y, z + 3], 0xfff0a8);
  } else m.part('madeira2', W, (g) => g.cyl([-15, -13, 0], [15, -13, 0], 9.6, 0.6));
  for (const x of [-12, 12]) m.part('latao', verdigris(seed), (g) => g.box([x, -7, 0], [1.6, 7.4, 10.5], 0.4));
  m.part('latao', {}, (g) => g.box([0, -11, 10.4], [2.6, 3, 0.8], 0.4));
  m.pop();
  return { w: 46, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}
/** Ânfora de barro, em pé ou tombada; `coral` = tomada por um tufo */
function amphora(seed = 1, fallen = false, coral = false) {
  const m = model();
  const [cx, y1] = [fallen ? 22 : 13, fallen ? 20 : 40];
  m.push(fallen ? rotM(0, 0, 100) : rotM(0, 0, (H(seed, 1) - 0.5) * 8), fallen ? [cx - 12, y1 - 9, 0] : [cx, y1, 0]);
  m.part(
    'barro',
    { ...slimy(1e3, 0), k: 2, bump: [0.35, 0.4], paint: (p) => (noise3(p[0] * 0.2 + seed, p[1] * 0.2, 1) > 0.62 ? 'craca' : null) },
    (g) =>
      g
        .cone([0, -1, 0], [0, -14, 0], 2.6, 9)
        .ball([0, -18, 0], [9.6, 8, 9.6])
        .cone([0, -24, 0], [0, -34, 0], 6, 3.4)
        .ring([0, -36, 0], [0, 1, 0], 3.6, 1.3),
  );
  m.part('barro', {}, (g) => {
    for (const s of [-1, 1]) g.cone([s * 4, -34, 0], [s * 9, -31, 0], 1.3).cone([s * 9, -31, 0], [s * 9, -22, 0], 1.3);
  });
  m.part('breu', {}, (g) => g.ball([0, -37, 0.6], [2.8, 0.8, 2.8]));
  if (coral)
    for (let i = 0; i < 5; i++) m.part('coral', { bump: [0.4, 0.5] }, (g) => g.cone([2, -38, 0], [-6 + i * 4, -46 - H(i, 2, seed) * 6, 2], 1.6, 1.1));
  m.pop();
  return { w: fallen ? 52 : 27, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}
/** Figura de proa: mulher de capuz e manto comprido, com uma lanterna apagada contra o peito; `tilt` em graus */
function figurehead(tilt = 24, seed = 1) {
  const m = model();
  const [cx, y1] = [40, 96];
  const W = planks(seed);
  m.push(rotM(0, 0, tilt), [cx, y1 - 6, 0]);
  m.part('tabuaEscura', W, (g) => g.box([0, -4, -6], [7, 8, 5], 1).cone([-2, 2, -6], [-8, 14, -8], 6, 3));
  // Manto com pregas, do capuz aos pés
  m.part('tabua', { ...W, k: 4 }, (g) => g.cone([0, -2, 0], [0, -34, 0], 11, 8).cone([0, -34, 0], [0, -52, 0], 8, 9).ball([0, -54, 0], [10, 6, 7.4]));
  for (let i = -3; i <= 3; i++)
    m.part('tabua', { ...W, k: 1.2 }, (g) => g.cone([i * 3.6, 0, 8 - Math.abs(i) * 1.4], [i * 2, -40, 6 - Math.abs(i) * 0.6], 1.8, 1));
  m.part('tabuaEscura', { ...W, k: 2 }, (g) =>
    g.ball([0, -66, -1], [8.4, 10, 8]).cone([0, -58, 0], [0, -62, 0], 8, 7.6).ball([0.5, -65, 6], [5, 6.4, 5], undefined, true),
  );
  m.part('tabua', { k: 1 }, (g) => g.ball([0.5, -65, 3], [4.4, 5.6, 4]).ball([0.5, -64.4, 7], [0.9, 1.6, 1]));
  m.part('breu', {}, (g) => g.ball([-1.4, -66.4, 7], [1, 0.8, 0.6]).ball([2.4, -66.4, 7], [1, 0.8, 0.6]));
  m.part('tabua', { ...W, k: 1.4 }, (g) => {
    for (const s of [-1, 1]) g.cone([s * 9, -53, 2], [s * 9.6, -42, 6], 3.4, 3).cone([s * 9.6, -42, 6], [s * 2, -40, 12], 3, 2.2);
  });
  m.part('latao', verdigris(seed), (g) => g.cyl([0, -44, 12], [0, -34, 12], 3.6, 0.6).cone([0, -48, 12], [0, -44.6, 12], 1, 3.6));
  m.pop();
  return { w: 84, h: y1 + 12, ox: cx, oy: y1, m };
}
export const SEA_PROPS = { vent, bollard, coil, anchor, dockLamp, sconce, crabPot, boat, buoy, helm, cannon, chest, amphora, figurehead };
