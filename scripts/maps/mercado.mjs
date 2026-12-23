// Fase 10 — Mercado Submerso. Magias: Enguia (Raio) e Arpão de Corrente (Trilho).
// O salão do mercado está meio alagado; o caminho para leste é um túnel inundado comprido demais para o fôlego.
// Sobe-se pelas barracas até a galeria do alto, onde a alavanca abre o ralo: a água do salão e do túnel baixa
// e o túnel vira passagem a pé até o cais do Arpão.
import { createMap } from './lib.mjs';

export default function mercado() {
  const m = createMap('mercado', 124, 34, { carved: true });

  // Salão (piso na linha 28), alagado até a linha 18; o ralo baixa a água até a linha 26
  m.carve(4, 5, 48, 23);
  m.water(4, 18, 48, 10, { id: 'ralo', to: 26 });
  m.solid(4, 17, 8, 11); // calçada da entrada
  m.spawn('start', 6, 16);
  m.checkpoint(9, 16);
  m.torch(5, 13);
  // Barracas (vigas) até a galeria
  m.beam(12, 16, 5).beam(18, 13, 5).beam(12, 10, 5).beam(17, 7, 5);
  m.beam(30, 16, 6).beam(38, 16, 6).beam(33, 13, 5);
  m.weapon('lightning', 20, 12);
  m.item('a-lightning', 32, 15).item('health25', 40, 15);
  m.enemy('drowned', 30, 15).enemy('barnacle', 19, 6).enemy('jelly', 28, 22, { air: true }).enemy('eel', 24, 27).enemy('crab', 44, 27).enemy('banshee', 38, 8, { air: true });
  m.chain(26, 5, 4).chain(46, 5, 5);
  // Buraco no piso, sempre alagado: Mk II da Enguia
  m.carve(30, 28, 6, 2).beam(32, 28, 2).water(30, 28, 6, 2).secret(30, 28, 6, 2).powerup('mkm-lightning', 34, 29);

  // Galeria do alto (piso na linha 4) com a alavanca do ralo
  m.carve(10, 1, 38, 3);
  m.beam(17, 4, 4);
  m.enemy('barnacle', 30, 3).enemy('drowned', 38, 3);
  m.item('a-lightning', 26, 3);
  m.lever('ralo', 45, 3);
  m.torch(42, 1);
  // Parede falsa no fim da galeria (tanque de vida)
  m.fakewall(9, 2, 1, 2).carve(6, 2, 3, 2).secret(6, 2, 3, 2).powerup('hpUp7', 7, 3);

  // Túnel inundado (48 tiles: longo demais para o fôlego até o ralo abrir)
  m.carve(52, 20, 48, 8);
  m.water(52, 20, 48, 8, { id: 'ralo', to: 26 });
  m.enemy('eel', 62, 27).enemy('jelly', 72, 23, { air: true }).enemy('eel', 84, 27).enemy('crab', 88, 27);
  m.item('health25', 76, 27);

  // Cais leste (piso na linha 28)
  m.carve(100, 8, 22, 20);
  m.checkpoint(102, 27);
  m.weapon('rail', 106, 27);
  m.item('a-rail', 109, 27).item('health25', 116, 27);
  m.enemy('angler', 119, 27).enemy('banshee', 114, 12, { air: true });
  m.beam(104, 25, 5).beam(110, 22, 5).beam(116, 19, 5);
  m.torch(101, 23).torch(120, 23);
  // Câmara sob o piso: Mk II do Arpão de Corrente
  m.carve(110, 29, 8, 2).beam(116, 28, 2).secret(110, 29, 8, 2).powerup('mkm-rail', 111, 30);
  m.exit(121, 25, 1, 3, { to: 'farol' });
  return m.write();
}
