// Peças do Palácio Inundado, em relevo: um gótico de gente do mar, com cabos e nós de pedra, colunas torsas, conchas, a
// esfera armilar e o ouro por cima do mármore.
import { crack } from './architecture.mjs';
import { Ink } from './ink.mjs';
import { clamp, fbm, hash, noise, smooth } from './noise.mjs';
import { curve } from './organic.mjs';

const TAU = Math.PI * 2;
const frac = (v) => v - Math.floor(v);
/** Meia-cana: altura de um cilindro de raio `r` a `u` px do eixo */
const round = (u, r) => Math.sqrt(Math.max(0, 1 - (u / (r + 0.3)) ** 2)) * r;
/** Barriga de um cordão entre dois sulcos: 0 no sulco, 1 no meio (`f` de 0 a 1) */
const strand = (f) => Math.sqrt(Math.max(0, 1 - (f * 2 - 1) ** 2));

// ---------- cabos e conchas ----------
/** Cabo torcido de pedra pela lista de pontos, com raio `r` */
export function cord(R, points, r, { h0 = 4, mat = 'pedraClara', tone = 0, lay = 2.6 } = {}) {
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
  if (!R.touches(Math.min(...xs) - r - 2, Math.min(...ys) - r - 2, Math.max(...xs) + r + 2, Math.max(...ys) + r + 2)) return;
  let walked = 0;
  for (let k = 1; k < points.length; k++) {
    const [[ax, ay], [bx, by]] = [points[k - 1], points[k]];
    const long = Math.hypot(bx - ax, by - ay);
    if (long < 1e-6) continue;
    const [ux, uy] = [(bx - ax) / long, (by - ay) / long];
    const n = Math.max(1, Math.ceil(long * 2));
    for (let j = 0; j < n; j++) {
      const p = (long * j) / n;
      for (let q = -r; q <= r; q += 0.5) {
        const u = q / r;
        const f = frac((walked + p) / (r * lay) + u * 0.5);
        const groove = f < 0.16 || f > 0.9;
        const h = h0 + Math.sqrt(1 - u * u) * r * 0.9 + strand(f) * r * 0.24 - (groove ? r * 0.3 : 0);
        R.max(Math.floor(ax + ux * p - uy * q), Math.floor(ay + uy * p + ux * q), h, mat, tone - (groove ? 0.12 : 0));
      }
    }
    walked += long;
  }
}
/** Pontos de um arco de círculo, de `a0` a `a1` (radianos; -π/2 é em cima) */
export const arc = (cx, cy, r, a0, a1) => {
  const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) * r));
  return Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos(a0 + ((a1 - a0) * i) / n) * r, cy + Math.sin(a0 + ((a1 - a0) * i) / n) * r]);
};
/** Nó: duas alças que se cruzam em volta de (cx, cy) */
export function knot(R, cx, cy, size, { r = 2.4, h0 = 7, mat = 'pedraClara', tone = 0 } = {}) {
  const loop = Array.from({ length: 61 }, (_, i) => {
    const t = (i / 60) * TAU;
    return [cx + Math.sin(t) * size, cy + Math.sin(t * 2) * size * 0.5];
  });
  cord(R, loop, r, { h0, mat, tone });
  R.area(cx - r * 1.6, cy - r * 1.8, cx + r * 1.6 + 1, cy + r * 1.8 + 1, (x, y) => {
    const u = Math.abs(x + 0.5 - cx);
    if (u < r * 1.5) R.max(x, y, h0 + r * 1.3 + round(u, r * 1.5) * 0.5 - (Math.floor(y - cy + 90) % 3 === 0 ? 1 : 0), mat, tone + 0.03);
  });
}
/** Vieira: leque com nervuras e a dobradiça em (cx, cy); abre para cima, ou para baixo com `up` = -1 */
export function scallop(R, cx, cy, r, { h0 = 4, mat = 'pedraClara', up = 1, ribs = 9, tone = 0 } = {}) {
  R.area(cx - r - 2, cy - r - 2, cx + r + 3, cy + r + 3, (x, y) => {
    const [u, v] = [x + 0.5 - cx, (cy - y - 0.5) * up];
    if (v < -r * 0.14) return;
    const d = Math.hypot(u, v);
    const f = frac((Math.atan2(Math.max(0, v), u) / Math.PI) * ribs);
    const rib = strand(f);
    if (d > r * (0.92 + 0.08 * rib)) return;
    if (d < r * 0.2) return R.max(x, y, h0 + r * 0.24 + round(d, r * 0.2) * 0.6, mat, tone + 0.02);
    const growth = frac(d / Math.max(4, r * 0.22)) < 0.14 ? 0.6 : 0;
    const dome = Math.sin(Math.min(1, d / r) * Math.PI * 0.7) * r * 0.26;
    R.max(x, y, h0 + dome + rib * (d / r) * Math.max(1.6, r * 0.1) - growth, mat, tone - (rib < 0.5 ? 0.12 : 0));
  });
}

