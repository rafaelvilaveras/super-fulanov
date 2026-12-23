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

// ---------------------------------------------------------------- o herói do título
/** Cores da roupa contra o eclipse: quase apagadas, com a luz em brasa */
const dusk = (mats) =>
  Object.fromEntries(
    Object.entries(mats).map(([id, m]) => [
      id,
      m.glow
        ? m
        : mat(mixLab(m.base, 0x24121e, id === 'lenco' ? 0.12 : 0.46), {
            spec: m.spec * 0.8,
            gloss: m.gloss,
            hard: m.hard,
            light: 0xffa868,
            shadow: 0x080614,
            warm: 0.85,
            cool: 0.7,
            span: 1.4,
          }),
    ]),
  );
/** A luz vem do eclipse: de cima, à esquerda e um pouco de trás */
const ECLIPSE = {
  key: V.norm([-0.72, -0.5, 0.02]),
  style: { base: 0.12, amb: 0.3, key: 0.8, rim: { dir: [-0.86, -0.5], k: 1, color: 0xffc088, mix: 0.75 } },
};

const LOOKOUT = { lean: 7, head: -9, twist: 6, x: 0, front: { t: 62, k: 68, p: -6 }, back: { t: -19, k: 4, p: 0 } };
/** De costas para quem olha, com um pé na pedra mais alta e a arma baixa */
const lookout = () => rig(LOOKOUT, { ...soldier(0).rig, yaw: 206 });
function onGuard(m) {
  const outfit = soldier(0);
  const R = lookout();
  outfit.body(m, R, 0);
  m.groups.findLast((g) => g.mat === 'lenco').prims.pop();
  const hand = V.add(R.shN, [-5.4, 11.4, 1]);
  const rest = V.add(hand, [-9.6, 5.2, 3.4]);
  outfit.arm(m, R, R.shN, hand, [1, 0.5, 0.2], 1);
  outfit.arm(m, R, R.shF, rest, [0.6, 0.8, 0.8], -1);
  m.push(rotM(0, 200, 0), V.add(hand, [0, 0, 1.6]));
  gun(m, 'mg', 0, [0, 0, 0], 30, -14);
  m.pop();
  return dusk({ ...GUN_MATS(0), ...outfit.mats });
}
/** Tons do lenço contra a luz, da dobra funda à beira acesa */
const CLOTH = [0x18060e, 0x340c16, 0x58141c, 0x7e2220, 0xa83c2a, 0xd8703e, 0xffb878];
/**
 * As duas pontas do lenço no vento, soltas do corpo: tiras que saem de (ox, oy) para a direita e ondulam (`k` = de 0 a 1);
 * a dobra que olha para a luz clareia. Pintado direto em px.
 */
function scarf(k, w, h, ox, oy) {
  const grid = () => Array.from({ length: h }, () => Array(w).fill(null));
  const color = grid();
  const tails = [
    { dy: 5, long: 66, rise: 0.16, wide: 4.4, turn: 1.7, dark: 0.16 },
    { dy: 0, long: 92, rise: -0.2, wide: 5.6, turn: 0, dark: 0 },
  ];
  for (const { dy, long, rise, wide, turn, dark } of tails) {
    const phase = k * TAU + turn;
    const mid = (s) => oy + dy + rise * long * s + Math.sin(phase - s * 6.6) * (1 + s * 10);
    for (let x = 0; x < long; x++) {
      const s = x / long;
      const half = wide * (0.62 + 0.5 * Math.sin(Math.min(1, s * 1.5) * 1.57)) * (1 + 0.24 * Math.sin(phase * 1 - s * 9));
      const slope = Math.cos(phase - s * 6.6);
      for (let y = Math.floor(mid(s) - half); y <= mid(s) + half; y++) {
        const u = (y + 0.5 - mid(s)) / half;
        const X = Math.round(ox + x);
        if (Math.abs(u) > 1 || X < 1 || y < 1 || X >= w - 1 || y >= h - 1) continue;
        // Ponta desfiada: cada fio acaba num lugar
        const thread = Math.sin(Math.floor((u + 1) * 3.2) * 12.9 + turn) * 0.5 + 0.5;
        if (s > 0.9 + thread * 0.1) continue;
        const fold = Math.sin(u * 2.6 + s * 15 - phase * 0.6) * 0.16;
        const edge = u < -1 + 2.2 / half ? 0.3 : u > 1 - 2.2 / half ? -0.16 : 0;
        const v = 0.4 + slope * 0.24 + fold + edge * (0.6 + 0.4 * slope) - dark - s * 0.06;
        color[y][X] = CLOTH[Math.max(0, Math.min(CLOTH.length - 1, Math.round(v * (CLOTH.length - 1))))];
      }
    }
  }
  // Contorno escuro, como nas peças esculpidas
  const line = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (
        color[y][x] === null &&
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([i, j]) => color[y + j]?.[x + i] != null)
      )
        line.push([x, y]);
  for (const [x, y] of line) color[y][x] = 0x0e0509;
  return { color, normal: grid(), glow: grid() };
}

const SINK_FRAMES = 8;
const WAVE_FRAMES = 8;
const frames = (n, name, draw) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${name}-${i}`, draw(i / n)]));
/** Peça → [desenho (devolve os materiais), vezes o tamanho do jogo, tela, apoio, luz] */
const PORTRAITS = {
  heroi: [onGuard, 3, [200, 160], [92, 6], ECLIPSE],
  ...frames(SINK_FRAMES, 'afunda', (k) => [(m) => sinking(m, k), 2.3, [150, 132], [84, 84]]),
  'perdida-mg': [lostGun('mg', 38, 20), 2, [120, 120], [48, 48]],
  'perdida-shotgun': [lostGun('shotgun', -58, -14), 2, [120, 120], [48, 72]],
  'perdida-rocket': [lostGun('rocket', 122, 24), 2, [120, 120], [66, 48]],
  'perdido-elmo': [lostHelm, 2.6, [56, 56], [28, 28]],
};
/** O que é pintado direto, sem escultura */
const PAINTED = frames(WAVE_FRAMES, 'lenco', (k) => ({ ...scarf(k, 110, 84, 6, 44), w: 110, h: 84, ox: 6, oy: 44 }));
export const PORTRAIT_NAMES = [...Object.keys(PORTRAITS), ...Object.keys(PAINTED)];

export function portrait(name) {
  if (PAINTED[name]) return PAINTED[name];
  const [draw, k, [w, h], [ox, oy], { key, style } = {}] = PORTRAITS[name];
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
  return { ...develop(render(m, w, h, { ss: 3, key, shadowLen: 16 * k }), mats, style), w, h, ox, oy };
}
