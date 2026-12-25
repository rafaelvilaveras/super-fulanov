// O fim de tarde na Praia da Ressaca: a última luz do dia numa fresta entre o mar e a barriga da tempestade que chega, com as
// torres da Cidade afogada contra ela. Mais perto, os penedos de giz, a ponta do cabo e o cemitério de navios.
import { paint } from '../distance.mjs';
import { Ink } from '../ink.mjs';
import { clamp, fbm, hash, smooth } from '../noise.mjs';
import { ship } from './harbor.mjs';
import { steeple } from './sea.mjs';

/** Bancos de nuvens, de baixo para cima: altura da barriga acima do horizonte, grossura e quanto ela ainda recebe da luz */
const DECKS = [
  [58, 40, 1],
  [122, 50, 0.72],
  [206, 74, 0.46],
  [322, 130, 0.26],
];
/** Fileiras de torres da cidade: passo, tamanho, desvio */
const LANES = [
  [118, 0.74, 0],
  [86, 0.52, 57],
];
/**
 * Céu e mar: `glow` = coluna onde o sol acabou de se pôr; `city` = [de, até] as torres; `rain` = [de, até] os véus de chuva
 */
export function gloaming(w, h, colors, { horizon = 300, glow = 230, city = [1180, 1960], rain = [560, 1180] } = {}) {
  /** Barriga do banco `k` na coluna x (linha) */
  const belly = (x, k) =>
    horizon -
    DECKS[k][0] * (0.82 + 0.3 * Math.exp(-(((x - glow) / 330) ** 2))) +
    (fbm(x + k * 313, 5 + k * 50, 210, 21 + k) - 0.5) * (34 + k * 20) +
    (fbm(x, k * 9, 26, 31 + k) - 0.5) * 11;
  return paint(w, h, colors, 0.8, (x, y) => {
    const side = Math.exp(-(((x - glow) / 360) ** 2)); // perto de onde o sol se pôs
    if (y < horizon) {
      const up = horizon - y;
      // O céu limpo da fresta, mais claro rente ao mar
      const clear = Math.exp(-up / (84 + 50 * side));
      let v = 0.27 + 0.42 * clear + 0.27 * side * Math.exp(-up / 120);
      let heat = clamp(0.1 + 0.95 * side * Math.exp(-up / 190) + 0.22 * Math.exp(-up / 16));
      // Raios que saem por trás das nuvens
      const a = Math.atan2(up + 26, x - glow);
      const ray = smooth(0.5, 0.74, fbm(a * 120 + 400, 3, 9, 61, 2)) * side;
      v += ray * 0.1 * smooth(30, 120, up) * Math.exp(-up / 260);
      for (let k = DECKS.length - 1; k >= 0; k--) {
        const [, thick, lit] = DECKS[k];
        const t = belly(x, k) - y; // px acima da barriga
        if (t < 0) continue;
        // Em cima o banco se desfaz em novelos
        const top = thick * (0.55 + 0.9 * fbm(x, k * 40, 120, 41 + k)) + (fbm(x, y * 1.4, 30, 45 + k) - 0.5) * 34;
        if (t > top) continue;
        const puff = fbm(x * 0.7, y * 1.7, 38, 51 + k);
        const glowing = lit * (0.16 + 0.84 * side);
        const under = Math.exp(-t / (5 + 9 * puff)) * glowing;
        const rim = Math.exp(-((top - t) / 5)) * 0.15;
        v = 0.2 - k * 0.014 + (puff - 0.5) * 0.24 + rim + under * 0.46 + 0.09 * glowing * Math.exp(-t / 30);
        heat = clamp((under * 1.5 + 0.3 * glowing * Math.exp(-t / 26)) * (0.25 + 0.75 * side));
      }
      // Véus de chuva que descem do último banco
      const veil = smooth(rain[0], rain[0] + 160, x) * smooth(rain[1] + 120, rain[1] - 120, x) * smooth(0.42, 0.7, fbm(x + y * 0.34, 7, 54, 71));
      const deep = smooth(horizon - 150, horizon - 30, y);
      v = v * (1 - 0.42 * veil * deep) + 0.1 * veil * deep;
      heat *= 1 - 0.7 * veil * deep;
      // As torres
      for (const [step, k, shift] of LANES) {
        const n = Math.floor((x + shift) / step);
        const cx = (n + 0.5) * step - shift + (hash(n, 5, 82 + shift) - 0.5) * step * 0.5;
        if (cx < city[0] || cx > city[1]) continue;
        const roof = steeple(x + 0.5 - cx - up * (hash(n, 6, 82) - 0.5) * 0.12, n + shift + 7, k);
        if (roof < up) continue;
        v = 0.12 + (1 - k) * 0.24 + (x + 0.5 < cx ? 0.05 : 0) + 0.1 * smooth(46, 0, up);
        heat = 0.1;
      }
      // Gaivotas: dois traços em arco
      const [gx, gy] = [Math.floor(x / 97), Math.floor(y / 71)];
      if (hash(gx, gy, 91) < 0.13 && up > 40) {
        const [bx, by] = [(gx + 0.2 + 0.6 * hash(gx, gy, 92)) * 97, (gy + 0.2 + 0.6 * hash(gx, gy, 93)) * 71];
        const u = Math.abs(x - Math.round(bx));
        if (u < 5 && y === Math.round(by + Math.abs(u - 2) * 0.7 - 1)) return [0.06, 0.1];
      }
      return [clamp(v, 0.02, 0.98), heat];
    }
    // Mar: fileiras de ondas mais largas para perto, com o rastro da luz e a espuma
    const near = (y - horizon) / Math.max(1, h - horizon);
    const crest = fbm(x / (1 + near * 1.6) + fbm(x, y, 40, 31) * 14, (y - horizon) * (3.4 - near * 1.9), 5 + near * 50, 33, 2);
    const wave = smooth(0.52, 0.7, crest);
    const path = Math.exp(-(((x - glow) / (110 + near * 330)) ** 2)) * 0.9 + 0.12 * side;
    const shine = path * (0.35 + 0.65 * smooth(0.46, 0.66, crest)) * (1 - near * 0.55);
    const foam = crest > 0.72 - near * 0.05 && hash(x >> 1, y, 35) < 0.6 ? 0.06 + 0.12 * near : 0;
    return [clamp(0.21 + 0.1 * (1 - near) + wave * 0.13 + shine * 0.5 + foam + 0.14 * Math.exp(-(y - horizon) / 6), 0.02, 0.98), clamp(shine * 1.1)];
  });
}

