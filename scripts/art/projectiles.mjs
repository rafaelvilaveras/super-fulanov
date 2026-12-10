// Projéteis no estilo B (escolha do usuário, 2026-12-04, versão B: "sólido + brilho e rastro").
// Físicos (foguete, granada, pedra, ácido) em volume pelo volume.mjs; energias (bolt, Plasma,
// Desintegrador, onda de choque) com núcleo claro e halo em degraus. 2 quadros cada, desenhados
// apontando para a direita (o jogo gira conforme o tiro). O brilho aditivo e o rastro são do jogo
// (src/entities/projectileLook.ts). As cores de energia seguem as cores das armas.
import { png } from '../lib/png.mjs';
import { canvas, ramp } from './volume.mjs';
import { SIZES as MAGIC_SIZES, V2 as MAGIC_SHOTS, MK3, MK3_PAD } from './magicShots.mjs';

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
    /** Elipse sombreada com paleta de 4 tons (escuro → brilho), luz de cima à esquerda */
    shade(cx, cy, rx, ry, pal, al = 1) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, q = nx * nx + ny * ny;
        if (q > 1) continue;
        const l = -0.55 * nx - 0.65 * ny + 0.5 * Math.sqrt(1 - q);
        api.put(x, y, pal[Math.max(0, Math.min(3, Math.floor((l + 0.35) * 3.2)))], al);
      }
    },
    /** Cápsula sombreada (cilindro) */
    rod(x1, y1, x2, y2, r, pal, al = 1) {
      const L2 = (x2 - x1) ** 2 + (y2 - y1) ** 2 || 1e-6, L = Math.sqrt(L2), ux = (x2 - x1) / L, uy = (y2 - y1) / L;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const px = x + 0.5, py = y + 0.5;
        const t = Math.max(0, Math.min(1, ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / L2));
        const ox = px - x1 - (x2 - x1) * t, oy = py - y1 - (y2 - y1) * t, d = Math.hypot(ox, oy);
        if (d > r) continue;
        const side = (ox * -uy + oy * ux) / r; // -1 em cima, +1 embaixo
        api.put(x, y, pal[Math.max(0, Math.min(3, Math.floor((0.6 - side * 0.9) * 2.2)))], al);
      }
    },
    /** Polígono cheio (cor sólida) */
    poly(pts, c, al = 1) {
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++)
        for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
          let inside = false;
          for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const [xi, yi] = pts[i], [xj, yj] = pts[j];
            if ((yi > y + 0.5) !== (yj > y + 0.5) && x + 0.5 < ((xj - xi) * (y + 0.5 - yi)) / (yj - yi) + xi) inside = !inside;
          }
          if (inside) api.put(x, y, c, al);
        }
    },
    line(x1, y1, x2, y2, c, al = 1) {
      const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2) || 1;
      for (let i = 0; i <= n; i++) api.put(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n, c, al);
    },
    ring(cx, cy, rx, ry, c, al = 1, a0 = 0, a1 = Math.PI * 2) {
      for (let a = a0; a <= a1; a += 0.08) api.put(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, c, al);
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

// ---------- Armas modernas do Ato 1 (versão C; escolhas do usuário por projétil) ----------
// t = 0 (Mk I), 1 (Mk II), 2 (Mk III). Tamanhos em PROJECTILE_FRAMES (src/art/sprites.ts).
const CYAN = 0x5ae8ff;
const CYAN_HI = 0xd8fbff;
const TMATS = {
  shell: ramp(0x2a2c30, { spread: 1.1 }), gray: ramp(0x5a6068, { spread: 1.1 }), white: ramp(0xc8d0d8, { spread: 0.8 }),
  blue: ramp(0x2a3a4a, { sat: 0.9 }), olive: ramp(0x4a5238, { sat: 0.6 }),
};
const vol = (w, h, fn) => {
  const c = canvas(w, h);
  fn(c);
  return c.finish(TMATS);
};
const hexAt = (im, cx, cy, r, c, al = 1) => {
  const pts = Array.from({ length: 6 }, (_, i) => [cx + Math.cos((i * Math.PI) / 3) * r, cy + Math.sin((i * Math.PI) / 3) * r]);
  for (let i = 0; i < 6; i++) im.line(...pts[i], ...pts[(i + 1) % 6], c, al);
};
/** Granada (Linha 3 "Geometria tática"): Mk II casco azul com LEDs; Mk III campo hexagonal */
function tgrenade(f, t) {
  const im = img(14, 14);
  im.paste(vol(14, 14, (c) => { c.blob(7, 7.5, 4.3, 4.3, t >= 1 ? 'blue' : 'shell'); c.limb([2.8, 7.5], [11.2, 7.5], 0.6, 'gray'); }));
  if (t >= 1) { im.put(5, 6, CYAN); im.put(9, 6, f ? CYAN_HI : CYAN); im.put(7, 9.5, CYAN); }
  if (t >= 2) hexAt(im, 7, 7.5, 6, CYAN, f ? 0.9 : 0.6);
  return im;
}
/** Foguete (Linha 1 "Munição inteligente"): Mk II guiado (ponta de sensor, aletas); Mk III casco preto, núcleo e escape ciano */
function trocket(f, t) {
  const im = img(28, 12);
  const fl = (f ? 7 : 5.5) + t;
  const hot = [[0xe0561f, 0xffb13b, 0xfff1a8], [0xff8a2e, 0xffe08a, 0xffffff], [0x2a8ad8, CYAN, CYAN_HI]][t];
  im.glow(6, 6, fl + 1, hot[0], 0.5, { sy: 0.6 });
  im.capsule(8 - fl, 6, 8, 6, 1.6, hot[1], 0.9);
  im.capsule(8 - fl * 0.5, 6, 8, 6, 0.9, hot[2]);
  im.paste(vol(28, 12, (c) => {
    c.limb([8, 5.5], [19, 5.5], 2.3, t >= 2 ? 'shell' : 'gray');
    c.tube([19, 5.5], [26, 5.5], [2.3, 1.6, 0.5], t >= 1 ? 'white' : 'shell');
    c.line([8, 2], [11, 3.3], 0x22252a);
    c.line([8, 9], [11, 7.7], 0x22252a);
    if (t >= 1) { c.line([20, 3], [21.5, 2.2], 0x22252a); c.line([20, 8], [21.5, 8.8], 0x22252a); }
  }));
  if (t >= 1) im.put(26, 5, CYAN);
  if (t >= 2) { im.line(10, 5, 18, 5, CYAN); im.put(14, 5, CYAN_HI); }
  return im;
}
/** Plasma (Linha 2 "Carga energética"): bola → dardo com anel → dardo com 3 anéis e arco */
function tplasma(f, t) {
  const im = img(18, 14);
  if (t === 0) {
    im.glow(9, 7, 6, CYAN, 0.25, { pow: 2 });
    im.glow(9, 7, 3.4, CYAN, 1, { pow: 0.6 });
    im.glow(9, 7, 1.6, CYAN_HI, 1);
    return im;
  }
  im.glow(10, 7, 8, CYAN, 0.25, { pow: 2, sx: 1.4 });
  im.capsule(5, 7, 14, 7, 2.2 + (t - 1) * 0.6, CYAN);
  im.capsule(7, 7, 14.5, 7, 1, CYAN_HI);
  for (const x of t >= 2 ? [6, 9, 12] : [8]) im.ring(x, 7, 0.8, 3.8 + (t - 1), CYAN_HI, 0.9);
  if (t >= 2) im.line(0, 5 + f * 4, 5, 7, CYAN, 0.6);
  return im;
}
/** Desintegrador (Linha 1): esfera ciano → anéis de contenção → núcleo escuro com anel de acreção */
function tglob(f, t) {
  const im = img(26, 26);
  im.glow(13, 13, 12, CYAN, 0.25, { pow: 2, steps: 3 });
  im.glow(13, 13, 7.5, CYAN, 1, { pow: 0.5, steps: 3 });
  im.glow(13, 13, 4, CYAN_HI, 1, { pow: 0.3, steps: 2 });
  if (t >= 1) { im.ring(13, 13, 9, 3, CYAN_HI, 0.9); im.ring(13, 13, 3, 9, CYAN, 0.6); }
  if (t >= 2) { im.glow(13, 13, 3, 0x081018, 1, { pow: 0.2, steps: 1 }); im.ring(13, 13, 10.5, 10.5, CYAN_HI, f ? 0.8 : 0.4); }
  return im;
}

const DRAW = { bolt, rocket, grenade, plasma, glob, acid, shock, rock };
for (const [key, fn] of Object.entries({ tgrenade, trocket, tplasma, tglob }))
  [0, 1, 2].forEach((t) => { DRAW[`${key}${t ? `-mk${t + 1}` : ''}`] = (f) => fn(f, t); });

// ---------- Magias do Ato 2 (V2 "Água viva", em magicShots.mjs): <chave>, <chave>-mk2, <chave>-mk3 ----------
for (const [key, [w, h]] of Object.entries(MAGIC_SIZES))
  [0, 1, 2].forEach((lv) => {
    DRAW[`${key}${lv ? `-mk${lv + 1}` : ''}`] = (f) => {
      // Mk III: desenho próprio, do zero, numa folha maior
      if (lv === 2) {
        const im = img(w + 2 * MK3_PAD, h + 2 * MK3_PAD);
        MK3[key](im, f, w, h);
        return im;
      }
      const im = img(w, h);
      MAGIC_SHOTS[key](im, f, lv);
      return im;
    };
  });

// ---------- Ataques dos monstros do Ato 2 ----------
/** Espinho da Craca: agulha de osso com ponta de coral */
function spine(f) {
  const im = img(16, 6);
  im.capsule(1, 3, 12, 3, 1, 0xc8bea0);
  im.capsule(11, 3, 14.5, 3, 0.8, 0xc8604e);
  if (f) im.put(0, 3, 0x7ff0e0, 0.6);
  return im;
}
/** Grito da Carpideira: arco de som claro que empurra */
function shriek(f) {
  const im = img(20, 28);
  for (let k = 0; k < 3; k++) {
    const r = 6 + k * 4 + f;
    for (let a = -1.1; a <= 1.1; a += 0.05) im.put(2 + Math.cos(a) * r, 14 + Math.sin(a) * r * 1.1, 0xe8fffa, 0.85 - k * 0.25);
  }
  return im;
}
/** Onda da Mãe das Marés: crista de água que corre rente ao chão */
function wave(f) {
  const im = img(28, 26);
  for (let y = 0; y < 26; y++)
    for (let x = 0; x < 28; x++) {
      const u = (x - 14) / 13;
      const top = 26 - (1 - u * u) * (22 + (f ? 2 : 0)) - Math.sin(x * 1.1 + f * 2) * 2.5;
      if (y < top) continue;
      const t = (y - top) / (26 - top + 0.01);
      im.put(x, y, t < 0.18 ? 0xe8fffa : t < 0.5 ? 0x7ff0e0 : 0x2a8a90, Math.min(1, 0.4 + t));
    }
  return im;
}
/** Gêiser: jato de água que sobe do chão (desenhado deitado, apontando para a direita) */
function geyser(f) {
  const im = img(40, 18);
  for (let x = 0; x < 40; x++) {
    const r = 3 + (x / 40) * 5 + Math.sin(x * 0.7 + f * 3) * 1.2;
    for (let y = 0; y < 18; y++) {
      const d = Math.abs(y - 9) / r;
      if (d > 1) continue;
      im.put(x, y, d < 0.35 ? 0xe8fffa : d < 0.7 ? 0x7ff0e0 : 0x2a8a90, 0.95 - d * 0.4);
    }
  }
  return im;
}
Object.assign(DRAW, { spine, shriek, wave, geyser });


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
