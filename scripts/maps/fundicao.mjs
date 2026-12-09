// Fase 5 — Fundição Rubra. Arma: Plasma.
// Galeria comprida cortada por fossos de lava (cair = morrer), com jump pads que lançam por cima dos largos.
// O portão da forja (Z) só abre com o olho rúnico, preso numa cela atrás da parede: ele só aparece pela
// janela de grade no alto. Um jump pad leva à plataforma suspensa (X), de onde se vê e se acerta o olho (Y).
import { dress } from './dress.mjs';
import { createMap } from './lib.mjs';

/** Fosso de lava no piso (linhas 26..28) */
function lava(m, x, w) {
  m.carve(x, 26, w, 3).hazard('lava', x, 27, w, 2);
}

export default function fundicao() {
  const m = createMap('fundicao', 150, 34, { carved: true });
  m.carve(1, 10, 148, 16); // galeria (piso na linha 26)

  m.spawn('start', 3, 25);
  m.torch(5, 22).checkpoint(9, 25);
  m.enemy('ghoul', 16, 25).enemy('sentry', 32, 25);
  lava(m, 20, 6);
  m.beam(22, 23, 2);
  m.item('health25', 30, 25).item('a-dshotgun', 28, 25);
  // Lava com ilhas de viga
  lava(m, 40, 12);
  // Ilhas sobre a lava: alcançadas pulando da borda, de lado
  m.beam(43, 23, 2, { high: true }).beam(48, 21, 2, { high: true });
  m.enemy('wraith', 46, 15, { air: true }).enemy('carcass', 52, 13, { air: true });
  m.weapon('plasma', 58, 25);
  m.item('a-plasma', 61, 25);
  m.checkpoint(64, 25);

  // Jump pad para a plataforma suspensa (X), que vai até perto da parede do portão
  m.jumppad(66, 25, 2, { vy: -1250 });
  m.solid(70, 14, 45, 1);
  m.enemy('gunner', 80, 13).enemy('herald', 96, 13).enemy('fallen', 108, 13);
  m.item('a-plasma', 90, 13).item('health25', 112, 13);
  m.secret(100, 10, 6, 4).powerup('hpUp9', 103, 13);

  // Embaixo da plataforma: lava larga, atravessada por um jump pad que lança para a frente
  m.jumppad(74, 25, 2, { vx: 520, vy: -900 });
  lava(m, 78, 13);
  m.enemy('brute', 100, 25).enemy('wraith', 86, 18, { air: true });
  m.item('a-plasma', 104, 25);

  // Parede do portão com a janela de grade no alto; o olho rúnico fica na cela atrás dela
  m.solid(120, 10, 1, 13).grate(120, 13, 2).gate('forja', 120, 23, 3);
  // Cela fechada (linhas 12..14); embaixo dela passa o caminho depois do portão
  m.solid(121, 10, 3, 2).solid(121, 15, 3, 8).solid(124, 10, 1, 13).rune('forja', 122, 13);
  m.torch(117, 20);
  dress(m, 1, 119, 26, 10, 3);

  // Depois do portão
  m.carve(125, 10, 24, 16);
  m.checkpoint(127, 25);
  m.enemy('brute', 136, 25).enemy('spitter', 144, 25).enemy('wraith', 140, 16, { air: true });
  lava(m, 131, 3);
  m.item('health25', 140, 25);
  m.carve(136, 29, 8, 2).carve(141, 26, 1, 3).secret(136, 29, 8, 2).powerup('hpUp10', 138, 30);
  m.torch(146, 22).exit(148, 23, 1, 3, { to: 'claustro' });
  return m.write();
}
