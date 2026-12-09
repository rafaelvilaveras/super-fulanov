// Arena PvP — Ruínas Suspensas (aberta). Duas plataformas laterais e três centrais empilhadas sobre o abismo
// (cair = morrer; o frag vai para quem acertou a vítima nos 4 s anteriores). Na ponta de fora de cada lateral,
// um pusher lança na diagonal, por cima do centro, até a plataforma do topo (só se chega nela por ali).
// Do topo se desce pelas vigas (baixo + pulo). Espelhada na horizontal.
import { createMap } from './lib.mjs';

const W = 96;
const H = 42;

export default function ruinas() {
  const m = createMap('ruinas', W, H, { doubleJump: true });
  // Abismo: tira o chão de borda e põe a zona de morte no fundo
  m.carve(1, H - 1, W - 2, 1).hazard('pit', 0, H - 3, W, 3);

  /** Peça e a sua espelhada (x conta da esquerda; a espelhada ocupa o mesmo espaço do outro lado) */
  const both = (fn, x, w, ...rest) => {
    fn(x, w, ...rest);
    fn(W - x - w, w, ...rest);
  };
  const pointBoth = (fn, x, y) => {
    fn(x, y);
    fn(W - 1 - x, y);
  };

  // Laterais (piso na linha 26), com um pilar de cobertura
  both((x, w) => m.solid(x, 26, w, 2), 6, 22);
  both((x, w) => m.solid(x, 24, w, 2), 18, 1);
  // Pushers na ponta de fora: arco por cima do centro até o topo
  m.jumppad(6, 25, 2, { vx: 1100, vy: -1350 });
  m.jumppad(88, 25, 2, { vx: -1100, vy: -1350 });
  pointBoth((x, y) => m.spawn(`dm${x < W / 2 ? 1 : 2}`, x, y), 11, 25);
  pointBoth((x, y) => m.spawn(`dm${x < W / 2 ? 3 : 4}`, x, y), 24, 25);
  m.item('w-random', 14, 25).item('w-random', 81, 25);
  m.item('w-random', 21, 25).item('w-random', 74, 25);
  m.item('armorVest', 9, 25).item('haste', 86, 25);
  m.item('a-shotgun', 16, 25).item('a-dshotgun', 79, 25).item('a-mg', 23, 25).item('a-mg', 72, 25);
  m.item('a-lightning', 26, 25).item('a-grenade', 69, 25);
  m.torch(10, 22).torch(85, 22);

  // Centro de baixo (piso na linha 29): mais largo, com dois pilares de cobertura
  m.solid(33, 29, 30, 2);
  both((x, w) => m.solid(x, 27, w, 2), 36, 1);
  pointBoth((x, y) => m.spawn(`dm${x < W / 2 ? 5 : 6}`, x, y), 34, 28);
  m.item('quad', 48, 28);
  m.item('armorShard', 39, 28).item('armorShard', 56, 28);
  m.item('health25', 44, 28).item('health25', 51, 28);

  // Centro do meio (viga na linha 23): sobe-se do de baixo com pulo duplo
  m.beam(39, 23, 18);
  pointBoth((x, y) => m.spawn(`dm${x < W / 2 ? 7 : 8}`, x, y), 40, 22);
  m.item('w-rocket', 47, 22).item('a-rocket', 49, 22);
  m.item('a-rail', 43, 22).item('a-plasma', 52, 22);

  // Topo (viga na linha 13): só pelos pushers
  m.beam(40, 13, 16, { high: true });
  m.item('mega', 48, 12);
  m.item('armorHeavy', 42, 12).item('health25', 53, 12);
  m.torch(44, 9).torch(51, 9);
  m.chain(30, 1, 5).chain(65, 1, 5).chain(47, 1, 4);
  return m.write();
}
