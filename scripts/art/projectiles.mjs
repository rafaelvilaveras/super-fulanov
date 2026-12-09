// Projéteis no estilo B (escolha do usuário, 2026-12-04, versão B: "sólido + brilho e rastro").
// Físicos (foguete, granada, pedra, ácido) em volume pelo volume.mjs; energias (bolt, Plasma,
// Desintegrador, onda de choque) com núcleo claro e halo em degraus. 2 quadros cada, desenhados
// apontando para a direita (o jogo gira conforme o tiro). O brilho aditivo e o rastro são do jogo
// (src/entities/projectileLook.ts). As cores de energia seguem as cores das armas.
import { png } from '../lib/png.mjs';
import { canvas, ramp } from './volume.mjs';

// ---------- imagem RGBA com transparência parcial ----------
function img(w, h) {
  const a = new Float32Array(w * h * 4);
  const api = {
    w, h, a,
    /** Pinta um pixel por cima (composição "over") */
    put(x, y, c, al = 1) {
      x = Math.round(x);
      y = Math.round(y);
      if (x < 0 || y < 0 || x >= w || y >= h || al <= 0) return;
      const i = (y * w + x) * 4;
      const da = a[i + 3];
      const oa = al + da * (1 - al);
      for (let k = 0; k < 3; k++) a[i + k] = (((c >> (16 - k * 8)) & 255) * al + a[i + k] * da * (1 - al)) / oa;
      a[i + 3] = oa;
    },
    /** Brilho radial com alpha em degraus (`steps`), para continuar pixelado */
    glow(cx, cy, r, c, amax, { pow = 1.5, steps = 4, sx = 1, sy = 1 } = {}) {
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const d = Math.hypot((x + 0.5 - cx) / sx, (y + 0.5 - cy) / sy) / r;
          if (d < 1) api.put(x, y, c, Math.ceil(amax * (1 - d) ** pow * steps) / steps);
        }
    },
    /** Cápsula (segmento com raio) de cor sólida */
    capsule(x1, y1, x2, y2, r, c, al = 1) {
      const L2 = (x2 - x1) ** 2 + (y2 - y1) ** 2 || 1e-6;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const px = x + 0.5;
          const py = y + 0.5;
          const t = Math.max(0, Math.min(1, ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / L2));
          if (Math.hypot(px - x1 - (x2 - x1) * t, py - y1 - (y2 - y1) * t) <= r) api.put(x, y, c, al);
        }
    },
    /** Cola uma grade de cores do volume.mjs (opaca) */
    paste(grid) {
      grid.forEach((row, y) => row.forEach((c, x) => c !== null && api.put(x, y, c)));
    },
  };
  return api;
}

const MATS = {
  steel: ramp(0x6a6e78), iron: ramp(0x3e3a36), copper: ramp(0xa06a36), olive: ramp(0x4e5a2e), stone: ramp(0x6a5a4e), acid: ramp(0x6aa82a),
};
// núcleo, meio, borda
const ENERGY = {
  bolt: [0xfff6d0, 0xffcd75, 0xff8a2e],
  plasma: [0xffffff, 0x73b8ff, 0x2a5ad8],
  glob: [0xffffff, 0xa7f070, 0x38b764],
  shock: [0xfff1a8, 0xff8a2e, 0xb22814],
};
const HALO = 0.25;

