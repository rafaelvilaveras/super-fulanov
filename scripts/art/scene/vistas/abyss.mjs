// Paisagens da Fenda. `skies`: a noite em que se chega e, na outra ponta, o dia que nasce; `brink`: a borda do mar que
// despenca, a gruta de basalto atrás do trono da Mãe e as ilhotas da praia; `trench`: a fossa, com as chaminés do fundo.
import { cylinder, joined, paint } from '../distance.mjs';
import { Ink } from '../ink.mjs';
import { clamp, fbm, hash, noise, smooth } from '../noise.mjs';
import { chainable, shoal, whale } from './deep.mjs';
import { drownedSea } from './sea.mjs';

/** Torre da cidade ao longe, já só a sombra dela: altura na coluna `dx`, ou -1 */
function ruin(dx, n) {
  const u = Math.abs(dx);
  const half = 5 + hash(n, 1, 61) * 6;
  const body = 16 + hash(n, 2, 61) * 34;
  if (u > half) return -1;
  if (hash(n, 3, 61) < 0.5) return body + (1 - u / half) * (20 + hash(n, 4, 61) * 20);
  return body - 8 * fbm(dx, n, 5, 62);
}

/**
 * Mar calmo ao amanhecer: `sun` = [x, quanto do disco já saiu da água (px), raio]; `beacon` = [x, altura] do farol, que
 * continua aceso
 */
export function dawnSea(w, h, colors, { horizon = 268, sun: [sx, out, sr], beacon: [bx, tall] }) {
  const sy = horizon - out + sr;
  return paint(w, h, colors, 0.75, (x, y) => {
    const up = horizon - y;
    const d = Math.hypot((x + 0.5 - sx) * 0.72, y + 0.5 - sy);
    const near = Math.exp(-(((x - sx) / 210) ** 2));
    if (up > 0) {
      if (Math.hypot(x + 0.5 - sx, y + 0.5 - sy) < sr) return [0.97 - 0.05 * smooth(0, sr, y - sy + sr), 1];
      // Nuvens baixas em faixas compridas, acesas por baixo; as altas, em penas
      const flow = fbm(x * 0.35 + y * 1.1, y * 3.4, 90, 7, 4);
      const low = smooth(0.5, 0.62, flow) * smooth(230, 120, up);
      const under = smooth(0.5, 0.62, fbm(x * 0.35 + (y + 5) * 1.1, (y + 5) * 3.4, 90, 7, 4));
      const plume = smooth(0.54, 0.8, fbm(x * 0.5 - y * 1.4, y * 2.2, 130, 23, 4)) * smooth(60, 200, up);
      let v = 0.2 + 0.52 * Math.exp(-up / 90) + 0.18 * near * Math.exp(-up / 150) + 0.16 * Math.exp(-d / 60);
      let heat = clamp(0.95 * Math.exp(-up / 70) * (0.35 + 0.65 * near) + 0.5 * Math.exp(-d / 80));
      v += low * (-0.12 + 0.3 * (low - under + 0.35) * (0.4 + near)) + plume * 0.14;
      heat += low * (0.3 * near - 0.1);
      // O que sobrou da cidade e o farol, contra a claridade
      for (const [step, k] of [
        [96, 0.6],
        [150, 1],
      ]) {
        const n = Math.floor(x / step);
        const cx = (n + 0.5) * step + (hash(n, 5, 63 + step) - 0.5) * step * 0.6;
        if (Math.abs(cx - sx) < 46 || Math.abs(cx - bx) < 30) continue;
        if (ruin((x + 0.5 - cx) / k, n + step) * k > up) [v, heat] = [0.2 + (1 - k) * 0.24 + 0.1 * smooth(20, 0, up), 0.25 * near];
      }
      const u = Math.abs(x + 0.5 - bx);
      if (up < tall && u < 6 - (up / tall) * 2.4) [v, heat] = [0.17 + (Math.floor(up / 11) % 2 ? 0.08 : 0) + (x < bx ? 0 : 0.05), 0.1];
      else if (up < tall + 9 && u < 5) [v, heat] = up < tall + 2 ? [0.2, 0] : [0.97, 1];
      else if (up >= tall + 9 && u < 5 - (up - tall - 9)) [v, heat] = [0.16, 0];
      else if (up < tall + 40 && up > tall - 30) v += 0.2 * Math.exp(-(((up - tall - 5) / 7) ** 2)) * Math.exp(-u / 60);
      return [v, heat];
    }
    // Água lisa: ondas compridas que refletem o céu, com a trilha do sol
    const deep = -up / (h - horizon);
    const crest = fbm(x / (2 + deep * 3), -up * (3 - deep * 1.8), 7 + deep * 40, 33, 2);
    const path = Math.exp(-(((x - sx + (fbm(x, y * 2, 18, 5) - 0.5) * 26) / (16 + deep * 170)) ** 2));
    const spark = smooth(0.5, 0.62, crest) * path;
    const v = 0.56 - 0.42 * smooth(0, 0.4, deep) + (crest - 0.5) * 0.3 + spark * 0.42 * (1 - deep * 0.6);
    return [clamp(v), clamp(0.55 * Math.exp(deep * -7) * (0.3 + near) + spark * 0.8)];
  });
}
/** A noite à esquerda e, do meio para lá, o dia que nasce (no jogo, a rocha separa os dois) */
export function skies(w, h, [night, moon, dawn, gold], { at, moon: disc, sun, beacon, horizon = 268 }) {
  return joined(drownedSea(w, h, [night, moon], { horizon, moon: disc, size: 0.9 }), dawnSea(w, h, [dawn, gold], { horizon, sun, beacon }), at, 90);
}

