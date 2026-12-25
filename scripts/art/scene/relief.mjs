// Relevo: o cenário é pintado como um mapa de alturas com um material por pixel. As normais, os cantos escuros e a luz
// saem do próprio relevo, e `reveal` transforma tudo em pixel art de poucos tons por material.
import { clamp, fbm, hash, noise, smooth } from './noise.mjs';

/** Relevo de uma janela do mundo { x, y, w, h }: pinta-se em coordenadas do mundo, e o que cai fora é ignorado */
export class Relief {
  constructor(win) {
    this.win = win;
    const n = win.w * win.h;
    this.height = new Float32Array(n);
    this.mat = new Uint8Array(n); // 0 = vazio
    this.tone = new Float32Array(n); // ajuste de claridade
    this.names = [null];
    this.ids = new Map();
  }
  id(name) {
    let i = this.ids.get(name);
    if (i === undefined) {
      i = this.names.push(name) - 1;
      this.ids.set(name, i);
    }
    return i;
  }
  /** Índice do ponto do mundo (-1 fora da janela, ou do recorte de `within`) */
  at(x, y) {
    const { x: x0, y: y0, w, h } = this.win;
    const { clip } = this;
    if (clip && (x < clip[0] || y < clip[1] || x >= clip[2] || y >= clip[3])) return -1;
    return x < x0 || y < y0 || x >= x0 + w || y >= y0 + h ? -1 : (y - y0) * w + x - x0;
  }
  /** Enquanto `draw` pinta, só vale o que cai dentro de `box` [x0, y0, x1, y1] */
  within(box, draw) {
    const before = this.clip;
    this.clip = box;
    draw();
    this.clip = before;
  }
  set(x, y, height, mat, tone = 0) {
    const i = this.at(x, y);
    if (i < 0) return;
    this.height[i] = height;
    this.mat[i] = this.id(mat);
    this.tone[i] = tone;
  }
  /** Só pinta se ficar na frente do que já existe */
  max(x, y, height, mat, tone = 0) {
    const i = this.at(x, y);
    if (i < 0 || (this.mat[i] && this.height[i] >= height)) return;
    this.height[i] = height;
    this.mat[i] = this.id(mat);
    this.tone[i] = tone;
  }
  clear(x, y) {
    const i = this.at(x, y);
    if (i >= 0) this.mat[i] = this.height[i] = 0;
  }
  /** Muda o que já está pintado: afunda, escurece ou troca o material */
  touch(x, y, { sink = 0, tone = 0, mat } = {}) {
    const i = this.at(x, y);
    if (i < 0 || !this.mat[i]) return;
    this.height[i] -= sink;
    this.tone[i] += tone;
    if (mat) this.mat[i] = this.id(mat);
  }
  /** Percorre a parte do retângulo que cabe na janela: fn(x, y) */
  area(x0, y0, x1, y1, fn) {
    const { win, clip = [-Infinity, -Infinity, Infinity, Infinity] } = this;
    const [xa, ya] = [Math.max(win.x, Math.floor(x0), clip[0]), Math.max(win.y, Math.floor(y0), clip[1])];
    const [xb, yb] = [Math.min(win.x + win.w, x1, clip[2]), Math.min(win.y + win.h, y1, clip[3])];
    for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) fn(x, y);
  }
  /** O retângulo encosta na janela? (para pular peças que ficam em outro pedaço) */
  touches(x0, y0, x1, y1) {
    const { win } = this;
    return x1 > win.x && y1 > win.y && x0 < win.x + win.w && y0 < win.y + win.h;
  }
}

// ---------- pedra ----------
/** Até onde a alvenaria é montada (px): a fase inteira, para os pedaços combinarem */
const EXTENT = { w: 6300, h: 2500 };
/**
 * Alvenaria de pedras irregulares: fiadas de alturas variadas, pedras de larguras variadas, juntas tortas.
 * Devolve (x, y, end) => a pedra naquele ponto: d = distância até a junta, id, u/v = posição nela (0 a 1), w/h = tamanho.
 * `end` = linha em que a parede acaba embaixo, se acaba: a última fiada vai até lá com pedras inteiras, sem lascas.
 */