/** Esfera armilar: anéis dos meridianos, a faixa inclinada do zodíaco e o eixo com duas pontas */
export function armillary(R, cx, cy, r, { h0 = 6, mat = 'dourado', tone = 0 } = {}) {
  /** Distância até uma elipse de semieixos (a, b) */
  const ring = (u, v, a, b) => {
    const k = Math.hypot(u / a, v / b);
    return k < 1e-3 ? Math.min(a, b) : (Math.hypot(u, v) * Math.abs(k - 1)) / k;
  };
  const [c, s] = [Math.cos(0.41), Math.sin(0.41)];
  const wire = Math.max(0.8, r * 0.055);
  R.area(cx - r * 1.3 - 2, cy - r * 1.3 - 2, cx + r * 1.3 + 3, cy + r * 1.3 + 3, (x, y) => {
    const [u, v] = [x + 0.5 - cx, y + 0.5 - cy];
    const [p, q] = [u * c + v * s, v * c - u * s]; // girado com o eixo da Terra
    const d = Math.hypot(u, v);
    let h = -1;
    let lift = 0;
    if (Math.abs(d - r * 0.95) < r * 0.07 + 0.4) h = 4;
    const band = ring(p, q, r * 0.92, r * 0.3);
    if (band < r * 0.085 + 0.3) [h, lift] = [Math.max(h, q > 0 ? 6.4 : 1.4), q > 0 && frac((p / r) * 5) < 0.2 ? -1 : 0];
    if (ring(u, v, r * 0.9, r * 0.2) < wire) h = Math.max(h, v > 0 ? 5 : 1);
    if (ring(u, v, r * 0.36, r * 0.93) < wire) h = Math.max(h, u > 0 ? 4.6 : 1.2);
    if (Math.abs(p) < wire && Math.abs(q) < r * 1.2) h = Math.max(h, 2.6);
    if (Math.hypot(p, Math.abs(q) - r * 1.2) < r * 0.1 + 0.6) h = 5;
    if (d < r * 0.2) h = Math.max(h, 2 + round(d, r * 0.2));
    if (h >= 0) R.max(x, y, h0 + h + lift, mat, tone + (h < 2 ? -0.16 : 0.02) - (v / r) * 0.05);
  });
}

// ---------- colunas ----------
/**
 * Coluna torsa: base oitavada, fuste de três cabos enrolados com um fio de ouro nos sulcos, um nó a meia altura e capitel de
 * conchas. `r` = raio do fuste.
 */
export function twisted(R, cx, y0, y1, r, { seed = cx, h0 = 4, mat = 'pedraClara', gilt = true, belt = 0.52, tone = 0 } = {}) {
  if (!R.touches(cx - r - 14, y0, cx + r + 15, y1)) return;
  const [cap, base] = [Math.round(r * 1.9), Math.round(r * 1.7)];
  const shaft = [y0 + cap, y1 - base];
  const waist = Math.round(shaft[0] + (shaft[1] - shaft[0]) * belt);
  const tied = shaft[1] - shaft[0] > r * 9;
  const damp = (x, y) => (fbm(x, y * 0.4, 40, seed + 11) > 0.66 ? 'pedraUmida' : mat);
  R.area(cx - r - 9, y0, cx + r + 10, y1, (x, y) => {
    const dx = x + 0.5 - cx;
    const a = Math.abs(dx);
    const grain = (fbm(x, y, 7, seed) - 0.5) * 1.1;
    if (y < shaft[0]) {
      // Ábaco com filete e o cálice que se abre
      const t = y - y0;
      if (t < 6) {
        if (a < r + 7 - (t > 3 ? 1.5 : 0))
          R.max(x, y, h0 + r + 3 - (t === 0 ? 1.4 : 0) + grain * 0.6, t === 4 && gilt ? 'dourado' : mat, tone + (t ? 0.02 : 0.12));
        return;
      }
      const k = (t - 6) / (cap - 6);
      const half = r + 5.5 * (1 - k) ** 1.5;
      if (a < half) R.max(x, y, h0 + round(dx, half) * 0.8 + (k > 0.86 ? 2 : 0) + grain, k > 0.86 && gilt ? 'dourado' : mat, tone - 0.05);
      return;
    }
    if (y >= shaft[1]) {
      // Dois toros e o plinto oitavado
      const up = (y1 - 1 - y) / base;
      if (up < 0.46) {
        const half = r + 7;
        if (a < half)
          R.max(
            x,
            y,
            h0 + r * 0.7 + 4 - (a > half * 0.55 ? (a - half * 0.55) * 0.55 : 0) - (up > 0.42 ? 1.2 : 0) + grain,
            mat,
            tone - (a > half * 0.55 ? 0.05 : 0),
          );
        return;
      }
      const half = r + (up < 0.74 ? 4 : 1.6);
      const roll = up < 0.74 ? (up - 0.46) / 0.28 : (up - 0.74) / 0.26;
      if (a < half) R.max(x, y, h0 + round(dx, half) * 0.8 + strand(clamp(roll)) * 3 + grain, up > 0.74 && up < 0.84 && gilt ? 'dourado' : mat, tone);
      return;
    }
    const near = Math.abs(y - waist);
    if (tied && near < 7) {
      // Cinta de cabos em volta do meio
      const f = frac((y - waist + 7) / 4.7);
      if (a < r + 2.4)
        R.max(
          x,
          y,
          h0 + round(dx, r + 2.4) * 0.8 + 2.4 + strand(f) * 1.6 - (frac(dx / 3.4 + (y - waist) * 0.2) < 0.2 ? 0.8 : 0),
          near < 2.6 && gilt ? 'dourado' : mat,
          tone + 0.02,
        );
      return;
    }
    const turn = Math.asin(clamp(dx / r, -1, 1)) / TAU;
    const f = frac((y / (r * 5.2) + turn) * 3);
    const bulge = strand(f);
    if (a > r * (0.9 + 0.1 * bulge)) return;
    const thread = gilt && (f < 0.07 || f > 0.93);
    R.max(
      x,
      y,
      h0 + round(dx, r) * 0.85 + bulge * r * 0.24 + (thread ? 0.8 : 0) + grain,
      thread ? 'dourado' : damp(x, y),
      tone - (bulge < 0.45 && !thread ? 0.14 : 0),
    );
  });
  for (const s of [-1, 0, 1])
    scallop(R, cx + s * r * 0.86, y0 + cap - 3, r * 0.56, { h0: h0 + r * (s ? 0.6 : 0.95), ribs: 5, mat: gilt && !s ? 'dourado' : mat, tone });
}

