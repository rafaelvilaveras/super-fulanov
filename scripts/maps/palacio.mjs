// Fase 13 — Palácio Inundado. Magia: Vórtice (Desintegrador).
// Salão nobre seco, com a porta do trono trancada (chave de pérola). Pelo alçapão do salão desce-se à cripta
// alagada: longa, com respiradouros entre os pilares e uma corrente que empurra para longe do cofre. O cofre da
// chave fica atrás de uma parede de coral, aberta com a investida debaixo d'água.
import { createMap } from './lib.mjs';

export default function palacio() {
  const m = createMap('palacio', 120, 42, { carved: true });

  // Salão nobre (piso na linha 15)
  m.carve(1, 4, 99, 11);
  m.spawn('start', 3, 14);
  m.checkpoint(6, 14);
  m.torch(4, 10).torch(22, 10).torch(44, 10).torch(70, 10).torch(92, 10);
  m.enemy('drowned', 16, 14).enemy('crab', 40, 14).enemy('banshee', 52, 7, { air: true }).enemy('barnacle', 78, 14).enemy('angler', 88, 14);
  m.solid(46, 13, 6, 2);
  m.weapon('disintegrator', 48, 12);
  m.item('health25', 26, 14).item('a-rocket', 74, 14).item('a-plasma', 84, 14);
  m.alcove(12, 14).alcove(36, 14).alcove(62, 14);
  // Patente III: câmara no teto do salão, pelas vigas
  m.beam(61, 12, 4).beam(64, 9, 4).beam(61, 6, 4).carve(60, 1, 6, 2).beam(62, 3, 2).secret(60, 1, 6, 2).powerup('abyss3', 64, 2);

  // Cripta alagada (x 10 a 89, linhas 19 a 36), água da linha 21 para baixo
  m.carve(10, 19, 80, 18);
  m.water(10, 21, 80, 16);
  // Alçapão do salão (vigas: desce-se com baixo + pulo; volta-se saltando da superfície)
  m.carve(30, 15, 3, 4).beam(30, 15, 3).beam(30, 17, 3).beam(30, 19, 3);
  m.vent(25, 36).vent(50, 36).vent(72, 36);
  // Pilares caídos
  m.solid(38, 27, 2, 10).solid(58, 23, 2, 9).solid(66, 30, 3, 7);
  m.current(60, 27, 6, 10, { vx: -480 });
  m.enemy('eel', 20, 36).enemy('jelly', 34, 25, { air: true }).enemy('crab', 46, 36).enemy('angler', 62, 36).enemy('eel', 76, 36).enemy('jelly', 70, 24, { air: true }).enemy('drowned', 54, 36);
  m.item('health25', 44, 36).item('a-plasma', 67, 29);
  // Cofre da chave: teto de pedra e parede de coral
  m.solid(84, 19, 6, 8).coral(84, 27, 2, 10);
  m.key('perola', 88, 36);
  m.vent(86, 36);
  // Tanque de vida: parede falsa no fundo oeste da cripta
  m.fakewall(9, 33, 1, 2).carve(6, 33, 3, 2).water(6, 33, 4, 2).secret(6, 33, 3, 2).powerup('hpUp10', 7, 34);

  // Porta do trono e a sala do trono
  m.solid(100, 4, 1, 8).gate('trono', 100, 12, 3, { key: 'perola' });
  m.carve(101, 4, 18, 11);
  m.checkpoint(103, 14);
  m.enemy('crab', 110, 14);
  m.torch(106, 10).torch(116, 10);
  // Câmara sob o piso do trono: Mk II do Vórtice
  m.carve(106, 16, 8, 2).beam(108, 15, 2).secret(106, 16, 8, 2).powerup('mkm-disintegrator', 112, 17);
  m.exit(118, 12, 1, 3, { to: 'fenda' });
  return m.write();
}
