// Os modelos do PvP em corpo inteiro e tamanho grande (lobby e fim da partida), cada um com a sua arma. Mesmo projeto das roupas
// do jogo (fighters.mjs), esculpido de novo com o que só cabe neste tamanho: lâminas, rebites, fivelas, rosto e brasão.
import { clarear, develop, mat } from './develop.mjs';
import { capa, MATS, pernaPano, TEAM_SUFFIXES } from './fighters.mjs';
import { gun, GUN_FOREND, GUN_MATS } from './guns.mjs';
import { cols, forendAt, ik } from './limbs.mjs';
import { model, move, noise3, render, rotM, scale, V } from './sculpt.mjs';
import { GROUND, rig } from './skeleton.mjs';

const { add, mix, mul, sub } = V;
const TAU = Math.PI * 2;
const MAIL = { k: 1, bump: [0.32, 1.5] };
const CLOTH = { k: 1.2, bump: [0.3, 0.5] };
const DARK = { glow: false, w: 2, h: 2 };
const hash = (i, s = 0) => {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Desenha com x para a frente do tronco, y para baixo (0 = quadril) e z para o lado de perto */
const onTorso = (m, R, draw) => {
  m.push(cols(R.F, mul(R.U, -1), R.N), R.P);
  draw();
  m.pop();
};
/** O mesmo, na cabeça (0 = meio dela) */
const onHead = (m, R, draw, lift = [0, 0, 0]) => {
  m.push(cols(R.Fh, mul(R.Uh, -1), R.N), add(R.head, lift));
  draw();
  m.pop();
};

// ---------------------------------------------------------------- partes comuns
/** Perna de armadura: malha, coxote, joelheira com leque, greva com aresta e escarpe de lâminas */
function plateLegs(m, R, { plate, trim, joint, under = 'malha', f = 1, yaw }) {
  const F = R.Fb;
  for (const l of [R.far, R.near]) {
    const side = mul(R.Nb, l === R.near ? 1 : -1);
    const thigh = sub(l.knee, l.hip);
    const shin = sub(l.ankle, l.knee);
    const up = (t, fwd = 0) => add(mix(l.hip, l.knee, t), mul(F, fwd));
    const low = (t, fwd = 0) => add(mix(l.knee, l.ankle, t), mul(F, fwd));
    m.part(under, MAIL, (g) => g.cone(l.hip, l.knee, 2.9 * f, 2.2 * f).cone(l.knee, l.ankle, 2 * f, 1.5 * f));
    m.part(plate, { k: 0.5 }, (g) => g.cone(up(0.14, 0.4), up(0.78, 0.5), 3.25 * f, 2.55 * f));
    m.part(trim, {}, (g) => g.ring(up(0.8, 0.5), thigh, 2.45 * f, 0.3));
    m.part(joint, {}, (g) => g.cone(up(0.24, 3.4 * f), up(0.72, 2.9 * f), 0.32));
    // Lâminas em cima e embaixo do joelho
    m.part(plate, {}, (g) => g.ring(up(0.9, 0.8), thigh, 1.95 * f, 0.62));
    m.part(plate, {}, (g) => g.ring(low(0.13, 0.8), shin, 1.9 * f, 0.62));
    const knee = add(l.knee, mul(F, 1.1 * f));
    const fan = add(knee, mul(side, 2 * f));
    m.part(joint, { k: 0.3 }, (g) => g.ball(knee, [2.05 * f, 2.15 * f, 2.2 * f]).ball(fan, [1.75 * f, 1.95 * f, 0.55 * f], [0, -yaw, 0]));
    m.part(trim, {}, (g) => g.ball(add(knee, mul(side, 2.55 * f)), 0.5));
    m.part(plate, { k: 0.5 }, (g) => g.cone(low(0.24, 0.35), low(0.88, 0.15), 2.4 * f, 1.8 * f));
    m.part(joint, {}, (g) => g.cone(low(0.24, 2.55 * f), low(0.84, 1.85 * f), 0.3));
    m.part(trim, {}, (g) => g.ring(low(0.9, 0.15), shin, 1.8 * f, 0.34));
    const heel = add(l.ankle, mul(l.toe, -1.2));
    m.part(joint, { k: 0.8 }, (g) => g.cone(add(heel, [0, 0.5, 0]), add(l.ankle, [0, 0.1, 0]), 1.35 * f, 1.6 * f));
    for (let i = 0; i < 4; i++) {
      const c = add(l.ankle, mul(l.toe, 0.7 + i * 1.2 * f));
      m.part(i % 2 ? joint : plate, {}, (g) => g.ball(add(c, [0, 0.42 + i * 0.16, 0]), [1.7 * f - i * 0.1, 1.4 * f - i * 0.18, 1.75 * f - i * 0.2]));
    }
  }
}

/** Ombreira redonda com lâminas que descem pelo braço */
function pauldron(m, R, S, side, { r, plate, trim, lames = 3, paint = null }) {
  const c = add(S, add(mul(R.N, side * 0.9), [0, -0.5, 0]));
  for (let i = lames; i > 0; i--)
    m.part(plate, {}, (g) => g.ball(add(c, add([0, i * 1.3, 0], mul(R.N, side * 0.22 * i))), [r * (0.93 - i * 0.07), r * 0.6, r * (0.9 - i * 0.06)]));
  m.part(plate, { k: 0.4, paint: paint?.(c, r) }, (g) => g.ball(c, [r, r * 0.86, r * 0.92]));
  m.part(trim, {}, (g) => g.ring(add(c, [0, r * 0.3, 0]), [0, 1, 0], r * 0.93, 0.36));
}

/** Braço: manga, braçal, cotoveleira, manopla e a mão fechada com os dedos */
function arm(m, S, H, pole, { sleeve, op, plate, trim, glove, f = 1, reach = 1, bare = false }) {
  const { elbow, hand } = ik(S, H, 7.3 * reach, 7.2 * reach, pole);
  const fore = sub(hand, elbow);
  const at = (t) => mix(elbow, hand, t);
  m.part(sleeve, op, (g) => g.cone(S, elbow, 2.25 * f, 1.85 * f).cone(elbow, at(0.85), 1.8 * f, 1.35 * f));
  if (!bare) {
    m.part(plate, { k: 0.3 }, (g) => g.cone(mix(S, elbow, 0.4), mix(S, elbow, 0.82), 2.35 * f, 2.05 * f));
    m.part(plate, { k: 0.3 }, (g) => g.ball(elbow, 2.2 * f));
    m.part(trim, {}, (g) => g.ring(elbow, fore, 2.05 * f, 0.34));
  }
  m.part(plate, { k: 0.4 }, (g) => g.cone(at(0.24), at(0.74), 1.85 * f, 1.65 * f).cone(at(0.72), at(0.86), 1.65 * f, 2 * f));
  m.part(trim, {}, (g) => g.ring(at(0.88), fore, 1.85 * f, 0.28).ring(at(0.26), fore, 1.75 * f, 0.26));
  m.part(glove, { k: 0.4 }, (g) => g.ball(add(hand, [0.1, 0, 0.2]), [1.5 * f, 1.4 * f, 1.2 * f]));
  for (let i = 0; i < 4; i++) m.part(glove, {}, (g) => g.ball(add(hand, [1.05 * f, (i * 0.68 - 1) * f, 0.75 * f]), [0.95 * f, 0.4 * f, 0.75 * f]));
}

/** Espada na bainha, do lado de perto */
function sword(m, [x, y, z]) {
  m.part('couro2', {}, (g) => g.cone([x, y, z], [x - 6.4, y + 12.4, z + 1], 0.85, 0.6));
  m.part('ouro', { k: 0.2 }, (g) =>
    g.cone([x - 5.9, y + 11.4, z + 1], [x - 6.8, y + 13.2, z + 1.05], 0.8, 0.4).ball([x - 0.3, y + 0.5, z], [1.1, 0.7, 1]),
  );
  m.part('ouro', {}, (g) => g.cone([x - 1.7, y - 1.6, z], [x + 2.1, y + 0.3, z], 0.4));
  m.part('couro', {}, (g) => g.cone([x + 0.4, y - 1, z], [x + 1.7, y - 3.6, z], 0.5));
  m.part('ouro', {}, (g) => g.ball([x + 2, y - 4.2, z], 0.8));
}

// ---------------------------------------------------------------- Cavaleiro
const KNIGHT = { plate: 'aco', trim: 'ouro', joint: 'aco2' };
function knight(m, R, yaw) {
  plateLegs(m, R, { ...KNIGHT, yaw });
  onTorso(m, R, () => {
    capa(m, 'cor', 'cor2', 0.4, 18, 2.1);
    m.part('malha', MAIL, (g) => g.ball([0, 0.4, 0], [3.9, 3.6, 4.5]).ball([0, -3.6, 0], [3.4, 3, 4]));
    m.part('aco', { k: 1, bump: [0.05, 0.4] }, (g) => g.ball([0.6, -8.4, 0], [4.6, 4.7, 5.1]).ball([0.6, -5, 0], [3.8, 2.6, 4.2]));
    m.part('aco2', {}, (g) => g.cone([4.95, -11.2, 0], [4.55, -4.6, 0], 0.32));
    // Gola, cintura e o sol do peito
    m.part('ouro', {}, (g) => g.ring([0.7, -12.1, 0], [0.25, 1, 0], 2.9, 0.42).ring([0.5, -4.1, 0], [0, 1, 0], 4.05, 0.36));
    m.part('ouro', {}, (g) => {
      g.ball([5.1, -9, 1.8], [0.5, 1, 1]);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        g.cone([4.9, -9 + Math.sin(a) * 1.3, 1.8 + Math.cos(a) * 1.3], [4.6, -9 + Math.sin(a) * 2.1, 1.8 + Math.cos(a) * 2.1], 0.3, 0.12);
      }
    });
    // Saiote de lâminas, escarcelas e o pano do time entre elas
    for (let i = 0; i < 4; i++) m.part(i % 2 ? 'aco2' : 'aco', {}, (g) => g.ring([0.1, -2.6 + i * 1.45, 0], [0, 1, 0], 4.15 + i * 0.32, 0.92));
    m.part('ouro', {}, (g) => g.ring([0.2, 2.6, 0], [0, 1, 0], 5.35, 0.34));
    m.part('cor', { k: 0.8, bump: [0.3, 0.5] }, (g) => g.box([4.7, 6.6, 0], [0.45, 4.6, 1.5], 0.4, [0, 0, 7]));
    m.part('ouro', {}, (g) => g.box([4.2, 11, 0], [0.55, 0.4, 1.6], 0.25, [0, 0, 7]));
    for (const z of [-3.1, 3.1]) {
      m.part('aco', { k: 0.3 }, (g) => g.box([3.6, 5, z], [0.75, 2.5, 1.7], 0.6, [0, z * -7, 7]));
      m.part('ouro', {}, (g) => g.box([3.3, 7.4, z], [0.85, 0.32, 1.7], 0.2, [0, z * -7, 7]));
    }
    m.part('couro', {}, (g) => g.ring([0.2, -3.1, 0], [0, 1, 0], 4.5, 0.5));
    m.part('ouro', { k: 0.1 }, (g) => g.box([4.8, -3.1, 0], [0.4, 0.95, 1.1], 0.25));
    sword(m, [-0.6, 0.4, 6.2]);
  });
  m.part('malha', { k: 0.8, bump: [0.3, 1.5] }, (g) => g.cone(add(R.neck, mul(R.U, -0.6)), R.head, 3, 2.6));
  onHead(m, R, () => {
    // Bacinete: calota, viseira em bico com a fenda e os respiros, crista
    m.part('aco', { k: 0.6 }, (g) => g.ball([-0.6, -1.1, 0], [4, 4.1, 3.7]).cone([-1, 1.6, 0], [-0.6, 3.6, 0], 3.1, 3.1));
    m.part('breu', {}, (g) => g.ball([1.4, -0.6, 0], [3.1, 2, 3.1]));
    m.part('aco', { k: 0.3 }, (g) =>
      g
        .cone([1.1, 0.2, 0], [5.2, 1.7, 0], 3.35, 0.7)
        .box([4, -1.25, 0], [3.4, 0.4, 5], 0.1, [0, 0, 5], true)
        .box([-2.6, 0, 0], [2.5, 6, 5], 0.1, undefined, true),
    );
    m.part('aco2', {}, (g) => g.cone([2, -2.1, 3.1], [4.6, -1.9, 1.1], 0.3).cone([4.6, -1.9, 1.1], [4.6, -1.9, -1.1], 0.3));
    m.part('ouro', {}, (g) =>
      g.ball([0.3, -1, 3.35], [0.95, 0.95, 0.5]).ring([-0.5, 3.8, 0], [0, 1, 0], 3.25, 0.36).cone([-3.8, -3.6, 0], [1.4, -4.9, 0], 0.42),
    );
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) m.spot([3 + j * 0.9, 1 + i * 0.85, 2.4 - j * 0.6], 0x15131a, DARK);
    m.spot([3.9, -1.3, 1.5], 0xffb850, { w: 2, h: 1, bias: 6 });
    // Penacho
    m.part('ouro', {}, (g) => g.cone([-2, -4.6, 0], [-2.6, -5.9, 0], 0.75, 0.6));
    for (let i = 0; i < 5; i++) {
      const z = (i - 2) * 0.75;
      m.part(i % 2 ? 'cor2' : 'cor', { k: 0.8, bump: [0.3, 0.7] }, (g) =>
        g
          .cone([-2.5, -5.6, z * 0.4], [-4.8 - i * 0.2, -9.6 + Math.abs(z), z], 0.9, 1.3)
          .cone([-4.8 - i * 0.2, -9.6 + Math.abs(z), z], [-8.6 - hash(i) * 1.2, -8.4 + i * 0.5, z * 1.3], 1.3, 1.1)
          .cone([-8.6 - hash(i) * 1.2, -8.4 + i * 0.5, z * 1.3], [-11 - hash(i, 2), -4.6 + i * 0.9, z * 1.5], 1.1, 0.25),
      );
    }
  });
}

