// Esqueleto 3D dos humanoides e as poses do jogo: 0-1 parado, 2-9 corrida, 10-15 pulo, 16 agachado, 17 dano, 18 morto e, só para
// quem luta com lâmina (Ato 2), 19 arma o golpe, 20 corte, 21 corte fundo, 22 no alto, 23 guarda, 24 puxa, 25 crava, 26 giro.
import { V, rad } from './sculpt.mjs';
export const GROUND = 47; // linha dos pés no quadro 48×48
const D = [0, 1, 0];

/** Pose → juntas em 3D. yaw = quanto o corpo vira para quem olha (graus) */
export function rig(pose, { yaw = 26, thigh = 10.4, shin = 10.2, torso = 12.6, hipW = 2.3, shoulderW = 5, x = 24, foot = 1.9 } = {}) {
  const a = rad(yaw + (pose.twist ?? 0)),
    b = rad(yaw - (pose.twist ?? 0) * 0.5);
  const F = [Math.cos(a), 0, Math.sin(a)],
    N = [-Math.sin(a), 0, Math.cos(a)]; // frente e lado de perto (tronco)
  const Fb = [Math.cos(b), 0, Math.sin(b)],
    Nb = [-Math.sin(b), 0, Math.cos(b)]; // quadril
  const dir = (deg, f) => V.add(V.mul(D, Math.cos(rad(deg))), V.mul(f, Math.sin(rad(deg))));
  const leg = (o, side) => {
    const hip = V.mul(Nb, side * hipW);
    const knee = V.add(hip, V.mul(dir(o.t, Fb), thigh));
    const ankle = V.add(knee, V.mul(dir(o.t - o.k, Fb), shin));
    const p = o.p ?? 0; // ponta do pé para baixo (+)
    const toe = V.add(V.mul(Fb, Math.cos(rad(p))), V.mul(D, Math.sin(rad(p))));
    return { hip, knee, ankle, toe, t: o.t, k: o.k, p };
  };
  const near = leg(pose.front, 1),
    far = leg(pose.back, -1);
  const low = (l) => Math.max(l.ankle[1] + foot, l.ankle[1] + l.toe[1] * 4.4 + foot * 0.6);
  // altura do quadril: o pé mais baixo encosta no chão (menos o que a pose tira do ar)
  const hipY = pose.hipY ?? GROUND - Math.max(low(near), low(far)) - (pose.air ?? 0);
  const P = [pose.x ?? x, hipY, 0];
  const move = (l) => ({ ...l, hip: V.add(l.hip, P), knee: V.add(l.knee, P), ankle: V.add(l.ankle, P) });
  const lean = rad(pose.lean ?? 0);
  const U = V.add(V.mul([0, -1, 0], Math.cos(lean)), V.mul(F, Math.sin(lean)));
  const Ff = V.add(V.mul(F, Math.cos(lean)), V.mul([0, 1, 0], Math.sin(lean)));
  const chest = V.add(P, V.mul(U, torso * 0.66)),
    neck = V.add(P, V.mul(U, torso));
  const hl = lean * 0.45 + rad(pose.head ?? 0);
  const Uh = V.add(V.mul([0, -1, 0], Math.cos(hl)), V.mul(F, Math.sin(hl)));
  const Fh = V.add(V.mul(F, Math.cos(hl)), V.mul([0, 1, 0], Math.sin(hl)));
  const head = V.add(neck, V.mul(Uh, 4.3));
  const sh = V.add(P, V.mul(U, torso - 1.7));
  return {
    P,
    U,
    F: Ff,
    N,
    Fb,
    Nb,
    chest,
    neck,
    head,
    Uh,
    Fh,
    near: move(near),
    far: move(far),
    shN: V.add(sh, V.mul(N, shoulderW)),
    shF: V.sub(sh, V.mul(N, shoulderW)),
    pose,
  };
}
/** Ponto do tronco: u para cima, f para a frente, n para o lado de perto (a partir de o) */
export const loc = (o, r, u, f, n = 0) => V.add(o, V.add(V.mul(r.U, u), V.add(V.mul(r.F, f), V.mul(r.N, n))));
export const hloc = (r, u, f, n = 0) => V.add(r.head, V.add(V.mul(r.Uh, u), V.add(V.mul(r.Fh, f), V.mul(r.N, n))));