/**
 * Penedo de giz: um pilar gasto pelo mar, com camadas deitadas. Devolve o brilho no ponto (dx, dy) a partir do pé do meio,
 * ou -1 fora dele; `hole` = [centro, meia largura, altura] do arco que o mar abriu nele
 */
function stack(dx, dy, half, tall, seed, hole = null) {
  const up = -dy;
  if (up < -26) return -1;
  const t = clamp(up / tall);
  const bed = Math.floor((up + (fbm(dx, seed, 40, 3) - 0.5) * 6) / 9); // camada
  const jut = (hash(bed, 1, seed) - 0.5) * half * 0.16;
  const crown = tall - (fbm(dx + seed * 60, 2, 34, seed) - 0.3) * 26 - Math.max(0, Math.abs(dx) / half - 0.62) * 40;
  if (up > crown) return -1;
  const wide =
    half * (1.05 - 0.26 * t + 0.16 * Math.exp(-(((up - 10) / 16) ** 2)) * -1) + jut + (fbm(up, dx > 0 ? 9 : 4, 22, seed) - 0.5) * half * 0.3;
  const u = dx / wide;
  if (Math.abs(u) > 1) return -1;
  if (hole) {
    const [hx, hw, ht] = hole;
    const q = (dx - hx) / (hw * (1 + (fbm(up, 6, 14, seed + 2) - 0.5) * 0.3));
    if (up < ht * Math.sqrt(Math.max(0, 1 - q * q))) return up > -4 ? -1 : 0.08;
  }
  // A luz rasante bate do lado esquerdo; as fendas entre as camadas ficam no escuro
  const facet = (fbm(dx * 1.3, up * 0.5, 15, seed + 5) - 0.5) * 0.18;
  const seam = hash(bed, 2, seed) < 0.5 && Math.floor(up + (fbm(dx, seed, 40, 3) - 0.5) * 6) % 9 === 0 ? -0.07 : 0;
  return clamp(0.3 - u * 0.17 + facet + seam + (crown - up < 3 ? 0.08 : 0) - 0.12 * smooth(26, 0, up), 0.05, 0.7);
}
/** Penedos: [coluna, meia largura, altura, semente, arco] */
const STACKS = [
  [36, 40, 168, 3],
  [372, 74, 150, 5, [6, 40, 92]],
  [476, 20, 96, 9],
  [596, 34, 214, 12],
  [648, 17, 82, 14],
];

