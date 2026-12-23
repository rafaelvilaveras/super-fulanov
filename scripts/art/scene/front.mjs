// Silhuetas do primeiro plano (andam a 1,3 da câmera): presas à borda de cima ou de baixo da tela, quase pretas. Baixas
// de propósito: nada aqui pode esconder o jogador ou um inimigo.
import { mat } from '../develop.mjs';
import { boneStack, skull } from './architecture.mjs';
import { PLANE } from '../normals.mjs';
import { Canvas } from './canvas.mjs';
import { deadTree } from './greenery.mjs';
import { paperLantern, strung } from './arcade.mjs';
import { bundle, prism, stumps } from './basalt.mjs';
import { bars, gear, girder, pipe, valve } from './ironwork.mjs';
import { fbm, hash, smooth } from './noise.mjs';
import { bezier, taper } from './organic.mjs';
import { spar } from './harbor.mjs';
import { anemone, antler, brainCoral, kelp, net, ribbons, rope, seaFan, tubeCoral } from './marine.mjs';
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
/** Pedra bruta presa à borda, com pontas: `spikes` = [x, comprimento, raio na base]; `up` = cresce do chão */
function teeth(R, w, h, spikes, seed, up) {
  R.area(0, 0, w, h, (x, y) => {
    const v = up ? h - 1 - y : y;
    const shore = 13 + fbm(x, 2, 34, seed) * 20 - (Math.abs(x - w / 2) / (w / 2)) ** 4 * 26;
    let top = v < shore ? 4 + Math.min(4, (shore - v) * 0.6) : -1;
    for (const [cx, long, r] of spikes) {
      const reach = r * Math.max(0, 1 - v / long) ** 0.8;
      const u = (x + 0.5 - cx - (fbm(v, cx, 18, seed) - 0.5) * 5) / reach;
      if (v < long && Math.abs(u) < 1) top = Math.max(top, 5 + Math.sqrt(1 - u * u) * reach * 0.8 + Math.sin(v * 0.7) * 0.4);
    }
    if (top >= 0) R.max(x, y, top + (fbm(x, y, 8, seed + 3) - 0.5) * 2, 'pedra');
  });
}
/** Cogumelo de perfil: pé torto e chapéu com lamelas acesas por baixo */
function shroom(R, x, h, tall, r, seed) {
  for (let j = 0; j < tall; j++) {
    const cx = x + Math.sin(j * 0.05 + seed) * 3;
    for (let q = -2; q <= 2; q++) R.max(Math.round(cx) + q, h - 1 - j, 6 - Math.abs(q) * 0.6, 'caule');
  }
  const cx = Math.round(x + Math.sin(tall * 0.05 + seed) * 3);
  R.area(cx - r, h - tall - r, cx + r + 1, h - tall + 5, (px, py) => {
    const u = (px - cx) / r;
    const v = (h - tall - py) / (r * 0.8);
    if (v >= 0 && u * u + v * v < 1) R.max(px, py, 8 + Math.sqrt(1 - u * u - v * v) * r * 0.5, 'chapeu');
    else if (v < 0 && v > -0.24 * Math.sqrt(1 - u * u)) R.max(px, py, 7, 'esporo');
  });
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
  // ---------- cemitério ----------
  branches: {
    w: 230,
    h: 104,
    edge: 'top',
    draw(R) {
      deadTree(R, -18, 26, 150, 5, { lean: 4.6, r: 8, h0: 6 });
      deadTree(R, 250, -14, 130, 9, { lean: -5.4, r: 7, h0: 6 });
    },
  },
  graves: {
    w: 210,
    h: 64,
    edge: 'bottom',
    draw(R) {
      for (const [x, half, tall, cross] of [[34, 15, 44, false], [82, 4, 52, true], [128, 17, 38, false], [176, 4, 46, true]]) {
        R.area(x - 18, 64 - tall, x + 19, 64, (px, py) => {
          const [u, up] = [Math.abs(px + 0.5 - x), 64 - py];
          const arm = cross && Math.abs(up - tall * 0.68) < 4 && u < 14;
          const inside = cross ? u < half || arm : u < half * (up > tall - half ? Math.sqrt(Math.max(0, 1 - ((up - tall + half) / half) ** 2)) : 1);
          if (inside) R.max(px, py, 6 + Math.min(2.5, (half - u) * 0.8) + (fbm(px, py, 8, x) - 0.5) * 2, 'pedra');
        });
      }
      weeds(R, 210, 64, 70);
    },
  },
  // ---------- catedral ----------
  drapes: {
    w: 150,
    h: 128,
    edge: 'top',
    draw(R) {
      for (const [x0, w, long, seed] of [[4, 46, 112, 3], [58, 40, 80, 7], [106, 40, 100, 11]])
        R.area(x0, 0, x0 + w, long, (x, y) => {
          const u = (x - x0) / w;
          if (y > long * (0.82 + 0.18 * hash(Math.floor(u * 7), seed)) - fbm(x, 2, 6, seed) * 12) return;
          R.max(x, y, 6 + Math.sin(u * 14 + y * 0.01) * 2.4, u < 0.09 || u > 0.91 ? 'ouro' : 'pano', -y * 0.0006);
        });
    },
  },
  /** Sanefa em festões, com franja e borlas, e a ponta de uma cortina recolhida por um cordão */
  swags: {
    w: 236,
    h: 118,
    edge: 'top',
    draw(R) {
      const fringe = (x, y, d) => R.max(x, y, 8 + (x % 3 ? 0 : -1.6), 'ouro', d * 0.02);
      // Cortina da ponta: pregas que se juntam no cordão e abrem de novo
      R.area(188, 0, 236, 118, (x, y) => {
        const tie = 66;
        const half = y < tie ? 21 - 11 * smooth(10, tie, y) : 10 + 9 * smooth(tie, 112, y);
        const cx = 210 + Math.sin(y * 0.03) * 3;
        const u = (x + 0.5 - cx) / half;
        const end = 108 + Math.sin(x * 0.4) * 2;
        if (Math.abs(u) > 1 || y > end + 6) return;
        if (Math.abs(y - tie) < 2.6 || y > end) return fringe(x, y, 0);
        R.max(x, y, 5 + Math.sqrt(1 - u * u) * 4 + Math.sin(u * 9 + Math.sin(y * 0.02) * 2) * 1.8, 'pano', -0.03 - Math.abs(y - tie) * 0.0006);
      });
      for (const [a, b, deep] of [
        [0, 82, 40],
        [72, 146, 33],
        [136, 200, 44],
      ])
        R.area(a, 0, b, deep + 16, (x, y) => {
          const u = ((x + 0.5 - a) / (b - a)) * 2 - 1;
          const low = 9 + deep * Math.max(0, 1 - u * u) ** 0.8;
          if (y > low + 5) return;
          if (y > low - 1) return fringe(x, y, y - low);
          const t = y / low;
          R.max(x, y, 9 + Math.sin(t * Math.PI * (2.2 + deep * 0.05)) * 2.2 - Math.abs(u) * 2, 'pano', -t * 0.08);
        });
      // Borlas nas emendas dos festões
      for (const [x, long] of [
        [77, 46],
        [141, 60],
      ]) {
        rope(R, [x, 0], [x + 0.6, long], 0, { r: 1.2, h0: 9, mat: 'ouro' });
        R.area(x - 6, long - 3, x + 7, long + 20, (px, py) => {
          const [u, v] = [Math.abs(px + 0.5 - x), py - long];
          const r = v < 6 ? Math.sqrt(Math.max(0, 1 - ((v - 2) / 4.6) ** 2)) * 4.4 : 2.6 + (v - 6) * 0.24;
          if (u < r) R.max(px, py, 9 + (1 - u / r) * 2 - (v > 7 && px % 2 ? 1.6 : 0), 'ouro', v < 6 ? 0.04 : -0.04);
        });
      }
      R.area(0, 0, 236, 5, (x, y) => R.max(x, y, 12 - Math.abs(y - 2), 'ouro', 0.02));
    },
  },
  spears: {
    w: 200,
    h: 66,
    edge: 'bottom',
    draw(R) {
      for (let k = 0; k < 13; k++) {
        const x = Math.round(8 + k * 15.4);
        R.area(x - 3, 6, x + 4, 66, (px, y) => {
          const half = y < 20 ? (y - 6) * 0.22 : 1.7;
          if (Math.abs(px - x) <= half) R.max(px, y, 8 - Math.abs(px - x) * 0.8, 'ferro');
        });
      }
      for (const y0 of [25, 56]) R.area(0, y0, 200, y0 + 5, (x, y) => R.max(x, y, 9 - Math.abs(y - y0 - 2), 'ferro'));
    },
  },
  // ---------- carne ----------
  tendons: {
    w: 190,
    h: 118,
    edge: 'top',
    draw(R) {
      R.area(0, 0, 190, 40, (x, y) => {
        const shore = 12 + fbm(x, 2, 34, 51) * 22 - (Math.abs(x - 95) / 95) ** 4 * 24;
        if (y < shore) R.max(x, y, 6 + Math.min(6, (shore - y) * 0.7) + (fbm(x, y, 11, 52) - 0.5) * 5, fbm(x, y, 16, 53) > 0.6 ? 'tendao' : 'carne');
      });
      for (const [x, long, r, bow] of [[22, 62, 4, 9], [50, 104, 6, -12], [84, 48, 3.4, 6], [112, 88, 5, 12], [142, 112, 4.4, -8], [170, 56, 3.6, 5]])
        taper(R, bezier([x, 4], [x + bow, long * 0.4], [x - bow * 0.6, long * 0.7], [x + bow * 0.3, long]), 0, 0, { h0: 7, seed: x, mat: (t, u) => (Math.abs(u) < 0.4 ? 'tendao' : 'gengiva'), radius: (t) => r * (1.5 * Math.exp(-t * 7) + 0.5 - 0.2 * t) + (t > 0.94 ? 1.4 : 0) });
    },
  },
  tusks: {
    w: 196,
    h: 64,
    edge: 'bottom',
    draw(R) {
      R.area(0, 30, 196, 64, (x, y) => {
        const shore = 9 + fbm(x, 2, 30, 55) * 20 - (Math.abs(x - 98) / 98) ** 4 * 22;
        if (63 - y < shore) R.max(x, y, 8 + Math.min(6, (shore - 63 + y) * 0.7) + (fbm(x, y, 11, 56) - 0.5) * 5, 'gengiva');
      });
      for (const [x, tall, r, bow] of [[26, 38, 7, 10], [58, 58, 9, 16], [96, 34, 7, -8], [130, 54, 8.6, -16], [166, 40, 7, -10]])
        taper(R, bezier([x, 62], [x + bow * 0.7, 62 - tall * 0.35], [x + bow, 62 - tall * 0.7], [x + bow * 0.2, 62 - tall]), 0, 0, { h0: 6, seed: x, mat: (t) => (t < 0.3 ? 'dentina' : 'osso'), radius: (t) => r * (1 - t ** 1.8) + 0.4 });
    },
  },
  // ---------- cavernas ----------
  stalactites: {
    w: 196,
    h: 92,
    edge: 'top',
    draw: (R) => teeth(R, 196, 92, [[26, 46, 9], [58, 84, 13], [84, 40, 8], [112, 66, 11], [140, 90, 12], [170, 48, 9]], 31, false),
  },
  stalagmites: {
    w: 190,
    h: 60,
    edge: 'bottom',
    draw: (R) => teeth(R, 190, 60, [[30, 40, 10], [62, 58, 12], [92, 34, 9], [128, 52, 12], [160, 38, 9]], 37, true),
  },
  shrooms: {
    w: 150,
    h: 66,
    edge: 'bottom',
    draw(R) {
      teeth(R, 150, 66, [], 41, true);
      for (const [x, tall, r, seed] of [[28, 34, 13, 1], [56, 48, 17, 4], [88, 28, 11, 2], [118, 42, 15, 5]]) shroom(R, x, 66, tall, r, seed);
    },
  },
  // ---------- mar ----------
  rigging: {
    w: 250,
    h: 112,
    edge: 'top',
    draw(R) {
      spar(R, -10, 8, 262, 22, 6, { h0: 6, mat: 'tabua', dark: 'tabuaEscura', seed: 5 });
      rope(R, [10, 10], [150, 14], 62, { r: 1.5, h0: 9 });
      rope(R, [118, 12], [240, 20], 40, { r: 1.5, h0: 9 });
      rope(R, [64, 12], [60, 92], 0, { r: 1.3, h0: 5 });
      rope(R, [196, 18], [201, 104], 0, { r: 1.3, h0: 5 });
      // Moitões nas pontas dos cabos
      for (const [x, y] of [[60, 92], [201, 104]])
        R.area(x - 6, y - 8, x + 7, y + 8, (px, py) => {
          const q = Math.hypot((px + 0.5 - x) / 5.4, (py + 0.5 - y) / 7.4);
          if (q < 1) R.max(px, py, 9 + Math.sqrt(1 - q * q) * 4 - (Math.abs(px - x) < 1 ? 1.6 : 0), 'tabuaEscura');
        });
    },
  },
  netting: {
    w: 200,
    h: 104,
    edge: 'top',
    draw(R) {
      spar(R, -10, 10, 212, 4, 5, { h0: 6, mat: 'tabua', dark: 'tabuaEscura', seed: 9 });
      net(R, 14, 186, 8, 66, 7, { sag: 20, h0: 5 });
    },
  },
  piles: {
    w: 190,
    h: 66,
    edge: 'bottom',
    draw(R) {
      for (const [x, tall, r, lean] of [[24, 48, 9, 3], [92, 60, 11, -4], [160, 40, 9, 4]]) {
        spar(R, x, 70, x + lean, 66 - tall, r, { h0: 4, mat: 'tabua', dark: 'tabuaEscura', seed: x, end: r * 0.92 });
        for (let k = 0; k < 3; k++) rope(R, [x + lean - r - 1, 66 - tall + 12 + k * 4], [x + lean + r + 1, 66 - tall + 13 + k * 4], 1.6, { r: 1.7, h0: 13 });
      }
      rope(R, [27, 32], [88, 22], 15, { r: 1.7, h0: 12 });
      rope(R, [88, 22], [164, 40], 17, { r: 1.7, h0: 12 });
    },
  },
  kelps: {
    w: 200,
    h: 66,
    edge: 'bottom',
    draw(R) {
      ribbons(R, 6, 194, 68, 46, 3, { every: 3 });
      for (const [x, tall, seed] of [[30, 58, 2], [74, 44, 5], [118, 60, 8], [166, 50, 11]]) kelp(R, x, 68, tall, seed, { h0: 7 });
    },
  },
  corals: {
    w: 240,
    h: 66,
    edge: 'bottom',
    draw(R) {
      ribbons(R, 14, 224, 68, 22, 7, { every: 4 });
      brainCoral(R, 74, 68, 24, 3, { h0: 5 });
      brainCoral(R, 172, 68, 18, 8, { h0: 5, mat: 'coralRosa' });
      antler(R, 120, 68, 46, 5, { h0: 6 });
      antler(R, 42, 68, 36, 9, { h0: 6, mat: 'coralRosa' });
      seaFan(R, 196, 68, 42, 4, { h0: 7 });
      tubeCoral(R, 148, 68, 26, 4, 6, { h0: 8 });
    },
  },
  // ---------- Fortaleza enferrujada ----------
  lanterns: {
    w: 260,
    h: 82,
    edge: 'top',
    draw(R) {
      const [a, b] = [[0, 6], [259, 14]];
      rope(R, a, b, 34, { r: 1.2, h0: 4 });
      strung(a, b, 34, 5).forEach(([x, y], i) => paperLantern(R, x, y, ['Rubro', 'Ambar', 'Rubro', 'Jade', 'Ambar'][i], { r: 11, h0: 7 }));
    },
  },
  awnings: {
    w: 220,
    h: 48,
    edge: 'top',
    draw(R) {
      R.area(0, 0, 220, 48, (x, y) => {
        const k = Math.floor(x / 22);
        const hem = 30 + Math.sqrt(Math.max(0, 1 - ((x % 22) / 11 - 1) ** 2)) * 10;
        if (y < hem) R.max(x, y, 8 + Math.sin((x / 73) * Math.PI) * 1.4 - (Math.abs(y - 28) < 1 ? 1 : 0), k % 2 ? 'vela' : 'lona', -y * 0.004);
      });
    },
  },
  baskets: {
    w: 176,
    h: 46,
    edge: 'bottom',
    draw(R) {
      for (const [cx, r, tall, seed] of [[34, 27, 24, 1], [96, 34, 30, 2], [148, 24, 21, 3]]) {
        R.area(cx - r, 46 - tall, cx + r, 46, (x, y) => {
          const v = (46 - y) / tall;
          const u = (x + 0.5 - cx) / (r * (0.72 + 0.28 * v));
          if (Math.abs(u) < 1) R.max(x, y, 6 + Math.sqrt(1 - u * u) * 9 + ((Math.floor(y / 3) + Math.floor(u * 7)) % 2 ? 1 : 0), 'corda');
        });
        for (let k = 0; k < 9; k++) {
          const [bx, by, q] = [cx + (hash(k, 1, seed) - 0.5) * r * 1.5, 46 - tall - hash(k, 2, seed) * 5, 6];
          R.area(bx - q, by - q, bx + q, by + q, (x, y) => {
            const d = Math.hypot(x + 0.5 - bx, y + 0.5 - by) / q;
            if (d < 1) R.max(x, y, 5 + Math.sqrt(1 - d * d) * 6, 'pedra');
          });
        }
      }
    },
  },
  hooks: {
    w: 150,
    h: 126,
    edge: 'top',
    draw(R) {
      girder(R, 0, 150, 6, 20, { seed: 3, drip: false });
      for (const [x, y1, hook] of [
        [30, 92, true],
        [76, 70, false],
        [118, 104, true],
      ]) {
        chain(R, x, 24, y1);
        if (!hook) continue;
        for (let i = 0; i < 30; i++) {
          const a = (i / 30) * Math.PI * 1.4;
          const [cx, cy] = [x + 7 - Math.cos(a) * 7, y1 + 6 + Math.sin(a) * 8];
          R.area(cx - 2, cy - 2, cx + 3, cy + 3, (px, py) => {
            const d = Math.hypot(px + 0.5 - cx, py + 0.5 - cy);
            if (d < 2.4 - i * 0.04) R.max(px, py, 6 - d, 'ferro');
          });
        }
      }
    },
  },
  pipes: {
    w: 210,
    h: 62,
    edge: 'bottom',
    draw(R) {
      // Sobem e descem pela borda da tela: nenhuma ponta fica cortada no ar
      pipe(R, [[14, 90], [14, 22], [196, 22], [196, 90]], 8, { seed: 5 });
      pipe(R, [[46, 90], [46, 44], [150, 44], [150, 90]], 6, { seed: 9, h0: 6 });
      valve(R, 104, 20, 13, { seed: 2, h0: 14 });
    },
  },
  organ: {
    w: 210,
    h: 76,
    edge: 'top',
    draw(R) {
      // Colunas de basalto que pendem, cada uma até onde quebrou
      for (let i = 0; i < 13; i++) {
        const long = 18 + 52 * Math.sin(((i + 0.7) / 13.4) * Math.PI) ** 1.4 * (0.45 + 0.55 * hash(i, 1, 9));
        prism(R, 10 + i * 15.6, 17, -20, Math.round(long), { seed: i + 3, cap: false, h0: 4 + hash(i, 2, 9) * 6, cut: 34 });
      }
    },
  },
  stubs: {
    w: 230,
    h: 64,
    edge: 'bottom',
    draw(R) {
      stumps(R, 4, 226, () => 66, 12, { tall: 60, w: 18, rows: 3 });
      anemone(R, 66, 40, 7, 3, { h0: 18, lit: 'polipo' });
    },
  },
  towers: {
    w: 150,
    h: 78,
    edge: 'bottom',
    draw(R) {
      bundle(R, 76, 6, 80, 46, { seed: 21, broken: 0.62 });
      ribbons(R, 10, 140, 80, 22, 5, { every: 7 });
    },
  },
  cogs: {
    w: 190,
    h: 66,
    edge: 'bottom',
    draw(R) {
      gear(R, 66, 74, 60, 18, { seed: 0.1, spokes: 6 });
      gear(R, 142, 58, 34, 11, { seed: 0.3, h0: 6, spokes: 4 });
    },
  },
  grille: {
    w: 200,
    h: 60,
    edge: 'bottom',
    draw: (R) => bars(R, [0, 6, 200, 60], (x, y) => (y > 10 + fbm(x, 1, 30, 3) * 26 ? 1 : 0), { step: 14, cross: [0.62], seed: 4 }),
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
