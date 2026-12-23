// Peças do mar usadas nas esculturas do Ato 2 (tidemother.mjs e drowned.mjs): coral, cracas, rosto de afogado, casco e
// pinça de caranguejo, sino de bronze. As peças recebem o modelo (sculpt.mjs) e usam os materiais de AFOGADO e CASCO.
import { V, rotM } from './sculpt.mjs';
import { mat } from './develop.mjs';
import { cols } from './limbs.mjs';
import { fang, H, K, limb, n3, preso, S, veia } from './anatomy.mjs';

/** Cones em sequência por pontos dados; `r` = função de t (0 a 1) */
export const fio = (g, pts, r) => {
  for (let i = 0; i < pts.length - 1; i++) g.cone(pts[i], pts[i + 1], r(i / (pts.length - 1)), r((i + 1) / (pts.length - 1)));
  return g;
};
/** Galho de coral que se divide */
export function galho(m, base, dir, len, r, seed, fundo = 2, mats = ['coral', 'coral2']) {
  const d = V.norm(dir);
  const ponta = V.add(base, V.mul(d, len));
  m.part(mats[0], { bump: [0.25, 0.7], paint: (p) => (n3(p, 0.6, seed) > 0.66 ? mats[1] : null) }, (g) => g.cone(base, ponta, r, r * 0.72));
  if (!fundo) return ponta;
  const lado = V.norm(V.cross(d, [0.3, 0.2, 1]));
  const frente = V.cross(d, lado);
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1;
    const aberto = V.add(V.mul(d, 1), V.add(V.mul(lado, s * (0.5 + H(seed, i) * 0.4)), V.mul(frente, (H(seed, i + 4) - 0.5) * 0.7)));
    galho(m, V.mix(base, ponta, i ? 0.62 : 0.94), aberto, len * (0.5 + H(seed, i + 8) * 0.22), r * 0.72, seed * 3 + i + 1, fundo - 1, mats);
  }
  return ponta;
}
/** Cracas: cones baixos com a boca escura, presos na superfície em `p`, virados para `n` */
export function craca(m, p, n, r) {
  const u = V.norm(n);
  m.part('craca', { k: 0.4, bump: [0.2, 0.9], paint: (q) => (n3(q, 0.8, 3) > 0.62 ? 'craca2' : null) }, (g) =>
    g.cone(V.sub(p, V.mul(u, r * 0.3)), V.add(p, V.mul(u, r * 0.7)), r, r * 0.62),
  );
  m.part('breu', {}, (g) => g.ball(V.add(p, V.mul(u, r * 1.16)), r * 0.42));
}

/**
 * Cabeça de afogada na transformação atual (x = frente), `E` = tamanho: rosto encovado, olhos acesos, lágrimas de tinta e
 * dentes finos. `mouth` = 0 a 1; `eyes` = 0 fechados.
 */
