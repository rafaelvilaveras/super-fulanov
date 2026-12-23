// Ferragens da Fortaleza enferrujada desenhadas no relevo: vigas rebitadas, colares, grades, celas, canos, caldeiras,
// fornalhas e engrenagens. `h0` = quanto a peça avança da parede; `seed` = variação do desenho.
import { ogive, skull } from './architecture.mjs';
import { clamp, fbm, hash, noise, smooth } from './noise.mjs';
import { chain } from './ornaments.mjs';

/** Ferro com manchas de ferrugem: o material de cada ponto */
const iron = (x, y, seed, amount = 0.55, cell = 11) => (fbm(x, y, cell, seed) > amount ? 'ferrugem' : 'ferro');
/** Meia-cana: altura de um cilindro de raio r a `d` px do eixo (0 fora dele) */
const round = (d, r) => Math.sqrt(Math.max(0, 1 - (d / r) ** 2)) * r;

/** Colar de ferro rebitado em volta de uma coluna de raio r */
export function collar(R, cx, y, r, { h0 = 3, height = 10 } = {}) {
  const reach = r + 2.6;
  R.area(cx - r - 4, y, cx + r + 5, y + height, (x, yy) => {
    const dx = x + 0.5 - cx;
    if (Math.abs(dx) > reach) return;
    const u = (yy - y) / (height - 1);
    const rivet = Math.abs(((dx + 70) % 7) - 3.5) < 1 && Math.abs(u - 0.5) < 0.16 ? 1.6 : 0;
    R.max(x, yy, h0 + Math.sqrt(reach * reach - dx * dx) * 0.95 + 1.4 + (u < 0.18 || u > 0.82 ? 0.9 : 0) + rivet, iron(x, yy, cx, 0.55, 9));
  });
}

/** Viga em I deitada, com rebites, emendas e ferrugem que escorre na parede embaixo */
export function girder(R, x0, x1, y, height = 16, { h0 = 4, seed = 1, drip = true } = {}) {
  if (!R.touches(x0, y, x1, y + height + 60)) return;
  R.area(x0, y, x1, y + height, (x, yy) => {
    const v = yy - y;
    const flange = v < 4 || v >= height - 4;
    const rivet = !flange && (x + 6) % 14 < 2 && (v === 6 || v === height - 7) ? 1.6 : 0;
    const seam = (x + seed * 31) % 190;
    const h = h0 + (flange ? 3 : 0.4) + rivet + (fbm(x, yy, 9, seed) - 0.5) * 0.8 - (seam < 1.2 ? 2 : 0) + (seam > 1 && seam < 18 && !flange ? 1 : 0);
    R.max(x, yy, h, iron(x, yy * 1.6, seed + 2, 0.54, 15), v === 0 ? 0.06 : 0);
  });
  if (!drip) return;
  for (let k = 0; k < (x1 - x0) / 16; k++) {
    const x = Math.round(x0 + hash(k, 1, seed) * (x1 - x0));
    const n = 8 + hash(k, 2, seed) * 44;
    for (let j = 0; j < n; j++) if (hash(x, j, seed) > j / n) R.touch(x, y + height + j, { mat: 'ferrugem', tone: -0.12 });
  }
}

/** Pé-direito de ferro: viga em I de pé */
export function stanchion(R, cx, y0, y1, half = 7, { h0 = 4, seed = cx } = {}) {
  R.area(cx - half, y0, cx + half, y1, (x, y) => {
    const u = x - cx + half;
    const flange = u < 3 || u >= half * 2 - 3;
    const plate = (y - y0 + seed * 13) % 96 < 12;
    const rivet = (plate ? (u + 1) % 5 < 2 && [3, 8].includes((y - y0 + seed * 13) % 96) : false) ? 1.6 : 0;
    R.max(
      x,
      y,
      h0 + (flange ? 3 : plate ? 2.4 : 0.4) + rivet + (fbm(x, y, 9, seed) - 0.5) * 0.8,
      iron(x * 1.6, y, seed + 2, 0.55, 15),
      u === 0 ? 0.05 : 0,
    );
  });
}

/**
 * Barras de ferro dentro de um vão: `inside(x, y)` > 0 onde há vão; `broken` = fração de barras partidas; `cross` =
 * alturas (0 a 1) das travessas.
 */
