// Fase 10 — Mercado Submerso. Magias: Enguia (Raio) e Arpão de Corrente (Trilho).
// A galeria dos mercadores está alagada até a calçada, e a única passagem para leste é a rua dos peixeiros, um túnel
// inundado comprido demais para o fôlego. Sobe-se pelos toldos e pelas sacadas até o passadiço de cima e volta-se por ele
// à sala do relógio, em cima da entrada, onde a alavanca abre o ralo: a galeria e a rua ficam a pé seco (quase) até o
// salão dos arpoadores, de onde se sai pelo alto.
import { createMap } from './lib.mjs';

export default function mercado() {
  const m = createMap('mercado', 132, 38, { carved: true });

  // Vestíbulo (piso na linha 18), debaixo da sala do relógio
  m.carve(1, 12, 13, 6);
  m.spawn('start', 3, 17);
  m.checkpoint(7, 17);

  // Galeria dos mercadores: patamares que descem até o piso (linha 30), alagada até a linha 19; o ralo baixa até a 28
  m.carve(14, 1, 46, 29);
  m.solid(14, 21, 6, 9).solid(20, 24, 6, 6).solid(26, 27, 6, 3);
  m.water(14, 19, 46, 11, { id: 'ralo', to: 28 });
  m.vent(41, 29);
  // Primeiro andar: toldo da entrada, sacada do oeste, teto do quiosque (com a Enguia), sacada do meio e a subida a leste
  m.beam(15, 16, 4).beam(21, 14, 7).beam(31, 17, 8).beam(41, 14, 7).beam(48, 12, 6).beam(54, 9, 6);
  m.weapon('lightning', 35, 16);
  m.item('a-lightning', 26, 13).item('health25', 51, 11);
  m.enemy('barnacle', 24, 13).enemy('drowned', 44, 13).enemy('banshee', 37, 9, { air: true });
  m.enemy('jelly', 34, 23, { air: true }).enemy('jelly', 52, 22, { air: true }).enemy('eel', 45, 29).enemy('crab', 55, 29);
  // Passadiço de cima, de volta para oeste
  m.beam(47, 6, 7).beam(34, 6, 9, { high: true }).beam(18, 6, 12, { high: true }); // chega-se de lado, de vão em vão
  m.enemy('drowned', 38, 5).enemy('barnacle', 22, 5);
  m.item('a-lightning', 48, 5);
  // Debaixo do piso, por um alçapão, sempre alagada: Mk II da Enguia
  m.carve(47, 30, 2, 1).carve(43, 31, 8, 2).beam(47, 30, 2).water(43, 31, 8, 2).secret(43, 31, 8, 2).powerup('mkm-lightning', 44, 32);

  // Sala do relógio (piso na linha 6), com a alavanca do ralo; parede falsa no fundo (tanque de vida)
  m.carve(5, 1, 9, 5);
  m.lever('ralo', 7, 5);
  m.fakewall(4, 4, 1, 2).carve(1, 4, 3, 2).secret(1, 4, 3, 2).powerup('hpUp7', 2, 5);

  // Rua dos peixeiros: 48 tiles debaixo d'água, longe demais para o fôlego até o ralo abrir; o largo no meio é mais alto
  m.carve(60, 21, 48, 8).carve(80, 19, 10, 2);
  m.water(60, 21, 20, 8, { id: 'ralo', to: 28 }).water(80, 19, 10, 10, { id: 'ralo', to: 28 }).water(90, 21, 18, 8, { id: 'ralo', to: 28 });
  // A água entra por ela com força e só sossega com o ralo aberto
  m.current(60, 21, 5, 8, { vx: -560, until: 'ralo' }).current(65, 21, 42, 8, { vx: -1000, until: 'ralo' }).current(80, 19, 10, 2, { vx: -1000, until: 'ralo' });
  m.enemy('eel', 68, 28).enemy('jelly', 75, 24, { air: true }).enemy('crab', 83, 28).enemy('drowned', 90, 28).enemy('eel', 95, 28);
  m.item('health25', 86, 28);

  // Salão dos arpoadores (piso na linha 28)
  m.carve(108, 6, 22, 22);
  m.checkpoint(110, 27);
  m.weapon('rail', 115, 27);
  m.item('a-rail', 117, 27).item('health25', 127, 27);
  m.enemy('angler', 125, 27).enemy('banshee', 120, 13, { air: true });
  // Andaimes até a porta do alto
  m.beam(118, 25, 5).beam(111, 22, 5).beam(118, 19, 5).beam(110, 16, 6).beam(118, 14, 4);
  m.solid(123, 12, 7, 2);
  m.enemy('barnacle', 124, 11);
  m.exit(129, 9, 1, 3, { to: 'farol' });
  // Câmara sob o piso: Mk II do Arpão de Corrente
  m.carve(116, 29, 8, 2).beam(122, 28, 2).secret(116, 29, 8, 2).powerup('mkm-rail', 117, 30);
  return m.write();
}
