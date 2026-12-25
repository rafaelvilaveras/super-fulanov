// Objetos do cenário esculpidos em 3D (art/sculpt.mjs). Cada função devolve { w, h, ox, oy, m, fire }: o modelo, o quadro,
// o ponto de apoio (chão ou onde pendura) e onde ficam as chamas das velas.
import { develop } from '../develop.mjs';
import { model, noise3, render, rotM, tilt } from '../sculpt.mjs';
import { hash as H } from './noise.mjs';
import { ABYSS_PROPS } from './props-abyss.mjs';
import { CAVE_PROPS } from './props-cave.mjs';
import { CHURCH_PROPS } from './props-church.mjs';
import { CISTERN_PROPS } from './props-cistern.mjs';
import { FIELD_PROPS } from './props-field.mjs';
import { FLESH_PROPS } from './props-flesh.mjs';
import { GRAVE_PROPS } from './props-grave.mjs';
import { IRON_PROPS } from './props-iron.mjs';
import { LIGHT_PROPS } from './props-light.mjs';
import { MARKET_PROPS } from './props-market.mjs';
import { PALACE_PROPS } from './props-palace.mjs';
import { SEA_PROPS } from './props-sea.mjs';
import { SHORE_PROPS } from './props-shore.mjs';

const FLAME = 0xffc860;
/** Pavio aceso: três pontos de luz em cima da vela */
const wick = (m, x, y, z, tip = 0xf08a30) => {
  m.spot([x, y - 1, z], 0xfff0b0);
  m.spot([x, y - 2, z], FLAME);
  m.spot([x, y - 3, z], tip);
};
/** Manchas de umidade ou de outro material: paint(p) => nome do material ou null */
const stain =
  (mat, scale, limit, seed = 0) =>
  (p) =>
    noise3(p[0] * scale[0] + seed, p[1] * scale[1], p[2] * scale[2]) > limit ? mat : null;

/** Túmulo de 3 blocos: base com moldura e tampa; `lid`: 'plain', 'knight' (cavaleiro deitado) ou 'broken' */
function tomb(lid = 'knight', seed = 1) {
  const m = model();
  const cx = 54;
  const top = 20;
  const y1 = top + 32;
  const P = { bump: [0.35, 0.3], paint: stain('pedraUmida', [0.09, 0.16, 0.1], 0.6, seed) };
  m.part('pedra', P, (g) => g.box([cx, top + 20, 0], [44, 10.5, 12], 0.8));
  m.part('pedraClara', P, (g) => g.box([cx, y1 - 2.4, 0], [48, 2.6, 15], 0.9));
  for (let i = 0; i < 4; i++) {
    const x = cx - 33 + i * 22;
    m.part('pedraUmida', P, (g) => g.box([x, top + 20.5, 11.6], [8, 6.6, 0.9], 0.5));
    m.part('pedraClara', P, (g) => g.box([x - 11, top + 20, 12], [1.7, 9, 1.4], 0.6));
    // Painéis: crânio ou cruz
    m.part('pedraClara', { k: 0.6 }, (g) =>
      i % 2
        ? g.ball([x, top + 20, 12.4], [2.4, 3, 1.4]).ball([x, top + 23, 12.2], [1.6, 1.6, 1.2])
        : g.box([x, top + 20, 12.4], [0.8, 5, 0.9], 0.3).box([x, top + 18.4, 12.4], [3.2, 0.8, 0.9], 0.3),
    );
  }
  m.part('pedraClara', P, (g) => g.box([cx + 44, top + 20, 12], [1.7, 9, 1.4], 0.6));
  if (lid === 'broken') {
    m.part('pedraClara', P, (g) => g.box([cx - 16, top + 4.2, 1], [30, 4.2, 15], 0.9));
    m.part('pedraClara', P, (g) => g.box([cx + 31, top + 5.4, 2], [15, 3.6, 15], 0.9, [0, 6, 5]));
    m.part('breu', {}, (g) => g.box([cx + 15.4, top + 6, 13], [1.4, 3.4, 3], 0.3));
  } else {
    m.part('pedraClara', P, (g) => g.box([cx, top + 4.4, 0], [47, 4.4, 15.5], 1.2));
    m.part('junta', {}, (g) => g.box([cx, top + 9.4, 0], [45, 0.6, 13.4], 0.2));
  }
  if (lid === 'knight') {
    // Cavaleiro deitado, mãos em prece sobre a espada
    const E = { k: 1.6, bump: [0.3, 0.4] };
    m.part('pedraClara', E, (g) => g.box([cx - 34, top - 1.4, 2], [6, 2, 6], 1.4));
    m.part('pedraClara', E, (g) =>
      g
        .ball([cx - 33, top - 5.4, 3], [4, 3.6, 3.6])
        .ball([cx - 20, top - 3.6, 3], [10, 4, 7])
        .cone([cx - 10, top - 2.8, 4], [cx + 14, top - 2, 5], 4, 3)
        .cone([cx + 14, top - 2, 5], [cx + 30, top - 1.8, 5], 3, 2.2)
        .cone([cx + 30, top - 2, 5], [cx + 33, top - 6, 5], 2, 1.4)
        .cone([cx - 26, top - 5, 8], [cx - 17, top - 5.4, 9], 2.2, 1.8)
        .cone([cx - 17, top - 5.4, 9], [cx - 19, top - 9, 6], 1.7, 1),
    );
    m.part('pedraClara', {}, (g) => g.box([cx + 2, top - 5.2, 9], [18, 0.7, 1], 0.3).box([cx - 14, top - 5.4, 9], [0.8, 0.9, 3.6], 0.3));
  }
  return { w: 108, h: 54, ox: 54, oy: top, m };
}