export function bars(R, [x0, y0, x1, y1], inside, { step = 13, broken = 0, cross = [0.34, 0.72], seed = 1 } = {}) {
  const cx = (x0 + x1) / 2;
  const n = Math.floor((x1 - x0) / 2 / step);
  for (let k = -n; k <= n; k++) {
    const x = Math.round(cx + k * step);
    const cut = hash(k + 50, seed) < broken ? y0 + (y1 - y0) * (0.25 + hash(k, seed, 3) * 0.4) : Infinity;
    const bent = cut < Infinity ? (hash(k, seed, 4) - 0.5) * 0.12 : 0;
    R.area(x - 6, y0, x + 7, y1, (px, y) => {
      if (y > cut && y < cut + 60) return;
      const d = px - x - (y > cut - 40 && y <= cut ? Math.round((y - cut + 40) * bent) : 0);
      if (Math.abs(d) > 1 || inside(px + 0.5, y + 0.5) <= 0) return;
      R.max(px, y, 1.5 + (d === 0 ? 1.6 : d < 0 ? 0.9 : 0.3), hash(x, y >> 2, 3) < 0.3 ? 'ferrugem' : 'ferro', 0.02);
    });
  }
  for (const f of cross) {
    const y = Math.round(y0 + (y1 - y0) * f);
    R.area(x0, y, x1 + 1, y + 4, (x, yy) => {
      if (inside(x + 0.5, yy + 0.5) > 0) R.max(x, yy, 2.6 + (yy === y ? 0.8 : 0), hash(x >> 2, yy, 4) < 0.35 ? 'ferrugem' : 'ferro');
    });
  }
}
/** Barras num vão em arco (depois de `opening` ou `niche`, com as mesmas medidas) */
export function barArch(R, cx, half, spring, rise, bottom, { sill = 24, ...opts } = {}) {
  const gap = ogive(cx, spring, half, rise);
  bars(R, [cx - half + 7, spring - rise, cx + half - 1, bottom - sill], (x, y) => gap(x - 4, y - 2), { step: 17, ...opts });
}

/** Cela vista de frente: vão baixo de moldura grossa e barras; às vezes um crânio lá dentro */
export function cell(R, x0, y0, w, h, seed, { h0 = 0 } = {}) {
  if (!R.touches(x0 - 5, y0 - 5, x0 + w + 5, y0 + h + 5)) return;
  R.area(x0 - 5, y0 - 5, x0 + w + 5, y0 + h + 5, (x, y) => {
    const d = Math.min(x - x0, x0 + w - 1 - x, y - y0, y0 + h - 1 - y);
    if (d < 0) R.set(x, y, h0 + 4 + (fbm(x, y, 6, seed) - 0.5) * 1.4 - (d < -4 ? 1 : 0), 'pedraClara', 0.02);
    else R.set(x, y, h0 - 9 + fbm(x, y, 6, seed), 'breu', -0.05);
  });
  if (hash(seed, 3) < 0.6) skull(R, x0 + 10 + hash(seed, 4) * (w - 20), y0 + h - 6, 4.8, h0 - 6, hash(seed, 5) < 0.5 ? 1 : -1, -0.05);
  bars(R, [x0, y0, x0 + w, y0 + h], () => 1, { step: 9, seed });
}
/** Celas em `cols` × `rows`, a partir do canto (x0, y0) */
export function cells(R, x0, y0, cols, rows, { w = 54, h = 32, gap = 16, seed = 1 } = {}) {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cell(R, x0 + c * (w + gap), y0 + r * (h + gap + 2), w, h, seed + r * 7 + c);
}
/** Porta de cela: folha de ferro rebitada, postigo gradeado e ferrolho; `ajar` = entreaberta */
export function cellDoor(R, cx, bottom, { w = 40, h = 74, seed = 1, ajar = false } = {}) {
  const [x0, y0] = [cx - w / 2, bottom - h];
  if (!R.touches(x0 - 8, y0 - 8, x0 + w + 8, bottom)) return;
  R.area(x0 - 7, y0 - 7, x0 + w + 7, bottom, (x, y) => {
    const d = Math.min(x - x0, x0 + w - 1 - x, y - y0);
    if (d < 0) {
      const joint = (y + (x < cx ? 0 : 9)) % 18 < 1.2 && x !== cx ? 1.6 : 0;
      return R.set(x, y, 5 - joint + (fbm(x, y, 7, seed) - 0.5) * 1.6 - (d < -6 ? 1.4 : 0), 'pedraClara', 0.02);
    }
    const u = x - x0;
    const v = y - y0;
    if (ajar && u > w * 0.66) return R.set(x, y, -11, 'breu', -0.08);
    const width = ajar ? w * 0.66 : w;
    const edge = Math.min(u, width - 1 - u, v, h - 1 - v);
    const band = [0.2, 0.52, 0.86].some((k) => Math.abs(v - h * k) < 3);
    const rivet =
      (band || edge < 4) && (u + (band ? 2 : 0)) % 7 < 2 && (band ? Math.abs(((v / h) * 100) % 1) >= 0 && v % 2 === 0 : v % 8 < 2) ? 1.3 : 0;
    const hole = v > h * 0.26 && v < h * 0.42 && Math.abs(u - width / 2) < width * 0.28;
    if (hole) return u % 5 < 2 ? R.set(x, y, 1.4, 'ferro') : R.set(x, y, -6, 'breu', -0.05);
    const bolt = Math.abs(v - h * 0.6) < 2.4 && u > width * 0.55 && u < width - 2;
    R.set(
      x,
      y,
      1.4 + (band || edge < 4 ? 1.4 : 0) + (bolt ? 2.6 : 0) + rivet + (fbm(x, y, 8, seed) - 0.5) * 0.9,
      iron(x, y, seed + 3, bolt ? 0.7 : 0.52, 13),
      ajar && u > width - 2 ? 0.12 : 0,
    );
  });
}

