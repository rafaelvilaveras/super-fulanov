// Chamas dos cenários: pixel art animada que se repete sem emenda (o ruído dá uma volta inteira por ciclo).
import { hash } from './noise.mjs';

/** Ruído suave em 2D que se repete a cada `period` no segundo eixo */
function looped(x, y, period, seed) {
  const [x0, y0] = [Math.floor(x), Math.floor(y)];
  let [fx, fy] = [x - x0, y - y0];
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const wrap = (v) => ((v % period) + period) % period;
  const at = (i, j) => hash(x0 + i, wrap(y0 + j), seed);
  return (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy;
}

const FIRE = [
  [0.72, 0xfff7c7],
  [0.46, 0xffd15c],
  [0.22, 0xfa8024],
  [0, 0xb82e12],
];
/** Quadros da chama da tocha: folha horizontal { w, h, px } (px = 0xAARRGGBB) */
export function flameSheet({ w = 16, h = 26, frames = 12 } = {}) {
  const px = new Uint32Array(w * frames * h);
  for (let f = 0; f < frames; f++) {
    const t = f / frames;
    for (let j = 0; j < h; j++) {
      const y = 1 - (j + 0.5) / h; // 0 na base, 1 na ponta
      const sway = (looped(0.5, y * 2.6 - t * 5, 5, 3) - 0.5) * (0.25 + y * 1.1) * w * 0.62;
      const width = (0.78 - 0.1 * y) * (1 - y) ** 0.62 * (0.8 + 0.3 * looped(3, t * 4, 4, 9)) + 0.02;
      for (let i = 0; i < w; i++) {
        const x = (i + 0.5 - w / 2 - sway) / (w / 2);
        const a = 1 - Math.abs(x) / width - 0.25 * looped(i * 0.4, y * 5 - t * 7, 7, 17);
        if (a <= 0) continue;
        const heat = a * (1.15 - y * 0.72);
        px[j * w * frames + f * w + i] = (0xff000000 | FIRE.find(([min]) => heat > min || !min)[1]) >>> 0;
      }
    }
  }
  return { w: w * frames, h, px };
}

/** Chama de vela: dois ou três pixels que balançam */
export function candleSheet() {
  const [w, h, frames] = [3, 5, 6];
  const px = new Uint32Array(w * frames * h);
  const put = (f, x, y, c) => (px[y * w * frames + f * w + x] = (0xff000000 | c) >>> 0);
  const lean = [1, 1, 2, 1, 1, 0]; // para onde a ponta se inclina
  lean.forEach((x, f) => {
    put(f, 1, 3, 0xffeb9e);
    put(f, 1, 4, 0xffb84c);
    put(f, x, 2, f % 3 === 1 ? 0xffd070 : 0xffb84c);
    if (f % 2) put(f, x, 1, 0xf08030);
  });
  return { w: w * frames, h, px };
}
