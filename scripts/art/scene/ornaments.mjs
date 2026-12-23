// Ornamentos e vãos das paredes do fundo: frisos, estandartes, janelas abertas para a paisagem, vitrais e nichos; e o que
// fica pendurado nelas: correntes, raízes e teias.
import { fbm, hash, noise, smooth } from './noise.mjs';
import { arch, ogive, skull } from './architecture.mjs';

/** Friso de arquinhos embaixo de uma cornija; `rise` = altura da ponta (igual à meia largura, 10, fica redondo) */
export function arcade(R, x0, x1, y, step = 26, rise = 12) {
  const n = Math.floor((x1 - x0) / step);
  const off = x0 + (x1 - x0 - n * step) / 2;
  for (let k = 0; k < n; k++) {
    const cx = off + step * (k + 0.5);
    const half = step / 2 - 3;
    const gap = ogive(cx, y + 15, half, rise);
    R.area(cx - step / 2, y, cx + step / 2, y + 30, (x, yy) => {
      const q = gap(x + 0.5, yy + 0.5);
      if (yy > y + 15 && q < 0) {
        const u = (yy - y - 15) / 13; // mísula que afina para baixo
        if (Math.abs(x + 0.5 - cx) >= half - 1 + u * 4) R.max(x, yy, 3.4 - u * 2.4, 'pedraClara');
        return;
      }
      if (q <= 0) R.max(x, yy, 3 + (q > -2.5 ? 1.2 : 0) + (fbm(x, yy, 7, 31) - 0.5) * 1.2, 'pedraClara', 0.02);
    });
  }
}

/** Fileira de crânios encaixados na parede; r = tamanho */
export function skullFrieze(R, x0, x1, y, r = 5.4) {
  if (!R.touches(x0, y - r - 3, x1, y + r + 6)) return;
  R.area(x0, y - r - 3, x1, y + r + 6, (x, yy) => R.set(x, yy, -1.5 + (fbm(x, yy, 6, 9) - 0.5), 'breu', -0.02));
  const step = r * 2 + 1.6;
  for (let k = 0; x0 + (k + 0.5) * step < x1; k++) {
    if (hash(k, y, 5) < 0.07) continue;
    const drop = hash(k, y, 6) < 0.3 ? 1 : 0;
    skull(R, Math.round(x0 + (k + 0.5) * step), y + drop, r, 1, hash(k, y, 7) < 0.5 ? 1 : -1, (hash(k, y, 8) - 0.5) * 0.16 - 0.04);
  }
}

/** Estandarte rasgado com franja, barra dourada e emblema (sol partido por uma lâmina) */
export function banner(R, cx, y, w, length, seed = 1) {
  R.area(cx - w / 2 - 5, y - 4, cx + w / 2 + 6, y, (x, yy) => R.max(x, yy, 30 - Math.abs(yy - y + 2.6) * 1.2, 'ferro'));
  R.area(cx - w / 2 - 3, y, cx + w / 2 + 4, y + length + 14, (x, yy) => {
    const v = (yy - y) / length;
    const u = (x + 0.5 - cx - Math.sin(v * 5 + seed) * 1.6 * v) / (w / 2);
    if (Math.abs(u) > 1) return;
    const hem = length * (1 - 0.1 * (1 - Math.abs(u))) - hash(Math.floor((u + 1) * 6), seed) * 16 - fbm(x, 1, 5, seed) * 9;
    if (yy - y > hem || (v > 0.25 && fbm(x * 1.2, yy, 11, seed + 5) > 0.77)) return; // barra desfiada e furos
    const fold = Math.sin(u * 6.5 + v * 1.4 + seed) * 1.5 * (0.35 + v) + Math.sin(u * 13 + seed) * 0.5 * v;
    const gold = (Math.abs(u) > 0.8 && Math.abs(u) < 0.92) || emblem(u * (w / 2), yy - y - length * 0.36, w * 0.2);
    R.max(x, yy, 26 + fold + (noise(x, yy, 2, seed) - 0.5) * 0.5, gold ? 'ouro' : 'pano', -v * 0.12);
  });
}
const emblem = (x, y, r) => {
  const d = Math.hypot(x, y);
  const ray = Math.abs((((Math.atan2(y, x) / Math.PI) * 6 + 24) % 1) - 0.5) < 0.2;
  const ring = d < r && d > r * 0.62;
  const sun = d >= r + 1.4 && d < r * 1.6 && ray;
  const blade = Math.abs(x) < 1.3 && y > -r * 1.9 && y < r * 2.9;
  const guard = Math.abs(y - r * 1.55) < 1.2 && Math.abs(x) < r * 0.7;
  return ring || sun || blade || guard;
};

