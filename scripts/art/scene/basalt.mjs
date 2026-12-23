// Basalto em colunas, como nas grutas das ilhas vulcânicas: prismas de seis lados, encostados uns nos outros, que se
// quebram em blocos. Daqui saem a parede do fundo, a rocha, o piso, os feixes soltos, os tocos ao pé das paredes e as
// bocas de gruta, que seguem as colunas.
import { clamp, fbm, hash, smooth } from './noise.mjs';

/** Até onde as colunas são montadas (px): a fase inteira, para os pedaços combinarem */
const EXTENT = 5400;
/** Onde o relevo da rocha acaba e onde ela vira só sombra (px para dentro) */
const FLAT = 54;
const DEEP = 92;

/** Quinas da frente do prisma (0 a 1 na largura): entre elas fica a face do meio */
const corners = (id, seed) => [0.2 + 0.18 * hash(id, 2, seed), 0.62 + 0.2 * hash(id, 3, seed)];
/** Face em que `u` cai (0 = esquerda, 1 = meio, 2 = direita) e quanto o prisma já avançou ali (0 a 1) */
const facet = (u, [a, b]) => (u < a ? [0, u / a] : u < b ? [1, 1 - 0.12 * ((u - a) / (b - a))] : [2, (0.88 * (1 - u)) / (1 - b)]);
/** Juntas entre os blocos de uma coluna: { seg = o bloco, v = px desde o topo dele, left = px até o fim } */
function blocks(y, id, pitch, seed, out) {
  const joint = (k) => (k + 0.6 * (hash(id, k, seed + 2) - 0.5)) * pitch;
  let k = Math.floor(y / pitch);
  if (y < joint(k)) k--;
  else if (y >= joint(k + 1)) k++;
  out.seg = k;
  out.v = y - joint(k);
  out.left = joint(k + 1) - y;
}

/**
 * Colunas lado a lado: (x, y) => a que passa ali: { id, w = largura, x = o meio dela, u = 0 a 1, face, rise, side = px até
 * a coluna vizinha, seg, v, left }. `min`/`vary` = larguras, `cut` = altura dos blocos, `bend` = quanto elas se curvam (px).
 */
export function columns(seed, { min = 17, vary = 11, cut = 50, bend = 6, cell = 260 } = {}) {
  const xs = [-600];
  while (xs[xs.length - 1] < EXTENT) xs.push(xs[xs.length - 1] + min + Math.floor(hash(xs.length, 1, seed) * vary));
  const out = { id: 0, w: 0, x: 0, u: 0, face: 0, rise: 0, side: 0, seg: 0, v: 0, left: 0 }; // reaproveitado: ler antes da próxima consulta
  return (X, Y) => {
    const x = X + 0.5 + (fbm(X, Y * 0.7, cell, seed + 1, 2) - 0.5) * bend * 2;
    let [lo, hi] = [0, xs.length - 1];
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (xs[mid] <= x) lo = mid;
      else hi = mid;
    }
    const w = xs[hi] - xs[lo];
    const u = (x - xs[lo]) / w;
    [out.face, out.rise] = facet(u, corners(lo, seed));
    [out.id, out.w, out.u, out.x, out.side] = [lo, w, u, X + 0.5 + (0.5 - u) * w, Math.min(u, 1 - u) * w];
    // As juntas são côncavas ou convexas, como bola e soquete
    const bow = (hash(lo, 6, seed) < 0.5 ? 1 : -1) * (1 - (u * 2 - 1) ** 2) * w * 0.13;
    blocks(Y + 6000 + hash(lo, 5, seed) * cut + bow, lo, cut * (0.7 + 0.7 * hash(lo, 4, seed)), seed, out);
    return out;
  };
}

/** Pedra no ponto `p` de uma coluna: { h, mat, tone } */
const face = { h: 0, mat: 'pedra', tone: 0 };
export function basalt(p, x, y, seed, relief = 1) {
  const block = hash(p.id, p.seg, seed + 11);
  let h = p.rise * p.w * 0.3 + (hash(p.id, 7, seed) - 0.5) * 5 + (block - 0.5) * 2.4 + (fbm(x, y, 8, seed + 4) - 0.5) * 1.8;
  let tone = [0.08, 0, -0.12][p.face] + (hash(p.id, 8, seed) - 0.5) * 0.13 + (block - 0.5) * 0.1;
  let mat = fbm(x, y * 0.3, 46, seed + 3) > 0.61 ? 'pedraUmida' : block < 0.14 ? 'pedraClara' : 'pedra';
  if (p.side < 0.9) [h, mat, tone] = [h - 3, 'junta', 0];
  else if (p.v < 1.1) [h, mat, tone] = [h - 2.4, 'junta', 0.05];
  else if (p.v < 2.4)
    tone += 0.13; // a quina de cima do bloco pega a luz
  else if (p.left < 1.6) h -= 1.2;
  face.h = h * relief;
  face.mat = mat;
  face.tone = tone;
  return face;
}