export function afogada(m, { E = 1, mouth = 0.1, eyes = 1 }) {
  const e = (x, y, z) => [x * E, y * E, z * E];
  const Q = m.local();
  const cutis = (p) => manchada(Q(p));
  m.part('pele', { k: 2 * E, bump: [0.2 * E, 0.5], paint: cutis }, (g) =>
    g
      .ball(e(0, -6, 0), e(9, 10, 8.4))
      .ball(e(4.4, 0.6, 0), e(4.6, 5.6, 5.4))
      .ball(e(7.4, -6.6, 3.5), e(2.8, 1.2, 2.8), [0, 0, 14])
      .ball(e(7.4, -6.6, -3.5), e(2.8, 1.2, 2.8), [0, 0, 14])
      .cone(e(8.2, -5, 0), e(10.2, -1.6, 0), 1.1 * E, 1.4 * E)
      .ball(e(6.4, -0.4, 4.3), e(2.2, 1.7, 1.7))
      .ball(e(6.4, -0.4, -4.3), e(2.2, 1.7, 1.7))
      .ball(e(9.6, 3.6 + mouth * 3.2, 0), e(4.6, 0.8 + mouth * 5, 4.3), undefined, true),
  );
  m.part('breu', {}, (g) =>
    g
      .ball(e(7.4, -4.2, 3.6), e(2.6, 2.3, 2.5))
      .ball(e(7.4, -4.2, -3.6), e(2.6, 2.3, 2.5))
      .ball(e(4.4, 4 + mouth * 2.4, 0), e(2.4, 1.6 + mouth * 5, 4)),
  );
  if (mouth > 0.5)
    m.part('goela', { bump: [0.2 * E, 0.6] }, (g) =>
      limb(g, [e(4, 9.6, 0), e(8, 7.6 + mouth, 0), e(9.4, 9 + mouth * 1.6, 0.6)], [2.1 * E, 1.2 * E], 5),
    ); // língua
  if (eyes) m.part('luz', {}, (g) => g.ball(e(9, -4.1, 3.9), 1.55 * E).ball(e(9, -4.1, -3.5), 1.55 * E));
  else m.part('pele2', {}, (g) => g.ball(e(8.3, -3.8, 3.7), e(2.1, 1.7, 2.3)).ball(e(8.3, -3.8, -3.7), e(2.1, 1.7, 2.3)));
  for (const z of [-1, 1])
    m.part('tinta', {}, (g) => limb(g, [e(9.8, -2.2, z * 4), e(9.2, 1.4, z * 4.8), e(7, 6 + mouth * 2, z * 4.8)], [0.74 * E, 0.42 * E], 6)); // lágrimas de tinta
  const queixo = e(5 - mouth * 1.6, 6.2 + mouth * 8, 0);
  m.part('pele', { k: 1.4 * E, bump: [0.2 * E, 0.5], paint: cutis }, (g) => {
    g.ball(queixo, e(4, 2.3, 4));
    for (const z of [-1, 1]) g.cone(e(2.4, 1, z * 5), V.add(queixo, e(-0.65, 0, z * 2.75)), 1.66 * E, 1.5 * E);
  });
  for (let i = -4; i <= 4; i++) {
    const k = Math.abs(i);
    const l = (1.1 + mouth * 3.6) * (i % 2 ? 0.76 : 1);
    fang(m, 'dente', e(9.4 - k * 0.7, 2.7, i * 1.04), e(9.8 - k * 0.7, 2.9 + l, i), 0.58 * E);
    if (k < 4) fang(m, 'dente', V.add(queixo, e(3.6 - k * 0.7, -1.2, i * 1.08)), V.add(queixo, e(4.2 - k * 0.7, -1.3 - l * 0.86, i)), 0.56 * E);
  }
}
/** Manchas da pele de afogado */
export const manchada = (p) => (veia(p, 0.15, 6) < 0.015 ? 'veia' : n3(p, 0.13, 11) * 0.7 + n3(p, 0.5, 2) * 0.3 > 0.58 ? 'pele2' : null);
/** Materiais de carne afogada, comuns às três formas */
export const AFOGADO = {
  pele: mat(0x869d8a, { shadow: 0x12203a, cool: 0.55, spec: 0.16, gloss: 7, light: 0xd2e8c8 }),
  pele2: mat(0x5f7e7c, { shadow: 0x101a36, cool: 0.55, spec: 0.2 }),
  veia: mat(0x35606e),
  tinta: mat(0x0c1420),
  breu: mat(0x070c14),
  goela: mat(0x4c2438, { spec: 0.4, shadow: 0x14081e }),
  dente: mat(0xe2e6d0, { shadow: 0x2c3a4c }),
  garra: mat(0x1c2a34, { spec: 0.6 }),
  luz: mat(0x8ff6e8, { glow: true, shadow: 0x0e6a78, light: 0xf2fffc }),
  craca: mat(0xa8a28e, { shadow: 0x221c36 }),
  craca2: mat(0x726c64, { shadow: 0x1a1630 }),
  coral: mat(0xc04c3a, { shadow: 0x34081e, spec: 0.12 }),
  coral2: mat(0x8c2a34, { shadow: 0x280620 }),
  osso: mat(0xc4bfa4, { shadow: 0x241c38 }),
};
/** Materiais de casco de caranguejo e do sino em que ele mora */
export const CASCO = {
  casca: mat(0xa8402e, { shadow: 0x2c0820, spec: 0.5, gloss: 10, light: 0xffc8a0 }),
  casca2: mat(0x742430, { shadow: 0x220618, spec: 0.4 }),
  casca3: mat(0xcc7450, { shadow: 0x3a1024, spec: 0.4 }),
  ventre: mat(0xc09a80, { shadow: 0x34182e }),
  ponta: mat(0x2a1a26, { spec: 0.6 }),
  bronze: mat(0x7c5c30, { spec: 0.7, gloss: 12, hard: true, shadow: 0x1c1028, light: 0xffeab0 }),
  bronze2: mat(0x4c3822, { spec: 0.4, hard: true, shadow: 0x140a20 }),
  zinabre: mat(0x4a8a78, { spec: 0.25, shadow: 0x0e1e38, light: 0xc0f0d8 }),
  zinabre2: mat(0x356a68, { spec: 0.2, shadow: 0x0c1834 }),
  oco: mat(0x0c0a16),
  ferro: mat(0x4a4c56, { spec: 0.4, hard: true }),
  madeira: mat(0x4a3428, { shadow: 0x160c1c }),
  alga: mat(0x4a6638, { shadow: 0x0c1c28, spec: 0.25 }),
  alga2: mat(0x304a2c, { shadow: 0x081224 }),
};
/** Manchas do casco */
export const casco = (p) =>
  veia(p, 0.2, 3) < 0.016
    ? 'casca2'
    : n3(p, 0.16, 6) * 0.6 + n3(p, 0.6, 2) * 0.4 > 0.6
      ? 'casca2'
      : n3(p, 0.14, 19) * 0.6 + n3(p, 0.5, 8) * 0.4 > 0.62
        ? 'casca3'
        : null;
