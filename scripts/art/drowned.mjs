// Os 7 monstros do Ato 2 (Cidade afogada) em volume: Afogado, Caranguejo-sino, Água-viva, Enguia, Craca, Carpideira
// afogada e Pescador abissal. Cada função devolve { w, h, ox, oy, m } de UM quadro: modelo, tamanho e ponto de apoio.
import { V, model, mv, rotM } from './sculpt.mjs';
import { mat } from './develop.mjs';
import { ik } from './limbs.mjs';
import { eye, face, fang, H, hand, K, limb, n3, onBall, ordem, preso, S, TAU, veia, volta } from './anatomy.mjs';
import { afogada, AFOGADO, casco, CASCO, craca, galho, manchada, pinca, sino } from './sea.mjs';

/** Direção na tela → chão do modelo virado `yaw` graus */
const paraTela = (yaw) => (v) => mv(rotM(0, -yaw, 0), v);
/** Passada: [avanço, altura] do pé na fase `a` (metade do tempo empurrando o chão, metade voltando pelo ar) */
const passo = (a, largo, alto) => [K(a) * largo, Math.max(0, -S(a)) * alto];

// ---------- Afogado: marujo inchado, arrastando a bola de ferro que o levou para o fundo ----------
const SAILOR_MATS = {
  ...AFOGADO,
  camisa: mat(0x8d978e, { shadow: 0x1a2240, cool: 0.55, light: 0xe0ecd8 }),
  listra: mat(0x2c4660, { shadow: 0x0c1230 }),
  lodo: mat(0x5c6a48, { shadow: 0x121c30 }),
  calca: mat(0x384654, { shadow: 0x0c1028 }),
  calca2: mat(0x27323e, { shadow: 0x080c20 }),
  ferro: mat(0x5c5a60, { spec: 0.5, gloss: 12, hard: true, shadow: 0x140e22 }),
  ferrugem: mat(0x7a4228, { spec: 0.15, shadow: 0x1e0c1c }),
  alga: mat(0x546c34, { shadow: 0x0c1c28, spec: 0.3 }),
  alga2: mat(0x344c2a, { shadow: 0x081224 }),
};
const SAILOR = { w: 92, h: 72, ox: 46, oy: 66 };
/** `near`/`far` = pés [passo, altura]; mãos a partir do chão; `ball` e `heave` = onde a bola de ferro está (x e altura) */
function sailor({
  an = 0,
  lean = 14,
  twist = 0,
  near = [-4, 0],
  far = [5, 0],
  hip = 0,
  handN,
  handF,
  curl = 0.35,
  nod = 8,
  mouth = 0.35,
  ball = -30,
  heave = 0,
  sway = 0,
}) {
  const m = model();
  m.push(rotM(0, -30, 0), [SAILOR.ox, SAILOR.oy, 0]);
  const P = [0, -22 + hip, 0];
  const R = rotM(0, twist, lean);
  const at = (p) => V.add(mv(R, p), P);
  const perna = ([dx, lift], s) => {
    const quadril = V.add(P, [0, 1, s * 3.4]);
    const { elbow: joelho, hand: tornozelo } = ik(quadril, [dx, -3.2 - lift, s * 4.4], 10.4, 10, [1, 0, s * 0.2]);
    const barra = V.mix(joelho, tornozelo, 0.34);
    m.part('calca', { k: 1.2, bump: [0.35, 0.5], paint: preso(m, joelho, (p) => (n3(p, 0.3, 4) > 0.6 ? 'calca2' : null)) }, (g) => {
      g.cone(quadril, joelho, 4.4, 3.4).cone(joelho, barra, 3.4, 3.4);
      for (let i = 0; i < 5; i++) g.cone(barra, V.add(barra, [K(i * 1.26) * 2.6, 2.6 + H(i, 3) * 2, S(i * 1.26) * 2.6]), 1.6, 0.4); // barra rasgada
    });
    m.part('pele', { k: 0.8, paint: preso(m, tornozelo, manchada) }, (g) =>
      g
        .cone(barra, tornozelo, 2.4, 2)
        .ball(V.add(tornozelo, [2, 1.6, 0]), [3.8, 1.7, 2.3])
        .ball(V.add(tornozelo, [-0.6, 0.8, 0]), [2, 2, 2]),
    );
    return tornozelo;
  };
  perna(far, -1);
  const pe = perna(near, 1);
  // grilhão, corrente e bola de ferro
  m.part('ferro', {}, (g) => g.ring(V.add(pe, [0, -1.4, 0]), [0.1, 1, 0], 2.5, 0.9));
  const bola = [ball, -5 - heave, 9];
  const elos = Array.from({ length: 10 }, (_, i) => {
    const t = (i + 0.5) / 10;
    return V.add(V.mix(V.add(pe, [-2.4, -1, 0]), V.add(bola, [5, 1, 0]), t), [0, Math.min(0, S(t * Math.PI) * 3) + S(t * Math.PI) * 2.2, 0]);
  });
  elos.forEach((p, i) =>
    m.part(i % 3 ? 'ferro' : 'ferrugem', {}, (g) => g.ring([p[0], Math.min(-1.2, p[1]), p[2]], i % 2 ? [0, 1, 0.3] : [0.1, 0.2, 1], 1.25, 0.55)),
  );
  m.part('ferro', { bump: [0.3, 0.4], paint: preso(m, bola, (p) => (n3(p, 0.35, 5) > 0.55 ? 'ferrugem' : null)) }, (g) =>
    g.ball(bola, 5.2).ring(V.add(bola, [4.6, -0.6, 0]), [0.2, 0, 1], 1.7, 0.7),
  );
  craca(m, V.add(bola, [-1.6, -3.6, 3]), [-0.3, -0.8, 0.6], 1.5);

  m.push(R, P);
  // barriga inchada sob a camisa listrada
  const L = m.local();
  m.part(
    'camisa',
    {
      k: 2.6,
      bump: [0.35, 0.4],
      paint: (p) => {
        const q = L(p);
        return n3(q, 0.22, 9) > 0.64 ? 'lodo' : S(q[1] * 1.55 + q[0] * 0.12) > 0.25 ? 'listra' : null;
      },
    },
    (g) => g.ball([1.6, -5, 0], [7.4, 6.6, 7.2]).ball([0, -12, 0], [6.4, 6, 7]).ball([-1.6, -15.4, 0], [5, 3.6, 7.4]),
  );
  m.part('pele', { k: 1, paint: preso(m, [0, 0, 0], manchada) }, (g) => g.ball([5.6, -2.6, 2.4], [3.8, 3, 4])); // a camisa não fecha mais
  m.part('calca2', {}, (g) => g.ring([0, -0.4, 0], [0.1, 1, 0], 6.4, 1));
  for (let i = 0; i < 5; i++) {
    const [p, n] = onBall([0, -11, 0], [6.6, 6.6, 7.2], [H(i, 21) * 1.6 - 1.2, H(i, 22) - 0.7, 0.4 + H(i, 23)]);
    craca(m, p, n, 1 + H(i, 24) * 0.7);
  }
  for (let i = 0; i < 4; i++)
    m.part(i % 2 ? 'alga' : 'alga2', { k: 0.3 }, (g) =>
      limb(
        g,
        [
          [-3 + i, -18.6, 3 - i * 2],
          [3 + i * 0.8, -14, 7 - i * 1.4],
          [2 + i + S(sway + i) * 0.8, -5 + i, 7.6 - i],
          [1 + i + S(sway + i + 1) * 1.6, 1 + H(i, 5) * 4, 7 - i],
        ],
        [1.1, 0.4],
        7,
      ),
    ); // alga no ombro
  // cabeça caída, boné mole e cabelo de alga
  m.push(rotM(0, -16, nod - lean * 0.5), [2.4, -20.6, 0]);
  afogada(m, { E: 0.55, mouth });
  m.part('listra', { k: 0.8, bump: [0.2, 0.5] }, (g) => g.ball([-0.8, -8.6, 0], [5, 1.9, 4.8]).ball([-3, -9.4, 1.4], [3.4, 1.5, 3.2]));
  m.part('camisa', {}, (g) => g.ring([-0.2, -7.2, 0], [0.24, 1, 0], 4.7, 0.8));
  for (let i = 0; i < 9; i++) {
    const a = 1.2 + (i / 8) * 3.9;
    m.part(i % 3 ? 'alga2' : 'alga', { k: 0.3 }, (g) =>
      limb(
        g,
        [
          [K(a) * 4.4 - 0.6, -6.4, S(a) * 4.4],
          [K(a) * 5.6 - 0.8, -1, S(a) * 5.4],
          [K(a) * 5.6 - 1 + S(sway + i) * 1.2, 4 + H(i, 6) * 4, S(a) * 5.4],
        ],
        [1.2, 0.35],
        6,
      ),
    );
  }
  m.pop();
  m.pop();
  const braco = (s, alvo, polo) => {
    const ombro = at([-1, -15.4, s * 7.4]);
    const { elbow, hand: pulso } = ik(ombro, alvo, 10.6, 10.8, polo);
    m.part('camisa', { k: 0.8, bump: [0.3, 0.5], paint: preso(m, ombro, (p) => (S(p[1] * 1.55 + p[0]) > 0.25 ? 'listra' : null)) }, (g) =>
      g.cone(ombro, V.mix(ombro, elbow, 0.86), 3.3, 2.9),
    );
    m.part('pele', { k: 0.8, bump: [0.2, 0.5], paint: preso(m, elbow, manchada) }, (g) =>
      g
        .cone(V.mix(ombro, elbow, 0.8), elbow, 2.3, 2.1)
        .cone(elbow, V.mix(elbow, pulso, 0.5), 2.2, 2.7)
        .cone(V.mix(elbow, pulso, 0.5), pulso, 2.7, 2),
    );
    const u = V.norm(V.sub(pulso, elbow));
    hand(m, 'pele', pulso, V.add(u, [0, 0.1, 0]), [0.2, 0.3, s], { size: 1.65, curl, nail: 'garra', claw: 0.8, fingers: 4, spread: 0.7 });
    m.part('pele', { k: 0.3 }, (g) => g.cone(V.add(pulso, V.mul(u, 1.4)), V.add(pulso, V.add(V.mul(u, 4.4), [0, -2.4, 0])), 1, 0.7));
  };
  braco(-1, handF, [-0.5, 0.9, -0.5]);
  braco(1, handN, [-0.6, 0.8, 0.6]);
  m.pop();
  return { ...SAILOR, m };
}
const AFOGADO_POSES = {
  walk(f) {
    const a = f * TAU;
    return {
      lean: 15 + S(a * 2) * 2,
      twist: K(a) * 8,
      hip: -Math.abs(S(a)) * 1.4,
      near: passo(a, 9, 2.6),
      far: passo(a + Math.PI, 9.5, 4.6),
      handN: [12 - K(a) * 4, -23 + S(a * 2), 11],
      handF: [19 + K(a) * 4, -28 - S(a * 2), -6],
      nod: 10 + S(a) * 7,
      mouth: 0.35 + S(a) * 0.1,
      ball: -29 + S(a + 0.6) * 2.4,
      sway: a,
    };
  },
  idle(f) {
    const r = S(f * TAU);
    return { lean: 14 + r * 1.6, twist: r * 4, handN: [9 + r, -17, 11], handF: [14 + r, -19, -7], nod: 14 + r * 4, mouth: 0.3, sway: f * TAU };
  },
  /** Ergue os braços para trás antes do bote */
  windup: () => ({
    lean: -7,
    twist: -10,
    hip: 0.4,
    near: [-7, 0],
    far: [6, 0],
    handN: [-9, -51, 12],
    handF: [10, -53, -8],
    curl: 0.1,
    nod: -10,
    mouth: 0.9,
    sway: 1,
  }),
  grab: (i) => ({
    lean: 30 - i * 3,
    twist: 6,
    hip: 2.4,
    near: [-10, 0],
    far: [11, 0],
    handN: [27 - i * 3, -27 + i, 6],
    handF: [30 - i * 3, -30 + i, -5],
    curl: 0.2 + i * 0.6,
    nod: -12,
    mouth: 1 - i * 0.2,
    ball: -31,
    sway: 2 + i,
  }),
  /** No ar (e nadando), com a bola de ferro pendurada */
  leap: () => ({
    lean: 20,
    twist: 8,
    hip: -3,
    near: [9, 9],
    far: [-10, 5],
    handN: [18, -38, 9],
    handF: [21, -45, -6],
    curl: 0.15,
    nod: -14,
    mouth: 0.7,
    ball: -24,
    heave: 1,
    sway: 3,
  }),
  daze: () => ({ lean: 36, twist: -6, hip: 4, near: [-7, 0], far: [8, 0], handN: [12, -9, 11], handF: [17, -12, -7], nod: 40, mouth: 0.9, sway: 4 }),
};

