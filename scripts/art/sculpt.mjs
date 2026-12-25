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
    /** Conta inversa: ponto do quadro → coordenadas da transformação de agora (para pintar pela forma) */
    local() {
      const { R, o } = top();
      return (p) => {
        const [x, y, z] = V.sub(p, o);
        return [R[0] * x + R[3] * y + R[6] * z, R[1] * x + R[4] * y + R[7] * z, R[2] * x + R[5] * y + R[8] * z];
      };
    },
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
/** Folga (px) para o arredondamento das contas não descartar uma peça que ainda conta */
const SLACK = 1e-6;
/** Peça pronta para as contas: números soltos (mais rápido que vetores) e até onde dá para ignorá-la */
function compile({ t, c, R = [1, 0, 0, 0, 1, 0, 0, 0, 1], a = c, b = c, d, br, q = null }) {
  const [d0, d1, d2 = 0, d3 = 0] = d;
  const bx = b[0] - a[0],
    by = b[1] - a[1],
    bz = b[2] - a[2];
  const l2 = bx * bx + by * by + bz * bz,
    rr = d0 - d1,
    a2 = l2 - rr * rr;
  // A esfera envolvente dá o mínimo que a distância pode ser. A conta do elipsoide encurta a distância pela razão dos raios;
  // cone com uma ponta dentro da outra não tem garantia: sempre calculado
  const far = t === ELL ? Math.max(d0, d1, d2) / Math.min(d0, d1, d2) : 1;
  const sure = t !== CONE || a2 > 0;
  return {
    t,
    q,
    d0,
    d1,
    d2,
    d3,
    bx,
    by,
    bz,
    l2,
    rr,
    a2,
    far,
    cx: c[0],
    cy: c[1],
    cz: c[2],
    ax: a[0],
    ay: a[1],
    az: a[2],
    il2: 1 / l2,
    br: sure ? br + SLACK : Infinity,
    R0: R[0],
    R1: R[1],
    R2: R[2],
    R3: R[3],
    R4: R[4],
    R5: R[5],
    R6: R[6],
    R7: R[7],
    R8: R[8],
  };
}
/** Distância do ponto à peça; (dx, dy, dz) = o ponto visto do centro dela */
function primDist(p, x, y, z, dx, dy, dz) {
  const { t, d0, d1, d2 } = p;
  if (t === CONE) {
    const { bx, by, bz, l2, rr, a2, il2 } = p;
    const ax = x - p.ax,
      ay = y - p.ay,
      az = z - p.az;
    const yy = ax * bx + ay * by + az * bz,
      zz = yy - l2;
    const qx = ax * l2 - bx * yy,
      qy = ay * l2 - by * yy,
      qz = az * l2 - bz * yy;
    const x2 = qx * qx + qy * qy + qz * qz,
      y2 = yy * yy * l2,
      z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - d1;
    if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - d0;
    return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - d0;
  }
  // para o espaço da peça (transposta)
  const lx = p.R0 * dx + p.R3 * dy + p.R6 * dz,
    ly = p.R1 * dx + p.R4 * dy + p.R7 * dz,
    lz = p.R2 * dx + p.R5 * dy + p.R8 * dz;
  if (t === ELL) {
    const ax = lx / d0,
      ay = ly / d1,
      az = lz / d2;
    const k0 = Math.sqrt(ax * ax + ay * ay + az * az);
    const bx = ax / d0,
      by = ay / d1,
      bz = az / d2;
    const k1 = Math.sqrt(bx * bx + by * by + bz * bz);
    return k1 < 1e-9 ? -Math.min(d0, d1, d2) : (k0 * (k0 - 1)) / k1;
  }
  if (t === BOX) {
    const r = p.d3;
    const qx = Math.abs(lx) - d0 + r,
      qy = Math.abs(ly) - d1 + r,
      qz = Math.abs(lz) - d2 + r;
    const mx = Math.max(qx, 0),
      my = Math.max(qy, 0),
      mz = Math.max(qz, 0);
    return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0) - r;
  }
  if (t === CYL) {
    const e = Math.min(d2, d0, d1);
    const qx = Math.sqrt(lx * lx + lz * lz) - d0 + e,
      qy = Math.abs(ly) - d1 + e;
    const mx = Math.max(qx, 0),
      my = Math.max(qy, 0);
    return Math.sqrt(mx * mx + my * my) + Math.min(Math.max(qx, qy), 0) - e;
  }
  if (t === POL) {
    const v = p.q,
      n = v.length;
    let dd = 1e9,
      sg = 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ex = v[j][0] - v[i][0],
        ey = v[j][1] - v[i][1],
        wx = lx - v[i][0],
        wy = ly - v[i][1];
      const u = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)));
      const bx = wx - ex * u,
        by = wy - ey * u;
      dd = Math.min(dd, bx * bx + by * by);
      const a = ly >= v[i][1],
        b = ly < v[j][1],
        c = ex * wy > ey * wx;
      if ((a && b && c) || (!a && !b && !c)) sg = -sg;
    }
    const r = d1,
      qx = sg * Math.sqrt(dd) + r,
      cv = d2 * Math.min(1.4, (ly / p.d3) ** 2),
      qz = Math.abs(lz) - d0 + cv + r,
      mx = Math.max(qx, 0),
      mz = Math.max(qz, 0);
    return Math.sqrt(mx * mx + mz * mz) + Math.min(Math.max(qx, qz), 0) - r;
  }
  const q = Math.sqrt(lx * lx + lz * lz) - d0;
  return Math.sqrt(q * q + ly * ly) - d1;
}
const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

