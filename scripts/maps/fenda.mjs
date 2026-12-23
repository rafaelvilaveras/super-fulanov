// Fase 14 — Fenda Abissal. Antessala com os últimos monstros e a arena do chefe do Ato 2 (Mãe das Marés).
// Ao entrar na arena, o portão de trás fecha; a saída só abre com o chefe morto e leva ao fim do jogo.
import { createMap } from './lib.mjs';

export default function fenda() {
  const m = createMap('fenda', 102, 22);
  m.solid(0, 20, 102, 2); // chão (piso na linha 20)

  // Antessala: a chegada fica vazia (é onde o jogo salva); os monstros esperam do meio em diante
  m.spawn('start', 2, 19);
  m.torch(3, 16).chain(8, 1, 4).torch(14, 16);
  m.enemy('angler', 18, 19).enemy('drowned', 22, 19).enemy('crab', 26, 19).enemy('banshee', 28, 11, { air: true }).enemy('barnacle', 33, 19);
  m.beam(16, 17, 5).beam(27, 17, 5);
  m.item('a-rocket', 18, 16).item('a-plasma', 29, 16).item('a-rail', 44, 19).item('a-grenade', 45, 19);
  m.item('health50', 47, 19).item('a-dshotgun', 43, 19);
  m.skull(12, 19).alcove(41, 19);
  m.checkpoint(49, 19);
  m.torch(48, 16);

  // Portões da arena (paredes até o teto)
  m.solid(52, 1, 1, 16).gate('entrada', 52, 17, 3, { boss: 'entry' });
  m.solid(90, 1, 1, 16).gate('saida', 90, 17, 3, { boss: 'exit' });

  // Arena alagada até a cintura; vigas para fugir das ondas e dos tentáculos
  m.bossArena(53, 1, 37, 19);
  m.water(53, 17, 37, 3);
  m.beam(56, 17, 5).beam(82, 17, 5).beam(63, 14, 16).beam(59, 11, 4).beam(79, 11, 4);
  m.enemy('tidemother', 78, 19);
  m.torch(54, 14).torch(88, 14).torch(71, 7);
  m.chain(61, 1, 4).chain(84, 1, 4);

  // Depois da luta
  m.torch(96, 16);
  m.exit(100, 17, 1, 3);
  return m.write();
}
