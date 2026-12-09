import Phaser from 'phaser';
import { makeLevelTextures } from '../art/levelArt';
import { PX } from '../art/sprites';
import { COLORS } from '../config';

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
    const circle = (color: number, x: number, y: number, r: number, alpha = 1) =>
      g.fillStyle(color, alpha).fillCircle(x * PX, y * PX, r * PX);
    const texture = (key: string, w: number, h: number) => {
      g.generateTexture(key, w * PX, h * PX);
      g.clear();
    };

    // Pixel das partículas
    rect(0xffffff, 0, 0, 2, 2);
    texture('pixel', 2, 2);

    // Estação de save: base + brilho
    rect(COLORS.savePad, 0, 0, 16, 4);
    rect(COLORS.saveGlow, 2, 0, 12, 1);
    texture('save-pad', 16, 4);
    rect(COLORS.saveGlow, 0, 0, 12, 20, 0.5);
    texture('save-glow', 12, 20);

    // Alvo de treino: boneco com cabeça (8 px de cima) e centro do peito marcado
    rect(0x5d275d, 2, 0, 8, 8);
    rect(0x94b0c2, 3, 1, 6, 6);
    rect(0xb13e53, 5, 3, 2, 2);
    rect(0x5d275d, 4, 7, 4, 2);
    rect(0x5d275d, 1, 8, 10, 14);
    rect(0x94b0c2, 2, 9, 8, 12);
    circle(0xb13e53, 6, 14, 3);
    circle(0xf4f4f4, 6, 14, 1);
    texture('dummy', 12, 22);

    // Mira do mouse
    rect(0xf4f4f4, 3, 0, 1, 2);
    rect(0xf4f4f4, 3, 5, 1, 2);
    rect(0xf4f4f4, 0, 3, 2, 1);
    rect(0xf4f4f4, 5, 3, 2, 1);
    texture('crosshair', 7, 7);

    g.destroy();
  }
}
