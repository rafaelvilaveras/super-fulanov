// Formas orgânicas no relevo: ossos gigantes, tentáculos, tendões. Tudo sai de `taper`: um traço grosso que afina ao longo
// de uma curva.
import { fbm, hash, noise, smooth } from './noise.mjs';

/** Pontos de uma curva de Bézier cúbica, um a cada ~1 px */
export function bezier([x0, y0], [x1, y1], [x2, y2], [x3, y3]) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const [a, b, c, d] = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
    return [a * x0 + b * x1 + c * x2 + d * x3, a * y0 + b * y1 + c * y2 + d * y3];
  });
}

/** Curva suave que passa pelos pontos (Catmull-Rom), um a cada ~1 px */
export function curve(points) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    const n = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const at = (a) =>
        0.5 *
        (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t ** 3);
      out.push([at(0), at(1)]);
    }
  }
  return [...out, points[points.length - 1]];
}

/**
 * Traço redondo pela lista de pontos: raio de `r0` a `r1` (ou `radius(t)`). `mat` = material ou função (t, u) => material,
 * com `u` = posição na largura (-1 a 1); `grain` = aspereza.
 */
export function taper(R, points, r0, r1, { h0 = 2, mat = 'osso', tone = 0, seed = 1, grain = 1.2, radius } = {}) {
  const big = Math.max(r0, r1, radius ? radius(0.5) : 0) + 3;
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  if (!R.touches(Math.min(...xs) - big, Math.min(...ys) - big, Math.max(...xs) + big, Math.max(...ys) + big)) return;
  const last = points.length - 1;
  const lengths = points.map((p, i) => (i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0));
  const total = lengths.reduce((a, v) => a + v, 0) || 1;
  let walked = 0;
  for (let k = 1; k <= last; k++) {
    const [[ax, ay], [bx, by]] = [points[Math.max(0, k - 2)], points[Math.min(last, k + 1)]];
    const long = Math.hypot(bx - ax, by - ay) || 1;
    const [nx, ny] = [-(by - ay) / long, (bx - ax) / long];
    // Fatias atravessadas a cada meio px, para não abrir buraco nas curvas
    const n = Math.max(1, Math.ceil(lengths[k] * 2));
    for (let j = 0; j < n; j++) {
      const s = walked + (lengths[k] * j) / n;
      const t = s / total;
      const r = radius ? radius(t) : r0 + (r1 - r0) * t;
      if (r < 0.4) continue;
      const cx = points[k - 1][0] + ((points[k][0] - points[k - 1][0]) * j) / n;
      const cy = points[k - 1][1] + ((points[k][1] - points[k - 1][1]) * j) / n;
      for (let q = -r; q <= r; q += 0.5) {
        const u = q / r;
        const h = h0 + Math.sqrt(1 - u * u) * r * 0.95 + (noise(s * 0.13, q * 0.8 + seed * 9, 2, seed) - 0.5) * grain;
        R.max(Math.round(cx + nx * q - 0.5), Math.round(cy + ny * q - 0.5), h, typeof mat === 'function' ? mat(t, u) : mat, tone);
      }
    }
    walked += lengths[k];
  }
}

/** Vértebra gigante: corpo e espinho; `s` = tamanho */
function vertebra(R, cx, cy, s, { h0 = 3, tone = 0, seed = 1, mat = 'osso' } = {}) {
  taper(
    R,
    [
      [cx - s * 0.1, cy - s * 0.3],
      [cx + s * 0.25, cy - s * 1.5],
    ],
    s * 0.28,
    s * 0.14,
    { h0, tone: tone - 0.04, seed, mat },
  );
  R.area(cx - s, cy - s, cx + s, cy + s, (x, y) => {
    const [u, v] = [(x + 0.5 - cx) / (s * 0.52), (y + 0.5 - cy) / (s * 0.56)];
    const waist = 1 - 0.16 * (1 - v * v); // um pouco mais estreita no meio, de quinas redondas
    const d = (Math.abs(u / waist) ** 3.4 + Math.abs(v) ** 3.4) ** (1 / 3.4);
    if (d >= 1) return;
    R.max(x, y, h0 + s * 0.34 * Math.sqrt(1 - d ** 4) + (fbm(x, y, 6, seed) - 0.5) * 2, mat, tone);
  });
}
/** Vértebras de tamanho `s` ao longo de uma curva */
export function spine(R, points, s, opts = {}) {
  let left = 0;
  points.forEach(([x, y], k) => {
    left -= k ? Math.hypot(x - points[k - 1][0], y - points[k - 1][1]) : 0;
    if (left > 0) return;
    vertebra(R, x, y, s, { ...opts, seed: (opts.seed ?? 1) + k });
    left += s * 1.02;
  });
}

