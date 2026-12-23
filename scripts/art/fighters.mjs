// Modelos do PvP em volume (olhando para a direita), cada um em 4 cores de time:
//   fulanov (Cavaleiro: placas, penacho e capa), cacador (Caçador: capuz, manto e couro),
//   templario (Templário: sobreveste branca com cruz, elmo balde) e bastiao (Bastião: armadura pesada inteira na cor
//   da ordem, ombreira grande, mochila com escapes; também é o corpo do cheat MARINE).
// Roupas no formato de figures.mjs. A forma é uma só por modelo: as cores só trocam os materiais (matsFor).
import { clarear, mat } from './develop.mjs';
import { cols } from './limbs.mjs';
import { V, noise3 } from './sculpt.mjs';
import { GROUND } from './skeleton.mjs';
import { COMMON, sleeve } from './sleeve.mjs';

const n3 = (p, e, s = 0) => noise3(p[0] * e + s, p[1] * e + s * 0.7, p[2] * e);
const hash = (a, b = 0) => {
  let n = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
/** Cor do time: [clara, escura] (mesma ordem de SKINS em src/art/sprites.ts) */
const TEAMS = { '': [0x2c5288, 0x1e3a64], '-r': [0x8a2a2c, 0x5e1c20], '-g': [0x3a6a3a, 0x264a2a], '-y': [0xa07a28, 0x70541c] };
export const MATS = (cor) => ({
  ...COMMON,
  cor: mat(TEAMS[cor][0], { spec: 0.08 }),
  cor2: mat(TEAMS[cor][1]),
  corM: mat(TEAMS[cor][0], { spec: 0.4, gloss: 14, hard: true, warm: 0.08 }),
  corM2: mat(TEAMS[cor][1], { spec: 0.35, gloss: 14, hard: true }),
  aco: mat(0x868c98, { spec: 0.6, gloss: 16, hard: true, warm: 0.1 }),
  aco2: mat(0x565b66, { spec: 0.5, gloss: 14, hard: true }),
  malha: mat(0x565a62, { spec: 0.35 }),
  branco: mat(0xb8b2a4, { shadow: 0x2a2440 }),
  branco2: mat(0x8c8678, { shadow: 0x2a2440 }),
  marrom: mat(0x5a4230, { shadow: 0x1c1028 }),
  marrom2: mat(0x3e2e24),
  calca: mat(0x403c3c),
  bota: mat(0x3a2a20, { spec: 0.25 }),
  luz: mat(0xffc050, { glow: true }),
});
const pernaPlaca = (m, R, a, b, f = 1) => {
  for (const [l, perto] of [
    [R.far, false],
    [R.near, true],
  ]) {
    m.part('malha', { k: 1, bump: [0.35, 1.1] }, (g) => g.cone(l.hip, l.knee, 2.9 * f, 2.2 * f).cone(l.knee, l.ankle, 2 * f, 1.5 * f));
    const F = R.Fb;
    m.part(a, { k: 0.5 }, (g) =>
      g.cone(V.add(V.mix(l.hip, l.knee, 0.14), V.mul(F, 0.4)), V.add(V.mix(l.hip, l.knee, 0.82), V.mul(F, 0.4)), 3.2 * f, 2.5 * f),
    );
    m.part(a, { k: 0.5 }, (g) =>
      g.cone(V.add(V.mix(l.knee, l.ankle, 0.18), V.mul(F, 0.4)), V.add(V.mix(l.knee, l.ankle, 0.94), V.mul(F, 0.2)), 2.4 * f, 1.9 * f),
    );
    m.part(b, { k: 0.4 }, (g) =>
      g
        .ball(V.add(l.knee, V.mul(F, 1.1)), [2 * f, 2.1 * f, 2.3 * f])
        .ball(V.add(l.knee, V.add(V.mul(F, 0.3), V.mul(R.Nb, perto ? 2 : -2))), [1.5, 1.7, 0.7]),
    );
    const toe = V.add(l.ankle, V.mul(l.toe, 3.9));
    m.part(b, { k: 0.8 }, (g) => g.cone(V.add(l.ankle, [-0.8, 0.4, 0]), V.add(toe, [0, 0.6, 0]), 1.65 * f, 1.25 * f));
  }
};
export const pernaPano = (m, R, c, b, f = 1) => {
  for (const [l] of [[R.far], [R.near]]) {
    m.part(c, { k: 1.6, bump: [0.35, 0.5] }, (g) => g.cone(l.hip, l.knee, 3 * f, 2.2 * f).cone(l.knee, V.mix(l.knee, l.ankle, 0.5), 2.2 * f, 2 * f));
    const toe = V.add(l.ankle, V.mul(l.toe, 3.9));
    m.part(b, { k: 1 }, (g) =>
      g.cone(V.mix(l.knee, l.ankle, 0.42), l.ankle, 2.25, 1.65).cone(V.add(l.ankle, [-0.8, 0.5, 0]), V.add(toe, [0, 0.6, 0]), 1.5, 1.2),
    );
    m.part('couro2', {}, (g) => g.ring(V.mix(l.knee, l.ankle, 0.44), V.sub(l.ankle, l.knee), 2.2, 0.4));
  }
};
export const capa = (m, c, c2, bal, comp = 20, larg = 1.9) =>
  m.part(c, { k: 1.2, bump: [0.4, 0.32], paint: (p) => (n3(p, 0.22, 14) > 0.66 ? c2 : null) }, (g) => {
    for (let i = 0; i < 6; i++) {
      const z = (i - 2.5) * larg;
      g.cone([-3.4, -11.6, z * 0.85], [-5.8 - bal * 0.8, -1, z], 1.4, 1.6).cone(
        [-5.8 - bal * 0.8, -1, z],
        [-7 - bal * 3 - hash(i, 3), comp - 11 - bal * 1.6 + hash(i, 7) * 1.4, z * 1.1],
        1.6,
        0.9,
      );
    }
  });
function knight(m, R, bal) {
  pernaPlaca(m, R, 'aco', 'aco2');
  m.push(cols(R.F, V.mul(R.U, -1), R.N), R.P);
  capa(m, 'cor', 'cor2', bal, 17);
  m.part('malha', { k: 1, bump: [0.35, 1.2] }, (g) => g.ball([0, 0, 0], [3.6, 3, 4.2]).ball([0, -3.6, 0], [3.3, 3, 3.9]));
  m.part('aco', { k: 1, bump: [0.12, 0.4] }, (g) => g.ball([0.6, -8.4, 0], [4.5, 4.7, 5]).ball([0.6, -5, 0], [3.7, 2.6, 4.1]));
  m.part('ouro', {}, (g) => g.ring([0.5, -5.1, 0], [0, 1, 0], 4.2, 0.5).cone([4.9, -11, 0.6], [4.7, -6, 0.6], 0.42));
  for (let i = 0; i < 3; i++) m.part('aco', {}, (g) => g.ring([0.1, -2.4 + i * 1.7, 0], [0, 1, 0], 4.1 + i * 0.35, 0.95));
  m.part('cor', { k: 0.8, bump: [0.35, 0.5] }, (g) => g.box([3.6, 5, 0.4], [0.5, 4.4, 2.1], 0.4, [0, 0, 8]));
  m.pop();
  m.part('malha', { k: 0.8 }, (g) => g.cone(V.add(R.neck, V.mul(R.U, -0.6)), R.head, 2.9, 2.5));
  m.push(cols(R.Fh, V.mul(R.Uh, -1), R.N), R.head);
  m.part('aco', { k: 0.6 }, (g) =>
    g.ball([-0.2, -1.2, 0], [3.9, 3.7, 3.6]).ball([1, 1.6, 0], [2.9, 2.6, 2.9]).cone([1.6, -0.6, 0], [4.6, 0.8, 0], 2.4, 1.1),
  );
  m.part('breu', {}, (g) => g.box([2.9, -0.9, 0], [1.6, 0.5, 3.3], 0.2));
  m.part('aco2', {}, (g) => g.ball([0.6, -0.8, 3.4], [1.1, 1.1, 0.6]).cone([-3.6, -3, 0], [2.6, -4.7, 0], 0.55));
  m.part('ouro', {}, (g) => g.ball([-1.4, -4.8, 0], 0.9));
  m.part('cor', { k: 1, bump: [0.4, 0.6] }, (g) =>
    g
      .cone([-1.4, -5.2, 0], [-3.4, -8.4, 0], 1.1, 1.5)
      .cone([-3.4, -8.4, 0], [-7, -8.6 + bal * 0.4, 0], 1.5, 1.4)
      .cone([-7, -8.6 + bal * 0.4, 0], [-10.6 - bal * 0.5, -5.4 - bal, 0.4], 1.4, 0.5),
  );
  m.pop();
}
function hunter(m, R, bal) {
  pernaPano(m, R, 'calca', 'bota');
  m.push(cols(R.F, V.mul(R.U, -1), R.N), R.P);
  capa(m, 'marrom', 'marrom2', bal, 23, 2);
  m.part('couro', { k: 1.2, bump: [0.3, 0.45], paint: (p) => (n3(p, 0.26, 5) > 0.64 ? 'couro2' : null) }, (g) =>
    g
      .ball([0, 0.2, 0], [3.6, 3, 4.2])
      .ball([0.2, -4.6, 0], [3.3, 3.9, 4.1])
      .ball([0.4, -8.8, 0], [3.9, 4.3, 4.7])
      .cone([0, -10.9, -4.2], [0, -10.9, 4.2], 2.2),
  );
  m.part('cor', { k: 0.6, bump: [0.35, 0.5] }, (g) => g.ring([0, -1.4, 0], [0, 1, 0], 3.9, 0.9).box([1.6, 2.8, 4], [1.3, 3.4, 0.5], 0.4, [0, 0, -4]));
  m.part('couro2', {}, (g) => g.cone([3.4, -11, 3], [3.4, -3, -2.6], 0.75));
  for (let i = 0; i < 4; i++) m.part('metal', {}, (g) => g.cyl([4.3, -9.6 + i * 1.9, 2.1 - i * 1.3], [4.3, -8.2 + i * 1.9, 2 - i * 1.3], 0.5, 0.15));
  for (const x of [-1.6, 1]) m.part('couro', {}, (g) => g.box([x, 0.4, 4.4], [1.1, 1.5, 0.8], 0.4));
  m.pop();
  m.push(cols(R.Fh, V.mul(R.Uh, -1), R.N), R.head);
  m.part('pele', {}, (g) => g.ball([1.2, 0.6, 0], [2.6, 3, 2.5]));
  m.part('cor', { k: 0.6, bump: [0.3, 0.6] }, (g) => g.ball([1.6, 2, 0], [2.4, 1.7, 2.7]));
  m.part('breu', {}, (g) => g.box([2.6, -0.6, 0], [1.2, 0.8, 2.6], 0.4));
  m.part('marrom', { k: 1.4, bump: [0.35, 0.4], paint: (p) => (n3(p, 0.3, 9) > 0.66 ? 'marrom2' : null) }, (g) =>
    g
      .ball([-1, -0.9, 0], [4.5, 4.6, 4.2])
      .cone([-3, -3, 0], [-6.6, -0.6, 0], 2.4, 0.7)
      .ball([-0.6, 4.2, 0], [4.4, 2.4, 4.9])
      .cone([2, -4, -1.6], [2.6, -3.6, 1.6], 1.1)
      .ball([3.8, 0.2, 0], [2.6, 3.3, 2.7], undefined, true),
  );
  m.spot([3.8, -0.5, 1.2], 0xffb850);
  m.pop();
}
function templar(m, R, bal) {
  // Comprimento da saia: agachado, ela para no chão
  const saia = R.pose.morto ? 10 : Math.min(10 - Math.abs(bal), GROUND - 2.6 - R.P[1]);
  pernaPlaca(m, R, 'aco', 'aco2', 0.92);
  m.push(cols(R.F, V.mul(R.U, -1), R.N), R.P);
  capa(m, 'cor', 'cor2', bal, 21);
  m.part('malha', { k: 1, bump: [0.35, 1.2] }, (g) => g.ball([0, -8, 0], [3.7, 4.6, 4.8]));
  m.part('branco', { k: 1.4, bump: [0.32, 0.4] }, (g) => {
    g.ball([0.3, -8.2, 0], [4.2, 4.6, 5]).ball([0.2, -4, 0], [3.7, 3.6, 4.4]).ball([0, 0, 0], [3.9, 3, 4.6]);
    for (const [x, z, a] of [
      [2.6, 2.4, 10],
      [2.8, -1.6, 10],
      [-1, 4, -2],
      [-2.8, 1.6, -12],
    ])
      g.cone([x, 0.6, z], [x + Math.sin((a * Math.PI) / 180) * 9 + bal * 0.6, saia, z * 1.15], 2.3, 2.1);
  });
  m.part('cor', {}, (g) => g.box([4.5, -8.4, 0.8], [0.5, 3.1, 0.75], 0.2, [0, 10, 0]).box([4.5, -9.4, 0.8], [0.5, 0.75, 2.5], 0.2, [0, 10, 0]));
  m.part('couro', {}, (g) => g.ring([0.1, -2, 0], [0, 1, 0], 4.2, 0.75));
  m.part('ouro', {}, (g) => g.box([4.4, -2, 0.8], [0.5, 1, 1], 0.2));
  m.pop();
  m.part('malha', { k: 0.8, bump: [0.35, 1.2] }, (g) => g.cone(V.add(R.neck, V.mul(R.U, -0.8)), R.head, 3.3, 2.6));
  m.push(cols(R.Fh, V.mul(R.Uh, -1), R.N), R.head);
  m.part('aco', { k: 0.3 }, (g) => g.cyl([-0.1, 3.8, 0], [-0.1, -4.4, 0], 3.75, 0.7));
  m.part('breu', {}, (g) => g.box([2.6, -0.9, 0], [1.7, 0.45, 3.1], 0.15));
  m.part('ouro', {}, (g) => g.box([3.6, -0.2, 0], [0.5, 4, 0.5], 0.2).box([2.6, -2, 0], [1.4, 0.45, 3.1], 0.2));
  for (const [y, z] of [
    [1.4, 1.6],
    [2.4, 1.6],
    [1.4, 2.6],
    [2.4, 2.6],
  ])
    m.spot([3.4, y, z], 0x15131a, { glow: false });
  m.part('aco2', {}, (g) => g.ring([-0.1, -4.2, 0], [0, 1, 0], 3.5, 0.4).ring([-0.1, 3.6, 0], [0, 1, 0], 3.6, 0.45));
  m.pop();
}
function bastion(m, R) {
  pernaPlaca(m, R, 'corM', 'corM2', 1.34);
  m.push(cols(R.F, V.mul(R.U, -1), R.N), R.P);
  m.part('corM2', { k: 0.8 }, (g) => g.ball([0, 0, 0], [4.4, 3.2, 5]).ball([0.2, -4, 0], [4.2, 3.4, 4.8]));
  m.part('corM', { k: 1.2 }, (g) => g.ball([0.8, -9, 0], [5.8, 5.2, 6.6]).box([3, -9.4, 0], [2.6, 3.4, 4.6], 1.6));
  m.part('ouro', { k: 0.3 }, (g) =>
    g
      .cone([6, -10.6, 0.8], [6.2, -7.4, 0.8], 0.55)
      .cone([6, -8, -1], [6, -8, 2.8], 0.55)
      .cone([6, -6.8, -0.6], [6, -7.6, -1.4], 0.5)
      .cone([6, -6.8, 2.2], [6, -7.6, 3], 0.5)
      .ring([6, -11.2, 0.8], [1, 0, 0], 0.8, 0.4),
  );
  m.part('ouro', {}, (g) => g.ring([0.4, -4.4, 0], [0, 1, 0], 5, 0.6));
  m.part('corM', {}, (g) => g.box([3.4, 2.4, 0.4], [0.9, 2.6, 2.4], 0.7));
  m.part('aco2', { k: 0.6 }, (g) => g.box([-6, -9, 0], [2.6, 4.8, 4.4], 1.2));
  for (const z of [-3, 3]) {
    m.part('aco', {}, (g) => g.cyl([-6.6, -17.4, z], [-6.6, -12, z], 1.35, 0.3));
    m.part('breu', {}, (g) => g.ball([-6.6, -17.4, z], [0.9, 0.5, 0.9]));
  }
  m.part('luz', {}, (g) => g.box([-8.2, -8, 0], [0.7, 0.6, 2.4], 0.2));
  m.pop();
  m.push(cols(R.Fh, V.mul(R.Uh, -1), R.N), V.add(R.head, [-0.2, 1.4, 0]));
  m.part('corM', { k: 0.8 }, (g) => g.ball([-0.2, -1.4, 0], [4.1, 3.9, 3.9]).ball([1.6, 1.6, 0], [2.7, 2.3, 2.8]));
  m.part('aco2', { k: 0.4 }, (g) => g.box([3.3, 2.1, 0], [1.1, 1.2, 1.7], 0.5).ball([-0.4, 0.4, 3.5], [1.5, 1.7, 0.8]));
  m.part('luz', {}, (g) => g.box([3.2, -0.7, 0], [1, 0.62, 2.9], 0.3));
  m.part('ouro', {}, (g) => g.cone([-3.4, -3.6, 0], [2.6, -4.6, 0], 0.6));
  m.pop();
}

const MAIL = { k: 1, bump: [0.35, 1.2] };
export const TEAM_SUFFIXES = Object.keys(TEAMS);
export const FIGHTERS = {
  fulanov: { matsFor: MATS, body: knight, ...sleeve({ manga: 'malha', op: MAIL, luva: 'aco2', ombro: 'aco', rO: 3.7, ante: 'aco' }) },
  // Couro e manto escuros: clareados para o Caçador aparecer nas arenas (a cor do time fica igual)
  cacador: {
    matsFor: (cor) => ({ ...clarear(MATS(cor), 0.42), cor: MATS(cor).cor, cor2: MATS(cor).cor2 }),
    body: hunter,
    ...sleeve({ manga: 'marrom2', op: { k: 1.2, bump: [0.35, 0.5] }, luva: 'couro', ante: 'couro' }),
  },
  templario: { matsFor: MATS, body: templar, ...sleeve({ manga: 'malha', op: MAIL, luva: 'aco2', ombro: 'aco', rO: 3.1, ante: 'aco' }) },
  bastiao: {
    matsFor: MATS,
    rig: { shoulderW: 6.6, hipW: 3, yaw: 28 },
    body: bastion,
    ...sleeve({ manga: 'corM2', op: { k: 0.8 }, luva: 'aco2', ombro: 'corM', rO: 5, ante: 'corM', f: 1.3, aro: 'ouro', reach: 1.08 }),
  },
};