// ---------- vãos ----------
/** Vão lobado: um arco alto no meio e um menor de cada lado; positivo dentro */
export const lobed = (cx, half, spring) => (x, y) => {
  const u = Math.abs(x - cx);
  const top = half * 0.62 - Math.hypot(u, y - spring + half * 0.56);
  const side = half * 0.5 - Math.hypot(u - half * 0.5, y - spring);
  return Math.max(top, side, y > spring ? half - u : -1e3);
};
/** Quanto o vão lobado sobe acima de `spring` */
export const lobedRise = (half) => half * 1.18;

/**
 * Janela do palácio: vão lobado com um toro liso e um cabo torcido em volta, colunelos com nós dos lados e a esfera armilar
 * em cima. Aberta para o mar; `depth` = grossura do muro que aparece. Devolve o vão.
 */
export function portal(R, cx, half, spring, bottom, { seed = cx, sill = 24, band = 14, depth = 9, crest = true, posts = true, h0 = 1 } = {}) {
  const gap = lobed(cx, half, spring);
  const top = spring - lobedRise(half);
  if (!R.touches(cx - half - 40, top - 50, cx + half + 40, bottom)) return gap;
  R.area(cx - half - band - 2, top - band - 2, cx + half + band + 3, bottom, (x, y) => {
    const q = gap(x + 0.5, y + 0.5);
    if (q <= -band) return;
    if (q > 0) {
      if (sill && y >= bottom - sill) {
        const v = y - bottom + sill;
        return R.set(
          x,
          y,
          1.6 + (v < 6 ? 3 : 0) - ((x + 11) % 38 < 1 ? 1.6 : 0) + (fbm(x, y, 8, seed + 4) - 0.5) * 1.4,
          v === 5 ? 'dourado' : v < 6 ? 'pedraClara' : 'marmore',
          v < 1 ? 0.1 : 0,
        );
      }
      if (gap(x + 0.5 - depth, y + 0.5 - depth * 0.42) > 0) return R.clear(x, y);
      return R.set(x, y, -4 + (fbm(x, y, 8, seed) - 0.5) * 1.3 - (y % 26 === 0 ? 1.4 : 0), 'marmore', -0.2);
    }
    const k = -q / band;
    if (k < 0.36) return R.max(x, y, h0 + 3 + strand(k / 0.36) * 3, 'pedraClara', 0.03);
    if (k < 0.48) return R.max(x, y, h0 + 2.4, 'dourado', -0.06);
    // Cabo em volta: a torção anda pelo contorno
    const u = Math.abs(x + 0.5 - cx);
    const along =
      y > spring
        ? y
        : u > half * 0.5
          ? spring - Math.atan2(spring - y, u - half * 0.5) * half * 0.6
          : spring - Math.atan2(u, spring - y) * half * 0.8 - 40;
    const f = frac(along / 11 + k * 1.1 * (x < cx ? 1 : -1));
    R.max(x, y, h0 + 3 + strand((k - 0.48) / 0.52) * 3.6 + strand(f) * 1.6 - (f < 0.14 ? 1.4 : 0), 'pedraClara', f < 0.14 ? -0.12 : 0);
  });
  if (posts)
    for (const s of [-1, 1]) {
      const x = cx + s * (half + band + 7);
      twisted(R, x, spring - half * 0.34, bottom, 5, { h0: h0 + 1, seed: seed + s, gilt: false, belt: 0.4 });
      const tip = spring - half * 0.34;
      cord(
        R,
        curve([
          [x, tip],
          [x - s * 2, tip - half * 0.3],
          [x - s * half * 0.34, top + 2],
          [cx + s * (crest ? 9 : 5), top - band - (crest ? 7 : 5)],
        ]),
        3,
        { h0: h0 + 2 },
      );
      scallop(R, x, tip + 1, 8, { h0: h0 + 4, ribs: 5 });
    }
  if (posts && !crest) knot(R, cx, top - band - 5, 7, { r: 2, h0: h0 + 4 });
  if (crest) {
    knot(R, cx, top - band - 5, 11, { h0: h0 + 4 });
    armillary(R, cx, top - band - 27, 15, { h0: h0 + 4 });
  }
  return gap;
}
/** Grade de cabos dentro de um vão lobado: colunelo no meio, a esfera no lobo de cima e arcos que se cruzam embaixo dele */
export function rigging(R, cx, half, spring, bottom, { h0 = 1, globe = true } = {}) {
  const [hub, r] = [spring - half * 0.56, half * 0.34];
  if (!R.touches(cx - half, hub - half, cx + half, bottom)) return;
  twisted(R, cx, spring + half * 0.32, bottom, 3.6, { h0, gilt: false, belt: 0.5 });
  cord(R, arc(cx, hub, r, 0, TAU), 2.6, { h0: h0 + 1 });
  if (globe) armillary(R, cx, hub, r * 0.62, { h0: h0 + 1 });
  for (const s of [-1, 1]) {
    cord(R, arc(cx + s * half * 0.5, spring + half * 0.34, half * 0.49, -Math.PI, 0), 2.2, { h0 });
    cord(
      R,
      curve([
        [cx + s * r * 0.8, hub + r * 0.7],
        [cx + s * half * 0.5, spring - half * 0.12],
        [cx + s * half * 0.98, spring - half * 0.2],
      ]),
      2,
      { h0 },
    );
  }
  knot(R, cx, spring + half * 0.3, half * 0.16, { r: 2, h0: h0 + 3 });
}
/** Nicho com meia-cúpula em concha, para estátuas; a concha nasce em `spring` */
export function shellNiche(R, cx, half, spring, bottom, { seed = cx, band = 11, depth = 9 } = {}) {
  const top = spring - half * 0.98;
  if (!R.touches(cx - half - 24, top - 24, cx + half + 24, bottom)) return;
  R.area(cx - half - band, top - band - 1, cx + half + band + 1, bottom, (x, y) => {
    const u = x + 0.5 - cx;
    const q = y < spring ? half - Math.hypot(u, (y + 0.5 - spring) * 1.02) : half - Math.abs(u);
    if (q <= -band) return;
    if (q > 0) {
      const shaded = Math.max(0, 1 - q / 12) * (u < 0 || y < spring ? 0.16 : 0.06);
      const sink = -depth * smooth(0, 9, q);
      if (y < spring) {
        // Nervuras da concha
        const f = frac((Math.atan2(spring - y, u) / Math.PI) * 11);
        const d = Math.hypot(u, spring - y) / half;
        return R.set(
          x,
          y,
          sink + strand(f) * 3 * d + (1 - d) * 3,
          d < 0.14 ? 'dourado' : 'pedraClara',
          -0.14 - shaded - (strand(f) < 0.5 ? 0.14 : 0),
        );
      }
      return R.set(x, y, sink + (fbm(x, y, 9, seed) - 0.5) * 1.2 - (y === Math.round(spring) + 1 ? 2 : 0), 'lapis', -0.12 - shaded);
    }
    const k = -q / band;
    const f = frac((y > spring ? y : Math.atan2(u, spring - y) * half) / 10 + k * (u < 0 ? 0.9 : -0.9));
    if (k < 0.24) return R.max(x, y, 3.4, 'dourado', 0);
    R.max(x, y, 3 + strand((k - 0.24) / 0.76) * 4 + strand(f) * 1.2 - (f < 0.14 ? 1.2 : 0), 'pedraClara', f < 0.14 ? -0.12 : 0.02);
  });
}

