// Feras do Ato 1 em volume: Larva Pútrida, Carniçal, Cuspidor, Carcaça Alada e Brutamontes (com anatomia de verdade).
// Cada função devolve { w, h, ox, oy, m } de UM quadro: modelo, tamanho e ponto de apoio (pés).
import { V, model, noise3, rotM, scale } from './sculpt.mjs';
import { clarear, mat } from './develop.mjs';
import { rig } from './skeleton.mjs';
import { ik } from './limbs.mjs';
const S = Math.sin,
  K = Math.cos,
  TAU = Math.PI * 2;
const H = (a, b = 0) => {
  let n = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const su = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const veia = (p, e, s = 0) => Math.abs(noise3(p[0] * e + s, p[1] * e, p[2] * e) - 0.5);

// ---------- Larva Pútrida ----------
const LARVA_MATS = {
  carne: mat(0xb5a07c, { shadow: 0x3a1a34, cool: 0.5, spec: 0.22, gloss: 9 }),
  carne2: mat(0x9a7a66, { shadow: 0x3a1a34, cool: 0.5 }),
  veia: mat(0x7a4a5e),
  pus: mat(0xc2b04a, { spec: 0.5 }),
  boca: mat(0x7a1a2a, { spec: 0.3 }),
  goela: mat(0x260812),
  dente: mat(0xd8ccaa),
  quitina: mat(0x4a3230, { spec: 0.4 }),
};
/** `bote` = esticada no ar; `arma` = encolhida, de cabeça erguida, antes do bote */
function larva(f, bote = 0, arma = 0) {
  const m = model();
  const cx = 32,
    y1 = 36,
    n = 7;
  const abre = 0.55 + bote * 0.45 + arma * 0.3;
  m.push(rotM(0, -34, 0), [cx, 0, 0]);
  const pts = Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1),
      o = S((u * 1.5 - f) * TAU);
    const r = (2.6 + 4.7 * S(Math.PI * (0.12 + 0.6 * u))) * (1 - 0.05 * o);
    const x = (u - 0.5) * (37 + bote * 8 - arma * 10) - su(0.7, 1, u) * arma * 3 + o * 0.9;
    const y = y1 - r * 0.86 - Math.max(0, o) * 2.1 * (1 - bote) - su(0.68, 1, u) * (2.2 + bote * 5 + arma * 9) - bote * su(0.2, 0.8, u) * 3 - arma * S(Math.PI * u) * 4;
    return { x, y, r, u };
  });
  const pinta = (p) => (veia(p, 0.3, 3) < 0.028 ? 'veia' : noise3(p[0] * 0.16 + 4, p[1] * 0.3, p[2] * 0.2) > 0.62 ? 'carne2' : null);
  m.part('carne', { k: 0.9, bump: [0.22, 0.4], paint: pinta }, (g) => {
    pts.forEach((q) => g.ball([q.x, q.y, 0], [4.5 + bote * 0.6, q.r, q.r * 0.94]));
  });
  for (let i = 1; i < n; i++) {
    const a = pts[i - 1],
      b = pts[i];
    m.part('carne2', {}, (g) => g.ring([(a.x + b.x) / 2, (a.y + b.y) / 2, 0], [1, (b.y - a.y) / 6, 0], Math.min(a.r, b.r) * 0.74, 0.7));
  }
  for (let i = 1; i < n - 1; i++)
    for (const s of [-1, 1]) {
      const q = pts[i],
        bal = S((q.u * 1.5 - f) * TAU + 1.4) * 1.3;
      m.part('quitina', {}, (g) =>
        g.cone([q.x, q.y + q.r * 0.6, s * q.r * 0.72], [q.x + 1 + bal, y1 - Math.max(0, bal) * 0.6 - bote * 2, s * q.r * 0.95], 1, 0.35),
      );
    }
  for (const [i, dy, dz] of [
    [1, -0.85, 0.4],
    [2, -0.6, 0.74],
    [4, -0.86, 0.3],
    [5, -0.5, 0.82],
    [3, -0.25, 0.94],
  ]) {
    const q = pts[i];
    m.part('pus', {}, (g) => g.ball([q.x + 0.8, q.y + dy * q.r, dz * q.r * 0.94], 1.05 + H(i, 3) * 0.6));
  }
  for (let i = 1; i < n; i++) {
    const q = pts[i];
    m.part('quitina', {}, (g) => g.cone([q.x, q.y - q.r * 0.9, 0], [q.x - 1.8, q.y - q.r - 1.8, 0.4], 0.45, 0.2));
  }
  const c = pts[n - 1];
  m.push(rotM(0, 0, -8 - bote * 18 - arma * 12), [c.x + 1.2, c.y, 0]);
  m.part('carne2', { k: 1, bump: [0.3, 0.6] }, (g) => g.ring([3.1, 0, 0], [1, 0, 0], 4.3 + abre, 1.7)); // lábio carnudo
  m.part('goela', {}, (g) => g.ball([2.4, 0, 0], [1.6, 4.3 + abre, 4.3 + abre]));
  m.part('boca', { bump: [0.3, 0.7] }, (g) => g.ring([2.9, 0, 0], [1, 0, 0], 3.6 + abre, 0.9));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.2,
      R = 3.9 + abre;
    m.part('dente', {}, (g) => g.cone([4.2, S(a) * R, K(a) * R], [5.4 + abre, S(a) * (R - 2.3), K(a) * (R - 2.3)], 0.72, 0.2));
  }
  m.pop();
  m.pop();
  return { w: 68, h: 40, ox: 32, oy: 36, m };
}

