import Phaser from 'phaser';
import { makeSprites } from '../art/sprites';
import { COLORS } from '../config';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    makeSprites(this);
    this.makePlaceholderTextures();
    this.scene.start('Preload');
  }

  /** Texturas simples dos objetos (os personagens ficam em art/sprites.ts). */
  private makePlaceholderTextures() {
    const g = this.add.graphics();

    // Pixel das partículas
    g.fillStyle(0xffffff).fillRect(0, 0, 2, 2);
    g.generateTexture('pixel', 2, 2);
    g.clear();

    // Power-up: orbe branco (a cor vem do tint de cada item)
    g.fillStyle(0xffffff).fillCircle(5, 5, 5);
    g.fillStyle(0x000000, 0.25).fillCircle(6, 6, 2);
    g.generateTexture('powerup', 10, 10);
    g.clear();

    // Estação de save: base + brilho
    g.fillStyle(COLORS.savePad).fillRect(0, 0, 16, 4);
    g.fillStyle(COLORS.saveGlow).fillRect(2, 0, 12, 1);
    g.generateTexture('save-pad', 16, 4);
    g.clear();
    g.fillStyle(COLORS.saveGlow, 0.5).fillRect(0, 0, 12, 20);
    g.generateTexture('save-glow', 12, 20);
    g.clear();

    // Projéteis (desenhados apontando para a direita; o Missile gira conforme a mira)
    g.fillStyle(0xffcd75).fillRect(0, 0, 6, 2);
    g.generateTexture('bolt', 6, 2);
    g.clear();
    g.fillStyle(0x94b0c2).fillRect(0, 0, 6, 3);
    g.fillStyle(0xb13e53).fillRect(4, 0, 2, 3);
    g.fillStyle(0xef7d57).fillRect(0, 1, 1, 1);
    g.generateTexture('rocket', 6, 3);
    g.clear();
    g.fillStyle(0x257179).fillRect(0, 0, 4, 4);
    g.fillStyle(0x38b764).fillRect(1, 1, 2, 2);
    g.generateTexture('grenade', 4, 4);
    g.clear();
    g.fillStyle(0x41a6f6).fillCircle(2, 2, 2);
    g.fillStyle(0xf4f4f4).fillRect(1, 1, 2, 2);
    g.generateTexture('plasma', 4, 4);
    g.clear();
    g.fillStyle(0x38b764, 0.6).fillCircle(5, 5, 5);
    g.fillStyle(0xa7f070).fillCircle(5, 5, 3);
    g.fillStyle(0xf4f4f4).fillCircle(5, 5, 1);
    g.generateTexture('glob', 10, 10);
    g.clear();

    // Alvo de treino: boneco com cabeça (8 px de cima) e centro do peito marcado
    g.fillStyle(0x5d275d).fillRect(2, 0, 8, 8);
    g.fillStyle(0x94b0c2).fillRect(3, 1, 6, 6);
    g.fillStyle(0xb13e53).fillRect(5, 3, 2, 2);
    g.fillStyle(0x5d275d).fillRect(4, 7, 4, 2).fillRect(1, 8, 10, 14);
    g.fillStyle(0x94b0c2).fillRect(2, 9, 8, 12);
    g.fillStyle(0xb13e53).fillCircle(6, 14, 3);
    g.fillStyle(0xf4f4f4).fillCircle(6, 14, 1);
    g.generateTexture('dummy', 12, 22);
    g.clear();

    // Mira do mouse
    g.fillStyle(0xf4f4f4);
    g.fillRect(3, 0, 1, 2).fillRect(3, 5, 1, 2).fillRect(0, 3, 2, 1).fillRect(5, 3, 2, 1);
    g.generateTexture('crosshair', 7, 7);

    g.destroy();
  }
}
