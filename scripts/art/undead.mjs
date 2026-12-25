// Mortos-vivos do Ato 1 em volume: Morto Atirador, Sentinela Morta, Arauto da Ruína, Cavaleiro Caído e Espectro.
// Cada função devolve { w, h, ox, oy, m, dy } de UM quadro: modelo, tamanho, ponto de apoio (pés) e quanto descer.
import { V, model, noise3, rotM } from './sculpt.mjs';
import { clarear, mat } from './develop.mjs';
import { inflate } from './inflate.mjs';
import { rig } from './skeleton.mjs';
import { cols, forendAt, ik } from './limbs.mjs';

const DARK = 0x141216;
/** Armas dos mortos: os modelos de sempre, gastos e enferrujados (origem no cabo, cano para +x) */
const box = (p, x0, x1, y, r, m) => p.tube([x0, y], [x1, y], [r, r], m);
const holes = (p, x0, x1, y, step) => {
  for (let x = x0; x <= x1; x += step) p.dot(x, y, DARK);
};
const rail = (p, x0, x1, y) => {
  box(p, x0, x1, y, 0.5, 'metal');
  for (let x = x0; x <= x1; x += 1.5) p.dot(x, y - 0.6, DARK);
};
const grip = (p, x = 0) => {
  p.limb([x + 0.4, -0.5], [x - 0.7, 3.3], 1.25, 'poly');
  p.line([x + 1, 0.4], [x + 2.6, 1.4], DARK);
};
const brake = (p, x, y, r) => {
  box(p, x, x + 2, y, r, 'metal');
  p.dot(x + 0.6, y - r, DARK);
  p.dot(x + 1.4, y - r, DARK);
};
const OLD_GUNS = {
  mg: {
    forend: [9, -0.6],
    paint: (p) => {
      grip(p, 1);
      box(p, -10, 4, -1.4, 2, 'furn');
      p.tube([-10.5, -1.4], [-8, -1.4], [2.3, 2], 'poly');
      p.tube([-4.5, 0.6], [-5, 4.4], [1.3, 1.2], 'poly');
      box(p, 4, 12, -1.8, 1.5, 'poly');
      holes(p, 5, 11, -1.4, 1.5);
      rail(p, -6, 11, -4);
      box(p, 12, 16, -2.2, 0.6, 'metal');
      brake(p, 16, -2.2, 0.9);
    },
  },
  shotgun: {
    forend: [9.5, 0.6],
    paint: (p) => {
      grip(p);
      p.tube([-9, -1], [-2, -1], [1.8, 1.4], 'furn');
      p.limb([-9.4, -2.4], [-9.4, 0.6], 0.7, 'poly');
      box(p, -2, 6, -1.7, 1.8, 'poly');
      box(p, 2, 5, 1.2, 1.3, 'poly');
      box(p, 6, 13, -1.4, 1.6, 'furn');
      holes(p, 7, 12.5, -0.6, 1.4);
      box(p, 13, 18, -2.2, 0.9, 'metal');
      rail(p, -1.5, 12, -3.8);
      brake(p, 18, -2.2, 1);
    },
  },
  rocket: {
    forend: [8.4, 1.6],
    paint: (p) => {
      p.tube([-11, -2], [17, -2], [2.3, 2.3], 'furn');
      box(p, -11, -9, -2, 2.6, 'poly');
      box(p, 15, 17, -2, 2.6, 'poly');
      for (const x of [-6, 4, 10]) p.line([x, -4.2], [x, 0.2], 0x1e2024);
      p.dot(17.6, -2, DARK);
      grip(p);
      p.limb([8.2, 0], [8.6, 3.2], 1, 'poly');
      rail(p, -2, 6, -4.6);
    },
  },
};
const S = Math.sin,
  K = Math.cos,
  TAU = Math.PI * 2;