/** Vizinhos que dizem se a parede está para acabar: [dx, dy, quanto] */
const EDGE = [
  [-2, 0, 1],
  [2, 0, 1],
  [0, -2, 0.5],
  [-5, 0, 0.6],
  [5, 0, 0.6],
  [-9, 0, 0.25],
  [9, 0, 0.25],
];
/** Colunas da parede do fundo: retas e largas embaixo; finas e em leque em cima (`tier` = linha em que elas trocam) */
const wallShafts = (seed) => columns(seed, { min: 18, vary: 12, cut: 66, bend: 8 });
const wallFans = (seed) => columns(seed + 40, { min: 9, vary: 7, cut: 30, bend: 70, cell: 170 });
/** `keep(coluna, y)` = só as colunas (de `columns`), ou a parte delas, que ficam: a parede acaba em degraus */
export function basaltWall(R, x0, y0, x1, y1, { seed = 1, relief = 0.72, tier = null, moss = 0, where, keep } = {}) {
  if (!R.touches(x0, y0, x1, y1)) return;
  const [shafts, fans] = [wallShafts(seed), wallFans(seed)];
  /** Quanto o ponto está perto do fim da parede (0 a 1), quando só uma parte das colunas fica */
  const brink = (x, y) => {
    let near = 0;
    for (const [dx, dy, k] of EDGE) if (k > near && !keep(shafts(x + dx, y + dy), y + dy)) near = k;
    return near;
  };
  R.area(x0, y0, x1, y1, (x, y) => {
    if (where && !where(x, y)) return;
    const end = keep ? brink(x, y) : 0;
    let p = shafts(x, y);
    if (keep && !keep(p, y)) return;
    const down = tier === null ? 1e9 : y - tier - (hash(p.id, 12, seed) - 0.5) * 38;
    if (down < 0) p = fans(x, y);
    const b = basalt(p, x, y, seed + (down < 0 ? 40 : 0), relief * (down < 0 ? 0.7 : 1));
    const swell = (fbm(x, y, 130, seed + 5, 2) - 0.5) * 8;
    const shade = down < 0 ? -0.05 - 0.1 * smooth(-10, 0, down) : 0.08 * (1 - smooth(0, 5, down));
    const mossy = moss && b.mat !== 'junta' && fbm(x, y, 28, seed + 50) + moss * (p.v < 9 ? 1 : 0.3) > 0.95;
    R.set(
      x,
      y,
      b.h + swell + (down < 0 ? -2 : 0) - end * 5,
      mossy ? 'limo' : b.mat,
      b.tone + shade - end * 0.16 + (fbm(x, y, 170, seed + 6, 2) - 0.5) * 0.14,
    );
  });
}

/**
 * Boca de gruta aberta nas colunas: cada uma acaba numa altura, em degraus que formam o arco; o que falta embaixo são os
 * tocos. `top` = onde o arco nasce, `rise` = quanto ele sobe, `sill` = altura dos tocos, `depth` = grossura da parede.
 */
export function mouth(R, cx, half, top, bottom, { seed = 1, rise = half * 0.6, sill = 0, depth = 11, rough = 26 } = {}) {
  if (!R.touches(cx - half - 40, top - rise - 40, cx + half + 40, bottom + 4)) return;
  const shafts = wallShafts(seed);
  const open = (x, y) => {
    const p = shafts(x, y);
    const u = (p.x - cx) / half;
    if (Math.abs(u) >= 1 || y >= bottom - sill * hash(p.id, 14, seed)) return false;
    return y > top - rise * Math.sqrt(1 - u * u) + (hash(p.id, 13, seed) - 0.5) * rough;
  };
  R.area(cx - half - 24, top - rise - rough, cx + half + 24, bottom, (x, y) => {
    if (!open(x, y)) {
      if (open(x, y + 4) || open(x + 4, y) || open(x - 4, y)) R.touch(x, y, { sink: 1.6, tone: 0.07 }); // quina gasta
      return;
    }
    if (open(x - depth, y - depth * 0.8) && open(x, y - depth * 0.8)) return R.clear(x, y);
    // Grossura da parede: a ponta das colunas e o lado, na sombra
    const p = shafts(x - 4, y);
    R.set(
      x,
      y,
      -6 + p.rise * 2 - (p.side < 1 ? 2 : 0) + (fbm(x, y, 7, seed) - 0.5) * 2,
      p.side < 1 ? 'junta' : 'pedraUmida',
      -0.2 + [0.05, 0, -0.05][p.face],
    );
  });
}

