// Fase 9 — Praia da Ressaca (começo do Ato 2): onde o mar o devolve, sem armas, depois da queda no Covil. Lâmina: Montante;
// braço: Garra.
// Ensina jogando: mergulhar por baixo do penhasco; a carne da Abominação, que veio com ele, e a alavanca que só ela alcança;
// subir uma fenda preso às paredes; o Montante, sem ninguém por perto; um Afogado visto de cima, para puxar; a craca que
// atira, para aparar; um Afogado sozinho, para aparar, executar e devorar; o altar, dentro de um casco; brasas para encher a
// fúria e um grupo para gastá-la.
// As teclas aparecem no lugar em que são precisas (`sign`) e ficam na tela até ele as usar.
import { createMap } from './lib.mjs';

export default function ressaca() {
  const m = createMap('ressaca', 192, 40, { carved: true });

  // ---------- a praia (de pé na linha 25), a céu aberto ----------
  m.carve(1, 1, 31, 25);
  m.carve(1, 26, 9, 5).solid(8, 28, 2, 3).solid(6, 29, 2, 2).water(0, 26, 10, 5); // o mar segue até a borda da tela
  m.spawn('start', 12, 25);
  m.sign('A D', 'Levantar', 12, 22, 'walk');
  m.solid(18, 25, 3, 1).solid(23, 24, 3, 2);

  // 1. Mergulho por baixo do penhasco; no meio, um respiradouro
  m.carve(28, 26, 4, 6).carve(32, 28, 14, 4).carve(46, 26, 4, 6).water(28, 26, 22, 6);
  m.vent(39, 31);
  m.sign('ESPAÇO', 'Nadar', 47, 28, 'swim');

  // 2. A gruta: a carne na areia e, na gaiola por cima da passagem, uma alavanca que a mão não alcança
  m.carve(46, 17, 22, 9);
  m.weapon('claw', 54, 25);
  m.solid(60, 17, 8, 6).carve(61, 20, 3, 2).grate(60, 20, 2).grate(60, 22, 1, 4);
  m.lever('gruta', 62, 21).gate('gruta', 66, 23, 3);
  m.sign('segurar rato-dir', 'Agarrar', 57, 20, 'pull', { more: 'a alavanca' });

  // 3. A fenda: sobe-se preso às paredes. Na de lá, uma passagem falsa
  m.carve(68, 23, 6, 3).carve(70, 11, 4, 15);
  m.sign('ESPAÇO + segurar rato-dir', 'Prender-se na parede', 72, 20, 'cling');
  m.sign('ESPAÇO', 'Saltar da parede', 72, 17, 'leap');
  m.carve(62, 13, 7, 3).fakewall(69, 13, 1, 3);
  m.secret(62, 13, 7, 3).item('health50', 64, 15);

  // ---------- o alto do penhasco (de pé na linha 15) ----------
  // 4. O cavaleiro morto e o Montante, sem ninguém por perto
  m.carve(74, 1, 117, 15);
  m.weapon('greatsword', 81, 15);
  m.sign('rato-esq', 'Cortar', 85, 12, 'cut').sign('segurar rato-esq', 'Golpe carregado', 90, 12, 'charge');

  // ---------- a praia de lá (de pé na linha 19) ----------
  // 5. Um Afogado, visto da beira: a garra o traz até ele
  m.carve(95, 16, 96, 4);
  m.enemy('drowned', 99, 19);
  m.sign('segurar rato-dir', 'Puxar', 99, 16, 'grab', { more: 'quem está longe' });
  // 6. A craca que atira, na beira da pedra: aparado, o tiro volta. A garra o leva até ela
  m.solid(114, 16, 4, 4);
  m.sign('um toque rato-dir', 'Aparar', 107, 16, 'parry', { more: 'na hora do golpe' });
  m.enemy('barnacle', 114, 15);
  // 7. Um Afogado sozinho: quem é aparado fica aberto
  m.enemy('drowned', 127, 19);
  m.sign('rato-esq', 'Executar', 127, 16, 'execute', { more: 'quem está tonto' });
  m.sign('segurar rato-dir', 'Devorar', 127, 14, 'devour', { more: 'quem está tonto' });

  // 8. O altar, no fundo de um casco virado
  m.carve(133, 20, 20, 4).solid(133, 22, 2, 2).solid(151, 22, 2, 2);
  m.solid(136, 14, 13, 4);
  m.checkpoint(142, 23);
  m.item('fury', 147, 23).item('fury', 149, 23);

  // 9. Tudo junto, com a fúria cheia
  m.sign('segurar rato-esq', 'Golpe de fúria', 157, 16, 'fury', { more: 'com a barra cheia' });
  m.enemy('drowned', 161, 19).enemy('drowned', 165, 19);
  m.solid(171, 17, 4, 3).enemy('barnacle', 173, 16);
  m.item('health25', 178, 19);
  // O caminho do Porto
  m.exit(190, 17, 1, 3, { to: 'porto' });
  return m.write();
}
