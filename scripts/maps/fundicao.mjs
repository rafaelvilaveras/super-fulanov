// Fase 5 — Fundição Rubra. Arma: Plasma.
// Da portaria baixa se cai na galeria dos cadinhos e num rio de metal derretido (cair = morrer), cruzado por passarelas.
// Depois da câmara do Plasma vem a nave da forja: o portão (Z) só abre com o olho rúnico, preso numa cela por cima da
// passagem, e só se vê o olho pela janela de grade, da passarela alta (X), aonde um jump pad leva. Por baixo dela corre a
// lava mais larga, vencida por outro jump pad. O portão dá no forno velho e na escada para fora.
//
// O cenário desta fase é desenhado em cima desta planta (scripts/art/scene/rooms/fundicao.mjs): mudou a planta, rode
// também `pnpm gen:scenes fundicao`. As luzes ficam lá, junto com o resto da arte.
import { createMap } from './lib.mjs';

/** Fosso de lava num piso na linha `floor`: a superfície fica 1 tile abaixo dele */
function lava(m, x, w, floor) {
  m.carve(x, floor, w, 3).hazard('lava', x, floor + 1, w, 2);
}

export default function fundicao() {
  const m = createMap('fundicao', 150, 34, { carved: true });

  // 1. Portaria: teto baixo
  m.carve(1, 17, 13, 7).spawn('start', 3, 23);

  // 2. Galeria dos cadinhos: dois degraus abaixo, com passarelas
  m.carve(14, 8, 32, 18);
  lava(m, 22, 6, 26);
  m.beam(18, 23, 6).beam(25, 20, 7).item('a-dshotgun', 28, 19);
  m.beam(35, 23, 6).item('health25', 38, 22);
  m.enemy('ghoul', 32, 25).enemy('sentry', 39, 25);

  // 3. Rio de metal: passarelas penduradas, alcançadas pulando da borda, de lado
  m.carve(46, 5, 18, 21);
  lava(m, 47, 14, 26);
  m.beam(50, 23, 3, { high: true }).beam(55, 21, 3, { high: true });
  m.enemy('wraith', 53, 14, { air: true }).enemy('carcass', 59, 10, { air: true });

  // 4. Câmara do Plasma: degrau acima, ponto de salvar
  m.carve(64, 17, 13, 8).weapon('plasma', 67, 24).item('a-plasma', 70, 24).checkpoint(74, 24);

  // 5. Nave da forja: embaixo, a lava larga; em cima, a passarela (X) até perto da grade
  m.carve(77, 4, 22, 23).carve(99, 11, 21, 16);
  m.solid(84, 15, 34, 1);
  m.jumppad(78, 26, 2, { vy: -1250 });
  m.enemy('gunner', 93, 14).enemy('herald', 103, 14).enemy('fallen', 112, 14);
  m.item('a-plasma', 98, 14).item('health25', 115, 14);
  // Câmara no teto: viga alcançada com pulo duplo da passarela
  m.carve(103, 8, 6, 2).beam(105, 10, 2, { high: true }).secret(103, 8, 6, 2).powerup('mk-plasma', 107, 9);
  // Por baixo: o jump pad lança para a frente, por cima da lava
  m.jumppad(83, 26, 2, { vx: 520, vy: -900 });
  lava(m, 87, 12, 27);
  m.enemy('wraith', 94, 20, { air: true }).enemy('brute', 107, 26).item('a-plasma', 104, 26);
  // Armadura II: câmara sob o piso (viga no piso: agachar + pulo)
  m.beam(113, 27, 1).carve(109, 28, 8, 2).secret(109, 28, 8, 2).powerup('armor2', 110, 29);

  // 6. Parede do portão (Z): a janela de grade no alto e, atrás dela, a cela do olho rúnico; a passagem fica embaixo
  m.grate(120, 14, 2).carve(121, 13, 3, 3).rune('forja', 122, 14);
  m.gate('forja', 120, 24, 3).carve(121, 24, 4, 3);
  // Quem veio por baixo antes de acertar o olho volta à passarela por aqui (senão ficaria preso diante do portão)
  m.jumppad(118, 26, 2, { vy: -1250 });

  // 7. Forno velho: ponto de salvar, uma última língua de lava e a escada para fora
  m.carve(125, 12, 24, 15).checkpoint(128, 26);
  lava(m, 132, 3, 27);
  m.item('health25', 137, 26);
  m.solid(140, 24, 9, 3).solid(145, 21, 4, 3);
  m.enemy('brute', 143, 23).enemy('spitter', 147, 20).enemy('wraith', 142, 16, { air: true });
  // Tanque de vida: câmara dentro da escada, atrás de uma parede falsa
  m.fakewall(140, 25, 1, 2).carve(141, 25, 7, 2).secret(141, 25, 7, 2).powerup('hpUp4', 146, 26);
  m.exit(148, 18, 1, 3, { to: 'claustro' });
  return m.write();
}
