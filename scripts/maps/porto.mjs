// Fase 8 — Porto Naufragado (Ato 2, Cidade afogada). Magias: Chicote de Maré (Serra) e Leque de Gelo (Escopeta).
// Enseada aberta: cais de pedra e píeres de tábua sobre o mar. No fundo, um navio afundado guarda a investida
// (mergulho curto, com respiradouro no porão). A parede do quebra-mar tem uma brecha de coral que só a investida
// abre; do outro lado, a corrente do canal empurra de volta (investida ou mergulho por baixo).
import { createMap } from './lib.mjs';

export default function porto() {
  const m = createMap('porto', 130, 36, { carved: true });
  m.carve(1, 4, 128, 30);
  // Mar: superfície na linha 22, fundo na 34
  m.water(1, 22, 128, 12);

  // Cais da esquerda (topo na linha 21)
  m.solid(1, 21, 22, 13);
  m.spawn('start', 3, 20);
  m.torch(4, 17).torch(18, 17);
  m.weapon('shotgun', 12, 20);
  m.item('a-shotgun', 19, 20);
  m.enemy('drowned', 16, 20);
  // Segredo no teto do cais: sobe pelas vigas (Mk II do Leque de Gelo)
  m.solid(1, 4, 22, 5).carve(5, 6, 8, 2).beam(7, 8, 3).secret(5, 6, 8, 2).powerup('mkm-shotgun', 6, 7);
  m.beam(10, 18, 4).beam(6, 15, 4).beam(10, 12, 4).beam(6, 10, 4);

  // Píeres sobre o primeiro trecho de mar
  m.beam(23, 21, 6).beam(31, 21, 4).beam(42, 21, 4).beam(50, 21, 6);
  m.enemy('jelly', 28, 25, { air: true }).enemy('barnacle', 25, 20);
  m.chain(30, 4, 5).chain(44, 4, 6);

  // Navio afundado: entra-se pelo rombo do convés; no porão, a investida e um respiradouro
  m.solid(34, 27, 18, 7);
  m.carve(36, 29, 14, 3);
  m.carve(42, 27, 2, 2);
  m.vent(38, 31);
  m.powerup('dash', 47, 31);
  m.enemy('eel', 44, 31);
  // Parede falsa na popa: Mk II do Chicote de Maré
  m.fakewall(50, 30, 1, 2).carve(51, 30, 1, 2).secret(51, 30, 1, 2).powerup('mkm-saw', 51, 31);
  m.solid(28, 31, 3, 3); // pedras no fundo

  // Ilhota do meio
  m.solid(56, 21, 10, 13);
  m.checkpoint(60, 20);
  m.torch(58, 17);
  m.enemy('crab', 63, 20);
  m.item('health25', 64, 20);
  m.beam(66, 21, 2);
  // Quebra-mar do teto ao fundo; a brecha de coral fica acima da água
  m.solid(68, 4, 2, 30);
  m.coral(68, 17, 2, 4);

  // Mar de dentro do quebra-mar
  m.solid(70, 21, 8, 13);
  m.checkpoint(74, 20);
  m.item('a-shotgun', 76, 20);
  m.torch(72, 17);
  m.beam(78, 21, 5).beam(86, 21, 5).beam(94, 21, 6);
  m.current(84, 12, 6, 9, { vx: -520 });
  m.enemy('jelly', 82, 27, { air: true }).enemy('banshee', 92, 13, { air: true }).enemy('eel', 96, 33);
  m.solid(88, 31, 5, 3);

  // Cais da direita e a saída para os canais
  m.solid(100, 21, 29, 13);
  m.checkpoint(104, 20);
  m.item('health25', 106, 20);
  m.enemy('drowned', 110, 20).enemy('barnacle', 118, 20).enemy('crab', 122, 20);
  m.torch(102, 17).torch(114, 17).torch(126, 17);
  m.alcove(108, 20).alcove(120, 20);
  m.exit(128, 18, 1, 3, { to: 'canais' });
  return m.write();
}
