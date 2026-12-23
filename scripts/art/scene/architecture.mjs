// Peças de arquitetura gótica desenhadas no relevo: arcos ogivais, colunas, cornijas, gavetas funerárias, janelas.
// `h0` = quanto a peça avança da parede; `tone` = ajuste de claridade; `seed` = variação do desenho.
import { clamp, fbm, hash, noise, smooth } from './noise.mjs';
import { stoneFace } from './relief.mjs';

/** Raio dos dois círculos de um arco ogival com meia largura `half` e altura `rise` acima de onde ele nasce */
const ogiveRadius = (half, rise) => (half * half + rise * rise) / (2 * half);
/** Arco ogival: distância para dentro do vão (positiva dentro). O arco nasce na linha `spring` */
export function ogive(cx, spring, half, rise) {
  const R = ogiveRadius(half, rise);
  return (x, y) => (y >= spring ? half - Math.abs(x - cx) : R - Math.hypot(Math.abs(x - cx) + (R - half), y - spring));
}
/** Posição ao longo do arco (separa as aduelas) */
export const alongOgive = (x, y, cx, spring, half, rise) => {
  const R = ogiveRadius(half, rise);
  return y >= spring ? spring - y : Math.atan2(spring - y, Math.abs(x - cx) + (R - half)) * R;
};

/** Parede de pedra. `where(x, y)` limita onde pinta; `gone` = fração de pedras que caíram; `pale` = das mais claras */
export function wall(R, x0, y0, x1, y1, stones, { seed = 1, h0 = 0, relief = 1, moss = 0, gone = 0.025, pale = 0.2, where } = {}) {
  R.area(x0, y0, x1, y1, (x, y) => {
    if (where && !where(x, y)) return;
    const b = stones(x, y);
    const { id } = b;
    if (b.d <= 0) {
      const mossy = moss && fbm(x, y, 26, seed + 60) + moss > 0.92;
      return R.set(x, y, h0 + stoneFace(b, x, y, seed, relief), mossy ? 'musgo' : 'junta');
    }
    if (hash(id, 9, seed) < gone) return R.set(x, y, h0 - 5 * smooth(0, 2, b.d) + fbm(x, y, 5, seed) * 1.5, 'junta', -0.15);
    let h = h0 + stoneFace(b, x, y, seed, relief);
    let mat = hash(id, 8, seed) < pale ? 'pedraClara' : 'pedra';
    if (fbm(x, y * 0.55, 60, seed + 40) > 0.6) mat = 'pedraUmida';
    // Musgo: juntas e bordas de cima, em manchas grandes
    if (moss && fbm(x, y, 34, seed + 50) + moss * (b.v < 0.35 ? 1 : 0.45) > 0.98) {
      mat = 'musgo';
      h += 0.6 + noise(x, y, 2, seed) * 0.8;
    }
    R.set(x, y, h, mat, (hash(id, 10, seed) - 0.5) * 0.13);
  });
}

/** Coluna redonda com base e capitel; r = raio do fuste, `drum` = altura de cada tambor, `flutes` = caneluras */
export function column(R, cx, y0, y1, r, { h0 = 3, mat = 'pedraClara', seed = cx, tone = 0, drum = 27, flutes = 0 } = {}) {
  const capital = Math.round(r * 1.5);
  const base = Math.round(r * 1.25);
  const bump = (u, at, half) => Math.sqrt(Math.max(0, 1 - ((u - at) / half) ** 2));
  R.area(cx - r - 9, y0, cx + r + 10, y1, (x, y) => {
    const dx = x + 0.5 - cx;
    const fromTop = y - y0;
    const fromBottom = y1 - 1 - y;
    let radius = r;
    let extra = 0;
    if (fromTop < capital) {
      // Capitel: ábaco reto e cálice que abre para cima, com folhas
      const u = fromTop / capital;
      if (u < 0.26) {
        if (Math.abs(dx) <= r + 6) R.max(x, y, h0 + r * 0.9 + 3 - (fromTop === 0 ? 1.5 : 0) + (fbm(x, y, 7, seed) - 0.5) * 1.2, mat, tone + 0.05);
        return;
      }
      radius = r + 5.5 * (1 - (u - 0.26) / 0.74) ** 1.7 + 0.5;
      extra = Math.cos((dx / radius) * 7) * 1.96 * (1 - u) - (u > 0.86 && u < 0.96 ? -1.2 : 0);
      if (u > 0.93) radius = r + 1.5;
    } else if (fromBottom < base) {
      // Base: plinto e dois toros
      const u = fromBottom / base;
      if (u < 0.38) {
        if (Math.abs(dx) <= r + 6) R.max(x, y, h0 + r * 0.9 + 3 + (fbm(x, y, 7, seed + 1) - 0.5) * 1.4, mat, tone);
        return;
      }
      radius = r + (u < 0.68 ? 3 * bump(u, 0.53, 0.15) + 2 : 2.6 * bump(u, 0.84, 0.16));
    } else {
      // Fuste em tambores, com lascas
      const j = (fromTop + Math.floor(hash(seed, 1) * 9)) % drum;
      if (j === 0) extra = -1.4;
      else if (j === 1 || j === drum - 1) extra = -0.5;
      if (flutes) extra += Math.cos(Math.asin(clamp(dx / radius, -1, 1)) * flutes) * 0.7;
      radius -= smooth(0.62, 0.8, fbm(x * 1.3, y, 13, seed + 5)) * 2.2;
    }
    if (Math.abs(dx) >= radius) return;
    const wear = (fbm(x, y, 8, seed + 9) - 0.5) * 1.6;
    const damp = fbm(x, y * 0.4, 40, seed + 11) > 0.63;
    R.max(x, y, h0 + Math.sqrt(radius * radius - dx * dx) * 0.95 + extra + wear, damp ? 'pedraUmida' : mat, tone);
  });
}