/**
 * Porta de duas folhas fechando um vão lobado: almofadas em ponta de diamante, pregos de ouro, dobradiças e aldravas de
 * argola. Desenhar depois da `portal` (com `sill` = 0).
 */
export function doors(R, cx, half, spring, bottom, { seed = cx, h0 = -4 } = {}) {
  const gap = lobed(cx, half, spring);
  R.area(cx - half, spring - lobedRise(half), cx + half + 1, bottom, (x, y) => {
    const q = gap(x + 0.5, y + 0.5);
    if (q <= 0) return;
    const u = Math.abs(x + 0.5 - cx);
    if (u < 1) return R.set(x, y, h0 - 3, 'breu');
    const cell = Math.max(18, (half - 4) / 2);
    const [p, r] = [((u - 2) % cell) - cell / 2, ((bottom - y + 4000) % cell) - cell / 2];
    const edge = cell / 2 - Math.max(Math.abs(p), Math.abs(r));
    const grain = (noise(x * 1.1, y * 0.13, 3, seed) - 0.5) * 1.1;
    const shade = q < 6 ? -0.14 : 0;
    if (edge < 2.4) {
      const nail = Math.abs(p) > cell / 2 - 3 && Math.abs(r) > cell / 2 - 3;
      return R.set(x, y, h0 + (nail ? 4.4 : 2.6) + grain * 0.5, nail ? 'dourado' : 'madeira2', shade);
    }
    // Ponta de diamante: quatro faces que sobem para o meio
    R.set(x, y, h0 + Math.min(4, edge * 0.42) + grain, fbm(x, y * 0.3, 14, seed + 1) > 0.62 ? 'madeira2' : 'madeira', shade - 0.03);
  });
  for (const s of [-1, 1]) {
    for (const y of [spring + 14, bottom - 24])
      R.area(Math.min(cx + s * half, cx + s * half * 0.3), y - 3, Math.max(cx + s * half, cx + s * half * 0.3), y + 4, (x, yy) => {
        const t = 1 - Math.abs(x - cx - s * half) / (half * 0.7);
        if (Math.abs(yy + 0.5 - y) < 1.2 + t * 1.6 + (t < 0.16 ? 1.4 : 0)) R.max(x, yy, h0 + 6, 'dourado', -0.05);
      });
    const y = bottom - half * 0.95;
    cord(R, arc(cx + s * 9, y + 6, 5, 0, TAU), 1.4, { h0: h0 + 7, mat: 'dourado' });
    scallop(R, cx + s * 9, y + 1, 5, { h0: h0 + 7, mat: 'dourado', ribs: 5 });
  }
}

/**
 * Abóbada de cabos entre duas colunas: o arco em asa de cesto, dois mais finos por dentro dele e as nervuras em diagonal
 * que se encontram num nó pendente; o pano fica mais fundo e escuro. Nos tímpanos, um medalhão (`medal`: 0 = esfera, 1 =
 * concha, 2 = nenhum).
 */
