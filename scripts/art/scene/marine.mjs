// O mar em cima das coisas (Ato 2): a linha d'água com sal, limo e cracas, as algas, os corais e as redes. Tudo em relevo.
import { clamp, fbm, hash, noise, smooth } from './noise.mjs';
import { bezier, curve, taper } from './organic.mjs';

// ---------- linha d'água ----------
/** Craca do ponto (x, y): cone miúdo com um furo; devolve [altura, material, claridade] ou null */
function barnacle(x, y, dense, seed) {
  const CELL = 4;
  const [gx, gy] = [Math.floor(x / CELL), Math.floor(y / CELL)];
  for (let j = gy - 1; j <= gy + 1; j++)
    for (let i = gx - 1; i <= gx + 1; i++) {
      if (hash(i, j, seed) > dense) continue;
      const r = 0.9 + hash(i, j, seed + 1) ** 2 * 1.7;
      const d = Math.hypot(x + 0.5 - (i + 0.2 + 0.6 * hash(i, j, seed + 2)) * CELL, y + 0.5 - (j + 0.2 + 0.6 * hash(i, j, seed + 3)) * CELL);
      if (d < r) return [d < r * 0.4 ? 0.4 : 2 - d / r, 'craca', d < r * 0.4 && r > 1.4 ? -0.34 : (hash(i, j, seed + 4) - 0.6) * 0.24];
    }
  return null;
}
/**
 * O que o mar deixa na pedra já pintada, perto da superfície de cada corpo d'água (Plan.waters): crosta de sal em cima,
 * uma faixa de limo na linha e cracas, mexilhões e algas miúdas daí para baixo. `growth` = quanto cresce (0 a 1);
 * `depth(x, y)` = px para dentro da rocha: nada nasce longe da borda dela.
 */
export function seaGrowth(R, waters, { growth = 0.5 }, seed, depth = () => 0) {
  for (const { x0, x1, high, bottom } of waters)
    R.area(x0 - 34, high - 64, x1 + 34, bottom + 40, (x, y) => {
      const i = R.at(x, y);
      if (!R.mat[i] || depth(x, y) > 14 + fbm(x, y, 18, seed + 10) * 36) return;
      // Altura acima da maré, com a linha torta
      const up = high - y + (fbm(x, 3, 46, seed) - 0.5) * 22 + (fbm(x, y, 9, seed + 1) - 0.5) * 6;
      if (up > 46) return;
      const speck = noise(x, y, 2, seed + 3); // borda esfarelada, sem contorno
      const patch = fbm(x, y * 0.7, 26, seed + 2) + (speck - 0.5) * 0.22;
      if (up > 12) {
        // Respingos: sal seco e fios de limo que escorrem
        if (patch > 0.73) return R.touch(x, y, { tone: speck * 0.05 - 0.03, sink: -0.3, mat: 'sal' });
        if (fbm(x, 5, 7, seed + 4) - up * 0.012 + (speck - 0.5) * 0.12 > 0.52) R.touch(x, y, { mat: 'limo', tone: -0.03, sink: -0.3 });
        return;
      }
      const near = Math.exp(-(((up + 6) / 22) ** 2));
      const shell = barnacle(x, y, (0.05 + 0.8 * near) * smooth(0.5, 0.62, fbm(x, y, 22, seed + 5)) * (0.5 + growth), seed + 6);
      if (shell) return R.touch(x, y, { sink: -shell[0], mat: shell[1], tone: shell[2] });
      const lush = patch + near * 0.36 + growth * 0.16;
      if (lush < 0.74) return R.touch(x, y, { tone: -0.05 }); // pedra molhada
      const old = fbm(x, y, 40, seed + 7) > 0.56 && up < -14;
      const tuft = noise(x, y, 3, seed + 8);
      R.touch(x, y, { sink: -0.4 - tuft * 1.6, mat: old ? 'algaEscura' : 'limo', tone: (tuft - 0.5) * 0.2 + (fbm(x, y, 16, seed + 9) - 0.5) * 0.2 });
    });
}

