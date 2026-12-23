// Paisagens das Ruínas Suspensas: o entardecer por cima das nuvens. `duskAbove` é o céu com o mar de nuvens até o
// horizonte; `flotsam`, os outros pedaços da catedral que pendem ao longe; `cloudStrip`, a faixa de nuvem que se repete e
// anda no jogo (systems/CloudSea.ts).
import { paint } from '../distance.mjs';
import { Ink } from '../ink.mjs';
import { clamp, fbm, hash, looped, noise, smooth } from '../noise.mjs';

/**
 * Banco de nuvens com a crista perto de `line`: montes redondos com gomos menores na beirada, e gomos miúdos nesses; dali
 * para baixo é cheio. `cell` = raio dos montes; `wide` = quanto são achatados (os de longe se veem quase de lado); `loop` = a
 * faixa se repete a cada w px. Devolve (x, y) => { d (px para dentro da beirada), nx, ny (para onde ela olha), deep (px abaixo
 * da crista) } ou null fora da nuvem
 */
function cumulus(w, { line, cell, seed, wide = 1, loop = false }) {
  const size = Math.max(6, cell * 0.5);
  const columns = Math.ceil(w / size);
  const grid = new Map();
  const swells = Math.max(2, Math.round(w / (cell * wide * 9)));
  /** Ondas compridas: a crista sobe e desce */
  const crest = (x) => line + (looped(seed * 0.37, ((x / w) * swells + swells) % swells, swells, seed + 3) - 0.5) * cell * 1.6;
  /** Quanto um gomo se funde no outro (px), e até onde ele ainda conta */
  const melt = 0.8 + cell * 0.034;
  const reach = (r) => r + melt * 3;
  const put = (x, y, r) => {
    const [ry, rx] = [reach(r), reach(r) * wide];
    for (let gx = Math.floor((x - rx) / size); gx <= Math.floor((x + rx) / size); gx++) {
      const cx = loop ? ((gx % columns) + columns) % columns : gx;
      for (let gy = Math.floor((y - ry) / size); gy <= Math.floor((y + ry) / size); gy++) {
        const key = cx * 4096 + gy + 1024;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push([x, y, r]);
      }
    }
  };
  const n = Math.max(2, Math.round(w / (cell * wide * 1.05)));
  for (let i = 0; i < n; i++) {
    const roll = (k) => hash(i, k, seed);
    const r = cell * (0.45 + 0.85 * roll(1) ** 1.4);
    const [x, y] = [((i + 0.5 + (roll(2) - 0.5) * 0.8) * w) / n, crest(((i + 0.5) * w) / n) + r * 0.3];
    put(x, y, r);
    for (let j = 0; j < 8; j++) {
      const at = -Math.PI * (0.02 + (0.96 * (j + roll(j + 10) * 0.9)) / 8);
      const r1 = r * (0.2 + 0.3 * roll(j + 20));
      const [x1, y1] = [x + Math.cos(at) * r * 0.9 * wide, y + Math.sin(at) * r * 0.9];
      put(x1, y1, r1);
      if (r1 > 5)
        for (let q = 0; q < 5; q++) {
          const a2 = at + (roll(j * 5 + q + 40) - 0.5) * 2.6;
          put(x1 + Math.cos(a2) * r1 * 0.88 * wide, y1 + Math.sin(a2) * r1 * 0.88, r1 * (0.22 + 0.26 * roll(j * 5 + q + 90)));
        }
    }
  }
  const out = { d: 0, nx: 0, ny: -1, deep: 0 };
  return (x, y) => {
    const deep = y - crest(x);
    const gx = Math.floor(x / size);
    const list = grid.get((loop ? ((gx % columns) + columns) % columns : gx) * 4096 + Math.floor(y / size) + 1024) ?? [];
    // União macia: os gomos recortam a beirada, mas por dentro se fundem
    const body = Math.exp(Math.min(30, (deep - cell * 0.42) / melt));
    let [sum, sx, sy] = [body, 0, -body * 0.4];
    for (const [bx, by, r] of list) {
      let dx = x - bx;
      if (loop) dx -= Math.round(dx / w) * w;
      dx /= wide;
      const dy = y - by;
      const q = Math.hypot(dx, dy) || 1;
      if (q > reach(r)) continue;
      const k = Math.exp(Math.min(30, (r - q) / melt));
      sum += k;
      sx += (k * dx) / r;
      sy += (k * dy) / r;
    }
    if (sum <= 1) return null;
    out.d = melt * Math.log(sum);
    out.nx = sx / sum;
    out.ny = sy / sum;
    out.deep = deep;
    return out;
  };
}