// ---------- peças ----------
function bolt(f) {
  const im = img(22, 10);
  const [core, mid] = ENERGY.bolt;
  im.glow(13, 5, 4.6, mid, HALO, { sx: 2, pow: 2, steps: 3 });
  for (let x = 2; x < 12; x++) im.put(x, 5, mid, ((x - 2) / 10) * 0.8);
  im.capsule(10 - f, 5, 16.5, 5, 1.9, mid);
  im.capsule(11 - f, 5, 16, 5, 0.9, core);
  return im;
}
function rocket(f) {
  const im = img(24, 10);
  const fl = f ? 6.5 : 5;
  im.glow(4, 5, fl + 1, 0xe0561f, 0.6, { sy: 0.6 });
  im.capsule(7 - fl, 5, 7, 5, 1.6, 0xffb13b, 0.9);
  im.capsule(7 - fl * 0.5, 5, 7, 5, 0.9, 0xfff1a8);
  const c = canvas(24, 10);
  c.limb([7, 4.5], [16, 4.5], 2.4, 'steel');
  c.tube([16, 4.5], [22.5, 4.5], [2.4, 1.6, 0.4], 'iron');
  c.limb([13, 4.5], [13.6, 4.5], 2.5, 'copper');
  c.line([7, 1], [10, 2.5], 0x2a2622);
  c.line([7, 8], [10, 6.5], 0x2a2622);
  im.paste(c.finish(MATS));
  return im;
}
function grenade(f) {
  const im = img(12, 12);
  const c = canvas(12, 12);
  c.blob(6, 6.5, 4.2, 4.2, 'olive');
  c.limb([2.5, 6.5], [9.5, 6.5], 0.7, 'iron');
  c.limb([6, 2], [6, 2.4], 1.4, 'iron');
  im.paste(c.finish(MATS));
  im.put(6, 0, f ? 0xfff1a8 : 0xffb13b);
  im.put(f ? 7 : 5, 0, 0xe0561f, 0.8);
  return im;
}
function plasma(f) {
  const im = img(14, 14);
  const [core, mid] = ENERGY.plasma;
  im.glow(7, 7, f ? 7 : 6, mid, HALO, { pow: 2, steps: 3 });
  im.glow(7, 7, 4, mid, 1, { pow: 0.6, steps: 3 });
  im.glow(7, 7, 2.2, core, 1, { pow: 0.3, steps: 2 });
  return im;
}
function glob(f) {
  const im = img(24, 24);
  const [core, mid] = ENERGY.glob;
  im.glow(12, 12, 11, mid, HALO, { pow: 2, steps: 3 });
  im.glow(12, 12, 8, mid, 1, { pow: 0.5, steps: 3 });
  im.glow(12, 12, 4, core, 1, { pow: 0.3, steps: 2 });
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + f;
    im.capsule(12 + Math.cos(a) * 5, 12 + Math.sin(a) * 5, 12 + Math.cos(a + 0.8) * 8, 12 + Math.sin(a + 0.8) * 8, 0.6, core, 0.8);
  }
  return im;
}
function acid(f) {
  const im = img(16, 16);
  im.glow(8, 8, 8, 0x8ad13a, 0.2, { pow: 2, steps: 2 });
  const c = canvas(16, 16, { grit: false, rim: false, outline: true });
  c.blob(8, 8.5, f ? 5 : 4.4, f ? 4.4 : 5, 'acid');
  c.blob(4.5, 11.5, 1.4, 1.4, 'acid');
  im.paste(c.finish(MATS));
  im.put(6, 6, 0xeaf7b0);
  im.put(7, 6, 0xd2ef80);
  im.put(6, 7, 0xd2ef80);
  return im;
}
function shock(f) {
  const im = img(28, 26);
  const [core, mid, edge] = ENERGY.shock;
  for (let y = 0; y < 26; y++)
    for (let x = 0; x < 28; x++) {
      const u = (x - 14) / 13;
      const top = 26 - (1 - u * u) * (22 + (f ? 2 : 0)) - Math.sin(x * 1.3 + f * 2) * 2;
      if (y < top) continue;
      const t = (y - top) / (26 - top + 0.01);
      im.put(x, y, t > 0.7 ? core : t > 0.35 ? mid : edge, Math.min(1, 0.35 + t));
    }
  return im;
}
function rock() {
  const im = img(16, 16);
  const c = canvas(16, 16);
  c.blob(8, 8.5, 6.2, 5.6, 'stone');
  c.blob(5.5, 6, 3.4, 3, 'stone');
  c.blob(10.5, 10, 3.6, 3.2, 'stone');
  c.line([7, 4], [9, 8], 0x2a221c);
  c.line([9, 8], [8, 11], 0x2a221c);
  im.paste(c.finish(MATS));
  return im;
}

const DRAW = { bolt, rocket, grenade, plasma, glob, acid, shock, rock };

// ---------- Upgrades das armas (estilo "Brasa", como os desenhos Mk II / Mk III das armas) ----------
/** Escala de brasa pela luminância: carvão → laranja → amarelo quase branco */
const EMBER_RAMP = [[0, 0x3a2a22], [0.35, 0xc0401a], [0.7, 0xff8a30], [1, 0xfff0c0]];
const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
function emberTone(l) {
  for (let i = 1; i < EMBER_RAMP.length; i++) {
    const [l1, c1] = EMBER_RAMP[i];
    const [l0, c0] = EMBER_RAMP[i - 1];
    if (l <= l1) {
      const t = (l - l0) / (l1 - l0);
      const a = rgb(c0), b = rgb(c1);
      return a.map((v, k) => v + (b[k] - v) * t);
    }
  }
  return rgb(0xfff0c0);
}
const emberHash = (x, y, f) => ((((x * 73856093) ^ (y * 19349663) ^ (f * 83492791)) >>> 0) % 1000) / 1000;
/** Mk II: cores puxadas para a brasa; Mk III: brasa inteira e faíscas */
function emberize(im, level, f) {
  const amount = level === 1 ? 0.55 : 1;
  for (let i = 0; i < im.w * im.h; i++) {
    const o = i * 4;
    if (im.a[o + 3] <= 0) continue;
    const l = (0.3 * im.a[o] + 0.59 * im.a[o + 1] + 0.11 * im.a[o + 2]) / 255;
    const t = emberTone(Math.min(1, l * 1.1));
    for (let k = 0; k < 3; k++) im.a[o + k] += (t[k] - im.a[o + k]) * amount;
    if (level === 2 && im.a[o + 3] > 0.6) {
      const h = emberHash(i % im.w, Math.floor(i / im.w), f);
      if (h < 0.06) [im.a[o], im.a[o + 1], im.a[o + 2]] = rgb(0xffd060);
    }
  }
  return im;
}
/** Projéteis das armas do jogador que ganham versão Mk II / Mk III */
const UPGRADED = ['grenade', 'rocket', 'plasma', 'glob'];
for (const key of UPGRADED)
  for (const level of [1, 2]) DRAW[`${key}-mk${level + 1}`] = (f) => emberize(DRAW[key](f), level, f);

/** Folha PNG de cada projétil (2 quadros lado a lado). Tamanhos em src/art/sprites.ts (PROJECTILE_FRAMES). */
export const PROJECTILE_SHEETS = Object.fromEntries(
  Object.entries(DRAW).map(([key, fn]) => {
    const frames = [fn(0), fn(1)];
    const { w, h } = frames[0];
    const W = w * frames.length;
    const buf = Buffer.alloc(W * h * 4);
    frames.forEach((fr, k) => {
      for (let i = 0; i < w * h; i++) {
        const o = (Math.floor(i / w) * W + (i % w) + k * w) * 4;
        buf[o] = fr.a[i * 4];
        buf[o + 1] = fr.a[i * 4 + 1];
        buf[o + 2] = fr.a[i * 4 + 2];
        buf[o + 3] = Math.round(fr.a[i * 4 + 3] * 255);
      }
    });
    return [key, { png: png(W, h, buf), w, h }];
  }),
);
