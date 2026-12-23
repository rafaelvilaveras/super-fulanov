// Líquidos animados dos cenários: lava em placas que boiam, e quedas (de metal derretido, água, sangue) que se empilham.
// Tudo dá uma volta inteira no ciclo, então a repetição não tem emenda; na horizontal, a lava também se repete.
import { clamp, hash, looped, smooth } from './noise.mjs';

const TAU = Math.PI * 2;
const opaque = (c) => (0xff000000 | c) >>> 0;

/** Folha horizontal de `frames` quadros de w×h: put(quadro 0-1, x, y) => cor 0xRRGGBB, 0xAARRGGBB ou null */
function sheet(w, h, frames, colorAt) {
  const px = new Uint32Array(w * frames * h);
  for (let f = 0; f < frames; f++)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const c = colorAt(f / frames, x, y);
        if (c !== null) px[y * w * frames + f * w + x] = c > 0xffffff ? c >>> 0 : opaque(c);
      }
  return { w: w * frames, h, px };
}

// ---------- lava ----------
export const LAVA = { w: 128, h: 74, frames: 16, /** Linha da superfície parada, a partir do topo do quadro */ surface: 10 };
const MELT = [0xfff2b0, 0xffd15c, 0xfa8c28, 0xdd4f1b, 0xa82a14, 0x701a12, 0x471114, 0x2b0c10];
/** Placas de crosta: uma por célula de uma grade torta */
const PLATE = { w: 21.34, h: 15 };
/** Bolhas que incham e estouram na superfície: x, raio e quando começam */
const BUBBLES = [
  [22, 5, 0.05],
  [71, 4, 0.45],
  [104, 6, 0.7],
];

export function lavaSheet() {
  const { w, h, frames, surface } = LAVA;
  const cols = Math.round(w / PLATE.w);
  const wave = (x, t) => surface + 1.5 * Math.sin((x / w) * TAU * 3 + t * TAU) + 0.9 * Math.sin((x / w) * TAU * 5 - t * TAU + 1.3);
  /** Ruído parado que se repete na largura do quadro */
  const ring = (x, y, cell, seed) => looped(y / cell, (x / w) * Math.round(w / cell), Math.round(w / cell), seed);
  /** Distância até a fresta entre as duas placas mais próximas */
  const seam = (x, y, t) => {
    const [cx, cy] = [Math.floor(x / PLATE.w), Math.floor(y / PLATE.h)];
    let [d1, d2, id] = [1e9, 1e9, 0];
    for (let j = cy - 1; j <= cy + 1; j++)
      for (let i = cx - 1; i <= cx + 1; i++) {
        const k = ((i % cols) + cols) % cols;
        const swing = hash(k, j, 3) * TAU + t * TAU;
        const px = (i + 0.5 + (hash(k, j, 1) - 0.5) * 0.7) * PLATE.w + Math.cos(swing) * 2.2;
        const py = (j + 0.5 + (hash(k, j, 2) - 0.5) * 0.7) * PLATE.h + Math.sin(swing) * 1.4;
        const d = Math.hypot(x - px, (y - py) * 1.35);
        if (d < d1) [d2, d1, id] = [d1, d, k * 31 + j];
        else if (d < d2) d2 = d;
      }
    return { gap: d2 - d1, id };
  };
  return sheet(w, h, frames, (t, x, y) => {
    let depth = y + 0.5 - wave(x, t);
    for (const [bx, r, start] of BUBBLES) {
      const k = ((t - start + 1) % 1) / 0.42;
      if (k > 1) continue;
      const size = r * Math.sqrt(k);
      const d = Math.hypot(x + 0.5 - bx, (y + 0.5 - wave(bx, t)) * 1.15);
      if (d < size && y < wave(bx, t) + 1) depth = Math.max(depth, size - d < 1.3 ? 0.4 : 3.4);
      // Estourou: respingos para os lados
      if (k > 0.86 && Math.abs(Math.abs(x - bx) - size - 1) < 1 && Math.abs(y - wave(bx, t) + size) < 1) return MELT[1];
    }
    if (depth < 0) return null;
    if (depth < 1.2) return MELT[depth < 0.7 && looped(x * 0.18, t * 3, 3, 5) > 0.45 ? 0 : 1];
    // Bordas tortas e frestas de largura variada: umas abertas, outras quase fechadas
    const [bx, by] = [ring(x, y, 9, 31) - 0.5, ring(x, y, 9, 47) - 0.5];
    const { gap, id } = seam(x + bx * 9, y + by * 8, t);
    const open = 1.4 + 6.4 * ring(x, y, 26, 5) ** 1.5;
    const hot = smooth(open, open * 0.12, gap) * (0.8 + 0.2 * Math.sin(t * TAU + id));
    const near = smooth(15, 0, depth);
    // Fresta acesa → crosta que escurece no meio da placa e no fundo; umas placas ainda estão em brasa por dentro
    const crust = 0.1 + 0.2 * hash(id, 7) * smooth(0.3, 0.75, ring(x, y, 7, 11)) + 0.1 * ring(x, y, 4, 13);
    const heat = Math.max(hot, near * 0.66, crust) * (1 - 0.4 * smooth(10, 62, depth));
    return MELT[clamp(Math.floor((1 - heat) * MELT.length), 0, MELT.length - 1)];
  });
}

