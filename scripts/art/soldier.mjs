// Fulanov do Ato 1: fuzileiro moderno (projeto "Operações noturnas", armaduras P0 "padrão das armas"), em volume.
//   soldado    = farda cáqui, colete de alças, visão noturna levantada, lenço vermelho (a marca do herói)
//   soldado-a1 = I: farda oliva, porta-placas e ombreiras
//   soldado-a2 = II: carvão, placas em ombros, coxas e canelas, visão noturna baixada
//   soldado-a3 = III: armadura fechada azul-aço, filetes ciano, reator nas costas
// Roupa no formato de figures.mjs; t = 0 (início) a 3 (armadura III).
import { mat } from './develop.mjs';
import { cols, ik } from './limbs.mjs';
import { V, noise3 } from './sculpt.mjs';

const MATS = (t) => {
  const g3 = t >= 3;
  return {
    farda: mat([0x7a6f52, 0x526049, 0x43474e, 0x343b46][t], { gain: 1.05 }),
    camo: mat([0x625840, 0x3f4b36, 0x34373d, 0x2c323c][t]),
    camo2: mat([0x8c8060, 0x64704c, 0x51555d, 0x3e4654][t]),
    colete: mat([0x574a30, 0x5e5440, 0x2d2f34, 0x34373c][t], { gain: 1.05 }),
    bolso: mat(t >= 2 ? 0x44484e : 0x6e6248, { gain: 1.05, hard: true }),
    cinta: mat(0x2c2a28),
    bota: mat(0x4a382c, { spec: 0.22, gloss: 10 }),
    sola: mat(0x1c1a1c),
    pele: mat(0xc08a68, { shadow: 0x4a1a30, cool: 0.45 }),
    pano: mat(0x34363a),
    luva: mat(0x3a3430, { spec: 0.1 }),
    elmo: mat([0x7a7054, 0x55624b, 0x373a40, 0x40607c][t], { spec: 0.14, gloss: 12, hard: true, warm: 0.08 }),
    placa: mat(g3 ? 0x456784 : t >= 2 ? 0x474b52 : 0x5a5f5a, { spec: 0.2, gloss: 14, hard: true, warm: 0.08 }),
    placa2: mat(g3 ? 0x26384a : 0x33363b, { spec: 0.18, gloss: 14, hard: true, warm: 0.06 }),
    metal: mat(0x6e747c, { spec: 0.6, gloss: 22, hard: true, span: 1.15 }),
    lenco: mat(0xa8322a, { warm: 0.3, shadow: 0x2a0a24 }),
    luz: mat(0x4ad8f0, { glow: true }),
    nvg: mat(0x24262a, { spec: 0.4, gloss: 12, hard: true }),
  };
};
const CIANO = 0x58cfe6;
const VERDE = 0x7dff9a;

const camo = (p) => {
  const v = noise3(p[0] * 0.42 + 11, p[1] * 0.3 + 5, p[2] * 0.42 + 2);
  return v > 0.62 ? 'camo2' : v < 0.4 ? 'camo' : null;
};
const pano = { k: 1.6, bump: [0.3, 0.55], paint: camo };

/** Elmo fechado da armadura III, com o rosto para +x */
export function closedHelm(m) {
  m.part('elmo', { k: 0.8 }, (g) => g.ball([-0.1, -0.5, 0], [4, 3.9, 3.8]).ball([1.6, 2, 0], [2.4, 1.9, 2.4]));
  m.part('placa2', { k: 0.4 }, (g) => g.ball([-0.4, 0.9, 3.2], [1.5, 1.7, 0.9]).box([2.9, 2.6, 0], [1.1, 0.9, 1.5], 0.4));
  m.part('luz', {}, (g) => g.box([3.1, -0.3, 0], [1.05, 0.75, 2.7], 0.35));
  m.part('placa2', {}, (g) => g.box([-0.6, -4.2, 0], [2.6, 0.5, 0.6], 0.3));
  m.spot([-1.2, -2.6, 3.6], CIANO);
}

