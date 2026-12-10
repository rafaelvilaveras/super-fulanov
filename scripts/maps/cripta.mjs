// Fase 1 — Cripta dos Esquecidos (planta A, "queda no ossuário"). Armas: Serra (início), Escopeta.
// Bloqueio: o corredor de cima leva ao portão de ferro trancado (Z). Antes dele, um buraco sem volta derruba
// no ossuário (X), que corre para oeste até a chave. A alavanca (Y) ao lado da chave abre a grade do poço
// de atalho, que sobe direto ao salão do início; dali se volta ao portão.
import { dress } from './dress.mjs';
import { createMap } from './lib.mjs';

export default function cripta() {
  const m = createMap('cripta', 150, 34, { carved: true });

  // Salão e corredor de cima (piso na linha 13)
  m.carve(5, 4, 94, 9);
  m.spawn('start', 7, 12);
  m.torch(8, 9).alcove(10, 12).chain(12, 4, 3);
  m.weapon('shotgun', 13, 12); // Escopeta logo no começo, antes da primeira larva
  m.enemy('larva', 18, 12).enemy('larva', 30, 12).enemy('ghoul', 38, 12);
  m.beam(27, 10, 5).beam(40, 10, 6);
  m.item('health25', 42, 9);
  m.checkpoint(46, 12);
  m.spikes(53, 12, 4).beam(52, 10, 6);
  m.enemy('ghoul', 62, 12).enemy('carcass', 66, 7, { air: true });
  // Buraco sem volta para o ossuário
  m.carve(70, 13, 3, 9);
  m.skull(69, 12).blood(73, 12);
  m.enemy('gunner', 84, 12).beam(80, 10, 4);
  m.item('health25', 81, 9);
  // Portão de ferro (Z)
  m.solid(99, 4, 1, 6).gate('cripta', 99, 10, 3, { key: 'ferro' }).torch(97, 9);
  dress(m, 5, 98, 13, 4, 1);

  // Ossuário (piso na linha 29), correndo para oeste
  m.carve(1, 22, 93, 7);
  m.checkpoint(66, 28);
  m.enemy('ghoul', 58, 28).enemy('gunner', 48, 28).enemy('larva', 40, 28).enemy('larva', 34, 28).enemy('carcass', 26, 25, { air: true });
  m.item('a-shotgun', 52, 28).item('a-shotgun', 45, 25).item('health25', 21, 25);
  m.beam(44, 26, 5).beam(20, 26, 6).spikes(28, 28, 3).beam(27, 26, 5);
  m.enemy('ghoul', 16, 28);
  m.key('ferro', 8, 28);
  dress(m, 4, 93, 29, 22, 3);
  // Segredo: fresta no piso leva a uma cripta escondida com um tanque de vida
  m.beam(31, 29, 1).carve(26, 30, 11, 2); // viga no piso: agachar + pulo desce
  m.secret(26, 30, 11, 2).powerup('mk-pistol', 34, 31);

  // Poço de atalho (oeste): alavanca embaixo, grade no topo dando no salão. O jump pad lança direto
  // ao topo; os degraus são a volta a pé. O último fica rente ao piso do salão: sai-se pelo portão andando.
  m.carve(1, 4, 3, 18);
  m.lever('atalho', 3, 28);
  m.jumppad(1, 28, 2, { vy: -1400 });
  m.beam(1, 26, 3).beam(1, 23, 3).beam(1, 20, 3).beam(1, 17, 3).beam(1, 15, 3).beam(1, 13, 3);
  m.torch(2, 10);
  m.solid(4, 4, 1, 6).gate('atalho', 4, 10, 3);

  // Depois do portão: descida até a saída
  m.carve(100, 4, 48, 9).carve(116, 13, 32, 6);
  m.checkpoint(103, 12);
  m.item('a-shotgun', 106, 12);
  m.enemy('ghoul', 110, 12).enemy('gunner', 114, 12);
  m.enemy('carcass', 125, 15, { air: true }).enemy('ghoul', 132, 18).enemy('larva', 138, 18);
  m.spikes(128, 18, 3).beam(127, 16, 5);
  m.carve(119, 1, 8, 2).beam(113, 10, 3).beam(116, 8, 2).beam(118, 6, 3).beam(121, 3, 3);
  m.secret(119, 1, 8, 2).powerup('mk-shotgun', 125, 2);
  dress(m, 100, 147, 19, 13, 2);
  m.item('health25', 142, 18);
  m.torch(145, 15).exit(147, 16, 1, 3, { to: 'masmorras' });
  return m.write();
}
