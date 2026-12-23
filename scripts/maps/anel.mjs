// Arena PvP — Anel de Câmaras (fechada): seis câmaras, três em cima e três embaixo, ligadas por passagens; no meio, uma
// galeria comprida; e três poços com degraus dos dois lados, que ligam os três andares. Sem becos: de qualquer ponto dá para
// dar a volta.
import { createMap } from './lib.mjs';

const [W, H] = [100, 49];
/** Colunas das câmaras: [onde começa, largura] */
const ROOMS = [
  [2, 26],
  [30, 40],
  [72, 26],
];
/** Teto das câmaras de cima e das de baixo, e a altura delas */
const TOPS = [2, 31];
const TALL = 16;
/** Teto e piso da galeria do meio */
const GALLERY = [21, 28];
/** Coluna em que cada poço começa, e a largura deles */
const WELLS = [4, 46, 88];
const WELL = 8;
/** Degraus de cada poço: [linha, da direita?]; no do meio, uma ponte continua a galeria */
const STEPS = [[44], [41, true], [38], [35, true], [32], [29, true], [26], [23, true], [20]];
const BRIDGED = [[44], [41, true], [38], [35, true], [32], [25, true], [22]];

export default function anel() {
  const m = createMap('arena-01', W, H, { carved: true, doubleJump: true });
  for (const top of TOPS) {
    for (const [x, w] of ROOMS) m.carve(x, top, w, TALL);
    for (const x of [28, 70]) m.carve(x, top + TALL - 5, 2, 5);
  }
  m.carve(WELLS[0], GALLERY[0], WELLS[2] + WELL - WELLS[0], GALLERY[1] - GALLERY[0]);
  for (const x of WELLS) {
    m.carve(x, TOPS[0] + TALL, WELL, TOPS[1] - TOPS[0] - TALL);
    for (const [y, right] of x === WELLS[1] ? BRIDGED : STEPS) m.beam(right ? x + WELL - 3 : x, y, 3);
  }
  m.beam(WELLS[1], GALLERY[1], WELL);

  // Plataformas: em cima, espelhos, trono e jardim; na galeria, duas sacadas; embaixo, cofre, capela e bombas
  m.beam(14, 14, 6).beam(21, 11, 5).beam(13, 8, 6).beam(4, 6, 5).beam(22, 5, 4);
  m.beam(32, 14, 6).beam(62, 14, 6).beam(39, 11, 6).beam(55, 11, 6).beam(44, 7, 12).beam(33, 6, 5).beam(62, 6, 5);
  m.beam(74, 14, 6).beam(81, 11, 5).beam(74, 8, 5).beam(89, 6, 6);
  m.beam(26, 25, 6).beam(68, 25, 6);
  m.beam(15, 43, 6).beam(21, 40, 5).beam(14, 37, 6).beam(21, 34, 5);
  m.beam(33, 43, 6).beam(61, 43, 6).beam(38, 39, 6).beam(56, 39, 6).beam(32, 35, 5).beam(63, 35, 5);
  m.beam(74, 43, 6).beam(80, 40, 5).beam(74, 37, 5).beam(81, 34, 5);
  // Arcas de mármore na galeria: cobertura de quem atravessa
  for (const x of [18, 38, 60, 80]) m.solid(x, GALLERY[1] - 2, 2, 2);

  m.spawn('dm1', 24, 17).spawn('dm2', 6, 5).spawn('dm3', 32, 17).spawn('dm4', 67, 17).spawn('dm5', 74, 17).spawn('dm6', 96, 17);
  m.spawn('dm7', 96, 46).spawn('dm8', 44, 46).spawn('dm9', 26, 46).spawn('dm10', 22, 27).spawn('dm11', 77, 27);

  // Poderes, armadura e vida
  m.item('mega', 49, 6).item('quad', 41, 10).item('haste', 23, 4).item('regen', 23, 33).item('invis', 91, 5).item('shield', 58, 38);
  m.item('armorHeavy', 50, 46).item('armorVest', 16, 13).item('armorVest', 82, 39);
  m.item('armorShard', 36, 17).item('armorShard', 64, 17).item('armorShard', 36, 46).item('armorShard', 64, 46);
  m.item('armorShard', 34, 27).item('armorShard', 65, 27);
  m.item('health25', 20, 17).item('health25', 78, 17).item('health25', 24, 46).item('health25', 78, 46).item('health50', 57, 10);
  m.item('health25', 42, 27).item('health25', 57, 27);
  m.item('health5', 16, 36).item('health5', 76, 36).item('health5', 76, 7);
  // Armas (w-random: sorteada a cada vez que aparece; as mais fortes são mais raras) e munição
  for (const [x, y] of [[14, 17], [15, 7], [17, 42], [83, 10], [40, 38], [64, 5], [76, 42], [35, 5], [34, 34], [28, 24], [71, 24]]) m.item('w-random', x, y);
  m.item('a-rocket', 76, 13).item('a-rail', 64, 13).item('a-shotgun', 23, 10).item('a-lightning', 35, 42);
  m.item('a-plasma', 83, 33).item('a-grenade', 23, 39).item('a-mg', 34, 13).item('a-rocket', 65, 34);
  return m.write();
}