// ---------- Carniçal ----------
const GHOUL_MATS = {
  pele: mat(0x848a6c, { shadow: 0x24143a, cool: 0.5, spec: 0.14, gloss: 8, gain: 1.2, bias: -0.04 }),
  pele2: mat(0x565a50, { shadow: 0x24143a, cool: 0.5 }),
  roxo: mat(0x6a4a5a),
  osso: mat(0xb8ab86),
  garra: mat(0x3a302c, { spec: 0.4 }),
  trapo: mat(0x5a4636),
  breu: mat(0x18101a),
  dente: mat(0xd2c8a4),
  sangue: mat(0x7a1420, { spec: 0.3 }),
  cabelo: mat(0x2e2a2c),
  olho: mat(0xf0c840, { glow: true }),
};
const RUN = [
  { t: 44, k: 16, p: -8 },
  { t: 30, k: 38, p: 0 },
  { t: 6, k: 34, p: 6 },
  { t: -18, k: 26, p: 24 },
  { t: -38, k: 26, p: 46 },
  { t: -20, k: 84, p: 58 },
  { t: 20, k: 108, p: 34 },
  { t: 50, k: 72, p: 6 },
];
function ghoul(tipo, f = 0) {
  const m = model();
  let pose,
    maoN,
    maoF,
    boca = 0.5;
  if (tipo === 'corre') {
    const i = Math.round(f * 8) % 8,
      bal = S(f * TAU);
    pose = { x: 26, lean: 48, head: -34, front: RUN[i], back: RUN[(i + 4) % 8], air: [0, 0, 0.6, 1.6][i % 4], twist: K(f * TAU) * 9 };
    maoN = [9 - bal * 9, 14 + Math.max(0, bal) * 3];
    maoF = [9 + bal * 9, 14 - Math.min(0, bal) * 3];
  } else if (tipo === 'salto') {
    pose = { x: 24, lean: 44, head: -30, hipY: 27, front: { t: 52, k: 96, p: 30 }, back: { t: -30, k: 40, p: 50 } };
    maoN = [15, -1];
    maoF = [15, -6];
    boca = 1;
  } else if (tipo === 'agacha') {
    pose = { x: 21, lean: 64, head: -56, front: { t: 64, k: 120, p: 0 }, back: { t: 28, k: 112, p: 24 } };
    maoN = [7, 10];
    maoF = [11, 9];
    boca = 0.9;
  } else if (tipo === 'mola') {
    // Vai saltar: sentado nos calcanhares, os dois braços jogados para trás
    pose = { x: 27, lean: 58, head: -52, front: { t: 70, k: 128, p: 0 }, back: { t: 40, k: 122, p: 20 } };
    maoN = [-15, -5];
    maoF = [-12, -9];
    boca = 1;
  } else if (tipo === 'arranca') {
    // Vai correr: comprido e rente ao chão, uma mão apoiada na frente e a outra armada atrás
    pose = { x: 21, lean: 76, head: -66, front: { t: 78, k: 104, p: 0 }, back: { t: -48, k: 22, p: 44 } };
    maoN = [-11, -9];
    maoF = [8, 13];
    boca = 1;
  } else if (tipo === 'garra2') {
    // A outra mão, num passo à frente
    pose = { x: 24, lean: 58, head: -40, front: { t: -26, k: 28, p: 20 }, back: { t: 46, k: 44, p: 0 }, twist: -16 };
    maoN = [-4, 13];
    maoF = [16, 3];
    boca = 1;
  } else if (tipo === 'derrapa') {
    // Freia com os pés na frente, uma mão arrastada no chão atrás
    pose = { x: 21, lean: 6, head: -8, front: { t: 62, k: 26, p: -14 }, back: { t: 30, k: 86, p: 14 } };
    maoN = [-9, 14];
    maoF = [12, -5];
    boca = 0.8;
  } else if (tipo === 'cansado') {
    // Dobrado, de cabeça baixa e braços pendurados, arfando
    const r = f;
    pose = { x: 22, lean: 74 - r * 9, head: 22 - r * 16, front: { t: 34, k: 48 - r * 4, p: 0 }, back: { t: 2, k: 46 - r * 4, p: 0 } };
    maoN = [2, 17];
    maoF = [5, 16.5];
    boca = 0.7 + r * 0.3;
  } else if (tipo === 'golpe') {
    const g = f;
    pose = { x: 24, lean: 38 + g * 14, head: -28, front: { t: 36, k: 40, p: 0 }, back: { t: -20, k: 26, p: 14 } };
    maoN = g < 0.5 ? [2, -13] : [15, 9];
    maoF = [11, 6];
    boca = 1;
  } else {
    const r = S(f * TAU);
    pose = { x: 22, lean: 34 + r * 1.5, head: -26 + r * 2, front: { t: 26, k: 44, p: 0 }, back: { t: -2, k: 38, p: 0 } };
    maoN = [8, 17 + r * 0.6];
    maoF = [11, 15 + r * 0.6];
  }
  const R = rig(pose, { yaw: 30, thigh: 10.6, shin: 10.8, torso: 13.4, hipW: 2, shoulderW: 4.6, foot: 1.4, x: 24 });
  const pinta = (p) => (veia(p, 0.24, 7) < 0.02 ? 'roxo' : noise3(p[0] * 0.26 + 9, p[1] * 0.22, p[2] * 0.26) > 0.62 ? 'pele2' : null);
  const pele = { k: 1.4, bump: [0.28, 0.55], paint: pinta };
  for (const l of [R.far, R.near]) {
    // pernas magras, joelho nodoso, pés com garras
    m.part('pele', pele, (g) =>
      g
        .cone(l.hip, V.mix(l.hip, l.knee, 0.45), 2.3, 2.1)
        .cone(V.mix(l.hip, l.knee, 0.45), l.knee, 2.1, 1.25)
        .ball(l.knee, 1.7)
        .cone(l.knee, V.add(V.mix(l.knee, l.ankle, 0.35), V.mul(R.Fb, -0.7)), 1.3, 1.6)
        .cone(V.add(V.mix(l.knee, l.ankle, 0.35), V.mul(R.Fb, -0.7)), l.ankle, 1.6, 0.95),
    );
    const pe = V.add(l.ankle, V.mul(l.toe, 3.4));
    m.part('pele', { k: 0.8 }, (g) => g.cone(V.add(l.ankle, [0, 0.5, 0]), V.add(pe, [0, 0.7, 0]), 1.1, 0.95));
    for (const z of [-0.9, 0, 0.9])
      m.part('garra', {}, (g) =>
        g.cone(V.add(V.add(pe, V.mul(R.Nb, z)), [0, 0.6, 0]), V.add(V.add(V.add(pe, V.mul(l.toe, 1.9)), V.mul(R.Nb, z * 1.5)), [0, 1, 0]), 0.5, 0.2),
      );
  }
  const T = [R.F[0], -R.U[0], R.N[0], R.F[1], -R.U[1], R.N[1], R.F[2], -R.U[2], R.N[2]];
  m.push(T, R.P); // x = frente, y = baixo ao longo do tronco, z = perto
  m.part('pele', pele, (g) =>
    g.ball([0, -0.6, 0], [2.5, 2.4, 3.3]).cone([-1, -2, 0], [-0.8, -6, 0], 1.6, 1.8).cone([-0.4, -12, -4], [-0.4, -12, 4], 1.8),
  );
  m.part('pele2', { k: 1, bump: [0.2, 0.5] }, (g) => g.ball([0.3, -9.4, 0], [3.1, 4.3, 3.3]));
  for (let i = 0; i < 5; i++)
    m.part('pele', { bump: [0.15, 0.6] }, (g) => g.ring([0.5, -6.4 - i * 1.55, 0], [0.26, 1, 0], [3.0, 3.6, 3.95, 3.95, 3.5][i], 0.66)); // costelas
  for (let i = 0; i < 9; i++)
    m.part('osso', { k: 0.3 }, (g) =>
      g.cone([-2 - S((i / 8) * Math.PI) * 1.7, -0.6 - i * 1.45, 0], [-3.5 - S((i / 8) * Math.PI) * 2.2, -0.2 - i * 1.45, 0], 0.8, 0.3),
    ); // espinha à mostra
  m.part('trapo', { k: 0.8, bump: [0.4, 0.6] }, (g) => {
    g.ball([0, 0.4, 0], [3, 1.3, 3.8]);
    g.box([2.4, 3.4, 0.6], [0.5, 3.2, 1.7], 0.4, [0, 0, 14]);
    g.box([-2.4, 3.6, 0.8], [0.5, 3.6, 2], 0.4, [0, 0, -16]);
  });
  m.pop();
  const braco = (Sx, d, s) => {
    const mao = [Sx[0] + d[0], Sx[1] + d[1], Sx[2] + s * 1.5 + 1];
    const { elbow, hand } = ik(Sx, mao, 8.8, 9, [-0.7, 0.8, s * 0.5]);
    m.part('pele', pele, (g) =>
      g
        .ball(Sx, 2.1)
        .cone(Sx, V.mix(Sx, elbow, 0.45), 1.6, 1.75)
        .cone(V.mix(Sx, elbow, 0.45), elbow, 1.75, 1.05)
        .ball(elbow, 1.35)
        .cone(elbow, V.mix(elbow, hand, 0.4), 1.15, 1.35)
        .cone(V.mix(elbow, hand, 0.4), hand, 1.35, 0.85)
        .ball(hand, 1.35),
    );
    const u = V.norm(V.sub(hand, elbow));
    for (let i = 0; i < 4; i++) {
      const q = (i - 1.5) * 0.36;
      const dir = V.norm(V.add(u, V.add([0.35, 0.25, 0], V.mul([-u[1], u[0], 0.4], q))));
      const n0 = V.add(hand, V.mul(dir, 1)),
        n1 = V.add(hand, V.mul(dir, 2.7)),
        n2 = V.add(V.add(hand, V.mul(dir, 6)), [-0.3, 1.1, 0]);
      m.part('pele2', {}, (g) => g.cone(n0, n1, 0.62, 0.55));
      m.part(i % 2 && s > 0 ? 'sangue' : 'garra', {}, (g) => g.cone(n1, n2, 0.62, 0.18));
    }
  };
  braco(R.shF, maoF, -1);
  // cabeça alongada, mandíbula solta
  m.part('pele', pele, (g) => g.cone(V.add(R.neck, V.mul(R.U, -1.4)), V.add(R.head, V.mul(R.Uh, -1.6)), 1.7, 1.5));
  m.push([R.Fh[0], -R.Uh[0], R.N[0], R.Fh[1], -R.Uh[1], R.N[1], R.Fh[2], -R.Uh[2], R.N[2]], R.head);
  m.part('pele', { k: 1, bump: [0.2, 0.6], paint: (p) => (veia(p, 0.3, 5) < 0.02 ? 'roxo' : null) }, (g) =>
    g
      .ball([-0.8, -1.1, 0], [4.1, 3, 2.9])
      .ball([2.2, 0.4, 0], [2, 1.3, 1.8])
      .ball([1.9, -1.5, 1.4], [1, 0.6, 1])
      .ball([1.9, -1.5, -1.4], [1, 0.6, 1]),
  );
  m.part('breu', {}, (g) =>
    g
      .ball([2.3, -0.3, 1.5], [1.25, 1.1, 1])
      .ball([2.3, -0.3, -1.5], [1.25, 1.1, 1])
      .ball([2.1, 2 + boca * 0.7, 0], [2, 0.9 + boca * 1.1, 1.6]),
  );
  m.part('pele', { k: 0.5 }, (g) =>
    g.cone([-1, 1.4, 1.5], [3.3, 2.9 + boca * 2.4, 0.7], 0.85, 0.75).cone([-1, 1.4, -1.5], [3.3, 2.9 + boca * 2.4, -0.7], 0.85, 0.75),
  );
  for (let i = 0; i < 3; i++) {
    m.part('dente', {}, (g) =>
      g
        .cone([1.7 + i * 0.85, 1.3, 1.3 - i * 0.3], [1.75 + i * 0.85, 2.2, 1.3 - i * 0.3], 0.34, 0.14)
        .cone([1.6 + i * 0.75, 2.1 + boca * (1 + i * 0.35), 1.2 - i * 0.3], [1.6 + i * 0.75, 1.4 + boca * (1 + i * 0.35), 1.2 - i * 0.3], 0.32, 0.14),
    );
  }
  m.spot([3.1, -0.5, 2], 0xffd850);
  m.part('pele2', {}, (g) => g.cone([-0.6, -0.6, 2.4], [-3.6, -2.6, 3.6], 0.8, 0.25).cone([-0.6, -0.6, -2.4], [-3.6, -2.6, -3.6], 0.8, 0.25)); // orelhas rasgadas
  for (let i = 0; i < 5; i++)
    m.part('cabelo', {}, (g) =>
      g.cone([-1.4 - i * 0.5, -3.2 + i * 0.35, (i - 2) * 0.7], [-5.4 - H(i, 3) * 2.4, -1.4 + i * 0.9 + H(i, 4), (i - 2) * 1.1], 0.5, 0.2),
    );
  m.pop();
  braco(R.shN, maoN, 1);
  return { w: 60, h: 56, ox: 26, oy: 53, m, dy: 6 };
}

