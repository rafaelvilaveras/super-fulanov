// Personagens jogáveis em camadas. O corpo sai em quadros SEM os braços da frente; braços e armas são desenhados
// à parte em 19 ângulos de mira (-90° a 90°), todos presos no mesmo ponto (o ombro de perto), e o jogo empilha:
// braço de longe → corpo → arma → braço de perto (src/entities/ArmRig.ts). Assim qualquer roupa segura qualquer arma
// e nada é girado na tela (os pixels ficam sempre retos).
//
// Uma roupa (soldier.mjs, diver.mjs, fighters.mjs) é { mats, rig?, body(m, R, sway), arm(m, R, S, H, pole, side), pad(m, R, S, side) }:
// Quem luta com lâmina (Ato 2) usa os braços soltos (`reachArm`): só a direção e a distância da mão, sem arma presa a eles.
// R = esqueleto da pose; S/H = ombro e mão; side = 1 lado de perto, -1 lado de longe; sway = quanto o pano balança.
import { develop } from './develop.mjs';
import { gun } from './guns.mjs';
import { forendAt } from './limbs.mjs';
import { model, move, rad, render } from './sculpt.mjs';
import { POSES, rig } from './skeleton.mjs';

/** Quadro do corpo: tamanho e o ponto dos pés (o mesmo em src/art/sprites.ts: FIGHTER_FRAME) */
export const BODY = { w: 72, h: 58, ox: 36, oy: 54 };
/** Ângulos de mira desenhados (graus; negativo = para cima) */
export const ANGLES = Array.from({ length: 19 }, (_, i) => -90 + i * 10);
/**
 * Lugares da mão de apoio, a partir do cabo. Cada arma usa o mais perto da telha dela: pistola, magia curta, curta,
 * longa, embaixo do cano grosso e bem na frente.
 */
export const HOLDS = [
  [2, 2],
  [5, -0.8],
  [8.8, 0.8],
  [11, -0.3],
  [9, 2.3],
  [12.6, 1.6],
];
export const holdFor = ([x, y]) =>
  HOLDS.reduce((best, [hx, hy], i) => (Math.hypot(hx - x, hy - y) < Math.hypot(HOLDS[best][0] - x, HOLDS[best][1] - y) ? i : best), 0);

/** Do ombro ao centro do giro, e do centro ao cabo (este gira com a mira): iguais em src/art/sprites.ts (GRIP) */
export const GRIP = { still: [3.4, 0.6], turn: [5, 2.4] };
/** Balanço do pano em cada quadro (capa, abas): parado, corrida, pulo, queda, agachado, dano, morto e a luta com lâmina */
const SWAY = [
  0,
  0.1,
  ...Array.from({ length: 8 }, (_, i) => 1 + Math.abs(Math.sin((i / 8) * Math.PI * 2)) * 0.5),
  0.3,
  0.9,
  0.6,
  1.7,
  2,
  0.4,
  0.1,
  -0.5,
  0,
  1.3,
  -0.9,
  -1.2,
  0.9,
  0.2,
  1.5,
  1.9,
  2.2,
];
/** Metade do lado das telas de braço e de arma (o ombro fica no meio) */
const ARM_R = 26;
const GUN_R = 42;

const gripAt = (R, ang) => {
  const a = rad(ang);
  const [x, y] = GRIP.turn;
  return [R.shN[0] + GRIP.still[0] + Math.cos(a) * x - Math.sin(a) * y, R.shN[1] + GRIP.still[1] + Math.sin(a) * x + Math.cos(a) * y, R.shN[2] - 1.2];
};

