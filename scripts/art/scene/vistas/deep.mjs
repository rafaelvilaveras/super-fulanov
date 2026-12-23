// Paisagens de baixo d'água (a camada `deep`, presa à superfície: a linha 0 é ela): a luz que desce, a cidade afogada na
// névoa verde, cardumes e o que mais passa ao longe.
import { paint } from '../distance.mjs';
import { Ink } from '../ink.mjs';
import { clamp, fbm, hash, noise, smooth } from '../noise.mjs';
import { ogive } from '../architecture.mjs';

/** Torre afundada: corpo com cunhais, janelas em arco e o topo em `kind` (0 agulha, 1 ameias, 2 cúpula, 3 rompida) */
function tower(ink, x, base, half, tall, kind, seed, tone) {
  const top = base - tall;
  const lean = (hash(seed, 1) - 0.5) * 0.12;
  const at = (up) => x + up * lean;
  for (let y = Math.max(0, Math.floor(top)); y < base + 40 && y < ink.h; y++) {
    const cx = at(base - y);
    const wide = half * (1 + 0.1 * smooth(top, base, y)) + ((y - top) % 46 < 4 ? 2 : 0);
    for (let px = Math.floor(cx - wide); px < cx + wide; px++) {
      if (kind === 3 && y < top + 26 * fbm(px, 1, 9, seed)) continue;
      const u = (px + 0.5 - cx) / wide;
      const gap = ogive(cx, top + (Math.floor((y - top) / 46) + 0.42) * 46, 4, 7)(px + 0.5, y + 0.5);
      const open = (y - top) % 46 > 10 && (y - top) % 46 < 34 && gap > 0;
      ink.dot(px, y, open ? tone - 0.09 : tone - u * 0.035 + (fbm(px, y, 14, seed) - 0.5) * 0.05 + ((y - top) % 46 < 4 ? 0.03 : 0));
    }
  }
  const cx = at(tall);
  if (kind === 0)
    ink.poly(
      [
        [cx - half - 3, top + 1],
        [cx + lean * 60, top - half * 3.4],
        [cx + half + 3, top + 1],
      ],
      (px) => tone - 0.03 - ((px - cx) / half) * 0.03,
    );
  if (kind === 1)
    for (let k = -2; k <= 2; k++) ink.rect(cx + k * half * 0.45 - half * 0.14, top - 7, cx + k * half * 0.45 + half * 0.14, top + 1, tone);
  if (kind === 2) {
    ink.oval(cx, top, half * 1.02, half * 0.95, (px, py) =>
      py > top ? null : tone + 0.02 - ((px - cx) / half) * 0.04 - (Math.floor((px - cx) / 5) % 2 ? 0.02 : 0),
    );
    ink.line(cx, top - half, cx + lean * 20, top - half - 14, 0.9, tone);
  }
}
/** Casa afundada, com o telhado de duas águas */
function house(ink, x, base, w, tall, seed, tone) {
  const top = base - tall;
  ink.rect(x, top, x + w, base + 40, (px, py) => tone + (fbm(px, py, 12, seed) - 0.5) * 0.05);
  ink.poly(
    [
      [x - 4, top + 1],
      [x + w / 2, top - w * 0.42],
      [x + w + 4, top + 1],
    ],
    (px, py) => (fbm(px, py, 10, seed + 1) > 0.66 ? null : tone - 0.03),
  );
  for (let wy = top + 9; wy < base - 8; wy += 20) for (let wx = x + 7; wx < x + w - 8; wx += 15) ink.rect(wx, wy, wx + 5, wy + 9, tone - 0.09);
}
/** Alga comprida ao longe */
export function strand(ink, x, base, tall, seed, tone) {
  for (let k = 0; k < tall; k++) {
    const cx = x + Math.sin(k * 0.04 + seed) * 7 * (k / tall) + Math.sin(k * 0.013 + seed * 3) * 9 * (k / tall);
    for (let q = -1; q <= 1; q++) ink.dot(cx + q, base - k, tone);
    if (k % 9 || k < 12) continue;
    const side = (k / 9) % 2 ? 1 : -1;
    const long = (9 + hash(k, seed) * 7) * (1 - 0.4 * (k / tall));
    ink.line(cx, base - k, cx + side * long, base - k - long * (0.35 + hash(k, seed, 2) * 0.4), 1.4, tone, { end: 0.7 });
  }
}
/** Baleia de perfil, `long` px */
export function whale(ink, x, y, long, dir, tone) {
  const at = (u, v) => [x + dir * u * long, y + v * long];
  const body = [];
  for (let i = 0; i <= 26; i++) body.push(at(i / 26, -0.12 * Math.sin(Math.min(1, (i / 26) * 1.12) ** 0.7 * Math.PI) - 0.02));
  for (let i = 26; i >= 0; i--) body.push(at(i / 26, 0.105 * Math.sin(Math.min(1, (i / 26) * 1.2) ** 0.62 * Math.PI) + (i > 19 ? 0.012 : 0)));
  ink.poly(body, (px, py) => tone + (py > y + 0.03 * long ? 0.045 : 0) + ((py - y) / long > 0.05 && Math.floor(px / 3) % 2 ? -0.015 : 0));
  ink.poly([at(0.3, 0.05), at(0.42, 0.07), at(0.52, 0.24), at(0.46, 0.25), at(0.36, 0.14)], tone - 0.02); // nadadeira
  ink.poly([at(0.94, -0.03), at(1.02, -0.06), at(1.15, -0.17), at(1.13, -0.05), at(1.17, 0.07), at(1.03, 0.0)], tone - 0.01); // cauda
}
/** Cardume: peixinhos que viram juntos */
export function shoal(ink, x, y, n, seed, tone) {
  for (let i = 0; i < n; i++) {
    const a = hash(i, 1, seed) * Math.PI * 2;
    const r = hash(i, 2, seed) ** 0.6;
    const [fx, fy] = [x + Math.cos(a) * r * 46, y + Math.sin(a) * r * 15 + Math.cos(a) * r * 6];
    const v = tone + hash(i, 3, seed) * 0.14;
    ink.rect(fx, fy, fx + 4, fy + 1, v).dot(fx + 1, fy + 1, v - 0.03);
    ink.dot(fx - 1, fy - 1, v - 0.05).dot(fx - 1, fy + 1, v - 0.05);
  }
}
/** Encadeável: `dot` da prancheta não devolve nada */
export const chainable = (ink) => {
  const dot = ink.dot.bind(ink);
  ink.dot = (...args) => (dot(...args), ink);
  return ink;
};

