// O braço da Abominação, que toma o lugar do braço esquerdo do Fulanov no Ato 2. Quatro formas, cada uma com corpo e cor dela:
//  - garra: carne crua, vermelha, com garras de osso;
//  - tentáculo: violeta e liso, sem cotovelo, cheio de ventosas;
//  - bocarra: um pescoço pálido em gomos com uma cabeça de osso, dentes e língua;
//  - glândula: bolsas de ácido que brilham e um bico que cospe.
// Níveis: Mk I = carne; Mk II = placas de quitina, farpas e frestas acesas; Mk III = carne escura rachada de luz.
import { fang, n3, veia } from './anatomy.mjs';
import { mat } from './develop.mjs';
import { ik } from './limbs.mjs';
import { rad, rotM, V } from './sculpt.mjs';

const { sin, cos, max, min } = Math;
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

// ---------- cores ----------
/** Cada cor nos três níveis; `lume` = a luz das rachaduras do Mk III (e das frestas) */
const TONES = {
  claw: {
    musculo: [0xa83e36, 0x8c2c30, 0x3e2228], musculo2: [0x701f28, 0x521722, 0x24141a], sombra: [0x2a0818, 0x22061a, 0x12060e], veia: [0x3c1a3a, 0x2c1230],
    quitina: [0x4a2630, 0x26222e, 0x1c181e], fresta: [0xc04a3a, 0xff4a3a, 0xffa040], osso: [0xd8caa0, 0xe4d8b8, 0xf0dcb0], garra: [0xe4d8b4, 0xe8e0d0, 0xf6d8a0],
    iris: [0xf0a020, 0xff5a30, 0xffe27a], lume: 0xff8a30, brasa: 0x9a2a10, clara: 0xffd070,
  },
  tentacle: {
    musculo: [0x80529c, 0x5e3c92, 0x322448], musculo2: [0x583678, 0x402870, 0x1e1632], sombra: [0x1c0c38, 0x160a34, 0x0c081c], veia: [0x34185a, 0x2c1258],
    quitina: [0x3a2a52, 0x2c2644, 0x1c182a], fresta: [0xb070e0, 0xc88aff, 0xe4b0ff], osso: [0xd8cce0, 0xe2d6ec, 0xf2e4ff], garra: [0xd8cce0, 0xe2d6ec, 0xf2e4ff],
    iris: [0xf0d040, 0xf0d040, 0xffffff], lume: 0xc070ff, brasa: 0x5a1c9a, clara: 0xf0c8ff,
  },
  maw: {
    musculo: [0xb89c88, 0x9c8676, 0x4c4038], musculo2: [0x8c6a64, 0x6e524e, 0x2e2422], sombra: [0x3a1a2c, 0x2c1626, 0x140c10], veia: [0x86404c, 0x6a2c38],
    quitina: [0xd8ccac, 0xe0d8c2, 0x4a3e38], fresta: [0xd05a50, 0xff6a50, 0xffc860], osso: [0xe4dabc, 0xece4cc, 0xf6ecc8], garra: [0xf6f0dc, 0xfaf6e8, 0xfff0c0],
    iris: [0xff5a3a, 0xff4a30, 0xffe890], lume: 0xffb030, brasa: 0x9a4a08, clara: 0xffe8a0,
  },
  gland: {
    musculo: [0x7c8650, 0x586844, 0x2a3224], musculo2: [0x565c34, 0x3a462e, 0x1a2018], sombra: [0x1c2016, 0x121a14, 0x080c0a], veia: [0x3a4a1c, 0x28381a],
    quitina: [0x3e4834, 0x28322c, 0x181e1a], fresta: [0xa8d83a, 0xb8f040, 0xd4ff6a], osso: [0xd4d0a0, 0xdcdcb4, 0xecf4c0], garra: [0xd4d0a0, 0xdcdcb4, 0xecf4c0],
    iris: [0xffe060, 0xffe060, 0xffffc0], lume: 0xa8f030, brasa: 0x3a7008, clara: 0xf0ffb0,
  },
};
/** Materiais de uma forma num nível */
export function ARM_MATS(id, t) {
  const c = TONES[id];
  const burning = t === 2;
  const glow = { glow: true, shadow: c.brasa, light: c.clara };
  return {
    musculo: mat(c.musculo[t], { shadow: c.sombra[t], spec: 0.35, gloss: 9 }),
    musculo2: mat(c.musculo2[t], { shadow: c.sombra[t], spec: 0.3 }),
    veia: burning ? mat(c.lume, glow) : mat(c.veia[t]),
    quitina: mat(c.quitina[t], { shadow: id === 'maw' ? c.sombra[t] : 0x08060e, spec: id === 'maw' ? 0.35 : 0.8, gloss: 14, hard: true }),
    fresta: mat(c.fresta[t], { ...glow, light: c.clara }),
    osso: mat(c.osso[t], { shadow: 0x3a2234, cool: 0.4, spec: 0.2 }),
    garra: mat(c.garra[t], { shadow: 0x4a2a34, spec: 0.45 }),
    iris: mat(c.iris[t], { glow: true, shadow: c.brasa, light: 0xfff0b0 }),
    goela: mat([0x3a0814, 0x2c0410, 0xc06a14][t], burning ? { glow: true, shadow: 0x5a2008, light: 0xffd060 } : {}),
    lingua: mat([0xd0505e, 0xb83c54, 0xffa040][t], { spec: 0.5, gloss: 7, ...(burning ? { glow: true } : {}) }),
    gengiva: mat([0xa83a4a, 0x8a2838, 0x5a2a1c][t], { spec: 0.45 }),
    ventosa: mat([0xecc0cc, 0xf0b8d4, 0xd48aff][t], { spec: 0.4, ...(burning ? { glow: true, shadow: c.brasa } : {}) }),
    // Bolsas: a pele esticada e, dentro, o ácido aceso
    bolsa: mat([0x8aa83a, 0x6e9a30, 0x47741e][t], { shadow: 0x1e2c0c, light: [0xf4ffc0, 0xe0ff90, 0xc0ff60][t], warm: 0.3, spec: [0.9, 0.8, 0.5][t], gloss: 7 }),
    acido: mat([0xc4e43c, 0xb8f030, 0xa8ff20][t], { glow: true, shadow: [0x5a7a14, 0x4a8012, 0x3a8c08][t], light: [0xfbffd8, 0xf4ffb0, 0xe8ff90][t] }),
    bico: mat([0xa88866, 0x8e6e56, 0x4a3e30][t], { shadow: 0x20180e, spec: 0.5, gloss: 8 }),
  };
}

