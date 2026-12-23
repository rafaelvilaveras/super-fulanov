// A Abominação em volume, nas três formas, na ordem da luta: o Cavaleiro, armadura que a carne tomou por dentro (forma 1); a
// massa de corpos que arrebenta a armadura (forma 2); e o Espectro que sai dos restos (forma 3). As passagens de uma para
// a outra ficam em molt.mjs.
// Cada função devolve { w, h, ox, oy, m } de UM quadro: modelo, tamanho e ponto de apoio (pés).
import { V, model, mv, rotM } from './sculpt.mjs';
import { mat } from './develop.mjs';
import { cols, ik } from './limbs.mjs';
import { eye, face, facing, fang, H, hand, K, limb, n3, onBall, ordem, preso, S, su, TAU, trace, veia, volta } from './anatomy.mjs';

export const OLHO = { ball: 'olho', iris: 'iris', pupil: 'breu', lid: 'palpebra' };
const ROSTO = { skin: 'pele', dark: 'breu', tooth: 'dente' };

// ---------- forma 2: a massa ----------
export const MASS_MATS = {
  carne: mat(0x96604f, { shadow: 0x200c2c, cool: 0.55, spec: 0.14, gloss: 8, gain: 1.15 }),
  carne2: mat(0x6c3c3e, { shadow: 0x200c2c, cool: 0.5, spec: 0.12 }),
  palpebra: mat(0x74403e, { shadow: 0x200c2c, cool: 0.5 }),
  necrose: mat(0x55424e, { shadow: 0x180a2c, cool: 0.5 }),
  musculo: mat(0x92302e, { shadow: 0x260818, spec: 0.3, gloss: 9 }),
  musculo2: mat(0x5e1a22, { shadow: 0x1c0616, spec: 0.3, gloss: 9 }),
  pele: mat(0xa29e7c, { shadow: 0x241438, cool: 0.5 }),
  veia: mat(0x4c2242),
  gengiva: mat(0x6e1822, { spec: 0.45, gloss: 9 }),
  goela: mat(0x1a060c),
  lingua: mat(0x9a3644, { spec: 0.5, gloss: 7 }),
  dente: mat(0xdccfa4, { shadow: 0x4a2a34 }),
  dente2: mat(0x9a7a4e, { shadow: 0x3a1a24 }),
  osso: mat(0xbaac86, { shadow: 0x2a1a34, cool: 0.4 }),
  olho: mat(0xc9b98c, { spec: 0.8, gloss: 14, shadow: 0x5a1a2a, cool: 0.6 }),
  iris: mat(0xf09a1c, { glow: true, shadow: 0x7a1a08, light: 0xffe27a }),
  breu: mat(0x12080e),
  saco: mat(0x7ca832, { spec: 0.8, gloss: 10, shadow: 0x1c3a18, light: 0xf0ffb0 }),
  acido: mat(0x9ce03c, { glow: true, shadow: 0x1c4a10, light: 0xf2ffb0 }),
  acido2: mat(0x5c9c22, { glow: true, shadow: 0x143a0c, light: 0x9ce03c }),
  tripa: mat(0x9c4a4c, { spec: 0.5, gloss: 8, shadow: 0x2a0a20 }),
  garra: mat(0x34262a, { spec: 0.5 }),
  ferro: mat(0x74767e, { spec: 0.45, gloss: 14, hard: true }),
  couro: mat(0x4a3226, { spec: 0.2 }),
  fio: mat(0x1c1016),
  // o que sobrou da armadura do Cavaleiro, e a luz do Espectro que ela tem dentro
  aco: mat(0x545b6a, { spec: 0.6, gloss: 13, hard: true, shadow: 0x120a20, light: 0xe8f0ff }),
  aco2: mat(0x363c4a, { spec: 0.45, gloss: 12, hard: true, shadow: 0x0e0818 }),
  ferrugem: mat(0x693524, { spec: 0.12, shadow: 0x1c0a18 }),
  sangue: mat(0x6e1018, { spec: 0.4, gloss: 9, shadow: 0x20040e }),
  osso2: mat(0x857a62, { shadow: 0x20142c, cool: 0.4 }),
  alma: mat(0xb878ff, { glow: true, shadow: 0x4a10a0, light: 0xfaf0ff }),
};
/** Quadro: tamanho e ponto dos pés */
export const MASS = { w: 172, h: 172, ox: 86, oy: 164 };
/** Quanto o corpo vira para quem olha */
export const YAW = -36;
export const pinta = (p) => {
  if (veia(p, 0.13, 2) < 0.016) return 'veia';
  const a = n3(p, 0.1, 3);
  return a > 0.64 ? 'carne2' : a < 0.3 ? 'necrose' : null;
};
export const CARNE = { k: 5, bump: [0.8, 0.2], paint: pinta };
/** Fibras de músculo à mostra: listras na direção que `q` corre */
const fibras = (u) => (S(u) > 0.35 ? 'musculo2' : 'musculo');

/**
 * `lean` = graus para a frente; `rise` = quanto o corpo sobe; `open` = bocarra (0 a 1); `sacs` = bolsas de ácido cheias;
 * `lids` = olhos abertos; `gaze` = para onde olham; `club` e `fist` = onde estão a clava de carne (braço de longe) e a
 * mão (de perto), no chão do modelo; `feet` = [passo, altura] do pé de perto e do de longe; `sway` = fase do balanço;
 * `soul` = luz do Espectro dentro da boca (0 a 1); `frame` = quadro em que ela é posta (o dela, ou o das passagens).
 */