// ---------- vãos ----------
/** Janela ogival aberta para a paisagem, com parapeito; o arco nasce em `spring` e a base fica em `bottom` */
export function opening(R, cx, half, spring, rise, bottom, { seed = 1, sill = 24 } = {}) {
  if (!R.touches(cx - half - 20, spring - rise - 24, cx + half + 20, bottom)) return;
  const gap = arch(R, cx, spring, half, rise, bottom, { seed, band: 14 });
  R.area(cx - half - 1, spring - rise - 2, cx + half + 2, bottom, (x, y) => {
    if (gap(x + 0.5, y + 0.5) <= 0) return;
    // Espessura da parede: aparece à esquerda e em cima
    if (gap(x + 0.5 - 7, y + 0.5 - 3) > 0) return R.clear(x, y);
    R.set(x, y, -4 + (fbm(x, y, 8, seed) - 0.5) * 1.5 - (y % 15 === 0 ? 1.4 : 0), 'pedraUmida', -0.12);
  });
  R.area(cx - half, bottom - sill, cx + half + 1, bottom, (x, y) => {
    const v = y - (bottom - sill);
    const h = 1.2 + (v < 6 ? 2.6 : 0) - ((x + 8) % 34 < 1 ? 1.6 : 0) + (fbm(x, y, 8, seed + 4) - 0.5) * 1.6;
    R.set(x, y, h, v < 6 ? 'pedraClara' : 'pedra', v < 1 ? 0.08 : 0);
  });
}

/** Vitral ogival: caixilho de pedra escuro contra a luz, rosácea e lancetas com losangos e medalhões */
export function stainedGlass(R, cx, half, spring, rise, bottom, { seed = 1, colors = ['vidroAzul', 'vidroVerde', 'vidroAmbar'] } = {}) {
  if (!R.touches(cx - half - 20, spring - rise - 24, cx + half + 20, bottom)) return;
  const big = half > 50;
  const gap = arch(R, cx, spring, half, rise, bottom, { seed, band: big ? 14 : 11 });
  const lancets = big ? 3 : 2;
  const step = (2 * half) / lancets;
  const top = spring - rise;
  const roseY = spring - rise * 0.32;
  const roseR = half * (big ? 0.44 : 0.4);
  const lancet = ogive(0, spring + roseR * 0.72, step / 2 - 1.4, step * 0.5);
  R.area(cx - half - 1, top - 2, cx + half + 2, bottom, (x, y) => {
    const q = gap(x + 0.5, y + 0.5);
    if (q <= 0) return;
    const dx = x + 0.5 - cx;
    const rose = Math.hypot(dx, y + 0.5 - roseY);
    const lx = ((dx + half) % step) - step / 2;
    const frame = q < 2.4;
    if (frame || Math.abs(rose - roseR) < 1.7 || (rose >= roseR && lancet(lx, y + 0.5) < 0.6))
      return R.set(x, y, frame ? 2.2 : 1.6, 'pedraUmida', frame ? -0.05 : -0.3);
    // Luz de fora: mais forte no meio
    const glow = 0.3 * Math.exp(-((dx / (half * 0.9)) ** 2) - (((y - top) / (bottom - top) - 0.36) / 0.4) ** 2) - 0.16;
    let color = colors[0];
    let tone = glow;
    let lead = false;
    if (rose < roseR) {
      const petal = (Math.atan2(y + 0.5 - roseY, dx) / Math.PI + 1) * 8;
      lead = petal % 1 < 1.17 / (rose + 2) || Math.abs(rose - roseR * 0.42) < 0.8;
      color = rose < roseR * 0.42 ? colors[2] : colors[Math.floor(petal) % 2];
      tone += 0.12;
    } else {
      const v = y - spring - roseR;
      const border = step / 2 - Math.abs(lx);
      const cell = step * 1.02;
      const mv = (((v % cell) + cell) % cell) - cell / 2;
      const r = step * 0.27;
      const leaf = [
        [r * 0.55, 0],
        [-r * 0.55, 0],
        [0, r * 0.55],
        [0, -r * 0.55],
      ];
      const medal = Math.min(...leaf.map(([a, b]) => Math.hypot(lx - a, mv - b))) - r * 0.62;
      const core = Math.hypot(lx, mv);
      if (border < 5.2) {
        const band = (v + 4000) / 9;
        color = colors[Math.floor(band) % 2];
        lead = border > 4.2 || (v + 4000) % 9 < 1;
        tone += 0.05;
      } else if (medal < 0) {
        color = core < r * 0.42 ? colors[2] : colors[1];
        lead = medal > -1 || Math.abs(core - r * 0.42) < 0.6 || (core > r * 0.42 && Math.min(Math.abs(lx), Math.abs(mv)) < 0.6);
        tone += 0.08;
      } else {
        const P = 7; // lado dos losangos
        const wrap = (t) => ((t % P) + P) % P;
        const pane = hash(
          Math.floor((lx + mv) / P),
          Math.floor((lx - mv) / P) + Math.floor((dx + half) / step) * 17 + Math.floor((v + 4000) / cell) * 5,
          seed,
        );
        lead = wrap(lx + mv) < 1 || wrap(lx - mv) < 1;
        tone += (pane - 0.5) * 0.3 - 0.08;
        if (pane < 0.03) return R.clear(x, y); // vidro que faltou
      }
    }
    if (lead) R.set(x, y, 0, 'breu');
    else R.set(x, y, 0.4, color, tone);
  });
}

