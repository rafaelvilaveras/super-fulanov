// Escultura 3D → pixel art. Cada desenho é um conjunto de peças (elipsoide, cone redondo, caixa, cilindro)
// descritas por distância; peças do mesmo grupo se fundem (carne, tecido). Projeção ortográfica de frente:
// x para a direita, y para baixo, z na direção de quem olha. Sai um buffer com material, normal, profundidade,
// oclusão e sombra por pixel, e `develop` transforma isso em pixel art com poucos tons.

// ---------- vetores ----------
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
};
export const rad = (d) => (d * Math.PI) / 180;
/** Matriz (linhas) a partir de ângulos em graus: gira em x, depois y, depois z */
export function rotM(rx = 0, ry = 0, rz = 0) {
  const [a, b, c] = [rad(rx), rad(ry), rad(rz)];
  const [sa, ca, sb, cb, sc, cc] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b), Math.sin(c), Math.cos(c)];
  // R = Rz · Ry · Rx
  return [cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa, sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa, -sb, cb * sa, cb * ca];
}
export const mv = (m, p) => [
  m[0] * p[0] + m[1] * p[1] + m[2] * p[2],
  m[3] * p[0] + m[4] * p[1] + m[5] * p[2],
  m[6] * p[0] + m[7] * p[1] + m[8] * p[2],
];
/** Base cuja coluna Y local aponta de a para b */
function alongY(a, b) {
  const y = V.norm(V.sub(b, a));
  const t = Math.abs(y[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const x = V.norm(V.cross(y, t));
  const z = V.cross(x, y);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}

// ---------- ruído ----------
const h3 = (x, y, z) => {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
export function noise3(x, y, z) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    zi = Math.floor(z);
  let fx = x - xi,
    fy = y - yi,
    fz = z - zi;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(h3(xi, yi, zi), h3(xi + 1, yi, zi), fx), l(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), fx), fy),
    l(l(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), fx), l(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), fx), fy),
    fz,
  );
}

// ---------- modelo ----------
const ELL = 0,
  CONE = 1,
  BOX = 2,
  CYL = 3,
  TOR = 4,
  POL = 5;
/**
 * m.part(material, { k, bump, paint }, (g) => { g.ball(...); g.cone(...); ... })
 *  k = raio da fusão entre as peças do grupo; bump = [amplitude, escala] do ruído na superfície;
 *  paint(p, n) => nome de outro material naquele ponto (costura, faixa, mancha) ou null.
 * Transformações: m.push(matriz, origem) gira/move o que vier depois; m.pop() desfaz.
 */
