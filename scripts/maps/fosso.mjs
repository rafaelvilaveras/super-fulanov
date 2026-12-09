// Fase 4 — Fosso do Abismo. Armas: Escopeta Dupla, Lança-foguetes.
// Caverna larga com fossos (saem-se com pulo duplo) e pilares. O portão de sangue (Z) fecha o fundo do fosso.
// Jump pads em dois estágios sobem até a ponte alta (X); a chave de sangue fica no fim dela (Y),
// e de lá se despenca direto ao lado do portão.
import { dress } from './dress.mjs';
import { createMap } from './lib.mjs';

/** Fosso: buraco no piso; raso o bastante para sair com pulo duplo (onde não dá, espinhos no fundo) */
function pit(m, x, w) {
  m.carve(x, 30, w, 5);
}

export default function fosso() {
  const m = createMap('fosso', 160, 36, { carved: true });
  // Caverna: teto mais baixo no começo, alto a partir da ponte (piso na linha 30)
  m.carve(1, 8, 73, 22).carve(74, 3, 85, 27);

  // Começo
  m.spawn('start', 3, 29);
  m.torch(5, 26).checkpoint(10, 29);
  m.enemy('gunner', 14, 29).enemy('carcass', 22, 20, { air: true });
  pit(m, 18, 6);
  m.beam(20, 27, 2);
  m.enemy('brute', 34, 29);
  m.item('health25', 28, 29);
  // Segredo: viga no piso (agachar + pulo) leva a uma câmara embaixo
  m.beam(36, 30, 1).carve(32, 31, 8, 2).secret(32, 31, 8, 2).powerup('mk-dshotgun', 34, 32).powerup('hpUp3', 38, 32);

  // Abismo largo com dois pilares
  pit(m, 42, 14);
  m.solid(46, 26, 3, 9).solid(51, 24, 3, 11);
  m.spikes(49, 34, 2); // vão entre os pilares: fundo sem saída, os espinhos impedem de ficar preso
  // Enxame sobre o abismo
  m.enemy('carcass', 49, 18, { air: true }).enemy('carcass', 54, 16, { air: true }).enemy('carcass', 45, 14, { air: true }).enemy('carcass', 52, 12, { air: true });
  m.checkpoint(60, 29);
  m.weapon('dshotgun', 58, 29); // Escopeta Dupla: 1ª arma da fase
  dress(m, 1, 41, 30, 8, 1);

  // Fundo do fosso: Lança-foguetes entre dois abismos
  // Pad de baixo: sobe ~12 tiles, passando da viga; o de cima lança para a direita, até a ponte alta (antes do teto baixo)
  m.jumppad(64, 29, 2, { vy: -1200 });
  m.beam(66, 19, 6, { high: true }).jumppad(70, 18, 2, { vx: 250, vy: -1000 }); // só pelo jump pad de baixo
  pit(m, 76, 8);
  m.weapon('rocket', 88, 29);
  m.item('a-rocket', 91, 29);
  m.enemy('spitter', 86, 29).enemy('brute', 106, 29).enemy('fallen', 94, 29);
  pit(m, 96, 8);
  m.beam(99, 27, 2, { high: true }); // pedra no meio do abismo: pulo de lado
  m.item('a-rocket', 112, 29).item('a-dshotgun', 110, 29);

  // Ponte alta (piso na linha 12): chave de sangue no fim, de onde se cai ao lado do portão
  m.solid(74, 12, 40, 1);
  m.enemy('ghoul', 82, 11).enemy('herald', 96, 11).enemy('carcass', 104, 7, { air: true }).enemy('carcass', 92, 6, { air: true });
  m.item('health25', 90, 11);
  // Câmara pendurada sob a ponte: viga no piso da ponte (agachar + pulo)
  m.solid(96, 13, 8, 3).carve(97, 13, 6, 2).beam(99, 12, 2).secret(97, 13, 6, 2).powerup('mk-rocket', 100, 14);
  m.key('sangue', 112, 11);
  m.torch(108, 8).chain(86, 3, 3).chain(102, 3, 3);

  // Portão de sangue (Z): parede do teto até ele
  m.solid(119, 3, 1, 24).gate('fosso', 119, 27, 3, { key: 'sangue' }).torch(117, 26);

  // Depois do portão
  m.checkpoint(123, 29);
  m.enemy('brute', 134, 29).enemy('carcass', 140, 22, { air: true }).enemy('carcass', 144, 18, { air: true }).enemy('herald', 148, 29);
  pit(m, 138, 5);
  m.beam(139, 27, 3);
  m.item('a-rocket', 128, 29).item('health25', 152, 29);
  dress(m, 120, 158, 30, 3, 2);
  m.torch(156, 26).exit(158, 27, 1, 3, { to: 'fundicao' });
  return m.write();
}