/** Um quadro do corpo → buffer da escultura (revelar com `develop`: um buffer serve para várias cores) */
export function bodyBuffer(outfit, f, ss = 3) {
  const m = model();
  const R = rig(POSES[f], outfit.rig);
  outfit.body(m, R, SWAY[f]);
  outfit.pad(m, R, R.shF, -1);
  if (POSES[f].morto) {
    // caído: braços largados para a frente, no chão
    for (const [S, side] of [
      [R.shF, -1],
      [R.shN, 1],
    ])
      outfit.arm(m, R, S, [S[0] + 8 - side * 3, 45.4, S[2] + side * 5], [0.4, -1, side * 0.4], side);
    outfit.pad(m, R, R.shN, 1);
  }
  move(m, BODY.ox - 24, BODY.oy - 47);
  return render(m, BODY.w, BODY.h, { ss });
}
/** Onde fica o ombro (`side`: 'shN' de perto, 'shF' de longe) em cada um dos `n` primeiros quadros, a partir dos pés */
export const shoulders = (outfit, n, side = 'shN') =>
  POSES.slice(0, n).map((p) => {
    const S = rig(p, outfit.rig)[side];
    return [Math.round(S[0] - 24), Math.round(S[1] - 47)];
  });

/** Direções do braço solto e as distâncias da mão ao ombro (px): perto do corpo e esticado */
export const REACH_DIRS = 24;
export const REACHES = [11, 14];
/** Braço de perto sem arma, com a mão na direção `ang` (graus), a `reach` px do ombro */
export function reachArm(outfit, ang, reach, ss = 3) {
  const m = model();
  const R = rig(POSES[0], outfit.rig);
  const a = rad(ang);
  const S = R.shN;
  // O cotovelo cai para trás; com o braço para trás, para a frente
  const bend = Math.cos(a) < -0.2 ? [0.3, 1, 0.5] : [-0.35, 1, 0.55];
  outfit.arm(m, R, S, [S[0] + Math.cos(a) * reach, S[1] + Math.sin(a) * reach, S[2] + 1.4], bend, 1);
  outfit.pad(m, R, S, 1);
  move(m, ARM_R - S[0], ARM_R - S[1]);
  const buf = render(m, ARM_R * 2, ARM_R * 2, { ss });
  return (mats) => ({ ...develop(buf, mats), w: buf.w, h: buf.h, ox: ARM_R, oy: ARM_R });
}

/** Marca o que foi desenhado depois de `from` e apaga o resto do buffer (some o corpo, fica só a peça) */
function only(m, buf, from) {
  const keep = new Set(m.groups.slice(from.g));
  const under = buf.px.map((row) => row.map((p) => !!p));
  buf.px = buf.px.map((row) => row.map((p) => (p && keep.has(p.g) ? p : null)));
  buf.spots = m.spots.slice(from.s);
  return under;
}
/** Contorno em cima do que está atrás: some, menos embaixo da peça (vira sombra de contato) */
export function softenOutline(img, buf, under) {
  const solid = (x, y) => !!buf.px[y]?.[x];
  const lit = new Set(buf.spots.map((s) => Math.floor(s.p[1]) * buf.w + Math.floor(s.p[0])));
  for (let y = 0; y < buf.h; y++)
    for (let x = 0; x < buf.w; x++) {
      if (img.color[y][x] == null || solid(x, y) || !under(x, y) || solid(x, y - 1) || lit.has(y * buf.w + x)) continue;
      img.color[y][x] = null;
      img.normal[y][x] = null;
    }
  return img;
}

/** Corpo e fuzil genéricos: o que costuma estar atrás da arma e do braço de perto */
const behind = new WeakMap();
function silhouette(outfit, ang, r) {
  if (!behind.has(outfit)) behind.set(outfit, new Map());
  const masks = behind.get(outfit);
  const key = `${ang}/${r}`;
  if (!masks.has(key)) {
    const m = model();
    const R = rig(POSES[0], outfit.rig);
    outfit.body(m, R, 0);
    if (ang !== null) gun(m, 'mg', 1, gripAt(R, ang), ang, 14);
    move(m, r - R.shN[0], r - R.shN[1]);
    masks.set(
      key,
      render(m, r * 2, r * 2, { ss: 2 }).px.map((row) => row.map((p) => !!p)),
    );
  }
  const mask = masks.get(key);
  return (x, y) => !!mask[y]?.[x];
}

