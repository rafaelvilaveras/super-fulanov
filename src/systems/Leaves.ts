import Phaser from 'phaser';
import type { LeafLook } from '../art/scenes';
import type { Fx } from './Fx';
import { pixelColor, type Pen } from './PixelFx';

// Folhas soltas no vento dos lugares ao ar livre (`leaves` no scene.json): poucas, em volta da vista, virando enquanto caem.

/** Desenho da folha conforme ela vira (dx, dy) e o quanto a face pega de luz */
const TURNS: [light: number, px: [number, number][]][] = [
  [1, [[0, 0], [1, 0], [2, 0], [1, 1]]], // prettier-ignore
  [0.85, [[0, 1], [1, 1], [1, 0], [2, 0]]], // prettier-ignore
  [0.6, [[1, 0], [1, 1]]], // prettier-ignore
  [0.72, [[0, 0], [1, 0], [1, 1], [2, 1]]], // prettier-ignore
];
/** Viradas por segundo, e o quanto ela balança para os lados e para cima (px) */
const TURN_SPEED = 3.2;
const SWAY = [11, 5] as const;
/** Folga em volta da vista: a folha não nasce à vista quando a câmera anda */
const PAD = 24;

const wrap = (v: number, size: number) => v - Math.floor(v / size) * size;
const shaded = (rgb: number, k: number) => [16, 8, 0].reduce((out, s) => out | (Math.round(((rgb >> s) & 255) * k) << s), 0);

export class Leaves {
  private leaves: { x: number; y: number; near: number; phase: number; faces: number[] }[];

  constructor(
    private scene: Phaser.Scene,
    fx: Fx,
    private look: LeafLook,
  ) {
    this.leaves = Array.from({ length: look.count }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      near: Math.random(),
      phase: Math.random() * 100,
      faces: TURNS.map(([light]) => pixelColor(shaded(look.colors[i % look.colors.length], light))),
    }));
    fx.pixels.paint('matter', Infinity, (pen, _k, ms) => this.drift(pen, ms / 1000));
  }

  private drift(pen: Pen, t: number) {
    const view = this.scene.cameras.main.worldView;
    const [w, h] = [Math.ceil(view.width) + PAD * 2, Math.ceil(view.height) + PAD * 2];
    const [left, top] = [Math.floor(view.x) - PAD, Math.floor(view.y) - PAD];
    for (const { x, y, near, phase, faces } of this.leaves) {
      const pace = 0.7 + near * 0.6;
      const px = x * w + t * this.look.wind * pace + Math.sin(t * 0.9 + phase) * SWAY[0];
      const py = y * h + t * this.look.fall * pace + Math.sin(t * 1.7 + phase * 2) * SWAY[1];
      const turn = Math.floor(t * TURN_SPEED * pace + phase) % TURNS.length;
      const [cx, cy] = [left + wrap(px - left, w), top + wrap(py - top, h)];
      for (const [dx, dy] of TURNS[turn][1]) pen.color(cx + dx, cy + dy, faces[turn]);
    }
  }
}