// ---------- meia distância ----------
/** Colunas de basalto ao longe: [sombreado, junta?] na coluna `x`, `step` px cada uma */
const shaft = (x, y, step, seed) => {
  const s = x + (fbm(x, y, 90, seed, 2) - 0.5) * 12 + 900;
  const k = Math.floor(s / step);
  const u = s / step - k;
  const cut = (y + hash(k, 1, seed) * 60) % (30 + hash(k, 2, seed) * 34) < 1;
  return [(u < 0.3 ? 0.06 : u < 0.7 ? 0 : -0.07) + (hash(k, 3, seed) - 0.5) * 0.08 - (u < 0.1 || cut ? 0.07 : 0), k];
};
/** Água que despenca do beiral na linha `y0`: quanto há dela em (x, y), 0 a 1 */
const cascade = (x, y, y0, seed) => {
  const v = y - y0;
  if (v < 0) return 0;
  const veil = smooth(0.42, 0.6, fbm(x, 3, 60, seed) + 0.1 * Math.exp(-v / 60));
  const thread = noise(x * 1.1 + fbm(x, y * 0.05, 9, seed) * 6, y * 0.035, 3, seed + 1) * 0.6 + noise(x, y * 0.09, 7, seed + 2) * 0.4;
  return veil * smooth(0.28, 0.72, thread) * (0.5 + 0.5 * Math.exp(-v / 240));
};
/**
 * O mar que acaba: a borda em ferradura na linha `rim`, as colunas por onde ele despenca (as secas ficam acima da água) e a
 * névoa que sobe. Até a coluna `x1`.
 */
