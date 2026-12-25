// O céu do eclipse, o mesmo da tela de título, visto do Campo Santo: o sol negro com a coroa de fogo, nuvens com a barriga em
// brasa, a serra e, em cima dela, os lugares por onde a campanha passa (a fortaleza, a catedral, a abadia). Mais perto, o
// morro do cemitério.
import { distant, paint } from '../distance.mjs';
import { clamp, fbm, hash, smooth } from '../noise.mjs';
import { abbey, branches } from './night.mjs';

/** Torres da cidade: centro, meia largura, altura do corpo e da ponta (0 = ameias) */
const TOWERS = [
  // Fortaleza
  [-214, 13, 62, 0],
  [-172, 9, 88, 26],
  [-128, 17, 74, 0],
  [-92, 7, 104, 34],
  // Catedral: duas torres na frente, a flecha do cruzeiro e o zimbório
  [18, 13, 118, 64],
  [62, 13, 112, 60],
  [128, 6, 92, 104],
  [176, 10, 70, 30],
];
/** Muros entre elas: de, até, altura */
const WALLS = [
  [-236, -84, 44],
  [-84, 8, 30],
  [30, 50, 84],
  [70, 196, 58],
];
/** A cidade no alto da serra, contra a luz: brilho no ponto (dx, dy) a partir do pé do meio dela; -1 = fora; 1 = janela acesa */
function citadel(dx, dy) {
  const up = -dy;
  if (up < 0) return -1;
  for (const [cx, half, body, spire] of TOWERS) {
    const u = Math.abs(dx + 0.5 - cx);
    const ledge = up > body - 7 && up < body - 2 ? 1.6 : 0;
    const inside =
      up < body
        ? u < half + ledge
        : spire
          ? up < body + spire && u < half * (1 - (up - body) / spire) + 0.5
          : up < body + 5 && u < half + 1.6 && (dx + 700) % 6 < 3;
    if (!inside) continue;
    const slit = Math.abs(u - half * 0.45) < 1 && (up + cx * 3 + 900) % 23 > 15 && up < body - 10 && up > 16;
    if (slit) return hash(cx, Math.floor((up + 900) / 23), 3) < 0.4 ? 1 : 0.03;
    return 0.13 - (0.09 * (dx - cx + half)) / (2 * half); // a luz do eclipse bate do lado esquerdo
  }
  for (const [a, b, tall] of WALLS) {
    if (dx < a || dx >= b) continue;
    const gable = a === 70 ? tall - Math.abs(((dx + 700) % 21) - 10) * 0.5 : tall; // a nave, com os contrafortes
    if (up < gable || (a < 0 && up < tall + 4 && (dx + 700) % 7 < 4)) {
      if (a === 30 && Math.hypot(dx - 40, up - 62) < 7.4)
        return Math.abs(Math.sin(Math.atan2(up - 62, dx - 40) * 4)) < 0.3 || Math.abs(Math.hypot(dx - 40, up - 62) - 3.6) < 0.7 ? 0.06 : 1; // a rosácea
      const pane = a === 70 && (dx + 700) % 21 > 8 && (dx + 700) % 21 < 12 && up > 20 && up < 44;
      if (pane) return hash(Math.floor((dx + 700) / 21), 5) < 0.5 ? 1 : 0.03;
      return 0.075 + (up > gable - 2 ? 0.05 : 0);
    }
  }
  return -1;
}

/**
 * Céu: `sun` = [x, y, raio] do sol negro; a serra começa em `horizon`; `city` e `abbeyAt` = colunas da cidade e da abadia
 */
