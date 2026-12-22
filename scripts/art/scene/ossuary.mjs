// Ossuário: paredes e rosáceas feitas de ossos, como nas catacumbas.
import { skull } from './architecture.mjs';
import { fbm, hash } from './noise.mjs';

/** Ponta de fêmur vista de frente: dois côndilos com um vinco no meio */
function knuckle(R, cx, cy, h0, tone) {
  R.area(cx - 3, cy - 3, cx + 4, cy + 4, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const d = (Math.abs(dx) - 1) ** 2 * (Math.abs(dx) > 1 ? 1 : 0.2) + dy * dy;
    if (d < 5) R.max(x, y, h0 + Math.sqrt(5 - d) - (Math.abs(dx) < 0.7 && dy > -0.6 ? 1.3 : 0), 'osso', tone);
  });
}

/** Parede de ossos empilhados: fileiras de pontas de fêmur, com linhas de crânios encaixadas no meio */
export function boneWall(R, x0, x1, y0, y1, seed = 1) {
  if (!R.touches(x0, y0, x1, y1)) return;
  // O fundo já é osso na sombra: os vãos entre as peças não viram faixas pretas
  R.area(x0, y0, x1, y1, (x, y) => R.set(x, y, -3 + fbm(x, y, 4, seed) * 2, 'osso', -0.34));
  const ends = (y, row, h0, tone) => {
    for (let x = x0 + 3 + (row % 2) * 2.6, k = 0; x < x1 - 2; x += 5.2, k++)
      knuckle(R, Math.round(x), Math.round(y), h0, tone + (hash(k, row, seed + 3) - 0.5) * 0.2);
  };
  const across = Math.floor((x1 - x0 - 2) / 11.6);
  const from = x0 + (x1 - x0 - (across - 1) * 11.6) / 2;
  for (let y = y1 - 3, row = 0; y > y0 + 2; row++) {
    const shade = (hash(row, 2, seed) - 0.5) * 0.08 - 0.06;
    if (row % 4 !== 3 || y - 11 < y0) {
      ends(y, row, 0, shade);
      y -= 4.7;
      continue;
    }
    for (let i = 0; i < 3; i++) ends(y - i * 4.6, row + i, -2.4, shade - 0.16);
    for (let k = 0; k < across; k++) {
      if (hash(k, row, seed) < 0.06) continue; // um crânio que falta
      const tone = shade + 0.04 + (hash(k, row, seed + 2) - 0.5) * 0.14;
      skull(R, Math.round(from + k * 11.6), Math.round(y - 4.6), 5.3, 1.5, hash(k, row, seed + 1) < 0.5 ? 1 : -1, tone);
    }
    y -= 12.6;
  }
}

/** Fêmur deitado na parede, do ponto (x, y) na direção `angle` */
function femur(R, x, y, angle, length, h0, tone = 0) {
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
  const [ex, ey] = [x + ux * length, y + uy * length];
  R.area(Math.min(x, ex) - 4, Math.min(y, ey) - 4, Math.max(x, ex) + 5, Math.max(y, ey) + 5, (px, py) => {
    const p = (px + 0.5 - x) * ux + (py + 0.5 - y) * uy;
    const q = Math.abs((py + 0.5 - y) * ux - (px + 0.5 - x) * uy);
    const end = Math.min(p, length - p);
    if (end < -1) return;
    const half = end < 3 ? 2.5 - Math.max(0, 0.5 - end) * 0.6 : 1.3;
    if (q < half) R.max(px, py, h0 + Math.sqrt(half * half - q * q) - (end < 2 && q < 0.6 ? 0.8 : 0), 'osso', tone);
  });
}

/** Rosácea de ossos: crânio grande no centro, fêmures em raio e um anel de crânios */
export function boneRose(R, cx, cy, r) {
  if (!R.touches(cx - r - 8, cy - r - 8, cx + r + 8, cy + r + 8)) return;
  R.area(cx - r, cy - r, cx + r + 1, cy + r + 1, (x, y) => {
    if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r) R.set(x, y, -4 + fbm(x, y, 6, 5), 'breu', 0.04);
  });
  const rays = 20;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2;
    femur(R, cx + Math.cos(a) * r * 0.34, cy + Math.sin(a) * r * 0.34, a, r * 0.42, 0.5 + (i % 2), (hash(i, 3) - 0.5) * 0.16 - 0.04);
  }
  const ring = Math.round((Math.PI * 2 * r * 0.93) / 12);
  for (let i = 0; i < ring; i++) {
    const a = (i / ring) * Math.PI * 2 - Math.PI / 2;
    skull(
      R,
      Math.round(cx + Math.cos(a) * r * 0.93),
      Math.round(cy + Math.sin(a) * r * 0.93),
      5.2,
      3,
      Math.cos(a) < 0 ? 1 : -1,
      (hash(i, 5) - 0.5) * 0.12,
    );
  }
  for (const a of [0.7, Math.PI - 0.7]) femur(R, cx - Math.cos(a) * 15, cy + 5 - Math.sin(a) * 15, a, 30, 5);
  skull(R, cx, cy, 8.6, 9, 1, 0.04);
}
