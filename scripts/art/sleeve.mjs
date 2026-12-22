// Braço e ombreira comuns às roupas que só mudam de material e tamanho (mergulhador e modelos do PvP),
// e os materiais que elas dividem.
import { mat } from './develop.mjs';
import { ik } from './limbs.mjs';
import { V } from './sculpt.mjs';

/** Materiais comuns */
export const COMMON = {
  pele: mat(0xc08a68, { shadow: 0x4a1a30, cool: 0.45 }),
  breu: mat(0x15131a),
  couro: mat(0x5a3c28, { spec: 0.2, gloss: 8 }),
  couro2: mat(0x3a281e, { spec: 0.15 }),
  metal: mat(0x767c86, { spec: 0.55, gloss: 20, hard: true }),
  ouro: mat(0xb88a3a, { spec: 0.5, hard: true }),
  sola: mat(0x1c1a1c),
};

/**
 * manga/op = material e textura da manga; luva = mão; ombro/rO = ombreira e raio (null = não tem); ante = placa do antebraço;
 * f = grossura; aro = friso embaixo da ombreira; reach = braço mais comprido (armadura larga)
 */
export const sleeve = ({ manga, op, luva, ombro = null, rO = 0, ante = null, f = 1, aro = null, reach = 1 }) => ({
  arm(m, _R, S, H, pole) {
    const { elbow, hand } = ik(S, H, 7.3 * reach, 7.2 * reach, pole);
    m.part(manga, op, (g) => g.cone(S, elbow, 2.3 * f, 1.85 * f).cone(elbow, V.mix(elbow, hand, 0.85), 1.85 * f, 1.45 * f));
    if (ante) m.part(ante, { k: 0.4 }, (g) => g.cone(V.mix(elbow, hand, 0.18), V.mix(elbow, hand, 0.74), 2 * f, 1.75 * f));
    m.part(luva, { k: 0.6 }, (g) => g.ball(V.add(hand, [0.4, 0.3, 0.5]), [1.55 * f, 1.4 * f, 1.3 * f]));
  },
  pad(m, R, S, side) {
    if (!ombro) return;
    const c = V.add(S, V.add(V.mul(R.N, side * 0.9), [0, -0.4, 0]));
    m.part(ombro, { k: 0.5 }, (g) => g.ball(c, [rO, rO * 0.86, rO * 0.84]));
    if (aro) m.part(aro, {}, (g) => g.ring(V.add(c, [0, 2, 0]), [0, 1, 0], rO * 0.86, 0.5));
  },
});