// ---------------------------------------------------------------- Caçador
function hunter(m, R) {
  pernaPano(m, R, 'calca', 'bota');
  for (const l of [R.far, R.near]) {
    const shin = sub(l.ankle, l.knee);
    m.part('couro', { k: 0.4 }, (g) => g.ball(add(l.knee, mul(R.Fb, 1.5)), [1.3, 1.8, 1.7]));
    for (const t of [0.56, 0.7, 0.84]) m.part('couro2', {}, (g) => g.ring(mix(l.knee, l.ankle, t), shin, 2.25 - (t - 0.56) * 1.9, 0.36));
    m.part('metal', {}, (g) => g.box(add(mix(l.knee, l.ankle, 0.56), add(mul(R.Fb, 1.6), mul(R.Nb, 1.7))), [0.5, 0.6, 0.5], 0.15));
    m.part('sola', { k: 0.4 }, (g) =>
      g.cone(add(l.ankle, add(mul(l.toe, -1), [0, 1.7, 0])), add(l.ankle, add(mul(l.toe, 4.2), [0, 1.6, 0])), 0.6, 0.5),
    );
  }
  // Faca na coxa
  const thigh = add(mix(R.near.hip, R.near.knee, 0.55), mul(R.Nb, 3));
  m.part('couro2', {}, (g) => g.cone(add(thigh, [0.4, -1.4, 0]), add(thigh, [-0.6, 3, 0]), 0.95, 0.6));
  m.part('metal', {}, (g) => g.cone(add(thigh, [-0.4, -1.9, 0]), add(thigh, [1.4, -1.6, 0]), 0.32));
  m.part('couro', {}, (g) => g.cone(add(thigh, [0.5, -2.1, 0]), add(thigh, [0.9, -4.2, 0]), 0.5, 0.6));
  onTorso(m, R, () => {
    capa(m, 'marrom', 'marrom2', 1, 25, 2.2);
    m.part('couro', { ...CLOTH, paint: (p) => (noise3(p[0] * 0.26 + 5, p[1] * 0.26, p[2] * 0.26) > 0.64 ? 'couro2' : null) }, (g) =>
      g.ball([0, 0.2, 0], [3.7, 3, 4.3]).ball([0.2, -4.6, 0], [3.4, 3.9, 4.2]).ball([0.4, -8.8, 0], [4, 4.3, 4.8]),
    );
    // Costura do gibão e as abas do casaco
    for (let i = 0; i < 6; i++)
      m.part('couro2', {}, (g) => g.cone([4.35 - i * 0.12, -10.6 + i * 1.5, -0.6], [4.35 - i * 0.12, -10 + i * 1.5, 0.6], 0.2));
    const inside = m.local();
    const worn = (p) => (inside(p)[1] > 9.2 || noise3(p[0] * 0.3 + 9, p[1] * 0.3, p[2] * 0.3) > 0.64 ? 'marrom2' : null);
    m.part('marrom', { k: 1.3, bump: [0.26, 0.45], paint: worn }, (g) => {
      for (let i = 0; i < 11; i++) {
        const a = 0.62 + (i / 10) * (TAU - 1.24);
        const out = i % 2 ? 1 : 0.82;
        g.cone(
          [Math.cos(a) * 2.6, 0.2, Math.sin(a) * 3.7],
          [Math.cos(a) * 5.4 * out - 0.8, 9.4 + hash(i, 5) * 1.6, Math.sin(a) * 6.2 * out],
          1.5,
          i % 2 ? 1.2 : 0.85,
        );
      }
    });
    m.part('cor', { k: 0.6, bump: [0.3, 0.6] }, (g) =>
      g.ring([0, -1.5, 0], [0, 1, 0], 4.05, 0.95).box([2.4, 3.2, 3.6], [0.5, 4, 1.3], 0.4, [0, -40, -6]),
    );
    m.part('couro2', {}, (g) => g.ring([0.1, -0.2, 0], [0, 1, 0], 4.35, 0.62));
    m.part('metal', {}, (g) => g.box([4.5, -0.3, 0.2], [0.4, 0.9, 1], 0.2));
    m.part('breu', {}, (g) => g.box([4.8, -0.3, 0.2], [0.3, 0.45, 0.5], 0.1));
    // Bandoleira com cartuchos
    const strap = (t) => [3.5 + Math.sin(t * Math.PI) * 0.9, -11.6 + t * 9.6, 3.9 - t * 7];
    m.part('couro2', { k: 0.6 }, (g) => g.cone(strap(0), strap(0.35), 0.85).cone(strap(0.35), strap(0.7), 0.85).cone(strap(0.7), strap(1), 0.85));
    for (let i = 0; i < 7; i++) {
      const [x, y, z] = strap(0.12 + i * 0.125);
      m.part('verm', {}, (g) => g.cyl([x + 0.7, y - 0.2, z], [x + 0.85, y + 1.3, z + 0.5], 0.48, 0.12));
      m.part('ouro', {}, (g) => g.cyl([x + 0.65, y - 0.7, z - 0.15], [x + 0.7, y - 0.1, z], 0.52, 0.12));
    }
    // No cinto: bolsa, crânio e a lanterna
    m.part('couro', { k: 0.3 }, (g) => g.box([1.6, 1.3, 4.9], [1.4, 1.6, 0.8], 0.5));
    m.part('couro2', {}, (g) => g.box([1.6, 0.4, 5.3], [1.5, 0.8, 0.6], 0.35));
    m.part('ouro', {}, (g) => g.ball([1.6, 1.3, 6], 0.32));
    m.part('branco', { k: 0.4 }, (g) => g.ball([4.6, 2.2, 2.4], [0.9, 1.05, 0.95]).box([4.9, 3.2, 2.4], [0.5, 0.5, 0.55], 0.2));
    m.part('metal', { k: 0.1 }, (g) =>
      g
        .cyl([-1.6, 1, 5.6], [-1.6, 1.8, 5.6], 1.1, 0.3)
        .cyl([-1.6, 4.6, 5.6], [-1.6, 5.2, 5.6], 1.25, 0.2)
        .ring([-1.6, 0.4, 5.6], [0, 0, 1], 0.7, 0.18),
    );
    m.part('luz', {}, (g) => g.cyl([-1.6, 1.9, 5.6], [-1.6, 4.5, 5.6], 0.9, 0.4));
    for (const x of [-0.7, -2.5]) m.part('metal', {}, (g) => g.cone([x, 1.6, 6], [x, 4.8, 6], 0.2));
  });
  onHead(m, R, () => {
    m.part('breu', {}, (g) => g.ball([0.9, 0.4, 0], [2.9, 3.3, 2.8]));
    m.part('cor', { k: 0.7, bump: [0.25, 0.8] }, (g) => g.ball([1.7, 1.9, 0], [2.3, 1.5, 2.6]).ring([0.8, 3.3, 0], [0.2, 1, 0], 2.6, 0.9));
    m.part('cor2', { k: 0.5 }, (g) => g.ring([1.1, 1.2, 0], [-0.35, 1, 0], 2.55, 0.3));
    // Capuz com a boca virada e a ponta caída; a romeira cobre os ombros
    const cowl = (p) => (noise3(p[0] * 0.3 + 9, p[1] * 0.3, p[2] * 0.3) > 0.62 ? 'marrom2' : null);
    m.part('marrom', { k: 1.4, bump: [0.3, 0.45], paint: cowl }, (g) =>
      g
        .ball([-1, -0.9, 0], [4.6, 4.8, 4.3])
        .cone([-3, -3, 0], [-7.2, -0.2, 0], 2.4, 0.6)
        .cone([2, -4.2, -1.6], [2.8, -3.8, 1.6], 1.1)
        .ball([4.2, 0.4, 0], [2.7, 3.5, 2.9], undefined, true),
    );
    m.part('marrom2', { k: 0.6 }, (g) => {
      for (let i = 0; i < 12; i++) {
        const [a, b] = [(i / 12) * TAU, ((i + 1) / 12) * TAU];
        const at = (t) => [2.9 - Math.sin(t) * 0.7, 0.2 - Math.sin(t) * 3.7, Math.cos(t) * 3.1];
        if (Math.sin(a) > -0.75) g.cone(at(a), at(b), 0.5);
      }
    });
    m.part('marrom', { k: 1.1, bump: [0.35, 0.5], paint: cowl }, (g) => {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        g.cone([-0.8 + Math.cos(a) * 2.8, 3.8, Math.sin(a) * 3.4], [-0.6 + Math.cos(a) * 4.6, 6.6 + hash(i) * 1.7, Math.sin(a) * 6.6], 1.5, 1);
      }
    });
    m.part('ouro', {}, (g) => g.ball([3.6, 5, 0.6], [0.6, 0.95, 0.95]));
    // As duas pontas do cachecol, para trás
    for (const [z, long, rise] of [
      [3.4, 13, -1.5],
      [1.6, 10, 2.6],
    ])
      m.part(z > 2 ? 'cor' : 'cor2', { k: 0.8, bump: [0.25, 0.6] }, (g) => {
        let from = [-2.4, 4.4, z];
        for (let i = 1; i <= 6; i++) {
          const s = i / 6;
          const to = [-2.4 - s * long, 4.4 + rise * s + Math.sin(s * 5.4) * 1.7, z + s * 1.4];
          g.cone(from, to, 1.35 - s * 0.25, 1.3 - s * 0.35);
          from = to;
        }
      });
    for (const z of [1.15, -1]) m.spot([3.6, -0.6, z], 0xffb850, { w: 3, h: 1, bias: 4 });
  });
}