// ---------- Caranguejo-sino: um sino de navio que anda ----------
const CRAB_MATS = { ...AFOGADO, ...CASCO };
const CRAB = { w: 108, h: 64, ox: 54, oy: 59 };
/** `tilt` = quanto o sino tomba para trás; `lift` = altura; `out` = quanto o caranguejo sai (0 só os olhos na fresta) */
function bellcrab({ an = 0, tilt = 0, lift = 0, back = 0, out = 0, step = 0, claws = null, aim = -20, open = 0.4 }) {
  const m = model();
  m.push(rotM(0, -26, 0), [CRAB.ox, CRAB.oy, 0]);
  const tela = paraTela(-26);
  const C = [2 + out * 9, -8 - out * 2.4, 0];
  for (let i = 0; i < 6; i++) {
    const s = i < 3 ? -1 : 1,
      j = i % 3;
    const [dx, up] = step ? passo(an + (j + (s > 0 ? 1 : 0)) * Math.PI + j * 0.4, 6.5, 3.6) : [0, 0];
    const raiz = V.add(C, [4 - j * 5, 1, s * 6]);
    const pe = [C[0] + [15, 1, -12][j] + (s < 0 ? 2 : 0) + dx, -0.8 - up, s * 13];
    const joelho = V.add(V.mix(raiz, pe, 0.5), [(1 - j) * 2, -5.4 - up * 0.4, s * 2]);
    m.part('casca', { k: 0.4, bump: [0.2, 0.6], paint: preso(m, joelho, casco) }, (g) =>
      g.cone(raiz, joelho, 1.7, 1.9).cone(joelho, V.mix(joelho, pe, 0.6), 1.7, 1.1),
    );
    m.part('ponta', {}, (g) => g.cone(V.mix(joelho, pe, 0.55), pe, 1.05, 0.3));
  }
  m.push(rotM(0, 0, -out * 6), C);
  m.part('casca', { k: 1.4, bump: [0.4, 0.4], paint: preso(m, [0, 0, 0], casco) }, (g) => {
    g.ball([0, 0, 0], [9.4, 5.4, 8.6]).ball([4, -1, 0], [6, 4.8, 7]);
    for (let i = 0; i < 8; i++) g.ball(onBall([0, 0, 0], [9.4, 5.4, 8.6], [H(i, 1) * 2 - 0.6, -0.8, H(i, 2) * 2 - 0.8])[0], 1);
  });
  m.part('ventre', { k: 0.8 }, (g) => g.ball([0, 3, 0], [7, 3.4, 6.6]));
  for (let i = 0; i < 4; i++)
    m.part(i % 2 ? 'casca3' : 'casca2', {}, (g) =>
      limb(
        g,
        [
          [8, 2, (i - 1.5) * 2],
          [11, 3, (i - 1.5) * 2.2],
          [10.4 + S(an * 2 + i) * 0.7, 6, (i - 1.5) * 2.2],
        ],
        [0.9, 0.35],
        4,
      ),
    );
  for (const s of [-1, 1]) {
    const p = [11 + S(an + s) * 0.5, 0.4 - out * 9.4 - (s < 0 ? out * 1.4 : 0), s * 5.2];
    m.part('casca3', {}, (g) => g.cone([6, -2, s * 3.6], p, 1.1, 0.8));
    m.part('casca2', {}, (g) => g.ball(V.add(p, [-0.5, 0.3, -0.2]), 1.7));
    m.part('luz', {}, (g) => g.ball(V.add(p, [0.7, 0, 0.7]), 1.05));
    if (out > 0.4)
      m.part('casca2', {}, (g) =>
        limb(
          g,
          [
            [8, -2, s * 2],
            [14, -7, s * 3],
            [18 + S(an + s) * 1.4, -5, s * 5],
          ],
          [0.5, 0.25],
          6,
        ),
      );
  }
  m.pop();
  if (claws) {
    const braco = (s, alvo) => {
      const ombro = V.add(C, [6, 0, s * 6]);
      const { elbow, hand: pulso } = ik(ombro, alvo, 8.4, 8.4, [0, s > 0 ? 0.7 : -1, s * 0.8]);
      m.part('casca', { k: 0.6, bump: [0.2, 0.5], paint: preso(m, elbow, casco) }, (g) =>
        g.cone(ombro, elbow, 1.9, 2.5).cone(elbow, pulso, 2.4, 2.2),
      );
      return pulso;
    };
    const a = (aim * Math.PI) / 180;
    pinca(m, tela, braco(-1, claws[1]), [K(a), S(a) * 0.7, 0], { rolo: 10, T: 0.42, abre: open, sujo: 30 });
    pinca(m, tela, braco(1, claws[0]), [K(a), S(a), 0.05], { rolo: -8, T: 0.52, abre: open });
  }
  m.push(rotM(0, 0, tilt), [-back, -20.6 - lift, 0]);
  sino(m, 0.5);
  craca(m, [-3, -9, 9], [-0.3, -0.4, 1], 1.5);
  craca(m, [5, 1, 10], [0.4, 0, 1], 1.2);
  galho(m, [-6, -14, 2], [-0.6, -1, 0.2], 4.4, 0.9, 611, 1);
  m.pop();
  for (let i = 0; i < 5; i++) {
    const p = V.add([-back, -20.6 - lift, 0], mv(rotM(0, 0, tilt), [K(0.9 + i * 0.5) * 15, 11.6, S(0.9 + i * 0.5) * 15]));
    if (p[1] < -4)
      m.part(i % 2 ? 'alga' : 'alga2', {}, (g) =>
        limb(g, [p, V.add(p, [S(an + i) * 0.8, 3, 0.6]), V.add(p, [S(an + i + 1) * 1.6, Math.min(7, -p[1] - 1), 0.6])], [1, 0.35], 4),
      );
  }
  m.pop();
  return { ...CRAB, m };
}
const SINO_POSES = {
  walk(f) {
    const a = f * TAU;
    return { an: a, step: 1, lift: 1 + Math.abs(S(a * 2)) * 1.4, tilt: S(a) * 5 - 3 };
  },
  /** Fechado e parado: a boca do sino quase encosta no chão */
  shut: (f) => ({ an: f * TAU, lift: -4 + S(f * TAU) * 0.5, tilt: S(f * TAU) * 1.2 }),
  open: (i) =>
    i
      ? {
          an: 1,
          tilt: -46,
          lift: 9,
          back: 9,
          out: 0.9,
          claws: [
            [14, -30, 10],
            [21, -32, -9],
          ],
          aim: -78,
          open: 1,
        }
      : {
          an: 0,
          tilt: -20,
          lift: 4,
          back: 3,
          out: 0.4,
          claws: [
            [16, -20, 10],
            [20, -22, -9],
          ],
          aim: -50,
          open: 0.5,
        },
  snap: (i) => ({
    an: 2 + i,
    tilt: -50 + i * 4,
    lift: 8,
    back: 9,
    out: 1,
    claws: [
      [27 - i * 4, -15, 8],
      [30 - i * 4, -18, -8],
    ],
    aim: -2,
    open: i ? 0.05 : 0.5,
  }),
  /** Exposto depois do bote: ofegante, pinças baixas */
  bare(f) {
    const r = S(f * TAU);
    return {
      an: f * TAU,
      tilt: -47 + r * 1.6,
      lift: 8 + r * 0.5,
      back: 9,
      out: 0.9,
      claws: [
        [19 + r, -11 + r * 1.2, 11],
        [25, -13 - r, -9],
      ],
      aim: 14 + r * 4,
      open: 0.3 + r * 0.16,
    };
  },
};