export function ribVault(R, cx, half, spring, rise, { seed = cx, r = 5, medal = 0 } = {}) {
  if (!R.touches(cx - half - r - 6, spring - rise - r - 30, cx + half + r + 6, spring + 40)) return;
  const line = (u, k = 1) => spring - rise * k * Math.max(0, 1 - Math.abs(u) ** 2.4) ** (1 / 2.4);
  R.area(cx - half, spring - rise, cx + half, spring + 1, (x, y) => {
    const u = (x + 0.5 - cx) / half;
    if (y > line(u)) R.touch(x, y, { sink: 3.5, tone: -0.12 + 0.07 * smooth(spring - rise, spring, y) });
  });
  const path = (k) => Array.from({ length: 49 }, (_, i) => [cx + (i / 24 - 1) * half, line(i / 24 - 1, k)]);
  for (const s of [-1, 1]) {
    cord(
      R,
      curve([
        [cx + s * half, spring],
        [cx + s * half * 0.62, spring - rise * 0.5],
        [cx, spring - rise * 0.7],
      ]),
      r * 0.5,
      { h0: -1 },
    );
    cord(
      R,
      curve([
        [cx + s * half * 0.5, line(0.5)],
        [cx + s * half * 0.3, spring - rise * 0.8],
        [cx, spring - rise * 0.7],
      ]),
      r * 0.46,
      { h0: -1.4 },
    );
  }
  cord(R, path(0.52), r * 0.5, { h0: -1 });
  cord(R, path(0.82), r * 0.62, { h0: 0.4 });
  cord(R, path(1), r, { h0: 3 });
  knot(R, cx, spring - rise * 0.7, r * 2.1, { r: r * 0.46, h0: 2 });
  scallop(R, cx, spring - rise * 0.7 + r * 1.1, r * 1.7, { h0: 5, mat: 'dourado', ribs: 7, up: -1 });
  if (medal > 1) return;
  const m = Math.min(half * 0.2, rise * 0.24);
  for (const s of [-1, 1]) {
    const [mx, my] = [cx + s * (half - m * 0.95), spring - rise + m * 0.5];
    cord(R, arc(mx, my, m, 0, TAU), Math.max(1.6, r * 0.42), { h0: 2, tone: -0.02 });
    if (medal) scallop(R, mx, my + m * 0.4, m * 0.66, { h0: 1.6, mat: 'dourado', ribs: 7 });
    else armillary(R, mx, my, m * 0.6, { h0: 1 });
  }
}

/**
 * Estufa: colunas finas de ferro branco com arcos de vidro, volutas nos tímpanos e a renda do beiral. Quase tudo aberto para
 * o fundo; sobram uns vidros foscos de limo e uns cacos. `where` = onde há parede.
 */
export function glasshouse(R, x0, x1, y0, y1, { bay = 128, arch = 62, row = 58, seed = 1, h0 = 2, broken = 0.6, where = () => true } = {}) {
  if (!R.touches(x0, y0, x1, y1)) return;
  const n = Math.max(1, Math.round((x1 - x0) / bay));
  const wide = (x1 - x0) / n;
  const [spring, half] = [y0 + 24 + arch, wide / 2 - 5];
  const iron = (x, y) => (fbm(x, y, 10, seed) > 0.66 ? 'ferrugem' : 'ferroBranco');
  R.area(x0, y0, x1, y1, (x, y) => {
    if (!where(x, y)) return;
    const s = x + 0.5 - x0;
    const k = Math.min(n - 1, Math.floor(s / wide));
    const u = s - (k + 0.5) * wide;
    const post = wide / 2 - Math.abs(u);
    const bar = (h, tone = 0) => R.set(x, y, h0 + h, iron(x, y), tone);
    if (y < y0 + 12) return bar(5 - (y < y0 + 2 || y > y0 + 9 ? 1.4 : 0) + (Math.abs((x % 14) - 7) < 2 && y > y0 + 3 && y < y0 + 8 ? 1.4 : 0));
    if (post < 5) return bar(3 + round(5 - post, 5) * 0.9 + ((y - y0) % 84 < 6 ? 1.6 : 0), 0.02);
    const q = y < spring ? half - Math.hypot(u, ((y - spring) * half) / arch) : half - Math.abs(u);
    if (Math.abs(q) < 3 && y < spring) return bar(4.4 - Math.abs(q) * 0.4);
    if (q < 0) {
      // Voluta que enche o canto, e a renda em volta dela
      const [du, dv] = [Math.abs(u) - half + 13, y - y0 - 25];
      const d = Math.hypot(du, dv);
      const coil = Math.abs(((d - (Math.atan2(dv, du) / TAU) * 6 + 60) % 6) - 3) < 1.1 && d < 11;
      return coil || Math.abs(d - 11.6) < 1 ? bar(3) : R.clear(x, y);
    }
    // Caixilhos: leque dentro do arco, quadros embaixo
    const fan = Math.atan2(spring - y, u) / (Math.PI / 6);
    const spoke = y < spring && Math.abs(fan - Math.round(fan)) * Math.hypot(u, spring - y) * (Math.PI / 6) < 0.9;
    const hoop = y < spring && Math.abs(Math.hypot(u, ((y - spring) * half) / arch) - half * 0.46) < 1.1;
    const j = Math.floor((y - spring) / row);
    const cross = y >= spring && ((y - spring) % row < 2.4 || Math.abs(Math.abs(u) - half / 3) < 1.1);
    if (spoke || hoop || cross) return bar(1.8, -0.04);
    const id = y < spring ? hash(k * 7 + Math.floor(fan), hoop ? 1 : 2, seed) : hash(k * 3 + Math.floor((u + half) / (half * 0.667)), j + 9, seed);
    const shard = id < broken ? fbm(x, y, 13, seed + 5) > 0.74 && id > 0.2 : fbm(x, y, 26, seed + 6) < 0.52;
    if (!shard) return R.clear(x, y);
    const slime = fbm(x, y * 0.6, 20, seed + 7) > 0.6;
    R.set(x, y, h0 - 0.4, slime ? 'algaEscura' : 'vidroClaro', slime ? -0.14 : -0.2 + ((x - y + 900) % 40 < 3 ? 0.16 : 0));
  });
}