/**
 * Rocha em colunas (pele de skins.mjs). O chão continua exato; do teto as colunas pendem em comprimentos diferentes e, dos
 * lados, os blocos entram ou saem alguns px. `hot(x, y)` = quanto o magma acende as juntas lá dentro (0 a 1); `only(x, y)` =
 * onde ela aparece.
 */
export function basaltRock(R, look, { w, inside, outside, top, bottom, above, under }, [x0, y0, x1, y1], { hot = null, only = null } = {}) {
  const seed = look.seed + 201;
  const shafts = columns(seed, { min: 18, vary: 13, cut: 48, bend: 5 });
  const paint = (x, y, d, p, edge) => {
    const heat = hot ? hot(x, y) * smooth(9, 20, d) * smooth(74, 40, d) : 0;
    if (heat > 0.05) {
      const gap = Math.min(p.side, p.v, p.left);
      if (gap < 0.5 + heat * 1.3) return R.set(x, y, -2, 'magma', -0.52 + 0.62 * heat + (fbm(x, y, 11, seed + 61) - 0.5) * 0.3);
      if (gap < 2 + heat * 4) return R.set(x, y, -1, 'pedraQuente', -0.4 + 0.5 * heat * (1 - gap / 7));
    }
    if (d > DEEP) return R.set(x, y, 0, 'pedra', -0.67);
    const b = basalt(p, x, y, seed);
    const dark = -0.17 * smooth(9, 34, d) - 0.5 * smooth(20, DEEP, d);
    const mossy = look.moss && d < 40 && b.mat !== 'junta' && fbm(x, y, 26, seed + 13) + look.moss * (p.v < 8 ? 1 : 0.3) - d * 0.004 > 0.92;
    R.set(x, y, (5 + b.h - 5 * (1 - smooth(0, 7, edge))) * (1 - smooth(FLAT - 16, FLAT, d)), mossy ? 'limo' : b.mat, b.tone + dark);
  };
  R.area(x0, y0, x1, y1, (x, y) => {
    if (only && !only(x, y)) return;
    const i = y * w + x;
    const d = inside[i];
    const p = shafts(x, y);
    const jut = Math.round(hash(p.id, p.seg, seed + 5) * 11 - 5); // o bloco entra ou sai
    if (d) {
      if (top[i] > 13 && top[i] > d + 0.5 && bottom[i] > d + 0.5 && d <= -jut) return;
      return paint(x, y, d, p, top[i] < 13 ? 20 : d + Math.max(0, jut));
    }
    const [o, up, down] = [outside[i], above[i], under[i]];
    if (down < 14 || down <= o + 2) return; // perto do chão: o piso fica exato
    if (up > o + 1.5) return o < jut ? paint(x, y, 1, p, jut - o) : undefined;
    const long = hash(p.id, 9, seed) ** 1.5 * 34 * clamp((up + down) / 240, 0.15) + (p.u - 0.5) * 3;
    if (up > long) return;
    paint(x, y, 1, p, 9);
    if (long - up < 3) R.touch(x, y, { sink: 2, tone: -0.14 }); // a ponta
  });
}

/** Topo de um prisma visto quase de lado: até onde ele chega para a frente (ou para trás), em px */
const brim = (u, [a, b], deep) => deep * (u < a ? u / a : u < b ? 1 : (1 - u) / (1 - b));

/** Piso: os topos das colunas, claros e gastos, com a quina de cada hexágono virada para quem olha */
export function causeway(R, x0, x1, y0, seed) {
  for (let x = x0, k = 0; x < x1; k++) {
    let wide = 17 + Math.floor(hash(k, 1, seed) * 13);
    if (x1 - x - wide < 12) wide = x1 - x;
    const from = x;
    const id = seed + k * 7;
    const ends = corners(id, 5);
    const low = hash(id, 4, 5) < 0.28 ? 1 : 0;
    const tint = (hash(id, 5, 5) - 0.5) * 0.12;
    R.area(from, y0, from + wide, y0 + 17, (xx, yy) => {
      const u = (xx + 0.5 - from) / wide;
      const v = yy - y0 - low;
      if (v < 0) return;
      const lip = 2.6 + brim(u, ends, 3.6);
      const joint = xx === from;
      if (v < lip) {
        const pool = fbm(xx, yy * 2, 9, id) > 0.7; // poça no topo gasto
        return R.set(
          xx,
          yy,
          7 + v * 0.25 - (joint ? 2 : 0) + (fbm(xx, yy, 6, id) - 0.5) * 0.8,
          joint ? 'junta' : pool ? 'pedraUmida' : 'pedraClara',
          tint + (v < 1 ? 0.16 : 0.04) + (lip - v < 1.2 ? 0.08 : 0),
        );
      }
      const [side, rise] = facet(u, ends);
      R.set(
        xx,
        yy,
        4 + rise * 3 - (joint ? 3 : 0) - (v - lip) * 0.12,
        joint ? 'junta' : 'pedra',
        tint + [0.06, -0.02, -0.14][side] - (v - lip < 1 ? 0.08 : 0),
      );
    });
    x += wide;
  }
}

