// A tela de título, em camadas: a fortaleza no penhasco, com as torres da cidade afogada no horizonte, e a rocha onde o herói
// está. O céu com o eclipse e o mar são de um shader (src/art/screenShaders.ts). As camadas sobram MARGIN px de cada lado,
// porque andam um pouco com o mouse; aqui tudo é medido na tela de 640x360.
import { Ink } from './scene/ink.mjs';
import { paint } from './scene/distance.mjs';
import { clamp, fbm, hash, smooth } from './scene/noise.mjs';

export const MARGIN = [16, 8];
const [MX, MY] = MARGIN;
const [W, H] = [640 + MX * 2, 360 + MY * 2];
/** O eclipse e a linha do mar (as mesmas de ECLIPSE em src/scenes/TitleScene.ts) */
const SUN = [478, 116];
const SEA = 262;

const { abs, sin, max, min, floor, hypot } = Math;
/** Prancheta nas medidas da tela */
class Board extends Ink {
  constructor() {
    super(W, H);
  }
  dot(x, y, v, heat) {
    super.dot(x + MX, y + MY, typeof v === 'function' ? (a, b, was) => v(a - MX, b - MY, was) : v, heat);
  }
  rect(x0, y0, x1, y1, v, heat) {
    for (let y = floor(y0); y < y1; y++) for (let x = floor(x0); x < x1; x++) this.dot(x, y, v, heat);
    return this;
  }
  poly(points, v, heat) {
    const ys = points.map(([, y]) => y);
    for (let y = floor(min(...ys)); y < max(...ys); y++) {
      const cuts = [];
      points.forEach(([xa, ya], i) => {
        const [xb, yb] = points[(i + 1) % points.length];
        const at = y + 0.5;
        if (ya > at !== yb > at) cuts.push(xa + ((at - ya) / (yb - ya)) * (xb - xa));
      });
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) for (let x = Math.ceil(cuts[i] - 0.5); x + 0.5 < cuts[i + 1]; x++) this.dot(x, y, v, heat);
    }
    return this;
  }
  /** Já tem tinta em (x, y)? */
  has(x, y) {
    const [i, j] = [x + MX, y + MY];
    return i >= 0 && j >= 0 && i < W && j < H && !Number.isNaN(this.v[j * W + i]);
  }
  /** Beira virada para o eclipse: clareia o pixel que tem vazio daquele lado */
  rim(force, reach = 150) {
    const lit = [];
    for (let y = -MY; y < 360 + MY; y++)
      for (let x = -MX; x < 640 + MX; x++) {
        if (!this.has(x, y)) continue;
        const [dx, dy] = [SUN[0] - x, SUN[1] - y];
        const d = hypot(dx, dy) || 1;
        const open = (!this.has(x + Math.sign(dx), y) ? abs(dx) / d : 0) + (!this.has(x, y - 1) ? max(0, -dy) / d : 0);
        if (open > 0.3) lit.push([x, y, force * min(1, open) * Math.exp(-max(0, d - 60) / reach)]);
      }
    for (const [x, y, k] of lit) this.v[(y + MY) * W + x + MX] += k;
  }
}