// ---------- Cuspidor ----------
const SPITTER_MATS = {
  carne: mat(0x94625a, { shadow: 0x2a1036, cool: 0.5, spec: 0.16, gloss: 8 }),
  carne2: mat(0x74464c, { shadow: 0x2a1036, cool: 0.5 }),
  barriga: mat(0xb08a72, { shadow: 0x3a1a34, cool: 0.45, spec: 0.2 }),
  veia: mat(0x58304e),
  acido: mat(0x92d83a, { glow: true, shadow: 0x1c4a10, light: 0xf2ffb0 }),
  saco: mat(0x7fae38, { spec: 0.8, gloss: 10, shadow: 0x1c3a18, light: 0xf0ffb0, bias: 0.06 }),
  breu: mat(0x1a0a14),
  dente: mat(0xd8cca4),
  osso: mat(0xb8a884),
  garra: mat(0x3a2a28, { spec: 0.4 }),
  fio: mat(0x2a1a1c),
};
function spitter(tipo, f = 0) {
  const m = model();
  const an = f * TAU;
  const incha = tipo === 'incha' ? 1 : 0,
    cospe = tipo === 'cospe' ? 1 : 0;
  const respira = tipo === 'parado' ? (1 - K(an)) * 0.5 : Math.abs(S(an)) * 1.1;
  const salta = tipo === 'salta';
  const by = 27 - respira + incha * 0.4 - (salta ? 2.4 : 0);
  const cx = 25;
  const esc = 1 + incha * 0.07 - cospe * 0.04;
  m.push(rotM(0, -26, 0), [cx, 0, 0]);
  if (salta) m.push(rotM(0, 0, -9), [2, -1, 0]);
  const pinta = (p) => (veia(p, 0.17, 2) < 0.02 ? 'veia' : noise3(p[0] * 0.15 + 3, p[1] * 0.15, p[2] * 0.15) > 0.63 ? 'carne2' : null);
  for (const s of [-1, 1]) {
    // patas de elefante
    const q = tipo === 'anda' ? S(an + (s > 0 ? 0 : Math.PI)) : salta ? 1.1 - s * 0.7 : 0,
      lev = tipo === 'anda' ? Math.max(0, K(an + (s > 0 ? 0 : Math.PI))) * 2.2 : salta ? 3 + s * 1.6 : 0;
    const x = -1.5 + s * 0.6 + q * 3.4,
      z = s * 6;
    m.part('carne', { k: 1.6, bump: [0.4, 0.4], paint: pinta }, (g) =>
      g.cone([-1, by + 4, z * 0.85], [x + 0.6, 40 - lev, z], 5.2, 3.9).cone([x + 0.6, 40 - lev, z], [x, 44.4 - lev, z], 3.7, 3.9),
    );
    for (const i of [-1, 0, 1]) m.part('garra', {}, (g) => g.ball([x + 3.4 - Math.abs(i) * 0.7, 45.4 - lev, z + i * 2.2], [1.3, 1.2, 1]));
    for (let i = 0; i < 2; i++) m.part('carne2', {}, (g) => g.ring([x + 0.5, 39.4 + i * 2.4 - lev, z], [0, 1, 0], 3.5, 0.55));
  }
  const fenda = (p) => {
    const u = veia(p, 0.13, 21);
    return u < 0.024 && p[1] > by - 8 ? 'acido' : u < 0.05 && p[1] > by - 8 ? 'veia' : pinta(p);
  };
  m.part('carne', { k: 3, bump: [0.5, 0.3], paint: fenda }, (g) =>
    g
      .ball([0, by, 0], [11.5 * esc, 10.8 * esc, 10.6 * esc])
      .ball([-4, by - 6, 0], [7.4, 6.6, 7.6])
      .ball([6, by - 4, 0], [6.4, 6, 6.4]),
  );
  m.part('barriga', { k: 1.5, bump: [0.35, 0.4], paint: (p) => (veia(p, 0.22, 5) < 0.02 ? 'veia' : null) }, (g) =>
    g.ball([4.6, by + 4.2, 0], [8 * esc, 7 * esc, 7.8 * esc]),
  );
  for (const [x, y, z, r] of [
    [-7, -12.4, 1.6, 4],
    [-1.4, -13.8, -1, 3.3],
    [-10.6, -7.6, 3.4, 3.1],
    [-4.4, -10.6, 6, 2.6],
    [-11, -2.6, 5, 2],
  ]) {
    m.part('saco', { bump: [0.2, 0.6] }, (g) => g.ball([x, by + y - incha * 0.8, z], r * (1 + incha * 0.24 - cospe * 0.16)));
    m.part('carne2', { k: 0.7 }, (g) => g.ring([x * 0.94, by + y + r * 0.62, z * 0.9], [x * 0.05, -1, z * 0.05], r * 0.82, 0.75));
    m.spot([x - r * 0.3, by + y - r * 0.5, z + r * 0.8], 0xf4ffc8);
  } // bolsas de ácido
  for (let i = 0; i < 6; i++) {
    const a = -0.5 + i * 0.34;
    const p = [S(a) * 11 * 0.86, by + 1 - K(a) * 2 + i * 0.6, 9.4];
    m.part('fio', {}, (g) => g.cone([p[0] - 0.4, p[1] - 1.7, p[2]], [p[0] + 0.5, p[1] + 1.7, p[2]], 0.36));
  } // costura
  // cabeça pequena de boca enorme
  const cab = [13 + cospe * 2.4 - incha * 1.4, by - 8.2 - incha * 1.6 + cospe * 0.8, 0],
    ab = 0.35 + cospe * 1 - incha * 0.25;
  m.push(rotM(0, 0, incha * -16 + cospe * 6), cab);
  m.part('carne', { k: 1.4, bump: [0.3, 0.5], paint: pinta }, (g) =>
    g
      .cone([-7, 2.4, 0], [-1.4, 0.4, 0], 5, 4.4)
      .ball([0, -0.8, 0], [4.8, 3.9, 4.6])
      .ball([3, 0.8, 0], [3, 1.9, 3.5])
      .ball([1.8, -3, 2.2], [1.6, 0.9, 1.3])
      .ball([1.8, -3, -2.2], [1.6, 0.9, 1.3]),
  );
  m.part('breu', {}, (g) => g.ball([2.6, 2.6 + ab, 0], [3.1, 1 + ab * 1.5, 3]));
  m.part('acido', {}, (g) => g.ball([2.4, 3.2 + ab * 1.6, 0], [2.4, 0.6 + ab * 0.4, 2.2]));
  m.part('carne', { k: 1, bump: [0.3, 0.5] }, (g) =>
    g
      .cone([-2, 2.8, 2.9], [4.2, 4.2 + ab * 2.6, 1.6], 1.2, 1.15)
      .cone([-2, 2.8, -2.9], [4.2, 4.2 + ab * 2.6, -1.6], 1.2, 1.15)
      .cone([4.2, 4.2 + ab * 2.6, 1.6], [4.2, 4.2 + ab * 2.6, -1.6], 1.15),
  );
  for (const z of [2.6, 1.2, -0.4, -2])
    m.part('dente', {}, (g) =>
      g.cone([5, 1.9, z], [5.2, 3.5, z], 0.5, 0.18).cone([4.9, 3.6 + ab * 2.4, z * 0.7], [5, 2.3 + ab * 2.2, z * 0.7], 0.46, 0.18),
    );
  m.spot([3.6, -1.7, 3.4], 0xffe060);
  m.spot([1.8, -0.9, 4.6], 0xffe060);
  m.spot([4.4, -1.8, 0.9], 0xffe060);
  const pingo = tipo === 'anda' || tipo === 'parado' ? f * 3 : 1;
  for (let i = 0; i < 3 + pingo; i++) m.spot([4.6, 5.4 + ab * 2.6 + i, 1.9], i % 2 ? 0x8fd838 : 0xc4f26a);
  m.pop();
  for (const s of [-1, 1]) {
    const o = [8, by - 1.5, s * 7.4];
    const c = [13, by + 2.6, s * 8],
      h = [14.6, by - 1.8 + S(an) * 0.6, s * 7];
    m.part('carne', { k: 0.8, paint: pinta }, (g) => g.cone(o, c, 1.9, 1.2).cone(c, h, 1.2, 0.95));
    for (const i of [-1, 0, 1]) m.part('garra', {}, (g) => g.cone(h, [h[0] + 2, h[1] - 0.6 + i * 0.9, h[2] + i * 0.6], 0.55, 0.18));
  } // bracinhos atrofiados
  if (salta) m.pop();
  m.pop();
  return { w: 56, h: 52, ox: 26, oy: 48, m };
}

