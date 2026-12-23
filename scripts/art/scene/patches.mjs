// Paredes que o jogador quebra, pintadas à parte do cenário (que por baixo já é o vão aberto): no jogo cada bloco some
// quando cai (src/systems/Backdrop.ts). `cells` = "x,y" dos tiles do grupo.
import { anemone, antler, brainCoral, seaFan, shelfCoral, tubeCoral } from './marine.mjs';
import { fbm, hash, noise, smooth } from './noise.mjs';
import { TILE as T } from './plan.mjs';
import { masonry, stoneFace } from './relief.mjs';

/** Quanto o desenho passa da borda dos blocos (cobre a quina gasta da rocha em volta) */
export const PATCH_MARGIN = 5;

/** Retângulo (px) de um grupo de tiles, com a sobra */
export function patchBox(cells) {
  const at = cells.map((c) => c.split(',').map(Number));
  const [xs, ys] = [at.map(([x]) => x), at.map(([, y]) => y)];
  const [x, y] = [Math.min(...xs) * T - PATCH_MARGIN, Math.min(...ys) * T - PATCH_MARGIN];
  return { x, y, w: (Math.max(...xs) + 1) * T + PATCH_MARGIN - x, h: (Math.max(...ys) + 1) * T + PATCH_MARGIN - y };
}

/** Fenda aberta: caminho torto que afina, preto no fundo */
function fissure(R, x, y, angle, length, width, seed) {
  let [cx, cy, a] = [x, y, angle];
  for (let k = 0; k < length; k++) {
    const half = (width * (1 - k / length)) / 2 + 0.4;
    R.area(cx - half - 1, cy - half - 1, cx + half + 2, cy + half + 2, (px, py) => {
      const d = Math.hypot(px + 0.5 - cx, py + 0.5 - cy);
      if (d < half) R.touch(px, py, { sink: 5, mat: 'breu', tone: -0.1 });
      else if (d < half + 1.2) R.touch(px, py, { tone: 0.05 });
    });
    a += (hash(k >> 1, 3, seed) - 0.5) * 0.9 + (angle - a) * 0.12;
    cx += Math.cos(a);
    cy += Math.sin(a);
    if (width > 2 && hash(k, 5, seed) < 0.06)
      fissure(R, cx, cy, a + (hash(k, 6, seed) < 0.5 ? 1 : -1) * 0.9, (length - k) * 0.55, width * 0.6, seed + k + 7);
  }
}

/** Remendo de pedras miúdas e tortas, estufado e cheio de fendas: vê-se de longe que não aguenta uma explosão */
function cracked(R, look, cells) {
  const inside = new Set(cells);
  const box = patchBox(cells);
  const seed = look.seed + 61;
  const stones = masonry(seed, { hMin: 10, hMax: 15, wMin: 14, wMax: 26, split: 0.2, wobble: 2.4 });
  const member = (x, y) => inside.has(`${Math.floor(x / T)},${Math.floor(y / T)}`);
  R.area(box.x, box.y, box.x + box.w, box.y + box.h, (x, y) => {
    if (!member(x, y)) {
      // Sobra torta em cima da quina da rocha
      const reach = 1 + fbm(x, y, 6, seed + 2) * 5;
      if (
        ![
          [reach, 0],
          [-reach, 0],
          [0, reach],
          [0, -reach],
        ].some(([dx, dy]) => member(x + dx, y + dy))
      )
        return;
    }
    const b = stones(x, y);
    const kind = hash(b.id, 8, seed);
    const loose = (hash(b.id, 9, seed) - 0.5) * 3.4; // umas para fora, outras afundadas
    const mat = b.d <= 0 ? 'junta' : kind < 0.42 ? 'pedraClara' : kind < 0.8 ? 'pedra' : 'pedraUmida';
    R.set(x, y, 4 + stoneFace(b, x, y, seed, 1.25) + (b.d > 0 ? loose : -1.5), mat, (hash(b.id, 10, seed) - 0.5) * 0.2 + 0.05);
  });
  // Focos de fenda: um a cada trecho do lado maior
  const tall = box.h >= box.w;
  const span = tall ? box.h : box.w;
  const n = Math.max(1, Math.round(span / 84));
  for (let i = 0; i < n; i++) {
    const at = ((i + 0.5) / n) * span + (hash(i, 1, seed) - 0.5) * 16;
    const [cx, cy] = tall
      ? [box.x + box.w * (0.36 + hash(i, 2, seed) * 0.28), box.y + at]
      : [box.x + at, box.y + box.h * (0.36 + hash(i, 2, seed) * 0.28)];
    const arms = 5;
    for (let k = 0; k < arms; k++) {
      const a = (k / arms) * Math.PI * 2 + hash(i, k, seed) * 0.9;
      fissure(R, cx, cy, a, 34 + hash(i, k + 9, seed) * 26, 4.4, seed + i * 31 + k);
    }
    // Pedra que já caiu, no meio das fendas
    R.area(cx - 9, cy - 8, cx + 10, cy + 9, (x, y) => {
      const d = Math.hypot((x - cx) / 1.2, y - cy) + (noise(x, y, 4, seed + i) - 0.5) * 5;
      if (d < 6) R.touch(x, y, { sink: 6 * smooth(6, 3, d), mat: 'breu', tone: -0.1 });
    });
  }
}

