// As passagens dos chefes de uma forma para a outra, esculpidas quadro a quadro: a carne que incha e arrebenta a armadura
// do Cavaleiro; a massa que murcha quando o Espectro sai dela; a rainha que nasce de dentro do sino; o monte de tentáculos
// que sobra dela; e o fim dos dois fantasmas, que se desfazem no ar.
// Cada função devolve { w, h, ox, oy, m } de UM quadro e, se preciso, `after`, que mexe no quadro já revelado.
import { ghost, GHOST, JOELHO, KNIGHT, knight, KNIGHT_MATS, KYAW, mass, MASS_MATS, chapa, OLHO, pinta, SPECTER_MATS } from './abomination.mjs';
import { eye, facing, fang, H, K, n3, onBall, ordem, preso, S, su, TAU, veia } from './anatomy.mjs';
import { fromLab, mat, toLab } from './develop.mjs';
import { PLANE } from './normals.mjs';
import { mv, rotM, squash, V } from './sculpt.mjs';
import { sino } from './sea.mjs';
import { bride, BRIDE, CARAPACA, FECHADA, hermit, HYAW, LAMENTO, MARE, PATAS, QUEEN, queen, tentaculo, YAW } from './tidemother.mjs';

// ---------- o que se faz com o quadro pronto ----------
/** Vida que se apaga: cores murchas puxadas para `cor` e, no fim, as luzes também (k de 0 a 1) */
const apaga = (k, cor) => (f) => {
  const [, ta, tb] = toLab(cor);
  const memo = new Map();
  for (let i = 0; i < f.px.length; i++) {
    const c = f.px[i];
    if (!c) continue;
    if (!memo.has(c)) {
      const [L, a, b] = toLab(c & 0xffffff);
      memo.set(c, (0xff000000 | fromLab([L * (1 - k * 0.42), a + (ta - a) * k, b + (tb - b) * k])) >>> 0);
    }
    f.px[i] = memo.get(c);
    if (k > 0.5 && (f.nor[i] & 255) === PLANE.glow) f.nor[i] = ((f.nor[i] & 0xffffff00) | PLANE.actor) >>> 0;
  }
  return f;
};
/**
 * Desfaz o quadro (t de 0 a 1): as beiras vão primeiro e o miolo por último, com a borda acesa e o pó subindo.
 * `miolo` = [x, y] do coração, `luz` = [beira clara, brasa].
 */
const esvai =
  (t, { miolo, luz, sobe = 26 }) =>
  (f) => {
    const out = { ...f, px: new Uint32Array(f.px.length), nor: new Uint32Array(f.nor.length) };
    const R = Math.max(f.w, f.h) * 0.62;
    const aceso = (i, c) => {
      out.px[i] = (0xff000000 | c) >>> 0;
      out.nor[i] = (0xff808000 | PLANE.glow) >>> 0;
    };
    for (let y = 0; y < f.h; y++)
      for (let x = 0; x < f.w; x++) {
        const i = y * f.w + x;
        if (!f.px[i]) continue;
        const d = Math.hypot(x - miolo[0], y - miolo[1]) / R;
        const n = n3([x, y, 0], 0.085, 3) * 0.55 + n3([x, y, 0], 0.27, 9) * 0.2 + Math.max(0, 1 - d) * 0.42;
        const resta = n - (0.12 + t * 1.02);
        if (resta > 0) {
          if (resta < 0.035) aceso(i, luz[0]);
          else if (resta < 0.075) aceso(i, luz[1]);
          else [out.px[i], out.nor[i]] = [f.px[i], f.nor[i]];
          continue;
        }
        if (resta < -0.3 || H(x * 1.7 + 3, y * 2.3) > 0.1) continue;
        const [X, Y] = [Math.round(x + S(y * 0.2 + t * 6) * 3), Math.round(y + resta * sobe * 3)];
        if (X > 1 && Y > 1 && X < f.w - 2 && !f.px[Y * f.w + X]) aceso(Y * f.w + X, H(x, y) > 0.5 ? luz[1] : luz[0]);
      }
    return out;
  };