// ---------------------------------------------------------------- Templário
function templar(m, R, yaw) {
  plateLegs(m, R, { ...KNIGHT, f: 0.94, yaw });
  onTorso(m, R, () => {
    capa(m, 'cor', 'cor2', 0.4, 22, 2.1);
    m.part('malha', MAIL, (g) => {
      g.ball([0, -8, 0], [3.8, 4.6, 4.9]);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        g.cone([Math.cos(a) * 2.6, 1, Math.sin(a) * 3.4], [Math.cos(a) * 3.7, 11.2, Math.sin(a) * 4.7], 1.6, 1.5);
      }
    });
    // Sobreveste: peito e a saia em pregas, com a barra na cor do time
    const cloth = (p) => (noise3(p[0] * 0.3 + 3, p[1] * 0.2, p[2] * 0.3) > 0.68 ? 'branco2' : null);
    m.part('branco', { k: 1.3, bump: [0.22, 0.45], paint: cloth }, (g) =>
      g.ball([0.3, -8.2, 0], [4.3, 4.6, 5.1]).ball([0.2, -4, 0], [3.8, 3.6, 4.5]).ball([0, 0, 0], [4, 3, 4.7]),
    );
    const inside = m.local();
    const skirt = (p) => {
      const y = inside(p)[1] + Math.sin(p[0] * 1.3) * 0.25;
      return y > 9 ? 'cor' : y > 8.3 && y < 8.65 ? 'ouro' : cloth(p);
    };
    m.part('branco', { k: 1.5, bump: [0.16, 0.45], paint: skirt }, (g) => {
      for (let i = 0; i < 13; i++) {
        const a = 0.34 + (i / 12) * (TAU - 0.68);
        const out = i % 2 ? 1 : 0.84;
        g.cone(
          [Math.cos(a) * 2.7, 0.2, Math.sin(a) * 3.6],
          [Math.cos(a) * 5.1 * out, 9.9 + (i % 2) * 0.5, Math.sin(a) * 6.4 * out],
          1.6,
          i % 2 ? 1.25 : 0.9,
        );
      }
    });
    // Cruz de pontas largas
    m.part('cor', {}, (g) => {
      g.box([4.5, -8.4, 0], [0.45, 3.2, 0.75], 0.2).box([4.5, -9.2, 0], [0.45, 0.75, 2.8], 0.2);
      for (const [y, z, hy, hz] of [
        [-11.4, 0, 0.45, 1.3],
        [-5.4, 0, 0.45, 1.3],
        [-9.2, 2.7, 1.3, 0.45],
        [-9.2, -2.7, 1.3, 0.45],
      ])
        g.box([4.4, y, z], [0.5, hy, hz], 0.2);
    });
    m.part('couro', {}, (g) => g.ring([0.1, -2, 0], [0, 1, 0], 4.45, 0.72));
    for (let i = 0; i < 6; i++) {
      const a = -0.9 + i * 0.42;
      if (Math.abs(a) > 0.25) m.part('ouro', {}, (g) => g.ball([0.1 + Math.cos(a) * 5.1, -2, Math.sin(a) * 5.1], 0.34));
    }
    m.part('ouro', {}, (g) => g.box([5, -2, 0], [0.4, 1.05, 1.15], 0.25));
    m.part('couro', { k: 0.4 }, (g) => g.box([4.7, 1.6, 0.5], [0.35, 2.8, 0.55], 0.25));
    sword(m, [-0.8, 0.6, 6.4]);
  });
  m.part('malha', { k: 0.8, bump: [0.3, 1.5] }, (g) => g.cone(add(R.neck, mul(R.U, -0.8)), R.head, 3.7, 2.8));
  onHead(m, R, () => {
    // Elmo fechado: caneco, tampo, a cruz de ouro com as fendas dos olhos e os respiros
    m.part('breu', {}, (g) => g.cyl([-0.1, 3, 0], [-0.1, -3.4, 0], 3.3, 0.3));
    m.part('aco', { k: 0.2 }, (g) =>
      g
        .cyl([-0.1, 4.2, 0], [-0.1, -4.3, 0], 3.85, 0.5)
        .box([2.6, -1, 0], [2.3, 0.42, 4.6], 0.05, undefined, true)
        .box([2.4, 5.4, 0], [3, 1.6, 5], 0.1, [0, 0, -14], true),
    );
    m.part('aco2', {}, (g) => g.cyl([-0.1, -4.2, 0], [-0.1, -5.1, 0], 3.35, 0.4).ring([-0.1, -4.1, 0], [0, 1, 0], 3.75, 0.36));
    m.part('ouro', { k: 0.1 }, (g) =>
      g
        .box([3.75, 0.2, 0], [0.4, 3.9, 0.55], 0.2)
        .ring([-0.1, -2, 0], [0, 1, 0], 3.75, 0.42)
        .ball([3.7, -3.9, 0], [0.5, 0.6, 1])
        .ball([3.9, 3.6, 0], [0.5, 0.6, 1]),
    );
    // Rodilha torcida em cima
    m.part('cor', { paint: (p, n) => (Math.sin((n[0] - n[2]) * 5 + p[1] * 3.2 + p[0] * 1.7) > 0.25 ? 'branco' : null) }, (g) =>
      g.ring([-0.1, -5.2, 0], [0, 1, 0], 3.1, 0.95),
    );
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) m.spot([3 - j * 0.2, 0.9 + i * 0.8, 1.3 + j * 0.85], 0x15131a, DARK);
    for (const z of [1.3, -1.2]) m.spot([3.4, -1.1, z], 0xffb850, { w: 2, h: 1, bias: 6 });
  });
}