// ---------- paredes ----------
/** Mármore com veios: material no ponto (`dark` = o tom dos painéis escuros) */
export const veined =
  (seed, light = 'marmore', dark = 'veio') =>
  (x, y) => {
    const warp = fbm(x, y, 38, seed) * 70;
    const v = Math.abs(noise(x + warp, y * 1.4 - warp * 0.6, 30, seed + 1) - 0.5);
    return v < 0.022 || (v < 0.05 && noise(x, y, 5, seed + 2) > 0.62) ? dark : light;
  };
/**
 * Lambris de mármore entre (x0, y0) e (x1, y1): fiadas de painéis (`rows` = altura de cada uma, de cima para baixo, em
 * fração) com moldura clara e filete de ouro; os da fiada `blue` são de lápis-lazúli e, se couber, levam uma concha.
 */
export function panels(R, x0, x1, y0, y1, { seed = 1, step = 70, rows = [0.3, 0.48, 0.22], blue = 0, h0 = 0.6, where = () => true } = {}) {
  if (!R.touches(x0, y0, x1, y1)) return;
  const n = Math.max(1, Math.round((x1 - x0) / step));
  const wide = (x1 - x0) / n;
  const total = rows.reduce((a, v) => a + v, 0);
  const cuts = rows.reduce((out, v) => [...out, out[out.length - 1] + ((y1 - y0) * v) / total], [y0]).map(Math.round);
  const skins = Array.from({ length: n * rows.length }, (_, i) => veined(seed * 31 + i, hash(i, 3, seed) < 0.25 ? 'marmoreRosa' : 'marmore'));
  R.area(x0, y0, x1, y1, (x, y) => {
    if (!where(x, y)) return;
    const i = Math.min(n - 1, Math.floor((x - x0) / wide));
    let j = 0;
    while (y >= cuts[j + 1]) j++;
    const [u, v, h] = [x - x0 - i * wide, y - cuts[j], cuts[j + 1] - cuts[j]];
    const edge = Math.min(u, wide - 1 - u, v, h - 1 - v);
    const id = j * n + i;
    if (edge < 6)
      return R.set(x, y, h0 + 2.6 - (edge < 1 ? 1.6 : 0) + (fbm(x, y, 8, seed) - 0.5), 'pedraClara', -0.04 + (hash(id, 1, seed) - 0.5) * 0.08);
    if (edge < 8) return R.set(x, y, h0 + 3.4, 'dourado', -0.04);
    const lapis = j === blue;
    const chip = hash(id, 4, seed) < 0.12 && fbm(x, y, 22, seed + id) > 0.58; // placa que caiu
    if (chip) return R.set(x, y, h0 - 2 + (fbm(x, y, 6, seed) - 0.5) * 2, 'pedraUmida', -0.14);
    R.set(
      x,
      y,
      h0 + 0.8 + (hash(id, 2, seed) - 0.5) * 0.8 - (edge < 10 ? 0.8 : 0),
      lapis ? 'lapis' : skins[id](x, y),
      (hash(id, 5, seed) - 0.5) * 0.1,
    );
  });
  if (blue < 0 || cuts[blue + 1] - cuts[blue] < 48) return;
  const [ya, yb] = [cuts[blue], cuts[blue + 1]];
  const r = Math.min(wide * 0.26, (yb - ya) * 0.3);
  for (let i = 0; i < n; i++)
    if (where(Math.round(x0 + (i + 0.5) * wide), Math.round((ya + yb) / 2)))
      scallop(R, x0 + (i + 0.5) * wide, (ya + yb) / 2 + r * 0.55, r, { h0: h0 + 1.4, mat: 'dourado', tone: -0.05 });
}
/** Friso de ondas douradas que se enrolam, numa faixa de lápis-lazúli */
export function surf(R, x0, x1, y, { tall = 18, step = 26, h0 = 2, seed = 1 } = {}) {
  R.area(x0, y, x1, y + tall, (x, yy) => {
    const v = yy - y;
    const lip = v < 3 || v >= tall - 3;
    if (lip)
      return R.set(x, yy, h0 + 3 - (v === 0 || v === tall - 1 ? 1 : 0), v === 2 || v === tall - 3 ? 'dourado' : 'pedraClara', v < 3 ? 0.04 : -0.04);
    const inner = tall - 6;
    const u = frac((x - x0) / step);
    const k = (v - 3) / inner;
    const [du, dv] = [(u - 0.68) * step, (k - 0.42) * inner];
    const d = Math.hypot(du, dv);
    const crest = 0.92 - 0.78 * Math.min(1, u / 0.62) ** 1.7;
    const curl = Math.abs(d - inner * 0.3) < 1.3 && !(du < 0 && dv > 1);
    const body = u < 0.62 && k > crest;
    const gold = curl || body || k > 0.9;
    const worn = fbm(x, yy, 12, seed) > 0.7;
    R.set(x, yy, h0 + (gold ? 2 : 0.4), gold && !worn ? 'dourado' : gold ? 'pedraUmida' : 'lapis', gold ? 0 : -0.06);
  });
}
/** Espelho alto de moldura dourada, com o vidro comido pelo sal; em arco redondo se couber */
export function mirror(R, cx, half, y0, y1, { seed = cx, h0 = 2 } = {}) {
  const spring = y0 + half;
  if (!R.touches(cx - half - 12, y0 - 26, cx + half + 12, y1 + 12)) return;
  R.area(cx - half - 9, y0 - 9, cx + half + 10, y1 + 9, (x, y) => {
    const u = x + 0.5 - cx;
    const q = Math.min(y < spring ? half - Math.hypot(u, y + 0.5 - spring) : half - Math.abs(u), y1 - y - 0.5);
    if (q < -8) return;
    if (q < 0) {
      const f = frac((y > spring ? y : Math.atan2(u, spring - y) * half) / 8 - q * 0.12);
      return R.set(x, y, h0 + 2 + strand(-q / 8) * 3 + strand(f) * 1.1, 'dourado', f < 0.16 ? -0.14 : 0);
    }
    // Vidro: reflexos na diagonal e o prateado que descola pelas beiradas
    const rot = fbm(x, y, 16, seed) + 0.3 * Math.exp(-q / 7) + (noise(x, y, 3, seed + 1) - 0.5) * 0.16;
    if (rot > 0.7) return R.set(x, y, h0 - 1, 'breu', 0.06 + (rot - 0.7) * 0.2);
    const sheen = smooth(0.55, 0.75, noise(x + y * 0.8, 1, 26, seed + 2));
    R.set(x, y, h0 - 0.6, 'espelho', sheen * 0.2 - 0.1 + (fbm(x, y, 30, seed + 3) - 0.5) * 0.16);
  });
  if (hash(seed, 5) < 0.6) crack(R, cx - half * 0.3, y0 + half * 0.7, (y1 - y0) * 0.5, seed, 1.4, hash(seed, 6) < 0.5 ? 1 : -1);
  scallop(R, cx, y0 - 5, 13, { h0: h0 + 4, mat: 'dourado', ribs: 7 });
  for (const s of [-1, 1]) scallop(R, cx + s * (half + 2), y1 + 6, 7, { h0: h0 + 3, mat: 'dourado', ribs: 5 });
}

