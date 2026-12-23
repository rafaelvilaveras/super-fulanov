// Fase 11 — Farol Afundado. Magias: Rajada de Granizo (Escopeta Dupla) e Torpedo de Tinta (Lança-foguetes).
// Só a lanterna do farol ficou fora d'água. Ao entrar na torre o mar arromba as vigias, e a maré sobe atrás de quem sobe:
// casa da caldeira, depósito de óleo, quarto dos faroleiros e a casa das máquinas, cada andar com o buraco para o de cima
// no lado oposto. No alto, o olho rúnico dentro da lente (as grades deixam passar tiros) acende o farol e abre a varanda.
import { createMap } from './lib.mjs';

export default function farol() {
  const m = createMap('farol', 48, 80, { carved: true });

  // Cais de chegada, na rocha (piso na linha 74)
  m.carve(1, 69, 10, 5);
  m.spawn('start', 3, 73);
  m.checkpoint(6, 73);
  m.weapon('dshotgun', 9, 73);
  // Câmara no teto do cais: Mk II da Rajada de Granizo
  m.beam(3, 71, 3).carve(2, 66, 5, 2).beam(4, 68, 2).secret(2, 66, 5, 2).powerup('mkm-dshotgun', 5, 67);

  // Torre (x 11 a 37), da linha 6 ao fundo do poço (linha 77)
  m.carve(11, 6, 27, 71);
  const floor = (row, hole) => m.solid(11, row, 27, 1).carve(hole, row, 3, 1);
  // Maré: começa no poço (linha 75) e para logo abaixo da sala da lente
  m.water(11, 75, 27, 2, { id: 'mare', to: 18, rise: 1.2 });
  m.trigger('mare', 11, 69, 4, 5);

  // Casa da caldeira: patamar da entrada, bloco no poço, a caldeira (que se escala) e dois passadiços
  m.solid(11, 74, 4, 3).solid(16, 75, 3, 2).solid(21, 72, 7, 5);
  m.beam(29, 69, 4).beam(33, 66, 5);
  m.enemy('eel', 31, 76).enemy('jelly', 26, 67, { air: true });

  // Depósito de óleo (piso na linha 63): sobe-se pelos tanques
  floor(63, 34);
  m.solid(24, 60, 5, 3).solid(17, 58, 6, 5).solid(16, 61, 1, 2).beam(12, 55, 4);
  m.enemy('barnacle', 26, 59).enemy('drowned', 19, 57);
  m.item('a-dshotgun', 12, 62);

  // Quarto dos faroleiros (piso na linha 52), com o cais de cima a oeste: Torpedo de Tinta
  floor(52, 12);
  m.beam(20, 49, 6).beam(27, 46, 5).beam(33, 44, 5);
  m.enemy('crab', 31, 51).enemy('jelly', 28, 43, { air: true });
  m.item('health25', 23, 48);
  m.carve(4, 47, 7, 5);
  m.checkpoint(8, 51);
  m.weapon('rocket', 6, 51);
  m.item('a-rocket', 5, 51);
  m.fakewall(3, 50, 1, 2).carve(1, 50, 2, 2).secret(1, 50, 2, 2).powerup('mkm-rocket', 1, 51);
  // Tanque de vida: parede falsa na parede leste
  m.fakewall(38, 50, 1, 2).carve(39, 50, 3, 2).secret(39, 50, 3, 2).powerup('hpUp8', 40, 51);

  // Casa das máquinas (piso na linha 41): passadiços em volta das engrenagens e do peso que girava a lente
  floor(41, 34);
  m.trigger('mare', 11, 38, 27, 3);
  m.beam(28, 38, 5).beam(20, 35, 5).solid(11, 32, 7, 1);
  m.beam(19, 29, 5).beam(27, 26, 5).solid(31, 23, 7, 1);
  m.beam(23, 21, 5).beam(14, 20, 5);
  m.enemy('barnacle', 22, 40).enemy('drowned', 13, 31).enemy('banshee', 24, 31, { air: true });
  m.enemy('crab', 34, 22).enemy('barnacle', 29, 25);
  m.item('a-dshotgun', 12, 31).item('health25', 36, 22).item('a-rocket', 16, 40);

  // Sala da lente (piso na linha 17): o olho no meio dela; patente II no forro da cúpula
  floor(17, 15);
  m.checkpoint(20, 16);
  m.grate(22, 7, 1, 5).grate(22, 12, 1, 5).grate(22, 8, 4).grate(26, 8, 4);
  m.rune('lanterna', 24, 10);
  m.enemy('angler', 36, 16);
  m.beam(30, 14, 4).beam(34, 11, 4).beam(29, 8, 4).carve(28, 3, 7, 2).beam(30, 5, 2).secret(28, 3, 7, 2).powerup('abyss2', 33, 4);
  // Varanda (piso na linha 17), ao ar livre, e a escada para as cisternas
  m.carve(1, 1, 9, 16);
  m.gate('lanterna', 10, 14, 3);
  m.exit(1, 14, 1, 3, { to: 'cisternas' });
  return m.write();
}