function brinkAt(x, y, { rim, x1, h }) {
  if (x > x1) return null;
  const far = (X) => rim + 26 * Math.sin((X / x1) * 5.2 + 0.7) - 16 * smooth(x1 * 0.62, x1, X);
  const near = (X) => far(X) + 58 + 24 * Math.sin((X / x1) * 9 + 2);
  // Da borda de perto para a de longe: a primeira que cobre o ponto
  for (const back of [false, true]) {
    const [step, seed] = back ? [9, 71] : [15, 73];
    const [rock, k] = shaft(x, y, step, seed);
    const cx = (k + 0.5) * step - 900;
    const wet = smooth(0.36, 0.5, fbm(cx, 3, 60, back ? 75 : 78)); // onde a água passa por cima da beirada
    const line = (back ? far : near)(cx);
    const top = line + (wet > 0.35 ? (hash(k, 4, seed) - 0.5) * 4 : -3 - hash(k, 5, seed) * (back ? 12 : 20));
    const v = y - top;
    if (v < 0) {
      // A correnteza que chega à beirada, em riscos de espuma
      const flood = smooth(0.38, 0.52, fbm(x, 3, 60, 75));
      if (back && flood > 0 && v > -16 && noise(x * 0.07, y * 1.1, 3, 77) > 0.96 - 0.46 * flood - v * 0.012)
        return [0.5 + v * 0.012 + 0.2 * noise(x * 0.2, y, 2, 76), 0];
      continue;
    }
    const mist = smooth(h * 0.42, h * 0.95, y) * 0.3 + (back ? 0.16 * Math.exp(-(((y - near(x) + 26) / 22) ** 2)) : 0);
    const base = (back ? 0.17 : 0.09) + rock * (back ? 0.6 : 0.8) - 0.04 * smooth(0, 160, v) + (wet <= 0.35 && v < 2 ? 0.16 : 0);
    const fall = cascade(x, y, top, back ? 75 : 78) * smooth(0.2, 0.5, wet);
    // A lâmina que dobra na beirada, antes de se rasgar em fios
    const sheet = wet > 0.35 ? wet * smooth(9, 3, v) * (0.8 + 0.2 * noise(x, y * 0.4, 5, 3)) : 0;
    const water = Math.max(fall * (back ? 0.62 : 0.58) + 0.1 * wet * Math.exp(-v / 20), sheet * (back ? 0.86 : 0.8));
    return [clamp(Math.max(base * (1 - fall), 0) + water + mist * (0.6 + 0.6 * fbm(x, y * 0.7, 70, 79)), 0.03, 0.94), 0];
  }
  return null;
}

/** Gruta de colunas: quantos arcos de pedra, um atrás do outro, até a boca, e o passo entre eles (na distância, em log) */
const ARCHES = 10;
const APART = 0.15;
const COLUMN = 21;
/**
 * Um dos arcos, à distância `z`: o tom da pedra em (px, up = altura acima dos olhos), medidos em px à distância 1; null no
 * vão. As colunas do teto pendem em comprimentos diferentes, algumas com os fios acesos dos vermes da gruta.
 */
function archway(px, up, k, z, { half, roof, floor }) {
  const s = px / COLUMN + k * 0.37;
  const j = Math.floor(s);
  const f = s - j;
  const cx = (j + 0.5 - k * 0.37) * COLUMN;
  const u = Math.abs(cx) / (half * (1 + 0.2 * (hash(k, cx > 0 ? 2 : 3, 81) - 0.5)));
  const tip = u < 1 ? roof * Math.sqrt(1 - u * u) * (0.78 + 0.36 * hash(j, k, 82)) : -1e3;
  const stub = u < 1 ? 74 * smooth(0.62, 1, u) * hash(j, k, 83) - floor : 1e3;
  if (up < tip && up > stub) {
    const long = hash(j, k, 87) < 0.5 ? 8 + hash(j, k, 88) * 34 : 0;
    const strand = Math.abs(px - cx - (hash(j, k, 89) - 0.5) * 9) < z * 0.5;
    return strand && tip - up < long && (tip - up) % (z * 3) < z ? 0.62 + 0.3 * (1 - (tip - up) / long) : null;
  }
  const inward = cx > 0 ? 1 - f : f; // a face que olha para a boca
  const joint = f * COLUMN < z || (up + 900 + hash(j, k, 84) * 90) % (38 + hash(j, k, 85) * 44) < z;
  const edge = up >= tip && u < 1 ? up - tip : up <= stub && u < 1 ? stub - up : (u - 1) * half; // px até o vão
  const haze = 1 - Math.exp(-(z - 0.7) * 0.34);
  const shade = (inward > 0.62 ? 0.08 : inward > 0.3 ? 0.015 : -0.05) + (hash(j, k, 86) - 0.5) * 0.05 - (joint ? 0.07 : 0);
  return 0.05 + haze * 0.4 + shade * (0.55 + haze) + 0.07 * Math.exp(-edge / 6) - 0.05 * smooth(8, 46, edge);
}
/**
 * A gruta em perspectiva, alagada, com a boca clara no fundo: `vx`, `vy` = onde as linhas se encontram; `half`, `roof` e
 * `floor` = o vão a uma distância 1 (px)
 */