/** Torre de pedra: corpo com colarinho, ameias ou telhado em agulha e seteiras acesas */
function tower(ink, cx, base, half, tall, { roof = 0, seed = 1, tone = 0.13, lit = 0.3 } = {}) {
  const top = base - tall;
  const stone = (x, y) => {
    const u = (x + 0.5 - cx) / half;
    const course = (y - top) % 5 === 0 ? -0.018 : 0;
    return tone + u * 0.045 + course + (fbm(x, y, 7, seed) - 0.5) * 0.05 + smooth(base - 26, base + 6, y) * 0.05;
  };
  ink.rect(cx - half, top, cx + half, base, stone);
  // Colarinho em cima, com ameias
  ink.rect(cx - half - 1, top - 2, cx + half + 1, top + 3, (x, y) => stone(x, y) + 0.03);
  if (roof) {
    // Agulha de ardósia: um pouco côncava, com o pináculo
    for (let k = 0; k <= roof; k++) {
      const r = (half + 1.6) * (1 - k / roof) ** 1.18;
      ink.rect(cx - r, top - 2 - k, cx + r, top - 1 - k, (x) => tone - 0.035 + ((x + 0.5 - cx) / (half + 1)) * 0.06 + (k % 4 === 0 ? 0.02 : 0));
    }
    ink.rect(cx - 0.5, top - roof - 7, cx + 0.5, top - roof, tone);
    ink.rect(cx - 1.5, top - roof - 5, cx + 1.5, top - roof - 4, tone);
  } else for (let x = floor(cx - half - 1); x < cx + half + 1; x += 4) ink.rect(x, top - 5, x + 2, top - 2, stone);
  for (let y = top + 7; y < base - 8; y += 9)
    for (const dx of half > 7 ? [-half * 0.5, half * 0.5] : [0])
      if (hash(cx + dx, y, seed) < lit) ink.rect(cx + dx - 0.5, y, cx + dx + 0.5, y + 3, 0.7 + hash(y, cx, 3) * 0.25, 1);
}
/** Muro com ameias entre duas torres */
function wall(ink, x0, x1, top, base, seed, tone = 0.12) {
  ink.rect(
    x0,
    top,
    x1,
    base,
    (x, y) => tone + ((y - top) % 5 === 0 ? -0.018 : 0) + (fbm(x, y, 8, seed) - 0.5) * 0.05 + smooth(base - 24, base + 4, y) * 0.05,
  );
  for (let x = floor(x0); x < x1; x += 4) ink.rect(x, top - 3, x + 2, top, tone + 0.02);
}