/**
 * Um prisma em pé, do topo `y0` até `y1`; `cap` = o topo dele aparece; `lean` = px que ele anda para o lado até lá em cima;
 * `mat(x, y)` = outro material em alguns pontos
 */
export function prism(R, cx, w, y0, y1, { h0 = 4, seed = cx, cap = true, lean = 0, tone = 0, cut = 46, mat } = {}) {
  const deep = w * 0.16;
  const tall = Math.max(1, y1 - y0);
  if (!R.touches(cx - w - Math.abs(lean), y0 - deep - 2, cx + w + Math.abs(lean), y1)) return;
  const ends = corners(seed, 9);
  const p = { id: seed, w, u: 0, face: 0, rise: 0, side: 0, seg: 0, v: 0, left: 0 };
  R.area(cx - w / 2 - Math.abs(lean) - 1, y0 - deep - 1, cx + w / 2 + Math.abs(lean) + 1, y1, (x, y) => {
    const u = (x + 0.5 - cx - lean * ((y1 - y) / tall)) / w + 0.5;
    if (u <= 0 || u >= 1) return;
    const front = cap ? brim(u, ends, deep) : 0;
    if (y < y0 - front) return;
    if (cap && y < y0 + front) {
      const rim = y > y0 + front - 1.3 ? 0.08 : 0;
      return R.max(x, y, h0 + w * 0.3 + 1 + (fbm(x, y, 5, seed) - 0.5) * 0.8, 'pedraClara', tone + 0.1 + rim);
    }
    [p.face, p.rise] = facet(u, ends);
    [p.u, p.side] = [u, Math.min(u, 1 - u) * w];
    blocks(y + 6000 + hash(seed, 5, 9) * cut, seed, cut * (0.7 + 0.7 * hash(seed, 4, 9)), 9, p);
    const b = basalt(p, x, y, seed % 97);
    R.max(x, y, h0 + b.h, mat?.(x, y) ?? b.mat, tone + b.tone);
  });
}

/** Feixe solto de prismas que segura o teto (ou, com `broken`, quebrado em alturas diferentes); `r` = meia largura */
export function bundle(R, cx, y0, y1, r, { h0 = 3, seed = cx, broken = 0, flare = 0.5 } = {}) {
  if (!R.touches(cx - r * 2, y0 - 8, cx + r * 2, y1)) return;
  for (const row of [0, 1, 2]) {
    const reach = r * [0.8, 1, 0.66][row];
    const n = Math.max(1, Math.round((reach * 2) / 15));
    for (let i = 0; i < n; i++) {
      const id = Math.round(seed * 3 + row * 41 + i * 7);
      const w = ((reach * 2) / n) * (1.06 + 0.26 * hash(id, 1));
      const x = cx + ((i + 0.5) / n - 0.5) * 2 * reach + (hash(id, 2) - 0.5) * 4;
      const top = broken ? y0 + (y1 - y0) * broken * hash(id, 3) * [0.55, 0.85, 1.15][row] : y0;
      // Lá em cima as colunas de fora se abrem, e o feixe se funde com o teto
      const lean = broken ? 0 : ((x - cx) / r) * r * flare * hash(id, 4);
      prism(R, x, w, Math.min(y1 - 10, top), y1, { h0: h0 + [0, 4, 8][row], seed: id, cap: broken > 0, lean, tone: [-0.14, -0.03, 0.03][row] });
    }
  }
}

/** Tocos em degraus ao pé da parede, de x0 a x1; `ground(x)` = linha do chão ali; `tall` = os mais altos (px) */
export function stumps(R, x0, x1, ground, seed, { tall = 44, w = 17, rows = 3, h0 = 2 } = {}) {
  for (let row = 0; row < rows; row++) {
    const reach = tall * (1 - row * (0.72 / rows));
    for (let x = x0 + hash(row, 1, seed) * w, i = 0; x < x1; i++) {
      const id = seed * 13 + row * 101 + i;
      const wide = w * (0.8 + 0.5 * hash(id, 1));
      const swell = smooth(0.3, 0.74, fbm(x, row * 40, 90, seed)) * smooth(0, 46, Math.min(x - x0, x1 - x) + 26);
      const up = Math.round(reach * swell * (0.72 + 0.5 * hash(id, 2)));
      if (up > 5) prism(R, Math.round(x), wide, ground(x) - up, ground(x) + 4, { h0: h0 + row * 4, seed: id, tone: -0.1 + row * 0.05 });
      x += wide * 0.86;
    }
  }
}