export function model() {
  const groups = [];
  const spots = [];
  let stack = [{ R: [1, 0, 0, 0, 1, 0, 0, 0, 1], o: [0, 0, 0] }];
  const top = () => stack[stack.length - 1];
  const at = (p) => {
    const { R, o } = top();
    return V.add(mv(R, p), o);
  };
  const mulM = (A, B) => {
    const r = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]);
    return r;
  };
  const m = {
    groups,
    spots,
    push(R, o = [0, 0, 0]) {
      const t = top();
      stack.push({ R: mulM(t.R, R), o: V.add(mv(t.R, o), t.o) });
      return m;
    },
    pop() {
      stack.pop();
      return m;
    },
    at,
    part(mat, opts, fn) {
      const g = { mat, k: opts.k ?? 0, bump: opts.bump ?? null, paint: opts.paint ?? null, prims: [], gloss: opts.gloss };
      const add = (p) => {
        g.prims.push(p);
        return api;
      };
      const api = {
        /** Elipsoide em c com raios r (número ou [x, y, z]); rot = [rx, ry, rz] graus */
        ball(c, rr, rot, cut = false) {
          const q = typeof rr === 'number' ? [rr, rr, rr] : rr;
          const R = rot ? mulM(top().R, rotM(...rot)) : top().R;
          return add({ t: ELL, c: at(c), R, d: [...q, 0], br: Math.max(...q), cut });
        },
        /** Cone de pontas redondas de a (raio ra) até b (raio rb) */
        cone(a, b, ra, rb = ra, cut = false) {
          const A = at(a),
            B = at(b);
          if (V.len(V.sub(B, A)) < 0.05) return add({ t: ELL, c: A, R: top().R, d: [ra, ra, ra, 0], br: ra, cut });
          return add({ t: CONE, a: A, b: B, d: [ra, rb], c: V.mix(A, B, 0.5), br: V.len(V.sub(B, A)) / 2 + Math.max(ra, rb), cut });
        },
        /** Caixa com cantos arredondados: meia-medida h, raio r */
        box(c, h, r = 0.4, rot, cut = false) {
          const R = rot ? mulM(top().R, rotM(...rot)) : top().R;
          return add({ t: BOX, c: at(c), R, d: [h[0], h[1], h[2], Math.min(r, ...h)], br: Math.hypot(...h), cut });
        },
        /** Cilindro de a até b, raio r, quina e */
        cyl(a, b, r, e = 0.3, cut = false) {
          const A = at(a),
            B = at(b);
          const hh = V.len(V.sub(B, A)) / 2;
          return add({ t: CYL, c: V.mix(A, B, 0.5), R: alongY(A, B), d: [r, hh, e, 0], br: Math.hypot(r, hh), cut });
        },
        /** Anel de raio r e espessura e; eixo = direção da normal do anel */
        ring(c, axis, r, e, cut = false) {
          const A = at(c),
            B = V.add(A, mv(top().R, axis));
          return add({ t: TOR, c: A, R: alongY(A, B), d: [r, e, 0, 0], br: r + e, cut });
        },
      };
      /** Chapa: polígono no plano xy (perfil), meia-espessura h em z e quina r */
      api.pol = (pts, h, r = 0.35, z = 0, cut = false, abaula = 0.55) => {
        const cx = pts.reduce((q, p) => q + p[0], 0) / pts.length,
          cy = pts.reduce((q, p) => q + p[1], 0) / pts.length;
        const q = pts.map((p) => [p[0] - cx, p[1] - cy]);
        return add({
          t: POL,
          c: at([cx, cy, z]),
          R: top().R,
          q,
          d: [h, Math.min(r, h), Math.min(abaula, h * 0.6), Math.max(0.5, ...q.map((p) => Math.abs(p[1])))],
          br: Math.hypot(Math.max(...q.map((p) => Math.hypot(p[0], p[1]))), h),
          cut,
        });
      };
      fn(api);
      if (g.prims.length) groups.push(g);
      return m;
    },
    /** Ponto de luz/detalhe de 1 px (ou w×h) por cima, se não estiver escondido atrás de algo */
    spot(p, color, { w = 1, h = 1, bias = 1.6, glow = true } = {}) {
      spots.push({ p: at(p), color, w, h, bias, glow });
      return m;
    },
  };
  return m;
}

// ---------- distâncias ----------
function primDist(p, x, y, z) {
  if (p.t === CONE) {
    const a = p.a,
      b = p.b,
      r1 = p.d[0],
      r2 = p.d[1];
    const bx = b[0] - a[0],
      by = b[1] - a[1],
      bz = b[2] - a[2];
    const l2 = bx * bx + by * by + bz * bz,
      rr = r1 - r2,
      a2 = l2 - rr * rr,
      il2 = 1 / l2;
    const ax = x - a[0],
      ay = y - a[1],
      az = z - a[2];
    const yy = ax * bx + ay * by + az * bz,
      zz = yy - l2;
    const qx = ax * l2 - bx * yy,
      qy = ay * l2 - by * yy,
      qz = az * l2 - bz * yy;
    const x2 = qx * qx + qy * qy + qz * qz,
      y2 = yy * yy * l2,
      z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
  }
  const R = p.R,
    dx = x - p.c[0],
    dy = y - p.c[1],
    dz = z - p.c[2];
  // para o espaço da peça (transposta)
  const lx = R[0] * dx + R[3] * dy + R[6] * dz,
    ly = R[1] * dx + R[4] * dy + R[7] * dz,
    lz = R[2] * dx + R[5] * dy + R[8] * dz;
  const d = p.d;
  if (p.t === ELL) {
    const ax = lx / d[0],
      ay = ly / d[1],
      az = lz / d[2];
    const k0 = Math.sqrt(ax * ax + ay * ay + az * az);
    const bx = ax / d[0],
      by = ay / d[1],
      bz = az / d[2];
    const k1 = Math.sqrt(bx * bx + by * by + bz * bz);
    return k1 < 1e-9 ? -Math.min(d[0], d[1], d[2]) : (k0 * (k0 - 1)) / k1;
  }
  if (p.t === BOX) {
    const r = d[3];
    const qx = Math.abs(lx) - d[0] + r,
      qy = Math.abs(ly) - d[1] + r,
      qz = Math.abs(lz) - d[2] + r;
    const mx = Math.max(qx, 0),
      my = Math.max(qy, 0),
      mz = Math.max(qz, 0);
    return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0) - r;
  }
  if (p.t === CYL) {
    const e = Math.min(d[2], d[0], d[1]);
    const qx = Math.sqrt(lx * lx + lz * lz) - d[0] + e,
      qy = Math.abs(ly) - d[1] + e;
    const mx = Math.max(qx, 0),
      my = Math.max(qy, 0);
    return Math.sqrt(mx * mx + my * my) + Math.min(Math.max(qx, qy), 0) - e;
  }
  if (p.t === POL) {
    const v = p.q,
      n = v.length;
    let dd = 1e9,
      sg = 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ex = v[j][0] - v[i][0],
        ey = v[j][1] - v[i][1],
        wx = lx - v[i][0],
        wy = ly - v[i][1];
      const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)));
      const bx = wx - ex * t,
        by = wy - ey * t;
      dd = Math.min(dd, bx * bx + by * by);
      const a = ly >= v[i][1],
        b = ly < v[j][1],
        c = ex * wy > ey * wx;
      if ((a && b && c) || (!a && !b && !c)) sg = -sg;
    }
    const r = d[1],
      qx = sg * Math.sqrt(dd) + r,
      cv = d[2] * Math.min(1.4, (ly / d[3]) ** 2),
      qz = Math.abs(lz) - d[0] + cv + r,
      mx = Math.max(qx, 0),
      mz = Math.max(qz, 0);
    return Math.sqrt(mx * mx + mz * mz) + Math.min(Math.max(qx, qz), 0) - r;
  }
  const q = Math.sqrt(lx * lx + lz * lz) - d[0];
  return Math.sqrt(q * q + ly * ly) - d[1];
}
const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

