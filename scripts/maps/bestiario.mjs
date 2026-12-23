// Bestiário (teste): os 10 monstros em sequência, um por trecho. Jogar com ?mapa=bestiario.
// Sem pontos de salvar: aqui os monstros ficam perto uns dos outros, e save é lugar seguro (regra em lib.mjs).
// A saída leva ao covil (arena do chefe).
import { createMap } from './lib.mjs';

export default function bestiario() {
  const m = createMap('bestiario', 168, 20);
  m.solid(0, 18, 168, 2); // chão
  m.spawn('start', 2, 17);
  m.torch(4, 14);

  // 1. Larvas
  m.enemy('larva', 17, 17).enemy('larva', 20, 17);
  m.torch(13, 14).skull(8, 17).blood(17, 17);

  // 2. Carniçal (pula o muro baixo atrás de você)
  m.solid(25, 16, 1, 2);
  m.enemy('ghoul', 31, 17);
  m.torch(28, 14).chain(30, 1, 4);

  // 3. Cuspidor em cima do estrado
  m.solid(43, 15, 7, 3);
  m.enemy('spitter', 46, 14);
  m.torch(40, 13).alcove(38, 16);

  m.torch(54, 14);

  // 4. Carcaça Alada (salão alto)
  m.enemy('carcass', 63, 9, { air: true });
  m.beam(59, 15, 4).beam(65, 12, 4);
  m.chain(61, 1, 5).chain(68, 1, 3);

  // 5. Brutamontes (investe e bate na parede do fundo)
  m.enemy('brute', 82, 17);
  m.torch(76, 14).torch(86, 14).skull(84, 17).blood(80, 17);

  m.item('health50', 92, 17);

  // 6. Morto Atirador (escopeta) e 7. Sentinela Morta (rajada) no alto do estrado
  m.enemy('gunner', 100, 17);
  m.solid(110, 15, 6, 3);
  m.enemy('sentry', 113, 14);
  m.torch(104, 14).torch(118, 13);

  // 8. Arauto da Ruína (foguete lento: pular por cima)
  m.enemy('herald', 128, 17);
  m.item('health50', 136, 17);

  // 9. Cavaleiro Caído (escudo de frente: pular por trás ou usar explosivo)
  m.enemy('fallen', 144, 17);
  m.item('a-grenade', 138, 17);

  // 10. Espectro (voa)
  m.enemy('wraith', 156, 9, { air: true });
  m.torch(150, 14).torch(162, 14);

  m.exit(166, 15, 1, 3, { to: 'covil' });
  return m.write();
}