// ---------- algas ----------
/** Alga comprida que sobe do chão em (x, y): talo torto, folhas dos dois lados e boias de ar */
export function kelp(R, x, y, tall, seed, { mat = 'alga', h0 = 3, sway = tall * 0.09 } = {}) {
  if (!R.touches(x - sway - 26, y - tall - 12, x + sway + 26, y + 2)) return;
  const at = (k) => x + Math.sin(k * 0.031 + seed) * sway * (k / tall) + Math.sin(k * 0.1 + seed * 2.3) * 1.4;
  for (let k = 0; k < tall; k += 0.5) {
    const r = 1.5 - (k / tall) * 0.8;
    for (let q = -r; q <= r; q += 0.5)
      R.max(Math.round(at(k) + q - 0.5), Math.round(y - k), h0 + Math.sqrt(Math.max(0, 1 - (q / (r + 0.2)) ** 2)) * r, 'algaEscura', 0.04);
  }
  for (let k = 9, i = 0; k < tall; k += 5 + hash(i, 1, seed) * 5, i++) {
    const side = i % 2 ? 1 : -1;
    const long = (15 + hash(i, 2, seed) * 15) * (1 - 0.4 * (k / tall));
    const [sx, sy] = [at(k), y - k];
    // Sobem abertas; a ponta das mais velhas cede
    const rise = 0.45 + hash(i, 3, seed) * 0.6;
    const path = bezier(
      [sx, sy],
      [sx + side * long * 0.4, sy - long * 0.2],
      [sx + side * long * 0.6, sy - long * rise],
      [sx + side * long * 0.95, sy - long * (rise - 0.1 + 0.3 * hash(i, 6, seed))],
    );
    taper(R, path, 0, 0, {
      h0: h0 + 1 + hash(i, 4, seed) * 1.6,
      mat: (t, u) => (Math.abs(u) < 0.22 && t > 0.1 ? 'algaEscura' : mat),
      radius: (t) => 0.4 + 2.1 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)) ** 0.7,
      seed: seed + i,
      grain: 0.8,
      tone: (hash(i, 5, seed) - 0.5) * 0.16,
    });
    R.area(sx + side * 2 - 2, sy - 3, sx + side * 2 + 3, sy + 2, (px, py) => {
      const d = Math.hypot(px + 0.5 - sx - side * 2.4, py + 0.5 - sy + 0.6);
      if (d < 1.9) R.max(px, py, h0 + 4 - d * 0.8, mat, 0.12);
    });
  }
}
/** Tufo de fitas que sobem do chão entre x0 e x1; com `down`, pendem da beira na linha `y` */
export function ribbons(R, x0, x1, y, tall, seed, { mat = 'alga', every = 4, h0 = 5, down = false } = {}) {
  if (!R.touches(x0 - tall * 0.4, y - tall, x1 + tall * 0.4, y + tall)) return;
  for (let x = x0, i = 0; x < x1; x += every * (0.4 + hash(i, 1, seed)), i++) {
    const lush = fbm(x, y, 30, seed + 40);
    const long = tall * (0.35 + 0.65 * hash(i, 2, seed)) * (0.4 + lush);
    const lean = (hash(i, 3, seed) - 0.5) * 0.5;
    const curl = 0.05 + hash(i, 4, seed) * 0.06;
    let px = x;
    for (let k = 0; k < long; k++) {
      px += lean * 0.5 + Math.sin(k * curl + i) * 0.3;
      const wide = k < long * 0.75 ? 2 : 1;
      for (let q = 0; q < wide; q++)
        R.max(
          Math.round(px) + q,
          y + (down ? k : -1 - k),
          h0 + (q ? 0 : 0.8) - k * 0.02 + hash(i, 5) * 0.8,
          hash(i, 6, seed) < 0.24 ? 'algaEscura' : mat,
          (hash(i, 7, seed) - 0.5) * 0.18,
        );
    }
  }
}