/** Moldura de arco ogival com aduelas e toro interno, até a linha `bottom`. Devolve a função do vão (ogive) */
export function arch(R, cx, spring, half, rise, bottom, { h0 = 1, band = 13, mat = 'pedraClara', seed = 7, tone = 0.03 } = {}) {
  const gap = ogive(cx, spring, half, rise);
  R.area(cx - half - band - 4, spring - rise - band - 8, cx + half + band + 5, bottom, (x, y) => {
    const q = gap(x + 0.5, y + 0.5);
    if (q > 0 || q < -band) return;
    const s = alongOgive(x + 0.5, y + 0.5, cx, spring, half, rise) + 4004; // sempre positivo, múltiplo de 13
    const n = Math.floor((s - 4) / 13);
    const f = (s - 4) % 13;
    const side = x < cx ? 1 : 2;
    let h = h0 + 3.4 + (hash(n, side, seed) - 0.5) * 1.3 + (fbm(x, y, 7, seed) - 0.5) * 1.6;
    if (f < 1.1) h -= 1.9;
    else if (f < 2) h -= 0.7;
    if (q > -4) h += Math.sqrt(Math.max(0, 4 - (q + 2) ** 2)) * 1.4 - 0.4;
    else if (q > -5) h -= 1.4;
    if (q < -band + 1.6) h -= 1.5;
    R.max(x, y, h, hash(n, side, seed + 1) < 0.22 ? 'pedra' : mat, tone + (hash(n, side, seed + 2) - 0.5) * 0.1);
  });
  return gap;
}

/** Cornija: moldura horizontal de toros */
export function cornice(R, x0, x1, y, height = 9, { h0 = 3, mat = 'pedraClara', seed = 5, tone = 0.04 } = {}) {
  const off = hash(seed, y) * 40;
  R.area(x0, y, x1, y + height, (x, yy) => {
    const u = (yy - y) / height;
    const block = Math.floor((x + off) / 46);
    const roll = u < 0.3 ? 4.6 : u < 0.72 ? 1.5 + Math.sqrt(Math.max(0, 1 - ((u - 0.51) / 0.21) ** 2)) * 2.6 : 1.4 * (1 - (u - 0.72) / 0.28);
    let h = h0 + roll + (fbm(x, yy, 9, seed) - 0.5) * 1.3;
    if ((x + off) % 46 < 1.2) h -= 1.6;
    if (hash(block, 3, seed) < 0.16 && fbm(x, yy, 8, seed + 2) > 0.44 && u < 0.6) h -= 2.6; // quebrada
    R.max(x, yy, h, mat, tone);
  });
}

/** Rachadura: caminho torto que afunda o relevo e às vezes se divide */
export function crack(R, x, y, length, seed, depth = 2.4, dir = 1) {
  let [cx, cy] = [x, y];
  for (let k = 0; k < length; k++) {
    const [px, py] = [Math.round(cx), Math.round(cy)];
    R.touch(px, py, { sink: depth, tone: -0.16 });
    if (k < length * 0.5) R.touch(px + 1, py, { sink: depth * 0.5 });
    cy += 0.55 + hash(k, 1, seed) * 0.6;
    cx += (hash(k >> 2, 2, seed) - 0.5 + dir * 0.18) * 1.9;
    if (length > 14 && hash(k, 4, seed) < 0.05) crack(R, cx, cy, length * 0.4, seed + k + 1, depth * 0.8, -dir);
  }
}

