// Fase 9 — Canais da Maré. Magias: Agulhas de Coral (Metralhadora) e Bolhas Abissais (Lança-granadas).
// A grande eclusa debaixo da cidade: da galeria alta desce-se pelos passadiços da bacia até a água, que está baixa; a saída
// fica numa galeria do outro lado, fora de alcance. Pelo túnel do fundo chega-se à gruta das Bolhas Abissais; com elas,
// quebra-se a parede rachada do nicho da alavanca, no fundo da bacia (mergulho longo: há respiradouros no caminho). A
// alavanca enche a eclusa, e a água leva até a galeria da saída.
import { createMap } from './lib.mjs';

export default function canais() {
  const m = createMap('canais', 128, 44, { carved: true });

  // Galeria de cima, a oeste (piso na linha 10), com um canal lateral atravessado por uma ponte
  m.carve(1, 3, 33, 7);
  m.spawn('start', 3, 9);
  m.weapon('mg', 11, 9);
  m.carve(14, 10, 5, 4).water(14, 11, 5, 3).beam(14, 10, 5);
  m.item('a-mg', 16, 13).item('health25', 29, 9);
  m.enemy('drowned', 21, 9).enemy('barnacle', 26, 9);

  // Bacia da eclusa: água baixa (linha 27) que sobe até a linha 11 com a alavanca
  m.carve(34, 3, 44, 37);
  m.water(34, 27, 44, 13, { id: 'eclusa', to: 11 });
  // Lintéis e soleiras das duas comportas
  m.solid(47, 3, 3, 4).solid(47, 36, 3, 4).solid(63, 3, 3, 3).solid(63, 37, 3, 3);
  // Passadiços do lado oeste: escada da galeria até a água
  m.beam(38, 13, 4).beam(34, 16, 4).beam(38, 19, 5).beam(34, 22, 4).beam(38, 25, 4);
  m.item('health25', 35, 21);
  m.vent(54, 39).vent(69, 39);
  m.enemy('jelly', 44, 31, { air: true }).enemy('jelly', 58, 34, { air: true }).enemy('eel', 42, 39).enemy('eel', 73, 39).enemy('angler', 60, 39);
  // Nicho da alavanca, atrás de parede rachada
  m.carve(78, 34, 5, 6).cracked(78, 34, 1, 6);
  m.lever('eclusa', 81, 39);
  // Câmara alta na parede leste: só nadando, com a eclusa cheia (Mk II das Agulhas)
  m.carve(78, 15, 5, 2).secret(78, 15, 5, 2).powerup('mkm-mg', 81, 16);
  // Câmara sob o fundo da bacia, por uma viga (Patente I)
  m.carve(66, 41, 7, 2).beam(68, 40, 2).water(66, 41, 7, 2).secret(66, 41, 7, 2).powerup('abyss1', 71, 42);

  // Túnel do fundo e a gruta das Bolhas Abissais (bolsão de ar em cima da água)
  m.carve(31, 36, 3, 4);
  m.carve(5, 28, 26, 12);
  m.solid(5, 33, 9, 7).solid(14, 35, 2, 5);
  m.water(14, 33, 20, 7);
  m.checkpoint(7, 32);
  m.weapon('grenade', 10, 32);
  m.item('a-grenade', 12, 32);
  m.enemy('drowned', 18, 39).enemy('crab', 25, 39);
  // Câmara no teto da gruta (tanque de vida)
  m.beam(16, 32, 4).beam(21, 30, 3).carve(19, 25, 8, 2).beam(20, 27, 4).secret(19, 25, 8, 2).powerup('hpUp6', 25, 26);

  // Galeria da saída, a leste (piso na linha 11: a eclusa cheia chega rente a ela)
  m.carve(78, 5, 49, 6);
  m.checkpoint(84, 10);
  m.item('a-mg', 88, 10).item('health25', 113, 10);
  m.carve(92, 11, 5, 4).water(92, 12, 5, 3).beam(92, 11, 5);
  m.enemy('banshee', 101, 7, { air: true }).enemy('drowned', 106, 10).enemy('barnacle', 111, 10).enemy('crab', 118, 10);
  // Câmara no teto da galeria: Mk II das Bolhas Abissais
  m.solid(102, 5, 8, 1).carve(102, 3, 8, 2).beam(104, 5, 2).beam(103, 8, 4).secret(102, 3, 8, 2).powerup('mkm-grenade', 108, 4);
  m.exit(126, 8, 1, 3, { to: 'mercado' });
  return m.write();
}
