// Plantas do cenário: árvores mortas e a hera que cobre as ruínas.
import { fbm, hash } from './noise.mjs';
import { curve, taper } from './organic.mjs';

/** Galho torto que se divide: do ponto (x, y) na direção `angle` */
function branch(R, x, y, angle, length, r, seed, id, h0) {
  const points = [[x, y]];
  let a = angle;
  for (let i = 1; i <= 5; i++) {
    a += (hash(id, i, seed) - 0.5) * 0.75;
    const [px, py] = points[i - 1];
    points.push([px + (Math.cos(a) * length) / 5, py + (Math.sin(a) * length) / 5]);
  }
  const path = curve(points);
  taper(R, path, r, r * 0.55, {
    h0,
    mat: (t, u) => (fbm(t * length, u * 6 + id, 12, seed) > 0.62 ? 'pedraUmida' : 'casca'),
    seed: seed + id,
    grain: 2,
  });
  if (r < 0.9 || length < 14) return;
  const n = r > 5 ? 4 : 3;
  for (let k = 0; k < n; k++) {
    const at = path[Math.floor(path.length * (0.42 + (0.56 * (k + hash(id, k + 9, seed))) / n))] ?? path.at(-1);
    const side = (k + id) % 2 ? 1 : -1;
    const spread = 0.45 + hash(id, k + 19, seed) * 0.7;
    // Galhos novos querem subir, mas os pesados caem nas pontas
    branch(
      R,
      at[0],
      at[1],
      a + side * spread,
      length * (0.5 + hash(id, k + 29, seed) * 0.24),
      r * (0.42 + hash(id, k + 39, seed) * 0.16),
      seed,
      id * 5 + k + 1,
      h0 - 0.6,
    );
  }
}
/** Árvore morta com raízes à mostra; `tall` = altura do tronco, `lean` = para onde pende (-1 a 1) */
export function deadTree(R, x, y, tall, seed, { lean = 0, r = tall * 0.075, h0 = 5 } = {}) {
  if (!R.touches(x - tall * 1.3, y - tall * 2.1, x + tall * 1.3, y + 6)) return;
  for (let i = 0; i < 5; i++) {
    const side = (i / 4) * 2 - 1;
    taper(
      R,
      curve([
        [x + side * r * 0.4, y - r * 2.2],
        [x + side * r * 1.6, y - r * 0.6],
        [x + side * r * (2.8 + hash(i, 1, seed) * 1.6), y + 3],
      ]),
      r * 0.55,
      1,
      { h0, mat: 'casca', seed: seed + i, grain: 2 },
    );
  }
  branch(R, x, y + 2, -Math.PI / 2 + lean * 0.35, tall, r, seed, 1, h0);
}

/** Hera: manto de folhas miúdas que desce do alto da parede entre x0 e x1, até perto de y1; só onde há parede */
export function ivy(R, x0, y0, x1, y1, seed, { cover = 0.5 } = {}) {
  if (!R.touches(x0, y0, x1, y1 + 8)) return;
  const CELL = 4;
  for (let gy = Math.floor(y0 / CELL); gy * CELL < y1; gy++)
    for (let gx = Math.floor(x0 / CELL); gx * CELL < x1; gx++) {
      const x = Math.round(gx * CELL + hash(gx, gy, seed) * 4);
      const y = Math.round(gy * CELL + hash(gx, gy, seed + 1) * 4);
      const down = (y - y0) / (y1 - y0);
      const side = Math.min(1, Math.min(x - x0, x1 - x) / 40);
      const thick = fbm(x, y * 0.45, 38, seed + 2) * 0.7 + fbm(x, 0, 13, seed + 3) * 0.5 + side * 0.3 - down * 0.75;
      if (thick < 1.02 - cover) continue;
      const i = R.at(x, y);
      if (i < 0 || !R.mat[i]) continue; // sem parede atrás, sem hera
      const lift = 6 + hash(gx, gy, seed + 4) * 3;
      const lean = hash(gx, gy, seed + 5) < 0.5 ? 1 : -1;
      const tone = (hash(gx, gy, seed + 6) - 0.5) * 0.16;
      for (const [dx, dy, h] of [
        [0, 0, 1.6],
        [lean, 0, 1],
        [-lean, 0, 0.7],
        [0, 1, 1],
        [0, -1, 0.8],
        [lean, 1, 0.4],
      ])
        R.max(x + dx, y + dy, lift + h, 'hera', tone);
    }
}