// ---------- 1 → 2: a carne arrebenta a armadura ----------
const FENDA = { fenda: mat(0xff6a30, { glow: true, shadow: 0x8a1408, light: 0xffe6a0 }) };
/** Carne que cresce por baixo das placas: [centro no tronco do Cavaleiro, raio no fim, quando começa (0 a 1)] */
const TUMORES = [
  [[9, -9, 5], [29, 25, 26], 0.05], // a barriga, onde a bocarra vai se abrir
  [[-10, -2, 0], [22, 19, 23], 0.1],
  [[-13, -33, 2], [23, 21, 23], 0], // corcova
  [[9, -39, 11], [15, 13, 15], 0.3], // testa
  [[-6, -33, 21], [14, 13, 12], 0.12],
  [[6, -33, -18], [13, 12, 12], 0.2],
];
/** Placas da armadura empurradas para fora: [tumor, rumo, tamanho] */
const PLACAS = [
  [0, [0.5, 0.35, 0.8], 9],
  [0, [0.9, -0.5, 0.5], 7],
  [1, [-0.4, 0.2, 0.9], 9],
  [2, [-0.6, -0.4, 0.7], 10],
  [2, [-0.1, -0.9, 0.5], 8],
  [2, [-0.9, 0.3, 0.4], 7],
  [3, [0.3, -0.5, 0.8], 7],
  [4, [-0.2, -0.6, 0.8], 8],
];
/** O Cavaleiro em `pose` com a carne inchando (t de 0 a 1) */
function incha(t, pose) {
  const q = knight(pose);
  const { m } = q;
  m.push(rotM(0, KYAW, 0), [KNIGHT.ox, KNIGHT.oy, 0]);
  m.push(rotM(0, pose.twist ?? 0, pose.lean), [pose.hip[0], -46 + pose.hip[1], 0]);
  const carne = TUMORES.map(([c, r, ini]) => ({ c, k: su(ini, 1, t), r: r.map((v) => v * su(ini, 1, t)) })).filter(({ k }) => k > 0.08);
  const racha = preso(m, [0, 0, 0], (p) => (veia(p, 0.075, 23) < 0.006 + t * 0.026 ? 'fenda' : pinta(p)));
  if (carne.length)
    m.part('carne', { k: 4, bump: [0.9, 0.2], paint: racha }, (g) => {
      for (const { c, r } of carne) g.ball(c, r);
      for (let i = 0; i < 22; i++) {
        const { c, r, k } = carne[i % carne.length];
        const [p] = onBall(c, r, [H(i, 1) * 1.8 - 0.8, H(i, 2) * 1.8 - 1, 0.2 + H(i, 3)]);
        g.ball(p, (1.6 + H(i, 4) * 4.4) * k); // caroços
      }
    });
  // olhos que se abrem na carne nova
  [
    [3, [0.8, 0.1, 0.7], 7, 0.5],
    [0, [0.1, -0.7, 0.8], 3.6, 0.6],
    [2, [0.2, -0.3, 1], 4.4, 0.42],
    [4, [0.3, 0.3, 1], 4, 0.55],
  ].forEach(([n, d, raio, ini], i) => {
    const o = carne.find(({ c }) => c === TUMORES[n][0]);
    const abre = su(ini, 1, t);
    if (!o || o.k < 0.4) return;
    const [p, nn] = onBall(o.c, o.r, d);
    eye(m, V.sub(p, V.mul(nn, raio * 0.3)), raio * (0.6 + abre * 0.4), nn, {
      gaze: [S(i * 2 + t * 9), K(i + t * 7) * 0.6, 1],
      open: abre,
      scowl: 10,
      mats: OLHO,
    });
  });
  // a bocarra rasga a barriga
  const boca = su(0.55, 1, t);
  if (boca > 0.05) {
    const o = carne[0];
    const f = o.c[0] + o.r[0] * 0.9;
    m.part('goela', {}, (g) => g.ball([f - 2, -7, 7], [4, 3 + boca * 7, 16]));
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * TAU,
        raiz = [f + 0.5 - Math.abs(K(a)) * 2, -7 + S(a) * (3 + boca * 8), 7 + K(a) * 17];
      fang(m, 'dente', raiz, V.add(raiz, [3, -S(a) * (3 + boca * 5), -K(a) * 3]), 1.6, 'dente2');
    }
  }
  // as placas, montadas na carne que as empurra
  PLACAS.forEach(([n, d, s], i) => {
    const o = carne.find(({ c }) => c === TUMORES[n][0]);
    if (!o || o.k < 0.34) return;
    const [p, nn] = onBall(o.c, o.r, V.norm(d));
    m.push(facing(nn, [H(i, 5) - 0.5, 1, 0]), V.add(p, V.mul(nn, 0.6 + t * 2)));
    m.push(rotM((H(i, 6) - 0.5) * 34 * t, (H(i, 7) - 0.5) * 34 * t, (H(i, 8) - 0.5) * 60 * t), [0, 0, 0]);
    m.part(i % 3 ? 'aco' : 'aco2', { k: 1, bump: [0.2, 0.4], paint: preso(m, [0, 0, 0], chapa) }, (g) =>
      g.ball([0, 0, 0], [s, s * 0.8, 2.6]).box([s, s * 0.5, 0], [s * 0.5, s * 0.4, 6], 0.3, [0, 0, 40], true),
    );
    m.pop();
    m.pop();
  });
  m.pop();
  m.pop();
  return q;
}
const TOMBA = [
  // o golpe o joga para trás; o escudo cai
  {
    lean: -15,
    twist: 8,
    hip: [-7, 6],
    near: [-22, 0, 8],
    far: [9, 0, 0],
    hold: [-26, -42, 26],
    ang: 116,
    plant: 46,
    shield: [16, -44, -28],
    guard: [0.4, 0, -0.9],
    head: -26,
    jaw: 1,
    cape: 0.35,
    sway: 1,
  },
  {
    lean: 15,
    hip: [0, 10],
    near: [-20, 0, 26],
    far: [15, 0, 0],
    hold: [24, -42, 16],
    ang: 80,
    plant: 42,
    shield: [10, -34, -26],
    guard: [0.3, 0.3, -0.9],
    head: 24,
    jaw: 0.5,
    awake: 0.6,
    sway: 2,
  },
];
const preso1 = { ...JOELHO, shield: [14, -24, -26], guard: [0.3, 0.4, -0.9] };
const INCHA = [
  [0, { ...TOMBA[0] }],
  [0, { ...TOMBA[1] }],
  [0.26, { ...preso1, lean: 21, head: 34, jaw: 0.2, awake: 0.4 }],
  [0.44, { ...preso1, lean: 9, head: -26, jaw: 1, awake: 1, sway: 1 }],
  [0.62, { ...preso1, lean: 5, hip: [-3, 16], head: -32, jaw: 1, awake: 1, sway: 2 }],
  [0.8, { ...preso1, lean: 1, hip: [-4, 13], head: -36, jaw: 1, awake: 1, sway: 3 }],
  [0.96, { ...preso1, lean: -3, hip: [-5, 10], head: -40, jaw: 1, awake: 1, sway: 4 }],
];
/** Recém-saída da armadura: agachada, os braços ainda dobrados (0), e já se erguendo (1) */
const nasce = (i) =>
  mass({
    frame: KNIGHT,
    ...[
      {
        lean: 27,
        rise: -13,
        breath: -1.4,
        open: 0.12,
        lids: 0.35,
        tongue: 0,
        sway: 1,
        club: [40, -13, -8],
        bow: -26,
        fist: [14, -12, 40],
        sacs: 0.2,
      },
      { lean: 9, rise: -7, breath: 0.6, open: 0.55, lids: 0.9, tongue: 0.3, sway: 2, club: [60, -44, -16], bow: 4, fist: [-26, -34, 44], sacs: 0.6 },
    ][i],
  });