/**
 * Cor da nuvem no ponto `p` (cumulus): a beirada virada para a luz [lx, ly] acende num fio e se desfaz para dentro; o miolo é
 * sombra macia e, mais abaixo, bruma. `near` = 0 (longe) a 1 (perto); `blaze` = quanto o sol está perto dali (0 a 1)
 */
function shaded(p, cell, [lx, ly], near, blaze) {
  const facing = clamp((p.nx * lx + p.ny * ly) * 0.7 - p.ny * 0.5, -0.5, 1);
  const wire = Math.exp(-p.d / (1 + cell * 0.02));
  const soft = Math.exp(-p.d / (4 + cell * 0.5));
  const mist = smooth(cell * 0.4, cell * 2, p.deep);
  const up = Math.max(0, facing);
  const v = 0.41 - near * 0.18 + blaze * 0.2 + up * wire * (0.12 + 0.26 * blaze) + facing * soft * (0.24 + 0.12 * blaze) + mist * 0.07;
  return [clamp(v, 0.04, 0.97), clamp(blaze * 0.8 + up * (wire * (0.25 + blaze * 0.6) + soft * (0.1 + blaze * 0.3)))];
}

/**
 * O céu do entardecer, com o sol em `sun` = [x, y, raio] e o mar de nuvens a partir de `horizon`; `colors` = [sombra
 * violeta → lilás, brasa → ouro]
 */
export function duskAbove(w, h, colors, { horizon, sun: [sx, sy, sr] }) {
  // Do horizonte para perto: cada banco maior e menos achatado que o de trás
  const banks = [];
  for (let k = 0, line = horizon + 5, cell = 4; line < h + 60; k++) {
    const wide = 1.3 + 3.4 * Math.exp(-k * 0.3);
    banks.unshift({ line, cell, near: clamp((cell - 4) / 60), cloud: cumulus(w, { line, cell, wide, seed: 31 + k * 7 }) });
    line += 3 + cell * 0.8;
    cell *= 1.27;
  }
  /** Serra que fura as nuvens: altura na coluna `x` */
  const ridge = (x) =>
    [
      [0.1, 62, 70],
      [0.155, 34, 40],
      [0.29, 30, 46],
      [0.79, 54, 60],
      [0.84, 40, 34],
      [0.95, 30, 50],
    ].reduce((top, [at, tall, half]) => Math.max(top, tall * Math.exp(-((Math.abs(x - at * w) / half) ** 1.25)) - 9), -9) +
    (fbm(x, 3, 17, 71) - 0.5) * 15 +
    (fbm(x, 5, 5, 72) - 0.5) * 5;
  return paint(w, h, colors, 0.75, (x, y) => {
    const toSun = Math.hypot(x + 0.5 - sx, y + 0.5 - sy);
    // O rastro do sol nas nuvens abre para perto
    const trail = y > horizon ? Math.exp(-(((x - sx) / (46 + (y - horizon) * 0.62)) ** 2)) * Math.exp(-(y - horizon) / 190) : 0;
    const glow = Math.max(Math.exp(-toSun / 210), trail * 0.9);
    const light = [(sx - x) / (toSun + 1), (sy - y) / (toSun + 1)];
    for (const b of banks) {
      if (y < b.line - b.cell * 2.6) continue;
      const p = b.cloud(x, y);
      if (p) return shaded(p, b.cell, light, b.near, glow * 1.1);
    }
    const up = horizon - y;
    if (up < 60 && up < ridge(x)) {
      // Quase da cor do céu; neve nas vertentes viradas para o sol
      const slope = clamp((ridge(x + 4) - ridge(x - 4)) * (x < sx ? -0.05 : 0.05), -0.5, 1);
      const streak = noise(x * 0.9 + up * 0.5, up * 0.35, 3, 73) > 0.56 ? 0.05 : 0;
      return [0.34 + 0.13 * smooth(30, 0, up) + slope * 0.14 + streak * (0.4 + slope) + glow * 0.24, clamp(glow + Math.max(0, slope) * 0.3)];
    }
    if (toSun < sr) return [0.98 - 0.04 * smooth(-sr, sr, y - sy), 1];
    const low = Math.exp(-Math.max(0, up) / 92);
    let v = 0.14 + 0.4 * low + 0.32 * Math.exp(-toSun / 120) + 0.1 * glow;
    let heat = clamp(0.1 + 0.62 * low + 0.7 * Math.exp(-toSun / 170));
    // Fiapos altos, acesos por baixo, e flocos mais grossos perto do horizonte
    const wisp = (dy) => smooth(0.5, 0.72, fbm(x * 0.42 + (y + dy) * 0.9, (y + dy) * 2.6, 110, 13, 4)) * smooth(40, 170, up);
    const flake = (dy) => smooth(0.52, 0.66, fbm(x * 0.5, (y + dy) * 2.9, 74, 29, 4)) * smooth(250, 60, up) * smooth(8, 34, up);
    const [thin, thick] = [wisp(0), flake(0)];
    v += thin * (0.08 + 0.2 * glow) + clamp((thin - wisp(4)) * 0.26, -0.05, 0.3);
    v += thick * (0.03 + 0.1 * glow) + clamp((thick - flake(5)) * 0.4, -0.08, 0.34);
    heat += thin * 0.12 + thick * 0.1 + clamp((thick - flake(5)) * 0.8, 0, 0.5);
    // Primeiras estrelas, no alto e longe do sol
    if (up > 250 && thin < 0.05) {
      const [gx, gy] = [Math.floor(x / 13), Math.floor(y / 13)];
      if (hash(gx, gy, 5) < 0.1 && x === gx * 13 + Math.floor(hash(gx, gy, 6) * 12) && y === gy * 13 + Math.floor(hash(gx, gy, 7) * 12)) v += 0.3;
    }
    return [clamp(v, 0.03, 0.97), clamp(heat)];
  });
}