// ---------- balaustrada e panos ----------
/** Balaustrada de mármore, de pé na linha `y`: balaústres torneados entre pedestais com uma pinta de lápis-lazúli */
export function balusters(R, x0, x1, y, { tall = 31, h0 = 4, every = 84, seed = 1, gone = 0.06 } = {}) {
  if (!R.touches(x0 - 3, y - tall - 2, x1 + 3, y)) return;
  const n = Math.max(1, Math.round((x1 - x0) / every));
  const gap = (x1 - x0) / n;
  R.area(x0 - 3, y - tall, x1 + 3, y, (x, yy) => {
    const up = y - 1 - yy;
    const s = clamp(x + 0.5 - x0, 0, x1 - x0);
    const post = Math.abs(s - Math.round(s / gap) * gap);
    const grain = (fbm(x, yy, 7, seed) - 0.5) * 0.9;
    if (up >= tall - 5)
      return R.max(x, yy, h0 + 6 - (up === tall - 1 ? 1.2 : 0) + grain, up === tall - 5 ? 'dourado' : 'pedraClara', up === tall - 1 ? 0.12 : 0.02);
    if (up < 4) return R.max(x, yy, h0 + 5 + grain, 'pedraClara', -0.03);
    if (post < 7) return R.max(x, yy, h0 + 4 + grain, Math.hypot(post, up - tall * 0.5) < 3.4 ? 'lapis' : 'pedraClara', 0);
    const k = Math.floor(s / 12);
    if (hash(k, 7, seed) < gone) return;
    const v = (up - 4) / (tall - 9);
    const half = 1.5 + 2.8 * Math.sin(clamp(v * 1.35) * Math.PI) ** 2 + (v > 0.86 || v < 0.06 ? 1.4 : 0);
    const u = (s % 12) - 6;
    if (Math.abs(u) < half) R.max(x, yy, h0 + round(u, half) * 0.9 + grain * 0.6, 'pedraClara', -0.04);
  });
}
/**
 * Tapeçaria no varão de ouro: barra de ondas, franja e uma cena tecida no meio (`picture(ink, w, h)`, brilho 0 a 1), em
 * três fios: `field` (fundo), 'linho' e 'dourado'. Desfiada embaixo; `sweep` = quanto a correnteza a leva para o lado (px).
 */