/** Estátua de encapuzado com a espada apoiada no chão, sobre pedestal */
function statue(seed = 1) {
  const m = model();
  const cx = 34;
  const y1 = 128;
  const damp = stain('pedraUmida', [0.1, 0.07, 0], 0.6, seed * 7);
  const mossy = stain('musgo', [0.13, 0.12, 0], 0.7, seed * 3);
  const paint = (p) => damp(p) ?? mossy(p);
  const P = { bump: [0.4, 0.28], paint };
  m.part('pedraClara', P, (g) =>
    g
      .box([cx, y1 - 5, 0], [22, 5, 16], 1)
      .box([cx, y1 - 13, 0], [18, 4, 13], 0.8)
      .box([cx, y1 - 18.4, 0], [20, 1.8, 15], 0.7),
  );
  m.push(rotM(0, 18, 0), [cx, y1 - 20, 0]);
  m.part('pedraClara', { k: 5, bump: [0.55, 0.2], paint }, (g) =>
    g
      .cone([0, -2, 0], [0, -34, 0], 13, 9.5)
      .cone([0, -34, 0], [0, -58, 0], 9.5, 11)
      .ball([0, -62, 0], [14, 7.5, 9])
      .cone([0, -68, 0], [1.5, -78, 0], 7, 6.4)
      .ball([0.5, -80, -1], [7.6, 8.6, 8.2]),
  );
  for (let i = -3; i <= 3; i++) {
    const a = Math.abs(i);
    m.part('pedraClara', { k: 1.5, bump: [0.3, 0.3], paint }, (g) =>
      g.cone([i * 3.9, -0.5, 9.6 - a * 1.6], [i * 2.4, -36 - H(i + 9, seed) * 8, 8.4 - a * 0.9], 1.9, 1.1),
    );
  }
  m.part('breu', {}, (g) => g.ball([1.6, -78.6, 5.6], [4.4, 5.8, 3.4]));
  m.part('pedraClara', { k: 2, bump: [0.3, 0.3] }, (g) => {
    for (const s of [-1, 1]) g.cone([s * 13, -61, 3], [s * 13, -47, 7], 4.8, 4.2).cone([s * 13, -47, 7], [s * 2, -42, 13], 4.2, 3);
    g.ball([0, -42, 13.5], [3.8, 3.4, 3]);
  });
  m.part('pedraClara', {}, (g) => g.box([0, -20, 14.4], [1.6, 20, 0.9], 0.5).box([0, -38.4, 14.4], [6.4, 1.2, 1.3], 0.5).ball([0, -46.6, 14], 2));
  m.pop();
  return { w: 68, h: 130, ox: cx, oy: y1, m };
}

