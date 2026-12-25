// Objetos da Fenda, no mesmo formato de props.mjs: o que vive em volta das chaminés do fundo e o que caiu no abismo.
import { model, noise3, rotM } from '../sculpt.mjs';
import { hash as H } from './noise.mjs';

const TAU = Math.PI * 2;
/** Metal velho com placas de outro material */
const eaten = (by, seed = 0, limit = 0.56) => ({
  k: 1.2,
  bump: [0.4, 0.3],
  paint: (p) => (noise3(p[0] * 0.15 + seed, p[1] * 0.13, p[2] * 0.15) > limit ? by : null),
});

/** Chaminé que a água quente ergueu: tubos de minério com a boca e as rachas em brasa; `tall` = altura do maior (px) */
function smoker(seed = 1, tall = 84) {
  const m = model();
  const [cx, y1] = [44, tall + 14];
  const crust = (k) => ({
    k: 3,
    bump: [1.7, 0.17],
    paint: (p) => {
      const vein = noise3(p[0] * 0.13 + seed + k * 3, p[1] * 0.08, p[2] * 0.13);
      if (Math.abs(vein - 0.5) < 0.015 && y1 - p[1] > 7) return 'magma';
      const salt = noise3(p[0] * 0.2, p[1] * 0.16 + seed + k, p[2] * 0.2);
      return salt > 0.75 ? 'enxofre' : salt < 0.27 ? 'ferrugem' : null;
    },
  });
  m.part('crosta', crust(9), (g) => g.ball([cx, y1 + 2, 0], [36, 9, 17]));
  const n = 3 + Math.floor(H(seed, 1) * 2);
  for (let i = 0; i < n; i++) {
    const up = tall * [1, 0.56, 0.78, 0.4][i];
    const [x, z] = [cx + [2, -19, 19, -4][i] + (H(i, 2, seed) - 0.5) * 6, [0, 5, -5, 13][i]];
    const lean = (H(i, 3, seed) - 0.5) * 12;
    const [mid, tip] = [
      [x + lean * 0.7, y1 - up * 0.5, z],
      [x + lean, y1 - up, z],
    ];
    m.part('crosta', crust(i), (g) => {
      g.cone([x, y1 + 2, z], mid, 10.5, 6.8).cone(mid, tip, 6.8, 5.4);
      for (let j = 0; j < 5; j++) {
        const t = 0.15 + 0.75 * H(i, j + 4, seed);
        const a = H(i, j + 9, seed) * TAU;
        g.ball([x + lean * t + Math.cos(a) * 5.5, y1 - up * t, z + Math.sin(a) * 4], 2.4 + H(i, j + 14, seed) * 3);
      }
      g.ball([tip[0], tip[1] - 2, z], [3.8, 3.4, 3.8], undefined, true);
    });
    m.part('magma', {}, (g) => g.ball([tip[0], tip[1] + 0.6, z], [3.9, 1.8, 3.9]));
  }
  return { w: 88, h: y1 + 3, ox: cx, oy: y1 + 1, m };
}

/** Vermes-tubo: moita de canudos claros e tortos, cada um com um penacho de plumas vermelhas */
function tubeworms(n = 12, seed = 1) {
  const m = model();
  const half = 7 + n * 1.7;
  const [cx, y1] = [Math.ceil(half + 12), 56];
  for (let i = 0; i < n; i++) {
    const up = 12 + H(i, 1, seed) * 26;
    const [x, z] = [cx + ((i + 0.5) / n - 0.5) * half * 1.3, [-7, 0, 6][i % 3]];
    const lean = (H(i, 2, seed) - 0.5) * 22 + (x - cx) * 0.24;
    const bow = (H(i, 3, seed) - 0.5) * 9;
    const [low, high, tip] = [
      [x + lean * 0.1 + bow, y1 - up * 0.36, z],
      [x + lean * 0.5 + bow * 0.7, y1 - up * 0.72, z],
      [x + lean, y1 - up, z],
    ];
    m.part('tubo', { k: 0.5, bump: [0.5, 0.6] }, (g) =>
      g
        .cone([x, y1 + 1, z], low, 1.8, 1.5)
        .cone(low, high, 1.5, 1.4)
        .cone(high, tip, 1.4, 1.8),
    );
    const tilt = Math.max(-0.7, Math.min(0.7, lean / up));
    m.part('verme', { k: 0.5, bump: [0.7, 0.8] }, (g) => {
      for (let j = -2; j <= 2; j++) {
        const long = 9 - Math.abs(j) * 1.6;
        const a = tilt + j * 0.24;
        g.cone([tip[0], tip[1], z], [tip[0] + Math.sin(a) * long, tip[1] - Math.cos(a) * long, z + (j % 2)], 1.1, 0.9);
      }
    });
    m.spot([tip[0] + Math.sin(tilt) * 8, tip[1] - Math.cos(tilt) * 8, z + 3], 0xffc0a0);
  }
  for (let i = 0; i < 4; i++)
    m.part('pedra', { bump: [0.8, 0.2] }, (g) => g.ball([cx + (i - 1.5) * half * 0.5, y1, 4], [half * 0.32, 4 + H(i, 5, seed) * 2, 7]));
  return { w: cx * 2, h: y1 + 3, ox: cx, oy: y1 + 1, m };
}