// ---------------------------------------------------------------- Bastião
/** Brasão de cada ordem, na ombreira (u, v de -1 a 1): âncora, gota, martelo e sol eclipsado, na ordem dos times */
const EMBLEMS = [
  (u, v) => {
    const arc = Math.hypot(u, v - 0.02);
    return (
      (Math.abs(u) < 0.075 && v > -0.4 && v < 0.5) ||
      Math.abs(Math.hypot(u, v + 0.46) - 0.12) < 0.055 ||
      (Math.abs(v + 0.22) < 0.06 && Math.abs(u) < 0.26) ||
      (v > 0.16 && Math.abs(arc - 0.42) < 0.075)
    );
  },
  (u, v) => (v > 0.1 ? Math.hypot(u, v - 0.14) < 0.33 : v > -0.55 && Math.abs(u) < 0.32 * ((v + 0.55) / 0.68) ** 1.3),
  (u, v) => (Math.abs(v + 0.26) < 0.18 && Math.abs(u) < 0.42) || (Math.abs(u) < 0.085 && v > -0.2 && v < 0.55),
  (u, v) => {
    const d = Math.hypot(u, v);
    return Math.abs(d - 0.26) < 0.065 || (d > 0.36 && d < 0.56 && Math.cos(Math.atan2(v, u) * 8) > 0.45);
  },
];
/** Um material por combinação de brasões que passam no ponto: cada cor acende só o seu */
const BADGE = 'brasao:';
const badge = (c, r) => (p) => {
  const [u, v] = [(p[0] - c[0]) / r, (p[1] - c[1] + r * 0.12) / r];
  const mask = EMBLEMS.reduce((bits, inside, i) => bits | (inside(u, v) ? 1 << i : 0), 0);
  return mask ? BADGE + mask : null;
};
function bastion(m, R, yaw) {
  const F = R.Fb;
  for (const l of [R.far, R.near]) {
    const side = mul(R.Nb, l === R.near ? 1 : -1);
    const up = (t, fwd = 0) => add(mix(l.hip, l.knee, t), mul(F, fwd));
    const low = (t, fwd = 0) => add(mix(l.knee, l.ankle, t), mul(F, fwd));
    const shin = sub(l.ankle, l.knee);
    m.part('aco2', { k: 0.6 }, (g) => g.cone(l.hip, l.knee, 3.5, 2.8).cone(l.knee, l.ankle, 2.7, 2.2));
    m.part('corM', { k: 0.6 }, (g) => g.cone(up(0.16, 0.5), up(0.72, 0.7), 4.1, 3.5));
    m.part('corM2', {}, (g) => g.cone(add(up(0.26, 2.6), mul(side, 2.6)), add(up(0.66, 2.4), mul(side, 2.4)), 0.7));
    // Joelheira com friso
    const knee = add(l.knee, mul(F, 1.8));
    m.part('corM', { k: 0.5 }, (g) => g.ball(knee, [2.5, 2.9, 2.9]).box(add(knee, [0, -1.6, 0]), [1.2, 1.1, 1.9], 0.6, [0, -yaw, 0]));
    m.part('ouro', {}, (g) => g.ring(add(knee, mul(F, 0.7)), F, 2.35, 0.36));
    // Greva em sino, com a costura dos lados e as aberturas atrás
    m.part('corM', { k: 0.8 }, (g) => g.cone(low(0.2, 0.2), low(0.86, 0.2), 3, 3.5));
    m.part('corM2', {}, (g) => g.cone(add(low(0.24, 0.2), mul(side, 2.9)), add(low(0.84, 0.2), mul(side, 3.4)), 0.42));
    m.part('ouro', {}, (g) => g.ring(low(0.98, 0.2), shin, 3.15, 0.4));
    m.part('corM', { k: 0.9 }, (g) => g.cone(add(l.ankle, mul(l.toe, -1)), add(l.ankle, add(mul(l.toe, 4.6), [0, 0.5, 0])), 2.3, 1.9));
    m.part('aco2', {}, (g) => g.ball(add(l.ankle, add(mul(l.toe, 5.2), [0, 0.9, 0])), [1.6, 1.35, 1.9]));
    m.part('breu', { k: 0.4 }, (g) =>
      g.cone(add(l.ankle, add(mul(l.toe, -1.4), [0, 1.9, 0])), add(l.ankle, add(mul(l.toe, 5), [0, 1.9, 0])), 0.7, 0.6),
    );
  }
  onTorso(m, R, () => {
    // Mochila com os dois escapes
    m.part('corM2', { k: 0.6 }, (g) => g.box([-6.2, -9.4, 0], [2.7, 5.2, 4.8], 1.3));
    m.part('aco2', {}, (g) => g.box([-6.6, -5, 0], [2.6, 1, 5], 0.4).box([-6.6, -7, 0], [2.6, 0.5, 5.1], 0.3));
    for (const z of [-3.6, 3.6]) {
      m.part('corM', { k: 0.5 }, (g) => g.ball([-6.6, -15, z], [2.4, 2.1, 2.2]));
      m.part('aco', {}, (g) => g.cyl([-6.8, -19.2, z], [-6.7, -16.2, z], 1.35, 0.3).ring([-6.8, -18.9, z], [0, 1, 0], 1.35, 0.3));
      m.part('breu', {}, (g) => g.ball([-6.8, -19.2, z], [0.95, 0.4, 0.95]));
    }
    // Abdome de anéis, cinto com caveira, placa do quadril
    for (let i = 0; i < 4; i++) m.part('aco2', {}, (g) => g.ring([0.2, -5.4 + i * 1.25, 0], [0, 1, 0], 3.9, 0.85));
    m.part('corM2', { k: 0.8 }, (g) => g.ball([0, 1, 0], [4.7, 3.2, 5.3]));
    m.part('ouro', {}, (g) => g.ring([0.2, -0.9, 0], [0, 1, 0], 5, 0.62));
    m.part('corM', { k: 0.3 }, (g) => g.box([4.4, 3, 0], [0.8, 2.8, 2], 0.7, [0, 0, 8]));
    m.part('branco', { k: 0.4 }, (g) => g.ball([5.4, -1.1, 0], [0.9, 1.15, 1.15]).box([5.5, 0.2, 0], [0.55, 0.6, 0.65], 0.25));
    for (const z of [-0.45, 0.5]) m.spot([6.2, -1, z], 0x15131a, { glow: false, w: 1, h: 2, bias: 3 });
    for (const [x, z] of [
      [3.2, 4.6],
      [0.6, 5.7],
    ]) {
      m.part('couro', { k: 0.3 }, (g) => g.box([x, 0.9, z], [1.1, 1.5, 0.8], 0.4, [0, 25, 0]));
      m.part('ouro', {}, (g) => g.ball([x + 0.2, 0.6, z + 0.9], 0.3));
    }
    // Peitoral: placas fundidas, friso e a espada alada
    m.part('corM', { k: 1.2 }, (g) => g.ball([0.8, -9.2, 0], [5.9, 5, 6.7]).box([3, -9.6, 0], [2.7, 3.3, 4.7], 1.6));
    m.part('ouro', {}, (g) => g.ring([0.7, -13.6, 0], [0.35, 1, 0], 3.6, 0.5));
    m.part('ouro', { k: 0.25 }, (g) => {
      g.cone([6.05, -12, 0], [6.15, -6.9, 0], 0.5, 0.3).cone([6.1, -10.6, -0.9], [6.1, -10.6, 0.9], 0.4);
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++) g.cone([6.05, -10.1 + i * 0.9, s * 0.8], [5.4 - i * 0.05, -11.2 + i * 1.15, s * (4.2 - i * 0.7)], 0.45, 0.25);
    });
    // Cabos do pescoço e o lacre de cera com a tira de pergaminho
    for (const z of [-2.6, 2.6]) m.part('aco2', {}, (g) => g.cone([2.6, -13.4, z], [0.6, -14.6, z * 1.1], 0.6));
    m.part('branco', { k: 0.2 }, (g) =>
      g.box([5, -6, 4], [0.25, 2.2, 0.75], 0.15, [0, 30, 6]).box([5.1, -5.6, 4.9], [0.25, 1.8, 0.6], 0.15, [0, 30, -4]),
    );
    m.part('verm', {}, (g) => g.ball([5.1, -8.1, 4.1], [0.7, 0.95, 0.95]));
  });
  onHead(
    m,
    R,
    () => {
      m.part('corM', { k: 0.7 }, (g) => g.ball([-0.2, -1.5, 0], [4.2, 4, 4]).ball([1.4, 1.5, 0], [2.7, 2.4, 2.9]));
      m.part('corM2', { k: 0.4 }, (g) => g.cone([3.2, -2.5, -2.4], [3.2, -2.5, 2.4], 0.75).ball([-0.5, 0.2, 3.7], [1.6, 1.8, 0.8]));
      m.part('aco', {}, (g) => g.ball([-0.5, 0.2, 4.2], [0.9, 1, 0.5]));
      m.part('breu', {}, (g) => g.box([3.2, -1, 0], [0.8, 0.9, 2.9], 0.3));
      for (const z of [-1.4, 1.4]) m.part('luz', {}, (g) => g.box([3.7, -1, z], [0.6, 0.55, 1], 0.3, [0, z * -12, 0]));
      // Grade da boca, com os tubos
      m.part('aco2', { k: 0.4 }, (g) => g.box([3.6, 2, 0], [1.1, 1.4, 1.7], 0.5));
      for (let i = 0; i < 3; i++) m.part('breu', {}, (g) => g.box([4.6, 1.2 + i * 0.85, 0], [0.4, 0.2, 1.3], 0.1));
      for (const z of [-2.2, 2.2]) m.part('aco2', {}, (g) => g.cone([3, 2.4, z], [0.2, 3.4, z * 1.35], 0.65, 0.55));
      m.part('ouro', {}, (g) => g.cone([-3.6, -4.1, 0], [2.6, -5.1, 0], 0.55).ball([3.5, -3.4, 0], [0.6, 0.8, 0.9]));
    },
    [-0.2, 1.2, 0],
  );
}