const H = (a, b = 0) => {
  let n = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const n3 = (p, e, s = 0) => noise3(p[0] * e + s, p[1] * e + s * 0.7, p[2] * e);
const rust = (p) => (n3(p, 0.32, 4) > 0.6 ? 'ferrugem' : null);
const PASSO6 = [
  { t: 25, k: 8, p: -6 },
  { t: 13, k: 18, p: 0 },
  { t: -4, k: 14, p: 6 },
  { t: -21, k: 18, p: 26 },
  { t: -14, k: 52, p: 38 },
  { t: 13, k: 58, p: 10 },
];
const BASE = () => ({
  osso: mat(0xaca07e, { shadow: 0x2a1a34, cool: 0.45 }),
  pele: mat(0x72775c, { shadow: 0x2a1a3a, cool: 0.5 }),
  pele2: mat(0x575647, { shadow: 0x2a1a3a, cool: 0.5 }),
  breu: mat(0x120c12),
  dente: mat(0xcabf9a),
  olho: mat(0xffb03a, { glow: true }),
  ferro: mat(0x5a5c62, { spec: 0.4, gloss: 14, hard: true, warm: 0.1 }),
  ferro2: mat(0x3a3b42, { spec: 0.35, gloss: 12, hard: true }),
  ferrugem: mat(0x74462a, { spec: 0.1 }),
  couro: mat(0x4e3626, { spec: 0.2, gloss: 8 }),
  couro2: mat(0x352620),
  latao: mat(0xa87c34, { spec: 0.5 }),
  sangue: mat(0x68121a, { spec: 0.3 }),
  trapo: mat(0x5c5446),
  faixa: mat(0x9a8e74),
  madeira: mat(0x5e4028),
});
/** Metal e madeira gastos das armas velhas */
const velha = () => ({
  poly: mat(0x432e21, { hard: true, bias: -0.15, gain: 1.15 }),
  furn: mat(0x5a3c26, { hard: true, bias: -0.12, gain: 1.1 }),
  metal: mat(0x4c4a4a, { spec: 0.4, gloss: 16, hard: true, bias: -0.06 }),
  steel: mat(0x6e6a66, { spec: 0.5, gloss: 18, hard: true, bias: -0.06 }),
  supp: mat(0x3a3434, { hard: true }),
  acc: mat(0x74462a, { hard: true }),
});
const MATS = {
  gunner: {
    ...BASE(),
    ...velha(),
    casaco: mat(0x4c3a2e, { shadow: 0x1c1028 }),
    casaco2: mat(0x372a26),
    calca: mat(0x4a4a48),
    bota: mat(0x35271f, { spec: 0.2 }),
  },
  sentry: {
    ...BASE(),
    ...velha(),
    casaco: mat(0x35474a, { shadow: 0x141028 }),
    casaco2: mat(0x27343a),
    calca: mat(0x3e3c3a),
    bota: mat(0x33281f, { spec: 0.2 }),
    malha: mat(0x54565c, { spec: 0.3 }),
  },
  herald: {
    ...BASE(),
    ...velha(),
    casaco: mat(0x44304a, { shadow: 0x160a28 }),
    casaco2: mat(0x2f2236),
    calca: mat(0x2e2a30),
    bota: mat(0x2c2226, { spec: 0.2 }),
    pano: mat(0x7a2028),
    ouro: mat(0xa87c34, { spec: 0.4 }),
  },
  fallen: {
    ...BASE(),
    aco: mat(0x6a6e78, { spec: 0.5, gloss: 16, hard: true, warm: 0.12 }),
    aco2: mat(0x464a54, { spec: 0.4, gloss: 14, hard: true }),
    pano: mat(0x5a2028),
    escudo: mat(0x4e3a30, { spec: 0.2 }),
    escudo2: mat(0x6a2026),
    ouro: mat(0xa07838, { spec: 0.4 }),
    lamina: mat(0xa2a8b2, { spec: 0.8, gloss: 18, hard: true }),
    brasa: mat(0xff7a2a, { glow: true }),
    malha: mat(0x4a4c54, { spec: 0.3 }),
    casaco: mat(0x4a4c54),
    casaco2: mat(0x3a3c44),
    calca: mat(0x3a3c44),
    bota: mat(0x464a54, { spec: 0.4, hard: true }),
  },
  wraith: {
    ...BASE(),
    manto: mat(0x3c3450, { shadow: 0x0c0618, cool: 0.45 }),
    manto2: mat(0x2a2440, { shadow: 0x0c0618 }),
    forro: mat(0x1a1228),
    luz: mat(0xa06aff, { glow: true, shadow: 0x2a0a60, light: 0xf0e0ff }),
    osso: mat(0xa8a2b0, { shadow: 0x2a1a4a, cool: 0.5 }),
  },
};

/** Corpo de morto-vivo: pernas, tronco com costelas à mostra e casaco rasgado */
function corpo(m, R, o) {
  const pano = { k: 1.6, bump: [0.4, 0.5], paint: (p) => (n3(p, 0.3, 9) > 0.63 ? 'casaco2' : null) },
    pele = { k: 1, bump: [0.25, 0.6], paint: (p) => (n3(p, 0.35, 3) > 0.6 ? 'pele2' : null) };
  for (const [l, perto] of [
    [R.far, false],
    [R.near, true],
  ]) {
    const osso = o.canela === (perto ? 'perto' : 'longe');
    m.part('calca', { k: 1.4, bump: [0.4, 0.5] }, (g) =>
      g.cone(l.hip, l.knee, 2.9, 2.2).cone(l.knee, V.mix(l.knee, l.ankle, osso ? 0.18 : 0.6), 2.2, osso ? 2.3 : 1.9),
    );
    if (osso)
      m.part('osso', { k: 0.4 }, (g) =>
        g.cone(l.knee, l.ankle, 0.85, 0.75).cone(V.add(l.knee, [-1, 0.6, 0]), V.add(l.ankle, [-0.7, 0, 0]), 0.5, 0.45),
      );
    else if (!o.placas)
      m.part('faixa', { bump: [0.2, 0.7] }, (g) => {
        for (let i = 0; i < 3; i++) g.ring(V.mix(l.knee, l.ankle, 0.5 + i * 0.13), V.sub(l.ankle, l.knee), 1.7, 0.42);
      });
    const toe = V.add(l.ankle, V.mul(l.toe, 3.8));
    m.part('bota', { k: 1 }, (g) =>
      g.cone(V.mix(l.knee, l.ankle, osso ? 0.82 : 0.68), l.ankle, 1.75, 1.6).cone(V.add(l.ankle, [-0.8, 0.5, 0]), V.add(toe, [0, 0.6, 0]), 1.4, 1.15),
    );
    if (o.placas) {
      const f = R.Fb;
      m.part('aco', { k: 0.5, paint: rust }, (g) =>
        g.cone(V.add(V.mix(l.hip, l.knee, 0.12), V.mul(f, 0.5)), V.add(V.mix(l.hip, l.knee, 0.84), V.mul(f, 0.5)), 3.2, 2.5),
      );
      m.part('aco', { k: 0.4, paint: rust }, (g) =>
        g.cone(V.add(V.mix(l.knee, l.ankle, 0.16), V.mul(f, 0.4)), V.add(V.mix(l.knee, l.ankle, 0.92), V.mul(f, 0.2)), 2.4, 1.8),
      );
      m.part('aco2', { k: 0.4 }, (g) =>
        g.ball(V.add(l.knee, V.mul(f, 1.2)), [1.9, 2, 2.2]).ball(V.add(l.knee, V.add(V.mul(f, 0.4), V.mul(R.Nb, perto ? 2 : -2))), [1.5, 1.7, 0.7]),
      );
    }
  }
  m.push(cols(R.F, V.mul(R.U, -1), R.N), R.P);
  if (o.placas) {
    // couraça amassada, saiote de placas
    m.part('malha', { k: 1, bump: [0.35, 1.2] }, (g) => g.ball([0, 0.2, 0], [3.6, 3, 4.2]).ball([0, -3.6, 0], [3.4, 3, 4]));
    m.part('aco', { k: 1, bump: [0.2, 0.4], paint: rust }, (g) => g.ball([0.6, -8.4, 0], [4.5, 4.7, 5]).ball([0.6, -5, 0], [3.7, 2.6, 4.1]));
    m.part('aco2', {}, (g) => g.ring([0.5, -5.2, 0], [0, 1, 0], 4.2, 0.5).cone([4.9, -11, 0], [4.6, -6, 0], 0.5, 0.4));
    for (let i = 0; i < 3; i++) m.part('aco', { paint: rust }, (g) => g.ring([0.1, -2.4 + i * 1.7, 0], [0, 1, 0], 4.1 + i * 0.35, 0.95));
    m.part('pano', { k: 0.8, bump: [0.4, 0.5] }, (g) => g.box([3.4, 5.4, 0.4], [0.5, 4.4, 2.1], 0.4, [0, 0, 8]));
  } else {
    m.part('pele', pele, (g) => g.ball([0.4, -8.8, 0], [3.2, 4.3, 3.9]).cone([0, -2, 0], [0, -6, 0], 2, 2.2));
    for (let i = 0; i < 4; i++)
      m.part('osso', { bump: [0.12, 0.7] }, (g) => g.ring([0.6, -6.2 - i * 1.6, 0], [0.24, 1, 0], [3, 3.5, 3.6, 3.3][i], 0.5));
    m.part('casaco', pano, (g) =>
      g
        .ball([0, 0.4, 0], [3.7, 3.1, 4.3])
        .ball([-1.2, -4.8, 0], [3.4, 3.9, 4.3])
        .ball([-1.5, -9, 0], [3.7, 4.2, 4.9])
        .cone([-0.4, -11, -4.6], [-0.4, -11, 4.6], 2.2),
    ); // aberto na frente
    m.part('casaco', { ...pano, k: 0.9 }, (g) =>
      g.box([2, -7.4, 4], [2.2, 4.8, 0.8], 0.6, [0, 34, 4]).box([2, -7.4, -4], [2.2, 4.8, 0.8], 0.6, [0, -34, 4]),
    );
    m.part('couro', {}, (g) => g.ring([0, -1.2, 0], [0, 1, 0], 4.1, 0.8));
    m.part('latao', {}, (g) => g.box([4.3, -1.2, 0.8], [0.5, 0.9, 1], 0.2));
    const ba = o.aba ?? 5;
    for (const [x, z, l, r] of [
      [2.4, 3.2, ba, 10],
      [-1, 4.2, ba + 1.4, -4],
      [-3.6, 2.4, ba + 2.2, -16],
      [2.4, -3.2, ba - 1, 10],
      [-3.6, -2.4, ba + 1, -16],
      [-1, -4.2, ba, -4],
    ])
      m.part('casaco', { k: 0.5, bump: [0.4, 0.6], paint: pano.paint }, (g) =>
        g.box([x + (r > 0 ? 0.5 : -0.6), l / 2 + 1, z], [2, l / 2 + 1.4, 0.7], 0.5, [0, z > 0 ? 24 * (x > 0 ? 1 : -1) : 0, r + (o.balanco ?? 0)]),
      ); // abas rasgadas
  }
  m.pop();
}
/** Caveira com restos de pele; `queixo` = quanto a mandíbula caiu */
function caveira(m, R, { queixo = 0.6, olho = 0xffb03a, carne = true } = {}) {
  m.part('pele2', { k: 0.8 }, (g) => g.cone(V.add(R.neck, V.mul(R.U, -1)), V.add(R.head, V.mul(R.Uh, -2)), 1.6, 1.3));
  m.push(cols(R.Fh, V.mul(R.Uh, -1), R.N), R.head);
  m.part('osso', { k: 0.9, bump: [0.18, 0.6], paint: (p) => (carne && n3(p, 0.34, 12) > 0.52 ? 'pele' : null) }, (g) =>
    g.ball([-0.4, -1, 0], [3.7, 3.4, 3.1]).ball([1.9, 1.1, 0], [1.8, 1.4, 1.9]).ball([2, -0.9, 0], [1.6, 0.7, 2.5]),
  );
  m.part('breu', {}, (g) =>
    g
      .ball([2.5, 0.05, 1.45], [1.15, 1, 0.95])
      .ball([2.5, 0.05, -1.45], [1.15, 1, 0.95])
      .ball([3.6, 1.15, 0.1], [0.5, 0.6, 0.45])
      .ball([1.6, 2.7 + queixo * 0.5, 0], [1.7, 0.6 + queixo * 0.7, 1.5]),
  );
  m.part('osso', { k: 0.4 }, (g) =>
    g.cone([-0.8, 1.6, 1.8], [2.7, 3.4 + queixo * 1.8, 0.7], 0.7, 0.62).cone([-0.8, 1.6, -1.8], [2.7, 3.4 + queixo * 1.8, -0.7], 0.7, 0.62),
  );
  for (let i = 0; i < 3; i++) m.spot([2.2 + i * 0.8, 2.6, 2.1 - i * 0.4], 0xd8cca6, { glow: false });
  m.spot([3, 0.05, 2], olho);
  m.pop();
}
/** Braço de manga rasgada com mão de osso */
function braco(m, Sx, mao, polo, manga, l = 7.3) {
  const { elbow, hand } = ik(Sx, mao, l, l, polo);
  m.part(manga, { k: 1.2, bump: [0.35, 0.55] }, (g) =>
    g
      .ball(Sx, 2.4)
      .cone(Sx, elbow, 2.2, 1.8)
      .cone(elbow, V.mix(elbow, hand, 0.42), 1.8, 2),
  );
  m.part('osso', { k: 0.4 }, (g) =>
    g
      .cone(V.mix(elbow, hand, 0.4), hand, 0.85, 0.75)
      .cone(V.add(V.mix(elbow, hand, 0.4), [0, 0.9, 0]), hand, 0.5, 0.5)
      .ball(hand, 1.2),
  );
  const u = V.norm(V.sub(hand, elbow));
  m.part('osso', {}, (g) => {
    for (let i = -1; i <= 1; i++) g.cone(V.add(hand, [0, i * 0.7, 0.5]), V.add(V.add(hand, V.mul(u, 2)), [0, i * 0.9 + 0.7, 0.5]), 0.45, 0.35);
  });
  return { elbow, hand };
}
const anda = (f, extra = {}) => {
  const i = Math.round(f * 6) % 6;
  return { x: 24, lean: 9, head: 6, front: PASSO6[i], back: PASSO6[(i + 3) % 6], twist: K(f * TAU) * 6, ...extra };
};
const PARADO = { x: 24, lean: 8, head: 5, front: { t: -11, k: 8, p: 0 }, back: { t: 17, k: 20, p: 0 } };
/** No ar, de joelhos encolhidos */
const SALTO = { x: 24, lean: 15, head: 2, front: { t: 54, k: 92, p: 24 }, back: { t: -12, k: 52, p: 46 }, air: 2.5 };
const RIG = { yaw: 28, thigh: 10.2, shin: 10.2, torso: 12.6, hipW: 2.3, shoulderW: 5, foot: 1.8 };
function empunha(m, R, id, ang, manga, dx = 0) {
  const a = (ang * Math.PI) / 180,
    c0 = [R.shN[0] + 3 + dx, R.shN[1] + 1.4, R.shN[2] - 1.2];
  const pv = [c0[0] + K(a) * 5 - S(a) * 2.4, c0[1] + S(a) * 5 + K(a) * 2.4, c0[2]];
  const fe = forendAt(OLD_GUNS[id].forend, pv, ang);
  braco(m, R.shF, [fe[0], fe[1] + 0.6, fe[2] - 0.8], [0.1, 1, -0.5], manga);
  inflate(m, OLD_GUNS[id], 0, pv, ang, { roll: 14 });
  braco(m, R.shN, [pv[0], pv[1] + 0.8, pv[2] + 0.5], [-0.35, 1, 0.55], manga);
  return pv;
}

function gunner(tipo, f = 0) {
  const m = model();
  const R = rig(tipo === 'salta' ? SALTO : tipo === 'anda' ? anda(f, { lean: 12 }) : { ...PARADO, lean: tipo === 'atira' ? 2 : 10 + f * 4 }, RIG);
  corpo(m, R, { canela: 'perto', aba: 6, balanco: tipo === 'salta' ? 14 : tipo === 'anda' ? S(f * TAU) * 8 : 0 });
  caveira(m, R, { queixo: tipo === 'atira' ? 1.1 : 0.5 });
  m.push(cols(R.Fh, V.mul(R.Uh, -1), R.N), R.head);
  m.part('faixa', { bump: [0.25, 0.6], paint: (p) => (n3(p, 0.4, 20) > 0.6 ? 'sangue' : null) }, (g) =>
    g.ring([-0.3, -2.3, 0], [0.24, 1, 0.1], 3, 0.85),
  );
  m.part('faixa', {}, (g) => g.cone([-3.2, -1.8, 1], [-6, 1.6, 1.6], 0.7, 0.3));
  m.part('casaco2', {}, (g) => {
    for (let i = 0; i < 4; i++) g.cone([-1.6 - i * 0.6, -3.4 + i * 0.6, i - 1.5], [-4 - i * 0.7, 2.4 + i * 0.4, i * 1.2 - 1.4], 0.45, 0.2);
  });
  m.pop();
  m.push(cols(R.F, V.mul(R.U, -1), R.N), R.P);
  for (let i = 0; i < 8; i++) {
    const u = i / 7,
      x = 3.8 + S(u * Math.PI) * 0.9,
      y = -11.4 + u * 9,
      z = 3.6 - u * 5;
    m.part('couro', {}, (g) => g.ball([x, y, z], [0.8, 0.9, 0.9]));
    m.part('latao', {}, (g) => g.cyl([x + 0.7, y - 0.9, z], [x + 0.7, y + 0.8, z], 0.5, 0.15));
  }
  m.pop(); // bandoleira
  empunha(m, R, 'shotgun', { atira: -7, anda: 9, parado: 36 - f * 4, salta: 16 }[tipo] ?? 0, 'casaco');
  return { w: 68, h: 50, ox: 24, oy: 47, m };
}
function sentry(tipo, f = 0) {
  const m = model();
  const R = rig(tipo === 'salta' ? SALTO : tipo === 'anda' ? anda(f, { lean: 8 }) : { ...PARADO, lean: tipo === 'atira' ? 11 : 7 + f * 4 }, {
    ...RIG,
    shoulderW: 5.4,
  });
  corpo(m, R, { canela: 'longe', aba: 7, balanco: tipo === 'salta' ? 12 : tipo === 'anda' ? S(f * TAU) * 7 : 0 });
  m.push(cols(R.F, V.mul(R.U, -1), R.N), R.P);
  m.part('ferro', { k: 0.8, bump: [0.2, 0.4], paint: rust }, (g) => g.ball([0.9, -8, 0], [4.1, 4.4, 4.7]));
  m.part('ferro2', {}, (g) => g.ring([0.8, -4.7, 0], [0, 1, 0], 3.7, 0.5).cone([4.9, -10.6, 0], [4.7, -5.6, 0], 0.5, 0.4));
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    m.part('latao', {}, (g) =>
      g.cyl(
        [3.9 + S(u * Math.PI) * 1.4, -3.2 + u * 3.6 + S(u * Math.PI) * 1.6, 3.6 - u * 6.8 - 0.4],
        [3.9 + S(u * Math.PI) * 1.4, -1.6 + u * 3.6 + S(u * Math.PI) * 1.6, 3.6 - u * 6.8 - 0.4],
        0.55,
        0.15,
      ),
    );
  }
  m.pop();
  caveira(m, R, { queixo: 0.4 });
  m.push(cols(R.Fh, V.mul(R.Uh, -1), R.N), R.head);
  m.part('malha', { k: 1, bump: [0.5, 1.3] }, (g) => g.ball([-1.4, 1.2, 0], [3.2, 4.4, 3.7]).ball([-0.4, 5, 0], [4, 2, 4.6]));
  m.part('ferro', { k: 0.6, bump: [0.15, 0.5], paint: rust }, (g) =>
    g.ball([-0.2, -2.8, 0], [4.1, 3.2, 3.9]).cyl([-0.1, -1.7, 0], [-0.1, -1, 0], 6.4, 0.4),
  );
  m.part('ferro2', {}, (g) => g.cone([-3.8, -3.4, 0], [3.6, -3.4, 0], 0.4).ring([-0.1, -1.6, 0], [0, 1, 0], 6.2, 0.4));
  m.pop();
  for (const [Sx, s] of [
    [R.shF, -1],
    [R.shN, 1],
  ])
    m.part('ferro', { paint: rust }, (g) => g.ball(V.add(Sx, V.add(V.mul(R.N, s * 0.8), [0, -0.4, 0])), [3, 2.3, 2.6]));
  empunha(m, R, 'mg', { atira: -2, anda: 7, parado: 30 - f * 4, salta: 14 }[tipo] ?? 0, 'casaco');
  return { w: 72, h: 50, ox: 24, oy: 47, m };
}
function herald(tipo, f = 0) {
  const m = model();
  const R = rig(tipo === 'salta' ? { ...SALTO, lean: 10 } : tipo === 'anda' ? anda(f, { lean: 5 }) : { ...PARADO, lean: tipo === 'atira' ? -2 : 5 + f * 4 }, {
    ...RIG,
    torso: 13.2,
  });
  const bal = tipo === 'salta' ? 1.6 : tipo === 'anda' ? S(f * TAU) : 0;
  m.push(cols(R.F, V.mul(R.U, -1), R.N), R.P); // estandarte de guerra nas costas
  m.part('madeira', {}, (g) => g.cone([-4.8, -4, -1.6], [-7.4, -36, -1.6], 0.75));
  m.part('ouro', {}, (g) => g.ball([-7.5, -37, -1.6], 1.3).cone([-10.4, -33.6, -1.6], [-3.2, -34.4, -1.6], 0.6));
  m.part('pano', { k: 0.6, bump: [0.4, 0.4], paint: (p) => (n3(p, 0.3, 31) > 0.62 ? 'casaco2' : null) }, (g) => {
    for (let i = 0; i < 6; i++)
      g.box(
        [-10.6 - i * 0.5 + bal * 0.5, -27 + i * 1.6 + H(i, 3) * 2, -1.6 + S(i * 1.4 + bal) * 0.9],
        [1.1, 6.4 - H(i, 5) * 1.6, 0.5],
        0.4,
        [0, 0, 6],
      );
  });
  m.pop();
  corpo(m, R, { aba: 11, balanco: bal * 7 - 2 });
  m.push(cols(R.F, V.mul(R.U, -1), R.N), R.P);
  m.part('casaco', { k: 1.2, bump: [0.3, 0.5] }, (g) => g.ring([-0.6, -12.6, 0], [0.2, 1, 0], 3.3, 1.5));
  m.part('ouro', {}, (g) => {
    for (let i = 0; i < 4; i++) g.ball([3.9, -9.6 + i * 2.2, 2.4 - i * 0.2], 0.6);
  });
  m.pop();
  m.part('pele2', {}, (g) => g.cone(R.neck, R.head, 1.6));
  m.push(cols(R.Fh, V.mul(R.Uh, -1), R.N), R.head); // máscara de ferro de pregoeiro sob o capuz
  m.part('casaco', { k: 1.2, bump: [0.3, 0.4] }, (g) =>
    g.ball([-1.2, -1, 0], [4.2, 4.4, 4]).cone([-3.6, -3, 0], [-6.6, 0.8, 0], 2, 0.7).ball([-1, 3.4, 0], [3.8, 2.2, 4.2]),
  );
  m.part('ferro', { k: 0.4, bump: [0.15, 0.6], paint: rust }, (g) => g.ball([1.5, 0.2, 0], [2.7, 3.7, 2.9]));
  m.part('breu', {}, (g) => g.box([3.6, -0.7, 0], [0.9, 0.55, 2.4], 0.2).box([4, 2.2, 0], [0.7, 0.35, 1.3], 0.2));
  m.spot([4, -0.7, 1.7], 0xff8a3a);
  m.spot([4.2, -0.7, 0.6], 0xff8a3a);
  m.part('ferro2', {}, (g) => g.cone([4.1, -3.2, 0], [4.4, 3.6, 0], 0.5, 0.4));
  m.pop();
  empunha(m, R, 'rocket', { atira: -8, anda: 5, parado: 20 - f * 4, salta: 10 }[tipo] ?? 0, 'casaco', -1);
  return { w: 76, h: 70, ox: 26, oy: 67, m, dy: 20 };
}
function fallen(tipo, f = 0) {
  const m = model();
  let pose = anda(f, { lean: 9 }),
    esp = [4, 9],
    ang = 58,
    esc = [10, 3.4],
    cap = tipo === 'anda' ? S(f * TAU) * 6 : 0;
  if (tipo === 'guarda') {
    pose = { ...PARADO, lean: 13 };
    esc = [10.4, 1.4];
    esp = [-2, 8];
    ang = 128;
  }
  if (tipo === 'ergue') {
    pose = { ...PARADO, lean: -4 };
    esp = [-1, -9];
    ang = -112;
    esc = [9, 4];
  }
  if (tipo === 'corta') {
    pose = { x: 24, lean: 26, front: { t: 34, k: 30, p: 0 }, back: { t: -26, k: 18, p: 22 } };
    esp = [12, 5];
    ang = 16;
    esc = [2, 7];
  }
  if (tipo === 'volta') {
    // o segundo golpe vem de trás, por baixo
    pose = { lean: 14, twist: 26, front: { t: 26, k: 34, p: 0 }, back: { t: -22, k: 26, p: 14 } };
    esp = [-8, 7];
    ang = 170;
    esc = [9, 5];
    cap = 5;
  }
  if (tipo === 'cansado') {
    pose = { lean: 34, head: 20, front: { t: 40, k: 72, p: 0 }, back: { t: -6, k: 56, p: 22 } };
    esp = [9, 8];
    ang = 58;
    esc = [3, 10];
  }
  if (tipo === 'salta') {
    pose = SALTO;
    esp = [-4, 7];
    ang = 146;
    esc = [11, 0];
    cap = -9;
  }
  const R = rig({ ...pose, x: 28 }, { ...RIG, torso: 13, shoulderW: 5.8, x: 28 });
  m.push(cols(R.F, V.mul(R.U, -1), R.N), R.P);
  m.part('pano', { k: 1, bump: [0.5, 0.35], paint: (p) => (n3(p, 0.24, 14) > 0.64 ? 'casaco2' : null) }, (g) => {
    for (let i = 0; i < 6; i++) {
      const z = (i - 2.5) * 1.9;
      g.cone([-3.6, -11.4, z * 0.8], [-6.4 - Math.abs(cap) * 0.2, 0, z], 1.4, 1.5).cone(
        [-6.4 - Math.abs(cap) * 0.2, 0, z],
        [-8.6 - cap * 0.4 - H(i, 2) * 1.5, 9 + H(i, 7) * 5, z * 1.2],
        1.5,
        0.7,
      );
    }
  });
  m.pop(); // capa rasgada
  corpo(m, R, { placas: true });
  const ombreira = (Sx, s) => {
    m.part('aco', { k: 0.4, bump: [0.15, 0.5], paint: rust }, (g) => g.ball(V.add(Sx, V.add(V.mul(R.N, s * 1), [0, -0.6, 0])), [3.7, 3.1, 3.2]));
    m.part('aco2', {}, (g) => g.ball(V.add(Sx, V.add(V.mul(R.N, s * 1.4), [0, 1.7, 0])), [3.2, 1.7, 2.7]));
  };
  const manopla = (Sx, mao, polo) => {
    const { elbow, hand } = ik(Sx, mao, 7.4, 7.4, polo);
    m.part('malha', { k: 1, bump: [0.4, 1.2] }, (g) => g.cone(Sx, elbow, 2.3, 1.9));
    m.part('aco2', {}, (g) => g.ball(elbow, 2.2));
    m.part('aco', { k: 0.4, paint: rust }, (g) => g.cone(V.mix(elbow, hand, 0.15), V.mix(elbow, hand, 0.82), 2, 1.9).ball(hand, 1.7));
    return hand;
  };
  const escudo = () => {
    const h = manopla(R.shF, [R.shF[0] + esc[0], R.shF[1] + esc[1] + 3, R.shF[2] + 5], [0, 1, -0.4]);
    m.push(rotM(4, tipo === 'corta' ? -64 : -42, tipo === 'guarda' ? -4 : 6), [h[0] + 1, h[1], h[2] + 3]);
    m.part('escudo', { k: 1.4, bump: [0.25, 0.5], paint: (p) => null }, (g) =>
      g.box([0, -3.4, 0], [6.4, 6.6, 1], 1).cone([0, 1, 0], [0, 11.4, 0], 6, 0.8),
    );
    m.pop();
    m.push(rotM(4, tipo === 'corta' ? -64 : -42, tipo === 'guarda' ? -4 : 6), [h[0] + 1, h[1], h[2] + 3]);
    m.part('ferro', { paint: rust }, (g) =>
      g
        .cone([-6.4, -9.8, 0.4], [6.4, -9.8, 0.4], 0.9)
        .cone([-6.6, -9.6, 0.4], [-6, 1.4, 0.4], 0.9)
        .cone([6.6, -9.6, 0.4], [6, 1.4, 0.4], 0.9)
        .cone([-6, 1.4, 0.4], [0, 12, 0.2], 0.9)
        .cone([6, 1.4, 0.4], [0, 12, 0.2], 0.9),
    );
  };
  // elmo fechado com fresta em cruz e chama nos olhos
  m.part('malha', { k: 0.8, bump: [0.4, 1.2] }, (g) => g.cone(V.add(R.neck, V.mul(R.U, -0.6)), R.head, 3, 2.6));
  m.push(cols(R.Fh, V.mul(R.Uh, -1), R.N), R.head);
  m.part('aco', { k: 0.5, bump: [0.15, 0.5], paint: rust }, (g) =>
    g.ball([-0.1, -1.4, 0], [3.9, 3.7, 3.6]).cyl([0, -0.8, 0], [0.2, 3.6, 0], 3.5, 0.6),
  );
  m.part('aco2', {}, (g) =>
    g.box([3.2, 0.6, 0], [0.9, 4, 0.6], 0.3).ring([0.1, 3.4, 0], [0, 1, 0], 3.5, 0.5).cone([-3.4, -2.6, 0], [3, -4.6, 0], 0.5),
  );
  m.part('breu', {}, (g) => g.box([2.6, -0.2, 0], [1.6, 0.62, 3.4], 0.2));
  for (const z of [2.6, 1.6, 0.9, -1.4]) m.spot([3.9, -0.2, z], z === 1.6 ? 0xffd070 : 0xff7a2a);
  for (const [y, z] of [
    [1.8, 1.5],
    [1.8, 2.7],
    [2.9, 2.1],
  ])
    m.spot([3.6, y, z], 0x120c12, { glow: false });
  m.pop();
  ombreira(R.shF, -1);
  escudo();
  m.part('ouro', {}, (g) => {
    g.ring([0, -2.4, 1.2], [0, 0, 1], 2.7, 0.55);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      g.cone([K(a) * 3.5, -2.4 + S(a) * 3.5, 1.1], [K(a) * 4.8, -2.4 + S(a) * 4.8, 1.1], 0.45, 0.2);
    }
    g.cone([0, -7.6, 1.3], [0, 6.4, 1.3], 0.5, 0.3);
  });
  m.pop();
  const h = manopla(R.shN, [R.shN[0] + esp[0], R.shN[1] + esp[1], R.shN[2] + 3], tipo === 'ergue' ? [-0.8, -0.2, 0.6] : [-0.6, 0.8, 0.5]);
  m.push(rotM(0, 0, ang), [h[0], h[1], h[2] + 1]);
  m.part('lamina', { k: 0.2 }, (g) => g.box([13, 0, 0], [10, 1.05, 0.5], 0.4).cone([22, 0, 0], [25.4, 0, 0], 0.9, 0.2));
  m.part('aco2', {}, (g) => g.box([13, 0, 0.5], [8.6, 0.3, 0.3], 0.1).box([2.8, 0, 0], [0.7, 4, 0.8], 0.4));
  m.part('couro', {}, (g) => g.cyl([-3.4, 0, 0], [2.4, 0, 0], 0.75));
  m.part('aco2', {}, (g) => g.ball([-4.2, 0, 0], 1.2));
  m.pop();
  ombreira(R.shN, 1);
  return { w: 96, h: 72, ox: 42, oy: 69, m, dx: 12, dy: 22 };
}
function wraith(tipo, f = 0) {
  const m = model();
  const an = f * TAU,
    cx = 26,
    y0 = 8 + S(an) * 1.2,
    at = tipo === 'ataca';
  const pin = (p) => (n3(p, 0.22, 6) > 0.62 ? 'manto2' : null);
  m.push(rotM(0, -26, at ? 6 : 10), [cx, y0, 0]);
  m.part('manto', { k: 3, bump: [0.5, 0.26], paint: pin }, (g) => {
    g.ball([0, 11.5, 0], [5.2, 4.4, 7]).cone([-0.4, 13, 0], [-2.4, 27, 0], 6, 6.6);
  });
  for (let i = 0; i < 9; i++) {
    const z = (i - 4) * 1.5,
      o = S(an + i * 0.9) * 1.6,
      L = 8 + H(i, 4) * 8;
    m.part(i % 3 ? 'manto' : 'manto2', { k: 0.6, bump: [0.35, 0.4] }, (g) =>
      g
        .cone([-2 - Math.abs(z) * 0.1, 26, z], [-4.4 + o * 0.6, 26 + L * 0.6, z * 1.15], 2, 1.5)
        .cone([-4.4 + o * 0.6, 26 + L * 0.6, z * 1.15], [-7.4 + o * 1.6, 27 + L, z * 1.3], 1.5, 0.3),
    );
  } // barra que se desfaz
  for (let i = -2; i <= 2; i++)
    m.part('manto', { k: 0.8, paint: pin }, (g) =>
      g.cone([4.6 - Math.abs(i) * 0.7, 13, i * 2.2], [3.4 - Math.abs(i), 29 + H(i + 5, 2) * 4, i * 2.6], 1.3, 0.9),
    ); // pregas
  m.part('luz', {}, (g) => g.ball([4.6, 14.6, 0.4], [1.2, 1.7, 1.3]));
  for (let i = 0; i < 3; i++) m.part('osso', {}, (g) => g.ring([2.6, 12.6 + i * 2, 0], [0.2, 1, 0], 3.7 - i * 0.3, 0.45)); // peito aberto com luz dentro
  // capuz fundo e crânio aceso
  m.part('manto', { k: 1.6, bump: [0.35, 0.3], paint: pin }, (g) =>
    g
      .ball([-0.6, 3.4, 0], [5.6, 6, 5.4])
      .cone([-3, 0, 0], [-8.4, 1.6, 0], 3, 0.8)
      .ball([-0.4, 9, 0], [5, 3, 6])
      .ball([4.4, 4.2, 0], [3.6, 4.4, 3.5], undefined, true),
  );
  m.part('forro', {}, (g) => g.ball([0.8, 4, 0], [3.4, 4.4, 3.6]));
  m.part('osso', { k: 0.6, bump: [0.12, 0.7] }, (g) => g.ball([2.4, 3, 0], [2.5, 2.7, 2.4]).ball([3.6, 5.2, 0], [1.4, 1.4, 1.5]));
  m.part('forro', {}, (g) =>
    g
      .ball([4.2, 3.4, 1.15], [0.9, 1, 0.8])
      .ball([4.2, 3.4, -1.15], [0.9, 1, 0.8])
      .ball([4.6, 7 + (at ? 1 : 0), 0], [0.9, 0.7 + (at ? 0.9 : 0), 1]),
  );
  for (const z of [1.2, -1.2]) {
    m.spot([4.8, 3.4, z], 0xf0e0ff);
    m.spot([4.8, 4.4, z], 0xa06aff);
  }
  const mao = (Sx, P, s) => {
    const { elbow, hand } = ik(Sx, P, 7, 7, [-0.4, 0.9, s * 0.4]);
    m.part('manto', { k: 1, bump: [0.35, 0.4], paint: pin }, (g) => g.cone(Sx, elbow, 2.6, 2.4).cone(elbow, V.mix(elbow, hand, 0.5), 2.4, 2.8));
    for (let i = 0; i < 3; i++)
      m.part('manto2', {}, (g) =>
        g.cone(
          V.add(V.mix(elbow, hand, 0.3 + i * 0.12), [0, 1.6, 0]),
          V.add(V.mix(elbow, hand, 0.3 + i * 0.12), [-0.8, 5.4 + H(i, 9) * 3, 0]),
          1,
          0.25,
        ),
      );
    m.part('osso', { k: 0.4 }, (g) => g.cone(V.mix(elbow, hand, 0.45), hand, 0.75, 0.7).ball(hand, 1.1));
    const u = V.norm(V.sub(hand, elbow));
    for (let i = -1; i <= 2; i++)
      m.part('osso', {}, (g) => g.cone(hand, V.add(V.add(hand, V.mul(u, 3.4)), [0.2, (i - 0.5) * 1.3, (i - 0.5) * 0.6]), 0.48, 0.22));
    return hand;
  };
  mao([0.6, 10.6, -5.6], at ? [15, 7, -3] : [10, 19 + S(an) * 0.8, -4], -1);
  const h = mao([0.6, 10.6, 5.6], at ? [14.4, 7.6, 4] : [8.6, 20.4 - S(an) * 0.8, 6], 1);
  if (at) {
    m.part('luz', {}, (g) => g.ball([h[0] + 5, h[1] - 2.4, h[2] - 3], 3.2));
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + f;
      m.spot([h[0] + 5 + K(a) * 4.8, h[1] - 2.4 + S(a) * 4.8, h[2] + 2], i % 2 ? 0xa06aff : 0xe8d8ff);
    }
  }
  m.pop();
  // Flutua: a linha dos "pés" fica acima da barra do manto, para a cabeça cair dentro da área de acerto
  return { w: 60, h: 56, ox: 26, oy: 43, m };
}
const seis = (fn) => [0, 1, 2, 3, 4, 5].map((i) => () => fn('anda', i / 6));
/** Armados: andando, mirando, atirando, parado com a arma baixa (respirando) e no ar */
const armado = (fn) => [...seis(fn), () => fn('mira'), () => fn('atira'), () => fn('parado', 0), () => fn('parado', 1), () => fn('salta')];
/** Folhas: materiais e quadros na ordem das animações (src/art/anims.ts) */
export const UNDEAD = {
  gunner: { mats: clarear(MATS.gunner, 0.42), frames: armado(gunner) },
  sentry: { mats: clarear(MATS.sentry, 0.45), frames: armado(sentry) },
  herald: { mats: clarear(MATS.herald, 0.5), frames: armado(herald) },
  fallen: { mats: clarear(MATS.fallen, 0.25), frames: [...seis(fallen), ...['guarda', 'ergue', 'corta', 'volta', 'cansado', 'salta'].map((tipo) => () => fallen(tipo))] },
  wraith: {
    mats: clarear(MATS.wraith, 0.35),
    frames: [...[0, 1, 2, 3, 4, 5].map((i) => () => wraith('paira', i / 6)), () => wraith('ataca', 0), () => wraith('ataca', 0.3)],
  },
};
