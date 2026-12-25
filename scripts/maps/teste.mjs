// Mapa de teste das mecânicas de nível (Etapa 16). Jogar com ?mapa=teste na URL.
// Sequência: espinhos → jump pad até a chave → portão da chave → lança-granadas e parede rachada
// → olho rúnico atrás do portão → alavanca → abismo → checkpoint → saída.
import { createMap } from './lib.mjs';

export default function teste() {
  const m = createMap('teste', 74, 22);
  m.solid(0, 20, 74, 2); // chão

  // Início: decoração, viga e um inimigo
  m.spawn('start', 2, 19);
  m.torch(3, 16).alcove(5, 18).chain(7, 1, 4).skull(8, 19).blood(10, 19);
  m.beam(5, 17, 4);

  // Espinhos, com uma viga por cima para atravessar
  m.spikes(14, 19, 4);
  m.beam(13, 17, 6);

  // Jump pad até a viga alta, onde está a chave de ferro
  m.jumppad(20, 19, 2, { vy: -1150 });
  m.enemy('crawler', 26, 19);
  m.beam(23, 10, 12, { high: true });
  m.torch(28, 8).chain(31, 1, 3);
  m.key('ferro', 32, 9);
  m.secret(26, 3, 4, 3); // área secreta acima da viga: só pulando de cima dela

  // Portão trancado (parede até o teto: não dá para pular por cima)
  m.solid(38, 1, 1, 16);
  m.gate('g1', 38, 17, 3, { key: 'ferro' });
  m.torch(36, 16);

  // Lança-granadas e a parede rachada
  m.weapon('grenade', 41, 19);
  m.solid(45, 1, 2, 15);
  m.cracked(45, 16, 2, 4).charge(45, 17);

  // Grade baixa (dá para pular; tiros passam) e o olho rúnico atrás do portão g2
  m.grate(50, 18, 2);
  m.solid(56, 1, 1, 16);
  m.gate('g2', 56, 17, 3);
  m.rune('g2', 58, 17);
  m.torch(53, 15);

  // Alavanca abre o portão g3
  m.lever('g3', 60, 19);
  m.solid(63, 1, 1, 16);
  m.gate('g3', 63, 17, 3);

  // Abismo, checkpoint e saída
  m.carve(66, 20, 3, 2);
  m.hazard('pit', 66, 20, 3, 2);
  m.checkpoint(70, 19);
  m.torch(71, 16);
  m.exit(72, 17, 1, 3);
  return m.write();
}
