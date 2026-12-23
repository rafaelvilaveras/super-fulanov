import type Phaser from 'phaser';
import { INK, write } from './type';

const W = 19;
const H = 24;
const GAP = 4;

/** O código da sala: cada letra grande na sua placa. (x, y) = meio */
export class LetterPlates {
  private g: Phaser.GameObjects.Graphics;
  private letters: Phaser.GameObjects.BitmapText[];
  private left: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    private y: number,
    private count: number,
  ) {
    this.left = x - (count * (W + GAP) - GAP) / 2;
    this.g = scene.add.graphics();
    this.letters = Array.from({ length: count }, (_, i) =>
      write(scene, this.left + i * (W + GAP) + W / 2, y, '', { face: 'titulo', color: INK.gold, align: 0.5 }),
    );
  }

  /** `typing`: a placa da próxima letra fica acesa */
  show(text: string, typing = false) {
    const { g, y } = this;
    g.clear();
    for (let i = 0; i < this.count; i++) {
      const x = this.left + i * (W + GAP);
      const [full, next] = [i < text.length, typing && i === text.length];
      g.fillStyle(0x07050a, 0.9).fillRect(x, y - H / 2, W, H);
      g.fillStyle(next ? INK.gold : full ? 0x9a7a48 : INK.iron);
      g.fillRect(x, y - H / 2, W, 0.5).fillRect(x, y + H / 2 - 0.5, W, 0.5);
      g.fillRect(x, y - H / 2, 0.5, H).fillRect(x + W - 0.5, y - H / 2, 0.5, H);
      g.fillStyle(full ? 0x2a1a14 : 0x100c14).fillRect(x + 1.5, y - H / 2 + 1.5, W - 3, H - 3);
      if (next) g.fillStyle(INK.gold).fillRect(x + 5, y + H / 2 - 5, W - 10, 0.5);
      this.letters[i].setText(text[i] ?? '');
    }
  }

  destroy() {
    this.g.destroy();
    for (const l of this.letters) l.destroy();
  }
}
