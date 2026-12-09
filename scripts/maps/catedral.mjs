// Fase 3 — Catedral Profana (planta B, "torre do sino"). Armas: Raio, Trilho. Power-up: pulo duplo.
// Corredor baixo até o portão da nave (Z), que só abre com o olho rúnico. No meio, a torre (o poço vertical do
// mapa) sobe ao campanário (X): pulo duplo no lado oeste. A alavanca (Y) abre a grade do lado leste,
// onde estão o Trilho e uma grade no piso: atirando por ela se acerta o olho rúnico preso embaixo, que abre o
// portão. Uma calha despenca ao lado do portão. Depois dele, a saída fica num patamar alto (pulo duplo).
import { dress } from './dress.mjs';
import { createMap } from './lib.mjs';

export default function catedral() {
  const m = createMap('catedral', 150, 40, { carved: true });

  // Corredor de baixo (piso na linha 33)
  m.carve(1, 25, 98, 8);
  m.spawn('start', 3, 32);
  m.torch(5, 29);
  m.weapon('lightning', 18, 32);
  m.enemy('ghoul', 14, 32).enemy('spitter', 28, 32).enemy('fallen', 34, 32).enemy('brute', 48, 32);
  m.beam(22, 30, 5).beam(40, 30, 6).spikes(44, 32, 4);
  m.item('a-lightning', 24, 29).item('health25', 42, 29);
  m.checkpoint(56, 32);
  // Torre
  m.carve(60, 2, 6, 23);
  m.shaft(60, 6, 2, 32);
  m.enemy('carcass', 63, 16, { air: true }).enemy('carcass', 62, 8, { air: true });
  m.enemy('gunner', 74, 32).enemy('sentry', 82, 32).enemy('carcass', 88, 28, { air: true });
  m.item('health25', 70, 32);
  // Portão da nave (Z): abre com o olho rúnico
  m.solid(99, 25, 1, 5).gate('nave', 99, 30, 3).torch(97, 29);
  dress(m, 1, 98, 33, 25, 1);

  // Campanário (piso na linha 8), lado oeste: pulo duplo
  m.carve(30, 2, 30, 6);
  m.powerup('doubleJump', 32, 7).lever('sino', 35, 7);
  m.item('a-lightning', 44, 7).item('health25', 48, 7);
  m.enemy('fallen', 40, 7).enemy('brute', 52, 7);
  m.chain(38, 2, 3).chain(54, 2, 3).torch(47, 4);
  // Lado leste, atrás da grade: Trilho e a grade no piso sobre a cela do olho rúnico
  m.carve(66, 2, 30, 6);
  m.solid(70, 2, 1, 3).gate('sino', 70, 5, 3);
  m.weapon('rail', 74, 7);
  m.item('a-rail', 90, 7);
  m.enemy('sentry', 84, 7);
  // Cela rasa logo embaixo da grade do piso: o olho fica a 2 tiles do piso, visível acima da barra do HUD
  m.grate(78, 8, 1, 4).carve(78, 9, 4, 2).rune('nave', 80, 10);
  m.carve(92, 8, 4, 17); // calha até o corredor
  // Parede falsa do outro lado da calha: pula-se por cima da calha direto na parede
  m.fakewall(96, 6, 1, 2).carve(97, 6, 4, 2).secret(97, 6, 4, 2).powerup('mk-lightning', 99, 7);
  m.beam(83, 5, 6);

  // Depois do portão: a saída fica num patamar alto (só com pulo duplo)
  m.carve(100, 25, 48, 8).carve(118, 18, 12, 7);
  m.checkpoint(103, 32);
  m.item('health25', 106, 32);
  m.enemy('brute', 112, 32).enemy('spitter', 124, 24).beam(113, 30, 4);
  // Patamar da saída: só com pulo duplo (já garantido depois do portão da nave)
  m.beam(118, 25, 12, { high: true }).beam(120, 21, 4, { high: true });
  m.enemy('fallen', 134, 32).enemy('gunner', 108, 32).enemy('carcass', 136, 28, { air: true });
  m.spikes(128, 32, 3).beam(127, 30, 5);
  m.beam(136, 29, 3, { high: true }); // degrau até o patamar da saída
  // Segredo: fresta no piso antes do patamar
  m.beam(139, 33, 1).carve(136, 34, 10, 2).secret(136, 34, 10, 2).powerup('mk-rail', 143, 35).powerup('hpUp2', 140, 35);
  dress(m, 100, 139, 33, 25, 2);
  m.solid(142, 27, 6, 6).torch(145, 23).exit(147, 24, 1, 3, { to: 'fosso' });
  return m.write();
}
