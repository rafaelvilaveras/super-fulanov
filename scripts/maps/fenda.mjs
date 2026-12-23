// Fase 14 — Fenda Abissal. Sem magia nova: a descida até a Mãe das Marés e a volta para a luz.
// O terraço do palácio acaba num abismo que engole o mar. Cai-se na água lá embaixo e mergulha-se até o fundo da fenda, onde
// começa o jardim abissal; dele se sobe por um poço para uma bolsa de ar com o altar. Depois dela, a gruta das colunas, onde
// a Mãe dorme: o portão de trás fecha, e o da frente só abre com a morte dela. Um sifão e uma corrente levam de volta à
// superfície, já com o dia nascendo.
import { createMap } from './lib.mjs';

export default function fenda() {
  const m = createMap('fenda', 128, 48, { carved: true });

  // ---------- beira: o que sobrou do terraço (piso na linha 14), a céu aberto ----------
  m.carve(1, 1, 35, 13);
  m.spawn('start', 3, 13);

  // ---------- fenda (colunas 18 a 35): seca até a linha 21, água da 22 até o fundo (piso na 45) ----------
  m.carve(18, 14, 18, 31);
  m.water(0, 22, 46, 26);
  m.solid(32, 19, 4, 2).solid(18, 27, 5, 1).solid(30, 31, 6, 2).solid(18, 36, 6, 2).solid(28, 40, 3, 1);
  m.enemy('banshee', 27, 15, { air: true }).enemy('barnacle', 34, 18);
  m.enemy('jelly', 27, 27, { air: true }).enemy('eel', 34, 30).enemy('jelly', 25, 34, { air: true }).enemy('angler', 27, 44);
  m.item('a-rocket', 20, 26).item('health25', 32, 30);
  m.vent(20, 35).vent(33, 44);
  // Atrás da rocha, à esquerda: o que o palácio perdeu no abismo
  m.fakewall(17, 34, 1, 2).carve(9, 32, 8, 4).secret(9, 32, 8, 4).item('health50', 11, 35);

  // ---------- jardim abissal: túnel alagado no fundo ----------
  m.carve(36, 38, 8, 7).carve(44, 40, 9, 5).carve(39, 36, 4, 2);
  m.solid(38, 44, 3, 1);
  m.enemy('crab', 42, 44).enemy('drowned', 46, 44);
  m.item('a-plasma', 39, 43);
  m.vent(49, 44);

  // ---------- bolsa de ar com o altar (piso na linha 37) e o poço que sobe até ela ----------
  m.carve(46, 30, 15, 7).carve(49, 28, 9, 2).carve(48, 37, 4, 3);
  m.water(46, 37, 15, 11);
  m.item('a-dshotgun', 53, 36).item('a-rail', 54, 36).item('a-grenade', 55, 36).item('health50', 59, 36);
  m.checkpoint(57, 36);

  // ---------- gruta das colunas (37 x 19, piso na linha 39), com um espelho d'água de meio tile no piso ----------
  m.gate('entrada', 61, 34, 3, { boss: 'entry' }).gate('saida', 99, 34, 3, { boss: 'exit' });
  m.carve(62, 20, 37, 19).carve(69, 18, 23, 2).carve(76, 16, 9, 2);
  m.solid(62, 37, 3, 2).solid(96, 37, 3, 2);
  m.bossArena(65, 20, 31, 19);
  m.water(61, 38.5, 39, 9.5);
  // Prateleiras de coral em arco: baixas nas pontas, alta no meio, com o vão livre embaixo dela
  m.beam(67, 34, 4).beam(90, 34, 4).beam(73, 31, 4).beam(84, 31, 4).beam(78, 28, 5);
  m.enemy('tidemother', 81, 38);

  // ---------- depois da luta: sifão, corrente e a praia ----------
  // A parede da coluna 108 separa a sala seca do poço cheio: só se passa por baixo
  m.carve(100, 31, 8, 6).carve(104, 37, 4, 8).carve(108, 40, 7, 5);
  m.water(100, 37, 8, 11);
  m.carve(109, 1, 18, 13).carve(109, 14, 6, 26);
  m.water(108, 15, 20, 33);
  m.current(110, 15, 4, 28, { vy: -620 });
  m.item('health50', 102, 36);
  m.exit(126, 11, 1, 3);
  return m.write();
}