function body(m, R, t) {
  const { N, F, U } = R;
  // ---------- pernas ----------
  for (const [l, near] of [
    [R.far, false],
    [R.near, true],
  ]) {
    const calf = V.mix(l.knee, l.ankle, 0.38),
      blouse = V.mix(l.knee, l.ankle, 0.72);
    const back = V.mul(R.Fb, -0.5);
    m.part('farda', pano, (g) =>
      g
        .cone(l.hip, V.mix(l.hip, l.knee, 0.55), 3.15, 2.75)
        .cone(V.mix(l.hip, l.knee, 0.55), l.knee, 2.75, 2.15)
        .cone(l.knee, V.add(calf, back), 2.1, 2.2)
        .cone(V.add(calf, back), blouse, 2.2, 1.95),
    );
    const toe = V.add(l.ankle, V.mul(l.toe, 3.9)),
      heel = V.add(l.ankle, V.mul(l.toe, -1.1));
    m.part('bota', { k: 1 }, (g) => g.cone(blouse, l.ankle, 1.75, 1.6).cone(V.add(heel, [0, 0.35, 0]), V.add(toe, [0, 0.55, 0]), 1.45, 1.2));
    const solN = V.norm(V.cross(l.toe, R.Nb));
    const dn = solN[1] > 0 ? solN : V.mul(solN, -1);
    m.part('sola', { k: 0.4 }, (g) => g.cone(V.add(heel, V.mul(dn, 1.35)), V.add(toe, V.mul(dn, 1.25)), 0.62, 0.55));
    m.part('cinta', {}, (g) => g.cyl(V.mix(l.knee, l.ankle, 0.66), V.mix(l.knee, l.ankle, 0.74), 2.0, 0.2));
    // joelheira (sempre) e placas das patentes
    const kf = V.add(l.knee, V.mul(R.Fb, 1.25));
    m.part(t >= 2 ? 'placa' : 'placa2', { k: 0.6 }, (g) => g.ball(kf, [1.55, 1.75, 1.9]).ball(V.add(kf, [0, 1.4, 0]), [1.15, 1.1, 1.5]));
    if (t >= 2) {
      const sh0 = V.add(V.mix(l.knee, l.ankle, 0.24), V.mul(R.Fb, 1.15)),
        sh1 = V.add(V.mix(l.knee, l.ankle, 0.78), V.mul(R.Fb, 0.9));
      m.part('placa', { k: 0.5 }, (g) => g.cone(sh0, sh1, 1.65, 1.25));
      const th0 = V.add(V.mix(l.hip, l.knee, 0.3), V.add(V.mul(R.Fb, 1.0), V.mul(R.Nb, near ? 1 : -1))),
        th1 = V.add(V.mix(l.hip, l.knee, 0.72), V.add(V.mul(R.Fb, 1.0), V.mul(R.Nb, near ? 0.7 : -0.7)));
      m.part('placa', { k: 0.5 }, (g) => g.cone(th0, th1, 2.5, 2.0));
      if (t >= 3 && near) {
        const a = V.mix(sh0, sh1, 0.15),
          b = V.mix(sh0, sh1, 0.8);
        for (let i = 0; i <= 5; i++) m.spot(V.add(V.mix(a, b, i / 5), [0.2, 0, 2]), CIANO);
      }
    }
    if (near && t < 2) {
      // coldre na coxa
      const c = V.add(V.mix(l.hip, l.knee, 0.5), V.mul(R.Nb, 2.7));
      m.part('cinta', { k: 0.3 }, (g) => g.box(c, [1.35, 2.3, 0.8], 0.5, [0, 0, -l.t]));
      m.part('nvg', {}, (g) => g.box(V.add(c, [-0.5, -2.7, 0]), [0.8, 0.9, 0.6], 0.3, [0, 0, -l.t]));
    }
  }
  // ---------- tronco (x = frente, y = baixo, z = lado de perto) ----------
  const T = cols(F, V.mul(U, -1), N);
  m.push(T, R.P);
  m.part('farda', pano, (g) =>
    g
      .ball([0, 0.2, 0], [3.5, 3.1, 4.1])
      .ball([0.1, -4.6, 0], [3.3, 4, 4.1])
      .ball([0.3, -8.8, 0], [3.9, 4.4, 4.8])
      .cone([0, -10.9, -4.4], [0, -10.9, 4.4], 2.3),
  );
  m.part('cinta', { k: 0.4 }, (g) => g.ball([0.1, -1.5, 0], [3.95, 1.05, 4.6]));
  m.part('metal', {}, (g) => g.box([3.9, -1.5, 0.6], [0.5, 0.8, 1], 0.2));
  for (const z of [3.2, 0.6])
    m.part('bolso', {}, (g) => g.box([z === 3.2 ? 1.4 : -2.2, -0.8, 4.3], [1.25, 1.5, 0.9], 0.45, [0, z === 3.2 ? 20 : -20, 0]));
  if (t === 0) {
    // colete de alças com carregadores
    m.part('colete', { k: 0.8 }, (g) =>
      g
        .cone([3.2, -10.6, 3], [3.6, -5.2, 3.2], 0.85)
        .cone([3.2, -10.6, -2.6], [3.6, -5.2, -2.4], 0.85)
        .cone([-2.6, -11.6, 3], [-3, -5, 3], 0.85)
        .ball([0.2, -5.4, 0], [3.9, 1.1, 4.7]),
    );
    for (const z of [-2.5, 0, 2.5]) m.part('bolso', {}, (g) => g.box([3.9, -5.6, z], [1, 1.75, 1.05], 0.4));
    m.part('bolso', {}, (g) => g.box([-3.4, -7.6, 0], [1.5, 3, 3], 0.8)); // mochila pequena
  } else {
    // porta-placas: casca, placa frontal, ombros e bolsos
    const big = t >= 2 ? 0.45 : 0;
    m.part(t >= 3 ? 'placa' : 'colete', { k: 0.9 }, (g) =>
      g
        .ball([0.2, -7.6, 0], [4.3 + big, 4.5, 5 + big])
        .box([3.2 + big, -8.2, 0], [1.4, 3.1, 3.1], 0.9)
        .cone([0.4, -11.4, 3], [2.8, -10.4, 2.8], 1.1)
        .cone([0.4, -11.4, -3], [2.8, -10.4, -2.8], 1.1),
    );
    if (t < 3) for (const z of [-2.3, 0.1, 2.5]) m.part('bolso', {}, (g) => g.box([4.6 + big, -5.6, z], [0.9, 1.6, 1], 0.35));
    if (t === 2) m.part('placa', { k: 0.4 }, (g) => g.box([4.5, -9.4, 0], [0.8, 1.7, 2.7], 0.5));
    if (t >= 3) {
      m.part('placa2', { k: 0.5 }, (g) => g.box([4.4, -5.2, 0], [0.9, 1.5, 2.8], 0.5).box([4.1, -2.9, 0], [0.8, 1, 2.4], 0.4));
      m.part('placa', { k: 0.6 }, (g) => g.box([2.6, 1.6, 0], [1.1, 1.9, 2.1], 0.7));
      for (let i = 0; i < 5; i++) m.spot([5.4, -10.6 + i * 1, 1.4], CIANO);
      m.spot([5.6, -8.6, 0.2], 0xe8ffff);
    }
    // costas: rádio (I e II) ou reator (III)
    if (t < 3) {
      m.part('bolso', { k: 0.3 }, (g) => g.box([-4.4 - big, -7.4, 0.2], [1.7, 3.5, 3], 0.8));
      m.part('nvg', {}, (g) => g.box([-4.9, -11.6, 1.8], [0.9, 1.2, 0.9], 0.3));
      m.part('cinta', {}, (g) => g.cone([-5.1, -12, 1.9], [-6.2, -20, 1.9], 0.42, 0.3));
    } else {
      m.part('placa2', { k: 0.5 }, (g) => g.box([-5, -7.8, 0], [2, 4, 3.2], 0.9));
      m.part('metal', {}, (g) => g.cyl([-6.6, -11.4, 1.9], [-6.6, -4.2, 1.9], 0.95).cyl([-6.6, -11.4, -1.6], [-6.6, -4.2, -1.6], 0.95));
      for (const y of [-10.2, -8.4, -6.6, -4.8]) m.spot([-6.9, y, 3], CIANO, { w: 1 });
    }
  }
  m.pop();
  // ---------- cabeça ----------
  m.push(cols(R.Fh, V.mul(R.Uh, -1), N), R.head);
  m.part('pano', { k: 1 }, (g) => g.cone([-0.2, 4.4, 0], [0, 1.5, 0], 1.9, 2.1).ball([0.3, 0.7, 0], [3, 3.3, 2.9]));
  if (t < 3) {
    m.part('pele', {}, (g) => g.box([2.6, 0.55, 0], [0.75, 0.75, 2], 0.4));
    m.spot([3.2, 0.5, 1.2], 0x1a1012, { glow: false });
    m.part('elmo', { k: 0.6 }, (g) =>
      g.ball([-0.3, -1.1, 0], [3.75, 3.2, 3.6]).ball([-0.2, -0.2, 0], [3.95, 1.1, 3.75]).cone([-2.6, 0.4, -2.4], [-2.6, 0.4, 2.4], 1.15),
    );
    m.part('nvg', { k: 0.3 }, (g) => g.ball([-0.5, 1.2, 3.1], [1.35, 1.55, 0.9])); // abafador
    m.part('cinta', {}, (g) => g.cone([-0.2, 2.6, 2.7], [1.8, 3.4, 1.4], 0.4));
    m.part('nvg', {}, (g) => g.box([3.1, -2.6, 0.3], [0.7, 0.8, 1.1], 0.3));
    if (t < 2) {
      // visão noturna levantada
      m.part('nvg', { k: 0.3 }, (g) => g.cyl([3.5, -3.6, 0.9], [5.6, -4.9, 0.9], 0.85).cyl([3.5, -3.6, -0.9], [5.6, -4.9, -0.9], 0.85));
      m.spot([5.6, -5, 1.4], VERDE);
    } else {
      m.part('nvg', { k: 0.3 }, (g) => g.cyl([3, 0.1, 0.95], [5.4, 0.3, 0.95], 0.95).cyl([3, 0.1, -0.95], [5.4, 0.3, -0.95], 0.95));
      m.spot([5.6, 0.2, 1.4], VERDE, { h: 1 });
      m.spot([5.2, -0.5, 1.4], 0xd8ffe0);
      m.part('metal', {}, (g) => g.cyl([-0.4, -2.2, 3.4], [1.9, -2.2, 3.4], 0.65));
      m.spot([2.2, -2.3, 4], 0xfff2c0);
    }
  } else closedHelm(m);
  m.pop();
  // lenço vermelho: marca do herói
  if (t < 3) {
    const n = V.add(R.neck, V.mul(U, 0.4));
    m.part('lenco', { k: 1.1, bump: [0.3, 0.7] }, (g) =>
      g
        .ball(n, [3.1, 1.55, 3.3])
        .ball(V.add(n, V.add(V.mul(F, 1.6), [0, 0.9, 0])), [1.9, 1.7, 2.2])
        .cone(V.add(n, V.mul(F, -2.2)), V.add(n, V.add(V.mul(F, -5.2 - (R.pose.wind ?? 0)), [0, 2.6 - (R.pose.wind ?? 0) * 0.5, 1])), 1.1, 0.55),
    );
  } else {
    m.part('placa2', { k: 0.6 }, (g) => g.ball(V.add(R.neck, V.mul(U, -0.2)), [3.6, 1.6, 4]));
  }
}

