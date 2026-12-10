// Fase 14 — Fenda Abissal. Antessala com os últimos monstros e a arena do chefe do Ato 2 (Mãe das Marés).
// Ao entrar na arena, o portão de trás fecha; a saída só abre com o chefe morto e leva ao fim do jogo.
import { createMap } from './lib.mjs';

export default function fenda() {
  const m = createMap('fenda', 88, 22);
  m.solid(0, 20, 88, 2); // chão (piso na linha 20)

  // Antessala
  m.spawn('start', 2, 19);
  m.torch(3, 16).chain(8, 1, 4);
  m.enemy('drowned', 12, 19).enemy('barnacle', 20, 19).enemy('banshee', 16, 11, { air: true }).enemy('angler', 26, 19).enemy('crab', 31, 19);
  m.beam(9, 17, 5).beam(18, 17, 5);
  m.item('a-rocket', 11, 16).item('a-plasma', 20, 16).item('a-rail', 30, 19).item('a-grenade', 31, 19);
  m.item('health50', 33, 19).item('a-dshotgun', 29, 19);
  m.skull(14, 19).alcove(28, 19);
  m.checkpoint(35, 19);
  m.torch(34, 16);

  // Portões da arena (paredes até o teto)
  m.solid(38, 1, 1, 16).gate('entrada', 38, 17, 3, { boss: 'entry' });
  m.solid(76, 1, 1, 16).gate('saida', 76, 17, 3, { boss: 'exit' });

  // Arena alagada até a cintura; vigas para fugir das ondas e dos tentáculos
  m.bossArena(39, 1, 37, 19);
  m.water(39, 17, 37, 3);
  m.beam(42, 17, 5).beam(68, 17, 5).beam(49, 14, 16).beam(45, 11, 4).beam(65, 11, 4);
  m.enemy('tidemother', 64, 19);
  m.torch(40, 14).torch(74, 14).torch(57, 7);
  m.chain(47, 1, 4).chain(70, 1, 4);

  // Depois da luta
  m.torch(82, 16);
  m.exit(86, 17, 1, 3);
  return m.write();
}
