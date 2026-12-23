// Fase 12 — Cisternas Profundas. Magia: Orbe Bioluminescente (Plasma).
// A sala das colunas: um passadiço de pedra partido cruza a água calma até a comporta fechada. Embaixo dela a cisterna
// continua por três andares em serpentina (o buraco para o de baixo alterna de lado), longos demais para um fôlego só: os
// respiradouros é que deixam atravessar. No fim do terceiro andar, um sifão leva à câmara seca do Orbe, com um altar; a
// alavanca fica no fundo oeste do último, e a corrente do vazadouro devolve quem a puxou à galeria de entrada.
import { createMap } from './lib.mjs';

export default function cisternas() {
  const m = createMap('cisternas', 104, 60, { carved: true });

  // Galeria de entrada (piso na linha 10); a grade no piso é a boca do vazadouro
  m.carve(1, 4, 17, 6);
  m.spawn('start', 8, 9);
  m.checkpoint(11, 9);
  m.carve(2, 10, 3, 48).beam(2, 10, 3);

  // Sala das colunas (colunas 18 a 78), água da linha 12 para baixo. Tudo o que se mergulha é um corpo d'água só
  m.carve(18, 4, 61, 18);
  m.water(5, 12, 82, 48).water(0, 11, 5, 49);
  // Passadiço partido, rente à água
  m.solid(18, 11, 7, 1).solid(28, 11, 9, 1).solid(41, 11, 8, 1).solid(53, 11, 9, 1).solid(65, 11, 5, 1).solid(75, 11, 5, 1);
  m.enemy('drowned', 32, 10).enemy('banshee', 38, 6, { air: true }).enemy('crab', 46, 10).enemy('barnacle', 58, 10);
  m.item('health25', 30, 10).item('a-grenade', 67, 10);
  m.enemy('jelly', 34, 16, { air: true }).enemy('jelly', 60, 17, { air: true }).enemy('eel', 48, 21);
  m.vent(56, 21);
  // Câmara no teto (tanque de vida)
  m.beam(42, 8, 4).beam(47, 5, 3).carve(41, 1, 6, 2).beam(43, 3, 2).secret(41, 1, 6, 2).powerup('hpUp9', 45, 2);

  // Segundo andar: buraco a leste para entrar, a oeste para sair
  m.carve(6, 24, 73, 8).carve(71, 22, 4, 2);
  m.solid(31, 30, 5, 2).solid(46, 24, 3, 3).solid(62, 30, 3, 2).solid(20, 24, 3, 2);
  m.vent(59, 31).vent(42, 31).vent(25, 31);
  m.enemy('angler', 52, 31).enemy('eel', 37, 31).enemy('jelly', 16, 27, { air: true });
  m.item('a-plasma', 48, 31);

  // Terceiro andar
  m.carve(6, 34, 73, 9).carve(8, 32, 4, 2);
  m.solid(22, 41, 4, 2).solid(38, 34, 4, 4).solid(48, 41, 6, 2).solid(50, 40, 3, 1);
  m.vent(17, 42).vent(35, 42).vent(57, 42);
  m.enemy('jelly', 28, 37, { air: true }).enemy('eel', 44, 42).enemy('angler', 64, 42);
  m.item('health25', 40, 42);
  // Sifão e câmara seca: o Orbe
  m.carve(79, 39, 8, 4);
  m.carve(87, 32, 12, 5).carve(87, 37, 4, 6);
  m.water(87, 37, 12, 23);
  m.weapon('plasma', 93, 36);
  m.checkpoint(96, 36);

  // Quarto andar: a nave do fundo
  m.carve(5, 46, 74, 12).carve(69, 43, 4, 3);
  m.solid(52, 56, 8, 2).solid(54, 55, 4, 1).solid(34, 46, 3, 5).solid(17, 56, 4, 2);
  m.vent(64, 57).vent(46, 57).vent(28, 57).vent(13, 57);
  m.enemy('angler', 42, 57).enemy('eel', 24, 57).enemy('crab', 74, 57);
  m.item('a-plasma', 50, 57);
  m.solid(5, 46, 3, 7);
  m.lever('comporta', 9, 57);
  // Câmara atrás da parede rachada, no fim do quarto andar: Mk II do Orbe
  m.carve(79, 52, 7, 6).cracked(79, 52, 1, 6).secret(80, 52, 6, 6).powerup('mkm-plasma', 84, 57);
  // Vazadouro: a corrente sobe do fundo até a galeria de entrada
  m.current(2, 11, 3, 47, { vy: -620 });

  // Comporta e galeria da saída
  m.solid(80, 4, 1, 4).gate('comporta', 80, 8, 3);
  m.carve(81, 5, 22, 6).carve(79, 8, 1, 3);
  m.checkpoint(85, 10);
  m.item('health25', 89, 10);
  m.enemy('drowned', 100, 10);
  m.exit(102, 8, 1, 3, { to: 'palacio' });
  return m.write();
}