/** Grupo de velas derretidas */
function candles(n = 5, seed = 1) {
  const m = model();
  const cx = 18;
  const y1 = 30;
  const fire = [];
  m.part('cera', { k: 2, bump: [0.3, 0.5] }, (g) => {
    for (let i = 0; i < 4; i++) g.ball([cx - 7 + i * 4.6, y1 - 0.6, H(i, seed) * 5], [4.4, 1.7, 3]);
  });
  for (let i = 0; i < n; i++) {
    const x = cx + (i - (n - 1) / 2) * 5.1 + (H(i, seed) - 0.5) * 2;
    const tall = 6 + H(i, seed + 3) * 13;
    const z = (H(i, seed + 5) - 0.5) * 7;
    const r = 1.6 + H(i, seed + 8) * 0.7;
    m.part('cera', { k: 1, bump: [0.3, 0.6] }, (g) =>
      g
        .cyl([x, y1, z], [x, y1 - tall, z], r, 0.5)
        .cone([x + r * 0.8, y1 - tall + 1.2, z + 0.7], [x + r * 0.95, y1 - tall * 0.45, z + 0.7], 0.7, 0.45),
    );
    fire.push([Math.round(x), Math.round(y1 - tall - 1)]);
    m.spot([x, y1 - tall - 0.6, z], 0x3a2018, { glow: false });
    wick(m, x, y1 - tall - 0.6, z);
  }
  return { w: 36, h: 32, ox: cx, oy: y1 + 1, m, fire };
}

/** Altar com toalha rasgada, cruz e velas apagadas: o ponto de salvar (o jogo acende as chamas) */
function altar() {
  const m = model();
  const cx = 40;
  const y1 = 62;
  const P = { bump: [0.3, 0.3] };
  m.part('pedraClara', P, (g) => g.box([cx, y1 - 2, 0], [34, 2.4, 13], 0.8));
  m.part('pedra', P, (g) => g.box([cx, y1 - 15, 0], [27, 12, 9], 0.8));
  m.part('pedraClara', P, (g) => g.box([cx, y1 - 28.4, 0], [32, 2.6, 12], 0.9));
  const hem = (p) => (Math.abs(p[1] - (y1 - 11)) < 1 || Math.abs(p[1] - (y1 - 14)) < 0.5 ? 'ouro' : null);
  m.part('pano', { k: 0.6, bump: [0.5, 0.22], paint: hem }, (g) => {
    g.box([cx, y1 - 31.2, 1], [21, 0.8, 12], 0.4);
    for (let i = 0; i < 9; i++) g.box([cx - 17 + i * 4.3, y1 - 20 + H(i, 4) * 2.4, 12.6 + (i % 2) * 0.8], [2.4, 11 - H(i, 5) * 3, 0.7], 0.6);
  });
  m.part('ouro', {}, (g) =>
    g
      .box([cx, y1 - 46, 0], [1.1, 13, 1.1], 0.4)
      .box([cx, y1 - 51, 0], [6, 1.1, 1.1], 0.4)
      .ball([cx, y1 - 33.4, 0], [4, 1.6, 4])
      .ring([cx, y1 - 51, 0], [0, 0, 1], 3.3, 0.5),
  );
  const fire = [];
  const tapers = [
    [-25, 9],
    [-19, 13],
    [-13.4, 7],
    [14, 8],
    [19.6, 14],
    [25.4, 10],
  ];
  for (const [dx, tall] of tapers) {
    const y = y1 - 31 - tall;
    m.part('cera', { k: 0.6, bump: [0.25, 0.6] }, (g) =>
      g.cyl([cx + dx, y1 - 31, 2], [cx + dx, y, 2], 1.8, 0.4).ball([cx + dx, y1 - 31, 2], [2.8, 0.9, 2.6]),
    );
    fire.push([Math.round(cx + dx), Math.round(y)]);
    m.spot([cx + dx, y - 0.6, 2], 0x3a2018, { glow: false });
  }
  return { w: 80, h: 64, ox: cx, oy: y1, m, fire };
}

