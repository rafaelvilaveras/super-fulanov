// Contas e peças de anatomia usadas nas esculturas dos monstros: ruído, curvas, membros moles, olhos com pálpebra,
// dentes, mãos e rostos. As peças recebem o modelo (sculpt.mjs) e o nome dos materiais.
import { V, noise3, rotM } from './sculpt.mjs';
import { cols } from './limbs.mjs';

export const S = Math.sin,
  K = Math.cos,
  TAU = Math.PI * 2;

/** Sorteio fixo (0 a 1) a partir de dois inteiros */
export const H = (a, b = 0) => {
  let n = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
/** Degrau suave: 0 antes de a, 1 depois de b */
export const su = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Ruído (0 a 1) num ponto do modelo: manchas */
export const n3 = (p, e, s = 0) => noise3(p[0] * e + s, p[1] * e + s * 0.7, p[2] * e);
/** Perto de 0 ao longo de linhas tortas: veias, rachaduras */
export const veia = (p, e, s = 0) => Math.abs(noise3(p[0] * e + s, p[1] * e, p[2] * e) - 0.5);

/** Pintura presa num ponto da peça: a mancha anda junto com ela de um quadro para o outro */
export const preso = (m, o, f) => {
  const L = m.local();
  return (p) => f(V.sub(L(p), o));
};

/** Ponto em t (0 a 1) da curva de Bézier com esses pontos de controle */
export function bezier(pts, t) {
  let q = pts;
  while (q.length > 1) q = q.slice(1).map((p, i) => V.mix(q[i], p, t));
  return q[0];
}
/** n + 1 pontos ao longo da curva */
export const trace = (pts, n) => Array.from({ length: n + 1 }, (_, i) => bezier(pts, i / n));

/** Membro mole: cones ao longo da curva. `r` = [raio no começo, raio no fim] ou uma função de t */
export function limb(g, pts, r, n = 10) {
  const q = trace(pts, n);
  const at = typeof r === 'function' ? r : (t) => r[0] + (r[1] - r[0]) * t;
  for (let i = 0; i < n; i++) g.cone(q[i], q[i + 1], at(i / n), at((i + 1) / n));
  return g;
}

/** Onde a direção `d`, a partir do centro, fura o elipsoide (c, r): [ponto, normal] */
export function onBall(c, r, d) {
  const k = 1 / Math.hypot(d[0] / r[0], d[1] / r[1], d[2] / r[2]);
  const q = V.mul(d, k);
  return [V.add(c, q), V.norm([q[0] / r[0] ** 2, q[1] / r[1] ** 2, q[2] / r[2] ** 2])];
}
/** Eixos de uma peça virada para `n`: x = lado, y = para baixo, z = para fora (matriz para m.push) */
export function facing(n, down = [0, 1, 0]) {
  const z = V.norm(n);
  const y = V.norm(V.sub(down, V.mul(z, V.dot(down, z))));
  return cols(V.cross(y, z), y, z);
}

/**
 * Olho saltado em `c`, de raio `r`, virado para `n`: `gaze` = para onde olha; `open` = 0 (fechado) a 1; `scowl` = quanto a
 * pálpebra de cima desce para um lado (graus: cara de raiva). Materiais: { ball, iris, pupil, lid }.
 */
export function eye(m, c, r, n, { gaze = n, open = 1, scowl = 0, mats }) {
  const look = V.norm(V.mix(V.norm(n), V.norm(gaze), 0.62));
  if (open > 0.05) {
    m.part(mats.ball, {}, (g) => g.ball(c, r));
    m.part(mats.iris, {}, (g) => g.ball(V.add(c, V.mul(look, r * 0.5)), r * 0.6));
    m.part(mats.pupil, {}, (g) => g.ball(V.add(c, V.mul(look, r * 0.8)), r * 0.38));
  }
  m.push(facing(n), c);
  m.push(rotM(0, 0, scowl));
  // Pálpebras: tiras de carne em arco sobre o olho, da órbita até a abertura
  const arc = (g, turn, thick) => {
    const at = (a) => [S(a) * r * 1.02, S(turn) * K(a) * r * 1.06, K(turn) * K(a) * r * 1.06];
    for (let i = -2; i < 2; i++) g.cone(at(i * 0.62), at((i + 1) * 0.62), thick * (1 - Math.abs(i + 0.5) * 0.16));
  };
  m.part(mats.lid, { k: r * 0.25, bump: [r * 0.04, 0.7] }, (g) => {
    const [up, low] = [1.25 - 1.2 * (1 - open), 1.05 - 0.98 * (1 - open)];
    for (let a = 1.45; a > up + 0.1; a -= 0.42) arc(g, -a, r * 0.3);
    arc(g, -up, r * 0.33);
    for (let a = 1.45; a > low + 0.1; a -= 0.42) arc(g, a, r * 0.28);
    arc(g, low, r * 0.3);
  });
  m.pop();
  m.pop();
  if (open > 0.3 && r > 2.4) m.spot(V.add(V.add(c, V.mul(look, r * 0.9)), [-r * 0.28, -r * 0.4, r * 0.3]), 0xfffbe8);
}

/** Dente (ou espinho de osso) da raiz `a` até a ponta `b`; `root` = material do pé do dente */
export function fang(m, mat, a, b, r, root = mat) {
  const mid = V.mix(a, b, 0.42);
  m.part(root, {}, (g) => g.cone(a, mid, r * 1.04, r * 0.8));
  return m.part(mat, {}, (g) => g.cone(mid, b, r * 0.78, r * 0.16));
}

/**
 * Mão aberta: palma em `p`, dedos na direção `d`, leque na direção `s`. `curl` = quanto os dedos fecham (0 a 1);
 * `nail` = material das unhas (sem ele, dedos sem garra) e `claw` = comprimento delas.
 */
export function hand(m, mat, p, d, s, { size = 1, curl = 0.3, nail, claw = 2, fingers = 4, spread = 0.5, opts = {} } = {}) {
  const u = V.norm(d);
  const w = V.norm(V.sub(s, V.mul(u, V.dot(s, u))));
  const palm = V.cross(u, w); // para onde os dedos fecham
  m.part(mat, { k: size * 0.8, ...opts }, (g) => g.ball(V.add(p, V.mul(u, size * 0.9)), [size * 1.7, size * 1.7, size * 1.4]).ball(p, size * 1.3));
  for (let i = 0; i < fingers; i++) {
    const q = fingers > 1 ? i / (fingers - 1) - 0.5 : 0;
    const thumb = i === 0;
    const dir = V.norm(V.add(u, V.mul(w, q * 2 * spread * (thumb ? 1.7 : 1))));
    const root = V.add(V.add(p, V.mul(u, size * (thumb ? 0.6 : 1.7))), V.mul(w, q * size * 2.6));
    const bend = V.norm(V.add(V.mul(dir, 1 - curl * 0.7), V.mul(palm, curl)));
    const knuckle = V.add(root, V.mul(dir, size * (thumb ? 1.5 : 2)));
    const tip = V.add(knuckle, V.mul(bend, size * 1.8));
    m.part(mat, { k: size * 0.4 }, (g) => g.cone(root, knuckle, size * 0.66, size * 0.58).cone(knuckle, tip, size * 0.56, size * 0.44));
    if (nail) fang(m, nail, V.mix(knuckle, tip, 0.85), V.add(tip, V.mul(V.norm(V.add(bend, V.mul(palm, 0.4))), size * claw)), size * 0.5);
  }
}

/** Rosto humano fundido na carne, em `c`, virado para `n`; `open` = boca aberta (0 a 1). Materiais: { skin, dark, tooth } */
export function face(m, c, n, down, size, open, mats) {
  m.push(facing(n, down), c);
  const s = size;
  m.part(
    mats.skin,
    { k: s * 0.4, bump: [s * 0.03, 0.8] },
    (g) =>
      g
        .ball([0, 0, -s * 0.3], [s * 0.82, s * 1.12, s * 0.7])
        .ball([-s * 0.36, -s * 0.42, s * 0.26], [s * 0.36, s * 0.16, s * 0.2]) // sobrancelhas
        .ball([s * 0.36, -s * 0.42, s * 0.26], [s * 0.36, s * 0.16, s * 0.2])
        .cone([0, -s * 0.3, s * 0.3], [0, s * 0.12, s * 0.52], s * 0.12, s * 0.17) // nariz
        .ball([-s * 0.48, s * 0.12, s * 0.2], [s * 0.24, s * 0.22, s * 0.2]) // maçãs do rosto
        .ball([s * 0.48, s * 0.12, s * 0.2], [s * 0.24, s * 0.22, s * 0.2])
        .ball([0, s * (0.86 + open * 0.3), s * 0.1], [s * 0.4, s * 0.24, s * 0.3]), // queixo
  );
  m.part(mats.dark, {}, (g) =>
    g
      .ball([-s * 0.36, -s * 0.16, s * 0.3], [s * 0.25, s * 0.2, s * 0.16])
      .ball([s * 0.36, -s * 0.16, s * 0.3], [s * 0.25, s * 0.2, s * 0.16])
      .ball([0, s * (0.5 + open * 0.12), s * 0.36], [s * 0.3, s * (0.1 + open * 0.3), s * 0.16]),
  );
  if (mats.tooth && open > 0.4) m.part(mats.tooth, {}, (g) => g.box([0, s * (0.42 - open * 0.12), s * 0.46], [s * 0.2, s * 0.06, s * 0.08], 0.1));
  m.pop();
}

/** n quadros de uma animação que dá a volta (fase de 0 a 1) */
export const volta = (fn, pose, n) => Array.from({ length: n }, (_, i) => () => fn(pose(i / n)));
/** n quadros de poses em ordem (0, 1, 2...) */
export const ordem = (fn, pose, n) => Array.from({ length: n }, (_, i) => () => fn(pose(i)));
