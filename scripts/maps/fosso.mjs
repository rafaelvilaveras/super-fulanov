// Fase 4 — Fosso do Abismo. Armas: Escopeta Dupla, Lança-foguetes.
// Caverna natural embaixo da catedral. Da boca (acima, à esquerda) cai-se no abismo; no fundo, a gruta dos cogumelos leva
// ao salão do gigante, fechado pelo portão de sangue (Z). Jump pads em dois estágios sobem até a ponte alta (X); a chave
// fica no fim dela (Y), e de lá se despenca ao lado do portão.
import { createMap } from './lib.mjs';

export default function fosso() {
  const m = createMap('fosso', 154, 48, { carved: true });
  m.cavern([
    [1, 13, 20], [9, 11, 20], [16, 8, 20], // boca da caverna
    [22, 5, 42], [34, 3, 42], [48, 5, 42], [57, 9, 42], [58, 35, 42], // abismo
    [62, 34, 40], [71, 35, 41], // gruta dos cogumelos
    [75, 9, 41], [81, 5, 45], [88, 4, 40], [98, 4, 45], [105, 5, 40], [116, 8, 40], [118, 33, 40], // salão do gigante
    [121, 31, 40], [129, 25, 38], [135, 21, 42], [140, 19, 35], [147, 21, 32], [153, 22, 32], // subida até a fundição
  ]);

  // ---------- boca da caverna e abismo ----------
  m.spawn('start', 3, 19);
  m.item('health25', 17, 19);
  // Pilar de pedra no meio, com um túnel no pé; à direita, a saliência do tanque de vida
  m.solid(32, 23, 7, 2).solid(33, 25, 5, 14).solid(43, 3, 4, 8).solid(45, 38, 4, 4);
  m.solid(50, 19, 8, 2).solid(52, 21, 6, 2).solid(55, 23, 3, 3);
  // O que sobrou da ponte: a travessia por cima exige pulo duplo; quem cai volta pelas tábuas da parede
  m.beam(22, 20, 4, { high: true }).beam(42, 21, 3, { high: true });
  m.beam(27, 37, 3, { high: true }).beam(22, 32, 3, { high: true }).beam(27, 27, 3, { high: true });
  m.powerup('hpUp3', 55, 18);
  m.enemy('gunner', 36, 22);
  m.enemy('carcass', 29, 12, { air: true }).enemy('carcass', 40, 11, { air: true }).enemy('carcass', 48, 13, { air: true });
  m.enemy('carcass', 40, 28, { air: true }).enemy('carcass', 30, 32, { air: true });
  m.weapon('dshotgun', 29, 41); // Escopeta Dupla: 1ª arma da fase
  m.item('a-dshotgun', 42, 41).item('health25', 55, 41);
  m.enemy('brute', 51, 41);
  // Segredo: a parede do fundo, à esquerda de onde se cai, é falsa
  m.fakewall(20, 39, 2, 3).carve(11, 39, 9, 3).secret(11, 39, 9, 3).powerup('mk-dshotgun', 13, 41);

  // ---------- gruta dos cogumelos ----------
  m.checkpoint(66, 39);

  // ---------- salão do gigante ----------
  // Pad de baixo: sobe ~12 tiles, passando da viga; o de cima lança para a direita, até a ponte alta
  m.jumppad(76, 40, 2, { vy: -1200 });
  m.beam(79, 30, 5, { high: true }).jumppad(82, 29, 2, { vx: 245, vy: -1250 });
  m.weapon('rocket', 91, 39);
  m.item('a-rocket', 94, 39);
  m.enemy('spitter', 96, 39).enemy('fallen', 106, 39).enemy('brute', 111, 39);
  m.solid(100, 43, 3, 2);
  m.item('a-rocket', 115, 39).item('a-dshotgun', 114, 39);
  // Ponte alta: pedra nas pontas e tábuas no meio
  m.solid(88, 18, 8, 2).solid(89, 20, 5, 1).beam(96, 18, 8, { high: true }).solid(104, 18, 10, 1);
  m.enemy('ghoul', 93, 17).enemy('herald', 105, 17).enemy('carcass', 100, 9, { air: true }).enemy('carcass', 109, 10, { air: true });
  m.item('health25', 90, 17);
  // Segredo: câmara pendurada na ponta da ponte, com viga no piso (agachar + pulo)
  m.solid(104, 19, 8, 3).carve(105, 19, 6, 2).beam(107, 18, 2).secret(105, 19, 6, 2).powerup('mk-rocket', 109, 20);
  m.key('sangue', 112, 17);
  // Portão de sangue (Z), numa passagem de pedra
  m.solid(118, 4, 3, 33).gate('fosso', 119, 37, 3, { key: 'sangue' });

  // ---------- subida até a fundição ----------
  m.checkpoint(126, 39);
  m.item('a-rocket', 131, 37).item('health25', 141, 34);
  m.beam(136, 37, 3);
  m.enemy('carcass', 138, 27, { air: true }).enemy('carcass', 144, 24, { air: true });
  m.enemy('brute', 144, 34).enemy('herald', 149, 31);
  m.exit(152, 29, 1, 3, { to: 'fundicao' });
  return m.write();
}