/** Casco comido até as cavernas: a quilha na areia e as costelas em pé, da popa (x) à proa (x + dir · long) */
function carcass(ink, x, ground, long, { dir = 1, tone = 0.1, seed = 1, tall = 84, mast = true } = {}) {
  const at = (u) => x + dir * u * long;
  const foot = ground(at(0.5)) + 5;
  /** Altura da borda na posição `u`: o casco sobe para as pontas */
  const sheer = (u) => tall * (0.6 + 1.5 * (u - 0.46) ** 2);
  /** Ponto da caverna `u`, na altura `t` (0 a 1); as de perto (`side` 1) abrem para cá, as de longe para lá */
  const rib = (u, t, side) => [at(u) + side * (11 * Math.sin(t * 2.3) + 5), foot - t * sheer(u) - (side < 0 ? 7 * t : 0)];
  const n = Math.round(long / 21);
  for (const side of [-1, 1])
    for (let i = 0; i <= n; i++) {
      const u = 0.03 + (0.94 * i) / n;
      const cut = hash(i, side + 3, seed) < 0.24 ? 0.35 + 0.35 * hash(i, 2, seed) : 1;
      for (let k = 0; k < 8 * cut; k++)
        ink.line(...rib(u, k / 8, side), ...rib(u, (k + 1) / 8, side), 2.5 - k * 0.12, tone + (side > 0 ? 0 : 0.1) + k * 0.008, {
          end: 2.4 - k * 0.12,
        });
    }
  // Cintas do costado, partidas num ponto
  for (const [t, from, to] of [
    [0.2, 0.02, 0.98],
    [0.5, 0.02, 0.3 + 0.3 * hash(seed, 4)],
    [0.86, 0.5 + 0.2 * hash(seed, 5), 0.98],
  ])
    for (let u = from; u < to; u += 0.05) ink.line(...rib(u, t, 1), ...rib(Math.min(to, u + 0.05), t, 1), 2.6, tone + 0.03);
  ink.line(at(-0.04), foot, at(1.02), foot, 4, tone - 0.02); // quilha
  for (let k = 0; k < 8; k++) {
    // Roda de proa, em curva, e o cadaste da popa
    const stem = (t) => [at(1 + 0.16 * t * t), foot - t * tall * 1.2];
    ink.line(...stem(k / 8), ...stem((k + 1) / 8), 3.4 - k * 0.15, tone);
  }
  ink.line(at(-0.02), foot, at(-0.07), foot - tall * 0.95, 3.4, tone, { end: 2.6 });
  if (!mast) return;
  const top = [at(0.42) + dir * tall * 0.7, foot - tall * 2.2];
  ink.line(at(0.42), foot, ...top, 3, tone, { end: 1.2 });
  ink.line(top[0] - 42, top[1] + 58, top[0] + 30, top[1] + 40, 1.4, tone);
  ink.sag(...top, ...[at(1.16), foot - tall * 1.2], 16, tone + 0.08).sag(...top, at(-0.07), foot - tall * 0.95, 12, tone + 0.08);
}

/** Rampa suave de `a` para `b` entre as colunas x0 e x1 */
const slope = (x, x0, x1, a, b) => a + (b - a) * smooth(x0, x1, x);
/**
 * A costa a meia distância. `sea` = linha da água, vista da primeira praia; `cape` = chão do cabo, visto do alto do penhasco;
 * `dunes` = chão do cemitério de navios; `turns` = colunas em que uma coisa vira a outra
 */
