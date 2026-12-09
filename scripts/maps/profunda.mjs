// Arena PvP — Masmorra Profunda (fechada). Três andares de corredores ligados por escadas de vigas,
// salas pequenas nas pontas, grades (bloqueiam o corpo, deixam passar tiros) e pilares de cobertura.
// Sem abismo. Mais vida e armadura espalhadas; o Desintegrador fica num canto arriscado. Espelhada.
import { createMap } from './lib.mjs';

const W = 84;
const H = 44;
/** Piso de cada andar (o jogador fica na linha de cima) */
const FLOORS = [12, 24, 36];

export default function profunda() {
  const m = createMap('profunda', W, H, { carved: true, doubleJump: true });
  const both = (fn, x, w) => {
    fn(x, w);
    fn(W - x - w, w);
  };
  const pointBoth = (fn, x, y) => {
    fn(x, y);
    fn(W - 1 - x, y);
  };

  // Andares (8 de altura)
  for (const f of FLOORS) m.carve(1, f - 8, W - 2, 8);

  // Escadas de vigas entre os andares: nas pontas e no centro (vão de 4 no piso + degraus)
  const ladder = (x, w) => {
    for (const f of FLOORS.slice(0, 2)) {
      m.carve(x, f, w, 4);
      m.beam(x, f, w).beam(x, f + 4, w);
    }
  };
  both(ladder, 6, 4);
  ladder(40, 4);
  // Degrau no meio de cada andar para alcançar as vigas (vão de 8 do piso à viga de cima)
  for (const f of FLOORS.slice(1)) {
    both((x, w) => m.beam(x, f - 4, w), 6, 4);
    m.beam(40, f - 4, 4);
  }

  // Pilares de cobertura em cada andar e grades entre salas
  for (const f of FLOORS) {
    both((x, w) => m.solid(x, f - 3, w, 3), 20, 2);
    both((x, w) => m.grate(x, f - 3, 3, w), 30, 1);
  }

  // Spawns: 2 por andar e 2 nos cantos de cima
  FLOORS.forEach((f, i) => pointBoth((x, y) => m.spawn(`dm${i * 2 + (x < W / 2 ? 1 : 2)}`, x, y), 14, f - 1));
  pointBoth((x, y) => m.spawn(`dm${x < W / 2 ? 7 : 8}`, x, y), 3, 11);

  // Itens
  const [f1, f2, f3] = FLOORS.map((f) => f - 1);
  m.item('mega', 41, f2);
  m.item('w-disintegrator', 2, f3); // canto de baixo, longe de tudo
  m.item('quad', 81, f3);
  m.item('armorHeavy', 42, f1).item('armorVest', 25, f3).item('armorVest', 58, f3);
  m.item('w-random', 17, f1).item('w-random', 66, f1).item('w-random', 26, f2).item('w-random', 57, f2).item('w-random', 36, f3).item('w-random', 47, f3);
  m.item('w-rocket', 46, f1).item('w-rail', 37, f1);
  m.item('a-rocket', 12, f2).item('a-rail', 71, f2).item('a-shotgun', 24, f1).item('a-mg', 59, f1);
  m.item('a-plasma', 12, f3).item('a-lightning', 71, f3).item('a-grenade', 28, f2).item('a-rocket', 55, f2);
  for (const f of [f1, f2, f3]) m.item('health25', 34, f).item('health25', 49, f);
  m.item('armorShard', 18, f2).item('armorShard', 65, f2).item('regen', 81, f1).item('invis', 2, f2);

  // Decoração
  for (const f of FLOORS) {
    m.torch(4, f - 4).torch(79, f - 4).torch(42, f - 6);
    m.skull(26, f - 1).blood(55, f - 1).alcove(33, f - 1).alcove(50, f - 1);
    m.chain(16, f - 8, 3).chain(67, f - 8, 3);
  }
  return m.write();
}
