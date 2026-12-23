// O herói em tamanho maior e em poses próprias, para as telas (não para o jogo): a mesma escultura do soldier.mjs, ampliada
// antes de virar pixel, com o detalhe que cabe no tamanho novo.
import { develop, mat, mixLab } from './develop.mjs';
import { gun, GUN_MATS } from './guns.mjs';
import { model, move, render, rotM, scale, V } from './sculpt.mjs';
import { rig } from './skeleton.mjs';
import { closedHelm, soldier } from './soldier.mjs';

const TAU = Math.PI * 2;

/** Cores da roupa debaixo d'água: puxam para o azul; o lenço quase não */
const wet = (mats, deep = 0x16485c) =>
  Object.fromEntries(
    Object.entries(mats).map(([id, m]) => [
      id,
      m.glow
        ? m
        : mat(mixLab(m.base, id === 'lenco' ? 0x8a2030 : deep, id === 'lenco' ? 0.25 : 0.52), {
            spec: m.spec,
            gloss: m.gloss,
            hard: m.hard,
            light: 0xb8fff0,
            shadow: 0x020a18,
            warm: 0.3,
            cool: 0.55,
            span: 1.15,
          }),
    ]),
  );

/** Fita de pano que sai de `from` e ondula na direção `dir` (o lenço solto na água) */
function streamer(m, from, dir, side, len, phase, r = 1.35) {
  m.part('lenco', { k: 0.9, bump: [0.35, 0.6] }, (g) => {
    let a = from;
    for (let i = 1; i <= 7; i++) {
      const s = (i / 7) * len;
      const wave = Math.sin(phase + i * 0.95) * (0.6 + i * 0.42);
      const b = V.add(V.add(from, V.mul(dir, s)), V.mul(side, wave));
      g.cone(a, b, r * (1.05 - i * 0.1), r * (0.98 - i * 0.1));
      a = b;
    }
  });
}

/** Afundando de costas: o quadril puxa, braços e pernas ficam para cima; `k` = de 0 a 1 na ondulação */
function sinking(m, k) {
  const outfit = soldier(0);
  const [s, c] = [Math.sin(k * TAU), Math.cos(k * TAU)];
  const pose = {
    x: 0,
    hipY: 0,
    lean: -62 + s * 2,
    head: -24 + c * 5,
    twist: 6,
    front: { t: 104 + s * 7, k: 34 + c * 6, p: 34 },
    back: { t: 78 - s * 6, k: 52 + s * 7, p: 40 },
  };
  const R = rig(pose, { ...outfit.rig, yaw: 22 });
  outfit.body(m, R, 0);
  // Sem a ponta de sempre do lenço: solto na água, ele sobe
  m.groups.findLast((g) => g.mat === 'lenco').prims.pop();
  streamer(m, V.add(R.neck, [0, -0.6, 1.5]), V.norm([-0.35, -1, 0.1]), [1, 0.1, 0], 19, k * TAU);
  outfit.arm(m, R, R.shF, V.add(R.shF, [-5.5 + c * 1.2, -11.6 + s, -2]), [-1, 0.5, 0], -1);
  outfit.arm(m, R, R.shN, V.add(R.shN, [4.5 + s * 1.4, -12 + c * 1.1, 3]), [1, 0.6, 0.2], 1);
  return wet(outfit.mats);
}

/** Arma do Ato 1 que afunda junto, já tombada no ângulo `ang` */
const lostGun = (id, ang, roll) => (m) => {
  gun(m, id, 0, [0, 0, 0], ang, roll);
  // Os pontinhos de brilho só servem no tamanho do jogo
  m.spots.length = 0;
  return wet(GUN_MATS(0));
};
/** O elmo da armadura, vazio */
function lostHelm(m) {
  m.push(rotM(10, -52, 24));
  closedHelm(m);
  m.pop();
  return { ...wet(soldier(3).mats), luz: mat(0x0a1c26) };
}

const SINK_FRAMES = 8;
/** Peça → [desenho (devolve os materiais), vezes o tamanho do jogo, tela, apoio] */
const PORTRAITS = {
  ...Object.fromEntries(
    Array.from({ length: SINK_FRAMES }, (_, i) => [`afunda-${i}`, [(m) => sinking(m, i / SINK_FRAMES), 2.3, [150, 132], [84, 84]]]),
  ),
  'perdida-mg': [lostGun('mg', 38, 20), 2, [120, 120], [48, 48]],
  'perdida-shotgun': [lostGun('shotgun', -58, -14), 2, [120, 120], [48, 72]],
  'perdida-rocket': [lostGun('rocket', 122, 24), 2, [120, 120], [66, 48]],
  'perdido-elmo': [lostHelm, 2.6, [56, 56], [28, 28]],
};
export const PORTRAIT_NAMES = Object.keys(PORTRAITS);

export function portrait(name) {
  const [draw, k, [w, h], [ox, oy]] = PORTRAITS[name];
  const m = model();
  const mats = draw(m);
  // As estampas da roupa são escritas no tamanho do jogo
  for (const g of m.groups) {
    const { paint } = g;
    if (paint)
      g.paint = (p, n) =>
        paint(
          p.map((v) => v / k),
          n,
        );
  }
  scale(m, k);
  move(m, ox, oy);
  return { ...develop(render(m, w, h, { ss: 3, shadowLen: 16 * k }), mats), w, h, ox, oy };
}