export function eclipsedSky(w, h, colors, { sun: [sx, sy, sr], horizon = 318, city = 900, abbeyAt = 1500 }) {
  const ridge = (x, k) =>
    horizon + k * 30 + (fbm(x, k * 50, 170 - k * 24, 81 + k) - 0.5) * (104 - k * 16) - (k === 1 ? 26 * Math.exp(-(((x - city) / 270) ** 2)) : 0);
  const [cityFoot, abbeyFoot] = [city, abbeyAt].map((x) => Math.round(ridge(x, 1)) - 4);
  return paint(w, h, colors, 0.8, (x, y) => {
    const [dx, dy] = [x + 0.5 - sx, y + 0.5 - sy];
    const d = Math.hypot(dx, dy);
    if (d < sr) return d > sr - 1.7 ? [0.95, 1] : [0.03 + 0.05 * smooth(sr - 13, sr, d), 0.4]; // o disco, com o fio de fogo
    // Coroa: o clarão junto do disco, as línguas compridas e o halo largo
    const out = d - sr;
    const [ax, ay] = [dx / d, dy / d];
    const flare = 0.5 + 1.05 * fbm(ax * 90 + 300, ay * 90 + 300, 44, 5, 2);
    const streak = fbm(ax * 300 + 700, ay * 300 + 700, 34, 7, 2);
    const crown = Math.exp(-out / (10 * flare)) * 0.62 + smooth(0.52, 0.8, streak) * Math.exp(-out / 46) * 0.36;
    const halo = Math.exp(-out / 74) * 0.27 + Math.exp(-out / 300) * 0.16;
    const low = smooth(-60, horizon + 30, y);
    const dusk = Math.exp(-(((y - horizon - 6) / 82) ** 2)) * (0.27 + 0.17 * Math.exp(-(((x - sx) / 560) ** 2)));
    let v = 0.1 + 0.16 * low + crown + halo + dusk;
    let heat = clamp(crown * 1.5 + halo * 1.7 + dusk * 1.5);
    // Nuvens compridas: escuras por cima, com a barriga acesa do lado do sol
    const warp = fbm(x, y, 80, 13) * 60;
    const body = (yy) => fbm(x * 0.62 + warp, yy * 3 + warp * 0.6, 150, 11, 4);
    const cloud = body(y);
    const thick = smooth(0.5, 0.7, cloud) * smooth(horizon + 30, horizon - 50, y);
    if (thick > 0) {
      const towards = Math.sign(sy - y) || 1;
      const rim = clamp((cloud - body(y + towards * 5)) * 9); // a borda virada para o sol
      const near = Math.exp(-out / 230);
      v = v * (1 - 0.58 * thick) + thick * 0.05 + rim * thick * (0.2 + 0.52 * near);
      heat = clamp(heat * (1 - thick * 0.35) + rim * (0.35 + 0.65 * near));
    } else if (v < 0.2) {
      const [gx, gy] = [Math.floor(x / 13), Math.floor(y / 13)];
      const star = hash(gx, gy, 15);
      if (star < 0.1 && x === gx * 13 + Math.floor(hash(gx, gy, 16) * 12) && y === gy * 13 + Math.floor(hash(gx, gy, 17) * 12))
        return [0.5 + star * 3, 0.45];
    }
    // Serra em três planos, com a névoa vermelha nos vales
    for (let k = 0; k <= 2; k++) {
      const top = ridge(x, k);
      if (k === 1) {
        const c = citadel(x - city, y - cityFoot);
        const a = c < 0 ? abbey(x - abbeyAt, y - abbeyFoot) : -1;
        const lit = c >= 1 || a > 0.7;
        if (lit) return [0.72, 1];
        if (c >= 0) return [c + 0.15 * smooth(-60, 6, y - cityFoot), 0.3];
        if (a >= 0) return [a * 0.5 + 0.13 * smooth(-40, 0, y - abbeyFoot), 0.3];
      }
      if (y < top) continue;
      const deep = y - top;
      const glow = Math.exp(-(((x - sx) / 520) ** 2));
      const pines = k === 2 && fbm(x, 3, 5, 91) * 9 > deep;
      v =
        0.2 -
        k * 0.05 +
        (0.1 + 0.16 * glow) * smooth(0, 80, deep) * (0.6 + 0.4 * fbm(x, y * 2, 60, 93)) +
        (deep < 1.7 ? 0.1 + 0.22 * glow : 0) -
        (pines ? 0.04 : 0);
      heat = 0.25 + 0.5 * glow * (deep < 2 ? 1 : 0.6);
    }
    return [clamp(v, 0.02, 0.98), clamp(heat)];
  });
}

/** Peças do morro: objeto, tamanho e quanto ele aparece */
const STONES = [
  [['headstone', ['round', 1], 1.1], 0.34],
  [['headstone', ['cross', 2], 1.3], 0.3],
  [['headstone', ['slab', 3], 1.1], 0.12],
  [['angel', [2], 0.95], 0.1],
  [['headstone', ['obelisk', 4], 1.35], 0.14],
];
/** Capela sem telhado, ao longe: brilho no ponto (dx, dy) a partir do pé do meio; -1 = fora (ou pelo vão das janelas) */
function shell(dx, dy, seed) {
  const [u, up] = [dx, -dy];
  if (up < 0 || Math.abs(u) > 74) return -1;
  const broken = (fbm(u + seed * 90, 3, 22, seed) - 0.5) * 22;
  const gable = 124 - Math.abs(u) * 1.02 + broken * 0.5 - (u > 22 ? 34 : 0);
  if (up > Math.max(gable, 46 + broken)) return -1;
  // Vão ogival do meio e duas frestas
  const vault = (cx, half, spring, rise) =>
    Math.abs(u - cx) < half && up > 16 && (up < spring || Math.hypot((u - cx) / half, (up - spring) / rise) < 1);
  if (vault(0, 17, 60, 30) && !(Math.abs(u) < 1.4 || Math.abs(up - 58) < 1.2)) return -1;
  if (vault(-46, 6, 42, 14) || vault(46, 6, 42, 14)) return -1;
  const course = up % 11 < 1 ? -0.03 : 0;
  return 0.13 - u * 0.0007 + course + (up > gable - 2 ? 0.1 : 0);
}
/**
 * O morro do cemitério, a meia distância: lápides, anjos, gradil, árvores mortas e o que sobrou de duas capelas; `base` =
 * linha do chão, `chapels` = colunas das capelas, `bare` = trecho sem nada alto (o sol aparece inteiro ali na primeira vista)
 */