// ---------- 2 → 3: o Espectro sai da massa, que murcha ----------
const EXPIRA = [
  {
    lean: -8,
    rise: 2,
    breath: 1,
    open: 0.6,
    soul: 0.35,
    lids: 0.8,
    gaze: [0.2, -0.8, 0.8],
    tongue: 0.2,
    club: [60, -40, -14],
    bow: 6,
    fist: [-32, -40, 44],
    sway: 1,
  },
  {
    lean: -27,
    rise: 5,
    breath: 2.4,
    open: 1,
    soul: 0.85,
    lids: 1,
    gaze: [0.2, -1, 0.5],
    tongue: 0,
    club: [46, -30, -16],
    bow: 12,
    fist: [-44, -34, 42],
    sway: 2,
  },
  {
    lean: -31,
    rise: 6,
    breath: 3,
    open: 1,
    soul: 1,
    lids: 1,
    gaze: [0.2, -1, 0.5],
    tongue: 0,
    club: [44, -34, -16],
    bow: 14,
    fist: [-46, -38, 42],
    sway: 3,
  },
];
/** Mais largo que o da Abominação: o espadão e o cotovelo passam da borda quando ela se joga para trás */
const HUSK = { w: 204, h: 172, ox: 102, oy: 164 };
/** Vazia, desaba e murcha: [achatamento, quanto se apaga, pose, quanto sobe para não afundar no chão] */
const MURCHA = [
  [
    [1.03, 0.86, 1],
    0.2,
    { lean: 6, rise: -10, open: 0.7, soul: 0.4, lids: 0.25, tongue: 0.5, club: [64, -13, -6], bow: -12, fist: [-8, -13, 44], sway: 3 },
    1,
  ],
  [
    [1.08, 0.64, 1],
    0.45,
    { lean: 13, rise: -15, breath: -3, open: 0.45, lids: 0, tongue: 0.6, club: [68, -13, -4], bow: -24, fist: [-2, -13, 45], sway: 3 },
    4,
  ],
  [
    [1.12, 0.46, 1],
    0.7,
    { lean: 17, rise: -17, breath: -5, open: 0.3, lids: 0, tongue: 0.7, club: [70, -13, -4], bow: -30, fist: [0, -13, 45], sway: 3 },
    6,
  ],
  [
    [1.13, 0.4, 1],
    0.86,
    { lean: 18, rise: -17, breath: -6, open: 0.25, lids: 0, tongue: 0.7, club: [70, -13, -4], bow: -30, fist: [0, -13, 45], sway: 3 },
    6,
  ],
];
const murcha = ([k, morto, pose, sobe]) => {
  const q = mass({ ...pose, frame: HUSK });
  squash(q.m, k, [HUSK.ox, HUSK.oy]);
  return { ...q, dy: -sobe, after: apaga(morto, 0x3a2c30) };
};