/** Braço do ombro S até a mão H (cotoveleira, luva e, a partir da II, placa no antebraço) */
function arm(m, S, H, pole, side, t) {
  const { elbow, hand } = ik(S, H, 7.3, 7.2, pole);
  m.part('farda', pano, (g) => g.cone(S, elbow, 2.35, 1.85).cone(elbow, V.mix(elbow, hand, 0.82), 1.85, 1.45));
  if (t >= 2) m.part('placa', { k: 0.4 }, (g) => g.cone(V.mix(elbow, hand, 0.22), V.mix(elbow, hand, 0.72), 1.95, 1.65));
  m.part('placa2', {}, (g) => g.ball(elbow, 1.75));
  m.part('luva', { k: 0.6 }, (g) =>
    g.cone(V.mix(elbow, hand, 0.8), hand, 1.4, 1.45).ball(V.add(hand, [0.6, 0.3, side > 0 ? 0.8 : 0.4]), [1.5, 1.35, 1.2]),
  );
}

/** Ombreira: cresce com a armadura (sem armadura, não tem) */
function pad(m, R, S, side, t) {
  if (t === 0) return;
  const r = [0, 2.75, 3.3, 3.9][t];
  const c = V.add(S, V.add(V.mul(R.N, side * 0.7), V.mul(R.U, 0.35)));
  m.part(t >= 2 ? 'placa' : 'placa2', { k: 0.6 }, (g) => {
    g.ball(c, [r, r * 0.85, r * 0.8]);
    if (t >= 3) g.ball(V.add(c, [0, 2, 0]), [r * 0.85, r * 0.6, r * 0.75]);
  });
  if (t >= 3 && side > 0) for (let i = -2; i <= 2; i++) m.spot(V.add(c, [i, 1.3, 4]), CIANO);
}

export const soldier = (t) => ({
  mats: MATS(t),
  body: (m, R) => body(m, R, t),
  arm: (m, _R, S, H, pole, side) => arm(m, S, H, pole, side, t),
  pad: (m, R, S, side) => pad(m, R, S, side, t),
});