/** Nicho ogival na parede (para estátuas e velas) */
export function niche(R, cx, half, spring, rise, bottom, { seed = 1, depth = 8, band = 11 } = {}) {
  if (!R.touches(cx - half - 20, spring - rise - 24, cx + half + 20, bottom)) return;
  const gap = arch(R, cx, spring, half, rise, bottom, { seed, band });
  R.area(cx - half - 1, spring - rise - 1, cx + half + 2, bottom, (x, y) => {
    const q = gap(x + 0.5, y + 0.5);
    if (q <= 0) return;
    const shaded = gap(x + 0.5 - 5, y + 0.5 - 6) < 0;
    R.set(x, y, -depth * smooth(0, 7, q) + (fbm(x, y, 9, 3) - 0.5) * 1.4 - ((y + 3) % 19 === 0 ? 1.2 : 0), 'pedraUmida', shaded ? -0.28 : -0.16);
  });
}

// ---------- pendurados ----------
/** Corrente: alterna elo de frente e de lado */
export function chain(R, cx, y0, y1, h0 = 3) {
  if (!R.touches(cx - 4, y0, cx + 4, y1)) return;
  for (let y = y0; y < y1; y++) {
    const k = (y - y0) % 11;
    if (k < 7)
      for (let dx = -3; dx <= 3; dx++) {
        const off = Math.abs(Math.hypot(dx / 2.7, (k - 3) / 3.6) - 0.8);
        if (off < 0.3) R.max(cx + dx, y, h0 + 1.8 - off * 4, 'ferro');
      }
    else for (let dx = -1; dx <= 0; dx++) R.max(cx + dx, y, h0 + 1.6, 'ferro', 0.04);
    if (k === 6 || k === 10) for (let dx = -1; dx <= 0; dx++) R.max(cx + dx, y, h0 + 2.4, 'ferro', 0.06);
  }
}
/** Raiz que desce do teto: caminho torto que afina e se divide */
export function root(R, x, y, length, r, seed) {
  let [cx, cy] = [x, y];
  let lean = (hash(seed, 1) - 0.5) * 0.7;
  for (let k = 0; k < length; k++) {
    const q = r * (1 - k / length) + 0.5;
    for (let dx = -Math.ceil(q); dx <= q; dx++) {
      const u = dx / (q + 0.4);
      if (Math.abs(u) > 1) continue;
      const h = 3 + Math.sqrt(1 - u * u) * q + (noise(dx + seed, k * 0.2, 2, seed) - 0.5);
      R.max(Math.round(cx) + dx, Math.round(cy), h, fbm(cx, cy, 14, seed) > 0.6 ? 'musgo' : 'madeira2', -0.04);
    }
    lean = (lean + (hash(seed, k) - 0.5) * 0.36) * 0.95;
    cx += Math.sin(lean) * 0.9;
    cy += 0.55 + Math.cos(lean) * 0.45;
    if (r > 1.2 && hash(seed, k, 9) < 0.045) root(R, cx, cy, (length - k) * 0.7, q * 0.6, seed * 7 + k);
  }
}
/** Teia de aranha num canto: (sx, sy) = para onde abre */
export function web(R, x, y, r, sx, sy, seed = 1) {
  if (!R.touches(x - r * 1.2, y - r * 1.2, x + r * 1.2, y + r * 1.2)) return;
  const thread = ([xa, ya], [xb, yb]) => {
    const n = Math.ceil(Math.hypot(xb - xa, yb - ya));
    for (let i = 0; i <= n; i++) R.max(Math.round(xa + ((xb - xa) * i) / n), Math.round(ya + ((yb - ya) * i) / n), 5, 'teia');
  };
  const spokes = [0, 0.22, 0.45, 0.7, 1].map((u, i) => {
    const a = (u * Math.PI) / 2;
    const q = r * (0.75 + hash(i, seed) * 0.35);
    return [x + Math.cos(a) * q * sx, y + Math.sin(a) * q * sy];
  });
  for (const p of spokes) thread([x, y], p);
  for (const f of [0.34, 0.6, 0.86])
    for (let i = 0; i < spokes.length - 1; i++) {
      const [a, b] = [spokes[i], spokes[i + 1]];
      const on = (p, k) => [x + (p[0] - x) * k, y + (p[1] - y) * k];
      const sag = on([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], f * 0.88);
      thread(on(a, f), sag);
      thread(sag, on(b, f));
    }
}