// ---------- ácido ----------
/** Do brilho da superfície ao fundo turvo; mesmas medidas da lava, para o jogo tratar os dois do mesmo jeito */
const ACID = [0xfaffc4, 0xdcf065, 0xa6cc34, 0x74a026, 0x4e7722, 0x34551f, 0x223c1a, 0x162916];
/** Bolhas que sobem do fundo: coluna, raio, quando começam e quanto balançam */
const RISERS = Array.from({ length: 13 }, (_, i) => ({
  x: 6 + hash(i, 1, 21) * 116,
  r: 1.2 + hash(i, 2, 21) ** 2 * 3,
  start: hash(i, 3, 21),
  sway: 1 + hash(i, 4, 21) * 2.5,
}));
/** Espuma parada na superfície: meias bolhas encostadas */
const FROTH = Array.from({ length: 22 }, (_, i) => ({
  x: (i + hash(i, 5, 21)) * (128 / 22),
  r: 1.4 + hash(i, 6, 21) ** 2 * 4.2,
  phase: hash(i, 7, 21),
}));

export function acidSheet() {
  const { w, h, frames, surface } = LAVA;
  const wave = (x, t) => surface + 1.2 * Math.sin((x / w) * TAU * 2 - t * TAU) + 0.8 * Math.sin((x / w) * TAU * 5 + t * TAU + 0.7);
  const around = (dx) => ((((dx + w / 2) % w) + w) % w) - w / 2;
  return sheet(w, h, frames, (t, x, y) => {
    const depth = y + 0.5 - wave(x, t);
    // Espuma: cada bolha incha e murcha no seu tempo
    for (const { x: fx, r, phase } of FROTH) {
      const size = r * (0.82 + 0.18 * Math.sin((t + phase) * TAU));
      const d = Math.hypot(around(x + 0.5 - fx), y + 0.5 - wave(fx, t));
      if (d < size && depth < 1) return ACID[d > size - 1.1 ? 1 : d > size - 2 ? 3 : 2];
    }
    if (depth < 0) return null;
    if (depth < 1.2) return ACID[0];
    if (depth < 2.4) return ACID[1];
    for (const { x: bx, r, start, sway } of RISERS) {
      const k = (t + start) % 1;
      const cy = surface + 4 + (1 - k) * (h - surface);
      const cx = bx + Math.sin(k * TAU * 2 + start * 9) * sway;
      const d = Math.hypot(around(x + 0.5 - cx), y + 0.5 - cy);
      if (d < r + 0.5) return ACID[d > r - 0.7 ? 1 : around(x + 0.5 - cx) < 0 && y + 0.5 < cy ? 2 : 3];
    }
    // Véus de coisa dissolvida que se dobram devagar
    const at = (cell, seed, turn) => looped(y / cell + Math.sin(t * TAU + turn) * 0.22, (x / w) * Math.round(w / cell), Math.round(w / cell), seed);
    const veil = Math.abs(at(19, 5, 0) * 0.65 + at(9, 7, 2) * 0.35 - 0.5) * 2;
    const heat = 0.62 - 0.5 * smooth(0, h - surface, depth) + (0.3 - veil) * 0.55;
    return ACID[clamp(Math.floor((1 - heat) * ACID.length), 1, ACID.length - 1)];
  });
}