/** Lustre de roda de ferro com velas (pendura pelo topo) */
function chandelier() {
  const m = model();
  const cx = 48;
  const cy = 46;
  const fire = [];
  m.push(rotM(74, 0, 0), [cx, cy, 0]);
  m.part('ferro', {}, (g) => g.ring([0, 0, 0], [0, 0, 1], 34, 2.1).ring([0, 0, 0], [0, 0, 1], 9, 1.6));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.2;
    m.part('ferro', {}, (g) => g.cone([Math.cos(a) * 8, Math.sin(a) * 8, 0], [Math.cos(a) * 34, Math.sin(a) * 34, 0], 1.3));
  }
  m.pop();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.6;
    m.part('ferro', {}, (g) => g.cone([cx + Math.cos(a) * 33, cy + Math.sin(a) * 9, Math.sin(a) * 30], [cx, 5, 0], 0.55));
  }
  m.part('ferro', {}, (g) => g.ring([cx, 4, 0], [0, 0, 1], 2.6, 0.8));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const [x, y, z] = [cx + Math.cos(a) * 34, cy + Math.sin(a) * 9.4, Math.sin(a) * 32];
    m.part('cera', { k: 0.5, bump: [0.2, 0.6] }, (g) => g.cyl([x, y - 1, z], [x, y - 8, z], 1.7, 0.4).ball([x, y - 1.6, z], [3, 1, 2.6]));
    fire.push([Math.round(x), Math.round(y - 10)]);
    wick(m, x, y - 8, z);
  }
  return { w: 96, h: 64, ox: cx, oy: 2, axis: [cx, 3], m, fire };
}

/** Braseiro de ferro com brasas */
function brazier() {
  const m = model();
  const cx = 20;
  const y1 = 46;
  for (const [dx, z] of [
    [-10, 5],
    [10, 5],
    [0, -8],
  ])
    m.part('ferro', {}, (g) => g.cone([cx + dx, y1 - 1, z], [cx + dx * 0.35, y1 - 24, z * 0.4], 1.2));
  m.part('ferro', {}, (g) => g.ring([cx, y1 - 11, 0], [0, 1, 0], 6.4, 0.8));
  m.part('ferro', { bump: [0.3, 0.5], paint: stain('ferrugem', [0.3, 0.3, 0.3], 0.64) }, (g) =>
    g.ball([cx, y1 - 27, 0], [13, 7.4, 13]).box([cx, y1 - 38, 0], [20, 9, 20], 0, undefined, true),
  );
  m.part('ferro', {}, (g) => g.ring([cx, y1 - 29, 0], [0, 1, 0], 12.8, 1.3));
  m.part('brasa', { k: 1.4, bump: [0.5, 0.6] }, (g) => {
    for (let i = 0; i < 9; i++) g.ball([cx - 9 + (i % 5) * 4.4, y1 - 29.6 - H(i, 2) * 2, 4 - (i > 4 ? 6 : 0) + H(i, 3) * 3], 2.7);
  });
  return { w: 40, h: 48, ox: cx, oy: y1 + 1, m };
}

/** Entulho: pedras e lajes quebradas num trecho de `width` px; `tall` = altura do monte */
function rubble(n = 9, width = 56, seed = 1, tall = 1) {
  const m = model();
  const cx = (width + 16) / 2;
  const y1 = 46;
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n) * 2 - 1 + (H(i, seed) - 0.5) * 0.3;
    const k = 1 - Math.abs(u);
    const s = 3 + H(i, seed + 1) * 5.5 * (0.6 + k * 0.7);
    const at = [cx + (u * width) / 2, y1 - s * 0.72 - k * k * 11 * tall * H(i, seed + 2), (H(i, seed + 3) - 0.5) * 16];
    const turn = [H(i, seed + 6) * 50 - 25, H(i, seed + 7) * 90, H(i, seed + 8) * 56 - 28];
    m.part(H(i, seed + 4) < 0.35 ? 'pedraClara' : 'pedra', { bump: [0.6, 0.35], paint: stain('musgo', [0.2, 0.2, 0], 0.66, i) }, (g) =>
      g.box(at, [s, s * (0.55 + H(i, seed + 5) * 0.3), s * 0.9], s * 0.22, turn),
    );
  }
  return { w: width + 16, h: 48, ox: cx, oy: y1 + 1, m };
}

