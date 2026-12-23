// As letras do jogo prontas para o Phaser: a de texto (plain.mjs) e as capitulares dos títulos (capitals.mjs).
import { capitals } from './capitals.mjs';
import { plainGlyphs } from './plain.mjs';
import { fontSheet, outlined } from './sheet.mjs';

const DARK = 0xe60a080c;
const grey = (v) => (0xff000000 | (v << 16) | (v << 8) | v) >>> 0;
const { min, max, abs, hypot, round } = Math;

/** Letra de texto: clara em cima, um pouco mais escura no pé, para receber qualquer cor por cima */
export function plainFont() {
  const TOP = 4; // espaço para os acentos das maiúsculas
  const glyphs = new Map();
  for (const [char, cells] of plainGlyphs()) {
    const w = max(...cells.map(([x]) => x)) + 1;
    const y0 = min(...cells.map(([, y]) => y));
    const h = max(...cells.map(([, y]) => y)) - y0 + 1;
    const set = new Set(cells.map(([x, y]) => `${x},${y - y0}`));
    const ink = (x, y) => (set.has(`${x},${y}`) ? grey(y + y0 >= 8 ? 196 : y + y0 >= 6 ? 226 : 255) : 0);
    glyphs.set(char, { ...outlined(w, h, ink, DARK), dx: -1, dy: y0 + TOP - 1, advance: w + 1 });
  }
  return fontSheet({ face: 'texto', size: 9, line: 16, base: 13, space: 4, glyphs, wide: 256 });
}

/** Distância de cada pixel com tinta até a borda da letra (px) */
function depths({ w, h, on }) {
  const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && on[y * w + x];
  const reach = 6;
  return Float32Array.from({ length: w * h }, (_, i) => {
    const [x, y] = [i % w, (i / w) | 0];
    if (!at(x, y)) return 0;
    let best = reach;
    for (let j = -reach; j <= reach; j++) for (let k = -reach; k <= reach; k++) if (!at(x + k, y + j)) best = min(best, hypot(j, k));
    return best;
  });
}

/** Relevo chanfrado: a luz vem de cima, à esquerda; `levels` = tons do mais escuro ao mais claro */
function carved(glyph, levels) {
  const { w, h, on } = glyph;
  const depth = depths(glyph);
  const d = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? depth[y * w + x] : 0);
  return (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h || !on[y * w + x]) return 0;
    const gx = d(x + 1, y) - d(x - 1, y);
    const gy = d(x, y + 1) - d(x, y - 1);
    const slope = hypot(gx, gy) || 1;
    // A face virada para a luz clareia, a oposta escurece; no alto da crista fica o tom do meio, um pouco mais claro em cima
    const face = (gx * 0.55 + gy * 0.85) / slope;
    const v = 0.56 + face * 0.4 - ((y + glyph.y) / 100) * 0.5;
    return grey(levels[max(0, min(levels.length - 1, round(v * (levels.length - 1))))]);
  };
}

/** Espaço de cada par de letras: aproxima as que deixam um vão entre si (A e V, L e T) */
function kernings(caps, target, reach) {
  const names = [...caps].filter(([c]) => /\p{L}|\d/u.test(c));
  const side = (g, right) => {
    const rows = [];
    for (let y = -3; y < reach + 3; y++) {
      let gap = 99;
      const j = y - g.y;
      if (j >= 0 && j < g.h)
        for (let i = 0; i < g.w; i++)
          if (g.on[j * g.w + (right ? g.w - 1 - i : i)]) {
            gap = i;
            break;
          }
      rows.push(gap);
    }
    return rows;
  };
  const rights = new Map(names.map(([c, g]) => [c, side(g, true)]));
  const lefts = new Map(names.map(([c, g]) => [c, side(g, false)]));
  const out = [];
  for (const [a] of names)
    for (const [b] of names) {
      const gaps = rights.get(a).map((r, i) => min(r + lefts.get(b)[i], reach * 0.42));
      const near = min(...rights.get(a).map((r, i) => min(r + lefts.get(b)[i], ...[-1, 1].map((k) => r + (lefts.get(b)[i + k] ?? 99)))));
      const mean = gaps.reduce((s, g) => s + g, 0) / gaps.length;
      const pull = -max(0, min(round((mean - target) * 0.9), near));
      if (pull) out.push([a, b, pull]);
    }
  return out;
}

/** Capitulares em relevo, na altura `cap` (px): claras, para receber a cor de quem escreve */
export function capitalFont(face, cap) {
  const caps = capitals(cap);
  const TOP = Math.ceil(cap * 0.4);
  const gap = max(1, round(cap * 0.13));
  const glyphs = new Map();
  for (const [char, g] of caps) {
    const ink = carved(g, [104, 134, 170, 204, 232, 255]);
    glyphs.set(char, { ...outlined(g.w, g.h, ink, DARK), dx: -1, dy: g.y + TOP - 1, advance: g.w + gap });
  }
  return fontSheet({
    face,
    size: cap,
    line: round(cap * 1.7),
    base: TOP + cap,
    space: round(cap * 0.38),
    glyphs,
    kerning: kernings(caps, cap * 0.1, cap),
    wide: 512,
  });
}
