// Fase 2 — Masmorras de Ferro (zigue-zague de três andares). Armas: Metralhadora, Lança-granadas.
// Em cima, da guarita ao salão do carrasco: o portão de osso (Z) está trancado, e um alçapão derruba no andar do meio, que
// volta para oeste. No arsenal fica o Lança-granadas, que quebra a parede rachada antes do buraco para o andar de baixo.
// Este vai para leste até a chave (X), atrás de outra parede rachada. Quem gastou as granadas derruba cada uma com um tiro
// na carga de pólvora encravada nela. A alavanca (Y) abre o poço que sobe direto ao lado
// do portão.
//
// O cenário desta fase é desenhado em cima desta planta (scripts/art/scene/rooms/masmorras.mjs): mudou a planta, rode
// também `pnpm gen:scenes masmorras`. As tochas ficam lá, junto com o resto da arte.
import { createMap } from './lib.mjs';

export default function masmorras() {
  const m = createMap('masmorras', 120, 44, { carved: true });

  // ---------- andar de cima, para leste ----------
  // 1. Guarita: teto baixo, a Metralhadora em cima da mesa da guarda
  m.carve(1, 5, 14, 6);
  m.spawn('start', 3, 10).weapon('mg', 9, 10);
  // 2. Bloco de celas: um degrau abaixo, dois andares de passarelas
  m.carve(15, 2, 32, 10);
  m.beam(20, 9, 7).beam(31, 9, 7).beam(26, 6, 6).item('a-mg', 28, 5).item('health25', 35, 8);
  m.enemy('larva', 22, 11).enemy('gunner', 28, 11).enemy('ghoul', 34, 11);
  // 3. Cela do confessor (salvar)
  m.carve(47, 6, 9, 5).checkpoint(51, 10);
  // 4. Fosso das estacas
  m.carve(56, 3, 14, 8).carve(60, 11, 6, 2).spikes(60, 12, 6);
  m.beam(61, 9, 4).enemy('carcass', 66, 5, { air: true }).enemy('spitter', 68, 10);
  // 5. Salão do carrasco: o alçapão no fim e o portão de osso (Z)
  m.carve(70, 2, 29, 10);
  m.item('health25', 72, 11).beam(76, 9, 6).item('a-mg', 78, 8);
  m.enemy('brute', 80, 11).enemy('ghoul', 89, 11);
  m.carve(86, 12, 3, 3);
  m.gate('masmorra', 99, 9, 3, { key: 'osso' });

  // ---------- andar do meio (piso na linha 24), para oeste ----------
  // 6. Onde se cai: sala dos canos, com o ponto de salvar
  m.carve(78, 15, 15, 9).checkpoint(81, 23);
  m.carve(62, 18, 16, 6).item('health25', 74, 23).enemy('ghoul', 65, 23); // passagem das caldeiras
  // 7. Arsenal: um degrau abaixo, com o Lança-granadas
  m.carve(36, 14, 26, 11);
  m.beam(54, 22, 6).item('a-mg', 56, 21).beam(46, 19, 6).item('a-grenade', 48, 18).beam(40, 22, 5);
  m.weapon('grenade', 51, 24).spikes(41, 24, 3);
  m.enemy('spitter', 57, 24).enemy('larva', 46, 24);
  // 8. Sala do interrogatório; no teto, uma câmara escondida (sobe-se pelas vigas)
  m.carve(14, 16, 22, 8);
  m.enemy('carcass', 30, 18, { air: true }).enemy('sentry', 20, 23);
  m.beam(30, 21, 4).beam(27, 18, 3);
  m.carve(26, 13, 8, 2).beam(29, 15, 2);
  m.secret(26, 13, 8, 2).powerup('mk-mg', 32, 14).powerup('hpUp1', 27, 14);
  // Parede rachada: uma granada ou um tiro na carga abre o caminho até o buraco para baixo
  m.cracked(12, 16, 2, 8).charge(12, 19).carve(5, 17, 7, 7).carve(6, 24, 3, 6);
  // Armadura I: parede falsa no fim do andar
  m.fakewall(4, 22, 1, 2).carve(1, 22, 3, 2).secret(1, 22, 3, 2).powerup('armor1', 2, 23);

  // ---------- andar de baixo (piso na linha 38), para leste ----------
  // 9. Esgoto, com o ponto de salvar; sob o piso, uma câmara (agachar + pulo desce pela viga)
  m.carve(1, 30, 21, 8).checkpoint(14, 37);
  m.carve(2, 39, 10, 2).beam(9, 38, 2).secret(2, 39, 10, 2).powerup('mk-grenade', 4, 40);
  // 10. Sala da caldeira
  m.carve(22, 28, 20, 10);
  m.beam(26, 35, 6).item('a-grenade', 28, 34).beam(33, 32, 5).item('health25', 35, 31);
  m.enemy('sentry', 30, 37).enemy('ghoul', 37, 37);
  // 11. Vala de estacas
  m.carve(42, 31, 9, 7).carve(43, 38, 7, 2).spikes(43, 39, 7).beam(45, 36, 3);
  // 12. Fosso das gaiolas: o salão alto
  m.carve(51, 28, 12, 10).carve(63, 26, 17, 12);
  m.beam(56, 35, 5).beam(64, 32, 5).beam(68, 35, 5).beam(70, 29, 6).item('health25', 66, 31).item('a-mg', 73, 28);
  m.enemy('gunner', 56, 37).enemy('spitter', 61, 37).enemy('brute', 70, 37).enemy('carcass', 74, 31, { air: true });
  // 13. Câmara da chave (X), atrás da outra parede rachada, com a alavanca do poço (Y)
  m.cracked(80, 30, 2, 8).charge(80, 33).carve(82, 29, 11, 9);
  m.key('osso', 86, 37).lever('poco', 90, 37);

  // Poço de atalho: sobe do lado da chave até o piso do salão do carrasco
  m.gate('poco', 93, 35, 3).carve(94, 13, 4, 25);
  m.shaft(94, 4, 12, 37).beam(94, 12, 4);

  // ---------- depois do portão ----------
  m.carve(100, 3, 18, 9).checkpoint(103, 11);
  m.enemy('sentry', 117, 11);
  m.exit(117, 9, 1, 3, { to: 'catedral' });
  return m.write();
}
