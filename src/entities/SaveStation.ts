import Phaser from 'phaser';
import { TILE_SIZE } from '../config';
import { GLOW_DEPTH } from '../systems/Lighting';

/** Ponto de salvar: ao pisar, recupera a vida e grava o progresso (uma vez por visita). */
export class SaveStation extends Phaser.GameObjects.Zone {
  declare body: Phaser.Physics.Arcade.StaticBody;
  used = false;
  private glow: Phaser.GameObjects.Image;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    /** Spawn onde o jogador volta ao carregar este save */
    readonly spawn = 'save',
    /** Fase com cenário: o altar já está desenhado, e só a cruz dele brilha enquanto não for usado */
    private altar = false,
  ) {
    // Zona de toque: 1 tile de largura, 2 de altura, apoiada no chão
    super(scene, x, y - TILE_SIZE, TILE_SIZE, TILE_SIZE * 2);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    if (!altar) scene.add.image(x, y, 'save-pad').setOrigin(0.5, 1);
    this.glow = altar
      ? scene.add.image(x, y - 48, 'glow').setTint(0xffd890).setScale(0.55).setAlpha(0.12).setDepth(GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD)
      : scene.add.image(x, y - 8, 'save-glow').setOrigin(0.5, 1).setAlpha(0.35);
    scene.tweens.add({ targets: this.glow, alpha: altar ? 0.42 : 0.7, duration: 900, yoyo: true, repeat: -1 });
  }

  /** Usado agora, ou o jogador nasceu nele: não salva de novo nesta visita */
  markUsed() {
    this.used = true;
    if (this.altar) this.glow.setVisible(false);
  }

  activate() {
    this.markUsed();
    this.scene.tweens.add({ targets: this.glow, scaleY: 1.6, duration: 150, yoyo: true });
  }
}