/** Porta por onde se chegou: duas folhas de madeira e ferro, fechadas */
export function shutDoor(R, cx, half, spring, rise, bottom, { seed = 1 } = {}) {
  if (!R.touches(cx - half - 20, spring - rise - 24, cx + half + 20, bottom)) return;
  const gap = arch(R, cx, spring, half, rise, bottom, { seed, band: 13, h0: 3 });
  const tall = bottom - spring + rise;
  R.area(cx - half - 1, spring - rise - 1, cx + half + 2, bottom, (x, y) => {
    if (gap(x + 0.5, y + 0.5) <= 0) return;
    const u = Math.abs(x + 0.5 - cx);
    const strap = [0.3, 0.6, 0.9].some((k) => Math.abs(y - (bottom - tall + tall * k)) < 2.6);
    const plank = u % 7;
    const nail = strap && plank > 2 && plank < 4 && y % 2 === 0;
    const ring = Math.abs(Math.hypot(u - 7, y - bottom + tall * 0.42) - 3.6) < 1;
    if (u < 0.9) return R.set(x, y, -1, 'breu');
    const h = 2 + (strap ? 1.8 : (noise(x * 1.4, y * 0.14, 2, seed) - 0.5) * 1.3) + (nail ? 1.2 : 0) + (ring ? 2.6 : 0) - (plank < 1 && !strap ? 1.6 : 0);
    R.set(x, y, h, strap || ring ? 'ferro' : fbm(x, y * 0.3, 16, seed) > 0.6 ? 'madeira2' : 'madeira', -0.03);
  });
}

/** Porta de saída: arco de pedra com um crânio na ponta, folha de madeira e ferro aberta e uma escada que desce no escuro */
export function doorway(R, cx, half, spring, rise, bottom, { seed = 1 } = {}) {
  if (!R.touches(cx - half - 20, spring - rise - 24, cx + half + 20, bottom)) return;
  const gap = arch(R, cx, spring, half, rise, bottom, { seed, band: 13, h0: 3 });
  const leaf = half * 0.62; // a folha aberta ocupa a esquerda do vão
  R.area(cx - half - 1, spring - rise - 1, cx + half + 2, bottom, (x, y) => {
    const q = gap(x + 0.5, y + 0.5);
    if (q <= 0) return;
    const u = x - (cx - half);
    if (u < leaf) {
      const strap = [0.24, 0.62, 0.9].some((k) => Math.abs(y - (spring - rise * 0.4 + (bottom - spring + rise * 0.4) * k)) < 2.4);
      const plank = u % 6;
      const nail = strap && plank > 2 && plank < 4 && y % 2 === 0;
      const h = 2 + u * 0.1 + (strap ? 1.6 : (noise(x * 1.4, y * 0.14, 2, seed) - 0.5) * 1.3) + (nail ? 1.2 : 0) - (plank < 1 && !strap ? 1.6 : 0);
      return R.set(x, y, h, strap ? 'ferro' : 'madeira', u > leaf - 1.5 ? 0.12 : -0.04);
    }
    // Degraus que descem: cada vez mais fundos e escuros
    const v = (bottom - 1 - y) / 7;
    const step = Math.floor(v);
    if (step > 4) return R.set(x, y, -12, 'breu', -0.1);
    const nose = v - step > 0.72;
    R.set(x, y, -3 - step * 2 + (nose ? 1.4 : 0) + (fbm(x, y, 7, seed) - 0.5), nose ? 'pedraClara' : 'pedraUmida', -0.05 - step * 0.08);
  });
  skull(R, cx, spring - rise - 7, 7.5, 9, -1, 0.03);
}