export function hillside(w, h, colors, { base = 366, chapels = [], bare = [0, 0] } = {}) {
  const ground = (x) => base + (fbm(x, 5, 230, 161) - 0.5) * 66 + (fbm(x, 9, 36, 162) - 0.5) * 7;
  const shapes = STONES.map(([args]) => distant(...args));
  const near = [
    ['round', 5],
    ['cross', 6],
    ['slab', 7],
    ['cross', 8],
    ['obelisk', 9],
  ].map((args) => distant('headstone', args, 1.7));
  const pick = (r) => {
    let k = 0;
    while (k < STONES.length - 1 && (r -= STONES[k][1]) > 0) k++;
    return shapes[k];
  };
  const trees = [];
  const shown = (x) => x > bare[0] && x < bare[1];
  for (let x = 90, i = 0; x < w; x += 230 + hash(i, 2, 163) * 170, i++) if (!shown(x)) trees.push([x, ground(x) + 4, 92 + hash(i, 3, 163) * 58]);
  const limbs = branches(w, h, trees);
  const feet = chapels.map((x) => Math.round(ground(x)) + 5);
  const [STEP, NEAR] = [43, 71];
  const lower = (x) => ground(x) * 0.35 + base * 0.65 + 62 + (fbm(x, 21, 120, 171) - 0.5) * 34;
  return paint(w, h, colors, 0.55, (x, y) => {
    const limb = limbs[y * w + x];
    let v = limb ? 0.1 + limb * 0.24 : null;
    chapels.forEach((cx, i) => {
      if (v !== null) return;
      const s = shell(x - cx, y - feet[i], i + 3);
      if (s >= 0) v = s;
    });
    const k = Math.floor(x / STEP);
    if (hash(k, 4, 164) < 0.7) {
      const cx = Math.round((k + 0.3 + 0.4 * hash(k, 5, 164)) * STEP);
      const s = shown(cx) ? -1 : pick(hash(k, 6, 164))(x - cx, y - Math.round(ground(cx)) - 3);
      if (s >= 0) v = 0.08 + s * 0.52;
    }
    const top = ground(x);
    if (v === null && fbm(x, 11, 260, 165) > 0.54 && y > top - 27) {
      const u = x % 8;
      if (u < 1.2 || Math.abs(y - top + 21) < 1 || Math.abs(y - top + 7) < 1) v = 0.14; // gradil
    }
    if (v === null && fbm(x, 3, 4, 166) * 8 > top - y && y < top) v = 0.2; // capim
    if (y >= top) {
      const mist = smooth(0.38, 0.7, fbm(x * 0.6, y * 2.2, 90, 169)) * Math.exp(-(((y - top - 36) / 22) ** 2));
      v = 0.2 - 0.1 * smooth(0, 60, y - top) + (y - top < 2 ? 0.16 : 0) + (fbm(x, y * 1.4, 14, 167) - 0.5) * 0.1 + mist * 0.26;
    }
    // A fila de perto
    const row = lower(x);
    const n = Math.floor(x / NEAR);
    if (hash(n, 14, 164) < 0.8) {
      const cx = Math.round((n + 0.28 + 0.44 * hash(n, 15, 164)) * NEAR);
      const s = near[Math.floor(hash(n, 16, 164) * near.length)](x - cx, y - Math.round(lower(cx)) - 3);
      if (s >= 0) return 0.05 + s * 0.4;
    }
    if (y < row && fbm(x, 7, 4, 172) * 10 > row - y) v = 0.13;
    if (y >= row) return 0.11 - 0.07 * smooth(0, 70, y - row) + (y - row < 2 ? 0.1 : 0) + (fbm(x, y * 1.4, 12, 173) - 0.5) * 0.08;
    if (v === null) return null;
    return v + 0.14 * smooth(top - 70, top + 20, y) * fbm(x, y * 2, 70, 168);
  });
}