// ---------- Água-viva: sino de gelatina com uma caveira dentro ----------
const JELLY_MATS = {
  gel: mat(0x6b55ae, { shadow: 0x140a3c, light: 0xf0d8ff, spec: 0.9, gloss: 14, cool: 0.5 }),
  gel2: mat(0x231a52, { shadow: 0x0a0624 }),
  gel3: mat(0x9c78cc, { shadow: 0x241458, light: 0xffe6ff, spec: 0.5 }),
  veio: mat(0x58d8d0, { glow: true, shadow: 0x146078, light: 0xeafffc }),
  carga: mat(0xb8fff4, { glow: true, shadow: 0x2aa8b0, light: 0xffffff }),
  osso: mat(0xa49cc4, { shadow: 0x2a1c5c, cool: 0.6 }),
  breu: mat(0x0c0620),
  dente: mat(0xd0c8e4, { shadow: 0x2a1c5c }),
};
const JELLY = { w: 72, h: 78, ox: 36, oy: 40 };
/** Caveira que a água-viva digere: `giro` em graus; acende por dentro quando ela carrega */
function caveira(m, c, giro, lit) {
  m.push(rotM(-6, 16, giro), c);
  m.part('osso', { k: 0.9, bump: [0.15, 0.6] }, (g) =>
    g
      .ball([0, -1.4, 0], [5.6, 5, 5])
      .ball([0, 2.8, 1.2], [3.5, 2.4, 3.2])
      .ball([-2.2, -0.2, 5], [1.7, 1.7, 2.6], undefined, true)
      .ball([2.2, -0.2, 5], [1.7, 1.7, 2.6], undefined, true)
      .ball([0, 2, 5], [0.7, 1.1, 1.6], undefined, true),
  );
  for (const s of [-1, 1]) m.part(lit > 0.5 ? 'carga' : 'breu', {}, (g) => g.ball([s * 2.2, -0.2, 3], [1.5, 1.5, 1.3]));
  for (let i = 0; i < 4; i++) m.part('breu', {}, (g) => g.cone([-1.8 + i * 1.2, 4, 4], [-1.8 + i * 1.2, 5, 3.8], 0.28));
  m.pop();
}
/** `c` = contração do sino (-1 a 1); `lit` = 0 apagada, 1 carregada */
function jelly({ an = 0, c = 0, lit = 0, seed = 0 }) {
  const m = model();
  m.push(rotM(6, 0, 0), [JELLY.ox, JELLY.oy, 0]);
  const rx = 15.4 + c * 1.9,
    ry = 12 - c * 1.6,
    cy = -17 - c;
  const vivo = lit > 0.5 ? 'carga' : 'veio';
  // braços da boca: panos franzidos no meio
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.5,
      f = an + i * 1.3;
    m.part(i % 2 ? 'gel3' : 'gel', { k: 0.8, bump: [0.7, 0.5] }, (g) =>
      limb(
        g,
        [
          [K(a) * 3, cy + 4, S(a) * 3],
          [K(a) * 5 + S(f) * 1.5, 0 - c, S(a) * 5],
          [K(a) * 4 + S(f + 1.2) * 3, 11 - c * 2, S(a) * 4],
          [K(a) * 6 + S(f + 2.2) * 4.4, 21 - c * 3, S(a) * 3],
        ],
        (t) => 2.8 - 2.3 * t + S(t * 30) * 0.4,
        11,
      ),
    );
  }
  // fios que queimam, da beira do sino
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU,
      f = an + i * 1.9,
      l = 24 + H(i, 1) * 12;
    const p = (t) => [K(a) * rx * (0.94 - t * 0.2) + S(f + t * 4) * 3.4 * t, cy + 5 + l * t - c * 3 * t, S(a) * rx * 0.94];
    m.part(i % 3 ? vivo : 'gel3', {}, (g) => {
      for (let j = 0; j < 8; j++) g.cone(p(j / 8), p((j + 1) / 8), 0.62 - j * 0.04, 0.58 - j * 0.04);
    });
    if (lit > 0.5) for (const t of [0.35, 0.7, 1]) m.spot(p(t), 0xffffff, { w: (i + seed) % 3 === 0 ? 2 : 1 });
  }
  // sino: casca de gelatina com a frente aberta para o miolo escuro
  m.part('gel', { k: 1.2, bump: [0.3, 0.3] }, (g) => {
    g.ball([0, cy, 0], [rx, ry, rx])
      .box([0, cy + 15.6, 0], [30, 12, 30], 0.6, undefined, true)
      .ball([0.6, cy + 1, rx], [rx * 0.74, ry * 0.74, rx * 0.86], undefined, true);
  });
  m.part('gel2', {}, (g) => g.ball([0, cy + 0.6, -rx * 0.3], [rx * 0.86, ry * 0.8, rx * 0.6]));
  m.part('gel3', { k: 0.8, bump: [0.3, 0.6] }, (g) => {
    for (let i = 0; i < 22; i++) g.ball([K((i / 22) * TAU) * rx, cy + 4 + S(i * 2.1 + an) * 0.9, S((i / 22) * TAU) * rx], 1.7);
  }); // babado
  // a caveira que ela digere
  caveira(m, [0.8, cy - 1.7 + c * 0.5, rx * 0.5], S(an) * 7, lit);
  // veios acesos no casco
  for (let i = 0; i < 9; i++) {
    const a = -0.5 + (i / 8) * (Math.PI + 1);
    const q = (t) => {
      const v = -1.5 + t * 1.7;
      return [K(a) * K(v) * rx * 1.005, cy + S(v) * ry * 1.005, S(a) * K(v) * rx * 1.005];
    };
    if (Math.abs(K(a)) > 0.62)
      m.part(vivo, {}, (g) => {
        for (let j = 0; j < 6; j++) g.cone(q(j / 6), q((j + 1) / 6), 0.6);
      });
  }
  m.spot([-rx * 0.42, cy - ry * 0.62, rx * 0.7], 0xffffff, { w: 3, h: 1 });
  m.spot([-rx * 0.6, cy - ry * 0.42, rx * 0.7], 0xf4e6ff, { w: 1, h: 2 });
  if (lit > 0.5)
    for (let i = 0; i < 14; i++) {
      const a = H(i + seed * 20, 5) * TAU,
        r = rx + 3 + H(i + seed * 20, 6) * 9;
      m.spot([K(a) * r, cy + 2 + S(a) * r * 0.8, 12], i % 3 ? 0x8ff6e8 : 0xffffff, { w: i % 4 ? 1 : 2 });
    }
  m.pop();
  return { ...JELLY, m };
}