// ---------- Carcaça Alada ----------
const CARCASS_MATS = {
  osso: mat(0xb0a482, { shadow: 0x2a1a34, cool: 0.45 }),
  osso2: mat(0x8a7a62, { shadow: 0x2a1a34 }),
  couro: mat(0x5e3a44, { shadow: 0x1a0a24, cool: 0.4 }),
  couro2: mat(0x452a36, { shadow: 0x1a0a24 }),
  breu: mat(0x140c14),
  nucleo: mat(0xe0502a, { glow: true, shadow: 0x500a10, light: 0xffd080 }),
  garra: mat(0x2e2628, { spec: 0.5 }),
  pena: mat(0x3a3038),
  carne: mat(0x7a2e34),
};
function carcass(tipo, f = 0) {
  const m = model();
  const mg = tipo === 'mergulho';
  const cx = 34,
    cy = 30 + (mg ? 0 : S(f * TAU + 0.6) * 1.4);
  const fi = mg ? 62 : 14 + K(f * TAU) * 50;
  m.push(rotM(0, -24, mg ? 34 : 8), [cx, cy, 0]);
  const asa = (s) => {
    // osso do braço, dedos e membrana rasgada
    const a = (fi * Math.PI) / 180,
      b = a + (mg ? 0.5 : -0.5 * S(f * TAU));
    const ombro = [2.4, -2.6, s * 2.6];
    const vira = (d, ang, dx) => [dx, -S(ang) * d, s * K(ang) * d];
    const cot = V.add(ombro, vira(8.4, a, -2.6)),
      pulso = V.add(cot, vira(8.6, b, mg ? 1 : 4.6));
    const pontas = [];
    for (let i = 0; i < 4; i++) {
      const u = i / 3;
      pontas.push(V.add(pulso, V.add(vira(11.5 - u * 7.5, b - u * 0.5, -1 - u * 12.5 - (mg ? 5 : 0)), [0, u * 3, 0])));
    }
    const raiz = [-7, 0, s * 1.6];
    const bordas = [...pontas, raiz];
    m.part('couro', { k: 0.7, bump: [0.2, 0.5], paint: (p) => (veia(p, 0.3, s * 4) < 0.05 ? 'couro2' : null) }, (g) => {
      for (let i = 0; i < bordas.length - 1; i++)
        for (let j = 0; j <= 5; j++) {
          const u = j / 5,
            conc = 1 - 0.3 * S(u * Math.PI) - (H(i * 7 + j, 3) < 0.3 ? 0.14 : 0);
          const o = i === bordas.length - 2 ? V.mix(pulso, cot, u * 0.9) : pulso;
          const e = V.mix(bordas[i], bordas[i + 1], u);
          g.cone(o, V.mix(o, e, conc), 0.5, 0.36);
        }
    });
    m.part('osso', { k: 0.6 }, (g) => g.ball(ombro, 1.5).cone(ombro, cot, 1.15, 0.85).ball(cot, 1.2).cone(cot, pulso, 0.95, 0.75).ball(pulso, 1.05));
    pontas.forEach((p, i) => m.part('osso2', {}, (g) => g.cone(pulso, p, 0.62 - i * 0.06, 0.26)));
    m.part('garra', {}, (g) => g.cone(pulso, V.add(pulso, [2.6, -0.6, s * 0.4]), 0.7, 0.2));
  };
  asa(-1);
  m.part('nucleo', {}, (g) => g.ball([0.4, -0.2, 0], [2.2, 1.9, 1.9])); // brasa no lugar do coração
  m.part('osso', { k: 0.5 }, (g) => {
    for (let i = 0; i < 9; i++) g.ball([-10 + i * 2.1, -3.2 + (i - 4.5) ** 2 * 0.05, 0], [1.15, 0.95, 1]);
  });
  for (let i = 0; i < 6; i++) m.part('osso', {}, (g) => g.ring([-4 + i * 1.75, -0.3, 0], [1, 0.12, 0], [3, 3.6, 4, 4, 3.7, 3.1][i], 0.5)); // caixa de costelas
  m.part('carne', { bump: [0.4, 0.6] }, (g) => g.ball([-2.4, 2.4, 0], [3.4, 1.2, 2.4]).cone([4.6, 1.8, 0.6], [8.4, -1, 0.4], 1, 0.7));
  for (let i = 0; i < 4; i++)
    m.part('pena', {}, (g) => g.cone([-10, -1.4, (i - 1.5) * 0.7], [-17 - i * 0.9, 1 + i * 0.7, (i - 1.5) * 1.7], 0.8, 0.3)); // cauda
  for (const s of [-1, 1]) {
    const j = [-1.6, 5.4, s * 2.2],
      p = mg ? [6.4, 7.4, s * 2.2] : [-4, 8, s * 2.2];
    m.part('osso2', {}, (g) => g.cone([-2.8, 2.6, s * 1.8], j, 0.9, 0.6).cone(j, p, 0.6, 0.55));
    for (const i of [-1, 0, 1]) m.part('garra', {}, (g) => g.cone(p, [p[0] + (mg ? 2.8 : 1.6), p[1] + (mg ? 0.8 : 1.8), p[2] + i * 1.1], 0.55, 0.18));
  }
  // pescoço e crânio de bico
  m.part('osso', { k: 0.4 }, (g) => {
    for (let i = 0; i < 4; i++) g.ball([7.6 + i * 1.7, -2.8 - i * 0.7, 0], [1.05, 0.95, 0.95]);
  });
  m.push(rotM(0, 0, mg ? -6 : 10), [15.6, -5.6, 0]);
  m.part('osso', { k: 1 }, (g) =>
    g
      .ball([0, 0, 0], [3.4, 2.9, 2.7])
      .cone([2, 0.4, 0], [9.4, 1.7, 0], 1.75, 0.35)
      .ball([1.4, -1.5, 1.3], [1.3, 0.6, 0.9])
      .ball([1.4, -1.5, -1.3], [1.3, 0.6, 0.9]),
  );
  m.part('osso2', { k: 0.4 }, (g) =>
    g.cone([-0.4, 2, 1], [6.6, 3.6 + (mg ? 1.6 : 0.4), 0], 0.8, 0.3).cone([-0.4, 2, -1], [6.6, 3.6 + (mg ? 1.6 : 0.4), 0], 0.8, 0.3),
  );
  m.part('breu', {}, (g) => g.ball([1.5, -0.1, 1.9], [1, 0.95, 0.9]).ball([1.5, -0.1, -1.9], [1, 0.95, 0.9]).ball([4.6, 0.4, 1.1], [0.8, 0.35, 0.5]));
  m.spot([1.9, -0.2, 3], 0xffb040);
  m.spot([1.1, -0.2, 3], 0xff7020);
  for (let i = 0; i < 3; i++) m.part('pena', {}, (g) => g.cone([-1.8, -1.6 + i * 0.7, 0], [-5.4 - i * 0.4, -4 + i * 1.6, 0.4], 0.55, 0.2));
  m.pop();
  asa(1);
  m.pop();
  return { w: 68, h: 64, ox: 34, oy: 36, m, dy: 4 };
}