function nave(x, y, hall) {
  const [dx, dy] = [x + 0.5 - hall.vx, y + 0.5 - hall.vy];
  const glow = 0.36 * Math.exp(-((Math.hypot(dx * 1.1, dy) / 92) ** 1.1));
  /** O que se vê na direção `side`, com a altura `rise(z)`, a partir da distância `from` */
  const seen = (side, rise, from) => {
    for (let k = 0; k < ARCHES; k++) {
      const z = Math.exp(k * APART);
      if (z < from) continue;
      const tone = archway(side * z, rise(z), k, z, hall);
      if (tone !== null) return tone + glow;
    }
    return 0.95 - 0.12 * smooth(20, -4, rise(1));
  };
  const water = dy > 0 ? hall.floor / dy : 99;
  if (water > Math.exp((ARCHES - 1) * APART)) return [seen(dx, (z) => -dy * z, 0), 0];
  // Pedra na frente da água, ou a água, que espelha a gruta em riscos
  for (let k = 0; k < ARCHES && Math.exp(k * APART) <= water; k++) {
    const z = Math.exp(k * APART);
    const tone = archway(dx * z, -dy * z, k, z, hall);
    if (tone !== null) return [tone + glow, 0];
  }
  const wave = noise(x * 0.14, y * 1.5, 3, 83) - 0.5;
  const mirror = seen(dx + wave * (4 + dy * 0.14), (z) => dy * z - 2 * hall.floor + wave * 22, water);
  const path = Math.exp(-((dx / (16 + dy * 0.36)) ** 2)) * smooth(0.4, 0.62, noise(x * 0.09, y * 0.9, 3, 84));
  return [clamp(0.05 + mirror * 0.62 + wave * (0.05 + 0.1 / water) + path * 0.5 * Math.exp(-dy / 150)), 0];
}
/** Ilhota de basalto: altura (px acima da água) na coluna `x`, em degraus, ou 0 */
const islet = (x, cx, half, tall, seed) => {
  const k = Math.floor((x + 900) / 7);
  const u = Math.abs(k * 7 - 896.5 - cx) / half;
  return u >= 1 ? 0 : tall * (1 - u ** 1.7) * (0.62 + 0.5 * hash(k, 4, seed));
};
/**
 * `rim` = linha em que o mar despenca (até a coluna `x1`); `cave` = a gruta, vista entre as linhas e colunas de `cave.box`;
 * `isles` = [x, meia largura, altura, linha d'água] das ilhotas
 */
export function brink(w, h, colors, { rim, x1, cave, isles }) {
  return paint(w, h, colors, 0.6, (x, y) => {
    const [bx0, by0, bx1, by1] = cave.box;
    if (x >= bx0 && x < bx1 && y >= by0 && y < by1) return nave(x, y, cave);
    if (x < x1) return brinkAt(x, y, { rim, x1, h });
    let hit = null;
    isles.forEach(([cx, half, tall, line], i) => {
      const up = line - y;
      const top = islet(x, cx, half, tall, i);
      if (up >= 0 && up < top) {
        const [rock] = shaft(x, y, 7, 90 + i);
        const rim = top - up < 2.4 ? 0.3 : 0;
        hit = [0.2 + rock + rim * (x < cx ? 0.6 : 1) + 0.06 * smooth(30, 0, up), rim ? 0.8 : 0.16];
      } else if (up < 0 && up > -26 && Math.abs(x - cx) < half * 1.25) {
        // Espuma ao pé e o reflexo escuro
        const foam = up > -5 && noise(x, y * 2, 6, 95 + i) > 0.42;
        if (foam) hit = [0.78, 0.5];
        else if (islet(x, cx, half, tall, i) * 0.5 > -up && noise(x * 0.2, y, 2, 96) > 0.36) hit = [0.22, 0.2];
      }
    });
    return hit;
  });
}

