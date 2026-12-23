import Phaser from 'phaser';
import { ITEMS_SHEET, showItem } from '../art/items';
import { lightingOf } from '../systems/Lighting';

/** Altura em que o item flutua sobre o ponto do mapa */
const FLOAT = 18;
/** Área de coleta dos itens do atlas (o quadro tem folga em volta) */
const ITEM_BODY = 24;

/** Brilho suave na cor do item, atrás dele e embaixo da escuridão: não entrega o que está num segredo ainda tapado */
export function addAura(scene: Phaser.Scene, x: number, y: number, color: number) {
  return scene.add.image(x, y, 'glow').setTint(color).setAlpha(0.3).setScale(0.45).setBlendMode(Phaser.BlendModes.ADD);
}

/** Item que se pega uma vez só: flutua com um brilho na cor dele e, ao ser pego, cresce e some */
export class Floating extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  private aura: Phaser.GameObjects.Image;

  /** `look` = item do atlas ou textura própria (art/items.ts); com `frame`, é a textura desse quadro */
  constructor(scene: Phaser.Scene, x: number, y: number, look: string, color: number, frame?: string) {
    super(scene, x, y - FLOAT, frame ? look : ITEMS_SHEET, frame);
    this.aura = addAura(scene, this.x, this.y, color);
    scene.add.existing(this);
    if (!frame) showItem(this, look);
    scene.physics.add.existing(this);
    this.body.setAllowGravity(false);
    if (this.texture.key === ITEMS_SHEET) this.body.setSize(ITEM_BODY, ITEM_BODY);
    lightingOf(scene)?.shade?.(this);
    scene.tweens.add({ targets: [this, this.aura], y: this.y - 5, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  collect() {
    const parts = [this, this.aura];
    this.body.enable = false;
    this.scene.tweens.killTweensOf(parts);
    this.scene.tweens.add({ targets: parts, scale: 2, alpha: 0, duration: 250, onComplete: () => parts.forEach((p) => p.destroy()) });
  }
}
