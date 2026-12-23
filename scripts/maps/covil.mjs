// Fase 7 — Covil da Abominação. Antessala com os últimos monstros e suprimentos, checkpoint e a arena do chefe.
// Ao entrar na arena, o portão de trás fecha; a saída só abre com o chefe morto. O Desintegrador não mata o chefe
// de um golpe (chefes levam dano alto fixo no lugar).
import { createMap } from './lib.mjs';

export default function covil() {
  const m = createMap('covil', 98, 20);
  m.solid(0, 18, 98, 2); // chão (piso na linha 18)

  // Antessala: a chegada fica vazia (é onde o jogo salva); os monstros esperam do meio em diante
  m.spawn('start', 2, 17);
  m.torch(3, 14).chain(8, 1, 4).torch(14, 14);
  m.enemy('brute', 18, 17).enemy('fallen', 22, 17).enemy('herald', 26, 17).enemy('wraith', 27, 10, { air: true }).enemy('sentry', 33, 17);
  m.beam(16, 15, 5).beam(27, 15, 5);
  m.item('a-rocket', 18, 14).item('a-plasma', 29, 14).item('a-rail', 44, 17).item('a-grenade', 45, 17);
  m.item('health50', 47, 17).item('a-dshotgun', 43, 17);
  m.skull(12, 17).blood(24, 17).alcove(41, 17);
  // Armadura III: câmara pendurada no teto da antessala; entra pela viga de baixo, pulando da viga ao lado
  m.solid(32, 9, 7, 4).carve(33, 10, 5, 2).beam(33, 12, 1, { high: true }).secret(33, 10, 5, 2).powerup('armor3', 36, 11);
  m.checkpoint(49, 17);
  m.torch(48, 14);

  // Portões da arena (paredes até o teto)
  m.solid(52, 1, 1, 14).gate('entrada', 52, 15, 3, { boss: 'entry' });
  m.solid(86, 1, 1, 14).gate('saida', 86, 15, 3, { boss: 'exit' });

  // Arena: vigas para fugir das ondas de choque e das investidas
  m.bossArena(53, 1, 33, 17);
  m.beam(56, 15, 5).beam(78, 15, 5).beam(63, 12, 12).beam(59, 9, 4).beam(76, 9, 4);
  m.enemy('abomination', 74, 17);
  m.torch(54, 14).torch(84, 14).torch(69, 6);
  m.chain(61, 1, 4).chain(80, 1, 4);
  m.skull(59, 17).skull(81, 17).blood(64, 17).blood(72, 17).blood(77, 17);

  // Depois da luta
  m.torch(92, 14);
  m.exit(96, 15, 1, 3, { to: 'porto' });
  return m.write();
}
