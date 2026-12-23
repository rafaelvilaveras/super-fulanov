import Phaser from 'phaser';
import { makeLevelTextures } from '../art/levelArt';
import { PX } from '../art/sprites';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    this.makePlaceholderTextures();
    makeLevelTextures(this);
    this.scene.start('Preload');
  }

  /**
   * Texturas simples dos objetos (os personagens ficam em art/sprites.ts).
   * Desenhadas na grade original e ampliadas PX vezes, como o resto da arte provisória.
   */
  private makePlaceholderTextures() {
    const g = this.add.graphics();
    const rect = (color: number, x: number, y: number, w: number, h: number, alpha = 1) =>
      g.fillStyle(color, alpha).fillRect(x * PX, y * PX, w * PX, h * PX);
    const texture = (key: string, w: number, h: number) => {
      g.generateTexture(key, w * PX, h * PX);
      g.clear();
    };

    // Pixel das partículas
    rect(0xffffff, 0, 0, 2, 2);
    texture('pixel', 2, 2);

    // Mira do mouse
    rect(0xf4f4f4, 3, 0, 1, 2);
    rect(0xf4f4f4, 3, 5, 1, 2);
    rect(0xf4f4f4, 0, 3, 2, 1);
    rect(0xf4f4f4, 5, 3, 2, 1);
    texture('crosshair', 7, 7);

    g.destroy();
  }
}
