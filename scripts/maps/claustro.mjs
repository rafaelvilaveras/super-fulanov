// Fase 6 — Claustro dos Lamentos. Arma: Desintegrador (um tiro só, sem caixas de munição).
// O salão de cima leva ao portão de osso (Z). Uma laje rachada no meio do salão só quebra com explosão
// (granada ou foguete) e derruba no claustro de baixo (X): a oeste a chave e a alavanca (Y), a leste a
// sala do Desintegrador, guardada por brutamontes. A alavanca abre a grade do poço que sobe ao lado do portão.
import { dress } from './dress.mjs';
import { createMap } from './lib.mjs';

export default function claustro() {
  const m = createMap('claustro', 140, 38, { carved: true });

  // Salão de cima (piso na linha 13)
  m.carve(1, 4, 118, 9);
  m.spawn('start', 3, 12);
  m.torch(5, 9).checkpoint(8, 12);
  m.enemy('gunner', 18, 12).enemy('sentry', 28, 12).enemy('wraith', 34, 7, { air: true });
  m.item('a-grenade', 24, 12).item('a-rocket', 26, 12);
  // Laje rachada sobre o claustro
  m.cracked(40, 13, 3, 1).carve(40, 14, 3, 6);
  m.skull(39, 12).blood(44, 12);
  m.checkpoint(50, 12);
  m.enemy('brute', 64, 12).enemy('fallen', 78, 12).enemy('herald', 92, 12).enemy('wraith', 100, 7, { air: true }).enemy('fallen', 108, 12);
  m.item('health25', 70, 12);
  // Segredo no teto: escada de vigas até um vão escondido
  m.beam(55, 10, 3).beam(58, 8, 2).beam(61, 6, 3).beam(63, 3, 3).carve(62, 1, 6, 2).secret(62, 1, 6, 2).powerup('mk-disintegrator', 65, 2);
  // Portão de osso (Z)
  m.solid(119, 4, 1, 6).gate('claustro', 119, 10, 3, { key: 'osso' }).torch(117, 9);
  dress(m, 1, 118, 13, 4, 4);

  // Claustro de baixo (piso na linha 29)
  m.carve(1, 20, 110, 9);
  m.checkpoint(46, 28);
  m.enemy('fallen', 33, 28).enemy('spitter', 20, 28).enemy('sentry', 12, 28).enemy('wraith', 24, 23, { air: true });
  m.key('osso', 4, 28).lever('subida', 7, 28);
  m.item('health25', 36, 28).item('a-dshotgun', 38, 28);
  m.enemy('brute', 70, 28).enemy('fallen', 80, 28).enemy('herald', 88, 28);
  m.spikes(60, 28, 4).beam(59, 26, 6);
  m.item('a-rocket', 66, 28);
  // Sala do Desintegrador
  m.enemy('brute', 96, 28).enemy('brute', 102, 28);
  m.weapon('disintegrator', 107, 28);
  m.torch(105, 25);
  dress(m, 1, 94, 29, 20, 2);
  // Segredo: fresta no piso
  m.beam(30, 29, 1).carve(26, 30, 10, 2).secret(26, 30, 10, 2).powerup('hpUp5', 28, 31);

  // Poço até o portão: grade na base (alavanca), viga no topo (piso do salão)
  m.solid(111, 20, 1, 6).gate('subida', 111, 26, 3);
  m.carve(112, 14, 4, 15);
  m.shaft(112, 4, 13, 28);
  m.beam(112, 13, 4);

  // Depois do portão
  m.carve(120, 4, 18, 9);
  m.checkpoint(122, 12);
  m.item('health25', 126, 12).item('a-rocket', 128, 12);
  m.torch(134, 9).exit(137, 10, 1, 3, { to: 'covil' });
  return m.write();
}