// ---------- os outros pedaços ----------
/** Ponto de luz dos pedaços: `side` = -1 a 1 na largura; o sol bate do lado `to` */
const lit = (base, to, side, rough = 0) => base + 0.1 * Math.max(0, side * to) - 0.05 * Math.max(0, -side * to) + rough;
/** O torrão de baixo: alvenaria que se desfaz numa ponta */
function clod(ink, cx, y, half, deep, base, to, seed) {
  for (let x = Math.floor(cx - half); x < cx + half; x++) {
    const u = (x + 0.5 - cx) / half;
    const step = Math.floor((x - cx + 400) / 7);
    const reach = deep * (1 - Math.abs(u) ** 1.7) * (0.72 + 0.5 * hash(step, 1, seed)) + hash(step, 2, seed) * 6;
    for (let k = 0; k < reach; k++) {
      const joint = k % 6 === 0 || (x + Math.floor(k / 6) * 5) % 11 === 0;
      ink.dot(x, y + k, lit(base, to, u, (joint ? -0.03 : 0) - 0.07 * (k / deep) + (k < 2 ? 0.1 : 0)));
    }
  }
}
/** Corrente que sobe até sair da vista (ou até `top`) */
function hawser(ink, x, y, top, tone, r = 1.5) {
  for (let yy = Math.floor(y); yy >= top; yy--) {
    const wide = (yy >> 2) % 2 ? r : r * 0.45;
    for (let dx = -Math.ceil(r); dx <= r; dx++) if (Math.abs(dx) <= wide) ink.dot(x + dx, yy, tone + (dx > 0 ? 0.03 : 0));
  }
}
/** Vão ogival de meia largura `half`: apaga o que havia */
function gap(ink, cx, base, half, tall) {
  for (let y = Math.floor(base - tall); y < base; y++) {
    const up = base - y;
    const spring = tall - half * 1.5;
    const w = up <= spring ? half : half * Math.sqrt(Math.max(0, 1 - ((up - spring) / (tall - spring)) ** 1.7));
    for (let x = Math.ceil(cx - w - 0.5); x + 0.5 < cx + w; x++) ink.dot(x, y, NaN);
  }
}
/** Trecho de nave: `bays` vãos altos, com o alto da parede quebrado */
function nave(ink, cx, y, k, base, to, seed, bays = 3) {
  const step = 44 * k;
  const half = (bays * step) / 2 + 6 * k;
  clod(ink, cx, y, half + 9 * k, 58 * k, base, to, seed);
  const top = (x) => 108 * k - 52 * k * Math.abs((x - cx) / half + 0.35 * to) ** 1.5 - hash(Math.floor(x / (6 * k)), 3, seed) * 14 * k;
  for (let x = Math.floor(cx - half); x < cx + half; x++) {
    const u = (x - cx) / half;
    for (let up = 1; up < top(x); up++) {
      const joint = up % 7 === 0 || (x + (Math.floor(up / 7) % 2) * 6 + 400) % 13 === 0;
      ink.dot(x, y - up, lit(base, to, u, joint ? -0.03 : 0));
    }
  }
  for (let i = 0; i < bays; i++) gap(ink, cx - half + 6 * k + (i + 0.5) * step, y - 12 * k, step * 0.3, 66 * k);
  // Pináculos e contrafortes entre os vãos
  for (let i = 0; i <= bays; i++) {
    const px = cx - half + 6 * k + i * step;
    const tall = Math.min(top(px) + 10 * k, 128 * k);
    if (tall < 40 * k) continue;
    ink.rect(px - 4 * k, y - tall, px + 4 * k, y, (x) => lit(base + 0.03, to, (x - px) / (4 * k)));
    ink.poly([[px - 5 * k, y - tall], [px + 5 * k, y - tall], [px, y - tall - 20 * k]], (x) => lit(base + 0.03, to, (x - px) / (4 * k)));
  }
}
/** Torre com a agulha torta de quem caiu e ficou */
function steeple(ink, cx, y, k, base, to, seed, lean = 0) {
  clod(ink, cx, y, 40 * k, 74 * k, base, to, seed);
  const at = (up) => cx + lean * up;
  for (let up = 1; up < 128 * k; up++) {
    const half = up % Math.round(40 * k) < 4 * k ? 25 * k : 22 * k;
    const ax = at(up);
    for (let x = Math.floor(ax - half); x < ax + half; x++) ink.dot(x, y - up, lit(base, to, (x - ax) / half, up % 7 === 0 ? -0.03 : 0));
  }
  for (const [up, tall] of [[52 * k, 30 * k], [92 * k, 32 * k]]) for (const dx of [-9 * k, 9 * k]) gap(ink, at(up) + dx, y - up, 4.6 * k, tall);
  for (let up = 128 * k; up < 216 * k; up++) {
    const half = 23 * k * (1 - (up - 128 * k) / (88 * k));
    const ax = at(up);
    for (let x = Math.floor(ax - half); x < ax + half; x++) ink.dot(x, y - up, lit(base + 0.02, to, (x - ax) / (half + 1), Math.floor(up) % 9 < 1 ? 0.04 : 0));
  }
  for (const dx of [-20 * k, 20 * k]) ink.poly([[at(128 * k) + dx - 4 * k, y - 126 * k], [at(128 * k) + dx + 4 * k, y - 126 * k], [at(150 * k) + dx, y - 152 * k]], base + 0.03);
}
/**
 * O que mais pende por ali: `pieces` = [forma, x, y do piso, tamanho, perto (0 a 1), opções][]; correntes até o alto e, embaixo,
 * bancos de nuvem a partir de `line`. `sun` = x do sol: de que lado cada um clareia
 */