/** Cano que passa pelos pontos [[x, y], ...] em linhas retas, com luvas nas emendas e joelhos nas curvas; `skin(x, y)` = o metal */
export function pipe(R, points, r = 5, { h0 = 4, seed = 1, skin = (x, y, more = 0) => iron(x, y, seed + more, 0.57) } = {}) {
  for (let i = 1; i < points.length; i++) {
    const [[xa, ya], [xb, yb]] = [points[i - 1], points[i]];
    const upright = Math.abs(yb - ya) > Math.abs(xb - xa);
    const [from, to] = upright ? [Math.min(ya, yb), Math.max(ya, yb)] : [Math.min(xa, xb), Math.max(xa, xb)];
    const reach = Math.ceil(r + 2);
    const box = upright ? [xa - reach, from, xa + reach + 1, to] : [from, ya - reach, to, ya + reach + 1];
    R.area(...box, (x, y) => {
      const s = (upright ? y : x) - from;
      const d = upright ? x - xa : y - ya;
      const ring = s % 74;
      const sleeve = ring < 8;
      const h = round(d, sleeve ? r + 1.6 : r);
      if (h) R.max(x, y, h0 + h - (ring === 0 || ring === 7 ? 0.8 : 0), skin(x, y), -0.03);
    });
  }
  for (const [x0, y0] of points.slice(1, -1)) {
    const q = r + 2.4;
    R.area(x0 - q - 1, y0 - q - 1, x0 + q + 2, y0 + q + 2, (x, y) => {
      const d = Math.hypot(x - x0, y - y0);
      if (d < q) R.max(x, y, h0 + round(d, q) * 0.9 + (d > q - 1.6 ? 0.8 : 0), skin(x, y, 1), -0.02);
    });
  }
}

/** Volante de registro */
export function valve(R, cx, cy, r = 9, { h0 = 12, seed = 1 } = {}) {
  R.area(cx - r - 2, cy - r - 2, cx + r + 3, cy + r + 3, (x, y) => {
    const [dx, dy] = [x - cx, y - cy];
    const d = Math.hypot(dx, dy);
    const a = Math.atan2(dy, dx) + seed;
    const spoke = d < r && Math.abs(Math.sin(a * 2)) * d < 1.3;
    if (Math.abs(d - r) < 1.7) R.max(x, y, h0 + round(d - r, 1.8), 'ferrugem', 0.06);
    else if (d < 2.6) R.max(x, y, h0 + 1.6, 'ferro');
    else if (spoke) R.max(x, y, h0 - 0.4, 'ferrugem');
  });
}
/** Manômetro: mostrador claro com ponteiro */
export function gauge(R, cx, cy, r = 7, { h0 = 9, seed = 1 } = {}) {
  const a = -2.2 + hash(seed, 1) * 2.6;
  R.area(cx - r - 2, cy - r - 2, cx + r + 3, cy + r + 3, (x, y) => {
    const [dx, dy] = [x - cx, y - cy];
    const d = Math.hypot(dx, dy);
    if (d > r + 1) return;
    if (d > r - 1.2) return R.max(x, y, h0 + 2, 'latao');
    const along = dx * Math.cos(a) + dy * Math.sin(a);
    const needle = along > 0 && along < r - 2 && Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) < 0.7;
    const tick = d > r - 3 && Math.abs(Math.sin(Math.atan2(dy, dx) * 4)) < 0.22 && dy < r * 0.5;
    R.max(x, y, h0, needle || tick ? 'breu' : 'osso', needle ? 0.2 : 0.08);
  });
}

