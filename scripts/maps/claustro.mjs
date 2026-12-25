// Fase 6 — Claustro dos Lamentos. Arma: Desintegrador (um tiro só, sem caixas de munição).
// Duas galerias com um jardim a céu aberto no meio; no fim da galeria leste, o portão de osso (Z). Uma laje rachada no
// jardim quebra com uma explosão ou com um tiro na carga de pólvora dela e derruba nas criptas (X): a oeste a chave e a alavanca (Y), a leste
// o cofre do Desintegrador, guardado por brutamontes. A alavanca abre a grade do poço que sobe ao lado do portão.
import { createMap } from './lib.mjs';

/** Túmulos do jardim: blocos baixos [coluna, linha, largura] (o cenário os desenha como objeto) */
export const TOMBS = [[35, 15, 3], [70, 15, 3], [80, 15, 3]];

export default function claustro() {
  const m = createMap('claustro', 146, 42, { carved: true });

  // ---------- em cima: galeria oeste, jardim, galeria leste (piso na linha 16) ----------
  m.carve(1, 7, 29, 9).carve(30, 1, 60, 15).carve(90, 6, 30, 10);
  m.solid(51, 14, 17, 2).solid(55, 13, 9, 1); // terraço do meio, com degraus
  for (const [x, y, w] of TOMBS) m.solid(x, y, w, 1);
  m.spawn('start', 3, 15);
  m.item('health25', 12, 15);
  m.enemy('gunner', 21, 15).enemy('sentry', 28, 15).enemy('wraith', 38, 7, { air: true });
  // Laje rachada sobre as criptas, com explosivos por perto
  m.item('a-grenade', 40, 15).item('a-rocket', 47, 15);
  m.cracked(42, 16, 3, 1).charge(43, 16, 1).carve(42, 17, 3, 8);
  m.checkpoint(59, 12);
  m.enemy('brute', 76, 15).enemy('fallen', 86, 15).enemy('wraith', 95, 9, { air: true }).enemy('herald', 101, 15).enemy('fallen', 111, 15);
  m.item('health25', 74, 15).item('a-grenade', 93, 15);
  // Segredo: vigas até o sótão da galeria leste
  m.beam(96, 13, 3).beam(99, 10, 2).beam(102, 8, 2).carve(101, 3, 7, 2).beam(103, 5, 2).secret(101, 3, 7, 2).powerup('mk-disintegrator', 106, 4);
  // Portão de osso (Z)
  m.carve(120, 13, 3, 3).gate('claustro', 121, 13, 3, { key: 'osso' });

  // ---------- criptas ----------
  // Capela onde se cai
  m.carve(40, 25, 16, 9);
  m.checkpoint(51, 33);
  m.item('health25', 41, 33);
  // Ala oeste, três degraus abaixo: a chave de osso e a alavanca
  m.carve(38, 25, 2, 10).carve(36, 26, 2, 10).carve(34, 26, 2, 11).carve(1, 27, 33, 11);
  m.enemy('fallen', 28, 37).enemy('spitter', 20, 37).enemy('wraith', 23, 31, { air: true }).enemy('sentry', 13, 34);
  m.beam(10, 35, 7).item('a-dshotgun', 15, 34);
  m.key('osso', 3, 37).lever('subida', 7, 37);
  // Segredo: fresta no piso
  m.beam(24, 38, 1).carve(20, 39, 10, 2).secret(20, 39, 10, 2).powerup('hpUp5', 22, 40);
  // Ala leste: fosso de espinhos, refeitório e o cofre
  m.carve(56, 27, 4, 7).carve(60, 26, 8, 10).carve(68, 25, 28, 9).carve(96, 24, 16, 12);
  m.spikes(60, 35, 8).beam(62, 32, 4);
  m.item('a-rocket', 69, 33);
  m.enemy('brute', 75, 33).enemy('fallen', 83, 33).enemy('herald', 91, 33);
  m.item('health25', 94, 33);
  m.enemy('brute', 101, 35).enemy('brute', 106, 35);
  m.weapon('disintegrator', 110, 35);
  // Poço até o portão: grade na base (alavanca), viga no topo (piso da galeria)
  m.carve(112, 33, 2, 3).gate('subida', 113, 33, 3);
  m.carve(114, 17, 4, 19);
  m.shaft(114, 4, 16, 35);
  m.beam(114, 16, 4);

  // ---------- depois do portão ----------
  m.carve(123, 7, 22, 9);
  m.checkpoint(126, 15);
  m.item('health25', 131, 15).item('a-rocket', 133, 15);
  m.exit(144, 13, 1, 3, { to: 'covil' });
  return m.write();
}