/** Crânio em volume no ponto p; r = raio, `turn` = para onde olha (graus), `tilt` = tombado */
function skull3(m, p, r, turn = 20, tilt = 0) {
  m.push(rotM(tilt, turn, 0), p);
  m.part('osso', { k: r * 0.3 }, (g) =>
    g
      .ball([-r * 0.16, -r * 0.1, 0], [r, r * 0.95, r * 0.82])
      .ball([r * 0.42, r * 0.52, 0], [r * 0.52, r * 0.42, r * 0.58])
      .ball([r * 0.62, r * 0.12, r * 0.42], [r * 0.2, r * 0.42, r * 0.22])
      .ball([r * 0.78, r * 0.12, r * 0.34], [r * 0.34, r * 0.28, r * 0.26], undefined, true)
      .ball([r * 0.78, r * 0.12, -r * 0.34], [r * 0.34, r * 0.28, r * 0.26], undefined, true)
      .ball([r * 0.98, r * 0.44, 0], [r * 0.2, r * 0.17, r * 0.12], undefined, true),
  );
  m.part('osso', { k: r * 0.15 }, (g) => {
    for (const s of [-1, 1]) g.cone([r * 0.1, r * 0.85, s * r * 0.42], [r * 0.72, r * 1.02, s * r * 0.1], r * 0.2, r * 0.22);
  });
  m.part('breu', {}, (g) => g.ball([r * 0.35, r * 0.2, 0], [r * 0.42, r * 0.36, r * 0.52]));
  m.pop();
}
/** Monte de crânios e ossos; `width` e `tall` aumentam o monte */
function bones(n = 7, seed = 1, width = 48, tall = 1) {
  const m = model();
  const w = width + 16;
  const cx = w / 2;
  const y1 = Math.round(25 + 9 * tall);
  for (let i = 0; i < (width / 4) * tall; i++) {
    const x = cx - width / 2 + H(i, seed) * width;
    const L = 5 + H(i, seed + 2) * 5;
    const k = 1 - Math.abs((x - cx) / (width / 2));
    const y = y1 - 1.6 - H(i, seed + 3) * (5 + (tall - 1) * 14 * k);
    m.push(rotM(0, (H(i, seed + 9) - 0.5) * 60, (H(i, seed + 1) - 0.5) * 50), [x, y, 3 + H(i, seed + 4) * 7]);
    m.part('osso', { k: 0.8 }, (g) => {
      g.cone([-L, 0, 0], [L, 0, 0], 0.8);
      for (const s of [-1, 1]) g.ball([s * L, -0.7, 0], 1.1).ball([s * L, 0.8, 0], 1.1);
    });
    m.pop();
  }
  for (let i = 0; i < n; i++) {
    const u = (i / Math.max(1, n - 1)) * 2 - 1;
    const k = 1 - Math.abs(u);
    const row = tall > 1 ? i % 3 : i % 2;
    const at = [cx + u * (width / 2 - 3) * 1 + (H(i, seed + 5) - 0.5) * 4, y1 - 5 - row * k * (tall > 1 ? 9.5 : 9), 1 - row * 5];
    skull3(m, at, 4.7 + H(i, seed + 6) * 0.7, H(i, seed + 7) * 150 - 40, H(i, seed + 8) * 26 - 13);
  }
  return { w, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Urna funerária; `broken` = sem a boca */
function urn(seed = 1, broken = false) {
  const m = model();
  const cx = 13;
  const y1 = 30;
  const damp = stain('pedraUmida', [0.3, 0.2, 0], 0.68, seed);
  const band = (p) => (Math.abs(p[1] - (y1 - 15)) < 0.9 || Math.abs(p[1] - (y1 - 12)) < 0.5 ? 'pedraClara' : damp(p));
  m.part('barro', { k: 1.2, bump: [0.3, 0.4], paint: band }, (g) => {
    g.ball([cx, y1 - 12, 0], [7.6, 9, 7.6]).cone([cx, y1 - 2, 0], [cx, y1 - 5, 0], 4.4, 4);
    if (!broken) g.cone([cx, y1 - 20, 0], [cx, y1 - 24, 0], 3.6, 4.2);
  });
  if (broken) m.part('breu', {}, (g) => g.ball([cx + 1, y1 - 18.4, 3], [5, 3, 5]));
  else m.part('barro', {}, (g) => g.ring([cx, y1 - 25, 0], [0, 1, 0], 4.2, 1.1));
  return { w: 26, h: 32, ox: cx, oy: y1 + 1, m };
}

/** Gaiola suspensa com um esqueleto sentado */
function cage() {
  const m = model();
  const cx = 24;
  const y0 = 6;
  const y1 = 78;
  const B = { k: 0.8 };
  skull3(m, [cx + 3, 36, 2], 5.2, 30, 14);
  m.part('osso', B, (g) => {
    g.cone([cx + 1, 42, 0], [cx - 2, 60, -1], 1.2, 1.4);
    for (let i = 0; i < 4; i++) g.ring([cx + 0.6 - i * 0.7, 45 + i * 3, 0], [0.1, 1, 0], 4.6 - Math.abs(i - 1.4) * 0.6, 0.65);
  });
  m.part('osso', B, (g) =>
    g
      .ball([cx - 2, 61, 0], [4.4, 2.6, 3.6])
      .cone([cx - 1, 62, 3], [cx + 9, 57, 6], 1.2)
      .cone([cx + 9, 57, 6], [cx + 10, 70, 6], 1.1)
      .cone([cx - 3, 62, -3], [cx + 5, 55, -4], 1.2)
      .cone([cx + 5, 55, -4], [cx + 4, 69, -4], 1.1)
      .cone([cx - 3, 45, 5], [cx - 6, 54, 6], 1)
      .cone([cx - 6, 54, 6], [cx + 2, 60, 8], 0.9)
      .cone([cx + 4, 45, -4], [cx + 10, 53, -5], 1),
  );
  const iron = { paint: stain('ferrugem', [0.35, 0.35, 0.3], 0.62) };
  for (const [y, r, e] of [
    [y1 - 6, 14.4, 1.5],
    [y1 - 28, 14.4, 0.9],
    [y0 + 22, 14.4, 1.2],
  ])
    m.part('ferro', iron, (g) => g.ring([cx, y, 0], [0, 1, 0], r, e));
  m.part('ferro', iron, (g) => g.cyl([cx, y1 - 6.4, 0], [cx, y1 - 5, 0], 14, 0.4));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.31;
    const [x, z] = [cx + Math.cos(a) * 14.4, Math.sin(a) * 14.4];
    m.part('ferro', iron, (g) => g.cone([x, y1 - 6, z], [x, y0 + 22, z], 0.75).cone([x, y0 + 22, z], [cx, y0 + 6, 0], 0.75));
  }
  m.part('ferro', {}, (g) => g.ring([cx, y0 + 3, 0], [0, 0, 1], 2.6, 0.9));
  return { w: 48, h: 82, ox: cx, oy: 2, axis: [cx, y0 + 2], m };
}

/** Suporte de tocha: braço de ferro, cesto e haste (a chama é animada no jogo) */
function torch() {
  const m = model();
  const cx = 12;
  const y1 = 38;
  m.part('ferro', {}, (g) =>
    g
      .box([cx, y1 - 12, -3], [2.6, 8, 1], 0.4)
      .ball([cx, y1 - 18, -1.6], 1)
      .ball([cx, y1 - 6, -1.6], 1),
  );
  m.part('ferro', { k: 0.6 }, (g) => g.cone([cx, y1 - 8, -2], [cx, y1 - 9, 5], 1.2).cone([cx, y1 - 9, 5], [cx, y1 - 14, 7], 1.2, 1));
  m.part('madeira2', { bump: [0.3, 0.5] }, (g) => g.cone([cx, y1 - 2, 7], [cx, y1 - 22, 7], 1.3, 2));
  m.part('ferro', {}, (g) => g.ring([cx, y1 - 16, 7], [0, 1, 0], 2.8, 0.8).ring([cx, y1 - 22, 7], [0, 1, 0], 3.9, 0.9));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    m.part('ferro', {}, (g) =>
      g.cone([cx + Math.cos(a) * 2.8, y1 - 16, 7 + Math.sin(a) * 2.8], [cx + Math.cos(a) * 4.3, y1 - 26, 7 + Math.sin(a) * 4.3], 0.6),
    );
  }
  m.part('brasa', { bump: [0.4, 0.7] }, (g) => g.ball([cx, y1 - 23, 7], [3, 2.4, 3]));
  return { w: 24, h: 40, ox: cx, oy: y1, m };
}