// ---------- Enguia: mora numa manilha quebrada; o corpo e a cabeça saem em separado ----------
const EEL_MATS = {
  ...AFOGADO,
  couro: mat(0x3c5248, { shadow: 0x0a1024, spec: 0.7, gloss: 12, light: 0xd0f0d0 }),
  couro2: mat(0x24362f, { shadow: 0x060a1c, spec: 0.6 }),
  couro3: mat(0x74844e, { shadow: 0x14202c, spec: 0.5 }),
  barriga: mat(0xa89a6e, { shadow: 0x2c2032, spec: 0.5 }),
  barbatana: mat(0x7c2c30, { shadow: 0x240818, spec: 0.3 }),
  barro: mat(0x8a5a40, { shadow: 0x24102a, spec: 0.12 }),
  barro2: mat(0x643e34, { shadow: 0x1c0c24 }),
  limo: mat(0x4c6440, { shadow: 0x0c1c2c }),
  olho: mat(0xffd24a, { glow: true, shadow: 0x9a4a10, light: 0xfff6c0 }),
};
const EEL = { w: 80, h: 44, ox: 40, oy: 34 };
const escama = (p) => (n3(p, 0.26, 7) * 0.7 + n3(p, 0.9, 3) * 0.3 > 0.58 ? 'couro2' : n3(p, 0.2, 15) > 0.66 ? 'couro3' : null);
/** Manilha de barro deitada, aberta nos dois lados e com um rombo no meio; `peek` = os olhos dela lá dentro (0 = vazia) */
function toca({ an = 0, peek = 1, look = 0 }) {
  const m = model();
  m.push(rotM(0, -14, 0), [EEL.ox, EEL.oy, 0]);
  const suja = preso(m, [0, 0, 0], (p) =>
    veia(p, 0.16, 5) < 0.02 ? 'barro2' : n3(p, 0.17, 3) > 0.6 ? 'limo' : n3(p, 0.3, 11) > 0.62 ? 'barro2' : null,
  );
  m.part('breu', {}, (g) => g.cyl([-19, -9, -4], [19, -9, -4], 6.4, 0.4));
  m.part('barro', { bump: [0.4, 0.3], paint: suja }, (g) =>
    g
      .cyl([-20, -9.6, 0], [20, -9.6, 0], 9.8, 0.8)
      .ring([-19.4, -9.6, 0], [1, 0, 0], 9.8, 1.7)
      .ring([19.4, -9.6, 0], [1, 0, 0], 9.8, 1.7)
      .cyl([-30, -9.4, 0], [30, -9.4, 0], 7.4, 0.4, true)
      .ball([1, -11, 10], [9.4, 5.6, 7], [0, 0, 8], true)
      .ball([7.4, -14, 9], [4, 3.6, 5], undefined, true),
  );
  for (const [x, z, r] of [
    [-22, 6, 3.4],
    [-15, 10, 2.6],
    [15, 10, 3],
    [23, 7, 3.8],
    [19, 11, 2.2],
    [-25, 9, 2],
  ])
    m.part('barro2', { k: 0.8, bump: [0.6, 0.4], paint: suja }, (g) => g.ball([x, -r * 0.6, z], [r * 1.2, r, r]));
  for (const [x, a, r] of [
    [-12, -0.9, 1.8],
    [-8, -1.5, 1.4],
    [13, -1.2, 2],
    [16.6, -0.5, 1.4],
  ])
    craca(m, [x, -9.6 + S(a) * 9.8, K(a) * 9.8], [0, S(a), K(a)], r);
  galho(m, [-15, -18.6, 1], [-0.4, -1, 0.1], 6, 1.2, 701, 2);
  for (const [i, x, y] of [
    [0, -14, -7],
    [1, -9.4, -11],
    [2, 9.6, -12.6],
    [3, 14, -6],
  ])
    m.part('limo', {}, (g) =>
      limb(
        g,
        [
          [x, -18.6, 5],
          [x + S(an + i) * 0.6, -14.6, 9.4],
          [x + 0.6 + S(an + i) * 1.2, y, 10.4],
        ],
        [1.1, 0.4],
        5,
      ),
    );
  if (peek) {
    const x = look * 2.4;
    m.part('couro2', { k: 1, paint: preso(m, [0, 0, 0], escama) }, (g) => g.ball([x, -9.4, 0.6], [6.4, 4, 4.4]));
    for (const s of [-1, 1]) {
      if (peek > 0.5) m.part('olho', {}, (g) => g.ball([x + s * 3, -11.2, 4.2], 1.1).ball([x + s * 3.9, -11.8, 3.8], 0.8));
    }
    for (let i = 0; i < 6; i++) fang(m, 'dente', [x - 3.4 + i * 1.36, -8.4, 4.4], [x - 3.4 + i * 1.36, -6.2 + (i % 2) * 0.9, 4.8], 0.5);
  }
  m.pop();
  return { ...EEL, m };
}
/** Cabeça virada para a direita, centrada na área de acerto (22 × 14 acima dos pés); `jaw` = boca aberta */
function eelHead({ jaw = 1, an = 0 }) {
  const m = model();
  m.push(rotM(0, -24, 0), [EEL.ox, EEL.oy, 0]);
  m.push(rotM(0, 0, -jaw * 7), [-4, -7, 0]);
  const pele = preso(m, [0, 0, 0], escama);
  m.part('couro', { k: 2, bump: [0.2, 0.5], paint: pele }, (g) =>
    g
      .cone([-10, 0, 0], [0, -0.6, 0], 6, 6.4)
      .ball([5, -1.6, 0], [7.6, 5, 5.2])
      .ball([12, -1.8 - jaw, 0], [5.4, 2.8, 3.8])
      .ball([13, 3 + jaw * 1.6, 0], [10, 1.2 + jaw * 3.6, 7], undefined, true),
  );
  m.part('goela', {}, (g) => g.ball([5, 2 + jaw, 0], [6.4, 2 + jaw * 2, 4]));
  m.push(rotM(0, 0, jaw * 34), [0, 2.4, 0]);
  m.part('couro', { k: 1.4, bump: [0.2, 0.5], paint: pele }, (g) => g.cone([0, 1.2, 0], [13, 1.6, 0], 3.4, 2));
  m.part('barriga', { k: 1 }, (g) => g.cone([0, 3, 0], [11, 2.8, 0], 2.4, 1.3));
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1]) fang(m, 'dente', [4 + i * 1.8, 0, s * (2.6 - i * 0.3)], [4.6 + i * 1.8, -3.4 + (i % 2) * 1.2, s * (2.7 - i * 0.3)], 0.6);
  m.pop();
  for (let i = 0; i < 7; i++)
    for (const s of [-1, 1])
      fang(
        m,
        'dente',
        [5 + i * 1.7, 0.4 - jaw * 0.6, s * (3.4 - i * 0.36)],
        [5.6 + i * 1.7, 3.8 + (i % 2) * 1.6 - jaw * 0.6, s * (3.5 - i * 0.36)],
        0.62,
      );
  for (const s of [-1, 1]) {
    m.part('olho', {}, (g) => g.ball([8, -4.4 - jaw * 0.5, s * 3.6], 1.5));
    m.part('breu', {}, (g) => g.ball([9, -4.4 - jaw * 0.5, s * 4.6], [0.5, 1.2, 0.5]));
    for (let i = 0; i < 3; i++) m.part('breu', {}, (g) => g.cone([-3 - i * 1.8, -1.6, s * 5.9], [-3.6 - i * 1.8, 2, s * 6], 0.45));
  }
  for (let i = 0; i < 6; i++)
    m.part('barbatana', { k: 0.4 }, (g) =>
      g.cone([-11 + i * 2.4, -4.8, 0], [-14 + i * 2.2 - jaw, -9.6 - S(i * 0.7) * 2 + S(an + i) * 0.6, 0], 1.3, 0.4),
    );
  m.pop();
  m.pop();
  return { ...EEL, m };
}
/** Corpo esticado, do buraco (esquerda) ao pescoço: o jogo o desenha em fatias que ondulam */
export const EEL_BODY = { w: 268, h: 30, ox: 134, oy: 17 };
function eelBody() {
  const m = model();
  m.push(rotM(0, 0, 0), [EEL_BODY.ox, EEL_BODY.oy, 0]);
  m.part('couro', { k: 0.4, bump: [0.25, 0.5], paint: (p) => (p[1] > EEL_BODY.oy + 3.4 ? 'barriga' : escama(p)) }, (g) => {
    for (let i = 0; i < 25; i++) g.cone([-126 + i * 10, 0, 0], [-116 + i * 10, 0, 0], 5.6 + S(i * 1.7) * 0.25, 5.6 + S((i + 1) * 1.7) * 0.25);
  });
  m.part('barbatana', { k: 0.5, bump: [0.3, 0.6] }, (g) => {
    for (let i = 0; i < 62; i++) g.cone([-123 + i * 4, -4.6, 0], [-126 + i * 4, -9.2 - S(i * 1.3) * 1.2, 0], 1.5, 0.5);
  });
  m.pop();
  return { ...EEL_BODY, m };
}

