// Objetos soltos da fase (os que quebram): o que cada um é e os cacos em que se parte. Saem da pintura do cenário e viram
// peças de uma folha só, na ordem [inteiro, sombra na parede, cacos retos, cacos a 45°] (o jogo gira os cacos de 90 em 90
// graus, então nenhum pixel entorta). Quem os põe na fase é src/systems/Clutter.ts.
import { trim } from '../atlas.mjs';
import { normalColor, PLANE } from '../normals.mjs';
import { clamp, hash, noise } from './noise.mjs';

/**
 * O que quebra: matéria, veio da madeira ('h' deitado, 'v' em pé), se tem cordas que cantam (`strings`) e quanto aguenta
 * (`tough`, em dano; sem ele, qualquer golpe basta). O que não está aqui é pintado no cenário e não sai do lugar.
 */
export const FRAGILE = {
  barrel: { stuff: 'wood', grain: 'v' },
  crate: { stuff: 'wood', grain: 'h' },
  table: { stuff: 'wood', grain: 'h' },
  stool: { stuff: 'wood', grain: 'v' },
  pew: { stuff: 'wood', grain: 'h' },
  bucket: { stuff: 'wood', grain: 'v' },
  chest: { stuff: 'wood', grain: 'h' },
  basket: { stuff: 'wood', grain: 'h' },
  crabPot: { stuff: 'wood', grain: 'h' },
  marker: { stuff: 'wood', grain: 'v' },
  helm: { stuff: 'wood', grain: 'v' },
  bellows: { stuff: 'wood', grain: 'h' },
  stall: { stuff: 'wood', grain: 'v', tough: 30 },
  bunk: { stuff: 'wood', grain: 'h', tough: 30 },
  shelf: { stuff: 'wood', grain: 'h', tough: 30 },
  coffin: { stuff: 'wood', grain: 'h', tough: 30 },
  harp: { stuff: 'wood', grain: 'v', tough: 30, strings: 1 },
  harpsichord: { stuff: 'wood', grain: 'h', tough: 30, strings: 1 },
  torment: { stuff: 'wood', grain: 'h', tough: 30 },
  confessional: { stuff: 'wood', grain: 'v', tough: 30 },
  stalls: { stuff: 'wood', grain: 'v', tough: 30 },
  urn: { stuff: 'clay' },
  amphora: { stuff: 'clay' },
  vase: { stuff: 'clay' },
  planter: { stuff: 'clay' },
  candelabra: { stuff: 'iron' },
  lectern: { stuff: 'iron' },
  oilCans: { stuff: 'iron' },
  scales: { stuff: 'iron' },
  telescope: { stuff: 'iron' },
  fieldLamp: { stuff: 'glass' },
  candles: { stuff: 'wax' },
  bones: { stuff: 'bone' },
  headstone: { stuff: 'stone', tough: 30 },
  sacks: { stuff: 'cloth' },
  rolls: { stuff: 'cloth' },
  eggs: { stuff: 'flesh' },
  cocoon: { stuff: 'flesh' },
  roe: { stuff: 'flesh' },
  mushrooms: { stuff: 'plant' },
};

/**
 * Como cada matéria se parte: `cell` = tamanho de um caco (px²), de `few` a `many` cacos; `stretch` = quanto ele é
 * comprido no sentido do veio; `jag` = quanto a quebra serrilha
 */
const BREAKS = {
  wood: { cell: 130, few: 5, many: 14, stretch: 3.4, jag: 3 },
  clay: { cell: 90, few: 5, many: 10, stretch: 1, jag: 0.4 },
  stone: { cell: 170, few: 5, many: 12, stretch: 1.2, jag: 0.8 },
  iron: { cell: 60, few: 4, many: 9, stretch: 2.2, jag: 0 },
  glass: { cell: 34, few: 4, many: 7, stretch: 1.3, jag: 0 },
  wax: { cell: 55, few: 3, many: 7, stretch: 2, jag: 0.6 },
  bone: { cell: 60, few: 4, many: 10, stretch: 1.5, jag: 0.4 },
  cloth: { cell: 170, few: 4, many: 7, stretch: 1.3, jag: 4 },
  flesh: { cell: 130, few: 5, many: 9, stretch: 1.1, jag: 4.5 },
  plant: { cell: 60, few: 4, many: 9, stretch: 1.4, jag: 1.5 },
};
/** Matérias em que o que brilha é parte do corpo (o resto que brilha é chama de vela) */
const DIMMED = ['glass', 'flesh', 'plant'];
/** Caco menor que isto some junto com o pó */
const CRUMB = 7;

