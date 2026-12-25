// Paisagens da noite, vistas do claustro: o céu com a lua cheia, a serra e a abadia ao longe; mais perto, o cemitério.
import { distant, paint } from '../distance.mjs';
import { clamp, fbm, hash, smooth } from '../noise.mjs';

/** Abadia ao longe: brilho no ponto (dx, dy) a partir do pé do meio dela, ou -1 fora */
export function abbey(dx, dy) {
  const up = -dy;
  if (up < 0) return -1;
  /** Torre com agulha: centro, meia largura, altura do corpo e da ponta */
  const tower = (cx, half, body, spire) => {
    const u = Math.abs(dx - cx);
    if (up < body) return u < half + (up % 26 < 2 ? 1 : 0);
    return up < body + spire && u < half * (1 - (up - body) / spire) + 0.4;
  };
  const lit = (cx, half) => 0.3 - (0.16 * (dx - cx + half)) / (2 * half); // a lua bate de um lado
  if (tower(-64, 9, 92, 52)) return Math.abs(dx + 64) < 1.6 && up > 58 && up < 80 ? 0.06 : lit(-64, 9);
  if (tower(-38, 9, 92, 52)) return Math.abs(dx + 38) < 1.6 && up > 58 && up < 80 ? 0.06 : lit(-38, 9);
  if (Math.abs(dx + 51) < 6 && up < 78) return Math.hypot(dx + 51, up - 62) < 4.6 ? 0.85 : 0.22; // rosácea acesa entre as torres
  if (tower(34, 4, 78, 66)) return lit(34, 4);
  // Nave: telhado inclinado, contrafortes e arcobotantes
  const roof = 60 - Math.abs(dx - 22) * 0.06;
  if (dx > -30 && dx < 96 && up < roof) {
    if (up > 44) return 0.24 + ((dx + up * 0.6 + 400) % 7 < 1 ? 0.03 : 0);
    const bay = (dx + 300) % 14;
    if (bay > 5 && bay < 9 && up > 14 && up < 36) return hash(Math.floor((dx + 300) / 14), 3) < 0.16 ? 0.8 : 0.07;
    return bay < 3 ? 0.26 : 0.17;
  }
  const arc = 30 - (dx - 96) * 0.9 - ((dx - 96) / 16) ** 2 * 3;
  if (dx >= 96 && dx < 124 && (Math.abs(up - arc) < 1.6 || (dx > 118 && up < 26))) return 0.2;
  return -1;
}

/** Céu da noite: \`moon\` = [x, y, raio]; a serra começa em \`horizon\` */
export function moonlitSky(w, h, colors, { moon: [mx, my, mr], horizon = 318 }) {
  const ridge = (x, k) => horizon + k * 30 + (fbm(x, k * 50, 150 - k * 22, 21 + k) - 0.5) * (96 - k * 12);
  const site = mx + 176; // a abadia fica num morro ao lado da lua
  const hill = Math.round(ridge(site, 1)) - 6;
  return paint(w, h, colors, 0.75, (x, y) => {
    const d = Math.hypot(x + 0.5 - mx, y + 0.5 - my);
    if (d < mr) {
      // Lua: mares escuros e a borda um pouco mais apagada
      const seas = smooth(0.52, 0.68, fbm(x + 40, y, 21, 9)) * 0.2 + smooth(0.6, 0.7, fbm(x, y, 8, 10)) * 0.07;
      return [0.98 - seas - 0.16 * (d / mr) ** 4, 1];
    }
    const halo = Math.exp(-(((d - mr) / 74) ** 2)) * 0.34 + Math.exp(-(d - mr) / 190) * 0.2;
    let v = 0.07 + 0.2 * smooth(-40, horizon + 20, y) + halo;
    let heat = halo * 0.9;
    // Nuvens em faixas, com o prateado perto da lua
    const cloud = smooth(0.5, 0.74, fbm(x * 0.8 + fbm(x, y, 60, 3) * 40, y * 3.4, 150, 11, 4)) * smooth(horizon + 40, horizon - 60, y);
    const edge = smooth(0.1, 0.45, cloud) * (1 - smooth(0.45, 0.9, cloud));
    v += cloud * (0.05 + 0.16 * Math.exp(-d / 170)) + edge * 0.24 * Math.exp(-d / 130);
    if (cloud < 0.12 && halo < 0.2) {
      const [gx, gy] = [Math.floor(x / 11), Math.floor(y / 11)];
      const star = hash(gx, gy, 5);
      if (star < 0.13 && x === gx * 11 + Math.floor(hash(gx, gy, 6) * 10) && y === gy * 11 + Math.floor(hash(gx, gy, 7) * 10))
        return [0.5 + star * 3.6, 0.5];
    }
    // Serra em três planos, com névoa nos vales
    for (let k = 0; k <= 2; k++) {
      const top = ridge(x, k);
      if (k === 1) {
        const a = abbey(x - site, y - hill);
        if (a >= 0) return a > 0.7 ? [a, 1] : [a + 0.16 * smooth(-40, 0, y - hill), 0];
      }
      if (y < top) continue;
      const pines = k === 2 && fbm(x, 3, 5, 41) * 9 > y - top;
      v = 0.3 - k * 0.075 + 0.2 * smooth(0, 74, y - top) * (0.6 + 0.4 * fbm(x, y * 2, 60, 31)) + (y - top < 1.6 ? 0.06 : 0) - (pines ? 0.05 : 0);
      heat = 0;
    }
    return [clamp(v, 0.02, 0.98), clamp(heat)];
  });
}