// ---------- Craca gigante: torreta de casco com espinhos ----------
const BARNACLE_MATS = {
  ...AFOGADO,
  placa: mat(0x857e6e, { shadow: 0x1c1636, cool: 0.55, spec: 0.1, light: 0xe8e0c4 }),
  placa2: mat(0x544e4a, { shadow: 0x14102c }),
  placa3: mat(0x7e8c74, { shadow: 0x162038 }),
  carne: mat(0xb0524a, { shadow: 0x300a24, spec: 0.5, gloss: 9 }),
  pluma: mat(0x7c2c4c, { shadow: 0x20081e, spec: 0.3, light: 0xffb8c8 }),
  alga: mat(0x4a6638, { shadow: 0x0c1c28 }),
};
const BARNACLE = { w: 80, h: 64, ox: 40, oy: 58 };
const estria = (o, m) =>
  preso(m, o, (p) => (S(Math.atan2(p[2], p[0]) * 22 + n3(p, 0.2, 3) * 3) > 0.62 ? 'placa2' : n3(p, 0.22, 8) > 0.63 ? 'placa3' : null));
/** Cone de placas em `o`, altura `h`, raio `r`; devolve o centro da boca */
function vulcao(m, o, h, r, aberto, seed) {
  const topo = V.add(o, [0, -h, 0]);
  const tinta = estria(o, m);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + seed;
    m.part('placa', { k: r * 0.1, bump: [r * 0.035, 0.4], paint: tinta }, (g) =>
      g.cone(
        V.add(o, [K(a) * r * 0.72, -r * 0.4, S(a) * r * 0.72]),
        V.add(topo, [K(a) * r * (0.44 + aberto * 0.05), H(i, seed * 9) * r * 0.16, S(a) * r * 0.44]),
        r * 0.42,
        r * 0.19,
      ),
    );
  }
  m.part('breu', {}, (g) => g.ball(V.add(topo, [0, r * 0.3, 0]), [r * 0.46, r * 0.46, r * 0.46]));
  return topo;
}
/** `open` = 0 fechada, 1 aberta; `glow` = miolo aceso; `kick` = coice depois do disparo */
function barnacle({ an = 0, open = 0, glow = 0, kick = 0 }) {
  const m = model();
  m.push(rotM(4, 0, 0), [BARNACLE.ox, BARNACLE.oy - 0.8, 0]);
  for (const [x, z, h, r, s] of [
    [-14, 3, 9, 6.4, 1],
    [14.6, 4, 7.4, 5.4, 2],
    [-9, 12, 5.4, 4.4, 3],
    [9, 12, 4.6, 3.8, 4],
    [-19.4, 8, 4, 3.4, 5],
    [19.6, 9, 3.6, 3, 6],
  ]) {
    const b = vulcao(m, [x, 0, z], h, r, 0, s);
    for (const t of [-1, 1])
      m.part('placa2', {}, (g) => g.cone(V.add(b, [t * r * 0.24, 0.6, 0]), V.add(b, [t * r * 0.06, -r * 0.2, 0]), r * 0.2, r * 0.08));
  }
  const y = -17 + kick * 2.4;
  const b = vulcao(m, [0, 0, 0], -y, 12.6 + open * 0.8, open, 0.3);
  // bico: quatro placas que fecham a boca
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.6;
    const giro = 0.25 + open * 1.25;
    const raiz = V.add(b, [K(a) * 4.6, 0.6, S(a) * 4.6]);
    m.part('osso', { k: 0.5, bump: [0.2, 0.6] }, (g) =>
      g.cone(raiz, V.add(raiz, [K(a) * (-3.6 + giro * 5.4), -7.4 + open * 2.6, S(a) * (-3.6 + giro * 5.4)]), 2.6, 0.8),
    );
  }
  if (open > 0.05) {
    m.part('carne', { k: 1, bump: [0.3, 0.6] }, (g) => {
      for (let i = 0; i < 10; i++) g.ball(V.add(b, [K((i / 10) * TAU) * 4.2, 0.4, S((i / 10) * TAU) * 4.2]), 1.7);
    });
    m.part(glow > 0.5 ? 'luz' : 'goela', {}, (g) => g.ball(V.add(b, [0, -0.4 - open, 0]), [3.2, 2.6 + glow * 1.4, 3.2]));
    // plumas que peneiram a água, em leque
    for (let i = 0; i < 7; i++) {
      const q = (i - 3) / 3;
      const l = (13 + (3 - Math.abs(i - 3)) * 2) * open * (1 - kick * 0.4);
      const c = [
        V.add(b, [q * 3, -1, -1]),
        V.add(b, [q * 7, -l * 0.6, -2]),
        V.add(b, [q * 13 + S(an + i) * 1.4, -l, 1]),
        V.add(b, [q * 13 + (q || 0.3) * 4 + S(an + i + 1) * 2, -l * 1.02 + Math.abs(q) * 4, 4]),
      ];
      m.part('pluma', { k: 0.3 }, (g) => limb(g, c, [1.2, 0.35], 9));
      for (let j = 2; j < 9; j++) {
        const p = V.mix(V.mix(c[0], c[1], j / 9), V.mix(c[2], c[3], j / 9), j / 9);
        m.part('pluma', {}, (g) => g.cone(p, V.add(p, [-2 + q, -1.6, 0.6]), 0.42, 0.2).cone(p, V.add(p, [2 + q, -1.6, 0.6]), 0.42, 0.2));
      }
    }
  } else m.part('luz', {}, (g) => g.ball(V.add(b, [0, 0.4, 2.6]), 0.8)); // o olho na fresta
  // espinhos de osso prontos para sair
  for (let i = 0; i < 5; i++)
    if (open > 0.4 && !kick)
      fang(m, 'dente', V.add(b, [(i - 2) * 1.6, -1, 1.4]), V.add(b, [(i - 2) * 3.4, -10 + Math.abs(i - 2) * 1.4, 2.4]), 1, 'coral');
  for (let i = 0; i < 7; i++)
    m.part('alga', {}, (g) =>
      limb(
        g,
        [
          [-20 + i * 6.6, -1, 13],
          [-20 + i * 6.6 + S(an + i) * 0.8, -5, 14],
          [-19 + i * 6.6 + S(an + i + 1) * 2, -8 - H(i, 4) * 5, 14],
        ],
        [1.1, 0.35],
        5,
      ),
    );
  m.pop();
  return { ...BARNACLE, m };
}