// ---------- quedas ----------
/** Trecho que se empilha: largura, altura e quadros; a base da queda (respingo) tem folha própria */
export const FALL = { w: 28, h: 64, frames: 8 };
export const SPLASH = { w: 56, h: 26, frames: 8 };
/** Cores (do miolo à borda) e meia largura do jorro de cada líquido */
export const FALLS = {
  metal: { colors: [0xfff6cc, 0xffd769, 0xfb9a30, 0xd9521c, 0x8c2214], half: 6 },
  water: { colors: [0xe6fbf6, 0xa8e4e2, 0x62b4c0, 0x36808f, 0x1f525f], half: 11 },
  blood: { colors: [0xd0564a, 0xae2422, 0x86161c, 0x5c0e16, 0x3a0a12], half: 4 },
};

export function fallSheet(kind) {
  const { colors, half } = FALLS[kind];
  const { w, h, frames } = FALL;
  // Gotas soltas ao lado do jorro: cada uma na sua distância, para não formar fila
  const drops = Array.from({ length: 5 }, (_, i) => ({
    x: (i % 2 ? 1 : -1) * half * (1.15 + 0.75 * hash(i, 1, 9)),
    y: hash(i, 2, 9),
    long: 1 + 1.6 * hash(i, 3, 9),
  }));
  return sheet(w, h, frames, (t, x, y) => {
    // O desenho desce um trecho inteiro por ciclo
    const flow = y / h - t;
    const dx = x + 0.5 - w / 2 - (looped(1.5, flow * 3, 3, 4) - 0.5) * 2.4;
    const edge = half * (0.78 + 0.34 * looped(dx < 0 ? 2.5 : 7.5, flow * 6, 6, 8));
    const u = Math.abs(dx) / edge;
    if (u > 1) {
      for (const drop of drops) {
        const dy = Math.abs(((((drop.y + t) % 1) * h - y - 0.5 + h * 1.5) % h) - h / 2);
        if (Math.abs(x + 0.5 - w / 2 - drop.x) < 0.8 && dy < drop.long) return colors[2];
      }
      return null;
    }
    const strand = looped(dx * 0.7 + 20, flow * 4, 4, 13);
    return colors[clamp(Math.floor((u * u * 0.75 + strand * 0.5) * colors.length - 0.45), 0, colors.length - 1)];
  });
}

/** Respingo na base: coroa que ferve e gotas em arco */
export function splashSheet(kind) {
  const { colors, half } = FALLS[kind];
  const { w, h, frames } = SPLASH;
  const drops = Array.from({ length: 14 }, (_, i) => ({
    side: i % 2 ? 1 : -1,
    speed: 8 + hash(i, 1, 5) * 17,
    rise: 10 + hash(i, 2, 5) * 13,
    start: hash(i, 3, 5),
  }));
  return sheet(w, h, frames, (t, x, y) => {
    const [dx, up] = [x + 0.5 - w / 2, h - y - 0.5];
    for (const { side, speed, rise, start } of drops) {
      const k = (t + start) % 1;
      const [px, py] = [side * (half * 0.6 + speed * k), rise * 4 * k * (1 - k) * 0.95 + 1];
      if (Math.abs(dx - px) < 1 && Math.abs(up - py) < (k < 0.5 ? 1.4 : 1)) return colors[k < 0.4 ? 1 : 2];
    }
    const crown = (3.5 + 3.5 * looped(x * 0.35, t * 4, 4, 17)) * Math.sqrt(Math.max(0, 1 - (dx / (half * 2.1)) ** 2));
    if (up > crown) return null;
    return colors[clamp(Math.floor((up / Math.max(1, crown)) * 2.2 + (Math.abs(dx) / (half * 2.1)) * 1.8), 0, colors.length - 1)];
  });
}