/** Distância a um grupo, sem o ruído: funde as peças na ordem e tira os cortes. Quem não muda a conta nem é calculado */
function groupDist(g, x, y, z) {
  const k = g.k,
    runs = g.runs,
    cuts = g.cuts;
  let d = 1e9;
  for (let r = 0; r < runs.length; r++) {
    const run = runs[r];
    // Além de `need`, a peça está a mais de `k` do que já se tem: a fusão a ignora
    let need = d + k > 0 ? d + k : 0;
    if (runs.length > 1 && boxDist2(run, x, y, z) > (need * run.far + SLACK) ** 2) continue;
    const solid = run.list;
    for (let j = 0; j < solid.length; j++) {
      const p = solid[j];
      const dx = x - p.cx,
        dy = y - p.cy,
        dz = z - p.cz;
      const reach = p.br + need * p.far;
      if (dx * dx + dy * dy + dz * dz > reach * reach) continue;
      const v = primDist(p, x, y, z, dx, dy, dz);
      d = k > 0 ? smin(d, v, k) : v < d ? v : d;
      need = d + k > 0 ? d + k : 0;
    }
  }
  for (let j = 0; j < cuts.length; j++) {
    const p = cuts[j];
    const dx = x - p.cx,
      dy = y - p.cy,
      dz = z - p.cz;
    const reach = p.br + Math.max(0, -d) * p.far;
    if (dx * dx + dy * dy + dz * dz > reach * reach) continue;
    d = Math.max(d, -primDist(p, x, y, z, dx, dy, dz));
  }
  return d;
}

/**
 * Vizinhos na ordem do modelo, de 8 em 8, com a caixa que envolve todos: longe dela, pula-se o bloco inteiro.
 * `box` dá a caixa de cada um: [x0, y0, z0, x1, y1, z1].
 */
