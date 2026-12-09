import Phaser from 'phaser';
import type { Target } from '../combat/types';
import type { WeaponDef } from '../data/weapons';
import { ProjectileLook } from './projectileLook';

/** Projétil de qualquer arma (granada, foguete, plasma, ataques de monstro...). Reaproveitado via pool. */
export class Missile extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  def!: WeaponDef;
  owner: Target | null = null;
  private lifeLeft = 0;
  /** Chamado quando o pavio acaba (o Combat decide se explode) */
  onExpire?: (m: Missile) => void;
  private look = new ProjectileLook(this);

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'bolt');
  }

  fire(owner: Target | null, def: WeaponDef, x: number, y: number, angle: number) {
    this.def = def;
    this.owner = owner;
    this.look.start(def.texture ?? 'bolt', def.color);
    this.enableBody(true, x, y, true, true);
    const size = def.hitbox ?? 4;
    this.body.setSize(size, size);
    this.body.setAllowGravity(!!def.gravity);
    this.body.setBounce(def.bounce ?? 0);
    const speed = def.speed ?? 300;
    this.body.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    this.setRotation(def.gravity ? 0 : angle);
    this.lifeLeft = def.lifetime ?? 1000;
  }

  kill() {
    this.disableBody(true, true);
    this.look.stop();
  }

  destroy(fromScene?: boolean) {
    this.look.destroy();
    super.destroy(fromScene);
  }

  preUpdate(time: number, delta: number) {
    super.preUpdate(time, delta);
    if (!this.active) return;
    if (this.def.gravity) this.rotation += delta * 0.015; // granada girando
    this.look.update(delta, this.body.velocity.x);
    this.lifeLeft -= delta;
    if (this.lifeLeft <= 0) this.onExpire?.(this);
  }
}
