// Paisagens atrás do cenário, em duas distâncias: um campo de brilho (0 a 1) vira uma rampa curta com pontilhado.
// `far` anda a 0,25 da câmera e `mid` a 0,5 (src/systems/Backdrop.ts).
import { mixLab } from '../develop.mjs';
import { ogive } from './architecture.mjs';
import { clamp, fbm, hash, smooth } from './noise.mjs';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
const TONES = 11;
/** Rampa de `TONES` cores entre duas */
const gradient = (dark, light) => Array.from({ length: TONES }, (_, i) => mixLab(dark, light, i / (TONES - 1)));
/** Pinta w×h px com value(x, y) => brilho (null = vazio); `grain` = força do pontilhado */
function paint(w, h, colors, grain, value) {
  const px = new Uint32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = value(x, y);
      if (v === null) continue;
      const dither = BAYER[(y & 3) * 4 + (x & 3)] * grain;
      px[y * w + x] = (0xff000000 | colors[clamp(Math.floor(clamp(v, 0.02, 0.98) * TONES + dither + 0.5), 0, TONES - 1)]) >>> 0;
    }
  return { w, h, px };
}
/** Sombreado de coluna cilíndrica vista de longe (null fora dela) */
const cylinder = (dx, r) => {
  const u = dx / r;
  return Math.abs(u) > 1 ? null : -u * 0.55 + Math.sqrt(1 - u * u) * 0.5 - 0.35;
};

/** Nave imensa na névoa, com o luar entrando pela abóbada rompida */
export function moonlitNave(w, h, dark, light) {
  const moonbeams = [];
  for (let x = 250, i = 0; x < w; x += 385, i++) moonbeams.push([x, [40, -20, 30][i % 3]]);
  return paint(w, h, gradient(dark, light), 0.75, (x, y) => {
    let v = 0.16 + 0.42 * Math.exp(-(((y - 285) / 120) ** 2)) + (fbm(x, y * 2.4, 90, 5) - 0.5) * 0.18;
    // Três fileiras de colunas, da mais distante para a mais perto
    for (let near = 1; near <= 3; near++) {
      const step = 46 + 40 * near;
      const r = 3 + 3.4 * near;
      const off = (4 - near) * 37;
      const top = 164 - near * 26;
      const dx = x + 0.5 - off - Math.round((x - off) / step) * step;
      const c = cylinder(dx, r * (y < top + 34 && y > top + 20 ? 1.35 : 1));
      const bay = off + (Math.floor((x - off) / step) + 0.5) * step;
      const gap = ogive(bay, top + 34, step / 2 - r, step * 0.55)(x + 0.5, y + 0.5);
      const shaft = c !== null && y > top;
      if (y >= 330 + near * 34 || !(shaft || (y <= top + 34 && gap < 0))) continue;
      v = v * (1 - 0.18 * near) - 0.0546 * near + (shaft ? c * 0.072 * near : 0) + (gap > -3 && gap < 0 ? 0.05 : 0);
    }
    for (const [bx, by] of moonbeams) {
      const half = 20 + (y - by) * 0.16;
      const q = Math.abs(x - bx - (y - by) * 0.42) / half;
      if (y > by && q < 1) v += 0.24 * (1 - q * q) * smooth(430, 120, y);
    }
    return v + 0.22 * smooth(300, 450, y) * (0.6 + 0.4 * fbm(x, y * 3, 60, 9));
  });
}

/**
 * Arcada em ruínas a meia distância: colunas, arcos (alguns desabados) e estátuas. `statue` = { w, h, ox, oy, v(x, y) },
 * o brilho de uma estátua esculpida (-1 = vazio).
 */
export function ruinedArcade(w, h, dark, light, statue) {
  const STEP = 164;
  const R = 15;
  const TOP = 122;
  const FLOOR = 470;
  const RISE = STEP * 0.52;
  const spring = TOP + RISE;
  return paint(w, h, gradient(dark, light), 0.5, (x, y) => {
    const n = Math.round((x - 30) / STEP);
    const bay = Math.floor((x - 30) / STEP);
    const cx = 30 + (bay + 0.5) * STEP;
    const gap = ogive(cx, spring, STEP / 2 - R, RISE)(x + 0.5, y + 0.5);
    const capital = y > spring - 14 && y < spring + 4;
    const c = cylinder(x + 0.5 - 30 - n * STEP, R + (capital ? 6 : 0));
    let v = null;
    if (y > spring - 14 && c !== null) v = 0.3 + c * 0.3 - (y % 26 === 0 && !capital ? 0.06 : 0) + (fbm(x, y, 12, n) - 0.5) * 0.12;
    else if (y <= spring && gap < 0) {
      const row = Math.floor(y / 13);
      const shift = (row % 2) * 11;
      const col = Math.floor((x + shift) / 24);
      const joint = y % 13 === 0 || (x + shift) % 24 === 0;
      // Arco desabado: some pedra por pedra em volta de um ponto
      const [sx, sy] = [(col + 0.5) * 24 - shift, (row + 0.5) * 13];
      const fallen = hash(bay, 4) < 0.35 && Math.hypot(sx - cx - 10, (sy - TOP + 6) * 0.8) + hash(col, row, 8) * 26 < 62;
      if (!fallen)
        v = 0.24 + (hash(col, row) - 0.5) * 0.08 - (joint ? 0.08 : 0) + (gap > -8 ? 0.1 + (gap > -1.4 ? 0.06 : 0) : 0) - 0.1 * smooth(TOP, 0, y);
    }
    if (v === null && hash(bay, 11) < 0.45) {
      const s = statue.v(Math.floor((x - cx) / 1.36 + statue.ox), Math.floor((y - FLOOR) / 1.36 + statue.oy));
      if (s >= 0) v = 0.1 + s * 0.42;
    }
    if (y > FLOOR) v = 0.2 + (y - FLOOR < 5 ? 0.1 : 0) - (y - FLOOR) * 0.001;
    return v === null ? null : v + 0.2 * smooth(330, 480, y);
  });
}
