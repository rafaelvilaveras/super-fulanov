// Fase 3 — Catedral Profana. Armas: Raio, Trilho. Power-up: pulo duplo.
// Um corte da catedral inteira: nártex, nave altíssima (o piso desabou no meio: a travessia é pela tribuna), cruzeiro com
// a torre do sino, coro e abside. O portão do coro (Z) só abre com o olho rúnico, preso numa cela lá em cima. A torre
// (o poço vertical do mapa) sobe ao campanário (X): pulo duplo do lado oeste; a alavanca (Y) abre a grade do lado leste,
// com o Trilho e uma grade no piso, por onde se acerta o olho. Uma calha despenca de volta ao lado do portão. Depois
// dele, a saída fica no alto da abside, acima do órgão (pulo duplo).
import { createMap } from './lib.mjs';

export default function catedral() {
  const m = createMap('catedral', 150, 46, { carved: true });

  // ---------- nártex (piso 36) ----------
  m.carve(1, 28, 16, 8);
  m.spawn('start', 3, 35);
  m.weapon('lightning', 13, 35);

  // ---------- nave (piso 38, teto 19): o meio desabou ----------
  m.carve(17, 19, 45, 19).solid(17, 37, 2, 1);
  m.carve(34, 38, 12, 3).spikes(37, 40, 6);
  m.item('a-lightning', 21, 37);
  m.enemy('ghoul', 25, 37).enemy('spitter', 31, 37);
  // Tribunas de pedra: a de baixo atravessa o buraco; a de cima só tem munição (e, com pulo duplo, um segredo)
  m.beam(30, 35, 3).solid(19, 32, 11, 1).solid(46, 32, 10, 1);
  m.beam(34, 32, 3).beam(39, 32, 3, { high: true }); // alcançada de lado, pela primeira
  m.enemy('fallen', 23, 31).enemy('gunner', 52, 31);
  m.beam(29, 29, 3).solid(20, 26, 9, 1).item('a-lightning', 26, 25).item('health25', 24, 25);
  m.beam(43, 29, 3, { high: true }).solid(47, 26, 9, 1).item('a-grenade', 53, 25);
  m.enemy('carcass', 38, 24, { air: true }).enemy('spitter', 50, 25);
  m.enemy('brute', 49, 37);
  m.fakewall(16, 19, 1, 2).carve(9, 19, 7, 2).secret(9, 19, 7, 2).powerup('hpUp2', 11, 20);

  // ---------- cruzeiro (piso 38), com a torre em cima ----------
  m.carve(62, 27, 15, 11);
  m.checkpoint(65, 37);
  m.carve(68, 3, 6, 24);
  m.shaft(68, 6, 3, 37);
  m.enemy('carcass', 71, 20, { air: true }).enemy('carcass', 70, 12, { air: true });

  // ---------- coro (piso 38) até o portão ----------
  m.carve(77, 30, 28, 8);
  m.item('health25', 79, 37);
  m.enemy('gunner', 84, 37).enemy('sentry', 91, 37).enemy('carcass', 94, 33, { air: true });
  m.solid(105, 30, 1, 5).gate('nave', 105, 35, 3);

  // ---------- campanário (piso 10) ----------
  // Oeste: pulo duplo e a alavanca
  m.carve(34, 3, 34, 7);
  m.powerup('doubleJump', 36, 9).lever('sino', 40, 9);
  m.beam(47, 7, 5).item('a-lightning', 49, 6).item('health25', 63, 9);
  m.enemy('fallen', 46, 9).enemy('brute', 57, 9);
  // Leste, atrás da grade: Trilho e a cela rasa do olho rúnico, embaixo da grade do piso
  m.carve(74, 3, 30, 7);
  m.solid(78, 3, 1, 4).gate('sino', 78, 7, 3);
  m.weapon('rail', 82, 9);
  m.grate(86, 10, 1, 4).carve(86, 11, 4, 2).rune('nave', 88, 12);
  m.beam(91, 7, 6).item('a-rail', 98, 9);
  m.enemy('sentry', 93, 9);
  // Calha até o coro; do outro lado dela, uma parede falsa
  m.carve(100, 10, 4, 20);
  m.fakewall(104, 8, 1, 2).carve(105, 8, 4, 2).secret(105, 8, 4, 2).powerup('mk-lightning', 107, 9);

  // ---------- abside: depois do portão ----------
  m.carve(106, 29, 12, 9).carve(118, 15, 30, 23);
  m.checkpoint(109, 37);
  m.item('health25', 113, 37).item('a-rail', 115, 37);
  m.enemy('gunner', 124, 37).enemy('brute', 133, 37).enemy('carcass', 131, 22, { air: true });
  // Subida pelo coreto do órgão até o patamar da saída (só com pulo duplo)
  m.beam(127, 34, 4, { high: true }).solid(118, 30, 8, 1).beam(128, 27, 6);
  m.enemy('spitter', 120, 29).item('health25', 124, 29);
  m.solid(138, 26, 10, 12);
  m.enemy('fallen', 142, 25);
  m.exit(147, 23, 1, 3, { to: 'fosso' });
  // Segredo: fresta no piso, ao pé do patamar
  m.beam(136, 38, 1).carve(129, 39, 9, 2).secret(129, 39, 9, 2).powerup('mk-rail', 131, 40);
  return m.write();
}
