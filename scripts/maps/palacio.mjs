// Fase 13 — Palácio Inundado. Magia: Vórtice (Desintegrador).
// Do vestíbulo sobe-se a escadaria até o salão de baile, seco, com a porta do trono trancada (chave de pérola). O lustre
// grande caiu e furou o piso: por ali desce-se à galeria alagada das estátuas. A oeste dela, o jardim de inverno (tanque
// de vida); a leste, o corredor do sorvedouro, cuja corrente empurra para longe do cofre real. A parede de coral do cofre
// só cede à investida; dentro ainda há ar. Na volta, a corrente ajuda.
import { createMap } from './lib.mjs';

export default function palacio() {
  const m = createMap('palacio', 128, 46, { carved: true });

  // Vestíbulo (piso na linha 18) e a escadaria nobre, que sobe até o salão
  m.carve(1, 9, 18, 9);
  m.spawn('start', 3, 17);
  m.checkpoint(7, 17);
  m.item('health25', 14, 17);
  m.carve(19, 4, 13, 14);
  m.solid(21, 17, 11, 1).solid(24, 16, 8, 1).solid(27, 15, 5, 1).solid(30, 14, 2, 1);

  // Salão de baile (piso na linha 14), com sacadas dos dois lados e os lustres que ainda aguentam
  m.carve(32, 4, 57, 10);
  m.enemy('drowned', 38, 13).enemy('banshee', 60, 6, { air: true }).enemy('crab', 54, 13).enemy('barnacle', 75, 13).enemy('angler', 81, 13);
  m.beam(33, 11, 5).beam(40, 8, 5).beam(47, 6, 4);
  m.beam(83, 11, 5).beam(76, 8, 5);
  m.item('a-rocket', 85, 10).item('health25', 35, 10).item('a-plasma', 78, 7);
  // Estrado dos músicos, com o Vórtice
  m.solid(61, 13, 10, 1).solid(63, 12, 6, 1);
  m.weapon('disintegrator', 66, 11);
  // Patente III: câmara no teto do salão, pelo lustre mais alto
  m.carve(49, 1, 7, 2).beam(51, 3, 2).secret(49, 1, 7, 2).powerup('abyss3', 54, 2);

  // Buraco que o lustre abriu, e a galeria das estátuas (piso na linha 35), água da linha 22 para baixo
  m.carve(36, 20, 28, 15).carve(44, 14, 4, 6).beam(44, 20, 4).beam(46, 17, 2);
  // A água vai até o fundo do mapa (a rocha embaixo dela também fica azul) e já inclui o esconderijo do jardim
  m.water(0, 22, 83, 24);
  m.solid(43, 34, 6, 1).solid(56, 32, 4, 3);
  m.vent(40, 34).vent(53, 34);
  m.enemy('eel', 51, 34).enemy('jelly', 58, 25, { air: true }).enemy('drowned', 62, 34);
  m.item('a-plasma', 57, 31);

  // Jardim de inverno, a oeste: mais fundo, com o piso em socalcos
  m.carve(32, 30, 4, 5).carve(9, 23, 23, 19);
  m.solid(28, 35, 4, 7).solid(22, 38, 6, 4).solid(9, 39, 5, 3);
  m.vent(25, 37).vent(17, 41);
  m.enemy('jelly', 26, 27, { air: true }).enemy('crab', 19, 41).enemy('eel', 30, 34).enemy('jelly', 14, 30, { air: true });
  m.item('health25', 11, 38);
  // Tanque de vida: parede falsa no fundo oeste
  m.fakewall(8, 37, 1, 2).carve(4, 37, 4, 2).secret(4, 37, 4, 2).powerup('hpUp10', 5, 38);

  // Corredor do sorvedouro, a leste, e o cofre real atrás do coral
  m.carve(64, 30, 19, 5);
  m.current(67, 30, 11, 5, { vx: -460 });
  m.vent(65, 34).vent(80, 34);
  m.enemy('angler', 79, 34);
  m.coral(83, 31, 2, 4);
  m.carve(85, 24, 14, 11);
  m.water(83, 30, 16, 16);
  m.solid(90, 29, 9, 6).solid(92, 28, 5, 1);
  m.key('perola', 94, 27);
  m.item('a-grenade', 97, 28);

  // Antecâmara, a porta do trono e a sala do trono
  m.carve(89, 7, 10, 7);
  m.solid(99, 3, 1, 8).gate('trono', 99, 11, 3, { key: 'perola' });
  m.carve(100, 3, 27, 11);
  m.checkpoint(103, 13);
  m.solid(114, 13, 11, 1).solid(116, 12, 7, 1);
  m.enemy('crab', 119, 11).enemy('banshee', 121, 6, { air: true });
  m.item('a-mg', 109, 13);
  // Câmara sob o estrado do trono: Mk II do Vórtice
  m.carve(106, 16, 9, 2).carve(110, 14, 2, 2).beam(110, 14, 2).secret(106, 16, 9, 2).powerup('mkm-disintegrator', 113, 17);
  m.exit(126, 11, 1, 3, { to: 'fenda' });
  return m.write();
}