/** Braço de perto (com a ombreira), a mão no cabo → { buf, finish(mats) } */
export function nearArm(outfit, ang, ss = 3) {
  const m = model();
  const R = rig(POSES[0], outfit.rig);
  outfit.body(m, R, 0);
  const from = { g: m.groups.length, s: m.spots.length };
  const p = gripAt(R, ang);
  outfit.arm(m, R, R.shN, [p[0], p[1] + 0.8, p[2] + 0.4], [-0.35, 1, 0.55], 1);
  outfit.pad(m, R, R.shN, 1);
  move(m, ARM_R - R.shN[0], ARM_R - R.shN[1]);
  const buf = render(m, ARM_R * 2, ARM_R * 2, { ss });
  only(m, buf, from);
  const under = silhouette(outfit, ang, ARM_R);
  return (mats) => ({ ...softenOutline(develop(buf, mats), buf, under), w: buf.w, h: buf.h, ox: ARM_R, oy: ARM_R });
}
/** Braço de longe (atrás do corpo e da arma, na sombra), a mão no apoio `hold` */
export function farArm(outfit, hold, ang, ss = 3) {
  const m = model();
  const R = rig(POSES[0], outfit.rig);
  const f = forendAt(HOLDS[hold], gripAt(R, ang), ang);
  outfit.arm(m, R, R.shF, [f[0], f[1] + 0.6, f[2] - 0.8], [0.1, 1, -0.5], -1);
  move(m, ARM_R - R.shN[0], ARM_R - R.shN[1]);
  const buf = render(m, ARM_R * 2, ARM_R * 2, { ss });
  return (mats) => ({ ...develop(buf, mats, { base: 0.02, key: 0.46, amb: 0.36 }), w: buf.w, h: buf.h, ox: ARM_R, oy: ARM_R });
}
/** Arma num ângulo de mira. draw(m, pivot, ang) desenha a arma com o cabo em `pivot`; outfit = corpo que fica atrás */
export function gunLayer(draw, mats, outfit, ang, ss = 3) {
  const m = model();
  const R = rig(POSES[0]);
  draw(m, gripAt(R, ang), ang);
  move(m, GUN_R - R.shN[0], GUN_R - R.shN[1]);
  const buf = render(m, GUN_R * 2, GUN_R * 2, { ss });
  return { ...softenOutline(develop(buf, mats), buf, silhouette(outfit, null, GUN_R)), w: buf.w, h: buf.h, ox: GUN_R, oy: GUN_R };
}
/** Boca do cano, a partir do cabo (arma na horizontal): fim do desenho e a altura média dele */
export function muzzleOf(draw) {
  const m = model();
  draw(m, [30, 30, 0], 0);
  const { px } = render(m, 84, 60, { ss: 2 });
  let x1 = 0;
  px.forEach((row) => row.forEach((p, x) => p && (x1 = Math.max(x1, x))));
  const ys = px.flatMap((row, y) => (row[x1] || row[x1 - 1] ? [y] : []));
  return [x1 - 30, Math.round(ys.reduce((a, b) => a + b, 0) / ys.length) - 30];
}
/** Só a arma, na horizontal (itens no chão, HUD, catálogo) */
export function gunIcon(draw, mats, ss = 3) {
  const m = model();
  draw(m, [22, 18, 0], 0);
  const buf = render(m, 60, 34, { ss });
  return { ...develop(buf, mats), w: 60, h: 34, ox: 22, oy: 18 };
}
/** Peça solta (lâmina, braço da Abominação) presa no meio de um quadrado: `draw(m, pivot, ang)` */
export function loose(draw, mats, ang, r, ss = 3) {
  const m = model();
  draw(m, [r, r, 0], ang);
  return { ...develop(render(m, r * 2, r * 2, { ss }), mats), w: r * 2, h: r * 2, ox: r, oy: r };
}
/** Roupa inteira de pé, braços largados (item de armadura) */
export function suitBuffer(outfit, ss = 3) {
  const m = model();
  const R = rig(POSES[0], outfit.rig);
  outfit.body(m, R, 0);
  for (const [S, side] of [
    [R.shF, -1],
    [R.shN, 1],
  ]) {
    outfit.arm(m, R, S, [S[0] + 1.5, S[1] + 13.5, S[2] + side], [-1, 0.2, side * 0.4], side);
    outfit.pad(m, R, S, side);
  }
  move(m, BODY.ox - 24, BODY.oy - 47);
  return render(m, BODY.w, BODY.h, { ss });
}
