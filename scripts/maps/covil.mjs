// Fase 7 — Covil da Abominação. Sem arma nova: é a descida até o chefe, com a catedral engolida por carne viva.
// Da nave partida desce-se pela garganta (o poço vertical do mapa) ou, com pulo duplo, salta-se por cima dela até a
// galeria, onde um olho rúnico abre o portão do ventre (Z); um buraco no fim da galeria cai ao lado dele. À esquerda, o
// ninho esconde a Armadura III. Depois do portão, a última capela inteira (salva) e a câmara do coração: ao entrar, o
// portão de trás fecha, e a saída para o Ato 2 só abre com o chefe morto.
import { createMap } from './lib.mjs';

export default function covil() {
  const m = createMap('covil', 138, 40, { carved: true });

  // ---------- nave engolida (piso 17) ----------
  // A chegada fica vazia (é onde o jogo salva); os monstros esperam do meio em diante
  m.carve(1, 6, 35, 11);
  m.spawn('start', 3, 16);
  m.item('a-rocket', 14, 16);
  m.enemy('brute', 20, 16).enemy('fallen', 29, 16);
  m.beam(19, 14, 3).solid(23, 11, 9, 1).item('a-plasma', 25, 10).enemy('sentry', 29, 10);

  // ---------- garganta: do piso da nave (17) ao do ventre (34) ----------
  m.carve(36, 6, 6, 28).carve(10, 24, 66, 10); // embaixo, o ventre inteiro
  m.shaft(36, 6, 17, 33);

  // ---------- galeria (piso 17) e o olho rúnico ----------
  m.carve(42, 8, 34, 9);
  m.enemy('herald', 54, 16).enemy('wraith', 60, 11, { air: true }).enemy('fallen', 67, 16);
  m.beam(47, 14, 4).item('health25', 48, 13).beam(61, 14, 4).item('a-rail', 63, 13);
  m.rune('ventre', 75, 12);
  m.carve(73, 17, 3, 8); // cai ao lado do portão

  // ---------- ventre (piso 34): poças de ácido ----------
  m.carve(46, 34, 6, 3).hazard('acid', 46, 35, 6, 2);
  m.carve(57, 34, 9, 3).hazard('acid', 57, 35, 9, 2).beam(60, 33, 3, { high: true });
  m.enemy('spitter', 54, 33).enemy('wraith', 61, 28, { air: true }).enemy('brute', 68, 33);
  m.item('a-dshotgun', 43, 33);

  // ---------- ninho (à esquerda da garganta) e a Armadura III ----------
  m.beam(25, 31, 4).item('health50', 26, 30);
  m.enemy('larva', 30, 33).enemy('larva', 23, 33).enemy('ghoul', 19, 33).enemy('herald', 14, 33);
  m.item('a-grenade', 16, 33);
  m.fakewall(9, 32, 1, 2).carve(3, 31, 6, 3).secret(3, 31, 6, 3).powerup('armor3', 5, 33);

  // ---------- capela intacta: o último lugar seguro ----------
  m.solid(76, 24, 1, 7).gate('ventre', 76, 31, 3);
  m.carve(77, 27, 12, 7);
  m.checkpoint(83, 33);
  m.item('a-rail', 79, 33).item('health50', 80, 33).item('a-grenade', 86, 33).item('a-dshotgun', 87, 33);

  // ---------- câmara do coração (33 × 17, piso 34) ----------
  // Costelas onde subir para fugir das ondas de choque e das investidas; o vão do meio deixa ver o coração
  m.gate('entrada', 89, 31, 3, { boss: 'entry' }).gate('saida', 123, 31, 3, { boss: 'exit' });
  m.carve(90, 17, 33, 17).bossArena(90, 17, 33, 17);
  m.beam(93, 31, 5).beam(115, 31, 5).beam(100, 28, 4).beam(109, 28, 4).beam(96, 25, 4).beam(113, 25, 4);
  m.enemy('abomination', 112, 33);

  // ---------- depois da luta: a rocha se abre para o mar ----------
  m.carve(124, 26, 13, 8);
  m.exit(136, 31, 1, 3, { to: 'ressaca' });
  return m.write();
}