/** Prepara o modelo: esfera envolvente de cada grupo */
function prepare(m) {
  for (const g of m.groups) {
    let lo = [Infinity, Infinity, Infinity],
      hi = [-Infinity, -Infinity, -Infinity];
    for (const p of g.prims)
      if (!p.cut)
        for (let i = 0; i < 3; i++) {
          lo[i] = Math.min(lo[i], p.c[i] - p.br);
          hi[i] = Math.max(hi[i], p.c[i] + p.br);
        }
    g.lo = lo;
    g.hi = hi;
    g.solid = g.prims.filter((p) => !p.cut);
    g.cuts = g.prims.filter((p) => p.cut);
    g.pad = g.k * 0.3 + (g.bump ? Math.abs(g.bump[0]) : 0);
  }
}
let hitGroup = null;
function field(groups, x, y, z, exact = true) {
  let best = 1e9;
  let bg = null;
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    // caixa envolvente: longe demais, nem calcula
    const ex = Math.max(g.lo[0] - x, 0, x - g.hi[0]),
      ey = Math.max(g.lo[1] - y, 0, y - g.hi[1]),
      ez = Math.max(g.lo[2] - z, 0, z - g.hi[2]);
    const box = Math.sqrt(ex * ex + ey * ey + ez * ez) - g.pad;
    if (box >= best) continue;
    let d = 1e9;
    for (let j = 0; j < g.solid.length; j++) {
      const p = g.solid[j];
      const v = primDist(p, x, y, z);
      d = g.k > 0 ? smin(d, v, g.k) : v < d ? v : d;
    }
    for (let j = 0; j < g.cuts.length; j++) d = Math.max(d, -primDist(g.cuts[j], x, y, z));
    if (exact && g.bump && d < 1.5) d += (noise3(x * g.bump[1] + 7.3, y * g.bump[1] + 3.1, z * g.bump[1] + 1.7) - 0.5) * 2 * g.bump[0];
    if (d < best) {
      best = d;
      bg = g;
    }
  }
  hitGroup = bg;
  return best;
}

/** Luz padrão: de cima, um pouco da frente e de quem olha */
export const KEY = V.norm([0.35, -0.8, 0.62]);

/**
 * Renderiza em w×h (px do jogo) com ss×ss amostras por pixel. Devolve por pixel:
 * mat (nome), n ([x,y,z]), z, ao (0-1), sh (0-1: luz direta), tone (ajuste), ou null.
 */