export function mass({
  lean = 0,
  rise = 0,
  breath = 0,
  open = 0.25,
  sacs = 0,
  lids = 1,
  gaze = [1, 0.2, 0.3],
  club,
  bow = 0,
  fist,
  feet = [
    [0, 0],
    [0, 0],
  ],
  tongue = 0.2,
  sway = 0,
  spew = 0,
  soul = 0,
  frame = MASS,
}) {
  const m = model();
  m.push(rotM(0, YAW, 0), [frame.ox, frame.oy, 0]);
  const R = rotM(0, 0, lean),
    P = [0, -36 - rise, 0];
  const at = (p) => V.add(mv(R, p), P); // ponto do tronco → chão do modelo
  /** O que pende do tronco para no chão */
  const sobe = ([x, y, z]) => [x, y - Math.max(0, at([x, y, z])[1] + 4) / K((lean * Math.PI) / 180), z];

  // ---- braço de longe: músculos trançados, sem pele, com uma clava de ossos e caveiras na ponta ----
  const ombroF = at([4, -36, -22]);
  const via = [
    [ombroF[0] + 22, ombroF[1] - 22 - bow, -28],
    [V.mix(ombroF, club, 0.86)[0] + 8, V.mix(ombroF, club, 0.4)[1] - 14 - bow * 0.6, -20],
  ];
  const eixo = trace([ombroF, ...via, club], 15);
  for (let k = 0; k < 3; k++)
    m.part(k ? 'musculo' : 'carne', { k: 0.8, bump: [0.35, 0.5], paint: (p) => (veia(p, 0.3, k) < 0.05 ? 'musculo2' : k ? null : pinta(p)) }, (g) => {
      const no = (i) => {
        const t = i / 15,
          a = (k / 3) * TAU + t * 7.4,
          r = 5.2 - t * 1.6;
        const d = V.norm(V.sub(eixo[Math.min(15, i + 1)], eixo[Math.max(0, i - 1)]));
        const s = V.norm(V.cross(d, [0, 0, 1])),
          b = V.cross(d, s);
        return V.add(eixo[i], V.add(V.mul(s, K(a) * r), V.mul(b, S(a) * r)));
      };
      for (let i = 0; i < 15; i++) g.cone(no(i), no(i + 1), 6.4 - (i / 15) * 2.6, 6.4 - ((i + 1) / 15) * 2.6);
    });
  const fim = V.norm(V.sub(eixo[15], eixo[13]));
  m.part('carne2', { k: 2, bump: [0.8, 0.3], paint: (p) => (n3(p, 0.2, 8) > 0.55 ? 'musculo2' : null) }, (g) =>
    g.ball(club, [10.6, 9.6, 9.6]).ball(V.sub(club, V.mul(fim, 8)), 7.4),
  );
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4,
      q = 0.2 + (i % 4) * 0.42;
    const d = V.norm([K(a) * S(q) + fim[0] * 0.45, S(a) * S(q) + fim[1] * 0.45, K(q) * 0.55 * (i % 2 ? 1 : 0.4) + 0.15]);
    fang(m, 'osso', V.add(club, V.mul(d, 7)), V.add(club, V.mul(d, 14 + H(i, 3) * 5)), 2.2, 'dente2');
  }
  face(m, V.add(club, [3, -5, 7]), [0.75, -0.2, 1], [0.2, 1, 0], 6.2, 0.8, { skin: 'osso', dark: 'breu', tooth: 'dente' });

  // ---- pernas ----
  const perna = ([dx, lift], x, z) => {
    const pe = [x + dx, -lift, z];
    const quadril = at([x * 0.5 - 2, 6, z * 0.72]);
    const joelho = V.add(V.mix(quadril, pe, 0.5), [6 + lift * 0.4, -2, z > 0 ? 3 : -3]);
    const tornozelo = V.add(pe, [-1.5, -7, 0]);
    m.part('carne', { ...CARNE, k: 3 }, (g) =>
      g
        .cone(quadril, joelho, 13, 9.4)
        .ball(V.add(joelho, [2, 0, 0]), 7.6)
        .cone(V.add(joelho, [-1, 1, 0]), V.add(V.mix(joelho, pe, 0.45), [-3, 0, 0]), 8.6, 8.8)
        .cone(V.add(V.mix(joelho, pe, 0.45), [-3, 0, 0]), tornozelo, 8.6, 6.4)
        .ball(V.add(pe, [3, -4, 0]), [10.5, 4.4, 8.4]),
    );
    m.part('musculo', { k: 0.6, paint: (p) => fibras(p[1] * 1.1 + p[0] * 0.8) }, (g) =>
      g.ball(V.add(V.mix(joelho, pe, 0.3), [1, -1, z > 0 ? 5.6 : -5.6]), [4.4, 7, 4]),
    ); // rasgo
    for (let i = 0; i < 2; i++)
      m.part('carne2', { bump: [0.4, 0.5] }, (g) => g.ring(V.add(tornozelo, [0, -1 - i * 3, 0]), [0.15, 1, 0], 6.4 + i * 0.7, 1.2));
    for (const i of [-1, 0, 1])
      fang(m, 'garra', V.add(pe, [9.5 - Math.abs(i) * 1.4, -4.6, i * 5]), V.add(pe, [16 - Math.abs(i) * 2, -1.2, i * 6]), 2.4);
  };
  perna(feet[1], 11, -16);

  // ---- tronco ----
  m.push(R, P);
  const L = m.local(); // ponto do quadro → tronco
  const ry = 8 + open * 12,
    rz = 20 + open * 2,
    My = -7,
    Mz = 6;
  const barriga = { c: [4, -9, 0], r: [31 + breath * 0.4, 27 + breath, 29 + breath * 0.5] };
  const peito = { c: [-9, -38 - breath * 0.6, 0], r: [26, 23 + breath * 0.5, 26] };
  const testa = { c: [14, -41 - breath * 0.6, 4], r: [15, 12, 17] };
  const anca = { c: [-20, -5, 0], r: [18, 19, 23] };
  const pintaTronco = (p) => {
    const q = L(p);
    const d = Math.hypot((q[1] - My) / (ry + 3), (q[2] - Mz) / (rz + 3));
    if (q[0] > 12 && d < 1) return q[0] < 23 ? 'goela' : 'gengiva';
    // flanco rasgado: músculo em volta das costelas
    const f = Math.hypot((q[0] + 14) / 15, (q[1] + 14) / 13) + (n3(q, 0.22, 40) - 0.5) * 0.7;
    if (q[2] > 8 && f < 1) return f > 0.9 ? 'carne2' : fibras(q[1] * 0.9 - q[0] * 0.5 + n3(q, 0.2, 5) * 5);
    return pinta(q);
  };
  m.part('carne', { ...CARNE, paint: pintaTronco }, (g) => {
    for (const { c, r } of [barriga, peito, testa, anca]) g.ball(c, r);
    g.ball([-7, -40, 21], [13, 12, 10]).ball([2, -40, -20], [12, 12, 10]).ball([-22, -44, 8], [14, 14, 14]);
    // caroços e tumores
    for (let i = 0; i < 26; i++) {
      const o = [peito, barriga, anca, testa][i % 4];
      const [p] = onBall(o.c, o.r, [H(i, 1) * 1.6 - 0.9, H(i, 2) * 1.8 - 1, 0.35 + H(i, 3)]);
      if (p[0] < 24) g.ball(p, 1.6 + H(i, 4) ** 2 * 3.6);
    }
    g.ball([36, My, Mz], [18, ry, rz], undefined, true);
  });
  m.part('goela', {}, (g) => g.ball([13, My, Mz], [8, ry * 0.96, rz * 0.94]));

  // ---- a bocarra: gengiva rasgada, presas em duas fileiras, língua ----
  const beira = (a, k = 1) => {
    const y = My + S(a) * ry * k,
      z = Mz + K(a) * rz * k;
    const f = 1 - ((y - barriga.c[1]) / barriga.r[1]) ** 2 - (z / barriga.r[2]) ** 2;
    return [barriga.c[0] + barriga.r[0] * Math.sqrt(Math.max(0.02, f)), y, z];
  };
  m.part('carne2', { k: 2.4, bump: [0.7, 0.35], paint: (p) => (n3(p, 0.3, 14) > 0.62 ? 'musculo2' : null) }, (g) => {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      g.ball(V.add(beira(a, 1.1), [S(a) > 0.2 ? 1.6 : 0.4, 0, 0]), 2.4 + H(i, 7) * 1.6 + Math.max(0, S(a)) * 1.2); // beiço de baixo mais grosso
    }
  });
  m.part('gengiva', { k: 1.6, bump: [0.3, 0.5] }, (g) => {
    for (let i = 0; i < 22; i++) g.ball(V.add(beira((i / 22) * TAU, 0.95), [-1.6, 0, 0]), 2.3 + H(i, 17) * 0.8);
  });
  for (let i = 0; i < 19; i++) {
    const a = (i / 19) * TAU + 0.1 + (H(i, 21) - 0.5) * 0.12;
    const v = Math.abs(S(a)); // presas maiores em cima e embaixo
    const len = (3 + v * 7 + H(i, 5) * 4 + open * 2) * (H(i, 6) < 0.16 ? 0.45 : 1); // umas quebradas
    const raiz = V.add(beira(a, 0.98), [-0.4, 0, 0]);
    const torto = (H(i, 8) - 0.5) * 0.7;
    fang(m, 'dente', raiz, V.add(raiz, [len * 0.5, -S(a) * len * 0.86, -K(a) * len * 0.45 + torto * len * 0.5]), 1.5 + v * 0.7, 'dente2');
  }
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * TAU + 0.3;
    const raiz = V.add(beira(a, 0.84), [-7, 0, 0]);
    const len = 3.4 + H(i, 9) * 3.4;
    fang(m, 'dente2', raiz, V.add(raiz, [3, -S(a) * len, -K(a) * len]), 1.2);
  }
  if (spew)
    m.part('acido', { k: 2, bump: [0.9, 0.3], paint: (p) => (veia(p, 0.16, sway) < 0.07 || n3(p, 0.2, sway + 9) > 0.6 ? 'acido2' : null) }, (g) => {
      g.ball([19, My + 2, Mz], [8, ry * 0.7, rz * 0.72]);
      const poca = sobe([44 + S(sway) * 2, My + ry + 16, Mz + 3]);
      limb(g, [[20, My + 2, Mz], [38, My - 1, Mz], [47, My + ry * 0.7, Mz + 2], poca], (t) => ry * (0.52 - 0.34 * t) + S(t * 17 + sway) * 0.7, 10);
      g.ball(poca, [9, 2.4, 8]);
    });
  if (soul) {
    m.part('alma', { bump: [0.9, 0.35] }, (g) => g.ball([15 + soul * 3, My, Mz], [7 + soul * 5, ry * (0.5 + soul * 0.36), rz * (0.5 + soul * 0.34)]));
    for (let i = 0; i < 14; i++) {
      const [a, d] = [H(i, 91) * TAU, 8 + H(i, 92) * 26 * soul];
      m.spot([26 + d, My + S(a) * d * 0.7, Mz + K(a) * d * 0.7], i % 3 ? 0xb878ff : 0xf4e4ff);
    }
  }
  const lx = 30 + tongue * 14;
  m.part('lingua', { k: 1, bump: [0.4, 0.5] }, (g) =>
    limb(
      g,
      [[14, My + 3, Mz], [30, My + ry * 0.2, Mz + 1], [lx, My + ry * 0.8, Mz + 2], sobe([lx + 1 + S(sway) * 2, My + ry + 1 + tongue * 13, Mz + 3])],
      [5.6, 2.2],
      8,
    ),
  );
  for (let i = 0; i < 5; i++) {
    const p = V.add(beira(1 + i * 0.36, 1.12), [4, 3, 1]);
    for (let j = 0; j < 2 + (i % 3); j++) m.spot(V.add(p, [0, j, 0]), j % 2 ? 0x8fd838 : 0xc4f26a); // baba ácida
  }

  // ---- olhos: um enorme sob a testa franzida, um cacho de menores em volta ----
  const olho = (o, d, raio, abre = 1, scowl = 0) => {
    const [p, n] = onBall(o.c, o.r, d);
    eye(m, V.sub(p, V.mul(n, raio * 0.35)), raio, n, { gaze, open: lids * abre, scowl, mats: OLHO });
  };
  olho(testa, [0.86, 0.1, 0.6], 7.6, 0.72, 22);
  olho(testa, [0.36, 0.1, 1], 4.2, 0.7, 16);
  olho(testa, [0.55, 0.85, 0.85], 3, 0.8);
  olho(testa, [0.42, -0.72, 0.8], 3.4, 0.8, 10);
  olho(testa, [0.12, -0.5, 1], 2.8, 0.7);
  olho(testa, [0.9, -0.55, -0.4], 3.8, 0.8, -14);
  olho(barriga, [0.16, -0.62, 0.86], 3.2, 0.75);
  m.part('carne', { k: 3, bump: [0.7, 0.3], paint: pinta }, (g) =>
    limb(
      g,
      [
        [29, -47, -6],
        [31, -51, 6],
        [24, -47, 17],
      ],
      [3.6, 3],
      6,
    ),
  ); // sobrolho

  // ---- corpos fundidos: rostos e braços que ainda se mexem ----
  const rosto = (o, d, down, size, boca) => {
    const [p, n] = onBall(o.c, o.r, d);
    face(m, V.sub(p, V.mul(n, size * 0.25)), n, down, size, boca, ROSTO);
  };
  rosto(peito, [0.34, -0.74, 0.62], [0.25, 1, 0.9], 8, 0.9 + S(sway) * 0.1);
  rosto(barriga, [0.2, 0.5, 1], [0.35, 1, 0], 7, 0.5 + S(sway + 2) * 0.25);
  const bracinho = (o, d, meio, ponta, s) => {
    const [p, n] = onBall(o.c, o.r, d);
    const [q, e] = [V.add(p, meio), V.add(p, ponta)];
    m.part('pele', { k: 1, bump: [0.3, 0.6], paint: (v) => (n3(v, 0.4, 6) > 0.66 ? 'necrose' : null) }, (g) =>
      g
        .cone(V.sub(p, V.mul(n, 3)), q, 2.7, 1.9)
        .ball(q, 2.1)
        .cone(q, V.mix(q, e, 0.4), 1.7, 1.9)
        .cone(V.mix(q, e, 0.4), e, 1.9, 1.2),
    );
    hand(m, 'pele', e, V.sub(e, q), s, { size: 1.4, curl: 0.35 + S(sway * 1.3 + p[0]) * 0.25 });
  };
  const o = S(sway) * 2;
  bracinho(anca, [-0.7, -0.5, 0.6], [-8, -6, 4], [-15 + o, -15, 6], [0.3, 0.2, 1]);
  bracinho(peito, [0.3, -1, 0.1], [2, -9, 1], [9 + o, -15, 3], [0.4, 1, 0.6]);
  bracinho(anca, [-0.3, 0.9, 0.7], [-4, 7, 4], [-9, 13 + o, 7], [0.4, 1, 0]);

  // ---- costelas para fora do flanco rasgado e a espinha com espigões ----
  for (let i = 0; i < 5; i++) {
    const x0 = -26 + i * 5.6,
      f = Math.sqrt(1 - ((x0 + 6) / 34) ** 2);
    m.part('osso', { k: 0.4, bump: [0.2, 0.5] }, (g) => {
      const p = (a) => [x0 + a * 3, -14 + S(a) * 25 * f, 3 + K(a) * 27.6 * f];
      const n = i === 1 || i === 3 ? 3 : 5;
      for (let j = 0; j < n; j++) g.cone(p(-0.6 + j * 0.22), p(-0.38 + j * 0.22), 1.7 - j * 0.12, 1.6 - j * 0.12);
    });
  }
  const costas = trace(
    [
      [-38, 8, -2],
      [-52, -34, -3],
      [-34, -74, -4],
      [0, -66, -5],
      [12, -54, -4],
    ],
    12,
  );
  costas.forEach((p, i) => {
    const t = i / 12;
    const fora = V.norm([p[0] + 2, p[1] + 26, 0]);
    m.part('osso', { k: 0.8, bump: [0.3, 0.5] }, (g) => g.ball(p, [3.2, 3, 3.4]));
    fang(m, 'osso', p, V.add(p, V.add(V.mul(fora, 6 + S(t * Math.PI) * 9 + H(i, 2) * 6), [-4, -2, (i % 2) * 5 - 1])), 2.2, 'dente2');
  });

  // ---- costura grossa atravessando o peito ----
  const costura = trace(
    [
      [-20, -57, 16],
      [-12, -40, 28],
      [2, -30, 28.6],
    ],
    9,
  );
  costura.forEach((p, i) => {
    const [q, n] = onBall(peito.c, V.add(peito.r, [0.6, 0.6, 0.6]), V.sub(p, peito.c));
    if (i % 2 === 0) m.part('carne2', { bump: [0.2, 0.6] }, (g) => g.ball(q, [1.7, 1.4, 1.2]));
    m.part('fio', {}, (g) => g.cone(V.add(q, [-1.8, -2, n[2]]), V.add(q, [1.8, 2, n[2]]), 0.5));
  });

  // ---- bolsas de ácido nas costas ----
  for (const [x, y, z, r] of [
    [-28, -48, 17, 8],
    [-36, -32, 14, 6.6],
    [-19, -60, 11, 5.2],
    [-34, -17, 21, 5],
    [-40, -44, 4, 5.4],
    [-23, -34, 24, 3.6],
  ]) {
    const q = r * (1 + sacs * 0.28 - spew * 0.12);
    m.part('saco', { bump: [0.4, 0.35], paint: (p) => (veia(p, 0.24, 9) < 0.03 ? 'carne2' : null) }, (g) =>
      g.ball([x, y - sacs * 1.4, z], [q, q * 1.04, q]),
    );
    const n = V.norm([x + 8, y + 24, z]);
    m.part('carne2', { k: 1, bump: [0.4, 0.5] }, (g) => g.ring(V.sub([x, y, z], V.mul(n, r * 0.4)), n, r * 0.94, 1.7));
    m.spot([x - r * 0.3, y - r * 0.55 - sacs * 1.4, z + r * 0.75], 0xf4ffc8, { w: r > 6 ? 2 : 1 });
  }

  // ---- tripas penduradas ----
  const cabe = su(-13, 0, rise); // perto do chão elas encolhem
  for (const [x, z, l, k] of [
    [16, 15, 15 * cabe, 0],
    [2, 20, 11 * cabe, 1.4],
    [22, 4, 11 * cabe, 2.6],
  ])
    m.part('tripa', { k: 0.8, bump: [0.4, 0.45] }, (g) =>
      limb(
        g,
        [
          [x - 5, 12, z],
          [x - 6 + S(sway + k), 14 + l, z + 2],
          [x + 6 + S(sway + k) * 1.6, 16 + l * 0.9, z + 3],
          [x + 5, 12, z],
        ],
        (t) => 2.4 + S(t * 24) * 0.4,
        12,
      ),
    );

  // ---- o espadão do Cavaleiro, engolido até a metade nas costas ----
  m.push(rotM(38, 14, 50), [-51, -88, 8]);
  espadao(m, 60);
  m.pop();
  m.pop();

  perna(feet[0], -7, 17);
  // ---- braço de perto: ombro largo, antebraço de gorila, garras no chão ----
  const ombroN = at([-14, -40, 25]);
  const { elbow, hand: pulso } = ik(ombroN, fist, 35, 35, [-1, 0.2, 0.7]);
  const meio = V.mix(elbow, pulso, 0.36);
  m.part('carne', { ...CARNE, k: 3 }, (g) =>
    g
      .ball(ombroN, [12.5, 11.5, 10])
      .cone(V.add(ombroN, [2, 3, 1]), V.add(V.mix(ombroN, elbow, 0.55), [2, 0, 1]), 8, 7.4)
      .cone(V.add(ombroN, [-3, 3, 1]), V.add(V.mix(ombroN, elbow, 0.6), [-2.4, 0, 0]), 7.4, 6.4)
      .cone(V.mix(ombroN, elbow, 0.55), elbow, 7.6, 6)
      .ball(elbow, 6.2)
      .cone(elbow, V.add(meio, [-1, 0, 2]), 6.4, 8.6)
      .cone(V.add(meio, [-1, 0, 2]), pulso, 8.4, 5.2),
  );
  const u = V.norm(V.sub(pulso, elbow));
  const rasgo = V.add(meio, [-1, 0, 6]);
  m.part('musculo', { k: 0.6, paint: (p) => fibras((p[1] + p[0] * 0.4) * 1.1) }, (g) =>
    g.cone(V.sub(rasgo, V.mul(u, 6)), V.add(rasgo, V.mul(u, 8)), 4.4, 3),
  );
  fang(m, 'osso', V.add(elbow, [-3, -1, 0]), V.add(elbow, [-13, -7, 2]), 2.6, 'dente2');
  fang(m, 'osso', V.add(V.mix(elbow, pulso, 0.3), [-5, 0, 3]), V.add(V.mix(elbow, pulso, 0.3), [-13, -4, 5]), 2, 'dente2');
  hand(m, 'carne', V.add(pulso, V.mul(u, 1)), V.add(u, [0.8, 0.1, 0]), [0.3, 0.1, 1], {
    size: 3.3,
    curl: 0.45,
    nail: 'garra',
    opts: { bump: [0.5, 0.4], paint: pinta },
  });
  eye(m, V.add(ombroN, [6, 6, 7.6]), 3.8, [0.4, 0.1, 1], { gaze, open: lids * 0.8, scowl: 12, mats: OLHO });
  // ---- a ombreira do Cavaleiro, estourada, ainda presa no ombro ----
  m.push(rotM(10, 0, lean - 22), V.add(ombroN, [-4, -6, 4]));
  ombreira(m, 1, 1.42);
  m.pop();
  m.pop();
  return { ...frame, m };
}
/** Ombreira de três lâminas com espigões de osso, com o centro na transformação atual; `s` = lado de fora (1 = perto), `k` = tamanho */
export function ombreira(m, s, k = 1) {
  const c = (v) => V.mul(v, k);
  for (let i = 2; i >= 0; i--)
    m.part(i === 1 ? 'aco2' : 'aco', { bump: [0.2, 0.4], paint: preso(m, [0, i * 9, 0], chapa) }, (g) =>
      g.ball(c([-0.4 * i, i * 4.4 - 1, s * (i * 1.3 - 0.6)]), c([10.8 - i * 1.3, 7.4 - i * 0.8, 8.8 - i * 0.8])),
    );
  for (let i = 0; i < 3; i++) fang(m, 'osso', c([-5 + i * 4.6, -6, s * 2]), c([-11 + i * 5.4, -17 - (i === 1 ? 5 : 0), s * (5 + i)]), 2.1 * k, 'osso2');
}