// ---------- corais ----------
/** Coral de galhos (chifre de veado): grosso, com as pontas claras; `angle` = para onde cresce */
export function antler(R, x, y, size, seed, { mat = 'coral', tip = 'osso', angle = -Math.PI / 2, h0 = 4, r = size * 0.11, depth = 3 } = {}) {
  if (!R.touches(x - size * 1.7, y - size * 1.7, x + size * 1.7, y + size * 1.7)) return;
  const bend = (hash(seed, 1) - 0.5) * 0.7;
  const long = size * (0.42 + hash(seed, 2) * 0.16);
  const [ex, ey] = [x + Math.cos(angle + bend) * long, y + Math.sin(angle + bend) * long];
  const path = curve([
    [x, y],
    [x + Math.cos(angle) * long * 0.5, y + Math.sin(angle) * long * 0.5],
    [ex, ey],
  ]);
  const last = !depth || r < 1.3;
  taper(R, path, r, last ? r * 0.75 : r * 0.82, {
    h0,
    mat: (t, u) => (last && t > 0.72 ? tip : noise(t * long * 0.5, u * 2, 2, seed) > 0.8 ? tip : mat),
    seed,
    grain: 1.2,
    tone: (hash(seed, 3) - 0.5) * 0.08,
  });
  if (last) return;
  const arms = 2 + (hash(seed, 4) < 0.45 ? 1 : 0);
  for (let i = 0; i < arms; i++) {
    const spread = (i - (arms - 1) / 2) * (0.85 + hash(seed, 5 + i) * 0.4);
    antler(R, ex, ey, size * (0.6 + hash(seed, 8 + i) * 0.14), seed * 5 + i + 1, {
      mat,
      tip,
      angle: angle + bend * 0.5 + spread,
      h0: h0 + 0.8 - i * 0.7,
      r: r * 0.8,
      depth: depth - 1,
    });
  }
}
/** Leque-do-mar: renda chata que abre a partir do pé em (x, y) */
export function seaFan(R, x, y, r, seed, { mat = 'coralRoxo', angle = -Math.PI / 2, h0 = 4, open = 1.05 } = {}) {
  if (!R.touches(x - r - 4, y - r - 4, x + r + 4, y + r + 4)) return;
  R.area(x - r - 3, y - r - 3, x + r + 4, y + r + 4, (px, py) => {
    const [dx, dy] = [px + 0.5 - x, py + 0.5 - y];
    const p = Math.hypot(dx, dy);
    let a = Math.atan2(dy, dx) - angle;
    a = a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI + (fbm(px, py, 16, seed) - 0.5) * 0.34;
    const edge = r * (1 - 0.28 * (a / open) ** 2) * (0.86 + 0.2 * fbm(a * 14, 1, 3, seed + 1));
    if (Math.abs(a) > open || p > edge) return;
    // Nervuras que dobram de número com a distância, e fios que as ligam
    const n = 2 ** Math.min(4, 1 + Math.floor(Math.log2(Math.max(1, p / (r * 0.16)))));
    const f = (a / open + 1) * n;
    const rib = Math.abs(f - Math.round(f)) * ((p * open) / n);
    const link = Math.abs(((p + hash(Math.floor(f), 3, seed) * 6) % 6) - 3);
    const thick = 1.5 - (p / r) * 0.8;
    if (rib < thick) R.max(px, py, h0 + 2.2 - rib - (p / r) * 1.2, mat, 0.03 - (p / r) * 0.04);
    else if (link < 0.55) R.max(px, py, h0 + 0.4, mat, -0.08);
  });
}
/** Coral-cérebro: cúpula com sulcos em labirinto, apoiada na linha `y` */
export function brainCoral(R, x, y, r, seed, { mat = 'coralAmarelo', h0 = 2, tall = r * 0.8 } = {}) {
  R.area(x - r - 2, y - tall - 2, x + r + 3, y + 1, (px, py) => {
    const [u, v] = [(px + 0.5 - x) / (r * (0.94 + 0.12 * fbm(px, py, 14, seed))), (py + 0.5 - y) / tall];
    const q = u * u + v * v;
    if (q >= 1) return;
    const maze = Math.sin(fbm(px, py, 15, seed + 1, 2) * 44 + u * 3);
    R.max(px, py, h0 + Math.sqrt(1 - q) * r * 0.75 + maze * 1.3, maze < -0.35 ? 'algaRubra' : mat, maze < -0.35 ? -0.1 : 0);
  });
}
/** Feixe de tubos com a boca escura, apoiado na linha `y` */
export function tubeCoral(R, x, y, tall, n, seed, { mat = 'coralRosa', h0 = 3 } = {}) {
  for (let i = 0; i < n; i++) {
    const side = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
    const long = tall * (0.5 + 0.5 * hash(i, 1, seed)) * (1 - Math.abs(side) * 0.25);
    const r = 2.6 + hash(i, 2, seed) * 2.2 + tall * 0.02;
    const [tx, ty] = [x + side * (n * 2.6 + long * 0.3), y - long];
    const h = h0 + hash(i, 3, seed) * 3;
    taper(R, bezier([x + side * n * 1.5, y], [x + side * n * 1.8, y - long * 0.4], [tx, ty + long * 0.3], [tx, ty]), r * 0.8, r, {
      h0: h,
      mat,
      seed: seed + i,
      grain: 1,
      tone: (hash(i, 4, seed) - 0.5) * 0.14,
    });
    R.area(tx - r - 2, ty - r, tx + r + 3, ty + r, (px, py) => {
      const d = Math.hypot((px + 0.5 - tx) / (r + 0.8), (py + 0.5 - ty) / (r * 0.55 + 0.6));
      if (d < 0.62) R.max(px, py, h + r + 1, 'breu', -0.05);
      else if (d < 1) R.max(px, py, h + r + 1.8, mat, 0.1);
    });
  }
}
/** Prateleiras de coral em volta de (x, y), umas embaixo das outras: pratos vistos um pouco de cima, com anéis de crescimento */
export function shelfCoral(R, x, y, n, seed, { mat = 'coralRoxo', wide = 24, h0 = 3 } = {}) {
  for (let i = 0; i < n; i++) {
    const w = wide * (0.55 + hash(i, 1, seed) * 0.45);
    const deep = w * 0.3;
    const cx = x + (hash(i, 3, seed) - 0.5) * wide * 0.9;
    const cy = y + i * (deep + 4 + hash(i, 2, seed) * 5);
    const brim = (px) => 1 + (fbm(px, i * 9, 8, seed) - 0.5) * 0.36;
    R.area(cx - w * 1.3, cy - deep * 1.3, cx + w * 1.3, cy + deep + 9, (px, py) => {
      const u = (px + 0.5 - cx) / (w * brim(px));
      if (Math.abs(u) >= 1) return;
      const front = deep * Math.sqrt(1 - u * u); // até onde o prato chega para a frente
      const v = py + 0.5 - cy;
      if (v < -front * 0.7) return;
      const q = Math.hypot(u, v / deep);
      if (v < front)
        return R.max(px, py, h0 + 5 + i * 0.4 + Math.sin(q * 13) * 0.7 + v * 0.12, q > 0.86 ? 'osso' : mat, 0.05 - (q > 0.86 ? 0.06 : 0));
      if (v < front + 4 + (1 - Math.abs(u)) * 3) R.max(px, py, h0 + 3.4 - (v - front) * 0.5, mat, -0.14);
    });
  }
}
/** Anêmona: pé gordo e um tufo de tentáculos, com as pontas acesas se houver `lit` */
export function anemone(R, x, y, r, seed, { mat = 'coralRosa', lit = 'polipoRosa', h0 = 4 } = {}) {
  if (!R.touches(x - r * 2, y - r * 2.4, x + r * 2, y + 1)) return;
  R.area(x - r, y - r, x + r + 1, y, (px, py) => {
    const u = (px + 0.5 - x) / (r * (0.7 + (0.3 * (y - py)) / r));
    if (Math.abs(u) < 1) R.max(px, py, h0 + Math.sqrt(1 - u * u) * r * 0.6 + Math.cos(u * 9) * 0.5, mat, -0.08);
  });
  const n = Math.round(10 + r * 1.3);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / n - 0.5) * 2.9;
    const long = r * (1 + hash(i, 1, seed) * 0.9);
    const [sx, sy] = [x + Math.cos(a) * r * 0.5, y - r + Math.sin(a) * r * 0.2];
    const curl = (hash(i, 2, seed) - 0.5) * r * 0.9;
    taper(
      R,
      bezier(
        [sx, sy],
        [sx + Math.cos(a) * long * 0.5, sy + Math.sin(a) * long * 0.5],
        [sx + Math.cos(a) * long * 0.8 + curl * 0.6, sy + Math.sin(a) * long * 0.8],
        [sx + Math.cos(a) * long + curl, sy + Math.sin(a) * long],
      ),
      1.5,
      1,
      {
        h0: h0 + 2 + hash(i, 3, seed) * 2,
        mat: (t) => (lit && t > 0.8 ? lit : mat),
        seed: seed + i,
        grain: 0.5,
        tone: (hash(i, 4, seed) - 0.5) * 0.16,
      },
    );
  }
}
/** O que pode nascer num recife: (R, x, y, tamanho, semente) */
const REEF = [
  (R, x, y, s, seed) => antler(R, x, y + 2, s * 1.1, seed, { mat: hash(seed, 21) < 0.5 ? 'coral' : 'coralAmarelo' }),
  (R, x, y, s, seed) => brainCoral(R, x, y + 1, s * 0.62, seed, { mat: ['coralAmarelo', 'coralRosa', 'coralMorto'][Math.floor(hash(seed, 22) * 3)] }),
  (R, x, y, s, seed) =>
    tubeCoral(R, x, y, s * 0.9, 3 + Math.floor(hash(seed, 23) * 4), seed, { mat: hash(seed, 24) < 0.5 ? 'coralRosa' : 'coralRoxo' }),
  (R, x, y, s, seed) => seaFan(R, x, y + 1, s * 1.15, seed, { mat: hash(seed, 25) < 0.6 ? 'coralRoxo' : 'coral' }),
  (R, x, y, s, seed) =>
    anemone(R, x, y + 1, s * 0.36, seed, { mat: hash(seed, 26) < 0.5 ? 'coralRosa' : 'coral', lit: hash(seed, 27) < 0.5 ? 'polipo' : 'polipoRosa' }),
  (R, x, y, s, seed) => kelp(R, x, y + 2, s * 2.6, seed),
];
/**
 * Jardim de corais no chão entre x0 e x1 (px); `ground(x)` = linha do chão ali. `size` = tamanho médio, `every` = um a cada
 * tanto, `kinds` = quais de REEF (0 galhos, 1 cérebro, 2 tubos, 3 leque, 4 anêmona, 5 alga)
 */