// ---------------------------------------------------------------- as figuras
const PLATED = { sleeve: 'malha', op: MAIL, plate: 'aco', trim: 'ouro', glove: 'aco2' };
const CALM = { lean: 2, head: 2, twist: 4, back: { t: 19, k: 14, p: 0 }, front: { t: -15, k: 8, p: 0 } };
const LUNGE = { lean: 9, head: -2, twist: 8, back: { t: 34, k: 40, p: 0 }, front: { t: -22, k: 14, p: 0 } };
/** Modelo → escultura, braços, ombreiras, arma, pose, para onde se vira (graus), inclinação da arma e o cabo a partir do ombro */
const STANCES = {
  fulanov: {
    body: knight,
    arms: PLATED,
    pad: { r: 3.9, plate: 'aco', trim: 'ouro' },
    hold: 'mg',
    pose: CALM,
    yaw: 42,
    ang: 32,
    grip: [3.6, 9.4, 4.6],
  },
  cacador: {
    body: hunter,
    arms: { sleeve: 'marrom2', op: CLOTH, plate: 'couro', trim: 'couro2', glove: 'couro2', bare: true },
    hold: 'rail',
    pose: LUNGE,
    yaw: 38,
    ang: -34,
    grip: [5.4, 6.4, 4],
    // Couro escuro: clareado como no jogo, menos a cor do time
    dye: (mats) => ({ ...clarear(mats, 0.4), cor: mats.cor, cor2: mats.cor2 }),
  },
  templario: {
    body: templar,
    arms: PLATED,
    pad: { r: 3.4, plate: 'aco', trim: 'ouro' },
    hold: 'dshotgun',
    pose: CALM,
    yaw: 44,
    ang: 40,
    grip: [3, 10, 4.6],
  },
  bastiao: {
    body: bastion,
    arms: { sleeve: 'aco2', op: { k: 0.8 }, plate: 'corM', trim: 'ouro', glove: 'corM2', f: 1.32, reach: 1.1 },
    pad: { r: 5.3, plate: 'corM', trim: 'ouro', lames: 1, paint: badge },
    rig: { shoulderW: 6.8, hipW: 3.2 },
    hold: 'plasma',
    pose: CALM,
    yaw: 40,
    ang: 26,
    grip: [4, 10.4, 5],
  },
};
export const CHAMPIONS = Object.keys(STANCES);
/** Nome de cada peça, na ordem em que `champion` devolve */
export const CHAMPION_NAMES = CHAMPIONS.flatMap((id) => TEAM_SUFFIXES.map((team) => `modelo-${id}${team}`));