/** Onde a clava e a mão descansam */
const CLAVA = [63, -14, -8],
  GARRA = [-20, -14, 44];
export const poses = {
  idle(f) {
    const r = S(f * TAU);
    return { breath: r * 1.3, open: 0.24 + r * 0.05, sway: f * TAU, club: V.add(CLAVA, [K(f * TAU) * 1.6, 0, 0]), bow: r * 2, fist: GARRA };
  },
  /** Passada pesada: cada pé empurra o chão para trás metade do tempo e volta pelo ar na outra */
  walk(f) {
    const a = f * TAU;
    const passo = (fase, largo, alto) => [K(a + fase) * largo, Math.max(0, -S(a + fase)) * alto];
    const [mx, my] = passo(Math.PI, 12, 7);
    const [cx, cy] = passo(0.4, 8, 5);
    return {
      lean: 5 + S(a * 2) * 1.6,
      rise: Math.abs(S(a)) * 2.4,
      breath: S(a * 2) * 0.6,
      open: 0.28 + S(a * 2) * 0.05,
      sway: a,
      feet: [passo(0, 13, 7), passo(Math.PI, 13, 7)],
      fist: V.add(GARRA, [mx + 4, -my, 0]),
      club: V.add(CLAVA, [cx, -cy, 0]),
      bow: cy,
    };
  },
  /** Dormindo antes da luta: desabada sobre a clava, olhos fechados */
  sleep(f) {
    const r = S(f * TAU);
    return {
      lean: 13 - r * 0.8,
      rise: -11 + r * 0.9,
      breath: r * 1.8,
      open: 0.05,
      lids: 0,
      tongue: 0,
      sway: r * 0.4,
      club: [66, -14, -4],
      bow: -14,
      fist: [2, -14, 43],
    };
  },
  roar(i) {
    if (!i) return { lean: 6, rise: -5, open: 0.12, lids: 0.7, sway: 0, club: V.add(CLAVA, [-6, -8, 0]), fist: V.add(GARRA, [-6, -8, 0]) };
    return {
      lean: -13 + i,
      rise: 4,
      breath: 1.5,
      open: 1,
      tongue: 0.75 + i * 0.12,
      sway: i * 2.4,
      club: [56 + i * 2, -78 + i * 3, -26],
      bow: 14,
      fist: [-44, -58 + i * 4, 42],
      sacs: 0.3,
    };
  },
  raise(i) {
    if (!i) return { lean: -6, rise: 2, open: 0.4, sway: 1, club: [62, -56, -20], bow: 8, fist: [-34, -44, 44] };
    return { lean: -15, rise: 6, breath: 1.4, open: 0.75, sway: 2, club: [38, -112, -24], bow: 20, fist: [-38, -98, 34] };
  },
  slam(i) {
    return {
      lean: 27 - i * 6,
      rise: -9 + i * 3,
      breath: -1,
      open: 0.95 - i * 0.4,
      tongue: 0.45,
      sway: 3 + i,
      club: [84 - i * 4, -13, 2],
      bow: -26 + i * 8,
      fist: [-44 + i * 6, -13, 42],
    };
  },
  vomit(i) {
    if (!i)
      return {
        lean: -11,
        rise: 3,
        breath: 2.4,
        open: 0.06,
        lids: 0.45,
        tongue: 0,
        sacs: 1,
        sway: 0,
        club: V.add(CLAVA, [-4, 0, 0]),
        bow: 6,
        fist: V.add(GARRA, [-4, 0, 0]),
      };
    return {
      lean: 13 + i,
      rise: -4,
      breath: -1.6 - i * 0.4,
      open: 0.88,
      tongue: 0,
      spew: 1,
      sacs: 0.35 - i * 0.15,
      sway: i * 2.6,
      club: V.add(CLAVA, [2, 0, 0]),
      fist: V.add(GARRA, [2, 0, 0]),
    };
  },
  /** Investida: galope de quatro apoios, bocarra aberta */
  charge(f) {
    const a = f * TAU;
    const passo = (fase, largo, alto) => [K(a + fase) * largo, Math.max(0, -S(a + fase)) * alto];
    const [mx, my] = passo(Math.PI * 0.8, 20, 13);
    const [cx, cy] = passo(Math.PI * 1.2, 16, 12);
    return {
      lean: 25 + S(a) * 4,
      rise: S(a + 1) * 5,
      open: 0.85,
      tongue: 0.7,
      sway: a,
      feet: [passo(0, 18, 12), passo(0.6, 18, 12)],
      fist: V.add([-10, -14, 44], [mx, -my, 0]),
      club: V.add([66, -14, -6], [cx, -cy, 0]),
      bow: cy,
    };
  },
  stun(i) {
    return {
      lean: 17 + i * 1.5,
      rise: -10 - i,
      breath: i,
      open: 0.5,
      tongue: 0.5,
      lids: 0.3,
      gaze: i ? [0.2, 0.8, 0.9] : [0.1, -0.5, 1],
      sway: i * 2,
      club: [60, -14, -6],
      bow: -10,
      fist: [-4, -14, 44],
    };
  },
};

