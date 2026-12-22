import Phaser from 'phaser';
import type { PowerUpDef } from '../data/powerups';

/** Item coletável flutuando sobre o ponto do mapa. */
export class PowerUp extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    readonly id: string,
    readonly def: PowerUpDef,
  ) {
    super(scene, x, y - 16, def.texture);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.body.setAllowGravity(false);
    if (def.kind === 'armorUp') this.body.setSize(48, 48); // a roupa é estreita: área de coleta folgada
    scene.tweens.add({ targets: this, y: this.y - 6, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  collect() {
    this.disableBody(true, false);
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      scale: 2.5,
      alpha: 0,
      duration: 300,
      onComplete: () => this.destroy(),
    });
  }
}
