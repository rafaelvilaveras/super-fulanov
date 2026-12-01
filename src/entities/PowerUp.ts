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
    super(scene, x, y - 8, 'powerup');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.body.setAllowGravity(false);
    this.setTint(def.color);
    scene.tweens.add({ targets: this, y: this.y - 3, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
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
