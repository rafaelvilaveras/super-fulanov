import Phaser from 'phaser';
import { SPRITES } from '../art/sprites';
import type { Hit, Target } from '../combat/types';
import { COLORS, CRAWLER } from '../config';

/** Inimigo de patrulha: anda até a parede ou a beirada e vira. */
export class Crawler extends Phaser.Physics.Arcade.Sprite implements Target {
  declare body: Phaser.Physics.Arcade.Body;
  readonly damage = CRAWLER.damage;
  readonly fxColor = COLORS.crawler;
  private hp: number = CRAWLER.hp;
  private dir: 1 | -1 = -1;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private ground: Phaser.Tilemaps.TilemapLayer,
  ) {
    super(scene, x, y, SPRITES.crawler.key, 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1);
    const { width, height } = SPRITES.crawler;
    this.body.setSize(CRAWLER.width, CRAWLER.height, false);
    this.body.setOffset((width - CRAWLER.width) / 2, height - CRAWLER.height);
    this.play('crawler-walk');
  }

  preUpdate(time: number, delta: number) {
    super.preUpdate(time, delta);
    if (!this.active) return;

    const onFloor = this.body.blocked.down;
    const hitWall = (this.dir < 0 && this.body.blocked.left) || (this.dir > 0 && this.body.blocked.right);
    // Olha o tile logo à frente e abaixo dos pés: se não houver chão, é beirada
    const aheadX = this.x + this.dir * (CRAWLER.width / 2 + 1);
    const noFloorAhead = onFloor && !this.ground.getTileAtWorldXY(aheadX, this.y + 2);
    if (hitWall || noFloorAhead) this.dir = this.dir > 0 ? -1 : 1;

    this.body.setVelocityX(onFloor ? this.dir * CRAWLER.speed : 0);
    this.setFlipX(this.dir > 0);
  }

  get alive() {
    return this.active && this.hp > 0;
  }

  /** Leva um golpe (sem empurrão: é pesado e grudado no chão). Retorna true se morreu. */
  takeHit(hit: Hit) {
    if (!this.alive) return false;
    this.hp = hit.instakill ? 0 : this.hp - hit.damage;
    this.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.scene.time.delayedCall(60, () => this.active && this.clearTint().setTintMode(Phaser.TintModes.MULTIPLY));
    if (this.hp > 0) return false;
    this.die();
    return true;
  }

  private die() {
    this.disableBody(false, false);
    this.active = false;
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scaleY: 0.2,
      duration: 160,
      onComplete: () => this.destroy(),
    });
  }
}