/**
 * Caixa torácica de um gigante deitado: a espinha vai de (x0, y0) a (x1, y1) e as costelas descem em arco até `floor`;
 * `neck` = onde o pescoço acaba. `broken` = fração de costelas partidas.
 */
export function giantRibs(R, { x0, y0, x1, y1, floor, neck, n = 8, r = 6, broken = 0.25, seed = 1, mat = 'ossada' }) {
  const at = (k) => {
    const t = k / n;
    return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * 26];
  };
  for (const near of [false, true])
    for (let k = 0; k <= n; k++) {
      const [sx, sy] = at(k);
      const tall = floor - sy;
      const lean = (near ? 1 : -0.55) * (26 + 22 * Math.sin((k / n) * Math.PI)); // as de perto abrem para cá; as de longe, para lá
      const cut = hash(k, near ? 1 : 2, seed) < broken ? 0.35 + hash(k, 3, seed) * 0.35 : 1;
      const path = bezier([sx, sy], [sx - lean * 1.5, sy + tall * 0.1], [sx - lean * 1.7, sy + tall * 0.72], [sx - lean * 0.2, floor - 4]);
      taper(R, path.slice(0, Math.ceil(path.length * cut)), r * (near ? 1 : 0.8), r * (cut < 1 ? 0.7 : 0.42), {
        h0: near ? 9 : 2,
        tone: near ? 0 : -0.16,
        seed: seed + k,
        mat,
        grain: 2,
      });
    }
  const back = Array.from({ length: 200 }, (_, i) => at((i / 199) * n));
  spine(R, back, r * 2.9, { h0: 12, seed, mat });
  if (neck) spine(R, bezier([x1, y1], [x1 + (neck[0] - x1) * 0.6, y1 + 10], [neck[0], neck[1] - 60], neck), r * 2.3, { h0: 11, seed: seed + 5, mat });
}

/** Tentáculos de carne que se espalham pela parede a partir de (cx, cy), entre os ângulos `from` e `to`; começam a `start` px */
export function tendrils(R, cx, cy, { n = 9, reach = 120, r = 6, seed = 1, from = 0, to = Math.PI * 2, start = 0, h0 = 3 } = {}) {
  for (let i = 0; i < n; i++) {
    let a = from + ((i + hash(i, 1, seed)) / n) * (to - from);
    const long = reach * (0.5 + 0.7 * hash(i, 2, seed));
    const points = [[cx + Math.cos(a) * start, cy + Math.sin(a) * start]];
    for (let k = 1; k <= 6; k++) {
      a += (hash(i, k + 3, seed) - 0.5) * 1.2;
      points.push([points[k - 1][0] + (Math.cos(a) * long) / 6, points[k - 1][1] + (Math.sin(a) * long) / 6]);
    }
    const thick = r * (0.55 + 0.7 * hash(i, 12, seed));
    const vein = (t, u) => (Math.abs(u + Math.sin(t * 9 + i) * 0.4) < 0.2 ? 'tendao' : 'carne');
    taper(R, curve(points), 0, 0, {
      h0,
      mat: vein,
      seed: seed + i,
      grain: 2.4,
      radius: (t) => thick * (1 - t) ** 0.7 * (1 + 0.22 * Math.sin(t * 26 + i)) + 0.5,
    });
  }
}

/** Raio que incha no meio: caudas, tendões */
export const bulging =
  (r, ends = 0.3) =>
  (t) =>
    r * (ends + (1 - ends) * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.7);
/** Afina só na ponta */
export const pointed =
  (r, tip = 0.7) =>
  (t) =>
    r * (1 - smooth(tip, 1, t) * 0.9);
