// Fase 11 — Farol Afundado. Magias: Rajada de Granizo (Escopeta Dupla) e Torpedo de Tinta (Lança-foguetes).
// Ao entrar na torre, a maré começa a subir pelo poço do térreo. A torre tem 9 andares; o buraco para o de cima
// fica alternadamente de um lado e do outro, então quem demora tem de achar o buraco nadando, com o fôlego
// acabando. No alto, o olho rúnico da lanterna (atrás da grade) abre o portão da saída.
import { createMap } from './lib.mjs';

export default function farol() {
  const m = createMap('farol', 44, 74, { carved: true });

  // Térreo (piso na linha 68) e o poço alagado da torre (fundo na linha 71)
  m.carve(1, 63, 9, 5);
  m.spawn('start', 3, 67);
  m.checkpoint(5, 67);
  m.torch(2, 64);
  m.weapon('dshotgun', 7, 67);
  // Câmara no teto do térreo: Mk II da Rajada de Granizo
  m.beam(3, 65, 3).carve(2, 60, 5, 2).beam(4, 62, 2).secret(2, 60, 5, 2).powerup('mkm-dshotgun', 5, 61);

  // Torre (x 10 a 37), aberta da linha 9 ao fundo do poço
  m.carve(10, 9, 28, 62);
  // Maré: começa no poço (linha 69) e sobe até a linha 15, logo abaixo do último andar
  m.water(1, 69, 37, 2, { id: 'mare', to: 15, rise: 1.2 });
  m.trigger('mare', 10, 63, 4, 5);
  m.enemy('eel', 22, 70).enemy('jelly', 28, 66, { air: true });
  // Andares: laje com buraco de 3 tiles, alternando leste/oeste; viga embaixo do buraco
  const slabs = [62, 56, 50, 44, 38, 32, 26, 20, 14];
  slabs.forEach((r, k) => {
    const hole = k % 2 === 0 ? 34 : 11;
    m.solid(10, r, 28, 1).carve(hole, r, 3, 1);
    m.beam(k % 2 === 0 ? 31 : 13, r + 3, 4);
  });
  // Monstros e suprimentos pelos andares (de baixo para cima)
  m.enemy('barnacle', 16, 61).enemy('drowned', 24, 55).enemy('jelly', 20, 46, { air: true }).enemy('crab', 30, 49);
  m.enemy('barnacle', 22, 43).enemy('banshee', 26, 34, { air: true }).enemy('drowned', 18, 31);
  m.enemy('crab', 28, 25).enemy('jelly', 18, 16, { air: true }).enemy('barnacle', 26, 19);
  m.item('a-dshotgun', 20, 55).item('health25', 26, 43).item('a-dshotgun', 30, 31).item('health25', 16, 19);
  m.torch(11, 58).torch(36, 46).torch(11, 34).torch(36, 22);
  m.chain(24, 9, 3);
  // Tanque de vida: parede falsa na parede leste
  m.fakewall(38, 48, 1, 2).carve(39, 48, 3, 2).secret(39, 48, 3, 2).powerup('hpUp8', 40, 49);

  // Sala lateral a meia altura (piso na linha 38): Torpedo de Tinta; parede falsa com o Mk II
  m.carve(4, 33, 6, 5);
  m.checkpoint(8, 37);
  m.weapon('rocket', 6, 37);
  m.item('a-rocket', 5, 37);
  m.fakewall(3, 36, 1, 2).carve(1, 36, 2, 2).secret(1, 36, 2, 2).powerup('mkm-rocket', 1, 37);

  // Sala da lanterna (piso na linha 14): olho rúnico atrás da grade; patente II no teto
  m.checkpoint(20, 13);
  m.enemy('angler', 30, 13);
  m.grate(38, 9, 4, 2);
  m.carve(40, 9, 3, 4);
  m.rune('lanterna', 41, 11);
  m.beam(29, 11, 4).carve(28, 6, 6, 2).beam(30, 8, 2).secret(28, 6, 6, 2).powerup('abyss2', 32, 7);
  m.torch(16, 10);
  // Portão da saída (oeste)
  m.gate('lanterna', 9, 11, 3);
  m.carve(1, 9, 8, 5);
  m.torch(4, 10);
  m.exit(1, 11, 1, 3, { to: 'cisternas' });
  return m.write();
}
