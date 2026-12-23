// Paisagens das cavernas: o abismo sem fim, com colunas de pedra na névoa, e a floresta de pedra mais perto.
import { cylinder, paint } from '../distance.mjs';
import { clamp, fbm, hash, smooth } from '../noise.mjs';

/** Coluna natural de uma fileira: [distância ao eixo, raio] em (x, y); larga nas pontas, estreita no meio */
function pillarAt(x, y, h, { step, r, off, seed }) {
  const n = Math.round((x - off) / step);
  const cx = off + n * step + (hash(n, 1, seed) - 0.5) * step * 0.5;
  const waist = 0.4 + hash(n, 2, seed) * 0.2;
  const v = Math.abs(y / h - waist);
  const thin = 0.45 + hash(n, 3, seed) * 0.5;
  return [x + 0.5 - cx - (fbm(y, n * 90, 70, seed) - 0.5) * r * 1.4, r * (thin + 5.5 * v ** 2.5) + (fbm(n * 50, y, 16, seed + 1) - 0.5) * r * 0.5, n];
}

/** Abismo: fileiras de colunas que somem na névoa, luar que cai de um rasgo no teto e campos de cogumelos lá embaixo */
export function abyss(w, h, colors) {
  const holes = Array.from({ length: Math.ceil(w / 520) }, (_, i) => 190 + i * 520 + hash(i, 1, 61) * 160);
  return paint(w, h, colors, 0.75, (x, y) => {
    let v = 0.2 + 0.34 * Math.exp(-(((y - h * 0.62) / (h * 0.26)) ** 2)) + (fbm(x, y * 2.2, 110, 5) - 0.5) * 0.2;
    let glow = 0;
    for (let near = 1; near <= 3; near++) {
      const [dx, r, n] = pillarAt(x, y, h, { step: 88 + near * 62, r: 5 + near * 5.5, off: near * 47, seed: 70 + near });
      if (hash(n, 5, near) < 0.18) continue;
      // Dentes de pedra no teto e no chão, em volta das colunas
      const teeth = 24 * near * (0.3 + fbm(x, near * 40, 15 + near * 6, 80 + near)) + near * 12;
      const c = cylinder(dx, r);
      if (c === null && y > teeth && h - y > teeth * 1.15) continue;
      v = v * (1 - 0.2 * near) - 0.035 * near + (c === null ? 0 : c * 0.07 * near);
    }
    for (const bx of holes) {
      const q = Math.abs(x - bx - y * 0.34) / (15 + y * 0.12);
      if (q < 1) v += 0.26 * (1 - q * q) * smooth(h * 0.95, h * 0.1, y);
    }
    // Cogumelos ao longe: pontos de luz perto do fundo
    const cell = 21;
    const [gx, gy] = [Math.floor(x / cell), Math.floor(y / cell)];
    if (hash(gx, gy, 91) < 0.42 * smooth(h * 0.66, h * 0.92, y) * smooth(0.4, 0.62, fbm(gx * cell, 7, 160, 92))) {
      const d = Math.hypot(x - (gx + 0.5) * cell, (y - (gy + 0.5) * cell) * 1.3);
      glow = Math.exp(-((d / 7) ** 2));
      if (d < 1.6) return [0.95, 1];
    }
    return [clamp(v + 0.4 * glow, 0.02, 0.98), glow + 0.25 * smooth(h * 0.8, h, y)];
  });
}

/** Floresta de pedra a meia distância: colunas escuras, dentes, pontes de corda e cogumelos nos pés */
export function stoneForest(w, h, colors) {
  const STEP = 236;
  const row = { step: STEP, r: 19, off: 60, seed: 77 };
  const deckY = (k) => h * (0.3 + 0.34 * hash(k, 1, 78));
  return paint(w, h, colors, 0.5, (x, y) => {
    const [dx, r, n] = pillarAt(x, y, h, row);
    const c = cylinder(dx, r);
    let v = null;
    let heat = 0;
    if (c !== null) v = 0.27 + c * 0.24 + Math.sin(y * 0.4 + fbm(x, y, 16, 79) * 9) * 0.025 + (fbm(x * 2, y * 0.4, 14, n) - 0.5) * 0.12;
    const up = 16 + 74 * fbm(x, 1, 34, 81) ** 2;
    const low = 22 + 66 * fbm(x, 9, 30, 83) ** 2;
    if (v === null && (y < up || h - y < low))
      v = 0.2 + (fbm(x, y, 10, 84) - 0.5) * 0.14 + (y < up ? 0.1 * smooth(up - 5, up, y) : 0.14 * smooth(low, low - 4, h - y));
    // Ponte de corda entre duas colunas
    const bay = Math.floor((x - 60) / STEP);
    if (v === null && hash(bay, 7, 85) < 0.55) {
      const t = (x - 60 - bay * STEP) / STEP;
      const sag = deckY(bay) + Math.sin(t * Math.PI) * 26;
      if (Math.abs(y - sag) < 2.4 && x % 9 > 1) v = 0.3;
      else if (Math.abs(y - sag + 22 - Math.sin(t * Math.PI) * 8) < 0.8 || (x % 27 < 1 && y < sag && y > sag - 22 + Math.sin(t * Math.PI) * 8))
        v = 0.24;
    }
    // Cogumelos em volta dos pés das colunas
    const foot = h - low;
    const slot = Math.floor(x / 17);
    if (hash(slot, 3, 86) < 0.3) {
      const [cx, top] = [(slot + 0.5) * 17, foot - 8 - hash(slot, 4, 86) * 18];
      const [u, t] = [(x + 0.5 - cx) / 6, y - top];
      const d = Math.hypot(x + 0.5 - cx, (y - top) * 1.2);
      if (Math.abs(u) < 1 && t < 0 && t > -5 * Math.sqrt(1 - u * u)) return [0.62 + 0.2 * (1 - Math.abs(u)), 1];
      if (Math.abs(x + 0.5 - cx) < 1.2 && t >= 0 && y < foot + 6) [v, heat] = [0.36, 0.7];
      if (v !== null && d < 24) [v, heat] = [v + 0.22 * (1 - d / 24), Math.max(heat, 1 - d / 24)];
    }
    return v === null ? null : [v + 0.16 * smooth(h * 0.55, h, y), heat];
  });
}
