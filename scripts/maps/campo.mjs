// Fase 1 — Campo Santo: o cemitério onde ele acorda, dentro da própria cova e sem nada nas mãos. Arma: Pistola.
// Ensina jogando, uma coisa de cada vez: andar e pular onde não há perigo; o primeiro buraco com lanças; a Pistola e um olho
// rúnico que só um tiro abre; o primeiro bicho, visto de cima, onde ele não alcança; um que persegue; um que atira, com
// túmulos para se abaixar atrás; descer pelas tábuas até a alavanca; o altar; e então tudo junto. No fim, o piso de um
// mausoléu cedeu: é por ali que se cai na Cripta.
// As teclas aparecem no lugar em que são precisas (`sign`) e ficam na tela até ele as usar.
import { createMap } from './lib.mjs';

export default function campo() {
  const m = createMap('campo', 172, 36, { carved: true });

  // ---------- o alto do cemitério (de pé na linha 21), a céu aberto ----------
  m.carve(4, 1, 164, 21).carve(1, 1, 3, 9).solid(4, 15, 1, 7);
  // 1. A cova em que ele acorda
  m.carve(5, 22, 8, 3).solid(11, 24, 2, 1);
  m.spawn('start', 6, 24);
  m.sign('A D', 'Andar', 7, 21, 'walk').sign('W ou ESPAÇO', 'Pular', 11, 20, 'jump');
  // 2. Um túmulo, um pedestal, uma cova vazia: pular sem perigo
  m.solid(17, 21, 3, 1).solid(23, 20, 4, 2);
  m.carve(30, 22, 3, 3).solid(32, 24, 1, 1);
  // 3. O primeiro perigo: as lanças do gradil caíram na vala
  m.carve(37, 22, 3, 2).spikes(37, 23, 3);
  // 4. O soldado morto ainda segura a Pistola; no muro, o olho que abre o portão
  m.weapon('pistol', 45, 21).sign('rato-esq', 'Atirar', 49, 18, 'shoot');
  m.solid(54, 10, 4, 9).carve(54, 16, 1, 1).rune('muro', 54, 16).gate('muro', 56, 19, 3);

  // ---------- o terraço de baixo (de pé na linha 25) ----------
  // 5. A primeira larva, vista da beira: dali ela não o alcança
  m.carve(64, 22, 104, 4);
  m.enemy('larva', 72, 25);
  // 6. Um que persegue
  m.enemy('ghoul', 84, 25).item('health25', 87, 25);
  // 7. Um que atira: quem se abaixa atrás do túmulo não é visto
  m.solid(90, 25, 2, 1).solid(97, 25, 2, 1);
  m.sign('S', 'Agachar', 88, 21, 'crouch', { here: true });
  m.enemy('gunner', 101, 25);

  // 8. Casa do coveiro: a porta dos fundos abre pela alavanca do porão. Na parede do porão, uma passagem falsa
  m.solid(107, 17, 17, 6).carve(109, 21, 13, 2);
  m.gate('casa', 123, 23, 3);
  m.beam(112, 26, 6).carve(109, 27, 14, 4).beam(112, 28, 3);
  m.sign('S + ESPAÇO', 'Descer', 114, 22, 'drop', { more: 'da viga' });
  m.lever('casa', 120, 30);
  m.carve(102, 28, 6, 3).fakewall(108, 28, 1, 3);
  m.secret(102, 28, 6, 3, { pack: false }).item('mega', 104, 30);

  // 9. O altar, longe de tudo
  m.checkpoint(129, 25);

  // 10. Tudo junto, entre os túmulos
  m.solid(147, 25, 2, 1).beam(143, 23, 4).beam(149, 21, 5);
  m.item('health25', 144, 22);
  m.enemy('larva', 145, 25).enemy('larva', 151, 25).enemy('ghoul', 155, 25).enemy('gunner', 151, 20);

  // 11. O mausoléu em que o piso cedeu
  m.solid(159, 12, 12, 8).solid(169, 20, 2, 6);
  m.carve(163, 26, 5, 8);
  m.exit(163, 31, 5, 3, { to: 'cripta' });
  return m.write();
}