export function tapestry(R, cx, y, w, long, { seed = cx, picture, field = 'pano', h0 = 7, sweep = 0 } = {}) {
  const [x0, x1] = [Math.round(cx - w / 2), Math.round(cx + w / 2)];
  const reach = Math.abs(sweep) + 10;
  if (!R.touches(x0 - reach, y - 8, x1 + reach, y + long + 12)) return;
  let scene = null;
  if (picture) {
    scene = new Ink(w - 18, long - 34);
    picture(scene, scene.w, scene.h);
  }
  R.area(x0 - 7, y - 6, x1 + 7, y, (x, yy) => R.max(x, yy, h0 + 3 + round(yy - y + 3, 3) + (x < x0 - 2 || x > x1 + 1 ? 2 : 0), 'dourado', 0));
  R.area(x0 - reach, y, x1 + reach, y + long + 9, (px, yy) => {
    const v = yy - y;
    const t = v / long;
    const x = Math.round(px - sweep * t ** 1.3 - (sweep ? Math.sin(t * 7 + seed) * 5 * t : 0));
    const u = x - x0;
    if (u < 0 || u >= x1 - x0) return;
    const hem = long - fbm(x, 1, 9, seed) * 13 - hash(Math.floor(x / 3), 2, seed) * 5;
    if (v > hem || (v > long * 0.3 && fbm(x * 1.1, yy, 15, seed + 5) > 0.76)) return;
    const put = (h, mat, tone) => R.max(px, yy, h, mat, tone);
    const fold = Math.sin((u / w) * 15 + v * 0.012 + seed) * 1.7 * (0.3 + v / long) + Math.sin((u / w) * 31 + seed) * 0.5;
    const edge = Math.min(u, w - 1 - u);
    const weave = ((x + yy) % 2) * 0.4;
    let mat = field;
    let tone = -0.05 - (v / long) * 0.08;
    if (edge < 2 || (edge > 6 && edge < 8)) mat = 'dourado';
    else if (edge < 7) mat = frac(v / 9) < 0.45 ? 'linho' : field;
    else if (v < 6 || (v > long - 24 && v < long - 21)) mat = 'dourado';
    else {
      const hit = scene?.read(u - 9, v - 8);
      if (hit)
        [mat, tone] = [
          hit[0] > 0.8 ? 'linho' : hit[0] > 0.42 ? field : 'dourado',
          tone + (hit[0] > 0.42 && hit[0] <= 0.8 ? (hit[0] - 0.6) * 0.5 : 0),
        ];
    }
    put(h0 + fold + weave, mat, tone);
  });
}
/** Cena para a tapeçaria: a coroa em cima das ondas, com o sol e a lua dos lados */
export function crownScene(ink, w, h) {
  ink.rect(0, 0, w, h, 0.6);
  const [cx, cy] = [w / 2, h * 0.34];
  const s = w / 60;
  for (const [side, r] of [
    [-1, 5],
    [1, 5],
  ]) {
    ink.disc(cx + side * 19 * s, h * 0.13, r * s, side < 0 ? 0.3 : 0.9);
    if (side > 0) ink.disc(cx + side * 19 * s + 2.6 * s, h * 0.13 - 1.4 * s, r * s * 0.86, 0.6);
    else
      for (let i = 0; i < 8; i++)
        ink.line(
          cx + side * 19 * s,
          h * 0.13,
          cx + side * 19 * s + Math.cos((i / 8) * TAU) * 8.4 * s,
          h * 0.13 + Math.sin((i / 8) * TAU) * 8.4 * s,
          0.5,
          0.3,
        );
  }
  ink.poly(
    [
      [-15, 8],
      [-18, -8],
      [-9, 0],
      [-6, -12],
      [0, -1],
      [6, -12],
      [9, 0],
      [18, -8],
      [15, 8],
    ].map(([u, v]) => [cx + u * s, cy + v * s]),
    0.3,
  );
  for (const u of [-18, -6, 6, 18]) ink.disc(cx + u * s, cy - (Math.abs(u) > 9 ? 9 : 13) * s, 1.8 * s, 0.9);
  ink.rect(cx - 14 * s, cy + 9.6 * s, cx + 14 * s, cy + 12 * s, 0.9);
  for (let row = 0; row < 7; row++)
    for (let x = 0; x < w; x++) {
      const y = h * 0.62 + row * h * 0.055 + Math.sin(x * (0.34 / s) + row * 1.7) * 1.8 * s;
      ink.rect(x, y, x + 1, y + 1.4 * s, row % 2 ? 0.9 : 0.3);
    }
}
/** Cena para a tapeçaria: a baleia que carrega a cidade nas costas */
export function whaleScene(ink, w, h) {
  ink.rect(0, 0, w, h, 0.6);
  const [cx, cy, s] = [w / 2, h * 0.52, w / 74];
  const at = (u, v) => [cx + u * s, cy + v * s];
  ink.oval(cx - 2 * s, cy, 27 * s, 11 * s, (x, y) => (y > cy + 4 * s && Math.floor(x / 2) % 2 ? 0.9 : 0.3));
  ink.poly([at(20, -4), at(31, -13), at(34, -3), at(30, 1), at(21, 4)], 0.3);
  ink.disc(...at(-18, -1), 1.4 * s, 0.9);
  for (const [u, tall, wide] of [
    [-14, 13, 5],
    [-7, 20, 6],
    [1, 26, 7],
    [9, 17, 6],
  ]) {
    ink.rect(cx + (u - wide / 2) * s, cy - (8 + tall) * s, cx + (u + wide / 2) * s, cy - 7 * s, 0.9);
    ink.poly([at(u - wide / 2 - 1, -8 - tall), at(u, -14 - tall), at(u + wide / 2 + 1, -8 - tall)], 0.3);
    ink.rect(cx + (u - 0.8) * s, cy - (4 + tall) * s, cx + (u + 0.8) * s, cy - tall * s, 0.3);
  }
  for (let row = 0; row < 5; row++)
    for (let x = 0; x < w; x++) {
      const y = cy + (17 + row * 6) * s + Math.sin(x * (0.3 / s) + row * 2) * 1.8 * s;
      ink.rect(x, y, x + 1, y + 1.3 * s, row % 2 ? 0.9 : 0.3);
    }
}
