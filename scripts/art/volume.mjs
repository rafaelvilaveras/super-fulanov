// Desenho volumétrico "realista sujo" (estilo B): cada membro é um cilindro, cabeças e articulações
// são elipsoides, troncos são tubos de raio variável. O tom de cada pixel vem da normal da superfície
// com luz de cima/da frente, em 5 tons por material (sombra puxando para o frio, luz para o quente).
// Depois: textura de desgaste, luz de borda quente (tochas) e contorno seletivo (cor escura do
// próprio material). Saída: grade de cores 0xRRGGBB (null = transparente).
import { png } from '../lib/png.mjs';

// ---------- cor ----------
function toHsl(c) {
  const r = ((c >> 16) & 255) / 255;
  const g = ((c >> 8) & 255) / 255;
  const b = (c & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}
function fromHsl(h, s, l) {
  const f = (n) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return (f(0) << 16) | (f(8) << 8) | f(4);
}
export const mix = (a, b, t) => {
  const ch = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};
/** 5 tons do escuro ao claro a partir de uma cor base */
export function ramp(base, { spread = 1, sat = 1 } = {}) {
  const [h, s, l] = toHsl(base);
  return [-0.26, -0.13, 0, 0.11, 0.21].map((d, i) => {
    const hue = (h + (i < 2 ? 0.02 * (2 - i) * (h > 0.5 ? 1 : -1) : -0.012 * (i - 2)) + 1) % 1;
    return fromHsl(hue, Math.min(1, s * sat * (i === 4 ? 0.85 : 1)), Math.max(0.03, Math.min(0.95, l + d * spread)));
  });
}

const LIGHT = (() => {
  const v = [-0.45, -0.7, 0.55];
  const n = Math.hypot(...v);
  return v.map((x) => x / n);
})();

/**
 * Tela w×h. Desenhar com limb/blob/tube/dot/line; `finish(mats)` devolve a grade de cores.
 * `style`: { grit, rim, outline } (padrão: tudo ligado, o estilo B).
 */
export function canvas(w, h, style = { grit: true, rim: true, outline: true }) {
  const px = Array.from({ length: h }, () => Array(w).fill(null));
  const set = (x, y, v) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < w && y < h) px[y][x] = v;
  };
  const toneOf = (nx, ny, nz) => {
    const i = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
    return Math.min(4, Math.floor(Math.max(0, Math.min(1, i * 0.62 + 0.42)) * 5));
  };
  const api = {
    /** Cilindro de raio r entre a e b */
    limb(a, b, r, mat) {
      const [ax, ay] = a;
      const [bx, by] = b;
      const len = Math.hypot(bx - ax, by - ay) || 1e-6;
      const ux = (bx - ax) / len;
      const uy = (by - ay) / len;
      for (let y = Math.floor(Math.min(ay, by) - r - 1); y <= Math.ceil(Math.max(ay, by) + r + 1); y++)
        for (let x = Math.floor(Math.min(ax, bx) - r - 1); x <= Math.ceil(Math.max(ax, bx) + r + 1); x++) {
          const along = Math.max(0, Math.min(len, (x - ax) * ux + (y - ay) * uy));
          const ox = x - (ax + ux * along);
          const oy = y - (ay + uy * along);
          if (Math.hypot(ox, oy) > r) continue;
          const t = (ox * -uy + oy * ux) / r;
          set(x, y, { mat, tone: toneOf(-uy * t, ux * t, Math.sqrt(Math.max(0, 1 - t * t))) });
        }
    },
    /** Elipsoide */
    blob(cx, cy, rx, ry, mat) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const nx = (x - cx) / rx;
          const ny = (y - cy) / ry;
          const q = nx * nx + ny * ny;
          if (q <= 1) set(x, y, { mat, tone: toneOf(nx, ny, Math.sqrt(1 - q)) });
        }
    },
    /** Tubo de a até b com raio variando ao longo (lista de raios distribuída de a para b) */
    tube(a, b, radii, mat) {
      const [ax, ay] = a;
      const [bx, by] = b;
      const len = Math.hypot(bx - ax, by - ay) || 1e-6;
      const ux = (bx - ax) / len;
      const uy = (by - ay) / len;
      const rAt = (u) => {
        const seg = u * (radii.length - 1);
        const i = Math.min(radii.length - 2, Math.floor(seg));
        return radii[i] + (radii[i + 1] - radii[i]) * (seg - i);
      };
      const R = Math.max(...radii) + 1;
      for (let y = Math.floor(Math.min(ay, by) - R); y <= Math.ceil(Math.max(ay, by) + R); y++)
        for (let x = Math.floor(Math.min(ax, bx) - R); x <= Math.ceil(Math.max(ax, bx) + R); x++) {
          const along = (x - ax) * ux + (y - ay) * uy;
          if (along < -0.5 || along > len + 0.5) continue;
          const r = rAt(Math.max(0, Math.min(1, along / len)));
          const t = ((x - ax) * -uy + (y - ay) * ux) / r;
          if (Math.abs(t) > 1) continue;
          set(x, y, { mat, tone: toneOf(-uy * t, ux * t - 0.15, Math.sqrt(1 - t * t)) });
        }
    },
    /** Pixel de cor fixa (visor, olho, detalhe) */
    dot(x, y, color) {
      set(x, y, { color });
    },
    line(a, b, color) {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2) || 1;
      for (let i = 0; i <= n; i++) set(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, { color });
    },
    /** Grade de cores final */
    finish(mats) {
      const out = Array.from({ length: h }, () => Array(w).fill(null));
      const noise = (x, y) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 997 / 997;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const v = px[y][x];
          if (!v) continue;
          if (v.color !== undefined) {
            out[y][x] = v.color;
            continue;
          }
          const tones = mats[v.mat];
          if (!tones) throw new Error(`material '${v.mat}' sem paleta`);
          let tone = v.tone;
          if (style.grit) {
            const r = noise(x + 13, y * 3 + 7);
            if (r < 0.12) tone = Math.max(0, tone - 1);
            else if (r > 0.95) tone = Math.min(4, tone + 1);
          }
          out[y][x] = style.rim && !px[y][x + 1] && tone >= 1 ? mix(tones[Math.min(4, tone + 1)], 0xffa050, 0.35) : tones[tone];
        }
      if (!style.outline) return out;
      const o = out.map((r) => [...r]);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if (out[y][x] !== null) continue;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const v = px[y + dy]?.[x + dx];
            if (!v) continue;
            o[y][x] = v.color !== undefined ? 0x141016 : mix(mats[v.mat][0], 0x0a0810, 0.45);
            break;
          }
        }
      return o;
    },
  };
  return api;
}

/** Folha horizontal de quadros (grades de cores) em PNG */
export function colorSheetPng(frames) {
  const fh = frames[0].length;
  const fw = frames[0][0].length;
  const W = fw * frames.length;
  const buf = Buffer.alloc(W * fh * 4);
  frames.forEach((f, i) =>
    f.forEach((row, y) =>
      row.forEach((c, x) => {
        if (c === null) return;
        buf.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, 255], (y * W + i * fw + x) * 4);
      }),
    ),
  );
  return png(W, fh, buf);
}

// ---------- geometria comum ----------
export const rad = (d) => (d * Math.PI) / 180;
/** Ponto a `len` de `a`, direção `deg` a partir de "para baixo" (+ = para a frente) */
export const down = ([x, y], len, deg) => [x + Math.sin(rad(deg)) * len, y + Math.cos(rad(deg)) * len];
/** Ponto a `len` de `a`, direção `deg` a partir de "para cima" (+ = para a frente) */
export const up = ([x, y], len, deg) => [x + Math.sin(rad(deg)) * len, y - Math.cos(rad(deg)) * len];