/** Ovas da Mãe: bolsas acesas com o filhote encolhido dentro; `hang` = penduradas por fios, em vez de no chão */
function roe(n = 9, seed = 1, hang = false) {
  const m = model();
  const [cx, h] = [30, hang ? 74 : 44];
  for (let i = 0; i < n; i++) {
    const r = 4.2 + H(i, 1, seed) * 3.8;
    const a = i * 2.4 + H(i, 2, seed);
    const far = Math.sqrt(i / n) * 17;
    const drop = 26 + H(i, 3, seed) * 34;
    const p = hang
      ? [cx + Math.cos(a) * far, drop, Math.sin(a) * 9]
      : [cx + Math.cos(a) * far, h - 4 - r * 0.5 - (17 - far) * 0.9 - H(i, 4, seed) * 4, Math.sin(a) * 10 + 4];
    if (hang) m.part('coralRoxo', { bump: [0.4, 0.4] }, (g) => g.cone([cx + (p[0] - cx) * 0.4, 0, 0], [p[0], p[1] - r, p[2]], 1.1, 1.5));
    // Casca na sombra e o miolo aceso, um pouco para cima
    const pink = H(i, 5, seed) < 0.3;
    m.part(pink ? 'cascaRosa' : 'cascaOva', { k: 0.4 }, (g) => g.ball(p, r));
    m.part(pink ? 'ovaRosa' : 'ova', {}, (g) => g.ball([p[0] - r * 0.12, p[1] - r * 0.1, p[2] + r * 0.62], [r * 0.7, r * 0.7, r * 0.4]));
    m.spot([p[0] - r * 0.45, p[1] - r * 0.5, p[2] + r], 0xf4ffff);
    // O filhote: um vulto curvo, com o olho aceso
    const s = H(i, 6, seed) < 0.5 ? 1 : -1;
    m.part('pele', { k: 0.8 }, (g) =>
      g
        .ball([p[0], p[1] + 0.6, p[2] + r * 0.86], [r * 0.46, r * 0.3, 0.8], [0, 0, s * 28])
        .ball([p[0] + s * r * 0.32, p[1] - r * 0.18, p[2] + r * 0.86], [r * 0.24, r * 0.24, 0.8]),
    );
    m.spot([p[0] + s * r * 0.36, p[1] - r * 0.2, p[2] + r + 2], 0xf4ffff);
  }
  if (!hang) m.part('coralRoxo', { k: 2, bump: [0.8, 0.3] }, (g) => g.ball([cx, h - 1, 0], [23, 5, 11]).ball([cx - 9, h - 3, -4], [9, 6, 7]));
  return { w: 60, h, ox: cx, oy: hang ? 0 : h - 1, m };
}