const seedOf = (text) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7) & 0xffff;
const shade = (c, k) => {
  const ch = (s) => clamp(Math.round(((c >> s) & 255) * k), 0, 255);
  return (0xff000000 | (ch(16) << 16) | (ch(8) << 8) | ch(0)) >>> 0;
};

/** De que caco é cada pixel do quadro (−1 = vazio): os pedaços soltos de um mesmo corte contam como cacos diferentes */
function crack(f, { stuff, grain = 'h' }, seed) {
  const { cell, few, many, stretch, jag } = BREAKS[stuff];
  const { w, h, px } = f;
  const inside = [];
  for (let i = 0; i < px.length; i++) if (px[i]) inside.push(i);
  const n = Math.round(clamp(inside.length / cell, few, many));
  const lean = (k) => (stuff === 'wood' ? (grain === 'v' ? Math.PI / 2 : 0) + (hash(k, 3, seed) - 0.5) * 0.5 : hash(k, 3, seed) * Math.PI);
  /** Distância de um pixel à semente, menor no sentido do veio */
  const away = (s, x, y) => {
    const [dx, dy] = [x - s.x, y - s.y];
    return Math.hypot((dx * s.c + dy * s.s) / stretch, dy * s.c - dx * s.s);
  };
  // Sementes bem espalhadas: cada nova é a mais longe das outras entre alguns pontos ao acaso
  const seeds = [];
  for (let k = 0; k < n; k++) {
    let [best, far] = [null, -1];
    for (let t = 0; t < 14; t++) {
      const i = inside[Math.floor(hash(k, t, seed + 11) * inside.length)];
      const [x, y] = [i % w, Math.floor(i / w)];
      const d = seeds.length ? Math.min(...seeds.map((s) => away(s, x, y))) : hash(t, 9, seed);
      if (d > far) [best, far] = [{ x, y }, d];
    }
    const a = lean(k);
    seeds.push({ ...best, c: Math.cos(a), s: Math.sin(a) });
  }
  const owner = new Int16Array(px.length).fill(-1);
  for (const i of inside) {
    const [x, y] = [i % w, Math.floor(i / w)];
    let near = Infinity;
    seeds.forEach((s, k) => {
      const d = away(s, x, y) + noise(x, y, 2.6, seed + k * 7) * jag;
      if (d < near) [near, owner[i]] = [d, k];
    });
  }
  // Cada parte contínua é um caco
  const piece = new Int16Array(px.length).fill(-1);
  let count = 0;
  for (const start of inside) {
    if (piece[start] >= 0) continue;
    const stack = [start];
    piece[start] = count;
    while (stack.length) {
      const i = stack.pop();
      const [x, y] = [i % w, Math.floor(i / w)];
      for (const [nx, ny] of [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
        [x - 1, y - 1],
        [x + 1, y - 1],
        [x - 1, y + 1],
        [x + 1, y + 1],
      ]) {
        const j = ny * w + nx;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || piece[j] >= 0 || owner[j] !== owner[i] || !px[j]) continue;
        piece[j] = count;
        stack.push(j);
      }
    }
    count++;
  }
  return { piece, count };
}

/** Quadro com largura e altura pares, para o giro de 90° em volta do meio cair em pixels inteiros */
function even(f) {
  const [w, h] = [f.w + (f.w & 1), f.h + (f.h & 1)];
  const out = { w, h, ox: w / 2, oy: h / 2, px: new Uint32Array(w * h), nor: new Uint32Array(w * h) };
  for (let y = 0; y < f.h; y++) for (const part of ['px', 'nor']) out[part].set(f[part].subarray(y * f.w, (y + 1) * f.w), y * w);
  return out;
}
/** O mesmo quadro girado 45° em volta do meio, pelo pixel mais próximo */
function tilted(f, flat) {
  const n = Math.ceil(Math.hypot(f.w, f.h) / 2) * 2;
  const out = { w: n, h: n, ox: 0, oy: 0, px: new Uint32Array(n * n), nor: new Uint32Array(n * n) };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const [dx, dy] = [(x + 0.5 - n / 2) * Math.SQRT1_2, (y + 0.5 - n / 2) * Math.SQRT1_2];
      const [sx, sy] = [Math.floor(dx + dy + f.w / 2), Math.floor(dy - dx + f.h / 2)];
      if (sx < 0 || sy < 0 || sx >= f.w || sy >= f.h) continue;
      const c = f.px[sy * f.w + sx];
      if (c) [out.px[y * n + x], out.nor[y * n + x]] = [c, flat];
    }
  return even(trim(out));
}

