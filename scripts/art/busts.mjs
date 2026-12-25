// Os retratos do HUD: a cabeça de cada roupa, esculpida maior que no jogo e recortada num círculo (o aro da moldura cobre a beira). O
// ícone do jogo usa o mesmo desenho, maior e sem recorte.
import { SHAPES } from './bake.mjs';
import { develop } from './develop.mjs';
import { model, move, render, scale } from './sculpt.mjs';
import { rig } from './skeleton.mjs';

/** Raio do recorte e quanto a cabeça cresce */
const R = 14;
const K = 2.15;
const SIZE = R * 2 + 4;
/** Olhando para a direita e um pouco para quem vê */
const POSE = { lean: 4, head: 2, back: { t: 10, k: 10 }, front: { t: -8, k: 6 } };

export const BUSTS = SHAPES.flatMap(({ looks }) => looks.map(([key]) => `retrato-${key}`));
export const BUST_SHAPES = SHAPES.map((_, i) => i);

/** Os retratos de uma forma, um por cor. Com `size`, sem recorte e deste tamanho, ampliado `zoom` vezes e `drop` px mais embaixo */
export function bust(shape, { size, zoom: k = K, drop = 0 } = {}) {
  const { outfit, looks } = SHAPES[shape];
  const m = model();
  const at = rig(POSE, { ...outfit.rig, yaw: 38 });
  outfit.body(m, at, 0);
  outfit.pad(m, at, at.shF, -1);
  outfit.pad(m, at, at.shN, 1);
  // As estampas são escritas no tamanho do jogo
  for (const g of m.groups) {
    const { paint } = g;
    if (paint)
      g.paint = (p, n) =>
        paint(
          p.map((v) => v / k),
          n,
        );
  }
  scale(m, k);
  const side = size ?? SIZE;
  const c = side / 2;
  move(m, c - (at.head[0] + 0.6) * k, c - (at.head[1] + 1.5) * k + drop);
  const buf = render(m, side, side, { ss: 3, shadowLen: 24 });
  if (!size) {
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) if (Math.hypot(x + 0.5 - c, y + 0.5 - c) > R) buf.px[y][x] = null;
    buf.spots = buf.spots.filter((s) => Math.hypot(s.p[0] - c, s.p[1] - c) < R - 1);
  }
  return looks.map(([, mats]) => ({ ...develop(buf, mats, { outline: 'nenhum' }), w: side, h: side, ox: c, oy: c }));
}