// ---------- Carpideira afogada: de luto, chora com o rosto nas mãos e grita ----------
const BANSHEE_MATS = {
  ...AFOGADO,
  pele: mat(0xa6b4a8, { shadow: 0x1a2446, cool: 0.55, light: 0xecfff2 }),
  luto: mat(0x3a4658, { shadow: 0x0a0c26, cool: 0.55, spec: 0.12, light: 0x9cb8c8 }),
  luto2: mat(0x262f40, { shadow: 0x06081c }),
  renda: mat(0x66788a, { shadow: 0x141a3a, cool: 0.6 }),
  cabelo: mat(0x4c6c72, { shadow: 0x0e1834, spec: 0.35, light: 0xb8e8e0 }),
};
const BANSHEE = { w: 96, h: 80, ox: 48, oy: 62 };
function banshee({ an = 0, lean = 10, mouth = 0.1, nod = 22, wide = 0, rise = 0, handN, handF }) {
  const m = model();
  m.push(rotM(0, -30, 0), [BANSHEE.ox, BANSHEE.oy, 0]);
  const P = [0, -20 - rise + S(an) * 0.8, 0];
  const R = rotM(0, 0, lean);
  const rasgo = preso(m, P, (p) => (S(Math.atan2(p[2], p[0]) * 9 + n3(p, 0.2, 3) * 3) > 0.4 ? 'luto2' : null));
  // saia de luto que se desfaz em névoa
  m.part('luto', { k: 1.4, bump: [0.35, 0.4], paint: rasgo }, (g) => {
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * TAU,
        l = 18 + H(i, 1) ** 1.3 * 18;
      const p = (t) => V.add(P, [K(a) * (4 + t * 6) - t * t * (6 + wide * 5) + S(an + a * 2 + t * 3) * 2 * t, l * t, S(a) * (4 + t * 6.4)]);
      limb(g, [p(0), p(0.4), p(0.75), p(1)], (t) => (t < 0.6 ? 2 + t * 1.4 : 2.8 * (1 - (t - 0.6) / 0.4) + 0.25), 8);
    }
  });
  m.push(R, P);
  m.part('luto', { k: 1.6, bump: [0.25, 0.5], paint: preso(m, [0, 0, 0], (p) => (n3(p, 0.3, 5) > 0.6 ? 'luto2' : null)) }, (g) =>
    g.ball([0, -4, 0], [4.8, 6, 5.2]).ball([0, -11, 0], [5, 4.6, 6.4]),
  );
  m.part('renda', { k: 0.4 }, (g) => {
    for (let i = 0; i < 9; i++) g.ball([1 + K(i * 0.7) * 3, -15.4, S(i * 0.7) * 3], 1);
  });
  // capuz e véu preto
  const giro = rotM(0, -24, nod - lean * 0.6),
    nuca = [1.6 + wide, -16.6 - wide * 2.4, 0];
  m.push(giro, nuca);
  afogada(m, { E: 0.56, mouth });
  m.part('luto', { k: 1.4, bump: [0.25, 0.5], paint: preso(m, [0, 0, 0], (p) => (n3(p, 0.3, 8) > 0.62 ? 'luto2' : null)) }, (g) =>
    g.ball([-1.8, -4.4, 0], [6.4, 7.2, 6.6]).ball([5.2, -2.6, 0], [5.2, 7.4, 4.9], undefined, true),
  );
  m.pop();
  const cabeca = (p) => V.add(mv(giro, p), nuca);
  m.part('luto', { k: 1.2, bump: [0.35, 0.4], paint: rasgo }, (g) => {
    for (let i = 0; i < 9; i++) {
      const a = 1.7 + (i / 8) * 2.9;
      const raiz = cabeca([K(a) * 5.4 - 1.8, -5, S(a) * 5.8]);
      const l = 24 + H(i, 7) * 10;
      const f = an + i * 0.9;
      const abre = wide * (i - 3) * 2.6; // no grito cada farrapo voa para um lado
      limb(
        g,
        [
          raiz,
          V.add(raiz, [-4 - wide * 2, l * 0.35, (4 - i) * 0.5]),
          V.add(raiz, [-7 - wide * 6 + S(f) * 1.6, l * 0.72 * (1 - wide * 0.2) + abre * 0.5, (4 - i) * 0.9]),
          V.add(raiz, [-9 - wide * 12 + S(f + 1) * 2.6, l * (1 - wide * 0.3) + abre, (4 - i) * 1.1]),
        ],
        (t) => (t < 0.7 ? 1.9 - wide * t * 0.8 : (1.9 - wide * 0.56) * (1 - (t - 0.7) / 0.3) + 0.25),
        8,
      );
    }
  });
  for (let i = 0; i < 8; i++) {
    const s = i % 2 ? 1 : -1;
    const raiz = cabeca([1.8 - (i >> 1) * 0.8, -8.6, s * 3.4]);
    const f = an + i;
    m.part('cabelo', { k: 0.3 }, (g) =>
      limb(
        g,
        [
          raiz,
          V.add(raiz, [2.6 - wide * 3.4, 5 - wide * 3, s * (2.6 + wide * 2)]),
          V.add(raiz, [2.4 - wide * 7 + S(f) * 1.2, 11 - wide * 7, s * (2.8 + wide * 3)]),
          V.add(raiz, [0.8 - wide * 9 + S(f + 1) * 2, 17 - wide * (15 - i), s * (2.6 + wide * 2)]),
        ],
        [1, 0.3],
        8,
      ),
    ); // mechas molhadas
  }
  const braco = (s, alvo) => {
    const ombro = [-0.6, -12.6, s * 6.2];
    const { elbow, hand: pulso } = ik(ombro, alvo, 10.4, 10.6, [-0.5, 1, s * 0.7]);
    m.part('luto', { k: 0.6, bump: [0.2, 0.5] }, (g) => {
      g.cone(ombro, elbow, 2.5, 2).cone(elbow, V.mix(elbow, pulso, 0.5), 2, 2.4);
      for (let i = 0; i < 4; i++)
        g.cone(
          V.mix(elbow, pulso, 0.2 + i * 0.1),
          V.add(V.mix(elbow, pulso, 0.25 + i * 0.1), [-1 - wide * 3 + S(an + i), 5 + H(i, 9) * 4, s * 0.4]),
          1.5,
          0.3,
        );
    });
    m.part('pele', { k: 0.4 }, (g) => g.cone(V.mix(elbow, pulso, 0.4), pulso, 1.3, 1.1));
    const u = V.norm(V.sub(pulso, elbow));
    hand(m, 'pele', pulso, u, [0.3, 0.2, s], {
      size: 1.35,
      curl: wide > 0.5 ? 0.05 : 0.5,
      nail: 'garra',
      claw: 1.6,
      fingers: 4,
      spread: wide > 0.5 ? 0.85 : 0.4,
    });
  };
  braco(-1, handF);
  braco(1, handN);
  m.pop();
  if (wide > 0.5) for (let i = 0; i < 10; i++) m.spot([16 + H(i, 12) * 12, -40 + (i - 5) * 2.6 + H(i, 13) * 3, 6], i % 2 ? 0x8ff6e8 : 0xe8fffa);
  else for (let i = 0; i < 3; i++) m.spot([13, -30 + (((an / TAU) * 14 + i * 5) % 15), 4], 0x8ff6e8); // lágrimas que pingam
  m.pop();
  return { ...BANSHEE, m };
}
const CARPIDEIRA = {
  float(f) {
    const a = f * TAU;
    return {
      an: a,
      lean: 13 + S(a) * 1.5,
      nod: 24 + S(a * 2) * 3,
      handN: [8.6, -18.6 + S(a * 2) * 0.6, 4],
      handF: [9.6, -19.4 - S(a * 2) * 0.6, -2.4],
    };
  },
  scream: (i) =>
    i
      ? {
          an: i * 2,
          lean: -4 + i * 5,
          nod: -14 + i,
          mouth: 1,
          wide: 0.86 + i * 0.07,
          rise: 2,
          handN: [-12 - i, -22 + i, 13],
          handF: [17 + i, -25, -12],
        }
      : { an: 0, lean: 24, nod: 30, mouth: 0.2, wide: 0.1, rise: -1, handN: [9, -13, 6], handF: [10, -14, -5] },
};

