// O braço da Abominação, que toma o lugar do braço esquerdo do Fulanov no Ato 2. Quatro formas: garra, tentáculo, bocarra e
// poder roubado (a mão com o olho na palma, que imita o monstro devorado).
// Níveis: Mk I = carne crua; Mk II = placas de quitina preta e farpas de osso; Mk III = carne carbonizada, rachada de brasa.
import { fang, n3, veia } from './anatomy.mjs';
import { mat } from './develop.mjs';
import { ik } from './limbs.mjs';
import { rad, rotM, V } from './sculpt.mjs';

const { sin, cos, max, min, floor } = Math;
const INK = 0x0b0d14;

/** Curva suave pelos pontos (Catmull-Rom), `n` trechos por vão */
function smooth(pts, n = 4) {
  const at = (i) => pts[max(0, min(pts.length - 1, i))];
  const out = [];
  for (let i = 0; i < pts.length - 1; i++)
    for (let k = 0; k < n; k++) {
      const u = k / n;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      out.push([0, 1, 2].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * u + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * u * u + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * u ** 3)));
    }
  out.push(at(pts.length - 1));
  return out;
}

export const ARM_MATS = (t) => ({
  musculo: mat([0xa83e36, 0x8c2c30, 0x3e2228][t], { shadow: [0x2a0818, 0x22061a, 0x12060e][t], spec: 0.35, gloss: 9 }),
  musculo2: mat([0x701f28, 0x521722, 0x24141a][t], { shadow: 0x1c0616, spec: 0.3 }),
  veia: mat([0x3c1a3a, 0x2c1230, 0xff8a30][t], t === 2 ? { glow: true, shadow: 0x9a2a10, light: 0xffd070 } : {}),
  quitina: mat([0x4a2630, 0x26222e, 0x1c181e][t], { shadow: 0x08060e, spec: 0.8, gloss: 14, hard: true }),
  fresta: mat([0xc04a3a, 0xff4a3a, 0xffa040][t], { glow: true, shadow: 0x6a1010, light: [0xff9a80, 0xff9a80, 0xffe8a0][t] }),
  osso: mat([0xd8caa0, 0xe4d8b8, 0xf0dcb0][t], { shadow: 0x3a2234, cool: 0.4, spec: 0.2 }),
  garra: mat([0xe4d8b4, 0xe8e0d0, 0xf6d8a0][t], { shadow: 0x4a2a34, spec: 0.45 }),
  iris: mat([0xf0a020, 0xff5a30, 0xffe27a][t], { glow: true, shadow: 0x7a1a08, light: 0xfff0b0 }),
  goela: mat([0x2a060e, 0x1e0410, 0xb83a14][t], t === 2 ? { glow: true, shadow: 0x5a1408, light: 0xffb040 } : {}),
  lingua: mat([0xc04a58, 0xa83850, 0xff8a40][t], { spec: 0.5, gloss: 7, ...(t === 2 ? { glow: true } : {}) }),
  gengiva: mat([0x8a2430, 0x6a1a2a, 0x3a1a1e][t], { spec: 0.45 }),
  ventosa: mat([0xe0b090, 0xd8a090, 0xffc070][t], { spec: 0.4 }),
  poder: mat(0x9adcff, { glow: true, shadow: 0x2a5ab0, light: 0xffffff }),
});