export function skerries(w, h, colors, { sea = 512, cape = 352, dunes = 424, turns: [a, b, c, d] = [820, 1120, 1720, 1900] } = {}) {
  const ground = (x) =>
    slope(x, a, b, sea + 60, cape) * (x < c ? 1 : 0) +
    (x < c ? 0 : slope(x, c, d, cape, dunes)) +
    (fbm(x, 5, 190, 101) - 0.5) * (x < b ? 40 : 30) +
    (fbm(x, 9, 30, 102) - 0.5) * 6;
  const wrecks = new Ink(w, h);
  ship(wrecks, 156, sea + 7, 168, { seed: 21, lean: 0.24, tone: 0.13, torn: 0.9, lit: false, sunk: 10 });
  const [r0, r1] = [d + 40, w - 380];
  carcass(wrecks, r0 + 20, ground, 230, { seed: 3 });
  carcass(wrecks, r0 + 540, ground, 170, { seed: 7, dir: -1, tall: 64, mast: false });
  ship(wrecks, r0 + 610, ground(r0 + 710) + 8, 230, { seed: 5, dir: 1, lean: 0.3, tone: 0.1, torn: 0.8, lit: false, sunk: 14 });
  carcass(wrecks, r1 - 90, ground, 200, { seed: 11, tall: 74 });
  // Estacas do molhe velho, já perto da cidade
  for (let k = 0, x = w - 330, last = null; x < w; k++, x += 34 + hash(k, 1, 131) * 22) {
    const [y0, tall, lean] = [ground(x) + 6, 44 + hash(k, 2, 131) * 50, (hash(k, 3, 131) - 0.5) * 14];
    wrecks.line(x, y0, x + lean, y0 - tall, 3.2, 0.13, { end: 2.6 });
    if (last) wrecks.sag(...last, x + lean, y0 - tall + 7, 15, 0.2);
    last = [x + lean, y0 - tall + 7];
  }
  // O farol velho do cabo: uma torre sem teto e o que sobrou da casa
  const [tx, ty] = [1500, ground(1500) + 6];
  wrecks.poly(
    [
      [tx - 15, ty],
      [tx - 10, ty - 118],
      [tx + 10, ty - 124],
      [tx + 15, ty],
    ],
    (x, y) => 0.27 - (x - tx) * 0.01 + ((ty - y) % 8 < 1 ? -0.03 : 0),
  );
  wrecks.rect(tx - 13, ty - 122, tx - 4, ty - 114, 0.28).rect(tx + 3, ty - 130, tx + 12, ty - 120, 0.17);
  for (const up of [34, 74]) wrecks.rect(tx - 2, ty - up - 9, tx + 2, ty - up, 0.05);
  wrecks.poly(
    [
      [tx + 22, ty],
      [tx + 22, ty - 36],
      [tx + 44, ty - 58],
      [tx + 58, ty - 40],
      [tx + 70, ty - 44],
      [tx + 74, ty],
    ],
    (x, y) => 0.17 + ((ty - y) % 7 < 1 ? -0.03 : 0),
  );
  wrecks.rect(tx + 36, ty - 26, tx + 46, ty - 12, 0.04);

  const chalk = (x, y) => {
    for (const [cx, half, tall, seed, hole] of STACKS) {
      if (Math.abs(x - cx) > half * 1.5) continue;
      const v = stack(x + 0.5 - cx, y - sea, half, tall, seed, hole);
      if (v >= 0) return v;
    }
    return null;
  };
  return paint(w, h, colors, 0.55, (x, y) => {
    const wreck = wrecks.read(x, y);
    if (x < a) {
      const swell = sea + Math.sin(x * 0.045) * 1.6;
      if (y < swell) {
        const v = wreck?.[0] ?? chalk(x, y);
        // Borrifo na base dos penedos
        const spray = STACKS.some(([cx, half]) => Math.abs(x - cx) < half * 1.35 && y > sea - 5 - 13 * fbm(x, 3, 9, 121) && fbm(x, y, 5, 122) > 0.44);
        return spray ? 0.62 : v;
      }
      // Reflexo, quebrado pelas ondas
      const deep = y - swell;
      const wave = Math.round((fbm(x * 0.6, y * 3.4, 12, 41) - 0.5) * (4 + deep * 0.3));
      if (deep < 3 && fbm(x, y, 7, 123) > 0.42) return 0.56;
      const up = Math.round(sea - 1 - deep * 1.2 + wave);
      const seen = up > 0 ? (wrecks.read(clamp(x + wave, 0, w - 1), up)?.[0] ?? chalk(x + wave, up)) : null;
      if (seen === null || fbm(x, y * 4, 9, 43) > 0.6 || deep > 90) return null;
      return seen * (0.8 - 0.3 * smooth(0, 90, deep));
    }
    const top = ground(x);
    if (wreck && y < top + 6) return wreck[0];
    // Capim das dunas e do alto do cabo
    if (y < top) return fbm(x, 3, 4, 166) * 10 > top - y && fbm(x, 8, 60, 167) > 0.4 ? 0.2 : null;
    const down = y - top;
    // Falésia do cabo (a beirada clara e as camadas de giz), que vira duna
    const bed = Math.floor((down + (fbm(x, 4, 50, 171) - 0.5) * 12) / 13);
    const cliff = 0.42 - 0.26 * smooth(4, 110, down) + (hash(bed, 3, 172) - 0.5) * 0.07 + (fbm(x * 1.6, y * 0.4, 16, 173) - 0.5) * 0.12;
    const dune = 0.3 - 0.18 * smooth(0, 90, down) + Math.sin(down * 0.55 + fbm(x, y, 40, 174) * 9) * 0.03 + (fbm(x, y * 1.6, 18, 175) - 0.5) * 0.1;
    return cliff + (dune - cliff) * smooth(c - 130, c + 40, x) + (down < 3 ? 0.14 : 0);
  });
}