/** Engrenagem encostada na parede; `spokes` = raios (0 = disco cheio); `skin(x, y)` = o metal */
export function gear(R, cx, cy, r, teeth, { h0 = 3, seed = 1, spokes = 5, hole = 0.2, skin = (x, y) => iron(x, y, seed + 9, 0.52, 14) } = {}) {
  if (!R.touches(cx - r - 8, cy - r - 8, cx + r + 8, cy + r + 8)) return;
  const tooth = Math.max(4, (Math.PI * r) / teeth);
  R.area(cx - r - 7, cy - r - 7, cx + r + 8, cy + r + 8, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const d = Math.hypot(dx, dy);
    const a = Math.atan2(dy, dx) + seed;
    const f = ((((a / (Math.PI * 2)) * teeth) % 1) + 1) % 1;
    const wide = 0.5 - ((d - r + tooth * 0.4) / tooth) * 0.2;
    const inTooth = d < r + tooth * 0.55 && Math.abs(f - 0.5) < wide / 2;
    const rim = d < r - tooth * 0.4 && d > r * 0.74;
    const hub = d < r * 0.26 && d > r * hole * 0.5;
    const arm = spokes && d < r * 0.76 && Math.abs(Math.sin((a * spokes) / 2)) * d < r * 0.09;
    if (d > r - tooth * 0.4 ? !inTooth && d > r - tooth * 0.4 + 0.5 : !(rim || hub || arm || (!spokes && d < r))) return;
    const edge = rim ? Math.min(d - r * 0.74, r - tooth * 0.4 - d) : 3;
    const h = h0 + (hub ? 4.4 : arm && !rim ? 1.6 : 3) - smooth(2, 0, edge) * 1.2 + (fbm(x, y, 9, seed + 4) - 0.5);
    R.max(x, y, h, skin(x, y), hub ? 0.05 : 0);
  });
}

/** Chapas rebitadas cobrindo um trecho da parede */
export function plates(R, x0, y0, x1, y1, { w = 62, h = 46, h0 = 2, seed = 1, gone = 0.12 } = {}) {
  R.area(x0, y0, x1, y1, (x, y) => {
    const row = Math.floor((y - y0) / h);
    const off = (row % 2) * w * 0.5;
    const col = Math.floor((x - x0 + off) / w);
    if (hash(col, row, seed) < gone) return;
    const [u, v] = [(x - x0 + off) % w, (y - y0) % h];
    const d = Math.min(u, w - 1 - u, v, h - 1 - v);
    const rivet = d >= 3 && d <= 4 && (Math.min(u, w - 1 - u) === d ? v % 11 < 2 : u % 11 < 2) ? 1.5 : 0;
    const dent = Math.max(0, 1 - Math.hypot(u - w * hash(col, row, seed + 1), v - h * hash(col, row, seed + 2)) / 12);
    const rust = smooth(9, 0, d) * 0.12 + fbm(x, y * 0.6, 20, seed + 3);
    R.max(
      x,
      y,
      h0 + smooth(0, 2, d) * 1.6 + rivet - dent * 1.4,
      rust > 0.6 ? 'ferrugem' : 'ferro',
      (hash(col, row, seed + 4) - 0.5) * 0.12 - (d < 1 ? 0.14 : 0),
    );
  });
}
/** Respiro de lâminas inclinadas */
export function louver(R, x0, y0, w, h, { h0 = 3, seed = 1 } = {}) {
  R.area(x0 - 4, y0 - 4, x0 + w + 4, y0 + h + 4, (x, y) => {
    const d = Math.min(x - x0, x0 + w - 1 - x, y - y0, y0 + h - 1 - y);
    if (d < 0) return R.set(x, y, h0 + 2.6 + ((x + y) % 9 === 0 && d === -2 ? 1.2 : 0), iron(x, y, seed, 0.5));
    const v = (y - y0) % 7;
    R.set(x, y, v < 4 ? h0 - 1 + v * 0.8 : h0 - 7, v < 4 ? iron(x, y, seed, 0.6) : 'breu', v < 4 ? 0 : -0.1);
  });
}

/** Argola na parede com correntes e algemas abertas */
export function shackles(R, cx, y, { length = 46, seed = 1 } = {}) {
  if (!R.touches(cx - 22, y - 6, cx + 22, y + length + 14)) return;
  for (const s of [-1, 1]) {
    const x = cx + s * (9 + Math.floor(hash(seed, s + 3) * 4));
    const n = length - Math.floor(hash(seed, s + 5) * 16);
    R.area(x - 5, y - 5, x + 6, y + 6, (px, py) => {
      const d = Math.hypot(px - x, py - y);
      if (d < 5) R.max(px, py, 3 + (d < 2 ? 2 : 1), iron(px, py, seed));
    });
    chain(R, x, y + 4, y + n, 3);
    R.area(x - 7, y + n - 1, x + 8, y + n + 13, (px, py) => {
      const d = Math.hypot((px - x) / 1.1, py - y - n - 5);
      const a = Math.atan2(py - y - n - 5, px - x);
      if (Math.abs(d - 5) < 1.4 && !(a > 0.9 && a < 2)) R.max(px, py, 5 + round(d - 5, 1.5), 'ferro', 0.04);
    });
  }
}