/** Muralha de coral (Ato 2): um maciço de galhos, tubos e leques com pólipos acesos; só a investida quebra */
function coralWall(R, look, cells) {
  const inside = new Set(cells);
  const box = patchBox(cells);
  const seed = look.seed + 71;
  const [x1, y1] = [box.x + box.w, box.y + box.h];
  const member = (x, y) => inside.has(`${Math.floor(x / T)},${Math.floor(y / T)}`);
  R.within([box.x, box.y, x1, y1], () => {
    R.area(box.x, box.y, x1, y1, (x, y) => {
      if (!member(x, y) && fbm(x, y, 7, seed) < 0.5) return;
      const lump = fbm(x, y, 15, seed + 1);
      R.set(x, y, lump * 9 + noise(x, y, 3, seed + 2) * 2, lump < 0.42 ? 'algaEscura' : 'coralMorto', -0.16);
    });
    // Do fundo para a frente: cada tufo aponta para fora do meio da muralha
    const n = Math.round(((box.w * box.h) / (T * T)) * 2.2);
    for (let i = 0; i < n; i++) {
      const x = Math.round(box.x + 6 + hash(i, 1, seed) * (box.w - 12));
      const y = Math.round(box.y + 12 + ((i + hash(i, 2, seed)) / n) * (box.h - 12));
      const size = 15 + hash(i, 3, seed) * 13;
      const h0 = 7 + (i / n) * 7;
      const out = Math.atan2(-0.9, ((x - box.x) / box.w - 0.5) * 2.4);
      const kind = hash(i, 4, seed);
      if (kind < 0.44) antler(R, x, y, size * 1.5, seed + i, { mat: kind < 0.3 ? 'coral' : 'coralAmarelo', angle: out, h0 });
      else if (kind < 0.58) tubeCoral(R, x, y, size, 3, seed + i, { h0 });
      else if (kind < 0.68) brainCoral(R, x, y, size * 0.5, seed + i, { mat: 'coralRosa', h0 });
      else if (kind < 0.82) seaFan(R, x, y, size * 1.2, seed + i, { angle: out, h0 });
      else if (kind < 0.9) shelfCoral(R, x, y - 8, 2, seed + i, { wide: size * 0.7, h0 });
      else anemone(R, x, y, size * 0.34, seed + i, { h0: h0 + 2 });
    }
    for (let i = 0; i < n; i++) {
      const [x, y] = [box.x + 6 + hash(i, 6, seed) * (box.w - 12), box.y + 8 + ((i + hash(i, 7, seed)) / n) * (box.h - 14)];
      anemone(R, Math.round(x), Math.round(y), 4 + hash(i, 8, seed) * 3, seed + i + 50, { h0: 20 });
    }
  });
}

/** Como cada tipo de parede é pintado; `glow` = material das partes que brilham no jogo, à espera de quem a derrube */
export const PATCHES = { cracked: { paint: cracked, glow: 'breu' }, coral: { paint: coralWall, glow: 'polipoRosa' } };

/** Brilho em volta das fendas: opacidade conforme a distância (px) até elas */
const GLOW_STEPS = [
  [0, 1],
  [1.5, 0.62],
  [3.5, 0.36],
  [6.5, 0.2],
  [10, 0.1],
  [14, 0.04],
];
const GLOW_REACH = GLOW_STEPS.at(-1)[0];
/** Imagem branca só com o brilho de um material do relevo, no retângulo `box` */
export function glowMask(R, material, box) {
  const id = R.id(material);
  const hot = [];
  R.area(box.x, box.y, box.x + box.w, box.y + box.h, (x, y) => R.mat[R.at(x, y)] === id && hot.push([x - box.x, y - box.y]));
  const near = new Float32Array(box.w * box.h).fill(Infinity);
  const r = Math.ceil(GLOW_REACH);
  for (const [cx, cy] of hot)
    for (let y = Math.max(0, cy - r); y <= Math.min(box.h - 1, cy + r); y++)
      for (let x = Math.max(0, cx - r); x <= Math.min(box.w - 1, cx + r); x++)
        near[y * box.w + x] = Math.min(near[y * box.w + x], Math.hypot(x - cx, y - cy));
  const px = Uint32Array.from(near, (d) => {
    const step = GLOW_STEPS.find(([reach]) => d <= reach);
    return step ? ((Math.round(step[1] * 255) << 24) | 0xffffff) >>> 0 : 0;
  });
  return { w: box.w, h: box.h, px };
}