// ---------- fossa ----------
/** Chaminé de fumaça negra: tubos tortos que soltam uma coluna de fuligem, com a boca em brasa */
function smoker(ink, plume, x, base, tall, seed, tone) {
  const n = 2 + Math.floor(hash(seed, 1) * 3);
  for (let i = 0; i < n; i++) {
    const cx = x + (i - (n - 1) / 2) * 13 + (hash(seed, i, 2) - 0.5) * 6;
    const up = tall * (0.5 + 0.5 * hash(seed, i, 3));
    for (let k = 0; k < up; k++) {
      const y = base - k;
      const wide = (4 + 7 * (1 - k / up) ** 1.6 + 2 * (fbm(k, i, 8, seed) - 0.5) * 3) * (0.7 + tall / 260);
      const mid = cx + Math.sin(k * 0.05 + i) * 3;
      for (let q = -wide; q <= wide; q++) {
        const vein = fbm(mid + q, y, 7, seed + i) > 0.66 - 0.1 * (k / up);
        ink.dot(mid + q, y, vein ? 0.5 : tone + 0.05 - (q / wide) * 0.06, vein ? 1 : 0.35 * (k / up));
      }
      if (up - k < 4) for (let q = -wide * 0.7; q <= wide * 0.7; q++) ink.dot(mid + q, y, 0.86, 1);
    }
    plume.push([cx + Math.sin(up * 0.05 + i) * 3, base - up, 7 + tall * 0.05, seed + i]);
  }
}
/** Serpente enorme e mansa ao longe: um corpo em curvas com uma fila de luzes e a crina */
function serpent(ink, x, y, long, dir, tone) {
  const at = (t) => [x + dir * t * long, y + Math.sin(t * 9 + 1) * long * 0.07 * (0.3 + t) - Math.sin(t * 3) * long * 0.06];
  for (let i = 0; i <= long * 1.4; i++) {
    const t = i / (long * 1.4);
    const [cx, cy] = at(t);
    const r = long * 0.026 * (1 - t) ** 0.6 * smooth(-0.02, 0.05, t) + 0.8;
    for (let q = -r; q <= r; q += 0.7) ink.dot(cx, cy + q, tone - (q / r) * 0.05);
    if (i % 3 === 0 && t < 0.86) ink.line(cx, cy - r, cx + dir * 5, cy - r - 6 * (1 - t) - 2, 0.5, tone + 0.05);
  }
  for (let t = 0.05; t < 0.97; t += 0.035) {
    const [cx, cy] = at(t);
    ink.rect(cx, cy + long * 0.008 * (1 - t), cx + 2, cy + long * 0.008 * (1 - t) + 2 - t, 0.96);
  }
  const [hx, hy] = at(0);
  ink.poly(
    [
      [hx + dir * 4, hy - long * 0.026],
      [hx - dir * long * 0.07, hy + long * 0.004],
      [hx - dir * long * 0.06, hy + long * 0.02],
      [hx + dir * 4, hy + long * 0.03],
    ],
    tone,
  );
  ink.rect(hx - dir * 6 - 1, hy - 3, hx - dir * 6 + 2, hy, 0.98);
}
/** Água-viva pequena e acesa */
function lantern(ink, x, y, r, seed) {
  ink.oval(x, y, r, r * 0.8, (px, py) => (py > y + r * 0.2 ? null : 0.5 + 0.3 * ((y - py) / r)));
  for (let k = -2; k <= 2; k++)
    for (let j = 0; j < r * (2.4 + hash(k, seed)); j++)
      ink.dot(x + (k * r) / 2.6 + Math.sin(j * 0.3 + k + seed) * 1.4, y + r * 0.2 + j, 0.42 - j * 0.012);
}
/**
 * A fossa: paredões de colunas que se fecham, o fundo com chaminés acesas, navios que ela engoliu e o que mora ali.
 * `vents` = [x (0 a 1), altura, plano]; `beasts` = { serpents, whales }: [x, y (0 a 1), comprimento, sentido][]; `bright` =
 * luz perto da superfície; `floor(x)` = linha do fundo.
 */