/** Boca de fornalha: arco de tijolos com fogo dentro e porta gradeada; devolve onde ilumina */
export function furnace(R, cx, half, spring, bottom, { seed = 1, grate = true, depth = 9 } = {}) {
  const gap = ogive(cx, spring, half, half);
  if (R.touches(cx - half - 22, spring - half - 22, cx + half + 22, bottom + 8)) {
    R.area(cx - half - 16, spring - half - 16, cx + half + 17, bottom, (x, y) => {
      const q = gap(x + 0.5, y + 0.5);
      if (q <= -16) return;
      if (q <= 0) {
        // Duas voltas de aduelas de tijolo
        const ring = q > -8 ? 0 : 1;
        const s = y >= spring ? spring - y : Math.atan2(spring - y, Math.abs(x + 0.5 - cx)) * half;
        const f = (((s + ring * 4) % 9) + 9) % 9;
        const n = Math.floor((s + ring * 4) / 9);
        const h = 4 - ring + (hash(n, ring, seed + (x < cx ? 0 : 3)) - 0.5) * 1.2 - (f < 1.2 ? 1.8 : 0) - (q > -1 || (q < -7 && q > -9) ? 1.2 : 0);
        return R.max(x, y, h, hash(n, ring + 5, seed) < 0.3 ? 'pedraClara' : 'pedra', q > -3 ? 0.1 : 0);
      }
      const heat = clamp((y - spring + half) / (bottom - spring + half)) * 0.55 + fbm(x * 1.3, y * 0.8, 9, seed) * 0.6 - smooth(6, 0, q) * 0.4 - 0.3;
      R.set(x, y, -depth, 'brasa', heat);
    });
    if (grate) bars(R, [cx - half, spring - half, cx + half, bottom], gap, { step: 11, cross: [0.55], seed });
    // Soleira com cinza
    R.area(cx - half - 12, bottom - 6, cx + half + 13, bottom, (x, y) =>
      R.max(x, y, 6 - (y === bottom - 6 ? 1 : 0) + (fbm(x, y, 7, seed) - 0.5) * 1.4, 'pedraClara', 0.04),
    );
  }
  return [cx, bottom - half * 0.6];
}

/** Caldeira deitada: tambor rebitado com porta de fogo, manômetro e chaminé que sobe até `top` */
export function boiler(R, x0, x1, bottom, { h = 96, top = bottom - h - 60, seed = 1 } = {}) {
  const cy = bottom - h / 2 - 10;
  const r = h / 2;
  const chimney = x0 + (x1 - x0) * 0.78;
  if (!R.touches(x0 - 10, top, x1 + 10, bottom)) return;
  pipe(
    R,
    [
      [chimney, top],
      [chimney, cy],
    ],
    11,
    { h0: 6, seed: seed + 3 },
  );
  R.area(x0, cy - r - 2, x1, cy + r + 3, (x, y) => {
    const d = y + 0.5 - cy;
    if (Math.abs(d) > r) return;
    const end = Math.min(x - x0, x1 - 1 - x);
    const bulge = end < 14 ? Math.sqrt(Math.max(0, 1 - ((14 - end) / 14) ** 2)) : 1;
    if (Math.abs(d) > r * (0.72 + 0.28 * bulge)) return;
    const seam = (x - x0) % 58;
    const strap = seam < 9;
    const rivet = strap && (seam === 2 || seam === 6) && Math.floor(y + 200) % 7 < 2 ? 1.5 : 0;
    const h2 = 5 + round(d, r) * 0.34 * bulge + (strap ? 1.6 : 0) + rivet + (fbm(x, y, 12, seed) - 0.5) * 1.1;
    R.max(x, y, h2, iron(x, y * 0.8, seed + 5, 0.55, 18), d > r * 0.4 ? -0.08 : 0.02);
  });
  for (const x of [x0 + 24, x1 - 30])
    R.area(x - 9, bottom - 26, x + 10, bottom, (px, y) =>
      R.max(px, y, 7 - Math.abs(px - x) * 0.1 + ((y - bottom) % 8 === 0 ? -1.4 : 0), 'pedraClara', -0.04),
    );
  const door = x0 + (x1 - x0) * 0.34;
  R.area(door - 24, cy - 20, door + 25, cy + 22, (x, y) => {
    const [u, v] = [Math.abs(x + 0.5 - door) / 23, Math.abs(y + 0.5 - cy) / 20];
    const d = 1 - Math.max(u, v, (u + v) * 0.62);
    if (d <= 0) return;
    if (d < 0.2) return R.max(x, y, 24 + ((x + y) % 8 < 2 ? 1 : 0), iron(x, y, seed + 7, 0.6));
    const slot = (y - cy + 40) % 8 < 4;
    R.set(x, y, slot ? 14 : 23, slot ? 'brasa' : 'ferro', slot ? 0.1 + fbm(x, y, 6, seed) * 0.4 - 0.2 : 0);
  });
  gauge(R, Math.round(x0 + (x1 - x0) * 0.6), Math.round(cy - 14), 8, { h0: 25, seed });
  return [door, cy];
}