// ---------- Pescador abissal: bocarra com pernas; a isca é o lampião de um navio ----------
const ANGLER_MATS = {
  ...AFOGADO,
  couro: mat(0x2e3c4c, { shadow: 0x070a20, spec: 0.55, gloss: 9, light: 0xa8d0dc }),
  couro2: mat(0x1c2634, { shadow: 0x050716, spec: 0.4 }),
  couro3: mat(0x4e5c5c, { shadow: 0x0c1428, spec: 0.4 }),
  barriga: mat(0x6e6660, { shadow: 0x1a1430, spec: 0.4 }),
  gengiva: mat(0x7c2c3c, { shadow: 0x240820, spec: 0.5, gloss: 9 }),
  garganta: mat(0x240a18, { spec: 0.3 }),
  nadadeira: mat(0x5c2c3c, { shadow: 0x16081e, spec: 0.2, light: 0xe8a0a0 }),
  olho: mat(0xd8dccc, { spec: 0.9, gloss: 14, shadow: 0x3a3a58 }),
  latao: mat(0x8c6a34, { spec: 0.7, gloss: 14, hard: true, shadow: 0x1c1028 }),
  ferro: mat(0x42424c, { spec: 0.4, hard: true }),
  chama: mat(0xffd070, { glow: true, shadow: 0xc06a18, light: 0xfffbe0 }),
};
const ANGLER = { w: 100, h: 92, ox: 50, oy: 86 };
const pelanca = (p) =>
  veia(p, 0.17, 5) < 0.016 ? 'couro2' : n3(p, 0.15, 3) * 0.7 + n3(p, 0.55, 8) * 0.3 > 0.6 ? 'couro2' : n3(p, 0.2, 17) > 0.65 ? 'couro3' : null;
/** `jaw` = boca (0 a 1); `near`/`far` = pés; `lure` = balanço do lampião; `head` = bocarra erguida (graus) */
function angler({ an = 0, jaw = 0.2, near = [-5, 0], far = [5, 0], hip = 0, lean = 0, lure = 0, push = 0 }) {
  const m = model();
  m.push(rotM(0, -30, 0), [ANGLER.ox, ANGLER.oy, 0]);
  const C = [-3 + push, -29 + hip, 0];
  const R = rotM(0, 0, lean);
  const at = (p) => V.add(mv(R, p), C);
  const perna = ([dx, lift], s) => {
    const quadril = at([-3, 9, s * 9]);
    const { elbow: joelho, hand: tornozelo } = ik(quadril, [C[0] + dx - 1, -3 - lift, s * 10], 11, 11.4, [1, -0.2, s * 0.3]);
    const pele = preso(m, joelho, pelanca);
    m.part('couro', { k: 1.4, bump: [0.35, 0.4], paint: pele }, (g) =>
      g
        .cone(quadril, joelho, 6.2, 4)
        .cone(joelho, V.mix(joelho, tornozelo, 0.5), 3.8, 3.2)
        .cone(V.mix(joelho, tornozelo, 0.5), tornozelo, 3.2, 2.3),
    );
    for (const i of [-1, 0, 1]) {
      const d = V.norm([1, 0.1, i * 0.62]);
      const p = V.add(tornozelo, V.add(V.mul(d, 7.4), [0, 1.8, 0]));
      m.part('couro3', { k: 0.6 }, (g) => g.cone(V.add(tornozelo, [0, 0.6, 0]), p, 1.9, 1.2));
      m.part('nadadeira', { k: 0.5 }, (g) => g.cone(V.add(tornozelo, [1, 1.8, i * 1.4]), V.add(p, [-1.6, 0.5, -i]), 1.4, 0.9)); // membrana
      fang(m, 'garra', p, V.add(p, [3, 0.9, i]), 0.9);
    }
    fang(m, 'garra', V.add(tornozelo, [-1, 1, 0]), V.add(tornozelo, [-4.6, 2.4, 0]), 1);
  };
  perna(far, -1);
  perna(near, 1);

  m.push(R, C);
  const pele = preso(m, [0, 0, 0], pelanca);
  const cima = -10 * jaw; // a cabeça sobe quando a boca abre
  // corpo e mandíbula de cima, com a boca recortada
  m.part('couro', { k: 3, bump: [0.7, 0.26], paint: pele }, (g) => {
    g.ball([-3, -2, 0], [18, 15.4, 14.6]).ball([-12, 3, 0], [10, 10, 9.6]).cone([-14, -1, 0], [-25, -3, 0], 7, 2.6);
    g.ball(mv(rotM(0, 0, cima), [7, -6, 0]), [12, 8.6, 12.4])
      .ball(mv(rotM(0, 0, cima), [9, -11, 5]), [5.4, 3.4, 4.4])
      .ball(mv(rotM(0, 0, cima), [9, -11, -5]), [5.4, 3.4, 4.4]);
    g.ball([14, 2.4 + jaw * 4, 0], [16, 2.6 + jaw * 9.4, 13.4], [0, 0, 6 + jaw * 8], true);
  });
  m.part('garganta', {}, (g) => g.ball([1, 2 + jaw * 3, 0], [9, 5 + jaw * 6, 10]));
  m.part('barriga', { k: 2, bump: [0.4, 0.4] }, (g) => g.ball([-4, 9, 0], [13, 6, 11]));
  // mandíbula de baixo, com dentes de agulha
  m.push(rotM(0, 0, 4 + jaw * 34), [-3, 5, 0]);
  m.part('couro', { k: 2.4, bump: [0.5, 0.3], paint: pele }, (g) =>
    g.ball([9, 5, 0], [13, 5, 12.4]).ball([17, 3.6, 0], [6, 3.6, 8.4]).ball([10, 0.4, 0], [12.4, 3.6, 9.6], undefined, true),
  );
  m.part('gengiva', { k: 1, bump: [0.25, 0.6] }, (g) => {
    for (let i = 0; i < 15; i++) {
      const a = -1.45 + (i / 14) * 2.9;
      g.ball([8 + K(a) * 13, 2.4, S(a) * 10.6], 1.6);
    }
  });
  m.part('gengiva', { k: 1 }, (g) =>
    limb(
      g,
      [
        [2, 4, 0],
        [10, 2.4 - jaw * 2, 0],
        [16, 2.6 - jaw, 0],
      ],
      [3.2, 1.6],
      5,
    ),
  );
  for (let i = 0; i < 13; i++) {
    const a = -1.4 + (i / 12) * 2.8;
    const l = 5.6 + H(i, 1) * 5 + K(a) * 1.6;
    fang(m, 'dente', [8.4 + K(a) * 13, 2, S(a) * 10.4], [8.4 + K(a) * (13.6 + H(i, 2) * 2), 2 - l, S(a) * 11], 0.95, 'osso');
  }
  m.pop();
  // dentes de cima
  m.push(rotM(0, 0, cima), [0, 0, 0]);
  m.part('gengiva', { k: 1, bump: [0.25, 0.6] }, (g) => {
    for (let i = 0; i < 15; i++) {
      const a = -1.45 + (i / 14) * 2.9;
      g.ball([5 + K(a) * 13, -0.4, S(a) * 11.4], 1.6);
    }
  });
  for (let i = 0; i < 14; i++) {
    const a = -1.42 + (i / 13) * 2.84;
    const l = 4.8 + H(i, 3) * 4.6 + K(a) * 1.6;
    fang(m, 'dente', [5.2 + K(a) * 13.4, 0, S(a) * 11.4], [5.8 + K(a) * 13.6, l, S(a) * 11.6], 0.95, 'osso');
  }
  for (const s of [-1, 1]) {
    eye(m, [11.4, -11, s * 8], 3.2, [0.7, -0.1, s * 0.8], {
      gaze: [1, 0.1, 0.2],
      open: 0.8,
      scowl: s * 14,
      mats: { ball: 'olho', iris: 'luz', pupil: 'breu', lid: 'couro3' },
    });
    m.part('breu', {}, (g) => g.ball([17.4, -7, s * 3], [0.9, 1, 1])); // narinas
  }
  // haste da isca e o lampião aceso
  const ponta = [21 + S(lure) * 2.4, -31 + K(lure) * 1.2 + jaw * 2, 0];
  m.part('couro3', { k: 0.6, bump: [0.2, 0.6], paint: pele }, (g) =>
    limb(g, [[4, -13, 0], [-2, -30, 0], [12, -39 + K(lure), 0], ponta], [2.2, 0.9], 12),
  );
  m.pop();
  const p = V.add(at(mv(rotM(0, 0, cima), ponta)), [0, 0, 0]);
  m.pop();
  const balanco = S(lure + 1) * 1.4;
  const c = V.add(p, [balanco, 7.4, 0]);
  m.part('ferro', {}, (g) => g.ring(V.add(p, [0, 1, 0]), [0, 0, 1], 1.5, 0.5).ring(V.add(c, [-balanco * 0.4, -4.6, 0]), [0, 0, 1], 1.7, 0.45));
  m.part('latao', { k: 0.4 }, (g) => g.ball(V.add(c, [0, -3.4, 0]), [2.6, 1.3, 2.6]).cyl(V.add(c, [0, 3, 0]), V.add(c, [0, 4.4, 0]), 3, 0.4));
  m.part('chama', {}, (g) => g.ball(c, [2.5, 3, 2.5]));
  for (let i = 0; i < 4; i++)
    m.part('latao', {}, (g) =>
      g.cone(V.add(c, [K(i * 1.57 + 0.8) * 2.7, -3, S(i * 1.57 + 0.8) * 2.7]), V.add(c, [K(i * 1.57 + 0.8) * 2.9, 3, S(i * 1.57 + 0.8) * 2.9]), 0.42),
    );
  for (let i = 0; i < 6; i++)
    m.spot(V.add(c, [K(i * 1.05 + lure) * (5 + (i % 2) * 2), S(i * 1.05 + lure) * (5 + (i % 3)), 3]), i % 2 ? 0xffc050 : 0xffe8a0);

  m.push(R, C);
  // barbatanas: crista rasgada, laterais e cauda
  for (let i = 0; i < 7; i++) {
    const x = -16 + i * 3.2;
    const y = -14.6 * Math.sqrt(Math.max(0, 1 - ((x + 3) / 18.4) ** 2)) - 1.6;
    const q = [x - 5 + S(an + i * 0.7) * 0.8, y - 7 - S((i / 6) * Math.PI) * 5, 0];
    m.part('nadadeira', { k: 0.8, bump: [0.3, 0.5] }, (g) =>
      g.cone([x, y + 1, 0], q, 1.7, 0.5).cone([x + 1.6, y + 1, 0], V.mix([x + 1.6, y, 0], q, 0.6), 1.6, 0.8),
    );
    m.part('osso', {}, (g) => g.cone([x, y, 0.4], V.add(q, [-0.6, -1.4, 0.4]), 0.7, 0.3));
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++)
      m.part('nadadeira', { k: 0.9, bump: [0.3, 0.5] }, (g) =>
        g.cone([-9, 2 + i * 1.4, s * 13], [-18 - i * 0.6 + S(an + i) * 1.4, -1 + i * 4, s * (17 - i * 0.6)], 1.9, 0.7),
      );
  for (let i = 0; i < 5; i++)
    m.part('nadadeira', { k: 0.9, bump: [0.3, 0.5] }, (g) =>
      g.cone([-24, -3, 0], [-34 + Math.abs(i - 2) * 1.4 + S(an + i) * 0.8, -13 + i * 5, S(an) * 2], 2, 0.6),
    );
  for (let i = 0; i < 3; i++)
    m.part('breu', {}, (g) =>
      limb(
        g,
        [
          [-6 - i * 2.6, -5, 14.2 - i * 0.6],
          [-7.4 - i * 2.6, 0, 14.8 - i * 0.7],
          [-6.6 - i * 2.6, 5, 13.6 - i * 0.6],
        ],
        [0.7, 0.4],
        5,
      ),
    ); // guelras
  for (let i = 0; i < 6; i++) {
    const [q, n] = onBall([-3, -2, 0], [18.4, 15.8, 15], [H(i, 61) * 1.6 - 1.2, H(i, 62) * 1.2 - 0.9, 0.5 + H(i, 63)]);
    craca(m, q, n, 1.3 + H(i, 64));
  }
  m.pop();
  m.pop();
  return { ...ANGLER, m };
}
const PESCADOR = {
  walk(f) {
    const a = f * TAU;
    return {
      an: a,
      near: passo(a, 12, 4.6),
      far: passo(a + Math.PI, 12, 4.6),
      hip: 1.2 - Math.abs(S(a)) * 1.8,
      lean: S(a * 2) * 2,
      jaw: 0.16 + S(a * 2) * 0.06,
      lure: a,
    };
  },
  idle(f) {
    const a = f * TAU;
    return { an: a, hip: S(a) * 0.7, jaw: 0.18 + S(a) * 0.07, lure: a };
  },
  open: (i) =>
    i
      ? { an: 1, near: [-9, 0], far: [5, 0], hip: 1, lean: -13, jaw: 1, lure: 1.6, push: -3 }
      : { an: 0, near: [-8, 0], far: [5, 0], hip: 1.6, lean: -7, jaw: 0.6, lure: 0.8, push: -2 },
  bite: (i) => ({ an: 2 + i, near: [-11, 0], far: [9, 0], hip: 2, lean: 9 - i * 4, jaw: i ? 0.14 : 0.04, lure: 3 + i, push: 5 - i * 2 }),
  leap: () => ({ an: 1, near: [12, 10], far: [-9, 5], hip: -4, lean: -11, jaw: 0.36, lure: 4.4 }),
  daze: () => ({ an: 3, near: [-9, 0], far: [8, 0], hip: 4.6, lean: 15, jaw: 0.5, lure: 5.6, push: 1 }),
};