/** O penhasco e a fortaleza, com o templo da rosácea no alto; e a ponte em arcos que vai dela para a terra firme */
function fortress(ink) {
  // Rocha: degraus de falésia, mais clara para o lado da luz
  const crest = (x) => {
    const u = (x - 340) / 96;
    if (abs(u) > 1) return SEA + 6;
    return 214 + 46 * abs(u) ** 2.4 + (fbm(x, 3, 11, 5) - 0.5) * 9 + (x > 372 ? 5 : 0);
  };
  for (let x = 236; x < 440; x++)
    ink.rect(x, crest(x), x + 1, SEA + 4, (px, y) => {
      const crag = fbm(px * 1.6 + y * 0.5, y * 0.55, 9, 21, 3);
      return 0.07 + smooth(0.42, 0.62, crag) * 0.09 + ((px - 340) / 96) * 0.03 + smooth(SEA - 22, SEA + 4, y) * 0.07;
    });
  // Ponte: três arcos altos
  for (let x = 420; x < 520; x++) {
    const bay = ((x - 424) % 30) - 15;
    const arch = 234 + 7 - Math.sqrt(max(0, 121 - bay * bay)) * 0.95;
    ink.rect(x, 226, x + 1, abs(bay) > 11 ? SEA + 3 : max(231, arch), (px, y) => 0.12 + (y < 228 ? 0.05 : 0) + smooth(SEA - 24, SEA, y) * 0.06);
  }
  // De trás para a frente
  tower(ink, 372, 214, 5, 34, { roof: 17, seed: 3, tone: 0.15 });
  tower(ink, 309, 218, 5, 26, { roof: 15, seed: 4, tone: 0.15 });
  tower(ink, 330, 214, 6, 40, { roof: 21, seed: 5, tone: 0.14, lit: 0.45 });
  wall(ink, 296, 392, 206, 222, 6, 0.135);
  // Templo: fachada com a rosácea em brasa entre duas agulhas
  ink.poly(
    [
      [340, 222],
      [340, 186],
      [352, 174],
      [364, 186],
      [364, 222],
    ],
    (x, y) => 0.12 + (y % 6 === 0 ? -0.015 : 0) + (x > 352 ? 0.03 : 0),
  );
  for (const x of [340, 364]) tower(ink, x, 222, 3.5, 44, { roof: 20, seed: x, tone: 0.13, lit: 0.2 });
  ink.disc(352, 193, 6, (x, y) => {
    const a = Math.atan2(y - 193 + 0.5, x - 352 + 0.5);
    const d = hypot(x + 0.5 - 352, y + 0.5 - 193);
    return d > 4.9 || (d > 1.4 && abs(sin(a * 4)) < 0.34) ? 0.16 : 0.74 + 0.2 * (1 - d / 6);
  });
  for (let y = 187; y <= 199; y++) for (let x = 346; x <= 358; x++) if (hypot(x + 0.5 - 352, y + 0.5 - 193) <= 6) ink.heat[(y + MY) * W + x + MX] = 1;
  ink.rect(349, 209, 355, 222, 0.62, 1).rect(351.5, 209, 352.5, 222, 0.2);
  // Baluartes da frente
  wall(ink, 278, 322, 214, 232, 8, 0.11);
  wall(ink, 376, 422, 216, 232, 9, 0.12);
  tower(ink, 284, 238, 7, 26, { seed: 11, tone: 0.11 });
  tower(ink, 322, 234, 8, 26, { seed: 12, tone: 0.11, lit: 0.4 });
  tower(ink, 382, 236, 7, 28, { roof: 14, seed: 13, tone: 0.12, lit: 0.4 });
  tower(ink, 420, 240, 6, 22, { seed: 14, tone: 0.12 });
}
/** Agulhas e telhados que ainda aparecem acima da água, ao longe */
function steeples(ink) {
  for (const [from, to] of [
    [-16, 250],
    [530, 656],
  ])
    for (let x = from, k = 0; x < to; k++, x += 15 + hash(k, from, 5) * 26) {
      const half = 2 + hash(k, 1, 7) * 4;
      const tall = 5 + hash(k, 2, 7) * 13;
      const spire = hash(k, 3, 7) < 0.62 ? 7 + hash(k, 4, 7) * 17 : 0;
      const tilt = (hash(k, 5, 7) - 0.5) * 0.3;
      for (let up = 0; up < tall + spire; up++) {
        const r = up < tall ? half : half * (1 - (up - tall) / spire);
        const cx = x + up * tilt;
        const lit = up < tall && up > 3 && up % 6 === 2 && hash(k, up, 9) < 0.3;
        ink.rect(cx - r, SEA - up, cx + r, SEA - up + 1, (px) => 0.2 + (px > cx ? 0.03 : 0) + up * 0.0015);
        if (lit) ink.dot(cx, SEA - up, 0.7, 1);
      }
    }
}

/** Fortaleza e horizonte: a pedra fria e o que arde. `dawn` = as cores do amanhecer, com as janelas quase apagadas */
export function skyline(dawn = false) {
  const back = new Board();
  steeples(back);
  back.rim(0.16, 120);
  const ink = new Board();
  fortress(ink);
  ink.rim(0.34, 130);
  return paint(
    W,
    H,
    dawn
      ? [
          [0x1c1430, 0xffc890],
          [0x3c2444, 0xffe0a0],
        ]
      : [
          [0x070308, 0xd8654a],
          [0x2a0a0c, 0xffd890],
        ],
    0.5,
    (x, y) => {
      const p = ink.read(x, y) ?? back.read(x, y);
      if (!p || y - MY > SEA) return null;
      // Bruma da água nos pés da rocha
      const mist = smooth(SEA - 16, SEA, y - MY) * (0.5 + 0.5 * fbm(x, y * 3, 30, 8));
      return [clamp(p[0] + mist * 0.16, 0.02, 0.98), p[1]];
    },
  );
}