// ---------- forma 3: o Espectro "Carne espectral" ----------
export const SPECTER_MATS = {
  carne: mat(0x86689a, { shadow: 0x180a3a, cool: 0.5, light: 0xf0d0ff, warm: 0.3, spec: 0.12 }),
  carne2: mat(0x5c4480, { shadow: 0x140832, cool: 0.5, light: 0xe0c0ff }),
  veu: mat(0x4e3c78, { shadow: 0x100630, light: 0xd0b0ff }),
  veu2: mat(0x35285c, { shadow: 0x0c0426 }),
  veia: mat(0xa05ad0),
  osso: mat(0xbcaecb, { shadow: 0x2a1450, cool: 0.5 }),
  osso2: mat(0x8a7aa4, { shadow: 0x20104a, cool: 0.5 }),
  dente: mat(0xe4daea, { shadow: 0x3a2060 }),
  luz: mat(0xb878ff, { glow: true, shadow: 0x4a10a0, light: 0xfaf0ff }),
  brasa: mat(0xffb040, { glow: true, shadow: 0x9a3a10, light: 0xfff0b0 }),
  breu: mat(0x0c0516),
  garra: mat(0x2a1c40, { spec: 0.6 }),
};
export const GHOST = { w: 148, h: 146, ox: 74, oy: 136 };
/**
 * `an` = fase do balanço; `lean` = graus para a frente; `cast` = luz juntada nas mãos (0 a 1); `jaw` = queixada aberta;
 * `trail` = quanto os tentáculos ficam para trás (mergulho); `handN` e `handF` = mãos, a partir da cintura.
 */
export function ghost({ an = 0, lean = 6, cast = 0, jaw = 0.3, trail = 0, rise = 0, handN, handF }) {
  const m = model();
  m.push(rotM(0, -32, 0), [GHOST.ox, GHOST.oy, 0]);
  const P = [0, -58 - rise + S(an) * 1.6, 0];
  const manchas = (p) => (veia(p, 0.17, 4) < 0.02 ? 'veia' : n3(p, 0.14, 8) > 0.6 ? 'carne2' : null);
  const pano = (p) => (veia(p, 0.2, 2) < 0.018 ? 'veia' : n3(p, 0.16, 5) > 0.58 ? 'veu2' : null);

  // ---- tentáculos no lugar das pernas, desfiando no ar ----
  for (let i = 0; i < 9; i++) {
    const z = (i - 4) * 2.6,
      f = an + i * 1.7,
      l = 40 + H(i, 1) * 16;
    const tras = trail * (20 + H(i, 2) * 14);
    const curva = [
      [-1 + (i % 3), 0, z * 0.7],
      [-3 - tras * 0.2 + S(f) * 2, l * 0.34 * (1 - trail * 0.5), z],
      [4 - tras + S(f + 1) * 6, l * 0.7 * (1 - trail * 0.7), z * 1.3],
      [-4 - tras * 1.9 + S(f + 2.1) * 9, l * (1 - trail * 0.72), z * 1.5],
    ].map((p) => V.add(P, p));
    m.part(i % 3 === 1 ? 'carne2' : 'carne', { k: 0.6, bump: [0.4, 0.35], paint: manchas }, (g) =>
      limb(g, curva, (t) => 4.4 * (1 - t) ** 0.8 + 0.5, 9),
    );
    if (i % 2) m.spot(V.add(curva[3], [0, 3, 0]), 0xb878ff);
  }
  m.push(rotM(0, 0, lean), P);

  // ---- mantos de carne rasgada que caem dos ombros ----
  for (let i = 0; i < 12; i++) {
    const lado = i % 2 ? 1 : -1,
      k = Math.floor(i / 2);
    const f = an * 1 + i * 0.8;
    const topo = [-5 - k * 0.7, -30 + k * 0.6, lado * (15 - k * 2.3)];
    const l = 34 + H(i, 11) * 22 - k * 2;
    const fim = [topo[0] - 9 - trail * 18 + S(f) * 4, topo[1] + l * (1 - trail * 0.4), topo[2] * 1.25];
    m.part(k % 2 ? 'veu2' : 'veu', { k: 0.8, bump: [0.4, 0.3], paint: pano }, (g) =>
      limb(
        g,
        [topo, [topo[0] - 6, topo[1] + l * 0.3, topo[2] * 1.2], [fim[0] + 3 + S(f + 1) * 3, fim[1] - l * 0.3, fim[2]], fim],
        (t) => 3.2 - 2.6 * t * t,
        7,
      ),
    );
  }

  // ---- tronco: peito aberto, costelas que viram dentes e o núcleo aceso ----
  const abre = 0.35 + jaw * 0.5 + cast * 0.4;
  m.part('carne', { k: 4, bump: [0.6, 0.25], paint: manchas }, (g) =>
    g
      .ball([0, -19, 0], [13, 16, 14.5])
      .cone([0, -8, 0], [0, 2, 0], 9, 7)
      .ball([-4, -30, 13], [8, 7, 7])
      .ball([-4, -30, -13], [8, 7, 7])
      .ball([14, -17, 0], [10, 13.5, 7 + abre * 3], undefined, true),
  );
  m.part('breu', {}, (g) => g.ball([0.5, -17, 0], [6, 12.6, 8 + abre * 2]));
  m.part('luz', { bump: [0.7, 0.4] }, (g) => g.ball([5, -17 + S(an) * 0.6, 0], [4 + cast * 1.4, 5.4 + cast * 1.6, 4.4 + cast * 1.4]));
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const y = -28.5 + i * 4.3;
      const c = [
        [-4, y - 2, s * 14.6],
        [9, y - 3, s * (16 + abre * 2)],
        [17 + S(i) * 1.5, y - 0.5, s * (7 + abre * 6)],
        [20 - i * 0.6, y + 2, s * (3.4 + abre * 6)],
      ];
      m.part(i % 2 ? 'osso' : 'osso2', { bump: [0.15, 0.6] }, (g) => limb(g, c, (t) => 1.7 - 1.3 * t * t, 6));
    }

  // ---- crânio alongado com olhos demais, queixada partida em duas ----
  m.part('carne2', { k: 1.4, bump: [0.4, 0.4], paint: manchas }, (g) =>
    limb(
      g,
      [
        [-3, -32, 0],
        [0, -39, 0],
        [6, -44, 0],
      ],
      [5.4, 3.8],
      4,
    ),
  );
  m.push(rotM(0, 0, -lean * 0.6 - cast * 8 - jaw * 6), [9, -47, 0]);
  m.part('osso', { k: 2, bump: [0.35, 0.4], paint: (p) => (n3(p, 0.22, 17) > 0.56 ? 'carne' : null) }, (g) =>
    g
      .ball([0, -1, 0], [8.8, 7.6, 7.2])
      .ball([-7, -3.6, 0], [7.4, 5.8, 6])
      .ball([7.4, 2.4, 0], [4.4, 3, 4.6])
      .ball([5.4, -4.4, 3.4], [3.2, 1.5, 2.8])
      .ball([5.4, -4.4, -3.4], [3.2, 1.5, 2.8])
      .ball([3.4, 3, 5.4], [3, 1.7, 1.7]),
  );
  m.part('breu', {}, (g) =>
    g
      .ball([6, -1.5, 3.7], [2.9, 2.6, 2.5])
      .ball([6, -1.5, -3.7], [2.9, 2.6, 2.5])
      .ball([10.8, 1.4, 0], [1.4, 1.6, 1.4])
      .ball([5, 6.4 + jaw * 3, 0], [5, 3 + jaw * 3.4, 4]),
  );
  m.part('brasa', {}, (g) => g.ball([7.6, -1.3, 3.9], 1.7).ball([7.6, -1.3, -3.9], 1.7));
  for (const [x, y, z, r] of [
    [2, -6.2, 5.4, 1.7],
    [-2.4, -2.6, 7, 1.9],
    [-6, -6.4, 4.8, 1.3],
    [8.4, -6.6, 1, 1.3],
  ]) {
    m.part('carne2', { k: 0.3 }, (g) => g.ring([x, y, z], [x * 0.3, y * 0.3, z], r * 1.1, r * 0.42));
    m.part('brasa', {}, (g) => g.ball([x, y, z], r));
  }
  for (const s of [-1, 1]) {
    const [a, b, c] = [
      [-1, 5, s * 5.6],
      [5 + jaw, 9 + jaw * 5, s * (6 + jaw * 2.4)],
      [10.5 + jaw, 8.4 + jaw * 7, s * (2.6 + jaw * 3)],
    ];
    m.part('osso', { k: 0.8, bump: [0.2, 0.6] }, (g) => g.cone(a, b, 2.1, 1.7).cone(b, c, 1.7, 1.1));
    for (let i = 0; i < 4; i++) {
      const p = V.mix(V.mix(a, b, 0.4), c, i / 3.4);
      fang(m, 'dente', p, V.add(p, [0.8, -3 - (i % 2), -s * 0.6]), 0.75);
    }
    for (let i = 0; i < 3; i++) m.part('veia', {}, (g) => g.cone([-1 + i * 2, 4 + i * 0.4, s * 4.6], V.mix(a, b, 0.3 + i * 0.3), 0.42)); // tendões
  }
  for (let i = 0; i < 7; i++)
    fang(m, 'dente', [9.6 - Math.abs(i - 3) * 1, 4, (i - 3) * 1.4], [10.8 - Math.abs(i - 3), 8 + (i % 2) * 2.6, (i - 3) * 1.3], 0.85);
  for (let i = 0; i < 5; i++)
    fang(m, 'osso2', [-3 - i * 2, -7 + i * 0.5, (i - 2) * 2.2], [-11 - i * 2.6, -14 + i * 3 - H(i, 5) * 3, (i - 2) * 3.4], 1.7, 'osso');
  m.pop();

  // ---- braços compridos de carne viva, garras enormes ----
  const braco = (s, alvo) => {
    const ombro = [-3, -31, s * 16];
    const { elbow, hand: pulso } = ik(ombro, alvo, 22, 24, [-0.6, 0.7, s * 0.7]);
    m.part('carne', { k: 1.4, bump: [0.5, 0.35], paint: manchas }, (g) =>
      g
        .ball(ombro, [6.6, 6, 5.6])
        .cone(ombro, elbow, 4.2, 2.8)
        .ball(elbow, 3.2)
        .cone(elbow, V.mix(elbow, pulso, 0.35), 2.8, 3.8)
        .cone(V.mix(elbow, pulso, 0.35), pulso, 3.8, 2),
    );
    fang(m, 'osso', elbow, V.add(elbow, [-8, -3, s * 2]), 1.6);
    fang(m, 'osso', V.add(ombro, [-1, -4, 0]), V.add(ombro, [-6, -13, s * 3]), 1.9);
    const u = V.norm(V.sub(pulso, elbow));
    // farrapos pendurados do antebraço
    for (let i = 0; i < 4; i++) {
      const p = V.mix(elbow, pulso, 0.1 + i * 0.24);
      m.part('veu', { k: 0.5, paint: pano }, (g) => g.cone(p, V.add(p, [-2 - trail * 5 + S(an + i) * 1.6, 8 + H(i, s + 3) * 8, 0]), 2, 0.4));
    }
    for (let i = 0; i < 4; i++) {
      const q = (i - 1.5) * 0.42;
      const d = V.norm(V.add(u, V.add([0.25, 0.1, 0], V.mul([-u[1], u[0], 0.5 * s], q))));
      const [n0, n1] = [V.add(pulso, V.mul(d, 4.4)), V.add(pulso, V.mul(d, 7.4))];
      m.part('carne2', { k: 0.4 }, (g) => g.ball(pulso, 2.3).cone(pulso, n0, 1.3, 1).cone(n0, n1, 1, 0.85));
      fang(m, 'garra', n1, V.add(V.add(pulso, V.mul(d, 14)), [0.6, 2.2, 0]), 0.95, 'osso2');
    }
  };
  braco(-1, handF);
  braco(1, handN);
  if (cast > 0.05) {
    const c = [Math.max(handF[0], handN[0]) + 10, (handF[1] + handN[1]) / 2 - 2, 2];
    m.part('luz', { bump: [0.8, 0.5] }, (g) => g.ball(c, 3 + cast * 5));
    for (let i = 0; i < 10; i++) {
      const a = i * 0.63 + an * 2,
        r = (4.6 + cast * 5) * (1 + H(i, 4) * 0.5);
      m.spot(V.add(c, [K(a) * r, S(a) * r, 5]), i % 2 ? 0xb878ff : 0xf0e0ff);
    }
  }
  m.pop();
  m.pop();
  return { ...GHOST, m };
}
const FANTASMA = {
  float: (f) => {
    const an = f * TAU;
    return {
      an,
      lean: 6 + S(an + 1) * 1.5,
      jaw: 0.25 + S(an) * 0.08,
      handN: [16 + S(an) * 1.5, 0 + S(an + 0.6) * 3, 16],
      handF: [24 + S(an + 2) * 1.5, -8 + S(an + 1.4) * 3, -12],
    };
  },
  /** Junta a luz de braços abertos (0) e a segura na frente (1 a 3) */
  cast: (i) =>
    i
      ? { an: i * 2.09, lean: 10, jaw: 0.95, cast: 0.8 + S(i * 2.1) * 0.2, handN: [27, -22, 9], handF: [29, -30, -8] }
      : { an: 0, lean: -8, jaw: 0.6, cast: 0.35, handN: [2, -46, 34], handF: [22, -48, -26] },
  dive: (i) => ({ an: i * 3, lean: 52, rise: -6, jaw: 1, trail: 1, handN: [24, -44 + i, 9], handF: [26, -50 - i, -8] }),
};