/** Pinça na ponta do braço: `dir` = rumo na tela, `rolo` = giro em volta do braço, `T` = tamanho, `abre` = 0 a 1 */
export function pinca(m, tela, pulso, dir, { rolo = 0, T = 1, abre = 0.3, sujo = 0 } = {}) {
  const X = tela(V.norm(dir));
  const v = tela([0, 0, 1]);
  const Z = V.norm(V.sub(v, V.mul(X, V.dot(v, X))));
  m.push(cols(X, V.cross(Z, X), Z), pulso);
  m.push(rotM(rolo, 0, 0));
  const t = (x, y, z) => [x * T, y * T, z * T];
  const cor = preso(m, [sujo, 0, 0], casco);
  m.part('casca', { k: 2.4 * T, bump: [0.6, 0.35], paint: cor }, (g) => {
    g.ball(t(13, 0, 0), t(14.4, 11.4, 8.6)).ball(t(4, 0, 0), t(6.4, 6, 5.4));
    for (let i = 0; i < 9; i++) g.ball(t(5 + H(i, 8) * 17, -8 + H(i, 9) * 15, 6 + H(i, 10) * 1.6), (1 + H(i, 11) * 1.2) * T);
  });
  // dedo fixo (de baixo)
  m.part('casca', { k: 0.8 * T, bump: [0.4, 0.4], paint: cor }, (g) =>
    limb(g, [t(20, 6, 0), t(32, 11, 0), t(43, 5, 0)], (q) => (6.4 - q * 4.4) * T, 8),
  );
  m.part('ponta', {}, (g) => g.cone(t(39, 7.2, 0), t(45.4, 3, 0), 2.4 * T, 0.6 * T));
  for (let i = 0; i < 6; i++) fang(m, 'dente', t(23 + i * 3, 4.4 + S(i * 0.7) * 1.6, 0), t(23.4 + i * 3, 0.8 + (i % 2) * 1.4, 0), 1.3 * T, 'casca3');
  // dedo que abre (de cima)
  m.push(rotM(0, 0, -6 - abre * 44), t(18, -5, 0));
  m.part('casca', { k: 0.8 * T, bump: [0.4, 0.4], paint: cor }, (g) =>
    limb(g, [t(0, 0, 0), t(13, -8, 0), t(26, 3.4, 0)], (q) => (6.2 - q * 4.3) * T, 8),
  );
  m.part('ponta', {}, (g) => g.cone(t(22.6, 0.6, 0), t(28, 5.6, 0), 2.3 * T, 0.6 * T));
  for (let i = 0; i < 5; i++)
    fang(m, 'dente', t(4 + i * 3.4, 0.6 + Math.abs(i - 2) * 0.4, 0), t(4.6 + i * 3.4, 4.4 - (i % 2) * 1.2, 0), 1.3 * T, 'casca3');
  m.pop();
  for (let i = 0; i < 4; i++) fang(m, 'casca3', t(6 + i * 5, -9 - S(i) * 1.2, 1), t(4 + i * 5.4, -15 - (i % 2) * 2, 2), 1.6 * T, 'casca2');
  m.pop();
  m.pop();
}
/** Bronze esverdeado: o zinabre escorre em faixas e uma faixa de letras gastas dá a volta no sino */
const patina = (p, E, racha = 0) => {
  const a = Math.atan2(p[2], p[0]);
  // Rachaduras que se abrem, com a luz de dentro vazando
  if (racha && veia([p[0], p[1] * 0.8, p[2]], 0.075, 77) < racha * 0.028 && n3(p, 0.05, 5) < 0.34 + racha * 0.5) return 'luz';
  if (veia([p[0], p[1] * 0.7, p[2]], 0.1, 31) < 0.011 / E) return 'oco';
  if (E > 0.7 && p[1] > -12 && p[1] < -8 && S(a * 26) * S(a * 11 + 1) > 0.08) return 'bronze2';
  const v = n3([p[0], p[1] * 0.24, p[2]], 0.19, 4) * 0.7 + n3(p, 0.6 * E, 7) * 0.3;
  return v > 0.6 ? 'zinabre2' : v > 0.44 ? 'zinabre' : null;
};
/** Altura em que o sino se parte em dois */
export const QUEBRA = -4;
/**
 * Sino de igreja na transformação atual (boca para +y), `E` = tamanho (1 = lábio de 31 px de raio, boca em y = 26):
 * faixas, letras gastas, cruz em relevo no rumo `cruz` (graus), coroa de alças e o resto da travessa de madeira.
 * `racha` = rachaduras acesas (0 a 1); `parte` = só um pedaço dele, quebrado no meio da altura: 'cima' ou 'baixo';
 * `trave` = com o resto da travessa em que ele ficava pendurado.
 */