/** Armas penduradas em ganchos: espadas, machados, lanças e maças */
export function rack(R, x0, x1, y, { seed = 1, length = 62 } = {}) {
  if (!R.touches(x0 - 4, y - 6, x1 + 4, y + length + 10)) return;
  R.area(x0, y, x1, y + 6, (x, yy) => R.max(x, yy, 4 + round(yy - y - 2.5, 3.2) * 0.8 + (noise(x * 0.14, yy, 2, seed) - 0.5), 'madeira2'));
  const line = (xa, ya, xb, yb, r, h, mat, tone = 0) => {
    const len = Math.hypot(xb - xa, yb - ya);
    const [ux, uy] = [(xb - xa) / len, (yb - ya) / len];
    R.area(Math.min(xa, xb) - r - 1, Math.min(ya, yb) - r - 1, Math.max(xa, xb) + r + 2, Math.max(ya, yb) + r + 2, (x, yy) => {
      const p = (x + 0.5 - xa) * ux + (yy + 0.5 - ya) * uy;
      const q = Math.abs((yy + 0.5 - ya) * ux - (x + 0.5 - xa) * uy);
      if (p >= 0 && p <= len && q < r) R.max(x, yy, h + round(q, r) * 0.8, mat, tone);
    });
  };
  for (let x = x0 + 12, i = 0; x < x1 - 8; x += 17 + Math.floor(hash(i, 1, seed) * 7), i++) {
    const kind = Math.floor(hash(i, 2, seed) * 4);
    const len = length * (0.8 + hash(i, 3, seed) * 0.3);
    const tilt = (hash(i, 4, seed) - 0.5) * 6;
    if (hash(i, 5, seed) < 0.14) continue; // gancho vazio
    if (kind === 0) {
      line(x, y + 4, x, y + 15, 1.4, 6, 'madeira');
      line(x - 6, y + 16, x + 6, y + 16, 1.6, 7, 'latao');
      line(x, y + 17, x + tilt, y + len, 2.3, 6, 'ferro', 0.12);
    } else if (kind === 1) {
      line(x, y + 4, x + tilt * 0.6, y + len, 1.6, 6, 'madeira');
      R.area(x - 11, y + 8, x + 12, y + 28, (px, py) => {
        const [dx, dy] = [px + 0.5 - x, py + 0.5 - y - 18];
        const blade = Math.abs(dx) > 1.5 && Math.abs(dx) < 11 && Math.abs(dy) < 2.6 + Math.abs(dx) * 0.6 && Math.hypot(Math.abs(dx) - 2, dy) < 9.6;
        if (blade) R.max(px, py, 8 - Math.abs(dx) * 0.3, iron(px, py, seed + i, 0.62), 0.1);
      });
    } else if (kind === 2) {
      line(x, y + 10, x + tilt * 0.4, y + len + 8, 1.4, 6, 'madeira');
      R.area(x - 4, y - 6, x + 5, y + 14, (px, py) => {
        const v = (py - y + 6) / 20;
        const half = v < 0.7 ? v * 5 : (1 - v) * 11;
        if (Math.abs(px - x) < half) R.max(px, py, 9 - Math.abs(px - x) * 0.9, 'ferro', 0.14);
      });
    } else {
      line(x, y + 16, x + tilt * 0.4, y + len, 1.5, 6, 'madeira');
      R.area(x - 9, y + 4, x + 10, y + 22, (px, py) => {
        const [dx, dy] = [px + 0.5 - x, py + 0.5 - y - 13];
        const d = Math.hypot(dx, dy);
        const spike = Math.abs(Math.sin(Math.atan2(dy, dx) * 4)) < 0.34 && d < 8.6;
        if (d < 5.6 || spike) R.max(px, py, 7 + round(Math.min(d, 5.6), 5.8) * 0.8, 'ferro', 0.06);
      });
    }
  }
}