/** Sino de mergulho de bronze, com as escotilhas acesas: alguém já chegou até aqui. `hung` = pendurado, a prumo, pela argola */
function divingBell(seed = 1, hung = false) {
  const m = model();
  const [cx, y1] = [42, 104];
  const bronze = eaten('azinhavre', seed, 0.57);
  m.push(rotM(0, 0, hung ? 0 : -5), [cx, y1 - 3, 0]);
  m.part('bronzeVelho', bronze, (g) =>
    g
      .cyl([0, 1, 0], [0, -6, 0], 33, 2)
      .cone([0, -6, 0], [0, -54, 0], 29, 25)
      .ball([0, -54, 0], [25, 22, 25])
      .cyl([0, -74, 0], [0, -80, 0], 8, 1.4)
      .ring([0, -86, 0], [0, 0, 1], 6, 1.9),
  );
  for (const y of [-11, -32, -55])
    m.part('bronzeVelho', eaten('azinhavre', seed + y, 0.62), (g) => g.ring([0, y, 0], [0, 1, 0], y < -40 ? 25.4 : 29 + y * 0.06, 1.9));
  // Rebites nas cintas
  m.part('latao', {}, (g) => {
    for (const y of [-11, -32, -55])
      for (let i = 0; i < 9; i++) {
        const a = (i / 8 - 0.5) * 2.7;
        const r = (y < -40 ? 25.4 : 29 + y * 0.06) + 1.7;
        g.ball([Math.sin(a) * r, y, Math.cos(a) * r], 1);
      }
  });
  for (const [a, y, r] of [
    [-0.52, -44, 7.4],
    [0.5, -44, 7.4],
    [0, -21, 6],
  ]) {
    const out = 26.6;
    m.push(rotM(0, (a * 180) / Math.PI, 0), [Math.sin(a) * out, y, Math.cos(a) * out]);
    m.part('latao', eaten('azinhavre', seed + a, 0.66), (g) => g.ring([0, 0, 1], [0, 0, 1], r, 1.8));
    m.part('janela', {}, (g) => g.ball([0, 0, 0.6], [r - 0.6, r - 0.6, 1]));
    m.part('bronzeVelho', {}, (g) => g.cone([-r, 0, 2], [r, 0, 2], 0.8).cone([0, -r, 2], [0, r, 2], 0.8));
    m.pop();
  }
  m.part('craca', {}, (g) => {
    for (let i = 0; i < 9; i++) {
      const a = (H(i, 1, seed) - 0.5) * 2.4;
      g.cone([Math.sin(a) * 30, -4 - H(i, 2, seed) * 9, Math.cos(a) * 29], [Math.sin(a) * 32, -5 - H(i, 2, seed) * 9, Math.cos(a) * 31], 1.9, 1.1);
    }
  });
  m.pop();
  if (hung) return { w: 84, h: y1 + 2, ox: cx, oy: y1 - 94, m };
  // Mangueira partida, enrolada ao lado
  for (let i = 0; i < 3; i++)
    m.part('piche', { bump: [0.4, 0.8] }, (g) => g.ring([cx + 27, y1 - 2 - i * 2.6, 24], [0.06, 1, 0.12], 9 - i * 0.6, 1.5));
  return { w: 88, h: y1 + 2, ox: cx, oy: y1, m };
}

/** Âncora de navio enorme, meio enterrada, com o começo da corrente e o que já cresceu nela */
function titanAnchor(seed = 1) {
  const m = model();
  const [cx, y1] = [76, 168];
  const iron = (k) => ({ ...eaten('ferrugem', seed + k, 0.47), k: 3, bump: [0.9, 0.16] });
  m.push(rotM(-10, 0, -17), [cx + 6, y1 - 6, 0]);
  m.part('ferro', iron(0), (g) => {
    g.cone([0, 4, 0], [0, -120, 0], 7.4, 5.4).ring([0, -136, 0], [0, 0, 1], 11, 3.2);
    for (const s of [-1, 1]) {
      let [px, py] = [0, 0];
      for (let i = 1; i <= 6; i++) {
        const a = (i / 6) * 1.3;
        const [x, y] = [s * Math.sin(a) * 60, -60 + Math.cos(a) * 60];
        g.cone([px, py, 0], [x, y, 0], 7.6 - i * 0.4, 7.2 - i * 0.4);
        [px, py] = [x, y];
      }
      g.box([s * 54, -46, 0], [3.4, 17, 13], 2, [0, 0, s * 30]);
    }
  });
  m.part('tabuaEscura', { k: 2, bump: [0.7, 0.24], paint: (p) => (noise3(p[0] * 0.09 + seed, p[1] * 0.4, p[2] * 0.2) > 0.6 ? 'limo' : null) }, (g) =>
    g.cone([0, -106, -34], [0, -106, 0], 5, 6.4).cone([0, -106, 0], [0, -106, 34], 6.4, 5).box([0, -106, 0], [40, 5.4, 5.4], 2),
  );
  m.part('ferro', iron(4), (g) => {
    for (const s of [-24, 0, 24]) g.box([s, -106, 0], [2.4, 6.4, 6.4], 1);
  });
  // Corais nos braços
  for (let i = 0; i < 9; i++) {
    const s = i % 2 ? 1 : -1;
    const a = 0.35 + H(i, 1, seed) * 0.85;
    const [x, y] = [s * Math.sin(a) * 60, -60 + Math.cos(a) * 60 - 6];
    const up = 7 + H(i, 2, seed) * 9;
    m.part(['coral', 'coralRosa', 'coralRoxo'][i % 3], { bump: [0.4, 0.5] }, (g) => {
      for (let j = -1; j <= 1; j++) g.cone([x, y, 5], [x + j * up * 0.6, y - up * (1 - Math.abs(j) * 0.3), 7], 2.2, 1.4);
    });
    m.spot([x, y - up - 1, 8], 0x9cfff0);
  }
  m.pop();
  return { w: 156, h: y1 + 2, ox: cx, oy: y1, m };
}

const hungBell = (seed) => divingBell(seed, true);

export const ABYSS_PROPS = { smoker, tubeworms, roe, divingBell, hungBell, titanAnchor };