export function sino(m, E = 1, cruz = -58, { racha = 0, parte = null, trave = true } = {}) {
  const e = (x, y, z) => [x * E, y * E, z * E];
  const verde = preso(m, [0, 0, 0], (p) => patina(V.mul(p, 1 / E), E, racha));
  /** Quebra em dentes tortos na altura QUEBRA, tirando a outra parte */
  const quebra = (g) => {
    if (!parte) return g;
    const s = parte === 'cima' ? 1 : -1;
    g.box(e(0, QUEBRA + s * 60, 0), e(70, 60, 70), 0.3, undefined, true);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.2;
      g.box(e(K(a) * 21, QUEBRA, S(a) * 21), e(3.4 + H(i, 5) * 3.4, 4 + H(i, 6) * 4.4, 3.4 + H(i, 7) * 3.4), 0.2, [H(i, 8) * 90, (-a * 180) / Math.PI, 45 + H(i, 9) * 20], true);
    }
    return g;
  };
  const tem = (y) => !parte || (parte === 'cima' ? y < QUEBRA - 3 : y > QUEBRA + 3);
  m.part('bronze', { k: 9 * E, bump: [0.3 * E, 0.3 / E], paint: verde }, (g) =>
    quebra(
      g
        .cone(e(0, -19, 0), e(0, 12, 0), 16.4 * E, 22 * E)
        .ring(e(0, 22, 0), [0, 1, 0], 26.6 * E, 4.4 * E)
        .cone(e(0, -10, 0), e(0, 40, 0), 11 * E, 25 * E, true)
        .box(e(0, 44, 0), e(60, 18, 60), 0.5, undefined, true),
    ),
  );
  if (!parte) m.part('oco', {}, (g) => g.ball(e(0, 4, 0), e(19, 17, 19)));
  const faixas = [
    [-15.4, 18.1, 1.1],
    [-5.4, 19.8, 1],
    [8.6, 22.6, 0.9],
    [11.6, 23.4, 1.2],
    [21, 30.2, 1.1],
    [25, 30.6, 1.6],
  ];
  for (const [y, r, w] of (E > 0.7 ? faixas : [faixas[0], faixas[3], faixas[5]]).filter(([y]) => tem(y)))
    m.part('bronze', { paint: verde }, (g) => g.ring(e(0, y, 0), [0, 1, 0], r * E, Math.max(0.7, w * E)));
  m.push(rotM(0, cruz, 0));
  if (!parte) m.part('bronze', { k: 0.6 * E, paint: verde }, (g) =>
    g.box(e(21.6, 2, 0), e(1.6, 6, 1.5), 0.6 * E, [0, 0, 7]).box(e(21.2, -0.4, 0), e(1.6, 1.4, 4.8), 0.6 * E, [0, 0, 7]),
  );
  m.pop();
  if (parte === 'baixo') return;
  m.part('bronze', { k: E, paint: verde }, (g) =>
    g
      .ball(e(0, -33, 0), e(9.6, 4, 9.6))
      .ring(e(0, -38, 0), [0, 0, 1], 4.6 * E, 1.8 * E)
      .ring(e(0, -37, 0), [1, 0, 0.2], 4.6 * E, 1.8 * E),
  );
  if (E < 0.7 || !trave) return;
  m.part(
    'madeira',
    { bump: [0.5, 0.35], paint: preso(m, [0, 0, 0], (p) => (Math.abs(S(p[1] * 2.2 + n3(p, 0.15, 3) * 4)) < 0.24 ? 'oco' : null)) },
    (g) => g.box([-2, -42.6, 0], [3.6, 3.8, 13], 0.8, [4, 0, 6]).cone([-2, -42, 12], [-1, -44, 18], 3, 0.8),
  );
  m.part('ferro', {}, (g) => g.box([-2, -42.6, 5], [4.2, 4.4, 1.2], 0.4, [4, 0, 6]).box([-2, -42.6, -5], [4.2, 4.4, 1.2], 0.4, [4, 0, 6]));
}
