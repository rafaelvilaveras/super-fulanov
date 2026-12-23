import type Phaser from 'phaser';
import { UI_WIDTH } from '../config';

// Enfeites desenhados das telas e do HUD: losangos, filetes e faixas.

type Pen = Phaser.GameObjects.Graphics;

/** Losango cheio, de raio `r`, na cor de agora */
export function diamond(g: Pen, x: number, y: number, r: number) {
  g.fillTriangle(x - r, y, x, y - r, x + r, y).fillTriangle(x - r, y, x, y + r, x + r, y);
}

/** Faixa escura de fora a fora, esfumada em cima e embaixo, para o texto se destacar de qualquer paisagem */
export function band(g: Pen, y: number, half: number, force: number) {
  for (let d = -half; d < half; d += 0.5)
    g.fillStyle(0x040308, force * Math.min(1, 1.7 * (1 - Math.abs(d / half)))).fillRect(0, y + d, UI_WIDTH, 0.5);
}

/** Filete que sai do meio para os dois lados e termina em losangos; `open` = quanto dele já se abriu (0 a 1) */
export function rule(g: Pen, x: number, y: number, half: number, color: number, open = 1) {
  g.fillStyle(color, 0.8);
  const reach = 5 + (half - 5) * open;
  for (const side of [-1, 1]) {
    const [from, to] = [x + side * 5, x + side * reach];
    g.fillRect(Math.min(from, to), y - 0.25, Math.abs(to - from), 0.5);
    diamond(g, to, y, 1.5);
  }
  g.fillStyle(color);
  diamond(g, x, y, 2);
}