export function masonry(seed, { hMin = 13, hMax = 21, wMin = 18, wMax = 44, joint = 1, wobble = 1.3, split = 0.1 } = {}) {
  const ys = [-40];
  const rows = [];
  for (let r = 0; ys[ys.length - 1] < EXTENT.h; r++) {
    ys.push(ys[r] + Math.round(hMin + hash(r, 1, seed) * (hMax - hMin)));
    const xs = [-60 - Math.round(hash(r, 2, seed) * 30)];
    for (let c = 0; xs[c] < EXTENT.w; c++) xs.push(xs[c] + Math.round(wMin + hash(r, c + 10, seed) * (wMax - wMin)));
    rows.push(xs);
  }
  const find = (list, v) => {
    let [lo, hi] = [0, list.length - 1];
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (list[mid] <= v) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  const out = { d: 0, id: 0, u: 0, v: 0, w: 0, h: 0 }; // reaproveitado: ler antes da próxima consulta
  const least = hMin * 0.8; // fiada mais baixa que isso vira parte da de cima
  const stretch = (y, end) => {
    const r = find(ys, end - 1);
    const [from, cut] = [ys[r - 1], ys[r]];
    return end - cut >= least || y < from ? y : from + ((y - from) * (cut - from)) / (end - from);
  };
  return (X, Y, end = Infinity) => {
    const x = X + (noise(X, Y, 22, seed + 3) - 0.5) * wobble * 2;
    const y = (end < Infinity ? stretch(Y, end) : Y) + (noise(X, Y, 26, seed + 4) - 0.5) * wobble * 2;
    const r = Math.min(rows.length - 1, find(ys, y));
    const xs = rows[r];
    const c = find(xs, x);
    const [x0, x1] = [xs[c], xs[c + 1] ?? xs[c] + 30];
    let [y0, y1] = [ys[r], ys[r + 1] ?? ys[r] + 16];
    let lower = 0;
    // Algumas pedras são duas menores empilhadas
    if (end - y1 >= least && hash(r, c, seed + 5) < split) {
      const cut = y0 + (y1 - y0) * (0.42 + hash(r, c, seed + 6) * 0.16);
      if (y < cut) y1 = cut;
      else [y0, lower] = [cut, 1];
    }
    const ix = Math.min(x - x0, x1 - x);
    const iy = Math.min(y - y0, y1 - y);
    // Canto arredondado e borda gasta
    const [qx, qy] = [3 - ix, 3 - iy];
    const d = qx > 0 && qy > 0 ? 3 - Math.hypot(qx, qy) : Math.min(ix, iy);
    out.d = d + (noise(X, Y, 5, seed + 7) - 0.5) * 1.6 - joint;
    out.id = (Math.imul(r * 2 + lower, 7919) + c) | 0;
    out.u = (x - x0) / (x1 - x0);
    out.v = (y - y0) / (y1 - y0);
    out.w = x1 - x0;
    out.h = y1 - y0;
    return out;
  };
}
/** Altura da face de uma pedra: canto chanfrado, inclinação própria, desgaste, quina lascada */
export function stoneFace(b, X, Y, seed, relief = 1) {
  if (b.d <= 0) return Math.max(-1.6, b.d * 1.2) * relief;
  const lift = (hash(b.id, 1, seed) - 0.35) * 1.5;
  const tiltX = (hash(b.id, 2, seed) - 0.5) * 1.8;
  const tiltY = (hash(b.id, 3, seed) - 0.5) * 1.6;
  let h = 1.1 + lift + smooth(0, 2.6, b.d) * 1.7 + (b.u - 0.5) * tiltX + (b.v - 0.5) * tiltY + (fbm(X, Y, 9, seed + 20, 2) - 0.5) * 2.2;
  if (hash(b.id, 4, seed) < 0.3) {
    const cx = hash(b.id, 5, seed) < 0.5 ? b.u * b.w : (1 - b.u) * b.w;
    const cy = hash(b.id, 6, seed) < 0.5 ? b.v * b.h : (1 - b.v) * b.h;
    const s = cx + cy + (noise(X, Y, 4, seed + 8) - 0.5) * 4;
    const chip = 5 + hash(b.id, 7, seed) * 7;
    if (s < chip) h -= 1.5 * smooth(chip, chip - 2.5, s) + 0.4;
  }
  return h * relief;
}

// ---------- revelação ----------
/** Média em caixa de raio r (soma corrida) */
function blur(src, w, h, r) {
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  const k = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) {
    const o = y * w;
    let s = 0;
    for (let x = -r; x <= r; x++) s += src[o + clamp(x, 0, w - 1)];
    for (let x = 0; x < w; x++) {
      tmp[o + x] = s * k;
      s += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += tmp[clamp(y, 0, h - 1) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = s * k;
      s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

/** Luz usada só para dar volume ao desenho (a de verdade é a do jogo): de cima, um pouco da esquerda */
const KEY = { x: -0.42, y: -0.86, z: 0.8 };
const SHADOW_REACH = 26;
/** Folga em volta do que está pintado: o alcance das médias e das sombras */
const PAD = 24;

/** Caixa pintada do relevo com folga, em coordenadas da janela (null = vazio) */
function paintedBox({ win, height, mat, names }) {
  const { w, h } = win;
  let [x0, y0, x1, y1] = [w, h, -1, -1];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (mat[y * w + x]) {
        // Uma altura inválida se espalharia pelas médias e mancharia o pedaço todo
        if (Number.isNaN(height[y * w + x])) throw new Error(`altura inválida em (${win.x + x}, ${win.y + y}), material ${names[mat[y * w + x]]}`);
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        y1 = y;
      }
  if (x1 < 0) return null;
  x0 = Math.max(0, x0 - PAD);
  y0 = Math.max(0, y0 - PAD);
  return { x0, y0, w: Math.min(w, x1 + PAD + 1) - x0, h: Math.min(h, y1 + PAD + 1) - y0 };
}

/** Normais, contato (0-1) e luz direta de cada pixel */
function analyze(height, mat, w, h) {
  const SLOPE = 0.55;
  const n = w * h;
  let floor = 0;
  for (let i = 0; i < n; i++) if (mat[i] && height[i] < floor) floor = height[i];
  const hh = new Float32Array(n);
  for (let i = 0; i < n; i++) hh[i] = mat[i] ? height[i] : floor - 5;
  const [nx, ny, light, ao] = Array.from({ length: 4 }, () => new Float32Array(n));
  const [near, mid, far] = [blur(hh, w, h, 2), blur(hh, w, h, 7), blur(hh, w, h, 20)];
  const L = Math.hypot(KEY.x, KEY.y, KEY.z);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!mat[i]) continue;
      const c = hh[i];
      const side = (inside, j) => (inside ? clamp(hh[j] - c, -4, 4) : 0);
      const gx = (side(x > 0, i - 1) - side(x < w - 1, i + 1)) * SLOPE;
      const gy = (side(y > 0, i - w) - side(y < h - 1, i + w)) * SLOPE;
      const q = 1 / Math.hypot(gx, gy, 1);
      nx[i] = gx * q;
      ny[i] = gy * q;
      ao[i] = clamp(1 - Math.max(0, near[i] - c) * 0.2 - Math.max(0, mid[i] - c) * 0.1 - Math.max(0, far[i] - c) * 0.044, 0.12, 1);
      let open = 1;
      for (let t = 1; t < SHADOW_REACH && open > 0; t += t < 6 ? 1 : 2) {
        const X = Math.round(x + KEY.x * t * 1.05);
        const Y = Math.round(y + KEY.y * t * 1.05);
        if (X < 0 || Y < 0 || X >= w || Y >= h) break;
        const over = hh[Y * w + X] - (c + 0.35 + (t * KEY.z) / 0.96);
        if (over > 0) open = Math.min(open, clamp(1 - over / 1.5));
      }
      light[i] = (Math.max(0, nx[i] * KEY.x + ny[i] * KEY.y + q * KEY.z) / L) * open;
    }
  return { nx, ny, light, ao };
}

/**
 * Relevo + materiais (art/develop.mjs) → desenho pronto da área pintada: { x, y (canto no mundo), w, h, color (0xFFRRGGBB,
 * 0 = vazio), nx, ny, glow (1 = brilha, 2 = vidro aceso) }. Relevo vazio: null.
 */
export function reveal(R, mats, { base = 0.12, amb = 0.42, key = 0.5 } = {}) {
  const box = paintedBox(R);
  if (!box) return null;
  const { win } = R;
  const { x0, y0, w, h } = box;
  const n = w * h;
  const cut = (src, Type) => {
    const out = new Type(n);
    for (let y = 0; y < h; y++) out.set(src.subarray((y + y0) * win.w + x0, (y + y0) * win.w + x0 + w), y * w);
    return out;
  };
  const height = cut(R.height, Float32Array);
  const mat = cut(R.mat, Uint8Array);
  const tone = cut(R.tone, Float32Array);
  const { nx, ny, light, ao } = analyze(height, mat, w, h);
  const table = R.names.map((name) => {
    if (name !== null && !mats[name]) throw new Error(`material sem cor: ${name}`);
    return name === null ? null : mats[name];
  });
  const glows = R.names.map((name) => (name && mats[name].glow ? (mats[name].glass ? 2 : 1) : 0));

  const step = new Int8Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    if (!mat[i]) continue;
    const M = table[mat[i]];
    let v = M.glow ? 0.5 + tone[i] : base + amb * (0.72 - 0.38 * ny[i]) * ao[i] + key * light[i] * (0.45 + 0.55 * ao[i]) + tone[i];
    if (!M.glow) v = (v - 0.5) * M.gain + 0.5 + M.bias;
    step[i] = clamp(Math.floor(v * M.ramp.length), 0, M.ramp.length - 1);
  }
  // Pixel sozinho, diferente de todos os vizinhos do mesmo material, vira a média deles
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (step[i] < 0) continue;
      let [same, count, sum] = [0, 0, 0];
      for (const j of [i - 1, i + 1, i - w, i + w])
        if (mat[j] === mat[i]) {
          count++;
          sum += step[j];
          if (step[j] === step[i]) same++;
        }
      if (count >= 3 && !same) step[i] = Math.round(sum / count);
    }
  const color = new Uint32Array(n);
  const glow = new Uint8Array(n);
  for (let i = 0; i < n; i++)
    if (step[i] >= 0) {
      color[i] = (0xff000000 | table[mat[i]].ramp[step[i]]) >>> 0;
      glow[i] = glows[mat[i]];
    }
  return { x: win.x + x0, y: win.y + y0, w, h, color, nx, ny, glow };
}
