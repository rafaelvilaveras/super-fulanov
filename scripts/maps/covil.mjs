// Fase 7 — Covil da Abominação. Antessala com os últimos monstros e suprimentos, checkpoint e a arena do chefe.
// Ao entrar na arena, o portão de trás fecha; a saída só abre com o chefe morto. O Desintegrador não mata o chefe
// de um golpe (chefes levam dano alto fixo no lugar).
import { createMap } from './lib.mjs';

export default function covil() {
  const m = createMap('covil', 84, 20);
  m.solid(0, 18, 84, 2); // chão (piso na linha 18)

  // Antessala
  m.spawn('start', 2, 17);
  m.torch(3, 14).chain(8, 1, 4);
  m.enemy('fallen', 12, 17).enemy('sentry', 20, 17).enemy('wraith', 16, 10, { air: true }).enemy('brute', 26, 17).enemy('herald', 31, 17);
  m.beam(9, 15, 5).beam(18, 15, 5);
  m.item('a-rocket', 11, 14).item('a-plasma', 20, 14).item('a-rail', 30, 17).item('a-grenade', 31, 17);
  m.item('health50', 33, 17).item('a-dshotgun', 29, 17);
  m.skull(14, 17).blood(22, 17).alcove(28, 17);
  // Armadura III: câmara pendurada no teto da antessala; entra pela viga de baixo, pulando da viga ao lado
  m.solid(23, 9, 7, 4).carve(24, 10, 5, 2).beam(24, 12, 1, { high: true }).secret(24, 10, 5, 2).powerup('armor3', 27, 11);
  m.checkpoint(35, 17);
  m.torch(34, 14);

  // Portões da arena (paredes até o teto)
  m.solid(38, 1, 1, 14).gate('entrada', 38, 15, 3, { boss: 'entry' });
  m.solid(72, 1, 1, 14).gate('saida', 72, 15, 3, { boss: 'exit' });

  // Arena: vigas para fugir das ondas de choque e das investidas
  m.bossArena(39, 1, 33, 17);
  m.beam(42, 15, 5).beam(64, 15, 5).beam(49, 12, 12).beam(45, 9, 4).beam(62, 9, 4);
  m.enemy('abomination', 60, 17);
  m.torch(40, 14).torch(70, 14).torch(55, 6);
  m.chain(47, 1, 4).chain(66, 1, 4);
  m.skull(45, 17).skull(67, 17).blood(50, 17).blood(58, 17).blood(63, 17);

  // Depois da luta
  m.torch(78, 14);
  m.exit(82, 15, 1, 3, { to: 'porto' });
  return m.write();
}