/** Do ombro ao pulso: carne, veias, espinhos do cotovelo, o olho do antebraço e o que muda com o nível */
function limb(m, S, H, t, paint) {
  const { elbow, hand } = ik(S, H, 7.6, 8, [-0.35, 1, 0.5]);
  const mid = V.mix(elbow, hand, 0.55);
  m.part('musculo', { k: 1.4, bump: [0.35, 0.5], paint }, (g) =>
    g.cone(S, elbow, 2.3, 2.7).cone(elbow, mid, 2.9, 3.7).cone(mid, hand, 3.7, 2.9).ball(V.mix(S, elbow, 0.5), [2.8, 2.8, 2.7]),
  );
  const along = V.norm(V.sub(hand, elbow));
  const out = V.norm(V.cross(along, [0, 0, 1]));
  const back = V.mul(along, -1);
  // Farpas nas costas do antebraço: mais e maiores a cada nível
  const spurs = [
    [[0.05, 5], [0.38, 4.2], [0.7, 3.2]],
    [[0, 6.6], [0.28, 6], [0.56, 5], [0.84, 3.8]],
    [[-0.05, 9], [0.22, 7.8], [0.5, 6.4], [0.8, 4.6]],
  ][t];
  for (const [u, l] of spurs) {
    const p = V.mix(elbow, hand, u);
    fang(m, 'osso', V.add(p, V.mul(out, -2)), V.add(p, V.add(V.mul(out, -2 - l), V.mul(back, l * 0.55))), 1.25 + t * 0.15, 'musculo2');
  }
  if (t) {
    // Placas de quitina por cima do braço, com a fresta acesa entre elas
    for (const [u, r] of [[0.12, 2.5], [0.5, 2.7], [0.86, 2.1]]) {
      const p = V.add(V.mix(elbow, hand, u), V.add(V.mul(out, -1.3), [0, 0, 1.6]));
      m.part('quitina', { k: 0.4 }, (g) => g.cone(p, V.add(p, V.add(V.mul(along, 2.6), V.mul(out, -0.5))), r, r * 0.55));
    }
    m.part('quitina', { k: 0.5 }, (g) => g.ball(V.add(S, [0, -0.6, 0.6]), [3.1, 2.8, 2.6]));
    const o = V.add(V.mix(elbow, hand, 0.34), V.add(V.mul(out, 1), [0, 0, 3.2]));
    m.part('fresta', {}, (g) => g.cone(o, V.add(o, V.mul(along, 3.4)), 0.55, 0.3));
  }
  if (t === 2) for (const s of [-1, 0.2]) fang(m, 'osso', V.add(S, [s * 1.4, -1.6, 0.4]), V.add(S, [s * 4.6 - 1.4, -6.8 - s, 0.4]), 1.35, 'quitina');
  // Olhos do antebraço
  const eyes = [[0.45], [0.3, 0.72], [0.22, 0.52, 0.8]][t];
  eyes.forEach((u, i) => {
    const e = V.add(V.mix(elbow, hand, u), V.add(V.mul(out, i % 2 ? 1.2 : -0.2), [0, 0, 3.1]));
    const r = i ? 0.95 : 1.35;
    m.part('musculo2', {}, (g) => g.ball(e, [r + 0.75, r + 0.45, 1.2]));
    m.part('iris', {}, (g) => g.ball(V.add(e, [0, 0, 0.7]), r));
    m.spot(V.add(e, [-0.2, -0.5, 2]), INK, { h: i ? 1 : 2, bias: 9, glow: false });
  });
  return hand;
}

/** Dedos com garras; `open` = 0 fechados a 1 abertos */
function fingers(m, open, t, paint, reach = 1) {
  const long = reach * [1, 1.14, 1.3][t];
  const list = [[-2.6, 0.6, -1], [-0.6, 2, -0.34], [1.4, 1.4, 0.4], [3, -0.6, 1.15]];
  if (t === 2) list.push([-3.6, -0.8, -1.5]);
  list.forEach(([y, z, s], i) => {
    const w = 0.35 + open * 0.75;
    const l = long * (i > 2 ? 0.74 : 1);
    const pts = smooth([
      [4.4, y * 0.8, z],
      [4.4 + 5 * l, y + s * 3.4 * w, z],
      [4.4 + 9 * l, y + s * 4.6 * w, z],
      [4.4 + 13.6 * l, y + s * (open ? 2.4 : 1) * w + 1.4, z],
    ]);
    m.part(t ? 'quitina' : 'musculo', { k: 0.6, paint: t ? null : paint }, (g) => {
      for (let q = 0; q < 5; q++) g.cone(pts[q], pts[q + 1], 1.7 - q * 0.12, 1.6 - q * 0.12);
    });
    m.part('garra', { k: 0.4 }, (g) => {
      for (let q = 5; q < pts.length - 1; q++) g.cone(pts[q], pts[q + 1], 1.45 + t * 0.12 - (q - 5) * 0.17, max(0.3, 1.3 + t * 0.12 - (q - 5) * 0.18));
    });
    if (t === 2) m.spot(V.add(pts[4], [0, 0, 2]), 0xffb040, { bias: 9 });
  });
}