// ---------- forma 1: o Cavaleiro "Armadura de carne" ----------
// Quem desceu até o Covil para matá-la e não voltou: a carne tomou a armadura por dentro, o escudo já é uma bocarra e a
// espada, uma espinha afiada.
export const KNIGHT_MATS = {
  ...MASS_MATS,
  ouro: mat(0x94702f, { spec: 0.5, shadow: 0x2a1420 }),
  manto: mat(0x5e1c28, { shadow: 0x180618, spec: 0.12 }),
  manto2: mat(0x3c101e, { shadow: 0x12040f }),
};
export const KNIGHT = { w: 236, h: 176, ox: 118, oy: 166 };
export const KYAW = -30;
/** Aço batido: amassados com ferrugem, riscos escuros e sangue seco */
export const chapa = (p) => {
  if (veia(p, 0.16, 12) < 0.013) return 'aco2';
  const gasto = n3(p, 0.13, 21) * 0.62 + n3(p, 0.55, 5) * 0.38; // mancha grande comida pela pequena: borda salpicada
  return gasto > 0.64 ? 'ferrugem' : n3(p, 0.1, 33) * 0.6 + n3(p, 0.5, 9) * 0.4 > 0.67 ? 'sangue' : null;
};
/**
 * `hip` = quanto o quadril sai do lugar; `near` e `far` = pés [passo, altura, ponta para baixo em graus]; `hold` = mão da
 * espada e `ang` = para onde a lâmina aponta NA TELA (graus: 0 frente, -90 cima, 180 trás); `shield` = centro do escudo e
 * `guard` = para onde ele olha; `cape` = quanto o manto voa para trás; `awake` = olhos acesos (0 a 1); `plant` = quanto da
 * lâmina está fora do chão (px), com ela cravada.
 */