export function render(m, w, h, { ss = 3, key = KEY, aoDist = 3.2, shadowLen = 16 } = {}) {
  prepare(m);
  const gs = m.groups;
  const out = Array.from({ length: h }, () => Array(w).fill(null));
  let zMax = -Infinity,
    zMin = Infinity,
    x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const g of gs) {
    zMax = Math.max(zMax, g.hi[2]);
    zMin = Math.min(zMin, g.lo[2]);
    x0 = Math.min(x0, g.lo[0] - g.pad);
    x1 = Math.max(x1, g.hi[0] + g.pad);
    y0 = Math.min(y0, g.lo[1] - g.pad);
    y1 = Math.max(y1, g.hi[1] + g.pad);
  }
  zMax += 2;
  zMin -= 2;
  const E = 0.12;
  for (let py = Math.max(0, Math.floor(y0)); py < Math.min(h, Math.ceil(y1) + 1); py++)
    for (let px = Math.max(0, Math.floor(x0)); px < Math.min(w, Math.ceil(x1) + 1); px++) {
      const near = gs.filter(
        (g) => px + 1 > g.lo[0] - g.pad - 4 && px < g.hi[0] + g.pad + 4 && py + 1 > g.lo[1] - g.pad - 4 && py < g.hi[1] + g.pad + 4,
      );
      if (!near.length) continue;
      const hits = [];
      for (let sy = 0; sy < ss; sy++)
        for (let sx = 0; sx < ss; sx++) {
          const x = px + (sx + 0.5) / ss,
            y = py + (sy + 0.5) / ss;
          let z = zMax,
            d = 0,
            ok = false;
          for (let i = 0; i < 70 && z > zMin; i++) {
            d = field(near, x, y, z);
            if (d < 0.03) {
              ok = true;
              break;
            }
            z -= Math.max(0.04, d * 0.85);
          }
          if (!ok) continue;
          const g = hitGroup;
          let nx = field(near, x + E, y, z) - field(near, x - E, y, z);
          let ny = field(near, x, y + E, z) - field(near, x, y - E, z);
          let nz = field(near, x, y, z + E) - field(near, x, y, z - E);
          const nl = Math.hypot(nx, ny, nz) || 1;
          nx /= nl;
          ny /= nl;
          nz /= nl;
          // oclusão: quanto o entorno fecha a superfície
          let occ = 0;
          for (let i = 1; i <= 4; i++) {
            const r = (i / 4) * aoDist;
            occ += Math.max(0, r - field(near, x + nx * r, y + ny * r, z + nz * r, false)) / (r * i);
          }
          const ao = Math.max(0, 1 - occ * 0.75);
          // sombra projetada na direção da luz
          let sh = 1;
          const nl2 = nx * key[0] + ny * key[1] + nz * key[2];
          if (nl2 <= 0) sh = 0;
          else
            for (let t = 0.8, i = 0; i < 18 && t < shadowLen; i++) {
              const q = field(gs, x + nx * 0.35 + key[0] * t, y + ny * 0.35 + key[1] * t, z + nz * 0.35 + key[2] * t, false);
              if (q < 0.05) {
                sh = 0;
                break;
              }
              sh = Math.min(sh, (q * 5) / t);
              t += Math.max(0.5, q);
            }
          const p = [x, y, z],
            n = [nx, ny, nz];
          hits.push({ mat: (g.paint && g.paint(p, n)) || g.mat, g, n, z, ao, sh });
        }
      if (hits.length * 2 < ss * ss) continue;
      // material da maioria; média só das amostras dele
      const count = new Map();
      for (const q of hits) count.set(q.mat, (count.get(q.mat) ?? 0) + 1 + (q.z - zMin) * 1e-4);
      const mat = [...count].sort((a, b) => b[1] - a[1])[0][0];
      const sel = hits.filter((q) => q.mat === mat);
      const avg = (f) => sel.reduce((s, q) => s + f(q), 0) / sel.length;
      out[py][px] = {
        mat,
        g: sel[0].g,
        n: V.norm([avg((q) => q.n[0]), avg((q) => q.n[1]), avg((q) => q.n[2])]),
        z: avg((q) => q.z),
        ao: avg((q) => q.ao),
        sh: avg((q) => q.sh),
        cover: hits.length / (ss * ss),
      };
    }
  return { w, h, px: out, spots: m.spots, key };
}

/** Aumenta o modelo inteiro (k vezes) em volta da origem */
export function scale(m, k) {
  for (const g of m.groups) {
    g.k *= k;
    for (const p of g.prims) {
      p.c = V.mul(p.c, k);
      if (p.a) {
        p.a = V.mul(p.a, k);
        p.b = V.mul(p.b, k);
      }
      if (p.q) p.q = p.q.map((q) => [q[0] * k, q[1] * k]);
      p.d = p.d.map((d) => d * k);
      p.br *= k;
    }
  }
  for (const s of m.spots) s.p = V.mul(s.p, k);
  return m;
}

/** Empurra o modelo inteiro (dx, dy) px */
export function move(m, dx, dy) {
  const shift = (p) => [p[0] + dx, p[1] + dy, p[2]];
  for (const g of m.groups)
    for (const p of g.prims) {
      p.c = shift(p.c);
      if (p.a) {
        p.a = shift(p.a);
        p.b = shift(p.b);
      }
    }
  for (const s of m.spots) s.p = shift(s.p);
  return m;
}
