// Fase 2 — Masmorras de Ferro (planta C, "zigue-zague"). Armas: Metralhadora, Lança-granadas.
// Três andares: o de cima vai para leste até o portão de osso trancado (Z); um buraco leva ao do meio, que volta
// para oeste. No meio fica o Lança-granadas, que quebra a parede rachada antes do buraco para o andar de baixo.
// O de baixo (X) vai para leste até a chave, atrás de outra parede rachada. A alavanca (Y) abre o poço que sobe
// direto ao lado do portão.
import { dress } from './dress.mjs';
import { createMap } from './lib.mjs';

export default function masmorras() {
  const m = createMap('masmorras', 120, 44, { carved: true });

  // Andar de cima (piso na linha 11)
  m.carve(1, 3, 98, 8);
  m.spawn('start', 3, 10);
  m.torch(5, 7);
  m.weapon('mg', 16, 10);
  m.enemy('larva', 12, 10).enemy('ghoul', 24, 10).enemy('gunner', 34, 10).enemy('carcass', 46, 6, { air: true });
  m.beam(28, 8, 5).spikes(52, 10, 3).beam(51, 8, 5);
  m.item('a-mg', 30, 7);
  m.checkpoint(40, 10);
  m.enemy('spitter', 66, 10).enemy('brute', 78, 10);
  m.item('health25', 60, 10);
  m.carve(86, 11, 3, 6); // buraco para o andar do meio
  m.solid(99, 3, 1, 5).gate('masmorra', 99, 8, 3, { key: 'osso' }).torch(97, 7);
  dress(m, 1, 98, 11, 3, 1);

  // Andar do meio (piso na linha 24), para oeste
  m.carve(5, 17, 88, 7);
  m.checkpoint(80, 23);
  m.enemy('ghoul', 70, 23).enemy('spitter', 56, 23).enemy('larva', 44, 23).enemy('carcass', 30, 19, { air: true }).enemy('sentry', 20, 23);
  m.weapon('grenade', 50, 23);
  m.item('a-mg', 61, 20).item('a-grenade', 38, 20).item('health25', 74, 23);
  m.beam(60, 21, 5).beam(36, 21, 6).spikes(40, 23, 3);
  // Parede rachada: só o Lança-granadas abre o caminho até o buraco do andar de baixo
  m.cracked(12, 17, 2, 7);
  m.carve(6, 24, 3, 6); // buraco para o andar de baixo
  dress(m, 14, 92, 24, 17, 3);
  // Armadura I: parede falsa no fim do andar do meio (depois da parede rachada)
  m.fakewall(4, 22, 1, 2).carve(1, 22, 3, 2).secret(1, 22, 3, 2).powerup('armor1', 2, 23);
  m.carve(26, 14, 8, 2).beam(29, 16, 2).beam(30, 21, 4).beam(28, 18, 3).secret(26, 14, 8, 2).powerup('mk-mg', 31, 15).powerup('hpUp1', 28, 15); // câmara no teto, sobe pela viga

  // Andar de baixo (piso na linha 38), para leste até a chave
  m.carve(1, 30, 92, 8);
  m.checkpoint(14, 37);
  m.enemy('sentry', 24, 37).enemy('ghoul', 36, 37).enemy('gunner', 54, 37).enemy('spitter', 50, 37).enemy('brute', 64, 37).enemy('carcass', 72, 33, { air: true });
  m.spikes(44, 37, 4).beam(43, 35, 6).beam(58, 35, 5);
  m.item('a-grenade', 45, 34).item('health25', 60, 34);
  // Câmara da chave, atrás de outra parede rachada
  m.cracked(80, 30, 2, 8);
  m.key('osso', 86, 37).lever('poco', 90, 37);
  dress(m, 1, 79, 38, 30, 2);
  m.torch(85, 34);
  // Segredo atrás de uma rachadura no piso: câmara de 2 tiles de altura, para a saída (pulo de volta pelo
  // buraco) ficar a 3 tiles, dentro do pulo simples (o pulo duplo só vem na fase 3)
  m.carve(2, 39, 10, 2).beam(9, 38, 2).secret(2, 39, 10, 2).powerup('mk-grenade', 4, 40);

  // Poço de atalho: grade na base, sobe até a viga que é o piso do andar de cima
  m.solid(93, 30, 1, 5).gate('poco', 93, 35, 3);
  m.carve(94, 12, 4, 26);
  m.shaft(94, 4, 11, 37);
  m.beam(94, 11, 4);

  // Depois do portão
  m.carve(100, 3, 18, 8);
  m.checkpoint(103, 10);
  m.enemy('ghoul', 108, 10).enemy('sentry', 113, 10);
  m.torch(115, 7).exit(117, 8, 1, 3, { to: 'catedral' });
  return m.write();
}