// ---------- Brutamontes ----------
const BRUTE_MATS = {
  carne: mat(0x8e5c54, { shadow: 0x260e30, cool: 0.5, spec: 0.14, gloss: 8 }),
  carne2: mat(0x6e4048, { shadow: 0x260e30, cool: 0.5 }),
  cicatriz: mat(0xb4867a),
  veia: mat(0x562c46),
  ferro: mat(0x565a62, { spec: 0.45, gloss: 14, hard: true }),
  ferro2: mat(0x383a42, { spec: 0.4, gloss: 12, hard: true }),
  ferrugem: mat(0x7a4a2c),
  couro: mat(0x4a3226, { spec: 0.2, gloss: 8 }),
  couro2: mat(0x33231e),
  sangue: mat(0x741018, { spec: 0.4 }),
  fio: mat(0x1e1416),
  pano: mat(0x4c4438),
  osso: mat(0xb8a884),
  olho: mat(0xffc840, { glow: true }),
  pedra: mat(0x77706c, { shadow: 0x241a34, cool: 0.4, spec: 0.12, gloss: 8 }),
  pedra2: mat(0x55504e, { shadow: 0x1a1228 }),
};
/** Poses paradas do Brutamontes: tronco, mãos (a partir dos ombros), cabeça e pernas */
const BRUTE_POSES = {
  salta: { lean: 30, maoN: [14, -10], maoF: [17, -13], cab: -8, fr: { t: 52, k: 84, p: 18 }, bk: { t: -10, k: 58, p: 40 }, air: 3 },
  freia: { lean: -12, maoN: [19, 3], maoF: [16, -9], cab: 12, fr: { t: 50, k: 8, p: -16 }, bk: { t: 6, k: 66 }, x: 27 },
  punhos: { lean: -8, maoN: [-3, -20], maoF: [4, -21], cab: -8, fr: { t: 30, k: 34 }, bk: { t: -20, k: 26 } },
  soca: { lean: 58, maoN: [13, 19], maoF: [16, 16], cab: 20, fr: { t: 46, k: 78 }, bk: { t: -30, k: 44, p: 10 }, x: 28 },
  ergue: { lean: -5, maoN: [1, -21.5], maoF: [5, -21.5], cab: -14, fr: { t: 30, k: 42 }, bk: { t: -20, k: 32 } },
  atira: { lean: 38, maoN: [21, 3], maoF: [22, -4], cab: 4, fr: { t: 42, k: 34 }, bk: { t: -36, k: 16, p: 30 } },
};
function brute(tipo, f = 0) {
  const m = model();
  const an = f * TAU;
  let hip = [31, 43 - Math.abs(S(an)) * (tipo === 'anda' ? 1.4 : 0), 0],
    lean = 24,
    maoN = [15, 20],
    maoF = [12, 20],
    cab = 0;
  let fr = { t: 22, k: 30 },
    bk = { t: -12, k: 20 };
  const PASSO = [
    { t: 32, k: 18 },
    { t: 20, k: 28 },
    { t: 2, k: 22 },
    { t: -20, k: 22 },
    { t: -14, k: 56 },
    { t: 14, k: 64 },
  ];
  if (tipo === 'anda') {
    const i = Math.round(f * 6) % 6;
    fr = PASSO[i];
    bk = PASSO[(i + 3) % 6];
    maoN = [13 - S(an) * 4, 20];
    maoF = [11 + S(an) * 4, 20];
  }
  if (tipo === 'prepara') {
    lean = 8;
    maoN = [-9, 3];
    maoF = [9, 13];
    cab = -10;
    fr = { t: 34, k: 40 };
    bk = { t: -20, k: 26 };
  }
  if (tipo === 'investe') {
    const i = Math.round(f * 6) % 6;
    lean = 46;
    fr = PASSO[i];
    bk = PASSO[(i + 3) % 6];
    maoN = [19, 12];
    maoF = [17, 4];
    cab = 12;
  }
  if (tipo === 'tonto') {
    lean = 36;
    maoN = [9, 23];
    maoF = [7, 23];
    cab = 26;
    fr = { t: 30, k: 60 };
    bk = { t: -4, k: 44 };
  }
  const parada = BRUTE_POSES[tipo];
  if (parada) {
    ({ lean, maoN, maoF, cab, fr, bk } = parada);
    if (parada.x) hip[0] = parada.x;
  }
  const R = rig(
    { x: hip[0], lean, front: { p: 0, ...fr }, back: { p: 0, ...bk }, twist: tipo === 'anda' ? K(an) * 6 : 0, air: parada?.air },
    { yaw: 30, thigh: 10.4, shin: 10.4, torso: 21, hipW: 5, shoulderW: 11.4, foot: 2.4, x: hip[0] },
  );
  const dy = 63 - 47;
  for (const k of ['P', 'chest', 'neck', 'head', 'shN', 'shF']) R[k] = V.add(R[k], [0, dy, 0]);
  for (const l of [R.near, R.far]) for (const k of ['hip', 'knee', 'ankle']) l[k] = V.add(l[k], [0, dy, 0]);
  const pinta = (p) => (veia(p, 0.15, 2) < 0.018 ? 'veia' : noise3(p[0] * 0.13 + 3, p[1] * 0.13, p[2] * 0.13) > 0.62 ? 'carne2' : null);
  const carne = { k: 3, bump: [0.45, 0.35], paint: pinta };
  for (const l of [R.far, R.near]) {
    m.part('pano', { k: 2, bump: [0.5, 0.4] }, (g) => g.cone(l.hip, l.knee, 5.6, 4.3));
    m.part('carne', { ...carne, k: 2 }, (g) =>
      g
        .ball(l.knee, 3.9)
        .cone(l.knee, V.add(V.mix(l.knee, l.ankle, 0.4), V.mul(R.Fb, -0.8)), 3.7, 3.9)
        .cone(V.add(V.mix(l.knee, l.ankle, 0.4), V.mul(R.Fb, -0.8)), l.ankle, 3.9, 2.8),
    );
    m.part('ferro2', {}, (g) => g.ring(V.mix(l.knee, l.ankle, 0.82), V.sub(l.ankle, l.knee), 3.2, 1.1));
    m.part('carne', { k: 1.4, bump: [0.3, 0.5] }, (g) =>
      g.cone(V.add(l.ankle, [-0.6, 0.6, 0]), V.add(V.add(l.ankle, V.mul(l.toe, 4)), [0, 1, 0]), 2.4, 1.9),
    );
    for (const z of [-1.6, 0, 1.6])
      m.part('osso', {}, (g) => g.ball(V.add(V.add(V.add(l.ankle, V.mul(l.toe, 5.7)), V.mul(R.Nb, z)), [0, 1.2, 0]), [0.8, 0.7, 0.7]));
  }
  const T = [R.F[0], -R.U[0], R.N[0], R.F[1], -R.U[1], R.N[1], R.F[2], -R.U[2], R.N[2]];
  const braco = (Sx, d, s) => {
    const mao = [Sx[0] + d[0], Sx[1] + d[1], Sx[2] + s * 1.5 + 2];
    const { elbow, hand } = ik(Sx, mao, 11.6, 11.4, [-0.7, 0.5, s * 0.6]);
    m.part('carne', { ...carne, k: 2.4 }, (g) =>
      g
        .ball(Sx, [6.2, 6.4, 5.6])
        .cone(Sx, V.mix(Sx, elbow, 0.5), 4.4, 4.7)
        .cone(V.mix(Sx, elbow, 0.5), elbow, 4.7, 3.2)
        .cone(elbow, V.mix(elbow, hand, 0.4), 3.4, 4.2)
        .cone(V.mix(elbow, hand, 0.4), hand, 4.2, 3.2),
    );
    const u = V.norm(V.sub(hand, elbow));
    m.part('ferro', { paint: (p) => (noise3(p[0] * 0.3, p[1] * 0.3, p[2] * 0.3) > 0.62 ? 'ferrugem' : null) }, (g) =>
      g.cyl(V.mix(elbow, hand, 0.5), V.mix(elbow, hand, 0.96), 4.7, 0.6),
    );
    m.part('ferro2', {}, (g) => g.ring(V.mix(elbow, hand, 0.52), u, 4.7, 0.7).ring(V.mix(elbow, hand, 0.94), u, 4.7, 0.7));
    const p = V.add(hand, V.mul(u, 3));
    m.part('carne', { k: 1.2, bump: [0.3, 0.5], paint: pinta }, (g) => {
      g.ball(p, [4.4, 4.2, 4]);
      for (let i = -1; i <= 2; i++) g.ball(V.add(p, V.add(V.mul(u, 2.4), [1.2, 0.4, (i - 0.5) * 2.1])), [1.9, 1.9, 1.3]);
    });
    m.part('sangue', {}, (g) => {
      for (let i = 0; i <= 2; i++) g.ball(V.add(p, V.add(V.mul(u, 3.9), [1.6, 0, (i - 0.4) * 2.1])), [0.9, 0.9, 0.9]);
    });
    for (let i = 0; i < 3; i++) {
      const q = V.add(V.mix(elbow, hand, 0.6 + i * 0.14), [0, 0, 4.6 * (s > 0 ? 1 : 0.2)]);
      m.spot(q, 0x9aa0a8, { glow: false });
    }
  };
  if (tipo === 'ergue') {
    // a pedra que arrancou do chão, sobre a cabeça
    const c = V.add(V.mix(R.shN, R.shF, 0.5), [4, -31, 1]);
    const racha = (p) => (veia(p, 0.2, 8) < 0.03 || noise3(p[0] * 0.22, p[1] * 0.22 + 5, p[2] * 0.22) > 0.62 ? 'pedra2' : null);
    m.part('pedra', { k: 1.2, bump: [0.9, 0.24], paint: racha }, (g) =>
      g
        .ball(c, [11.5, 8.6, 9])
        .box(V.add(c, [-3, -1, 1]), [7, 6.4, 6], 1.4, [14, 20, 12])
        .box(V.add(c, [5, 1.4, -1]), [5.4, 5, 6], 1.2, [-10, 34, -16]),
    );
  }
  braco(R.shF, maoF, -1);
  m.push(T, R.P);
  m.part('carne', carne, (g) =>
    g
      .ball([1.4, -3.6, 0], [9, 8, 9.4])
      .ball([0.6, -13, 0], [9.4, 8.6, 11])
      .ball([-3.4, -19, 0], [8, 6.6, 10.4])
      .ball([4.8, -14.6, 4.4], [5, 4.4, 4.8])
      .ball([4.8, -14.6, -4.4], [5, 4.4, 4.8])
      .ball([-5.6, -21.6, 0], [5, 4.6, 6]),
  );
  // costura grossa no peito e grampos de ferro
  for (let i = 0; i < 8; i++) {
    const y = -17 + i * 1.95,
      x = 8.4 + S((i / 7) * Math.PI) * 1.9 - (i > 5 ? 0 : 0.3),
      z = 2.6 - i * 0.3;
    m.part('cicatriz', {}, (g) => g.ball([x - 0.4, y, z], [0.8, 1.2, 0.9]));
    m.part('fio', {}, (g) => g.cone([x, y - 0.3, z - 1.7], [x, y + 0.3, z + 1.7], 0.42));
  }
  // avental de couro com sangue e corrente na cintura
  m.part(
    'couro',
    {
      k: 1.2,
      bump: [0.35, 0.4],
      paint: (p) => (noise3(p[0] * 0.2 + 1, p[1] * 0.2, p[2] * 0.2) > 0.6 ? 'sangue' : noise3(p[0] * 0.3, p[1] * 0.3, 7) > 0.66 ? 'couro2' : null),
    },
    (g) => g.ball([2.4, -0.4, 0], [8.8, 5, 9.4]).box([6.6, 6, 1.2], [1.2, 6.4, 6], 0.9, [0, 0, 8]),
  );
  for (let i = 0; i < 12; i++) {
    const a = -1.3 + i * 0.27;
    m.part('ferro', {}, (g) => g.ring([1.6 + K(a) * 9.3, -4 + S(a * 2) * 0.8, S(a) * 9.8], i % 2 ? [0, 1, 0.3] : [1, 0, 0.3], 1.1, 0.42));
  }
  m.pop();
  // elmo de ferro afundado entre os ombros
  const hc = V.add(R.neck, V.add(V.mul(R.F, 5), V.mul(R.U, 2.6)));
  m.push(rotM(0, -30, lean * 0.35 + cab - 6), hc);
  m.part('carne', { k: 1.6, bump: [0.3, 0.5] }, (g) => g.cone([-6, 3.4, 0], [-1, 2, 0], 5.6, 4.6));
  m.part('ferro', { k: 0.4, bump: [0.18, 0.6], paint: (p) => (noise3(p[0] * 0.28 + 4, p[1] * 0.28, p[2] * 0.28) > 0.64 ? 'ferrugem' : null) }, (g) =>
    g.cyl([0, 4.6, 0], [0, -4.4, 0], 4.9, 1.2).ball([0, -4, 0], [4.8, 2.6, 4.8]),
  );
  m.part('ferro2', {}, (g) =>
    g.box([4.3, -0.4, 0], [1.1, 5, 0.9], 0.3).box([2.2, -0.9, 0], [3.2, 0.9, 5.2], 0.4).ring([0, 4.2, 0], [0, 1, 0], 4.9, 0.8),
  );
  m.part('fio', {}, (g) => g.box([3.2, 0.9, 0], [2.1, 0.75, 4.2], 0.2));
  for (const z of [1.7, 2.6, -1.7]) m.spot([4.7, 0.9, z], tipo === 'tonto' ? 0x7a5a20 : 0xffc840);
  for (const y of [2.6, 3.6]) for (const z of [1.5, 2.9]) m.spot([4.6, y, z], 0x14100f, { glow: false });
  for (const [y, z] of [
    [-3, 3],
    [-3, 1.4],
    [3.8, 3.8],
  ])
    m.spot([4.2, y, z], 0xa8aeb6, { glow: false });
  m.pop();
  braco(R.shN, maoN, 1);
  return { w: 96, h: 108, ox: 36, oy: 103, m: scale(m, 1.12), dx: 0.2, dy: 32.4 };
}

