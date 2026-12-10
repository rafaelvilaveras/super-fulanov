// Fase 12 — Cisternas Profundas. Magia: Orbe Bioluminescente (Plasma).
// Passarela de cima até a comporta fechada. Um poço desce à cisterna, cheia quase até o teto: quatro níveis em
// serpentina (o buraco para o de baixo alterna de lado), escuros e longos demais para um fôlego só; os
// respiradouros no caminho é que deixam ir e voltar. O Orbe fica no terceiro nível; a alavanca da comporta,
// no fundo do último.
import { createMap } from './lib.mjs';

export default function cisternas() {
  const m = createMap('cisternas', 100, 52, { carved: true });

  // Passarela (piso na linha 9)
  m.carve(1, 4, 98, 5);
  m.spawn('start', 3, 8);
  m.checkpoint(6, 8);
  m.torch(4, 5).torch(30, 5).torch(56, 5);
  m.enemy('drowned', 12, 8).enemy('banshee', 34, 5, { air: true }).enemy('crab', 48, 8).enemy('barnacle', 62, 8);
  m.item('health25', 28, 8).item('a-grenade', 66, 8);
  // Câmara no teto da passarela (tanque de vida)
  m.beam(42, 6, 4).carve(41, 1, 6, 2).beam(43, 3, 2).secret(41, 1, 6, 2).powerup('hpUp9', 45, 2);
  // Comporta
  m.solid(80, 4, 1, 2).gate('comporta', 80, 6, 3);

  // Cisterna (x 2 a 77, linhas 14 a 47), cheia de água da linha 16 para baixo
  m.carve(2, 14, 76, 34);
  m.water(2, 16, 76, 32);
  // Poço até a cisterna (vigas até a passarela)
  m.beam(20, 9, 4).carve(20, 10, 4, 4).beam(20, 11, 4).beam(20, 14, 4);
  // Lajes dos níveis: buraco a leste, a oeste, a leste
  m.solid(2, 24, 76, 1).carve(70, 24, 4, 1);
  m.solid(2, 32, 76, 1).carve(6, 32, 4, 1);
  m.solid(2, 40, 76, 1).carve(70, 40, 4, 1);
  // Respiradouros pelo caminho
  m.vent(52, 31).vent(26, 31).vent(30, 39).vent(56, 39).vent(64, 47).vent(36, 47).vent(12, 47);
  // Nível 1 (logo abaixo da superfície)
  m.enemy('jelly', 30, 19, { air: true }).enemy('jelly', 56, 21, { air: true }).enemy('eel', 46, 23);
  // Nível 2
  m.enemy('angler', 60, 31).enemy('eel', 38, 31).enemy('jelly', 16, 27, { air: true });
  m.item('a-plasma', 44, 31);
  // Nível 3: o Orbe
  m.weapon('plasma', 42, 39);
  m.enemy('eel', 20, 39).enemy('angler', 64, 39).enemy('jelly', 50, 35, { air: true });
  m.item('health25', 34, 39);
  // Nível 4: a alavanca no fundo oeste
  m.enemy('angler', 48, 47).enemy('eel', 24, 47).enemy('crab', 70, 47);
  m.item('a-plasma', 58, 47);
  m.lever('comporta', 4, 47);
  // Câmara atrás da parede rachada, no fim do nível 4: Mk II do Orbe
  m.cracked(78, 42, 1, 6).carve(79, 42, 4, 6).water(78, 42, 5, 6).secret(79, 42, 4, 6).powerup('mkm-plasma', 81, 47);

  // Depois da comporta
  m.checkpoint(84, 8);
  m.enemy('drowned', 90, 8);
  m.item('health25', 88, 8);
  m.torch(94, 5);
  m.exit(98, 6, 1, 3, { to: 'palacio' });
  return m.write();
}