export function flotsam(w, h, colors, { pieces, line, sun }) {
  const ink = new Ink(w, h);
  const forms = { nave, steeple };
  for (const [form, x, y, k, near, { chains = [-30, 30], ...more } = {}] of pieces) {
    const base = 0.42 - near * 0.2;
    for (const dx of chains) hawser(ink, x + dx * k, y, 0, base - 0.02, 0.8 + k * 0.9);
    forms[form](ink, x, y, k, base, x < sun ? 1 : -1, Math.round(x + y), ...Object.values(more));
  }
  const banks = [
    { line: line + 128, cell: 74, seed: 97, near: 1 },
    { line: line + 78, cell: 62, seed: 83, near: 0.9 },
    { line: line + 36, cell: 50, seed: 71, near: 0.75 },
    { line, cell: 40, seed: 61, near: 0.6 },
  ].map((b) => ({ ...b, cloud: cumulus(w, { ...b, wide: 1.2 }) }));
  return paint(w, h, colors, 0.6, (x, y) => {
    const toSun = Math.hypot(x - sun, y - line + 90);
    const glow = Math.exp(-toSun / 330);
    for (const b of banks) {
      if (y < b.line - b.cell * 2.6) continue;
      const p = b.cloud(x, y);
      if (p) return shaded(p, b.cell, [(sun - x) / (toSun + 1), (line - 90 - y) / (toSun + 1)], b.near, glow);
    }
    const s = ink.read(x, y);
    if (!s) return null;
    // A névoa quente toma o pé dos pedaços
    const haze = 0.24 * smooth(line - 210, line + 30, y);
    return [s[0] + haze * 0.8, clamp(glow * 0.5 + haze * 1.2)];
  });
}

/**
 * Faixa de nuvem que se repete de lado a lado, para andar no jogo: a crista perto de `line`, com mais bancos na frente dela até
 * embaixo
 */
export function cloudStrip(w, h, colors, { line, cell, seed = 1, near = 0.8, light = [0.5, -0.86], blaze = 0.34 }) {
  const banks = [];
  for (let at = line, r = cell, k = 0; at < h; k++) {
    banks.unshift({ line: at, cell: r, near: near + k * 0.06, cloud: cumulus(w, { line: at, cell: r, seed: seed + k * 11, wide: 1.25, loop: true }) });
    at += r * 0.95;
    r *= 1.16;
  }
  return paint(w, h, colors, 0.6, (x, y) => {
    for (const b of banks) {
      if (y < b.line - b.cell * 2.6) continue;
      const p = b.cloud(x, y);
      if (p) return shaded(p, b.cell, light, b.near, blaze);
    }
    return null;
  });
}
