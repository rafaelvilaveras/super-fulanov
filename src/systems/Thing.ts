import Phaser from 'phaser';
import type { Shape } from '../combat/types';

/**
 * Coisa do cenário que um golpe pega: o que quebra (systems/Clutter.ts) e o que balança (systems/Swings.ts). O `body` tem a
 * forma do corpo de um alvo: os golpes de perto o medem do mesmo jeito.
 */
export abstract class Thing {
  readonly body: Shape;

  /** `left, top, w, h` = a caixa dela no mundo */
  constructor(left: number, top: number, w: number, h: number) {
    this.body = {
      x: left,
      y: top,
      left,
      top,
      right: left + w,
      bottom: top + h,
      halfWidth: w / 2,
      center: new Phaser.Math.Vector2(left + w / 2, top + h / 2),
    };
  }
}

/** Em que ponto do caminho (0 a 1) a reta entra na caixa (Infinity: não entra) */
export function entry({ left, right, top, bottom }: Shape, x0: number, y0: number, x1: number, y1: number) {
  let [from, to] = [0, 1];
  for (const [p, d, lo, hi] of [
    [x0, x1 - x0, left, right],
    [y0, y1 - y0, top, bottom],
  ]) {
    if (Math.abs(d) < 1e-6) {
      if (p < lo || p > hi) return Infinity;
      continue;
    }
    const [a, b] = [(lo - p) / d, (hi - p) / d];
    from = Math.max(from, Math.min(a, b));
    to = Math.min(to, Math.max(a, b));
  }
  return from <= to ? from : Infinity;
}
