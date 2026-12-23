import Phaser from 'phaser';
import { altarCandles, FITTINGS } from '../art/scenes';
import { TILE_SIZE } from '../config';
import { addFlame } from '../systems/Backdrop';
import { GLOW_DEPTH, lightingOf } from '../systems/Lighting';

/** Altura da cruz do altar e raio da luz das velas dele */
const CROSS_UP = 48;
const CANDLES_R = 90;

/** Altar de salvar: ao pisar, recupera a vida e grava o progresso (uma vez por visita). A cruz brilha até lá */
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
    /** Fase com cenário: o altar e as velas dele já estão no desenho (systems/Backdrop.ts) */
    private painted = false,
  ) {
    // Zona de toque: 1 tile de largura, 2 de altura, apoiada no chão
    super(scene, x, y - TILE_SIZE, TILE_SIZE, TILE_SIZE * 2);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    if (!painted) scene.add.image(x, y, FITTINGS, 'altar');
    this.glow = scene.add
      .image(x, y - CROSS_UP, 'glow')
      .setTint(0xffd890)
      .setScale(0.55)
      .setAlpha(0.12)
      .setDepth(GLOW_DEPTH)
      .setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: this.glow, alpha: 0.42, duration: 900, yoyo: true, repeat: -1 });
  }

  /** Usado agora, ou o jogador nasceu nele: não salva de novo nesta visita */
  markUsed() {
    this.used = true;
    this.glow.setVisible(false);
    if (this.painted) return;
    const { scene, x } = this;
    const floor = this.y + TILE_SIZE;
    for (const [dx, dy] of altarCandles(scene)) addFlame(scene, x + dx, floor + dy, 'candle').setDepth(GLOW_DEPTH);
    lightingOf(scene)?.add(x, floor - CROSS_UP, CANDLES_R);
  }
}