/** Tambor de coluna tombado */
function drum(seed = 1) {
  const m = model();
  const cx = 24;
  const y1 = 38;
  const r = 13;
  m.part('pedraClara', { bump: [0.5, 0.28], paint: stain('pedraUmida', [0.12, 0.14, 0], 0.62, seed) }, (g) =>
    g.cyl([cx - 14, y1 - r, -5], [cx + 13, y1 - r, 7], r, 1.2).box([cx + 17, y1 - r - 10, 12], [7, 8, 9], 1, [20, 30, 34], true),
  );
  m.part('pedraClara', { bump: [0.5, 0.3] }, (g) =>
    g.box([cx + 18, y1 - 3, 10], [4, 3, 4], 1, [10, 30, 16]).box([cx - 19, y1 - 2.2, 9], [3, 2.2, 3], 0.8, [0, 20, -12]),
  );
  return { w: 50, h: 40, ox: cx, oy: y1 + 1, m };
}

/** Banco de igreja visto de lado, com a madeira partida */
function pew(seed = 1) {
  const m = model();
  const cx = 26;
  const y1 = 40;
  const P = { bump: [0.3, 0.3], paint: stain('madeira2', [0.12, 0.5, 0.2], 0.55, seed) };
  for (const x of [cx - 20, cx + 20]) {
    m.part('madeira', P, (g) =>
      g
        .box([x, y1 - 9, 0], [1.8, 9, 9], 0.5)
        .box([x, y1 - 24, -7], [1.8, 9, 2], 0.6)
        .ball([x, y1 - 33, -7], [2.6, 2.2, 2.6]),
    );
  }
  m.part('madeira', P, (g) => g.box([cx, y1 - 16.5, 1], [21, 1.3, 8], 0.4));
  m.part('madeira', P, (g) => g.box([cx - 6, y1 - 25, -7.4], [14, 2.4, 0.9], 0.3).box([cx + 1, y1 - 30.4, -7.4], [21, 1.6, 0.9], 0.3));
  m.part('madeira2', P, (g) => g.box([cx + 13, y1 - 24, -6], [6, 2.2, 0.8], 0.3, [0, 0, 22]).box([cx, y1 - 6, 3], [19, 1, 0.8], 0.3));
  return { w: 54, h: 42, ox: cx, oy: y1 + 1, m };
}