/** Linha dos pés do herói (o de trás; o da frente pisa 13 px acima) e onde ele fica: a mesma de HERO em TitleScene.ts */
const FEET = [548, 326];
/** A rocha da frente: um esporão sobre o mar, com a espada de quem ficou por lá */
export function ledge(dawn = false) {
  const ink = new Board();
  const [fx, fy] = FEET;
  const top = (x) => {
    const d = x - fx;
    const step = d < -14 ? fy - 13 : fy;
    // Cai para a esquerda em degraus e sobe devagar para a direita
    const left = d < -52 ? smooth(-52, -118, d) * 46 + (d < -70 ? 5 : 0) + (d < -96 ? 6 : 0) : 0;
    const flat = d > -50 && d < 26;
    return step + left - (d > 34 ? smooth(34, 100, d) * 9 : 0) + (flat ? 0 : (fbm(x, 9, 9, 41) - 0.5) * 7);
  };
  for (let x = -MX; x < 640 + MX; x++) {
    const t = floor(top(x));
    if (x < fx - 128) continue;
    ink.rect(x, t, x + 1, 360 + MY, (px, y) => {
      const deep = y - t;
      // Faces da rocha: placas inclinadas, com fendas entre elas
      const u = px * 0.9 + y * 0.42 + fbm(px, y, 26, 43) * 26;
      const slab = floor(u / 17);
      const at = u / 17 - slab;
      const v = 0.05 + hash(slab, 2, 44) * 0.07 + (1 - at) * 0.05 + smooth(0.45, 0.65, fbm(px, y * 1.4, 6, 45, 2)) * 0.05;
      return max(0.03, (at < 0.07 ? 0.02 : v) + 0.12 * Math.exp(-deep / 5) - smooth(10, 44, deep) * 0.07);
    });
  }
  // Pedras soltas
  for (const [x, r] of [
    [fx - 60, 6],
    [fx - 47, 3],
    [fx + 40, 4],
    [fx + 84, 7],
    [fx + 31, 2.4],
  ])
    ink.oval(x, top(x) - r * 0.35, r * 1.25, r, (px, y) => 0.12 - (y - top(x)) * 0.012 + (fbm(px, y, 4, 47) - 0.5) * 0.08);
  // Capim seco
  for (let i = 0; i < 46; i++) {
    const x = fx - 112 + hash(i, 1, 48) * 210;
    if (x > fx - 46 && x < fx + 22 && hash(i, 7, 48) < 0.8) continue;
    const tall = 4 + hash(i, 2, 48) * 8;
    const lean = 1.5 + hash(i, 3, 48) * 5;
    for (let k = 0; k < tall; k++) ink.dot(x + (k / tall) ** 1.8 * lean, top(x) - k, 0.12 + (k / tall) * 0.12);
  }
  // Espada fincada e torta, com o lenço de outro
  const [sx, sy] = [fx + 66, floor(top(fx + 66)) + 3];
  const lean = (k) => sx - k * 0.2;
  for (let k = 0; k < 34; k++)
    ink.rect(lean(k) - 1.6, sy - k, lean(k) + 1.6, sy - k + 1, (x) => (x < lean(k) - 0.4 ? 0.42 : x < lean(k) + 0.6 ? 0.16 : 0.26));
  ink.line(lean(35) - 9, sy - 33, lean(35) + 9, sy - 37, 1.2, 0.2);
  for (let k = 36; k < 48; k++) ink.rect(lean(k) - 1.1, sy - k, lean(k) + 1.1, sy - k + 1, 0.1 + (k % 2) * 0.05);
  ink.disc(lean(49), sy - 49, 2.2, 0.3);
  // Caveira meio enterrada
  const [cx, cy] = [fx + 48, floor(top(fx + 48)) - 3];
  ink.oval(cx, cy, 5, 4.4, (x, y) => 0.36 - (x - cx) * 0.02 - (y - cy) * 0.03);
  ink.rect(cx - 3, cy + 3, cx + 2, cy + 6, 0.24);
  for (const dx of [-2.6, 1]) ink.rect(cx + dx, cy, cx + dx + 2, cy + 2, 0.04);
  ink.rim(0.5, 260);
  return paint(W, H, dawn ? [0x140d1e, 0xffc48c] : [0x050206, 0xf08a54], 0.45, (x, y) => ink.read(x, y));
}