/** Mancha de galhos: máscara de 0 a 1 (claro = lado da lua) com uma árvore por item de `trees` = [x, y do pé, altura] */
export function branches(w, h, trees) {
  const mask = new Float32Array(w * h);
  const limb = (x0, y0, a, long, r, id) => {
    let [x, y, turn] = [x0, y0, a];
    for (let s = 0; s < long; s++) {
      turn += (hash(id, s >> 3, 51) - 0.5) * 0.14;
      x += Math.cos(turn);
      y += Math.sin(turn);
      const q = r * (1 - (s / long) * 0.5);
      for (let j = Math.floor(y - q); j <= y + q; j++)
        for (let i = Math.floor(x - q); i <= x + q; i++) {
          if (i < 0 || j < 0 || i >= w || j >= h || Math.hypot(i + 0.5 - x, j + 0.5 - y) > q) continue;
          mask[j * w + i] = Math.max(mask[j * w + i], 0.2 + (0.5 * (x - i)) / (q + 0.5) + 0.3);
        }
      if (r > 0.75 && s > long * 0.38 && hash(id, s, 53) < 0.075)
        limb(x, y, turn + (hash(id, s, 54) < 0.5 ? 1 : -1) * (0.5 + hash(id, s, 55) * 0.6), (long - s) * 0.95 + 8, q * 0.62, id * 7 + s);
    }
  };
  trees.forEach(([x, y, tall], i) => limb(x, y, -Math.PI / 2 + (hash(i, 1, 57) - 0.5) * 0.3, tall, tall * 0.05 + 1, i + 1));
  return mask;
}

/** Cemitério no morro, a meia distância: árvores mortas, lápides, cruzes, gradil e restos de arcos; `base` = linha do chão */
export function graveyard(w, h, colors, { base = 366 } = {}) {
  const ground = (x) => base + (fbm(x, 5, 210, 61) - 0.5) * 60 + (fbm(x, 9, 34, 62) - 0.5) * 7;
  const shapes = [
    distant('headstone', ['round', 1], 1),
    distant('headstone', ['cross', 2], 1.15),
    distant('headstone', ['slab', 3], 1),
    distant('angel', [2], 0.8),
    distant('headstone', ['obelisk', 4], 1.15),
  ];
  const trees = [];
  for (let x = 130, i = 0; x < w; x += 250 + hash(i, 2, 63) * 130, i++) trees.push([x, ground(x) + 4, 78 + hash(i, 3, 63) * 52]);
  const limbs = branches(w, h, trees);
  const STEP = 47;
  return paint(w, h, colors, 0.5, (x, y) => {
    const limb = limbs[y * w + x];
    let v = limb ? 0.12 + limb * 0.24 : null;
    const k = Math.floor(x / STEP);
    if (hash(k, 4, 64) < 0.62) {
      const cx = Math.round((k + 0.3 + 0.4 * hash(k, 5, 64)) * STEP);
      const pick = hash(k, 6, 64);
      const s = shapes[pick < 0.4 ? 0 : pick < 0.66 ? 1 : pick < 0.8 ? 2 : pick < 0.88 ? 3 : 4](x - cx, y - Math.round(ground(cx)) - 3);
      if (s >= 0) v = 0.1 + s * 0.5;
    }
    const top = ground(x);
    // Gradil em alguns trechos
    if (v === null && fbm(x, 11, 260, 65) > 0.52 && y > top - 24) {
      const u = x % 7;
      if (u < 1.2 || Math.abs(y - top + 19) < 1 || Math.abs(y - top + 6) < 1) v = 0.17;
    }
    if (v === null && fbm(x, 3, 4, 66) * 7 > top - y && y < top) v = 0.2; // capim
    if (y >= top) v = 0.24 - 0.12 * smooth(0, 60, y - top) + (y - top < 2 ? 0.1 : 0) + (fbm(x, y * 1.4, 14, 67) - 0.5) * 0.1;
    if (v === null) return null;
    return v + 0.12 * smooth(top - 60, top + 20, y) * fbm(x, y * 2, 70, 68);
  });
}