const F8 = [
  // fases da passada: coxa, joelho, pé
  { t: 34, k: 10, p: -10 },
  { t: 24, k: 30, p: 0 },
  { t: 4, k: 22, p: 0 },
  { t: -16, k: 12, p: 22 },
  { t: -32, k: 20, p: 42 },
  { t: -20, k: 74, p: 58 },
  { t: 14, k: 98, p: 34 },
  { t: 40, k: 62, p: 6 },
];
const STAND = { lean: 5, back: { t: 17, k: 21, p: 0 }, front: { t: -13, k: 9, p: 0 }, twist: 0 };
export const POSES = [
  STAND,
  { ...STAND, lean: 6, back: { t: 19, k: 25, p: 0 }, front: { t: -13, k: 12, p: 0 } },
  ...F8.map((f, i) => ({ lean: 13, front: f, back: F8[(i + 4) % 8], air: [0, 0, 0.6, 1.4][i % 4], twist: [10, 7, 0, -7, -10, -7, 0, 7][i] })),
  { lean: 18, back: { t: 26, k: 62, p: 0 }, front: { t: 22, k: 58, p: 0 } },
  { lean: 6, hipY: 25, back: { t: 42, k: 78, p: 25 }, front: { t: -16, k: 26, p: 45 } },
  { lean: 9, hipY: 24.5, back: { t: 58, k: 96, p: 25 }, front: { t: 22, k: 84, p: 35 } },
  { lean: 2, hipY: 25, back: { t: 22, k: 34, p: 25 }, front: { t: -10, k: 20, p: 30 } },
  { lean: 0, hipY: 25, back: { t: 28, k: 44, p: 18 }, front: { t: -12, k: 12, p: 28 } },
  { lean: 24, back: { t: 60, k: 104, p: 0 }, front: { t: 34, k: 88, p: 0 } },
  // agachado: ajoelhado no joelho de perto, sentado no calcanhar (ombro na altura do tiro agachado, 18 px)
  { lean: 25, x: 23, hipY: 37, back: { t: 108, k: 111, p: 0 }, front: { t: 45, k: 140, p: 58 } },
  { lean: -14, head: -12, back: { t: 20, k: 20, p: 0 }, front: { t: -8, k: 14, p: 0 } },
  { lean: 84, x: 25, hipY: 41.8, head: -6, front: { t: -86, k: 8, p: 70 }, back: { t: -74, k: 26, p: 60 }, morto: true },
  // ---------- luta com lâmina ----------
  { lean: -4, head: 6, twist: -18, back: { t: 26, k: 22, p: 0 }, front: { t: -24, k: 18, p: 14 } },
  { lean: 20, head: -8, twist: 14, back: { t: 44, k: 40, p: 0 }, front: { t: -36, k: 8, p: 30 } },
  { lean: 34, head: -16, twist: 20, back: { t: 66, k: 70, p: 0 }, front: { t: -48, k: 14, p: 44 } },
  { lean: -9, head: 4, twist: -8, back: { t: 14, k: 8, p: 0 }, front: { t: -14, k: 4, p: 18 } },
  { lean: 15, head: -6, twist: 10, back: { t: 38, k: 50, p: 0 }, front: { t: -18, k: 42, p: 12 } },
  { lean: -16, head: 10, twist: -14, back: { t: 42, k: 24, p: -6 }, front: { t: -8, k: 38, p: 0 } },
  { lean: 24, head: -10, hipY: 24.5, back: { t: 74, k: 112, p: 30 }, front: { t: 50, k: 106, p: 40 } },
  { lean: 9, head: -4, twist: 36, back: { t: 34, k: 48, p: 0 }, front: { t: -26, k: 42, p: 32 } },
];
/** Quantas poses são de todos (as outras são da luta com lâmina) */
export const BASE_POSES = 19;