/** Crânio de frente, levemente virado para `turn` (1 direita, -1 esquerda) */
export function skull(R, cx, cy, r, h0, turn = 1, tone = 0) {
  R.area(cx - r - 2, cy - r - 2, cx + r + 3, cy + r * 1.5 + 2, (x, y) => {
    const [px, py] = [x + 0.5 - cx, y + 0.5 - cy];
    const cranium = (px / r) ** 2 + (py / (r * 0.94)) ** 2;
    const jawY = (py - r * 0.95) / (r * 0.48);
    const jaw = ((px - turn * r * 0.2) / (r * 0.62)) ** 2 + jawY ** 2;
    if (cranium > 1 && jaw > 1) return;
    const face = px - turn * r * 0.24;
    const eye = [-1, 1].some((s) => ((face - s * r * 0.4) / (r * 0.3)) ** 2 + ((py - r * 0.18) / (r * 0.32)) ** 2 < 1);
    const nose = Math.abs(face) < r * 0.14 && py > r * 0.45 && py < r * 0.75;
    if (eye || nose) return R.set(x, y, h0 - 1.5, 'breu', tone);
    const h = h0 + (cranium <= 1 ? Math.sqrt(1 - cranium) * r * 0.9 : Math.sqrt(1 - jaw) * r * 0.5);
    const tooth = jaw <= 1 && jawY > -0.2 && x % 2 === 0;
    R.max(x, y, h, 'osso', tooth ? tone - 0.18 : tone);
  });
}
/** Fêmures deitados numa pilha: `n` ossos num trecho de `width` px, com a base na linha `y` */
export function boneStack(R, x, y, width, n, h0, seed) {
  for (let o = 0; o < n; o++) {
    const len = 9 + hash(o, 7, seed) * 9;
    const bx = x + hash(o, 1, seed) * Math.max(1, width - len);
    const by = y - 1 - Math.floor(hash(o, 2, seed) * 6);
    for (let q = 0; q < len; q++)
      for (let e = -1; e <= 1; e++) {
        const knob = q < 2 || q > len - 3;
        if (knob || e !== -1) R.max(Math.round(bx + q), by + e, h0 + (e === 0 ? 1.4 : 0.4) + o * 0.12, 'osso', -0.08);
      }
  }
}

/** Gavetas funerárias em `cols` × `rows`: vãos baixos com ossos; algumas lacradas por lápide */
export function loculi(R, x0, y0, cols, rows, { w = 56, h = 27, gap = 9, seed = 21, h0 = 0, sealed = 0.3 } = {}) {
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const [X, Y] = [x0 + c * (w + gap), y0 + r * (h + gap)];
      if (!R.touches(X - 3, Y - 3, X + w + 3, Y + h + 3)) continue;
      const k = hash(c, r, seed + x0);
      R.area(X - 3, Y - 3, X + w + 3, Y + h + 3, (x, y) => {
        const vault = 5 * (1 - Math.sqrt(Math.max(0, 1 - ((x - X - w / 2) / (w / 2)) ** 2)));
        const d = Math.min(x - X, X + w - 1 - x, y - Y - vault, Y + h - 1 - y);
        if (d < 0) return R.set(x, y, h0 + 3 + (fbm(x, y, 7, seed) - 0.5) * 1.6, 'pedraClara', 0.03);
        if (k >= sealed) return R.set(x, y, h0 - 9 + fbm(x, y, 6, seed) * 1.2, 'breu', -0.15 + ((y - Y) / h) * 0.1);
        // Lápide com cruz e letras gastas
        const [lx, ly] = [x - X - w / 2, y - Y - h / 2];
        let s = h0 - 0.5 + smooth(0, 2, d) * 1.4 + (fbm(x, y, 10, seed + 3) - 0.5) * 1.4;
        if ((Math.abs(lx) < 1 && Math.abs(ly) < 7) || (Math.abs(ly + 2.5) < 1 && Math.abs(lx) < 4.5)) s -= 1.6;
        if (Math.abs(ly - 7) < 1 && Math.abs(lx) > 6 && Math.abs(lx) < 17 && hash(x >> 1, 1, seed) < 0.6) s -= 1.1;
        R.set(x, y, s, k < sealed / 2 ? 'pedraClara' : 'pedra', 0.02);
      });
      if (k < sealed || k >= 0.82) continue;
      const left = k < (sealed + 0.82) / 2;
      boneStack(R, X + 8, Y + h - 2, w - 14, 9, h0 - 5, seed + c * 31 + r * 7);
      skull(R, X + (left ? 12 : w - 13), Y + h - 6, 4.6, h0 - 3, left ? 1 : -1, -0.02);
    }
}
