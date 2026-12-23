import type Phaser from 'phaser';
import type { HudMatch } from './hud';
import { INK, piece, write } from './type';

const W = 190;
const LINE = 17;

/** Do melhor para o pior: mais frags e, no empate, menos mortes */
export const byRank = (a: HudMatch['rows'][number], b: HudMatch['rows'][number]) => b.frags - a.frags || a.deaths - b.deaths;

/** Placar: retrato, nome, frags e mortes de cada um, do melhor para o pior. (x, y) = meio da linha dos títulos */
export function scoreTable(scene: Phaser.Scene, x: number, y: number, rows: HudMatch['rows'], me: string) {
  const [left, frags, deaths] = [x - W / 2, x + W / 2 - 46, x + W / 2 - 4];
  const g = scene.add.graphics();
  const parts: Phaser.GameObjects.GameObject[] = [
    g,
    write(scene, left + 26, y, 'JOGADOR', { color: INK.iron }),
    write(scene, frags, y, 'FRAGS', { color: INK.iron, align: 1 }),
    write(scene, deaths, y, 'MORTES', { color: INK.iron, align: 1 }),
  ];
  [...rows].sort(byRank).forEach((r, i) => {
    const at = y + 13 + i * LINE;
    const mine = r.id === me;
    g.fillStyle(mine ? INK.gold : INK.iron, mine ? 0.14 : 0.1).fillRect(left, at - LINE / 2 + 0.5, W, LINE - 1);
    const color = mine ? INK.gold : INK.bone;
    parts.push(
      piece(scene, left + 11, at, `retrato-${r.sheet}`),
      write(scene, left + 26, at, r.name, { color }),
      write(scene, frags, at, String(r.frags), { face: 'menu', color, align: 1 }),
      write(scene, deaths, at, String(r.deaths), { face: 'menu', color: INK.dim, align: 1 }),
    );
  });
  return scene.add.container(0, 0, parts);
}