// ---------- 1 → 2: a rainha nasce de dentro do sino ----------
const SINO = { w: 236, h: 164, ox: 118, oy: 154 };
/** Tentáculos que escapam por baixo da beira do sino (t de 0 a 1) */
function escapam(m, t, an) {
  m.push(rotM(0, HYAW, 0), [SINO.ox, SINO.oy, 0]);
  const tela = (v) => mv(rotM(0, -HYAW, 0), v);
  for (let i = 0; i < 8; i++) {
    const q = su(H(i, 1) * 0.4, 0.75 + H(i, 1) * 0.25, t);
    if (q < 0.06) continue;
    tentaculo(m, tela, {
      a: (i / 8) * TAU + 0.5,
      r0: 18,
      alt: 5,
      len: 10 + q * (22 + H(i, 2) * 14),
      raio: 2.4 + q * 4.4,
      onda: an + i * 2,
      curl: 0.9,
      lift: q * 7,
      up: q * 0.24,
    });
  }
  m.pop();
}
/** O sino fechado, tremendo, com as rachaduras acesas */
const trema = ({ racha, tilt, alto = 0, t = 0, an = 0 }) => {
  const q = hermit({ ...FECHADA, frame: SINO, legs: PATAS, an, racha, tilt, bell: [tilt * 0.4, -28 - alto, 0], eyes: 0 });
  if (t) escapam(q.m, t, an);
  return q;
};
/** Ela se ergue com o alto do sino nas costas e a outra metade ainda em volta da cintura */
const desponta = (i) => {
  const pose = [
    { an: 0.6, rise: -15, lean: 32, nod: 26, arms: 0.66, mouth: 0.05, curl: 0.8, handN: [36, -16, 26], handF: [42, -18, -10], up: 0.1 },
    { an: 1.4, rise: -6, lean: 13, nod: 4, arms: 0.86, mouth: 0.5, blow: 0.25, curl: 0.4, handN: [16, -62, 44], handF: [46, -66, -26], up: 0.25 },
  ][i];
  const q = queen({ ...pose, frame: SINO });
  const { m } = q;
  m.push(rotM(0, YAW, 0), [SINO.ox, SINO.oy, 0]);
  m.push(rotM(0, 0, i ? 9 : 2), i ? [2, -36, 0] : [0, -28, 0]);
  sino(m, i ? 0.9 : 1, -58, { racha: 1, parte: 'baixo' });
  m.pop();
  m.pop();
  return q;
};
const RACHA = [
  () =>
    hermit({
      frame: SINO,
      an: 1,
      legs: PATAS,
      out: 0.5,
      rise: 2,
      lean: -16,
      bell: [-22, -52, 0],
      tilt: -56,
      claw: [40, -50, 22],
      aim: -50,
      open: 0.9,
      mouth: 1,
      stalk: 1,
      racha: 0.2,
    }),
  () =>
    hermit({
      frame: SINO,
      an: 2,
      legs: PATAS,
      tuck: 0.4,
      out: 0,
      rise: -6,
      bell: [-10, -42, 0],
      tilt: -24,
      claw: [38, -26, 20],
      aim: 8,
      open: 0.1,
      small: [28, -20, -18],
      stalk: -0.6,
      mouth: 0.6,
      racha: 0.35,
    }),
  () => trema({ racha: 0.5, tilt: 0 }),
  () => trema({ racha: 0.65, tilt: -6, t: 0.3, an: 1 }),
  () => trema({ racha: 0.8, tilt: 6, t: 0.6, an: 2, alto: 2 }),
  () => trema({ racha: 1, tilt: -5, t: 1, an: 3, alto: 5 }),
];