/** Folhas: materiais e quadros na ordem das animações (src/art/anims.ts) */
export const TIDE_BEASTS = {
  drowned: {
    mats: SAILOR_MATS,
    frames: [
      ...volta(sailor, AFOGADO_POSES.walk, 8),
      ...volta(sailor, AFOGADO_POSES.idle, 4),
      ...ordem(sailor, AFOGADO_POSES.windup, 1),
      ...ordem(sailor, AFOGADO_POSES.grab, 2),
      ...ordem(sailor, AFOGADO_POSES.leap, 1),
      ...ordem(sailor, AFOGADO_POSES.daze, 1),
    ],
  },
  crab: {
    mats: CRAB_MATS,
    frames: [
      ...volta(bellcrab, SINO_POSES.walk, 8),
      ...volta(bellcrab, SINO_POSES.shut, 4),
      ...ordem(bellcrab, SINO_POSES.open, 2),
      ...ordem(bellcrab, SINO_POSES.snap, 2),
      ...volta(bellcrab, SINO_POSES.bare, 4),
    ],
  },
  jelly: {
    mats: JELLY_MATS,
    frames: [
      ...volta(jelly, (f) => ({ an: f * TAU, c: S(f * TAU) }), 8),
      ...ordem(jelly, (i) => ({ an: i * 1.57, c: -0.6 + (i % 2) * 0.5, lit: 1, seed: i }), 4),
    ],
  },
  eel: {
    mats: EEL_MATS,
    frames: [
      ...volta(toca, (f) => ({ an: f * TAU, look: S(f * TAU), peek: f === 0.5 ? 0.15 : 1 }), 6),
      ...ordem(toca, () => ({ peek: 0 }), 1),
      ...ordem(eelHead, (i) => ({ jaw: 1 - i * 0.16, an: i * 2 }), 2),
      ...ordem(eelHead, (i) => ({ jaw: 0.08, an: i * 3 }), 2),
    ],
  },
  eelbody: { mats: EEL_MATS, frames: [eelBody] },
  barnacle: {
    mats: BARNACLE_MATS,
    frames: [
      ...volta(barnacle, (f) => ({ an: f * TAU, open: 0, kick: S(f * TAU) * 0.12 }), 4),
      ...ordem(barnacle, (i) => ({ an: i, open: 0.55 + i * 0.45, glow: i }), 2),
      ...volta(barnacle, (f) => ({ an: f * TAU, open: 1, glow: 1 }), 2),
      ...ordem(barnacle, (i) => ({ an: 2 + i, open: 0.9 - i * 0.4, glow: 1 - i, kick: 1 - i * 0.5 }), 2),
    ],
  },
  banshee: { mats: BANSHEE_MATS, frames: [...volta(banshee, CARPIDEIRA.float, 8), ...ordem(banshee, CARPIDEIRA.scream, 3)] },
  angler: {
    mats: ANGLER_MATS,
    frames: [
      ...volta(angler, PESCADOR.walk, 8),
      ...volta(angler, PESCADOR.idle, 6),
      ...ordem(angler, PESCADOR.open, 2),
      ...ordem(angler, PESCADOR.bite, 2),
      ...ordem(angler, PESCADOR.leap, 1),
      ...ordem(angler, PESCADOR.daze, 1),
    ],
  },
};