export function reef(R, x0, x1, ground, seed, { size = 26, every = 34, kinds = [0, 1, 2, 3, 4, 5] } = {}) {
  for (let x = x0 + 8, i = 0; x < x1 - 8; x += every * (0.45 + hash(i, 1, seed) * 1.1), i++) {
    const s = size * (0.55 + hash(i, 2, seed) * 0.8);
    if (!R.touches(x - s * 1.8, 0, x + s * 1.8, 1e5)) continue;
    REEF[kinds[Math.floor(hash(i, 3, seed) * kinds.length)]](R, Math.round(x), ground(x), s, seed * 31 + i);
  }
}

// ---------- redes e cordas ----------
/** Corda torcida que faz barriga entre dois pontos */
export function rope(R, [xa, ya], [xb, yb], sag, { r = 1.6, h0 = 4, mat = 'corda' } = {}) {
  taper(
    R,
    curve([
      [xa, ya],
      [xa + (xb - xa) * 0.25, ya + (yb - ya) * 0.25 + sag * 0.75],
      [(xa + xb) / 2, (ya + yb) / 2 + sag],
      [xa + (xb - xa) * 0.75, ya + (yb - ya) * 0.75 + sag * 0.75],
      [xb, yb],
    ]),
    r,
    r,
    {
      h0,
      mat,
      grain: 1.6,
      seed: Math.round(xa + yb),
    },
  );
}
/** Rede de pesca pendurada entre x0 e x1: malha em losangos que cede no meio, com boias de cortiça em cima e rasgos */
export function net(R, x0, x1, y, drop, seed, { sag = 16, mesh = 9, h0 = 4 } = {}) {
  const top = (x) => y + Math.sin(((x - x0) / (x1 - x0)) * Math.PI) * sag;
  if (!R.touches(x0 - 4, y - 4, x1 + 4, y + sag + drop + 8)) return;
  R.area(x0, y - 2, x1, y + sag + drop + 6, (x, yy) => {
    const v = yy - top(x);
    const hem = drop * (0.72 + 0.28 * fbm(x, 2, 40, seed)) - (hash(x >> 3, 5, seed) < 0.2 ? 12 : 0);
    if (v < -1 || v > hem) return;
    if (v < 1.6) return R.max(x, yy, h0 + 3 - ((x + yy) % 4 ? 0 : 1), 'corda');
    if (fbm(x, yy, 24, seed + 1) > 0.72) return; // rasgo
    const [a, b] = [x + v * 0.9 + 4000, x - v * 0.9 + 4000];
    if (a % mesh < 1 || b % mesh < 1) R.max(x, yy, h0 + (a % mesh < 1 && b % mesh < 1 ? 1.4 : 0.6), 'rede', 0.05);
  });
  for (let x = x0 + 12, i = 0; x < x1 - 6; x += 22, i++) {
    const cy = top(x);
    R.area(x - 4, cy - 4, x + 5, cy + 5, (px, py) => {
      const d = Math.hypot((px + 0.5 - x) / 3.6, (py + 0.5 - cy) / 2.8);
      if (d < 1) R.max(px, py, h0 + 4 + Math.sqrt(1 - d * d) * 2, 'coralAmarelo', -0.14);
    });
  }
}
/** Vela rasgada presa a uma verga que vai de (x, y) por `w` px */
export function sail(R, x, y, w, long, seed, { mat = 'vela', h0 = 5 } = {}) {
  R.area(x - 6, y - 3, x + w + 6, y + 3, (px, py) => R.max(px, py, h0 + 6 - Math.abs(py + 0.5 - y) * 1.1, 'madeira2'));
  R.area(x, y, x + w, y + long + 10, (px, py) => {
    const u = (px - x) / w;
    const v = (py - y) / long;
    const hem =
      1 -
      0.22 * fbm(px, 1, 30, seed) -
      (hash(Math.floor(u * 9), 3, seed) < 0.4 ? 0.3 * hash(Math.floor(u * 9), 4, seed) : 0) -
      0.1 * Math.sin(u * Math.PI);
    if (v > hem || u < 0.02 * v || u > 1 - 0.05 * v || (v > 0.15 && fbm(px * 1.1, py, 26, seed + 5) > 0.7)) return;
    const seam = (px - x + 200) % 19 < 1;
    const belly = Math.sin(u * Math.PI) * 3 * clamp(v * 2);
    R.max(
      px,
      py,
      h0 + belly + Math.sin(u * 16 + v * 3 + seed) * 1.2 * v - (seam ? 0.9 : 0) + (noise(px, py, 2, seed) - 0.5) * 0.5,
      mat,
      -0.05 * v - (fbm(px, py * 0.4, 20, seed + 6) > 0.6 ? 0.08 : 0),
    );
  });
}