function blocks(items, box) {
  const list = [];
  for (let i = 0; i < items.length; i += 8) {
    const part = items.slice(i, i + 8);
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const it of part) box(it).forEach((v, e) => (b[e] = e < 3 ? Math.min(b[e], v) : Math.max(b[e], v)));
    const [x0, y0, z0, x1, y1, z1] = b;
    list.push({ list: part, x0, y0, z0, x1, y1, z1, far: Math.max(...part.map((it) => it.far ?? 1)) });
  }
  return list;
}
/** Quadrado da distância do ponto à caixa de um bloco */
function boxDist2(b, x, y, z) {
  const ex = x < b.x0 ? b.x0 - x : x > b.x1 ? x - b.x1 : 0,
    ey = y < b.y0 ? b.y0 - y : y > b.y1 ? y - b.y1 : 0,
    ez = z < b.z0 ? b.z0 - z : z > b.z1 ? z - b.z1 : 0;
  return ex * ex + ey * ey + ez * ez;
}
const ballBox = (p) => [p.cx - p.br, p.cy - p.br, p.cz - p.br, p.cx + p.br, p.cy + p.br, p.cz + p.br];
const groupBox = ({ lo, hi, pad }) => [...lo.map((v) => v - pad), ...hi.map((v) => v + pad)];
/** Prepara o modelo: caixa envolvente de cada grupo e blocos de peças */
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
    g.runs = blocks(g.prims.filter((p) => !p.cut).map(compile), ballBox);
    g.cuts = g.prims.filter((p) => p.cut).map(compile);
    g.pad = g.k * 0.3 + (g.bump ? Math.abs(g.bump[0]) : 0);
  }
}
let hitGroup = null;
/** Distância ao modelo: a do grupo mais perto (que fica em `hitGroup`); `near` = grupos em blocos */
function field(near, x, y, z, exact = true) {
  let best = 1e9;
  let bg = null;
  for (let b = 0; b < near.length; b++) {
    if (best > 0 && boxDist2(near[b], x, y, z) > best * best + SLACK) continue;
    const part = near[b].list;
    for (let i = 0; i < part.length; i++) {
      const g = part[i];
      // caixa envolvente: longe demais, nem calcula
      const lo = g.lo,
        hi = g.hi;
      const ex = Math.max(lo[0] - x, 0, x - hi[0]),
        ey = Math.max(lo[1] - y, 0, y - hi[1]),
        ez = Math.max(lo[2] - z, 0, z - hi[2]);
      if (Math.sqrt(ex * ex + ey * ey + ez * ez) - g.pad >= best) continue;
      let d = groupDist(g, x, y, z);
      if (exact && g.bump && d < 1.5) d += (noise3(x * g.bump[1] + 7.3, y * g.bump[1] + 3.1, z * g.bump[1] + 1.7) - 0.5) * 2 * g.bump[0];
      if (d < best) {
        best = d;
        bg = g;
      }
    }
  }
  hitGroup = bg;
  return best;
}

/** Luz padrão: de cima, um pouco da frente e de quem olha */
export const KEY = V.norm([0.35, -0.8, 0.62]);

/**
 * O modelo inclinado `deg` graus em volta do ponto `from` dele, que cai no ponto `to` do quadro (positivo = o que está
 * embaixo vai para a direita). `turn` e `undo` giram um rumo; `there` e `back`, um ponto: do modelo ao quadro e de volta.
 */
export function tilt(deg, from, to) {
  const [s, c] = [Math.sin(rad(deg)), Math.cos(rad(deg))];
  const turn = ([x, y, z]) => [x * c + y * s, y * c - x * s, z];
  const undo = ([x, y, z]) => [x * c - y * s, y * c + x * s, z];
  const [a, b] = [[...from, 0], [...to, 0]];
  return { turn, undo, there: (p) => V.add(turn(V.sub(p, a)), b), back: (p) => V.add(undo(V.sub(p, b)), a) };
}

/**
 * Renderiza em w×h (px do jogo) com ss×ss amostras por pixel. Devolve por pixel:
 * mat (nome), n ([x,y,z]), z, ao (0-1), sh (0-1: luz direta), tone (ajuste), ou null.
 * `pose` (tilt) = o modelo inclinado: a luz fica no lugar, e o ruído e a pintura acompanham a forma.
 */