/** Tentáculo: ventosas por dentro e, nos níveis, ganchos de osso */
function tentacle(m, pts, r0, r1, t, paint, z = 0) {
  const p = smooth(pts.map(([x, y]) => [x, y, z]), 5);
  const r = (i) => r0 + ((r1 - r0) * i) / (p.length - 1);
  m.part('musculo', { k: 0.7, bump: [0.3, 0.5], paint }, (g) => {
    for (let i = 0; i < p.length - 1; i++) g.cone(p[i], p[i + 1], r(i), r(i + 1));
  });
  for (let i = 2; i < p.length - 1; i += 2) {
    const d = V.norm(V.sub(p[i + 1], p[i - 1]));
    const side = [d[1], -d[0], 0];
    m.part('ventosa', {}, (g) => g.ball(V.add(p[i], V.add(V.mul(side, -r(i) * 0.7), [0, 0, r(i) * 0.6])), r(i) * 0.36));
    if (t && i % 4 === 0) fang(m, 'garra', V.add(p[i], V.mul(side, r(i) * 0.6)), V.add(p[i], V.add(V.mul(side, r(i) + 2.2 + t), V.mul(d, 1.4))), 0.8, 'musculo2');
  }
}

const HANDS = {
  claw(m, open, t, paint) {
    m.part(t ? 'quitina' : 'musculo', { k: 1.2, bump: [0.3, 0.5], paint: t ? null : paint }, (g) => g.ball([2.4, 0, 0], [3.8, 3.6, 3.2]));
    if (t) m.part('fresta', {}, (g) => g.cone([0.4, 1.4, 3], [4.6, 0.4, 3], 0.5, 0.35));
    fingers(m, open, t, paint);
  },
  // Enrolado no pulso (0) ou a raiz aberta de onde a carne sai (1: o jogo desenha o resto)
  tentacle(m, open, t, paint) {
    m.part('musculo', { k: 1.2, bump: [0.3, 0.5], paint }, (g) => g.cone([-1, 0, 0], [4, 0, 0], 3.4, 3));
    if (t) m.part('quitina', { k: 0.4 }, (g) => g.ring([0.6, 0, 0], [1, 0, 0], 3.7, 0.9));
    if (open) {
      for (const [y, s] of [[-2.4, -1], [2.4, 1]]) {
        tentacle(m, [[3, y * 0.6], [7, y + s * 2.6], [11 + t, y + s * 3.6], [13 + t * 1.6, y + s * 1.4]], 1.7, 0.5, t, paint, 1);
        fang(m, 'garra', [3.4, y, 2], [8.4 + t, y + s * 1.6, 2], 1.2, 'musculo2');
      }
      m.part('goela', {}, (g) => g.ball([4.2, 0, 1.2], [1.8, 2.2, 2.2]));
      return;
    }
    tentacle(m, [[2, 0], [8, -3.6], [13 + t, -1.8], [14 + t, 3.6], [9.4, 5.8], [6.4, 2.8], [9, 0.8]], 3.1, 0.7, t, paint, 1.4);
    if (t) tentacle(m, [[2, 1.4], [6, 5], [9 + t, 9.4], [6, 12]], 1.7, 0.45, t, paint, 0.2);
    if (t === 2) tentacle(m, [[2, -1.4], [5, -5.6], [10, -8.6], [15, -7.4]], 1.7, 0.45, t, paint, 0.2);
  },
  maw(m, open, t, paint) {
    const big = [1, 1.08, 1.18][t];
    m.part('goela', {}, (g) => g.ball([5, 0, 0], [5, 2.4 + open * 3.6, 3.4]));
    for (const s of [-1, 1]) {
      const jaw = smooth([
        [0, s * 1.6, 0],
        [6 * big, s * (3 + open * 4.4), 0],
        [12 * big, s * (2.6 + open * 6.6), 0],
        [17 * big, s * (0.8 + open * 6), 0],
      ]);
      m.part(t && s < 0 ? 'quitina' : 'musculo', { k: 0.8, bump: [0.35, 0.5], paint: t && s < 0 ? null : paint }, (g) => {
        for (let q = 0; q < jaw.length - 1; q++) g.cone(jaw[q], jaw[q + 1], 3.5 - q * 0.19, 3.3 - q * 0.19);
      });
      m.part('gengiva', { k: 0.5 }, (g) => {
        for (let q = 4; q < jaw.length - 1; q++) g.cone(V.add(jaw[q], [0, -s * 1.6, 1.4]), V.add(jaw[q + 1], [0, -s * 1.4, 1.2]), 1.2, 1.05);
      });
      for (let q = 4; q < jaw.length; q++) {
        const p = V.add(jaw[q], [0, -s * 1.8, 2]);
        fang(m, 'garra', p, V.add(p, [0.8, -s * (q % 2 ? 4.4 : 3) * (0.55 + open * 0.45) * big, 0.2]), 0.95 + t * 0.12, 'gengiva');
      }
      // Chifres para trás, na raiz da mandíbula de cima
      if (t && s < 0) for (const [x, l] of t === 2 ? [[2, 7], [6, 5.6], [10, 4]] : [[3, 5], [7.4, 3.8]]) fang(m, 'osso', [x, -3 - open * 3, 1], [x - l * 0.8, -4.6 - l - open * 3, 1], 1.2, 'quitina');
    }
    if (open > 0.3)
      m.part('lingua', { k: 0.6 }, (g) => {
        const p = smooth([[3, 1, 1], [9, 1.6, 1.6], [14, -0.6, 1.6], [18 + open * 2, 1.6, 1.6]], 3);
        for (let q = 0; q < p.length - 1; q++) g.cone(p[q], p[q + 1], 1.8 - q * 0.13, 1.7 - q * 0.13);
      });
    for (const y of t === 2 ? [-1, 1, -2] : [-1, 1]) {
      const at = y === -2 ? [5.4, -5.2 - open * 2.4, 2.4] : [1.6, y * (3.4 + open), 2.6];
      m.part('musculo2', {}, (g) => g.ball(at, [2, 1.7, 1.4]));
      m.part('iris', {}, (g) => g.ball(V.add(at, [0.2, 0, 0.8]), 1.15));
    }
  },
  // Poder roubado: palma aberta com o olho que guarda o que foi devorado (o jogo pinta a cor em volta)
  stolen(m, open, t, paint) {
    m.part('musculo', { k: 1.2, bump: [0.3, 0.5], paint: (p) => (veia(p, 0.2, 9) < 0.03 ? 'poder' : paint(p)) }, (g) => g.ball([2.8, 0, 0], [4.2, 4.2, 3.2]));
    if (t) for (const s of [-1, 1]) m.part('quitina', { k: 0.4 }, (g) => g.cone([0, s * 3.4, 1], [5, s * 4.4, 1], 1.5, 0.9));
    fingers(m, 0.35 + open * 0.65, t, paint, 0.8);
    m.part('musculo2', {}, (g) => g.ball([3.4, 0.2, 2.8], [2.9 + t * 0.2, 2.5 + open * 0.4, 1.3]));
    m.part('poder', {}, (g) => g.ball([3.6, 0.2, 3.5], [2.1 + t * 0.2, 1 + open * 1.1, 1.3]));
    m.spot([3.6, 0.2, 9], INK, { w: 1, h: open ? 3 : 2, bias: 9, glow: false });
  },
};
/** Formas e o quanto cada desenho abre: [abertura, distância do ombro ao pulso] */
export const ARM_FORMS = {
  claw: [[0.12, 12], [1, 14]],
  tentacle: [[0, 12], [1, 14]],
  maw: [[0, 13], [0.5, 14], [1, 14]],
  stolen: [[0, 12], [1, 14]],
};

/** O braço na forma `id`, no nível `t`, com o ombro em S e o pulso na direção `ang` (graus); `state` = qual desenho */
export function cursedArm(m, id, state, t, S, ang) {
  const [open, reach] = ARM_FORMS[id][state];
  const a = rad(ang);
  const paint = (p) => (veia(p, 0.16, 5) < (t === 2 ? 0.035 : 0.02) ? 'veia' : n3(p, 0.3, 4) > 0.6 ? 'musculo2' : null);
  const hand = limb(m, S, [S[0] + cos(a) * reach, S[1] + sin(a) * reach, S[2] + 2], t, paint);
  m.push(rotM(0, 0, ang), hand);
  HANDS[id](m, open, t, paint);
  m.pop();
}
