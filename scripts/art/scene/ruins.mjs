// Paredes em ruínas ao ar livre: o que sobrou de uma capela ou de uma torre, com as janelas, as colunas e o alto esfarelado.
import { column, wall as stoneWall } from './architecture.mjs';
import { crumble, tracery } from './gothic.mjs';
import { fbm } from './noise.mjs';
import { opening } from './ornaments.mjs';
import { TILE as T } from './plan.mjs';

/**
 * Levanta a parede entre as colunas x0 e x1 (tiles), com o pé na linha `floor`: `line(t)` = altura que sobrou (px) com t de
 * 0 a 1; `windows` = [coluna, meia largura, altura em que o arco nasce, lancetas, peitoril]; `columns` = colunas; `tall` =
 * maior altura
 */
export function ruin(s, x0, x1, floor, seed, line, { windows = [], columns = [], tall = 300, moss = 0.2 } = {}) {
  const px = (v) => Math.round(v * T);
  const [xa, xb, y1] = [px(x0), px(x1), floor * T];
  return s.paint([xa - 20, y1 - tall, xb + 20, y1], (R, where) => {
    const stones = s.wallStones;
    stoneWall(R, xa, y1 - tall, xb, y1, stones, { seed, moss, where });
    for (const [tx, half, spring, lights, sill] of windows) {
      opening(R, px(tx), half, y1 - spring, half * 1.25, y1, { seed: seed + tx, sill });
      if (lights) tracery(R, px(tx), half, y1 - spring, half * 1.25, y1 - sill, { lights, seed: seed + tx, gone: 0.18 });
    }
    for (const tx of columns) column(R, px(tx), y1 - 214, y1, 11, { flutes: 5, seed: px(tx) });
    crumble(R, xa - 20, y1 - tall, xb + 20, y1, stones, (x) => y1 - line((x - xa) / (xb - xa)) - (fbm(x, seed, 60, 13) - 0.5) * 56, 5);
  });
}
