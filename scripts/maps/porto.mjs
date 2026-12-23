// Fase 8 — Porto Naufragado (Ato 2, Cidade afogada). Magias: Chicote de Maré (Serra) e Leque de Gelo (Escopeta).
// Enseada aberta numa noite de tempestade: cais, píeres e um navio naufragado com a popa fora d'água. No porão dele está a
// investida (mergulho curto, com um respiradouro). A torre da barra tem uma muralha de coral que só a investida abre; do
// outro lado, o vendaval empurra de volta (investida ou mergulho por baixo) até o cais de dentro.
import { createMap } from './lib.mjs';

export default function porto() {
  const m = createMap('porto', 140, 36, { carved: true });
  m.carve(1, 1, 138, 33);
  // Mar: superfície na linha 22, fundo na 34
  m.water(1, 22, 138, 12);

  // Cais de chegada (piso na linha 21), debaixo do balanço de um sobrado
  m.solid(1, 21, 23, 13).solid(1, 1, 14, 14);
  m.spawn('start', 3, 20);
  m.weapon('shotgun', 10, 20);
  m.item('a-shotgun', 18, 20);
  m.enemy('drowned', 21, 20);
  // Segredo no sótão do sobrado: sobe-se pelas vigas até o alçapão (Mk II do Leque de Gelo)
  m.beam(14, 18, 4).beam(8, 17, 4);
  m.carve(3, 10, 9, 3).carve(9, 13, 2, 2).beam(9, 14, 2);
  m.secret(3, 10, 9, 3).powerup('mkm-shotgun', 4, 12);

  // Píeres sobre o primeiro trecho de mar
  m.beam(24, 21, 6).beam(32, 21, 4);
  m.enemy('barnacle', 27, 20).enemy('jelly', 31, 26, { air: true });
  m.solid(28, 32, 4, 2).solid(33, 33, 3, 1); // pedras no fundo

  // Navio naufragado: proa no fundo, convés à flor d'água e o castelo de popa de fora
  m.solid(37, 25, 21, 9).solid(44, 23, 14, 2).solid(50, 19, 8, 4);
  m.beam(38, 21, 5).beam(47, 21, 3);
  m.enemy('crab', 47, 22);
  // Camarote alagado até o joelho
  m.carve(51, 20, 6, 3).carve(50, 21, 1, 2).item('health25', 54, 22);
  // Porão: entra-se pelo rombo do convés; no fundo, a investida e um respiradouro
  m.carve(40, 27, 14, 5).carve(45, 23, 2, 4);
  m.vent(41, 31).enemy('eel', 47, 31).powerup('dash', 51, 31);
  // Parede falsa na popa: Mk II do Chicote de Maré
  m.fakewall(54, 30, 1, 2).carve(55, 30, 2, 2).secret(55, 30, 2, 2).powerup('mkm-saw', 56, 31);

  // Ilhota da capela
  m.solid(60, 21, 13, 13);
  m.checkpoint(64, 20);
  m.item('health25', 70, 20);
  // Torre da barra: a passagem está tomada pelo coral
  m.solid(73, 13, 6, 21).carve(73, 17, 6, 4).coral(75, 17, 2, 4);

  // Porto de dentro
  m.solid(79, 21, 8, 13);
  m.checkpoint(82, 20);
  m.item('a-shotgun', 85, 20);
  m.beam(87, 21, 5).beam(94, 21, 6).beam(102, 21, 4);
  m.current(92, 12, 6, 9, { vx: -520 });
  m.enemy('jelly', 92, 27, { air: true }).enemy('banshee', 97, 17, { air: true }).enemy('eel', 105, 33);
  m.solid(96, 32, 5, 2).solid(98, 31, 2, 1);

  // Cais de dentro e a boca dos canais
  m.solid(108, 21, 31, 13).solid(120, 20, 19, 1).solid(121, 19, 18, 1);
  m.checkpoint(112, 20);
  m.item('health25', 116, 20);
  m.enemy('barnacle', 127, 18).enemy('crab', 131, 18).enemy('drowned', 135, 18);
  // Balcão do armazém
  m.solid(122, 1, 17, 11).beam(119, 17, 3).beam(123, 15, 5).item('a-shotgun', 126, 14);
  m.exit(138, 16, 1, 3, { to: 'canais' });
  return m.write();
}