export function knight({
  lean = 7,
  twist = 0,
  hip = [0, 0],
  near = [-9, 0, 0],
  far = [9, 0, 0],
  hold,
  ang,
  tilt = 0,
  shield,
  guard = [0.86, -0.05, 0.5],
  roll = 0,
  head = 0,
  jaw = 0.3,
  cape = 0,
  sway = 0,
  awake = 1,
  plant = 0,
}) {
  const m = model();
  m.push(rotM(0, KYAW, 0), [KNIGHT.ox, KNIGHT.oy, 0]);
  const tela = (v) => mv(rotM(0, -KYAW, 0), v); // direção na tela → chão do modelo
  const P = [hip[0], -46 + hip[1], 0];
  const R = rotM(0, twist, lean);
  const at = (p) => V.add(mv(R, p), P);
  const pe = (y) => Math.min(-2.5, y);
  const musc = (o = [0, 0, 0]) => ({ k: 1.4, bump: [0.35, 0.45], paint: preso(m, o, (p) => fibras(p[1] * 1.2 + p[0] * 0.5 + n3(p, 0.2, 5) * 4)) });
  const aco = (k = 0, o = [0, 0, 0]) => ({ k, bump: [0.2, 0.4], paint: preso(m, o, chapa) });

  // ---- manto de carne rasgada ----
  for (let i = 0; i < 11; i++) {
    const z = (i - 5) * 3.7;
    const topo = at([-10 + Math.abs(i - 5) * 0.7, -35 + Math.abs(i - 5) * 0.5, z]);
    const l = 60 + H(i, 31) * 14 - cape * 14;
    const f = sway + i * 0.7;
    const meio = [topo[0] - 6 - cape * 12 + S(f) * 1.5, topo[1] + l * 0.42, z * 1.15];
    const fim = [topo[0] - 19 - cape * 38 + S(f + 1) * 4, pe(topo[1] + l * (1 - cape * 0.3)), z * 1.35];
    m.part(
      i % 3 === 1 ? 'manto2' : 'manto',
      { k: 2, bump: [0.5, 0.25], paint: (p) => (veia(p, 0.18, 3) < 0.016 ? 'veia' : n3(p, 0.13, 7) > 0.64 ? 'manto2' : null) },
      (g) => limb(g, [topo, meio, [fim[0] + 5, fim[1] - l * 0.24, fim[2]], fim], (t) => 3.5 - 2.7 * t ** 3, 8),
    );
  }

  // ---- pernas: músculo atrás, placas na frente ----
  const perna = ([dx, lift, ponta], s) => {
    const quadril = V.add(P, [0, 3, s * 7.4]);
    const q = (Math.max(0, ponta) * Math.PI) / 180;
    const { elbow: joelho, hand: tornozelo } = ik(quadril, [dx, -Math.max(6.6, S(q) * 17 + K(q) * 5.8) - lift, s * 9], 21.5, 20.5, [
      1,
      -0.1,
      s * 0.18,
    ]); // na ponta do pé, o tornozelo sobe
    const o = [quadril[0] + s * 40, quadril[1], 0],
      c = [joelho[0] + s * 40, joelho[1], 0];
    m.part('musculo2', musc(joelho), (g) =>
      g
        .cone(V.add(quadril, [-1.6, 0, 0]), V.add(joelho, [-1, 0, 0]), 8.2, 5.6)
        .cone(V.add(joelho, [-1.6, 2, 0]), V.add(V.mix(joelho, tornozelo, 0.5), [-2.6, 0, 0]), 5.6, 5.6)
        .cone(V.add(V.mix(joelho, tornozelo, 0.5), [-2.4, 0, 0]), tornozelo, 5.4, 3.8),
    );
    m.part('aco', aco(1, o), (g) =>
      g.cone(V.add(V.mix(quadril, joelho, 0.1), [2, 0, s * 2]), V.add(V.mix(quadril, joelho, 0.78), [1.8, 0, s * 1.4]), 8.6, 6.5),
    );
    m.part('aco', aco(1, c), (g) =>
      g.cone(V.add(V.mix(joelho, tornozelo, 0.16), [1.6, 0, s * 0.6]), V.add(V.mix(joelho, tornozelo, 0.86), [1.3, 0, s * 0.4]), 6.2, 4.7),
    );
    m.part('aco2', {}, (g) =>
      g
        .ring(V.add(V.mix(joelho, tornozelo, 0.2), [1.4, 0, s * 0.6]), V.sub(tornozelo, joelho), 6, 0.9)
        .ring(V.add(V.mix(joelho, tornozelo, 0.84), [1.2, 0, s * 0.4]), V.sub(tornozelo, joelho), 4.7, 0.8),
    );
    m.part('aco', aco(0.8, c), (g) => g.ball(V.add(joelho, [2.2, 0, s * 0.6]), [6, 5.8, 6.4]).ball(V.add(joelho, [0.5, -0.5, s * 5]), [4.4, 5, 2.2]));
    fang(m, 'osso', V.add(joelho, [6, -1, 0]), V.add(joelho, [13, -7, s]), 2, 'osso2');
    m.push(rotM(0, s * -7, ponta), tornozelo);
    m.part('aco2', { k: 0.6 }, (g) => g.ball([-2.6, 1.4, 0], [5.4, 5.2, 4.8]));
    for (let i = 0; i < 4; i++)
      m.part(i % 2 ? 'aco2' : 'aco', aco(0, [s * 30, 0, 0]), (g) =>
        g.ball([1 + i * 3.4, 2.2 + i * 0.8, 0], [4.8 - i * 0.3, 4.3 - i * 0.7, 5 - i * 0.45]),
      );
    m.part('aco', {}, (g) => g.cone([11, 5, 0], [17, 5.6, 0], 1.9, 0.5));
    m.part('musculo2', { k: 0.6 }, (g) => g.ball([-3, -3, s * 3], [2.6, 3, 2]));
    m.pop();
  };
  perna(far, -1);
  perna(near, 1);

  // ---- tronco ----
  m.push(R, P);
  m.part(
    'carne',
    { k: 3, bump: [0.8, 0.26], paint: preso(m, [0, 0, 0], (p) => (n3(p, 0.17, 6) > 0.5 ? fibras(p[1] * 1.1 + p[0] * 0.4) : pinta(p))) },
    (g) =>
      g
        .ball([0, -3, 0], [11, 9, 12.6])
        .ball([0, -13, 0], [10.6, 10, 12.4])
        .ball([0, -25, 0], [13, 13, 16.4])
        .ball([12, -22, 10], [4, 4.6, 4.4])
        .ball([-9, -33, 7], [6, 6, 7]),
  );
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++)
      m.part(i % 2 ? 'osso2' : 'osso', { bump: [0.15, 0.6] }, (g) =>
        limb(
          g,
          [
            [-9, -17 + i * 4.2, s * 11],
            [4, -18 + i * 4.4, s * (16.6 - i * 0.5)],
            [14 - i * 0.6, -14 + i * 4.2, s * 8],
            [15 - i * 0.8, -11.6 + i * 4, s * 1.6],
          ],
          (t) => 1.8 - 1.2 * t * t,
          7,
        ),
      );
  // peitoral rachado: a carne empurra por dentro do rombo
  m.part('aco', aco(1.6), (g) =>
    g
      .ball([1.4, -26, 0], [14.8, 12.4, 17.6])
      .ball([8, -26, 0], [9.4, 9, 10])
      .ball([14.6, -21.5, 10], [7, 7.4, 6.6], [0, 0, 24], true)
      .ball([17, -33, 4], [3, 6, 2.2], [0, 0, 20], true)
      .ball([0, -9.6, 0], [32, 6.4, 32], undefined, true),
  );
  m.part('ouro', { k: 0.4 }, (g) =>
    limb(
      g,
      [
        [-13, -17.4, 11],
        [2, -17, 21],
        [20, -16.8, 10],
        [17, -17, -8],
      ],
      [0.9, 0.9],
      10,
    ),
  );
  eye(m, [12.4, -22, 11.4], 4, [0.7, 0.05, 0.75], { gaze: [1, 0.1, 0.5], open: 0.75 * awake, scowl: 12, mats: OLHO });
  // cinto e escarcela: placas penduradas por cima das coxas
  m.part('couro', { bump: [0.2, 0.6] }, (g) => g.ring([0, 0, 0], [0, 1, 0], 11.4, 2));
  for (const [x, z, ry, l] of [
    [4, 11.6, 24, 9],
    [-6, 11, -24, 8.4],
    [11, 4.6, 66, 8.4],
    [11, -4.6, 112, 8],
    [4, -11.6, 150, 8.6],
  ]) {
    m.push(rotM(0, ry, 0), [x, 1, z]);
    m.push(rotM(-12, 0, 0));
    for (let i = 0; i < 3; i++)
      m.part(i === 1 ? 'aco2' : 'aco', aco(0, [x * 3, 0, 0]), (g) =>
        g.box([0, 2 + i * (l / 3) * 1.1, 0.6 + i * 0.3], [5.4 - i * 0.7, l / 4.4, 1], 0.7),
      );
    m.pop();
    m.pop();
  }
  face(m, [14, 1, 1], [1, 0.05, 0.25], [0.1, 1, 0], 5.6, 0.7, { skin: 'osso', dark: 'breu', tooth: 'dente' }); // fivela: uma caveira
  // gola: dentes em volta do pescoço
  m.part('aco2', { k: 0.6 }, (g) => g.ring([1, -36, 0], [0.16, 1, 0], 9.4, 2.4));
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + 0.2;
    fang(m, 'dente', [1 + K(a) * 10, -36.5 - K(a) * 1.2, S(a) * 10], [1 + K(a) * 12.6, -43 - K(a) * 1.4 - (i % 2) * 1.6, S(a) * 12.6], 1.4, 'dente2');
  }
  m.part('musculo2', musc(), (g) => g.cone([0, -34, 0], [3, -42, 0], 6.4, 5));

  // ---- ombreiras: três lâminas, espigões de osso; a de perto rachou e um olho empurrou para fora ----
  for (const s of [-1, 1]) {
    const o = [-1, -32, s * 19.4];
    for (let i = 2; i >= 0; i--)
      m.part(i === 1 ? 'aco2' : 'aco', aco(0, [0, i * 9, 0]), (g) =>
        g.ball(V.add(o, [-0.4 * i, i * 4.4 - 1, s * (i * 1.3 - 0.6)]), [10.8 - i * 1.3, 7.4 - i * 0.8, 8.8 - i * 0.8]),
      );
    for (let i = 0; i < 3; i++)
      fang(m, 'osso', V.add(o, [-5 + i * 4.6, -6, s * 2]), V.add(o, [-11 + i * 5.4, -17 - (i === 1 ? 5 : 0), s * (5 + i)]), 2.1, 'osso2');
    if (s > 0) {
      m.part('carne2', { k: 1.4, bump: [0.5, 0.4], paint: pinta }, (g) =>
        g
          .ball(V.add(o, [5, 0, 7]), [5.6, 5.4, 3.6])
          .ball(V.add(o, [0, 3.6, 8]), [3, 2.6, 2.4])
          .ball(V.add(o, [8.6, 4, 5]), [2.6, 3, 2.4]),
      );
      eye(m, V.add(o, [5.4, -0.2, 8.6]), 4.4, [0.45, -0.05, 1], { gaze: [1, 0.1, 0.4], open: 0.85 * awake, scowl: 16, mats: OLHO });
    } else m.part('carne', { k: 1.6, bump: [0.7, 0.3], paint: pinta }, (g) => g.ball(V.add(o, [4, 3, 0]), [7, 6, 6]).ball(V.add(o, [9, 1, 2]), 3));
  }

  // ---- elmo: fenda dos olhos, viseira rasgada em bocarra, coroa de ossos ----
  m.push(rotM(0, -twist * 0.7, -lean * 0.55 + head), [3.6, -39, 0]);
  m.part('breu', {}, (g) => g.ball([1, -9, 0], [7.4, 8.6, 6.8]).ball([5.4, -3, 0], [4.6, 5, 4.4]));
  m.part('aco', aco(1.8, [20, 0, 0]), (g) =>
    g
      .ball([0.6, -9.4, 0], [8.8, 9.8, 8.2])
      .cone([3.4, -8, 0], [7, -3.4, 0], 6.2, 5)
      .box([10, -11, 0], [6.4, 1.5, 9], 0.4, [0, 0, -5], true)
      .ball([11, -2.2 + jaw * 1.6, 0], [7.2, 4.2 + jaw * 2.6, 6.2], undefined, true),
  );
  m.part('aco2', { k: 0.3 }, (g) => g.cone([9.6, -10, 0], [1, -19.4, 0], 1.1, 1.5).cone([1, -19.4, 0], [-8, -10, 0], 1.5, 1)); // crista
  if (awake > 0.2) {
    m.part('iris', {}, (g) => g.ball([7.8, -11, 3.1], [1.5, 1.5 * awake, 2.1]).ball([7.8, -11, -3.1], [1.5, 1.5 * awake, 2.1]));
    m.spot([9.4, -11.2, 3], 0xfff0b0, { bias: 3 });
  }
  const queixo = [6 - jaw * 1.4, 1.6 + jaw * 4.4, 0];
  m.part('carne2', { k: 1.2, bump: [0.4, 0.4], paint: pinta }, (g) =>
    g
      .ball(queixo, [5.6, 2.4, 4.8])
      .cone([-1, -1, 4.6], V.add(queixo, [-1, 0, 3.4]), 2, 1.7)
      .cone([-1, -1, -4.6], V.add(queixo, [-1, 0, -3.4]), 2, 1.7),
  );
  for (let i = -3; i <= 3; i++) {
    const x = 10.4 - Math.abs(i) * 0.9;
    fang(m, 'dente', [x, -5.6 + jaw * 0.4, i * 1.55], [x + 0.8, -0.4 - (i % 2 ? 1.4 : 0) + jaw * 1.6, i * 1.5], 1.05);
    if (Math.abs(i) < 3)
      fang(
        m,
        'dente',
        V.add(queixo, [4.6 - Math.abs(i) * 0.8, -1, i * 1.5]),
        V.add(queixo, [5.6 - Math.abs(i) * 0.8, -4.4 + (i % 2 ? 1 : 0), i * 1.4]),
        0.9,
      );
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.35;
    const alto = [15, 8, 12, 9, 14, 8, 11, 9, 12][i];
    const base = [K(a) * 6.4, -15.6 + Math.abs(S(a)) * 1, S(a) * 6.4];
    fang(m, 'osso', base, V.add(base, [K(a) * 4.6 - 2.4, -alto, S(a) * 5]), 1.7, 'osso2');
  }
  m.pop();
  m.pop();

  // ---- braços ----
  const braco = (s, alvo, polo) => {
    const ombro = at([-1, -30, s * 19]);
    const { elbow, hand: pulso } = ik(ombro, alvo, 21, 20.5, polo);
    m.part('musculo', musc(ombro), (g) =>
      g
        .cone(ombro, V.mix(ombro, elbow, 0.5), 6.6, 6.6)
        .cone(V.mix(ombro, elbow, 0.5), elbow, 6.4, 4.8)
        .ball(elbow, 4.8),
    );
    m.part('aco2', {}, (g) => g.ring(V.mix(ombro, elbow, 0.62), V.sub(elbow, ombro), 6.1, 1.2));
    m.part('aco', aco(0.8, elbow), (g) => g.cone(V.mix(elbow, pulso, 0.16), V.mix(elbow, pulso, 0.84), 6, 4.5));
    m.part('aco2', {}, (g) =>
      g.ring(V.mix(elbow, pulso, 0.8), V.sub(pulso, elbow), 4.7, 0.9).ring(V.mix(elbow, pulso, 0.24), V.sub(pulso, elbow), 5.9, 0.9),
    );
    m.part('aco', aco(0, elbow), (g) => g.ball(elbow, [5.8, 5.6, 5.8]));
    const fora = V.norm(V.sub(elbow, V.mix(ombro, pulso, 0.5)));
    fang(m, 'osso', V.add(elbow, V.mul(fora, 4)), V.add(elbow, V.add(V.mul(fora, 12), [0, -3, 0])), 2, 'osso2');
    m.part('aco2', { k: 1, bump: [0.2, 0.5] }, (g) => g.ball(pulso, [4.7, 4.6, 4.7]));
    return pulso;
  };
  // ---- escudo: a bocarra da forma 1, presa no braço de longe ----
  const n = V.norm(guard);
  braco(-1, V.sub(shield, V.mul(n, 6)), [-0.4, 1, -0.5]);
  m.push(facing(n), shield);
  m.push(rotM(0, 0, roll));
  m.part('aco2', aco(), (g) => g.ball([0, 0, -1.4], [18.4, 22.4, 4]));
  m.part('carne', { k: 2.6, bump: [0.8, 0.26], paint: preso(m, [0, 0, 0], pinta) }, (g) => {
    g.ball([0, 0, 0.6], [16.6, 20.4, 5.4]);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      g.ball([K(a) * 13.6, S(a) * 17, 3], 2.6 + H(i, 41) * 1.8);
    }
    g.ball([0, 0, 6], [9.6, 13, 5.6], undefined, true);
  });
  m.part('goela', {}, (g) => g.ball([0, 0, 0.6], [9.6, 13, 2.6]));
  m.part('gengiva', { k: 1.4, bump: [0.3, 0.5] }, (g) => {
    for (let i = 0; i < 20; i++) g.ball([K((i / 20) * TAU) * 10, S((i / 20) * TAU) * 13.4, 4.4], 1.9 + H(i, 42) * 0.7);
  });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.12;
    const l = 4.4 + H(i, 43) * 3 + Math.abs(S(a)) * 1.6;
    fang(m, 'dente', [K(a) * 9.8, S(a) * 13, 5], [K(a) * (9.8 - l), S(a) * (13 - l), 7.4], 1.4, 'dente2');
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.3;
    fang(m, 'osso', [K(a) * 16, S(a) * 20, 0], [K(a) * 23, S(a) * 27.4, 1], 2, 'osso2');
  }
  eye(m, [0, 0, 2.6], 5, [0, 0, 1], { gaze: [0.35, 0, 1], open: 0.9 * awake, mats: OLHO });
  for (const [x, y] of [
    [-14, -9],
    [14, 8],
    [-11, 15],
  ])
    m.part('aco', aco(), (g) => g.ball([x, y, 2.6], [4.8, 6, 3.4]));
  m.pop();
  m.pop();

  // ---- espadão: a espinha afiada, com carne subindo pela lâmina ----
  const mao = braco(1, hold, [-0.7, 0.8, 0.5]);
  const X = tela(V.norm([K((ang * Math.PI) / 180), S((ang * Math.PI) / 180), tilt]));
  const v = tela([0, 0, 1]);
  const Z = V.norm(V.sub(v, V.mul(X, V.dot(v, X))));
  m.push(cols(X, V.cross(Z, X), Z), mao);
  espadao(m, plant || 90, awake);
  m.pop();
  m.part('aco', aco(0.5, mao), (g) => {
    for (let i = 0; i < 4; i++) g.ball(V.add(mao, V.add(V.mul(X, (i - 1.5) * 2), V.mul(Z, 3.6))), [1.6, 1.9, 1.5]); // dedos fechados no cabo
  });
  m.pop();
  return { ...KNIGHT, m };
}
/** O espadão na transformação atual: cabo na origem, lâmina em +x, cortada em `ate` (o resto está enterrado) */
export function espadao(m, ate, awake = 1) {
  m.part('couro', { bump: [0.2, 0.8] }, (g) => g.cyl([-10, 0, 0], [8, 0, 0], 1.9));
  m.part('osso', { k: 0.8, bump: [0.2, 0.5] }, (g) => g.ball([-11, 0, 0], [3, 2.8, 2.8]).ball([-13.4, 0.6, 0], [1.8, 2.2, 2]));
  m.part('osso2', { k: 1, bump: [0.2, 0.5] }, (g) => {
    for (const s of [-1, 1])
      limb(
        g,
        [
          [7, s * 1, 0],
          [9, s * 8, 0],
          [16, s * 13, 0],
        ],
        [2.6, 0.7],
        6,
      );
  });
  m.part(
    'osso',
    {
      bump: [0.3, 0.3],
      paint: preso(m, [0, 0, 0], (p) => (veia(p, 0.2, 15) < 0.014 ? 'osso2' : n3(p, 0.16, 19) * 0.7 + n3(p, 0.6, 3) * 0.3 > 0.62 ? 'sangue' : null)),
    },
    (g) => {
      g.pol(LAMINA, 1.7, 1.5);
      if (ate < 86) g.box([ate + 50, 0, 0], [50, 30, 30], 0.1, undefined, true);
    },
  );
  for (const s of [-1, 1])
    m.part('osso2', { k: 0.7, bump: [0.2, 0.5] }, (g) => {
      for (let i = 0; i < 11 && 13 + i * 6 < ate; i++)
        g.ball([11 + i * 6, -0.8 + i * 0.06, s * 1.5], [2.9, 2.9 - i * 0.14, 1.7 - i * 0.05]).ball(
          [11 + i * 6, -3.4 + i * 0.16, s * 1.2],
          [1.1, 1.5, 0.9],
        );
    });
  m.part('carne2', { k: 1.4, bump: [0.5, 0.4], paint: preso(m, [0, 0, 0], pinta) }, (g) => {
    g.ball([7, 0, 0], [4, 4.4, 3.4]);
    limb(
      g,
      [
        [7, 0, 2],
        [18, -6, 3],
        [24, 5, 2.6],
        [36, -2, 2],
      ],
      [2.6, 0.7],
      9,
    );
    limb(
      g,
      [
        [7, 1, 2],
        [14, 7, 2.6],
        [22, 1, 2.6],
        [29, 5, 1.6],
      ],
      [2.2, 0.6],
      8,
    );
  });
  eye(m, [8, 0, 2.6], 2.7, [0, 0, 1], { gaze: [0.4, 0.1, 1], open: 0.8 * awake, mats: OLHO });
}
/** Perfil da lâmina: farpas dos dois lados (x = comprimento a partir da mão) */
const LAMINA = [
  [8, -4],
  [14, -8],
  [19, -5.6],
  [25, -9.4],
  [30, -6.4],
  [38, -7.6],
  [43, -11.4],
  [48, -6.8],
  [57, -7],
  [62, -10],
  [66, -5.6],
  [76, -4],
  [86, 0.6],
  [76, 3],
  [64, 3.8],
  [59, 7.4],
  [54, 4.4],
  [43, 5],
  [38, 8.8],
  [33, 5.2],
  [22, 5.6],
  [17, 8.6],
  [13, 5],
  [8, 4],
];
/** Ajoelhado diante de quem chega, as mãos no espadão cravado no chão */
export const JOELHO = {
  hip: [-2, 18],
  near: [-25, 0, 62],
  far: [17, 0, 0],
  hold: [19, -51, 15],
  ang: 90,
  plant: 50,
  shield: [22, -26, -21],
  guard: [0.75, -0.1, 0.35],
};
/** Escudo na frente e espadão arrastado atrás */
const GUARDA = { hold: [-7, -36, 28], ang: 158, shield: [27, -47, -7] };
const GOLPE = { shield: [-26, -48, -24], guard: [0.2, 0, -1] }; // atacando, o escudo sai da frente
const CAVALEIRO = {
  /** Passada pesada, a ponta da espada riscando o chão */
  walk(f) {
    const a = f * TAU;
    const pe = (fase) => {
      const x = K(a + fase) * 18,
        alto = Math.max(0, -S(a + fase));
      return [
        x,
        alto * 9,
        alto > 0 ? 34 * S(Math.max(0, K(a + fase + Math.PI))) - 10 * Math.max(0, K(a + fase)) : Math.max(0, -K(a + fase) - 0.6) * 60,
      ];
    };
    return {
      ...GUARDA,
      lean: 11 + S(a * 2) * 1.4,
      twist: K(a) * 6,
      hip: [1, 2.6 - Math.abs(S(a)) * 2.6],
      near: pe(0),
      far: pe(Math.PI),
      hold: V.add(GUARDA.hold, [-K(a) * 4, -Math.abs(S(a)) * 1.5, 0]),
      ang: 158 + K(a) * 1.6,
      shield: V.add(GUARDA.shield, [1, S(a * 2) * 1.2, 0]),
      cape: 0.34 + S(a * 2) * 0.06,
      sway: a,
      jaw: 0.3 + S(a * 2) * 0.08,
    };
  },
  guard(f) {
    const r = S(f * TAU);
    return {
      ...GUARDA,
      lean: 9 + r,
      hip: [0, 2 + r * 0.7],
      near: [-13, 0, 0],
      far: [11, 0, 0],
      shield: V.add(GUARDA.shield, [0, r * 1.2, 0]),
      sway: f * TAU,
      jaw: 0.25 + r * 0.12,
      cape: 0.08,
    };
  },
  windup(i) {
    return [
      {
        ...GUARDA,
        lean: 2,
        twist: 10,
        hip: [-3, 3],
        near: [-16, 0, 0],
        far: [11, 0, 0],
        hold: [-20, -52, 26],
        ang: 186,
        shield: [25, -52, -9],
        cape: 0.1,
        jaw: 0.4,
      },
      {
        lean: -9,
        twist: 24,
        hip: [-7, 4],
        near: [-20, 0, 0],
        far: [13, 0, 0],
        hold: [-20, -78, 20],
        ang: 203,
        shield: [20, -54, -16],
        guard: [0.9, -0.1, 0.1],
        cape: 0.05,
        jaw: 0.8,
        head: 8,
      },
      {
        lean: -13,
        twist: 28,
        hip: [-9, 5],
        near: [-21, 0, 0],
        far: [14, 0, 0],
        hold: [-17, -84, 16],
        ang: 208,
        shield: [17, -56, -18],
        guard: [0.95, -0.15, 0],
        cape: 0,
        jaw: 1,
        head: 12,
        sway: 1,
      },
    ][i];
  },
  slash(i) {
    return [
      {
        ...GOLPE,
        lean: 19,
        twist: -24,
        hip: [12, 6],
        near: [-20, 0, 34],
        far: [25, 0, 0],
        hold: [36, -64, 12],
        ang: -16,
        cape: 0.9,
        jaw: 1,
        head: -4,
      },
      {
        ...GOLPE,
        lean: 27,
        twist: -30,
        hip: [15, 9],
        near: [-19, 0, 38],
        far: [27, 0, 0],
        hold: [38, -44, 12],
        ang: 10,
        cape: 0.8,
        jaw: 0.8,
        head: -6,
        sway: 1,
      },
      {
        ...GOLPE,
        lean: 25,
        twist: -26,
        hip: [13, 9],
        near: [-19, 0, 34],
        far: [26, 0, 0],
        hold: [34, -36, 14],
        ang: 23,
        cape: 0.45,
        jaw: 0.5,
        sway: 2,
      },
    ][i];
  },
  leap(i) {
    return [
      {
        lean: 12,
        twist: 14,
        hip: [0, -8],
        near: [-14, 14, 46],
        far: [6, 26, 20],
        hold: [-12, -88, 18],
        ang: 200,
        shield: [24, -62, -10],
        cape: 0.7,
        jaw: 0.8,
      },
      {
        ...GOLPE,
        lean: 22,
        twist: -14,
        hip: [2, -12],
        near: [-10, 26, 30],
        far: [16, 18, -6],
        hold: [30, -86, 12],
        ang: -26,
        cape: 0.2,
        jaw: 1,
        sway: 2,
      },
    ][i];
  },
  /** Espadão cravado no chão (queda do salto e onda) */
  smash(i) {
    return [
      {
        ...GOLPE,
        lean: 38,
        twist: -18,
        hip: [6, 17],
        near: [-20, 0, 46],
        far: [22, 0, 0],
        hold: [38, -25, 12],
        ang: 15,
        cape: 0.7,
        jaw: 1,
        head: -14,
      },
      {
        ...GOLPE,
        lean: 30,
        twist: -14,
        hip: [5, 12],
        near: [-19, 0, 36],
        far: [21, 0, 0],
        hold: [36, -27, 14],
        ang: 17,
        cape: 0.2,
        jaw: 0.5,
        head: -8,
        sway: 1,
      },
    ][i];
  },
  /** Dormindo antes da luta: ajoelhado, cabeça baixa, só o peito se mexe */
  sleep(f) {
    const r = S(f * TAU);
    return { ...JOELHO, lean: 17 - r, hip: [-2, 18 - r * 0.6], head: 30, jaw: 0.05, sway: r * 0.3, awake: 0 };
  },
  /** Os olhos acendem e a cabeça sobe (0), ele arranca o espadão do chão (1) e se põe de pé (2) */
  wake(i) {
    return [
      { ...JOELHO, lean: 12, head: -4, jaw: 0.35, awake: 1 },
      { ...JOELHO, lean: 5, hip: [-3, 13], near: [-24, 0, 50], hold: [20, -60, 16], ang: 86, plant: 60, head: -10, jaw: 0.7, cape: 0.1, sway: 1 },
      { ...GUARDA, lean: 3, hip: [-3, 5], near: [-18, 0, 18], far: [13, 0, 0], hold: [6, -62, 28], ang: 128, head: -8, jaw: 0.6, cape: 0.2, sway: 2 },
    ][i];
  },
  /** Investida: corre atrás do escudo erguido */
  charge(f) {
    const a = f * TAU;
    const pe = (fase) => {
      const x = K(a + fase) * 25,
        alto = Math.max(0, -S(a + fase));
      return [x - 3, alto * 13, alto > 0 ? 40 * Math.max(0, -K(a + fase)) - 8 * Math.max(0, K(a + fase)) : Math.max(0, -K(a + fase) - 0.4) * 60];
    };
    return {
      lean: 27 + S(a * 2) * 2,
      twist: 16 + K(a) * 4,
      hip: [3, 5 - Math.abs(S(a)) * 3.4],
      near: pe(0),
      far: pe(Math.PI),
      hold: [-22, -40 + S(a * 2) * 1.6, 26],
      ang: 172 + K(a) * 3,
      shield: [35, -46 + S(a * 2) * 1.6, 2],
      guard: [1, -0.08, 0.32],
      head: 10,
      jaw: 0.9,
      cape: 0.95 + S(a * 2) * 0.05,
      sway: a,
    };
  },
  /** Tonto depois de bater na parede: escudo caído, apoiado no espadão */
  stun(i) {
    return {
      lean: 24 + i * 2,
      hip: [-2, 9 + i],
      near: [-17, 0, 24],
      far: [13, 0, 0],
      hold: [26, -38 + i, 16],
      ang: 74,
      plant: 40,
      shield: [12, -30 + i, -24],
      guard: [0.3, 0.3, -0.9],
      head: 26 - i * 14,
      jaw: 0.6,
      cape: 0,
      sway: i * 1.6,
      awake: 0.45,
    };
  },
  /** Corte de baixo para o alto: a lâmina sai de trás (0), rasga para cima (1) e para no céu (2) */
  rise(i) {
    return [
      { ...GOLPE, lean: 24, twist: 14, hip: [-2, 12], near: [-18, 0, 26], far: [17, 0, 0], hold: [-14, -24, 26], ang: 168, cape: 0.1, jaw: 0.6, head: -18 },
      { ...GOLPE, lean: 6, twist: -16, hip: [6, 5], near: [-18, 0, 30], far: [20, 0, 0], hold: [36, -52, 16], ang: -34, cape: 0.7, jaw: 1, head: -16, sway: 1 },
      { ...GOLPE, lean: -8, twist: -20, hip: [5, 2], near: [-17, 0, 34], far: [17, 0, 0], hold: [24, -82, 12], ang: -72, cape: 0.5, jaw: 0.8, head: -22, sway: 2 },
    ][i];
  },
  /** Desperto (e furioso): braços abertos, urro para o alto */
  roar(i) {
    return {
      lean: -10 + i * 2,
      hip: [-2, 3],
      near: [-16, 0, 0],
      far: [13, 0, 0],
      hold: [-14, -62 - i * 2, 40],
      ang: 206 + i * 3,
      shield: [20, -66 + i, -34],
      guard: [0.7, -0.3, 0.7],
      cape: 0.25 + i * 0.15,
      jaw: 1,
      head: -20 + i * 3,
      sway: i * 2,
    };
  },
};