/** Grade fixa do jogo (bloqueia o corpo, deixa passar tiros), pintada no plano do chão: `cells` = "x,y" dos tiles */
export function lattice(R, plan, gid, tile) {
  for (let ty = 0; ty < plan.th; ty++)
    for (let tx = 0; tx < plan.tw; tx++) {
      if (plan.gid(tx, ty) !== gid || !R.touches(tx * tile, ty * tile, (tx + 1) * tile, (ty + 1) * tile)) continue;
      const same = (dx, dy) => plan.gid(tx + dx, ty + dy) === gid;
      const [x0, y0] = [tx * tile, ty * tile];
      R.area(x0, y0, x0 + tile, y0 + tile, (x, y) => {
        const [u, v] = [x - x0, y - y0];
        const frame = (u < 4 && !same(-1, 0)) || (u >= tile - 4 && !same(1, 0)) || (v < 4 && !same(0, -1)) || (v >= tile - 4 && !same(0, 1));
        const bar = u % 8 < 3;
        const cross = v % 16 >= 6 && v % 16 < 10;
        if (!frame && !bar && !cross) return;
        const rivet = frame && (u + v) % 8 < 2 && [1, 2].includes(Math.min(u, tile - 1 - u, v, tile - 1 - v)) ? 1.2 : 0;
        const h = frame ? 7 + rivet : cross ? 5.4 + round((v % 16) - 7.5, 2.4) * 0.6 : 3.4 + round((u % 8) - 1, 1.9);
        R.max(x, y, h, iron(x, y, 5, 0.6, 9), v < 1 && frame ? 0.14 : 0.03);
      });
    }
}

// ---------- fundição ----------
/** Alto-forno: torre de tijolo cintada de ferro, mais larga embaixo, com a boca de corrida acesa */
export function blastFurnace(R, cx, top, bottom, r, { seed = 1, h0 = 2 } = {}) {
  const tall = bottom - top;
  const half = (y) => r * (0.72 + 0.28 * smooth(top + tall * 0.3, bottom - tall * 0.16, y)) + (y > bottom - 14 ? 5 : 0);
  const mouth = { r: Math.round(r * 0.34), y: bottom - Math.round(r * 0.52) };
  if (!R.touches(cx - r - 20, top, cx + r + 20, bottom)) return;
  const gap = ogive(cx, mouth.y, mouth.r, mouth.r);
  const collarAt = bottom - tall * 0.42; // anel de ar quente, com os canos que descem para o forno
  R.area(cx - r - 8, top, cx + r + 9, bottom, (x, y) => {
    const d = x + 0.5 - cx;
    const w = half(y);
    if (Math.abs(d) > w) return;
    const q = gap(x + 0.5, y + 0.5);
    if (q > 0)
      return R.set(
        x,
        y,
        h0 + 2,
        'brasa',
        clamp((y - mouth.y + mouth.r) / (bottom - mouth.y + mouth.r)) * 0.5 + fbm(x, y, 7, seed) * 0.5 - 0.3 - smooth(4, 0, q) * 0.3,
      );
    // Tijolos que se estreitam para os lados, como num cilindro
    const around = (Math.asin(clamp(d / w, -1, 1)) / Math.PI) * w * 2;
    const course = Math.floor((y - top) / 9);
    const u = (((around + (course % 2) * 9) % 18) + 18) % 18;
    const joint = (y - top) % 9 < 1 || u < 1;
    const band = (y - top + 12) % 58;
    const bulge = round(d, w) * 0.34;
    if (band < 9) {
      const rivet = band > 2 && band < 6 && ((around % 12) + 12) % 12 < 2 ? 1.5 : 0;
      return R.max(x, y, h0 + bulge + 3 + (band === 0 || band === 8 ? -0.8 : 0) + rivet, iron(x, y, seed, 0.5));
    }
    const id = Math.floor((around + (course % 2) * 9) / 18) * 57 + course;
    const ring = q > -9 ? 2.2 - (q > -1.4 || q < -8 ? 1 : 0) : 0; // aduelas da boca
    R.max(
      x,
      y,
      h0 + bulge + ring - (joint && !ring ? 1.3 : 0) + (hash(id, 1, seed) - 0.5) * 0.9,
      joint && !ring ? 'junta' : hash(id, 2, seed) < 0.2 ? 'pedraClara' : hash(id, 3, seed) < 0.3 ? 'pedraUmida' : 'pedra',
      ring ? 0.1 : -0.1 * smooth(0.55, 0, (y - top) / tall),
    );
  });
  const at = Math.round(collarAt);
  const w = half(at) + 6;
  pipe(
    R,
    [
      [cx - w - 2, at],
      [cx + w + 2, at],
    ],
    7,
    { h0: h0 + r * 0.32, seed: seed + 3 },
  );
  for (const s of [-0.72, -0.26, 0.26, 0.72])
    pipe(
      R,
      [
        [Math.round(cx + s * w), at],
        [Math.round(cx + s * w), at + 34],
      ],
      3,
      { h0: h0 + r * 0.33, seed: seed + 5 },
    );
}