/**
 * Cidade afogada: três planos de torres e casas que somem na água, algas na frente. `spires` = quanto há de torres;
 * `whales` = [x (0 a 1), y (0 a 1), comprimento, sentido][]; `floor` = altura do chão (fração); `bright` = luz perto da
 * superfície.
 */
export function sunkenCity(w, h, colors, { seed = 1, floor = 0.94, whales = [], spires = 0.4, kelps = true, bright = 0.44 } = {}) {
  const planes = [0.36, 0.27, 0.17].map((tone, i) => {
    const ink = chainable(new Ink(w, h));
    const [base, size] = [h * (floor - 0.1 + i * 0.07), 0.62 + i * 0.3];
    if (i === 1) for (const [wx, wy, long, dir] of whales) whale(ink, wx * w, wy * h, long, dir, 0.14);
    for (let x = -20, k = 0; x < w + 40; k++) {
      const s = seed * 100 + i * 31 + k;
      if (hash(s, 1) < spires) {
        const half = (11 + hash(s, 2) * 11) * size;
        tower(ink, x + half, base, half, h * (0.34 + hash(s, 3) * 0.34) * (0.8 + i * 0.12), Math.floor(hash(s, 4) * 4), s, tone);
        x += half * 2 + 6 + hash(s, 5) * 60 * size;
      } else {
        const wide = (30 + hash(s, 2) * 34) * size;
        house(ink, x, base, wide, h * (0.1 + hash(s, 3) * 0.14) * (1 + i * 0.2), s, tone);
        x += wide + 4 + hash(s, 5) * 44 * size;
      }
    }
    // Chão de cada plano, em lombadas
    ink.rect(0, 0, w, h, (px, py, had) =>
      py > base + (fbm(px, i, 70, seed + i) - 0.5) * 26 ? tone - 0.02 + (fbm(px, py, 16, seed) - 0.5) * 0.05 : Number.isNaN(had) ? null : had,
    );
    return ink;
  });
  const near = chainable(new Ink(w, h));
  for (let k = 0; k < w / 90; k++)
    shoal(near, hash(k, 1, seed + 50) * w, h * (0.16 + hash(k, 2, seed + 50) * 0.5), 14 + Math.floor(hash(k, 3, seed) * 22), k + seed, 0.4);
  if (kelps)
    for (let k = 0; k < w / 26; k++) {
      const clump = fbm(k * 26, 3, 160, seed + 9);
      if (clump > 0.48)
        strand(
          near,
          k * 26 + hash(k, 4, seed) * 20,
          h,
          h * (0.24 + 0.62 * hash(k, 5, seed)) * smooth(0.44, 0.62, clump),
          k + seed,
          0.09 + hash(k, 6, seed) * 0.05,
        );
    }
  return paint(w, h, colors, 0.8, (x, y) => {
    const v = y / h;
    // Água: clara em cima, com raios que se abrem, e breu no fundo
    const light = Math.exp(-v * 2.1);
    const slant = x + y * 0.42;
    const ray = smooth(0.5, 0.82, noise(slant, 1, 34, seed + 70) * 0.65 + noise(slant, 2, 11, seed + 71) * 0.35) * Math.exp(-v * 3);
    let out = 0.14 + bright * light + ray * 0.17 + (fbm(x, y * 1.6, 90, seed + 72) - 0.5) * 0.12;
    planes.forEach((ink, i) => {
      const hit = ink.read(x, y);
      if (!hit) return;
      // Quanto mais longe, mais a água toma conta; o alto pega a luz
      const veil = [0.62, 0.36, 0.12][i];
      out = out * veil + (hit[0] + 0.16 * light * (1 - i * 0.2) + ray * 0.1) * (1 - veil);
    });
    const front = near.read(x, y);
    if (front) out = front[0] * (0.5 + 0.7 * light) + (front[0] > 0.3 ? 0.14 * light : 0);
    if (y < 3) out += 0.1;
    return [clamp(out, 0.02, 0.98), ray * 0.8];
  });
}