/** Folhas: materiais e quadros na ordem das animações (src/art/anims.ts) */
export const BEASTS = {
  larva: { mats: LARVA_MATS, frames: [...[0, 1, 2, 3, 4, 5].map((i) => () => larva(i / 6)), () => larva(0.2, 1), () => larva(0.2, 0, 1)] },
  ghoul: {
    mats: clarear(GHOUL_MATS, 0.2),
    frames: [
      ...[0, 1, 2, 3].map((i) => () => ghoul('parado', i / 4)),
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => () => ghoul('corre', i / 8)),
      () => ghoul('salto'),
      () => ghoul('golpe', 0),
      () => ghoul('golpe', 1),
      () => ghoul('agacha'),
      () => ghoul('mola'),
      () => ghoul('arranca'),
      () => ghoul('garra2'),
      () => ghoul('derrapa'),
      () => ghoul('cansado', 0),
      () => ghoul('cansado', 1),
    ],
  },
  spitter: {
    mats: SPITTER_MATS,
    frames: [
      ...[0, 1, 2, 3, 4, 5].map((i) => () => spitter('anda', i / 6)),
      () => spitter('incha'),
      () => spitter('cospe'),
      ...[0, 1, 2, 3].map((i) => () => spitter('parado', i / 4)),
      () => spitter('salta'),
    ],
  },
  carcass: { mats: CARCASS_MATS, frames: [...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => () => carcass('voa', i / 8)), () => carcass('mergulho')] },
  brute: {
    mats: clarear(BRUTE_MATS, 0.38),
    frames: [
      ...[0, 1, 2, 3, 4, 5].map((i) => () => brute('anda', i / 6)),
      () => brute('prepara'),
      ...[0, 2, 4].map((i) => () => brute('investe', i / 6)),
      () => brute('tonto'),
      ...['salta', 'freia', 'punhos', 'soca', 'ergue', 'atira'].map((tipo) => () => brute(tipo)),
    ],
  },
};