export function render(m, w, h, { ss = 3, key = KEY, aoDist = 3.2, shadowLen = 16, pose = null } = {}) {
  prepare(m);
  const gs = m.groups;
  const all = blocks(gs, groupBox);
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
  if (pose) {
    const corners = [x0, x1].flatMap((x) => [y0, y1].map((y) => pose.there([x, y, 0])));
    [x0, x1] = [Math.min(...corners.map((p) => p[0])), Math.max(...corners.map((p) => p[0]))];
    [y0, y1] = [Math.min(...corners.map((p) => p[1])), Math.max(...corners.map((p) => p[1]))];
  }
  /** A luz vista do modelo */
  const lit = pose ? pose.undo(key) : key;
  zMax += 2;
  zMin -= 2;
  const E = 0.12;
  for (let py = Math.max(0, Math.floor(y0)); py < Math.min(h, Math.ceil(y1) + 1); py++)
    for (let px = Math.max(0, Math.floor(x0)); px < Math.min(w, Math.ceil(x1) + 1); px++) {
      const [mx, my] = pose ? pose.back([px + 0.5, py + 0.5, 0]) : [px + 0.5, py + 0.5];
      const half = pose ? Math.SQRT1_2 : 0.5;
      const close = gs.filter(
        (g) => mx + half > g.lo[0] - g.pad - 4 && mx - half < g.hi[0] + g.pad + 4 && my + half > g.lo[1] - g.pad - 4 && my - half < g.hi[1] + g.pad + 4,
      );
      if (!close.length) continue;
      const near = blocks(close, groupBox);
      const hits = [];
      for (let sy = 0; sy < ss; sy++)
        for (let sx = 0; sx < ss; sx++) {
          let x = px + (sx + 0.5) / ss,
            y = py + (sy + 0.5) / ss;
          if (pose) [x, y] = pose.back([x, y, 0]);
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
          const nl2 = nx * lit[0] + ny * lit[1] + nz * lit[2];
          if (nl2 <= 0) sh = 0;
          else
            for (let t = 0.8, i = 0; i < 18 && t < shadowLen; i++) {
              const q = field(all, x + nx * 0.35 + lit[0] * t, y + ny * 0.35 + lit[1] * t, z + nz * 0.35 + lit[2] * t, false);
              if (q < 0.05) {
                sh = 0;
                break;
              }
              sh = Math.min(sh, (q * 5) / t);
              t += Math.max(0.5, q);
            }
          const p = [x, y, z],
            n = [nx, ny, nz];
          hits.push({ mat: (g.paint && g.paint(p, n)) || g.mat, g, n: pose ? pose.turn(n) : n, z, ao, sh });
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
  return { w, h, px: out, spots: pose ? m.spots.map((s) => ({ ...s, p: pose.there(s.p) })) : m.spots, key };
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

/**
 * Achata ou estica o modelo inteiro em volta de (ox, oy): `k` = [x, y, z]. Cada peça guarda os próprios eixos, só com as
 * medidas ajustadas; membros (cones) mudam de lugar sem afinar. A pintura acompanha a forma.
 */
export function squash(m, k, [ox, oy]) {
  const go = (p) => [ox + (p[0] - ox) * k[0], oy + (p[1] - oy) * k[1], p[2] * k[2]];
  const back = (p) => [ox + (p[0] - ox) / k[0], oy + (p[1] - oy) / k[1], p[2] / k[2]];
  for (const g of m.groups) {
    const { paint } = g;
    if (paint) g.paint = (p, n) => paint(back(p), n);
    for (const p of g.prims) {
      p.c = go(p.c);
      if (p.a) {
        p.a = go(p.a);
        p.b = go(p.b);
        p.c = V.mix(p.a, p.b, 0.5);
        p.br = V.len(V.sub(p.b, p.a)) / 2 + Math.max(...p.d);
        continue;
      }
      // Quanto cada eixo da peça muda, pelo rumo dele no mundo
      const f = [0, 1, 2].map((i) => Math.hypot(k[0] * p.R[i], k[1] * p.R[3 + i], k[2] * p.R[6 + i]));
      const [a, b, c, e] = p.d;
      if (p.t === ELL || p.t === BOX) p.d = [a * f[0], b * f[1], c * f[2], e];
      else if (p.t === CYL) p.d = [(a * (f[0] + f[2])) / 2, b * f[1], c, e];
      else if (p.t === TOR) p.d = [(a * (f[0] + f[2])) / 2, b, c, e];
      else {
        p.q = p.q.map(([x, y]) => [x * f[0], y * f[1]]);
        p.d = [a * f[2], Math.min(b, a * f[2]), Math.min(c, a * f[2] * 0.6), Math.max(0.5, ...p.q.map((q) => Math.abs(q[1])))];
      }
      p.br *= Math.max(...f);
    }
  }
  for (const s of m.spots) s.p = go(s.p);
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