// ---------- do ombro ao pulso ----------
const bones = (S, H) => ik(S, H, 7.6, 8, [-0.35, 1, 0.5]);

/** Garra: braço de músculo com veias, espinhos no cotovelo e olhos no antebraço */
function clawLimb(m, S, H, t, paint) {
  const { elbow, hand } = bones(S, H);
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

/** Membro mole pelos pontos `p`, de raio `r0` a `r1`; ventosas do lado `under` (1: embaixo de quem anda por ele) */
function hose(m, p, r0, r1, t, paint, { under = 1, step = 2, hooks = t, from = 1 } = {}) {
  const r = (i) => r0 + ((r1 - r0) * i) / (p.length - 1);
  m.part('musculo', { k: 0.7, bump: [0.22, 0.5], paint }, (g) => {
    for (let i = 0; i < p.length - 1; i++) g.cone(p[i], p[i + 1], r(i), r(i + 1));
  });
  for (let i = from; i < p.length - 1; i += step) {
    const d = V.norm(V.sub(p[i + 1], p[i - 1] ?? p[i]));
    const side = [d[1] * under, -d[0] * under, 0];
    m.part('ventosa', {}, (g) => g.ball(V.add(p[i], V.add(V.mul(side, -r(i) * 0.78), [0, 0, r(i) * 0.62])), max(0.5, r(i) * 0.4)));
    if (hooks && i % (step * 2) === from % (step * 2)) fang(m, 'garra', V.add(p[i], V.mul(side, r(i) * 0.6)), V.add(p[i], V.add(V.mul(side, r(i) + 2 + hooks), V.mul(d, 1.6))), 0.75 + hooks * 0.08, 'musculo2');
  }
}
/** Tentáculo: sem osso nem cotovelo, faz um S do ombro até o pulso */
function tentacleLimb(m, S, H, t, paint) {
  const { hand } = bones(S, H);
  const along = V.norm(V.sub(hand, S));
  const out = V.norm(V.cross(along, [0, 0, 1]));
  const p = smooth([S, V.add(V.mix(S, hand, 0.34), V.mul(out, 2.6)), V.add(V.mix(S, hand, 0.72), V.mul(out, -0.6)), hand], 3);
  hose(m, p, 3.7, 3.5, t, paint, { hooks: 0, step: 2 });
  if (t) {
    m.part('quitina', { k: 0.5 }, (g) => g.ball(V.add(S, [0, -0.4, 0.6]), [3.6, 3.3, 3]));
    for (const u of t === 2 ? [2, 5, 7] : [3, 6]) m.part('quitina', { k: 0.3 }, (g) => g.ring(p[u], V.sub(p[u + 1], p[u - 1]), 3.4, 0.75));
  }
  return hand;
}

/** Pescoço da bocarra: grosso, pálido, em gomos */
function neckLimb(m, S, H, t, paint) {
  const { elbow, hand } = bones(S, H);
  const p = smooth([S, V.mix(elbow, V.mix(S, hand, 0.5), 0.35), hand], 4);
  const r = (i) => 3.1 + 1.5 * (i / (p.length - 1));
  m.part('musculo', { k: 1, bump: [0.28, 0.5], paint }, (g) => {
    for (let i = 0; i < p.length - 1; i++) g.cone(p[i], p[i + 1], r(i), r(i + 1));
  });
  for (let i = 1; i < p.length - 1; i += 2) {
    const d = V.sub(p[i + 1], p[i - 1]);
    m.part(t ? 'quitina' : 'musculo2', { k: 0.3 }, (g) => g.ring(p[i], d, r(i) - 0.15, t ? 1 : 0.8));
    if (!t) continue;
    // Espinha de osso nas costas do pescoço
    const n = V.norm(d);
    const up = [n[1], -n[0], 0];
    fang(m, 'osso', V.add(p[i], V.mul(up, r(i) * 0.7)), V.add(p[i], V.add(V.mul(up, r(i) + 2.6 + t * 1.6), V.mul(n, -2.4))), 1.15 + t * 0.12, 'quitina');
  }
  return hand;
}

/** Bolsa cheia de ácido: a pele, o miolo aceso e o brilho em cima */
function sac(m, c, r, full = 1) {
  m.part('bolsa', {}, (g) => g.ball(c, r));
  m.part('acido', {}, (g) => g.ball(V.add(c, [r * 0.16, r * (0.42 - 0.2 * full), r * 0.62]), [r * 0.6, r * (0.3 + 0.22 * full), r * 0.5]));
  m.spot(V.add(c, [-r * 0.42, -r * 0.46, r + 1]), 0xfbffe0, { bias: 9 });
}
/** Braço da glândula: fino, com as bolsas de ácido em cima e um cano por baixo; `full` = quanto elas estão cheias */
function glandLimb(m, S, H, t, paint, full) {
  const { elbow, hand } = bones(S, H);
  m.part('musculo', { k: 1.2, bump: [0.3, 0.5], paint }, (g) => g.cone(S, elbow, 2.4, 2.5).cone(elbow, hand, 2.6, 2.9));
  const along = V.norm(V.sub(hand, elbow));
  const out = V.norm(V.cross(along, [0, 0, 1]));
  const over = V.mul(out, -1);
  const sacs = [
    [[0.16, 3.5], [0.72, 2.9]],
    [[0, 3.6], [0.44, 3.4], [0.86, 2.7]],
    [[-0.1, 4.2], [0.36, 3.9], [0.8, 3.1]],
  ][t];
  for (const [u, r0] of sacs) {
    const r = r0 * (0.74 + 0.26 * full);
    const c = V.add(V.mix(elbow, hand, u), V.add(V.mul(over, 2.2 + r * 0.62), [0, 0, 1.2]));
    m.part('musculo2', { k: 0.5 }, (g) => g.cone(V.mix(elbow, hand, u), c, 2.1, 1.6));
    sac(m, V.add(c, V.mul(over, 0.4)), r, full);
  }
  // O cano que leva o ácido ao bico
  const low = (u, d) => V.add(V.mix(elbow, hand, u), V.add(V.mul(out, d), [0, 0, 2]));
  m.part(t ? 'fresta' : 'veia', { k: 0.4 }, (g) => g.cone(low(-0.1, 1.4), low(0.45, 2.6), 0.75).cone(low(0.45, 2.6), low(1.1, 1.4), 0.75));
  if (t) {
    m.part('quitina', { k: 0.5 }, (g) => g.ball(V.add(S, [0, -0.6, 0.6]), [3.1, 2.8, 2.6]).cone(low(0.1, 0.4), low(0.5, 0.4), 2.1, 1.7));
    for (const u of t === 2 ? [0.1, 0.42, 0.74] : [0.2, 0.62]) fang(m, 'osso', low(u, 1.8), low(u - 0.18, 5 + t), 1.05, 'quitina');
  }
  return hand;
}

// ---------- mão ----------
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

/** Ponta mole pelos pontos [x, y], na profundidade `z` */
const curl = (m, pts, r0, r1, t, paint, z = 0, opts = {}) => hose(m, smooth(pts.map(([x, y]) => [x, y, z]), 5), r0, r1, t, paint, opts);

const HANDS = {
  claw(m, open, t, paint) {
    m.part(t ? 'quitina' : 'musculo', { k: 1.2, bump: [0.3, 0.5], paint: t ? null : paint }, (g) => g.ball([2.4, 0, 0], [3.8, 3.6, 3.2]));
    if (t) m.part('fresta', {}, (g) => g.cone([0.4, 1.4, 3], [4.6, 0.4, 3], 0.5, 0.35));
    fingers(m, open, t, paint);
  },
  // Enrolado na ponta (0) ou aberto em leque, com a carne que se estica saindo do meio (1: o jogo desenha o resto)
  tentacle(m, open, t, paint) {
    if (open) {
      curl(m, [[-1, 0], [5, 0.4], [11, -0.4], [15, 0]], 3.5, 2.2, t, paint, 1, { hooks: 0 });
      for (const [y, s] of [[-2, -1], [2, 1]]) curl(m, [[0, y * 0.7], [6, y + s * 3.6], [12 + t, y + s * 7], [17 + t * 1.6, y + s * 5.4]], 2.2, 0.5, t, paint, -0.6, { under: -s, hooks: t });
      if (t === 2) for (const s of [-1, 1]) curl(m, [[-1, s * 2], [2, s * 7], [7, s * 11.4], [12, s * 13]], 1.7, 0.45, t, paint, -1.6, { under: -s, hooks: 0 });
      return;
    }
    curl(m, [[-1, 0], [7, -3.8], [14 + t, -2.6], [16.4 + t, 3.4], [11.4, 7], [7, 4.4], [8.4, 1], [11, 1.6]], 3.5, 0.8, t, paint, 1.4);
    if (t) curl(m, [[-1, 1.6], [5, 6.4], [9 + t, 11.6], [5.6, 14.6], [2.6, 12.4]], 2, 0.45, t, paint, -0.4, { hooks: 0 });
    if (t === 2) curl(m, [[-1, -1.6], [4, -7], [10, -10.6], [16, -9], [17, -5.6]], 2, 0.45, t, paint, -0.4, { under: -1, hooks: 0 });
  },
  // Cabeça de bicho: crânio em cima, mandíbula embaixo, língua e dentes dos dois lados
  maw(m, open, t, paint) {
    const big = [1.12, 1.2, 1.3][t];
    m.part('goela', {}, (g) => g.ball([6, 0, 0], [6, 2.6 + open * 4.4, 3.8]));
    for (const s of [-1, 1]) {
      const skull = s < 0;
      const jaw = smooth([
        [-1, s * 1.8, 0],
        [6 * big, s * (3.4 + open * 4.8), 0],
        [13 * big, s * (2.8 + open * 7.2), 0],
        [18 * big, s * (0.8 + open * 6.6), 0],
      ]);
      const thick = skull ? 4.1 : 3.4;
      const cracks = t === 2 ? (p) => (veia(p, 0.17, 2) < 0.045 ? 'veia' : null) : t ? (p) => (veia(p, 0.15, 2) < 0.02 ? 'gengiva' : null) : null;
      m.part(skull ? 'quitina' : 'musculo', { k: 0.9, bump: [0.3, 0.5], paint: skull ? cracks : paint }, (g) => {
        for (let q = 0; q < jaw.length - 1; q++) g.cone(jaw[q], jaw[q + 1], thick - q * 0.2, thick - 0.2 - q * 0.2);
        // Testa do crânio
        if (skull) g.ball(V.add(jaw[4], [-1.6, -1.8, 0.4]), [4.4, 3.2, 3.8]);
      });
      m.part('gengiva', { k: 0.5 }, (g) => {
        for (let q = 3; q < jaw.length - 1; q++) g.cone(V.add(jaw[q], [0, -s * 1.8, 1.6]), V.add(jaw[q + 1], [0, -s * 1.5, 1.4]), 1.3, 1.1);
      });
      for (let q = 3; q < jaw.length; q++) {
        const p = V.add(jaw[q], [0, -s * 2, 2.4]);
        const long = q === jaw.length - 2 ? 5.6 : q % 2 ? 4.6 : 3;
        fang(m, 'garra', p, V.add(p, [0.9, -s * long * (0.55 + open * 0.45) * big, 0.2]), 1.05 + t * 0.12, 'gengiva');
      }
      // Chifres para trás
      if (skull) for (const [x, l] of [[[3, 5]], [[2, 7], [6.4, 5]], [[1, 9.4], [5.4, 7.4], [9.8, 5.2]]][t]) fang(m, 'osso', [x, -4.4 - open * 3, 1], [x - l * 0.85, -5.6 - l * 0.8 - open * 3, 1], 1.35, 'quitina');
    }
    if (open > 0.3)
      m.part('lingua', { k: 0.6 }, (g) => {
        const p = smooth([[3, 1.4, 1], [10, 2, 1.8], [16, -0.8, 1.8], [21 + open * 3, 2, 1.8]], 3);
        for (let q = 0; q < p.length - 1; q++) g.cone(p[q], p[q + 1], 2 - q * 0.15, 1.85 - q * 0.15);
      });
    // Órbita funda com o olho aceso
    const o = [6.4 * big, -5 - open * 4.6, 3.4];
    m.part('goela', {}, (g) => g.ball(o, [2.7, 2.1, 1.4]));
    m.part('iris', {}, (g) => g.ball(V.add(o, [0.3, 0.3, 0.9]), 1.2));
    m.part('quitina', {}, (g) => g.cone(V.add(o, [-2.8, -2.2, 0.6]), V.add(o, [3, -0.9, 0.9]), 1, 0.9));
  },
  // Um bico de carne que se abre; em volta dele, a última bolsa
  gland(m, open, t, paint) {
    m.part('musculo', { k: 1.1, bump: [0.3, 0.5], paint }, (g) => g.ball([1.6, 0, 0], [3.8, 3.7, 3.4]).cone([2, 0, 0], [8, 0, 0], 3.3, 2.5));
    for (const s of [-1, 1]) sac(m, [2.2, s * 3.5, 1.2], [2.7, 3, 3.4][t] * (1 - 0.16 * open), 1 - open);
    const lip = 15 + t * 0.8;
    m.part('bico', { k: 0.8 }, (g) => g.cone([6, 0, 0], [lip - 5, 0, 0], 2.7, 2.2).cone([lip - 5, 0, 0], [lip - 1.4, 0, 0], 2.2, 3 + open * 0.9));
    for (const x of [8, 10.4]) m.part('musculo2', { k: 0.3 }, (g) => g.ring([x, 0, 0], [1, 0, 0], 2.3, 0.75));
    // A boca: um anel que se abre em pétalas
    m.part('gengiva', { k: 0.4 }, (g) => g.ring([lip - 0.8, 0, 0], [1, 0, 0], 2.3 + open * 1.5, 1.2));
    m.part('acido', {}, (g) => g.ball([lip - 0.4 + open, 0, 0.4], [1.2 + open, 1.4 + open * 1.5, 1.6 + open]));
    const petals = t ? [-1, 0, 1] : [-1, 1];
    for (const s of petals) fang(m, 'garra', [lip - 1, s * (2.6 + open * 1.4), s ? 0.6 : 2.4], [lip + 3.6 + t, s * (1.5 + open * 4.2), s ? 0.6 : 2.8], 0.95 + t * 0.1, 'gengiva');
    if (t) m.part('quitina', { k: 0.4 }, (g) => g.cone([4, -0.6, 1.6], [8.4, -0.4, 1.4], 2.2, 1.5));
    if (!open) m.spot([lip + 1.4, 2.4, 6], 0xd8f860, { h: 2, bias: 9 });
  },
};
const LIMBS = { claw: clawLimb, tentacle: tentacleLimb, maw: neckLimb, gland: glandLimb };
/** Formas e o quanto cada desenho abre: [abertura, distância do ombro ao pulso] */
export const ARM_FORMS = {
  claw: [[0.12, 12], [1, 14]],
  tentacle: [[0, 11], [1, 13]],
  maw: [[0, 12], [0.5, 13], [1, 13]],
  gland: [[0, 12], [1, 14]],
};

/** O braço na forma `id`, no nível `t`, com o ombro em S e o pulso na direção `ang` (graus); `state` = qual desenho */
export function cursedArm(m, id, state, t, S, ang) {
  const [open, reach] = ARM_FORMS[id][state];
  const a = rad(ang);
  const thin = t < 2 ? 0.02 : id === 'tentacle' ? 0.022 : 0.035;
  const paint = (p) => (veia(p, 0.16, 5) < thin ? 'veia' : n3(p, 0.3, 4) > 0.6 ? 'musculo2' : null);
  const hand = LIMBS[id](m, S, [S[0] + cos(a) * reach, S[1] + sin(a) * reach, S[2] + 2], t, paint, 1 - open);
  m.push(rotM(0, 0, ang), hand);
  HANDS[id](m, open, t, paint);
  m.pop();
}
