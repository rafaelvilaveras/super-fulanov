// Fase 9 — Canais da Maré. Magias: Agulhas de Coral (Metralhadora) e Bolhas Abissais (Lança-granadas).
// Uma eclusa: da rua alta cai-se na bacia, com a água baixa; a saída fica numa rua alta do outro lado, fora de
// alcance. Pelo túnel do fundo chega-se à gruta das Bolhas Abissais; com elas, quebra-se a parede rachada do nicho
// da alavanca, no fundo da bacia (mergulho longo: há um respiradouro no meio). A alavanca enche a eclusa e a
// água leva até a rua da saída.
import { createMap } from './lib.mjs';

export default function canais() {
  const m = createMap('canais', 110, 40, { carved: true });

  // Rua de cima, a oeste (piso na linha 8)
  m.carve(1, 3, 30, 5);
  m.spawn('start', 3, 7);
  m.checkpoint(6, 7);
  m.torch(4, 4).torch(22, 4);
  m.weapon('mg', 12, 7);
  m.item('a-mg', 16, 7).item('health25', 24, 7);
  m.enemy('drowned', 20, 7).enemy('barnacle', 27, 7);

  // Bacia da eclusa: água baixa (linha 24) que sobe até a linha 9 com a alavanca
  m.carve(31, 3, 40, 33);
  m.water(31, 24, 44, 12, { id: 'eclusa', to: 9 });
  m.vent(50, 35);
  m.enemy('jelly', 45, 28, { air: true }).enemy('jelly', 60, 31, { air: true }).enemy('eel', 40, 35).enemy('eel', 64, 35).enemy('angler', 55, 35);
  m.chain(40, 3, 6).chain(60, 3, 8);
  m.solid(46, 33, 3, 3);
  // Nicho da alavanca, atrás de parede rachada
  m.carve(71, 29, 4, 7).cracked(71, 29, 1, 7);
  m.lever('eclusa', 73, 35);
  // Câmara alta na parede leste: só nadando, com a eclusa cheia (Mk II das Agulhas)
  m.carve(71, 12, 4, 2).secret(71, 12, 4, 2).powerup('mkm-mg', 73, 13);
  // Câmara sob o fundo da bacia, por uma viga (Patente I)
  m.carve(66, 37, 6, 2).beam(68, 36, 2).water(66, 37, 6, 2).secret(66, 37, 6, 2).powerup('abyss1', 70, 38);

  // Túnel do fundo e a gruta das Bolhas Abissais (bolsão de ar em cima da água)
  m.carve(30, 32, 1, 4);
  m.carve(6, 27, 24, 9);
  m.solid(6, 30, 9, 6);
  m.water(15, 30, 16, 6);
  m.checkpoint(8, 29);
  m.weapon('grenade', 11, 29);
  m.item('a-grenade', 13, 29);
  m.enemy('drowned', 15, 35).enemy('crab', 22, 35);
  m.torch(7, 28);
  // Câmara no teto da gruta (tanque de vida)
  m.beam(16, 29, 4).carve(18, 24, 7, 2).beam(19, 26, 4).secret(18, 24, 7, 2).powerup('hpUp6', 23, 25);

  // Rua da saída, a leste (piso na linha 9: a eclusa cheia chega rente a ela)
  m.carve(71, 4, 38, 5);
  m.checkpoint(78, 8);
  m.item('a-mg', 82, 8).item('health25', 100, 8);
  m.enemy('banshee', 92, 5, { air: true }).enemy('drowned', 95, 8).enemy('barnacle', 103, 8);
  m.torch(76, 5).torch(98, 5);
  // Câmara no teto da rua: Mk II das Bolhas Abissais
  m.carve(90, 1, 6, 2).beam(92, 3, 2).beam(91, 6, 4).secret(90, 1, 6, 2).powerup('mkm-grenade', 94, 2);
  m.exit(108, 6, 1, 3, { to: 'mercado' });
  return m.write();
}