export function trench(w, h, colors, { seed = 1, floor, vents = [], serpents = [], whales = [], bright = 0.3 } = {}) {
  const plumes = [];
  const planes = [0.3, 0.21, 0.13].map((tone, i) => {
    const ink = chainable(new Ink(w, h));
    if (i === 1) for (const [x, y, long, dir] of whales) whale(ink, x * w, y * h, long, dir, 0.13);
    if (i === 1) for (const [x, y, long, dir] of serpents) serpent(ink, x * w, y * h, long, dir, 0.2);
    const size = 0.6 + i * 0.32;
    // Pilares e paredões: grupos de colunas quebradas em degraus, com vãos largos entre eles
    ink.rect(0, 0, w, h, (x, y, had) => {
      const step = 9 + i * 6;
      const k = Math.floor((x + fbm(x, y, 120, seed + i, 2) * 26) / step);
      const crowd = fbm(k * step, i * 50, 210 * size, seed + 5 + i);
      const up = h * (0.08 + 0.95 * smooth(0.5, 0.75, crowd)) * (0.86 + 0.2 * hash(k, i, seed + 6));
      const line = floor(x) - 34 + i * 20 - (fbm(x, i, 70, seed + i) - 0.5) * 30;
      if (y > line) return tone - 0.03 + (fbm(x, y, 15, seed) - 0.5) * 0.05;
      if (line - y > up) return Number.isNaN(had) ? null : had;
      const [rock] = shaft(x, y, step, seed + i * 7);
      return tone + rock * 0.55 + (up - (line - y) < 2 ? 0.07 : 0);
    });
    vents.forEach(([x, tall, plane], k) => plane === i && smoker(ink, plumes, x * w, floor(x * w) - 30 + i * 20, tall, seed + k * 9, tone));
    return ink;
  });
  const near = chainable(new Ink(w, h));
  for (let k = 0; k < w / 190; k++)
    shoal(near, hash(k, 1, seed + 50) * w, h * (0.12 + hash(k, 2, seed + 50) * 0.4), 12 + Math.floor(hash(k, 3, seed) * 14), k + seed, 0.34);
  for (let k = 0; k < w / 74; k++)
    lantern(near, hash(k, 1, seed + 60) * w, h * (0.2 + hash(k, 2, seed + 60) * 0.55), 2.4 + hash(k, 3, seed + 60) * 4, k);
  return paint(w, h, colors, 0.8, (x, y) => {
    const v = y / h;
    const light = Math.exp(-v * 2.6);
    const ray = smooth(0.5, 0.82, noise(x + y * 0.36, 1, 40, seed + 70) * 0.65 + noise(x + y * 0.36, 2, 12, seed + 71) * 0.35) * Math.exp(-v * 3.4);
    let out = 0.12 + bright * light + ray * 0.14 + (fbm(x, y * 1.6, 90, seed + 72) - 0.5) * 0.1;
    let heat = 0;
    // Brasa e fuligem das chaminés: o clarão embaixo, a coluna de fumaça que se abre
    let [ember, soot] = [0, 0];
    for (const [px, py, r, id] of plumes) {
      const [dx, dy] = [x - px, py - y];
      if (Math.abs(dx) > 130 || dy < -70) continue;
      ember = Math.max(ember, Math.exp(-Math.hypot(dx, dy * 0.8) / 30));
      if (dy < 0) continue;
      const wide = r * (0.6 + dy * 0.034) + 3;
      const sway = Math.sin(dy * 0.02 + id) * dy * 0.09 + (fbm(x, y + 900, 26, id) - 0.5) * wide * 1.6;
      const u = Math.abs(dx - sway) / wide;
      if (u < 1) soot = Math.max(soot, (1 - u ** 2) * (0.4 + 0.6 * smooth(0.36, 0.62, fbm(x, y * 0.8, 15, id + 3))) * Math.exp(-dy / 250));
    }
    planes.forEach((ink, i) => {
      if (i === 1) out = out * (1 - soot * 0.7) + soot * (0.16 + 0.4 * ember);
      const hit = ink.read(x, y);
      if (!hit) return;
      const veil = [0.6, 0.34, 0.1][i];
      const own = hit[1] > 0.6 || hit[0] > 0.8;
      out = own ? hit[0] : out * veil + (hit[0] + 0.12 * light * (1 - i * 0.2) + ray * 0.08) * (1 - veil);
      heat = own ? hit[1] : heat * veil + hit[1] * 0.5;
    });
    out += ember ** 1.6 * 0.34;
    heat = Math.max(heat, smooth(0.16, 0.9, ember));
    const front = near.read(x, y);
    if (front) [out, heat] = [Math.max(out, front[0]), 0];
    // Pontos de luz que descem com a neve do mar
    if (hash(x, y, seed + 80) < 0.0011) [out, heat] = [0.6 + hash(x, y, 81) * 0.36, 0];
    if (y < 3) out += 0.1;
    return [clamp(out, 0.02, 0.98), heat];
  });
}