// ---------- 2 → 3: o Lamento sai da rainha ----------
const AFOGA = [
  { an: 1, rise: 3, lean: -10, nod: -16, mouth: 0.8, blow: 0.5, curl: 0.7, handN: [16, -72, 24], handF: [26, -76, -16], up: 0.3 },
  { an: 2, rise: 6, lean: -17, nod: -26, mouth: 1, blow: 0.75, curl: 0.1, handN: [-8, -92, 48], handF: [42, -104, -40], up: 0.55 },
  { an: 3, rise: 7, lean: -19, nod: -28, mouth: 1, blow: 0.8, curl: 0.05, handN: [-10, -96, 48], handF: [44, -108, -40], up: 0.6 },
];
const DESMANCHA = [
  [[1.03, 0.84, 1], 0.2, { an: 3.4, rise: -6, lean: 16, nod: 20, mouth: 0.4, eyes: 0, curl: 0.6, handN: [32, -22, 32], handF: [46, -24, -14] }],
  [
    [1.08, 0.62, 1],
    0.45,
    { an: 3.7, rise: -12, lean: 30, nod: 30, mouth: 0.2, eyes: 0, glow: 0, curl: 0.7, handN: [46, -10, 28], handF: [54, -10, -10] },
  ],
  [[1.13, 0.45, 1], 0.68, { an: 4, rise: -16, lean: 42, nod: 34, mouth: 0.2, eyes: 0, glow: 0, curl: 0.7, handN: [52, -8, 28], handF: [58, -8, -8] }],
  [[1.14, 0.39, 1], 0.84, { an: 4, rise: -17, lean: 45, nod: 34, mouth: 0.2, eyes: 0, glow: 0, curl: 0.7, handN: [52, -8, 28], handF: [58, -8, -8] }],
];
const desmancha = ([k, morto, pose], i) => {
  const q = queen(pose);
  squash(q.m, k, [QUEEN.ox, QUEEN.oy]);
  return { ...q, dy: -Math.max(0, i - 0.5) * 1.6, after: apaga(morto, 0x1e3438) };
};

// ---------- o fim dos fantasmas ----------
const dorE = (i) =>
  ghost({
    an: 1 + i * 2,
    lean: -16 - i * 3,
    jaw: 1,
    rise: 2 + i,
    cast: 0.25 + i * 0.3,
    handN: [-12 - i * 3, -40 - i * 4, 34],
    handF: [16 + i * 3, -48 - i * 3, -34],
  });
const dorL = (i) =>
  bride({
    an: 1 + i * 2,
    lean: -14 - i * 3,
    rise: 2 + i,
    mouth: 1,
    nod: -18,
    cast: 0.2 + i * 0.3,
    handN: [-6 - i * 3, -46 - i * 4, 32],
    handF: [22 + i * 3, -52 - i * 3, -30],
    aim: [-0.3, -1, 0.3],
  });
const ESVAI = [0.2, 0.32, 0.42, 0.51, 0.6, 0.7, 0.82];
/** Dois quadros de dor e o corpo se desfazendo */
const fim = (dor, opts) => [() => dor(0), () => dor(1), ...ESVAI.map((t) => () => ({ ...dor(1), after: esvai(t, opts) }))];

/** Folhas: materiais e quadros na ordem das animações (src/art/anims.ts) */
export const MOLTS = {
  abommolt: {
    mats: { ...KNIGHT_MATS, ...FENDA },
    frames: [
      ...INCHA.map(
        ([t, pose]) =>
          () =>
            incha(t, pose),
      ),
      ...ordem(nasce, (i) => i, 2),
    ],
  },
  abomhusk: { mats: MASS_MATS, frames: [...EXPIRA.map((pose) => () => mass({ ...pose, frame: HUSK })), ...MURCHA.map((q) => () => murcha(q))] },
  abomend: { mats: SPECTER_MATS, frames: fim(dorE, { miolo: [GHOST.ox + 4, 62], luz: [0xf6ecff, 0xb070ff] }) },
  tidemolt: { mats: { ...CARAPACA, ...MARE }, frames: [...RACHA, ...ordem(desponta, (i) => i, 2)] },
  tidehusk: { mats: MARE, frames: [...AFOGA.map((pose) => () => queen(pose)), ...DESMANCHA.map((q, i) => () => desmancha(q, i))] },
  tideend: { mats: LAMENTO, frames: fim(dorL, { miolo: [BRIDE.ox + 2, 78], luz: [0xecfffa, 0x58d8cc] }) },
};