/** Panela de fundição pendurada: balde rebitado cheio de metal em brasa, presa pela forquilha a uma corrente que vem de `hook` */
export function ladle(R, cx, rim, r, { hook = rim - r * 1.6, seed = 1, h0 = 9 } = {}) {
  const tall = r * 1.5;
  const lip = r * 0.24;
  if (!R.touches(cx - r - 12, hook, cx + r + 12, rim + tall + 4)) return;
  chain(R, cx, hook, Math.round(rim - r * 1.15), h0 - 2);
  R.area(cx - r - 10, rim - r * 1.3, cx + r + 11, rim + tall + 2, (x, y) => {
    const d = x + 0.5 - cx;
    const v = (y - rim) / tall;
    // Forquilha: travessa em cima e uma haste de cada lado, até os munhões
    const bar = Math.abs(y - (rim - r * 1.08)) < 3.4 && Math.abs(d) < r + 7;
    const arm = Math.abs(Math.abs(d) - r - 4) < 2.6 && y > rim - r * 1.1 && y < rim + tall * 0.3;
    if (bar || arm)
      R.max(x, y, h0 + 3 + (bar ? round(y - rim + r * 1.08, 3.6) * 0.6 : round(Math.abs(d) - r - 4, 2.8) * 0.7), iron(x, y, seed + 1, 0.6), 0.03);
    if (Math.hypot(Math.abs(d) - r - 4, y - rim - tall * 0.26) < 5) R.max(x, y, h0 + 7, 'ferro', 0.05);
    const rimAt = (d / (r + 1)) ** 2 + ((y - rim) / lip) ** 2;
    if (rimAt < 1)
      return R.set(
        x,
        y,
        rimAt < 0.7 ? h0 + 4 : h0 + r * 0.5 + 3,
        rimAt < 0.7 ? 'brasa' : 'ferro',
        rimAt < 0.7 ? 0.36 - rimAt * 0.35 + (fbm(x, y * 2, 7, seed) - 0.5) * 0.4 : 0.12,
      );
    if (v < 0 || v > 1) return;
    const w = r * (1 - 0.24 * v) * (v > 0.84 ? Math.sqrt(Math.max(0, 1 - ((v - 0.84) / 0.17) ** 2 * 0.6)) : 1);
    if (Math.abs(d) > w) return;
    const band = [0.16, 0.6].some((b) => Math.abs(v - b) < 0.05);
    const rivet = band && (((Math.asin(d / w) * w) % 9) + 9) % 9 < 2 && Math.abs((v * tall) % 5) < 2 ? 1.2 : 0;
    // Metal que escorreu da borda e esfriou
    const drip = v < 0.2 + 0.34 * hash(Math.floor(x / 3), 1, seed) && hash(Math.floor(x / 3), 2, seed) < 0.3;
    R.max(
      x,
      y,
      h0 + round(d, w) * 0.5 + (band ? 1.8 : 0) + rivet + (drip ? 1 : 0),
      drip && v < 0.12 ? 'brasa' : iron(x, y, seed + 2, 0.55),
      drip && v < 0.12 ? -0.1 : 0,
    );
  });
}

/** Trilho suspenso com carrinhos: viga corrida, presa ao teto por tirantes; `trolleys` = x de cada carrinho */
export function rail(R, x0, x1, y, top, { trolleys = [], seed = 1, h0 = 9 } = {}) {
  if (!R.touches(x0, top, x1, y + 26)) return;
  for (let x = x0 + 40; x < x1 - 20; x += 128) {
    R.area(x - 2, top, x + 3, y, (px, py) => R.max(px, py, h0 - 1 + round(px - x, 2.6), iron(px, py, seed), 0.02));
    R.area(x - 7, y - 6, x + 8, y, (px, py) => R.max(px, py, h0 + 1.5 - Math.abs(px - x) * 0.12, iron(px, py, seed + 1), 0.04));
  }
  girder(R, x0, x1, y, 12, { h0, seed, drip: false });
  for (const cx of trolleys)
    R.area(cx - 17, y + 3, cx + 18, y + 24, (x, yy) => {
      const wheel = Math.min(Math.hypot(x - cx + 11, yy - y - 8), Math.hypot(x - cx - 11, yy - y - 8));
      if (wheel < 5.4) return R.max(x, yy, h0 + 9 - (wheel < 1.6 ? -1 : wheel > 4 ? 0.6 : 0), 'ferro', 0.08);
      const w = 15 - Math.max(0, yy - y - 15) * 1.3;
      if (yy > y + 7 && Math.abs(x - cx) < w) R.max(x, yy, h0 + 6.4, iron(x, yy, seed + 4, 0.5));
    });
}