/** Folhas: materiais e quadros na ordem das animações (src/art/anims.ts) */
export const ABOMINATION = {
  abomination: {
    mats: MASS_MATS,
    frames: [
      ...volta(mass, poses.idle, 6),
      ...volta(mass, poses.walk, 8),
      ...volta(mass, poses.sleep, 4),
      ...ordem(mass, poses.roar, 3),
      ...ordem(mass, poses.raise, 2),
      ...ordem(mass, poses.slam, 2),
      ...ordem(mass, poses.vomit, 3),
      ...volta(mass, poses.charge, 4),
      ...ordem(mass, poses.stun, 2),
    ],
  },
  abomspecter: {
    mats: SPECTER_MATS,
    frames: [...volta(ghost, FANTASMA.float, 8), ...ordem(ghost, FANTASMA.cast, 4), ...ordem(ghost, FANTASMA.dive, 2)],
  },
  abomknight: {
    mats: KNIGHT_MATS,
    frames: [
      ...volta(knight, CAVALEIRO.walk, 8),
      ...volta(knight, CAVALEIRO.guard, 4),
      ...ordem(knight, CAVALEIRO.windup, 3),
      ...ordem(knight, CAVALEIRO.slash, 3),
      ...ordem(knight, CAVALEIRO.leap, 2),
      ...ordem(knight, CAVALEIRO.smash, 2),
      ...ordem(knight, CAVALEIRO.roar, 2),
      ...volta(knight, CAVALEIRO.sleep, 4),
      ...ordem(knight, CAVALEIRO.wake, 3),
      ...volta(knight, CAVALEIRO.charge, 6),
      ...ordem(knight, CAVALEIRO.stun, 2),
      ...ordem(knight, CAVALEIRO.rise, 3),
    ],
  },
};