const K = 3;
const [W, H] = [224, 200];
/** Os pés no quadro */
const FEET = [92, 184];
/** Materiais da arma com nome próprio, para não se misturarem com os da roupa */
const OWN = 'arma:';
const own = (r) => (typeof r === 'string' ? OWN + r : r);
/** Tons a mais que no jogo: aqui cabem */
const STEEL = {
  aco: mat(0x828a98, { spec: 0.7, gloss: 18, hard: true, warm: 0.14, span: 1.15, n: 9 }),
  aco2: mat(0x4c525e, { spec: 0.5, gloss: 14, hard: true, span: 1.1, n: 8 }),
  ouro: mat(0xb8893a, { spec: 0.65, gloss: 14, hard: true, warm: 0.3, n: 8 }),
  verm: mat(0x9a2a26, { spec: 0.35 }),
};
const BONE = mat(0xe0d6bc);
/** Os brasões que cada cor mostra */
const badges = (team, plate) =>
  Object.fromEntries(Array.from({ length: 1 << EMBLEMS.length }, (_, mask) => [BADGE + mask, (mask >> team) & 1 ? BONE : plate]));

/** Um modelo nas 4 cores */
export function champion(id) {
  const { body, arms, pad, hold, pose, yaw, ang, grip, rig: build, dye = (mats) => mats } = STANCES[id];
  const m = model();
  const R = rig(pose, { ...build, yaw });
  body(m, R, yaw);
  if (pad) pauldron(m, R, R.shF, -1, { ...pad, paint: null });
  const hand = add(R.shN, grip);
  const from = m.groups.length;
  // A arma acompanha o lado para onde o corpo se vira, só um pouco
  const turn = yaw * 0.3;
  m.push(rotM(0, -turn, 0), hand);
  gun(m, hold, 0, [0, 0, 0], ang, 14);
  m.pop();
  for (const g of m.groups.slice(from)) {
    const { paint } = g;
    g.mat = own(g.mat);
    if (paint) g.paint = (p, n) => own(paint(p, n));
  }
  const [rx, ry] = forendAt(GUN_FOREND[hold], [0, 0, 0], ang);
  const a = (turn * Math.PI) / 180;
  arm(m, R.shF, add(hand, [rx * Math.cos(a), ry + 0.8, rx * Math.sin(a) - 0.8]), [0.1, 1, -0.4], arms);
  arm(m, R.shN, add(hand, [0, 0.8, 0.6]), [-0.6, 0.8, 0.7], arms);
  if (pad) pauldron(m, R, R.shN, 1, pad);
  const [dx, dy] = [FEET[0] - R.P[0] * K, FEET[1] - GROUND * K];
  // As estampas são escritas no tamanho do jogo
  for (const g of m.groups) {
    const { paint } = g;
    if (paint) g.paint = (p, n) => paint([(p[0] - dx) / K, (p[1] - dy) / K, p[2] / K], n);
  }
  move(scale(m, K), dx, dy);
  const buf = render(m, W, H, { ss: 3, shadowLen: 16 * K });
  const guns = Object.fromEntries(Object.entries(GUN_MATS(0)).map(([name, made]) => [own(name), made]));
  const style = { key: 0.66, amb: 0.36, rim: { dir: [0.85, -0.4], k: 0.7, color: 0xffc890, mix: 0.45 } };
  return TEAM_SUFFIXES.map((team, i) => {
    const mats = { ...dye(MATS(team)), ...STEEL };
    return { ...develop(buf, { ...mats, ...badges(i, mats.corM), ...guns }, style), w: W, h: H, ox: FEET[0], oy: FEET[1] };
  });
}