/** Degrau de pedra redondo, para a chave (baixo: a chave flutua por cima) */
function plinth() {
  const m = model();
  const cx = 26;
  const y1 = 14;
  const P = { bump: [0.35, 0.3], paint: stain('pedraUmida', [0.12, 0.2, 0.1], 0.6) };
  m.part('pedraClara', P, (g) => g.cyl([cx, y1, 0], [cx, y1 - 4, 0], 23, 0.8));
  m.part('pedra', P, (g) => g.cyl([cx, y1 - 4, 0], [cx, y1 - 8, 0], 16, 0.8));
  m.part('ouro', {}, (g) => g.ring([cx, y1 - 8, 0], [0, 1, 0], 13, 0.7));
  return { w: 52, h: 16, ox: cx, oy: y1 + 1, m };
}

const PROPS = { tomb, statue, candles, altar, chandelier, brazier, rubble, bones, urn, cage, torch, drum, pew, plinth, ...IRON_PROPS, ...CAVE_PROPS, ...GRAVE_PROPS, ...FIELD_PROPS, ...CHURCH_PROPS, ...FLESH_PROPS, ...SEA_PROPS, ...SHORE_PROPS, ...MARKET_PROPS, ...LIGHT_PROPS, ...CISTERN_PROPS, ...PALACE_PROPS, ...ABYSS_PROPS };
const BIG = 40000;
/** Os muito grandes têm detalhe de sobra com uma amostra por pixel */
const eyes = ({ w, h }) => ({ ss: w * h > BIG ? 1 : 2, aoDist: 5, shadowLen: 26 });
const TONES = { rim: null, outline: 'nenhum', amb: 0.44, key: 0.42, base: 0.1 };
/** Objeto por revelar, com o eixo em que balança */
export function hinged(name, args) {
  const o = PROPS[name](...args);
  return { ...o, axis: o.axis ?? [o.ox, o.oy] };
}
/** Objeto pronto, com as cores dos materiais: { w, h, ox, oy, fire, color, normal, glow } */
export function prop(name, args, mats) {
  const { m, ...frame } = PROPS[name](...args);
  return { ...frame, ...develop(render(m, frame.w, frame.h, eyes(frame)), mats, TONES) };
}
/**
 * O mesmo objeto inclinado `deg` graus (positivo = a parte de baixo vai para a direita) em volta do eixo dele (`axis`; sem
 * isto, o ponto de apoio), que passa a ser o apoio
 */
export function leaning(name, args, mats, deg) {
  const { m, axis, ...frame } = hinged(name, args);
  const far = [0, frame.w].flatMap((x) => [0, frame.h].map((y) => Math.hypot(x - axis[0], y - axis[1])));
  const r = Math.ceil(Math.max(...far)) + 2;
  const buffer = render(m, r * 2, r * 2, { ...eyes(frame), pose: tilt(deg, axis, [r, r]) });
  return { w: r * 2, h: r * 2, ox: r, oy: r, ...develop(buffer, mats, TONES) };
}