/** Sombra do objeto na parede, que o jogo põe `SHADE_AT` px para o lado e para baixo: a silhueta borrada, em poucos tons */
const SHADE = { blur: 3, tones: 4, dark: 0.62 };
export const SHADE_AT = [4, 3];
export function shadow(f) {
  const pad = SHADE.blur + 1;
  // Quem está no chão não faz sombra nele, só na parede; quem está pendurado (apoio em cima) faz inteira
  const floor = f.oy > f.h / 2 ? f.oy - SHADE_AT[1] : Infinity;
  const [w, h] = [f.w + pad * 2, f.h + pad * 2];
  const out = { w, h, ox: f.ox + pad, oy: f.oy + pad, px: new Uint32Array(w * h), nor: new Uint32Array(w * h) };
  const r = SHADE.blur;
  for (let y = 0; y < Math.min(h, floor + pad); y++)
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++) {
          const [sx, sy] = [x - pad + i, y - pad + j];
          if (sx >= 0 && sy >= 0 && sx < f.w && sy < f.h && f.px[sy * f.w + sx]) sum++;
        }
      const k = Math.round((sum / (2 * r + 1) ** 2) * SHADE.tones) / SHADE.tones;
      if (k) out.px[y * w + x] = (Math.round(k * SHADE.dark * 255) << 24) >>> 0;
    }
  return out;
}

/** As cores mais comuns do objeto, da mais clara para a mais escura (as lascas que voam) */
function tones(f, n = 4) {
  const count = new Map();
  for (const c of f.px) if (c) count.set(c & 0xffffff, (count.get(c & 0xffffff) ?? 0) + 1);
  const light = (c) => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11;
  const common = [...count].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  const picked = [];
  for (const c of common) if (picked.length < n && picked.every((p) => Math.abs(light(p) - light(c)) > 14)) picked.push(c);
  return picked.sort((a, b) => light(b) - light(a));
}

/**
 * Tudo que o jogo usa de um objeto: { stuff, tough, tones, frames, shards }. `frames` = [inteiro, sombra, cacos retos...,
 * cacos a 45°...]; `shards` = o meio de cada caco em relação ao ponto de apoio.
 */
export function shatter(whole, name, args) {
  const kind = FRAGILE[name];
  const seed = seedOf(`${name}${JSON.stringify(args)}`);
  const { piece, count } = crack(whole, kind, seed);
  const flat = normalColor(0, 0, PLANE.ground);
  const { w, h, px } = whole;
  const raw = [];
  const shards = [];
  for (let k = 0; k < count; k++) {
    let size = 0;
    const f = { w, h, ox: whole.ox, oy: whole.oy, px: new Uint32Array(w * h), nor: new Uint32Array(w * h) };
    for (let i = 0; i < px.length; i++) {
      if (piece[i] !== k) continue;
      size++;
      // A quebra: clara do lado de cima e da esquerda, escura do outro
      const [x, y] = [i % w, Math.floor(i / w)];
      const broken = (nx, ny) => nx >= 0 && ny >= 0 && nx < w && ny < h && piece[ny * w + nx] >= 0 && piece[ny * w + nx] !== k;
      const [lit, dark] = [broken(x, y - 1) || broken(x - 1, y), broken(x, y + 1) || broken(x + 1, y)];
      // O que brilhava apaga: a chama some, o vidro e a carne ficam foscos
      const spent = (whole.nor[i] & 255) === PLANE.glow;
      if (spent && !DIMMED.includes(kind.stuff)) continue;
      f.px[i] = shade(px[i], (lit ? 1.35 : dark ? 0.7 : 1) * (spent ? 0.6 : 1));
      f.nor[i] = flat;
    }
    if (size < CRUMB) continue;
    const cut = trim(f);
    const straight = even(cut);
    shards.push([straight.w / 2 - cut.ox, straight.h / 2 - cut.oy]);
    raw.push([straight, tilted(straight, flat)]);
  }
  return {
    stuff: kind.stuff,
    ...(kind.tough ? { tough: kind.tough } : {}),
    ...(kind.strings ? { strings: 1 } : {}),
    tones: tones(whole),
    frames: [whole, shadow(whole), ...raw.map(([a]) => a), ...raw.map(([, b]) => b)],
    shards,
  };
}
