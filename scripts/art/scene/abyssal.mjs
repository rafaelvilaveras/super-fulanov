// Peças soltas da Fenda no relevo: a mesa de coral das plataformas, o tronco que a segura e a corrente de navio gigante.
import { antler } from './marine.mjs';
import { fbm, hash, smooth } from './noise.mjs';
import { bezier, taper } from './organic.mjs';

/**
 * Mesa de coral entre x0 e x1: prato raso em cima (a linha `y` é onde se pisa), galhinhos em leque por baixo e, na franja,
 * pólipos acesos. `stem` = coluna de onde os galhos saem.
 */
export function table(R, x0, x1, y, { seed = 1, stem = (x0 + x1) / 2, h0 = 6 } = {}) {
  const [cx, half] = [(x0 + x1) / 2, (x1 - x0) / 2 + 5];
  const under = (x) => {
    const u = Math.min(1, Math.abs(x + 0.5 - cx) / half);
    return 6 + 8 * (1 - u ** 1.6) + (fbm(x, 1, 10, seed) - 0.5) * 6;
  };
  R.area(x0 - 5, y - 2, x1 + 5, y + 20, (x, yy) => {
    const v = yy - y;
    const nub = hash(x >> 1, 3, seed);
    if (v < (nub < 0.34 ? -1 : 0)) return;
    const edge = Math.min(x - x0 + 5, x1 + 4 - x);
    if (edge < 3 && (v < 2 - edge || v > 4 + edge)) return; // beirada redonda
    const deep = under(x);
    if (v > deep) return;
    if (v < 4) {
      const pit = (x + Math.floor(yy / 2) * 3 + 900) % 6 < 2 && v > 0;
      // Pólipos acesos na quina: de longe se vê onde pisar
      const bud = (x + 900 + Math.floor(hash(Math.floor((x + 900) / 7), 6, seed) * 3)) % 7;
      if (v >= 1 && v < 3 && bud < 2 && edge > 4)
        return R.max(x, yy, h0 + 5, hash(Math.floor((x + 900) / 7), 7, seed) < 0.2 ? 'polipoRosa' : 'polipo', v < 2 ? 0.12 : -0.12);
      return R.max(x, yy, h0 + 3 - (pit ? 1.4 : 0) + (nub - 0.5) * 1.2, 'mesaClara', (v < 1 ? 0.24 : 0.06) - (pit ? 0.1 : 0));
    }
    // Leque de galhos: riscos que saem do tronco
    const ray = Math.sin(((x + 0.5 - stem) / (v + 9)) * 9 + (fbm(x, yy, 7, seed + 2) - 0.5) * 3);
    if (v > deep - 3 && ray < -0.35) return;
    R.max(x, yy, h0 + 1.5 - (v - 4) * 0.22 + ray * 1.6, 'mesa', ray * 0.07 - 0.12 * smooth(4, 14, v));
  });
  for (let x = x0 + 2 + hash(seed, 1) * 8, i = 0; x < x1 - 2; x += 9 + hash(i, 2, seed) * 9, i++) {
    const [px, py] = [Math.round(x), Math.round(y + under(Math.round(x)))];
    const lit = hash(i, 5, seed) < 0.24 ? 'polipoRosa' : 'polipo';
    R.area(px - 1, py - 1, px + 2, py + 2, (a, b) =>
      R.max(a, b, h0 + 6 - Math.abs(a - px) - Math.abs(b - py), lit, a === px || b === py ? 0.16 : -0.1),
    );
  }
}

/** Tronco de coral que sobe do chão e se abre em galhos debaixo da mesa */
export function trunk(R, cx, y0, y1, { seed = 1, r = 8, wide = 44, h0 = 1 } = {}) {
  const tall = y1 - y0;
  const sway = (hash(seed, 1) - 0.5) * 18;
  const neck = y0 + Math.min(46, tall * 0.4);
  const skin = (t, u) => (Math.sin(u * 7 + t * 5) > 0.75 ? 'mesaClara' : 'mesa');
  taper(R, bezier([cx, y1 + 2], [cx + sway * 0.4, y1 - tall * 0.3], [cx + sway, neck + tall * 0.2], [cx + sway * 0.6, neck]), 0, 0, {
    h0,
    mat: skin,
    seed,
    grain: 2.4,
    tone: -0.08,
    radius: (t) => r * (1 + 0.9 * (1 - t) ** 5 + 0.12 * Math.sin(t * 21 + seed)),
  });
  const n = 5;
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1;
    const from = [cx + sway * 0.6 + u * r * 0.4, neck + 6];
    taper(R, bezier(from, [from[0] + u * wide * 0.2, neck - 8], [cx + u * wide * 0.8, y0 + 16], [cx + u * wide, y0 + 4]), r * 0.62, r * 0.4, {
      h0: h0 + (i % 2),
      mat: skin,
      seed: seed + i,
      grain: 1.8,
      tone: -0.12,
    });
  }
  // Brotos no tronco
  for (let i = 0; i < Math.floor(tall / 56); i++) {
    const s = i % 2 ? 1 : -1;
    antler(R, cx + sway * 0.5 + s * r * 0.7, Math.round(y1 - 24 - i * 52), 15 + hash(i, 7, seed) * 9, seed + i, {
      mat: i % 3 ? 'mesa' : 'coralRoxo',
      angle: s * 0.9,
      h0: h0 + 4,
    });
  }
}

/** Corrente de âncora de navio, de y0 a y1: elos de `link` px, um de frente e um de lado, comidos de ferrugem */
export function shipChain(R, cx, y0, y1, { link = 34, r = 4.6, seed = 1, h0 = 6, sway = 0 } = {}) {
  if (!R.touches(cx - link - Math.abs(sway), y0, cx + link + Math.abs(sway), y1)) return;
  const step = link * 0.7;
  for (let k = 0, y = y0 + link * 0.4; y < y1 + link * 0.2; k++, y += step) {
    const x = cx + Math.sin(k * 0.33 + seed) * sway + (hash(k, 1, seed) - 0.5) * 2;
    const facing = k % 2 === 0;
    const [half, straight] = [link * 0.27, link * 0.5 - link * 0.27];
    R.area(x - link * 0.5, y - link * 0.62, x + link * 0.5, Math.min(y1, y + link * 0.62), (px, py) => {
      const [dx, dy] = [px + 0.5 - x, py + 0.5 - y];
      let d;
      if (facing) d = Math.abs(Math.hypot(dx, Math.max(0, Math.abs(dy) - straight)) - half);
      else d = Math.hypot(dx, Math.max(0, Math.abs(dy) - link * 0.38));
      if (d >= r) return;
      const rust = fbm(px, py, 11, seed + k);
      const mat = rust > 0.7 ? 'limo' : rust > 0.5 ? 'ferrugem' : 'ferro';
      R.max(px, py, h0 + (facing ? 0 : 1.5) + Math.sqrt(r * r - d * d) + (fbm(px, py, 5, seed) - 0.5) * 1.6, mat, (hash(k, 2, seed) - 0.5) * 0.08);
    });
  }
}
