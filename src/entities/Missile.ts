import Phaser from 'phaser';
import type { Target } from '../combat/types';
import { GRAVITY } from '../config';
import type { WeaponDef } from '../data/weapons';
import { ProjectileLook } from './projectileLook';

/** Projétil de qualquer arma (granada, foguete, plasma, ataques de monstro...). Reaproveitado via pool. */
export class Missile extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  def!: WeaponDef;
  owner: Target | null = null;
  /** Aparado: quem o tinha disparado */
  sender: Target | null = null;
  /** Objetos do cenário que já quebrou no caminho */
  plowed = 0;
  private lifeLeft = 0;
  /** Chamado quando o pavio acaba (o Combat decide se explode) */
  onExpire?: (m: Missile) => void;
  private look = new ProjectileLook(this);

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'fx-shots');
  }

  fire(owner: Target | null, def: WeaponDef, x: number, y: number, angle: number) {
    this.def = def;
    this.owner = owner;
    this.sender = null;
    this.plowed = 0;
    const speed = def.speed ?? 300;
    const [vx, vy] = [Math.cos(angle) * speed, Math.sin(angle) * speed];
    this.enableBody(true, x, y, true, true);
    // O desenho vem antes do corpo: a área de acerto fica no centro do quadro dele
    this.look.start(def.texture ?? '', vx, vy);
    const size = def.hitbox ?? 4;
    this.body.setSize(size, size);
    this.body.setAllowGravity(!!def.gravity).setGravityY((Number(def.gravity ?? 1) - 1) * GRAVITY);
    this.body.setBounce(def.bounce ?? 0);
    this.body.setVelocity(vx, vy);
    this.lifeLeft = def.lifetime ?? 1000;
  }

  /** Muda de dono e de rumo no ar (aparado): sai na velocidade `speed` com o dano vezes `mult` */
  turnBack(owner: Target, angle: number, speed: number, mult: number) {
    const { def } = this;
    this.sender = this.owner;
    this.owner = owner;
    this.def = { ...def, damage: Math.round(def.damage * mult), ...(def.splash ? { splash: { ...def.splash, damage: Math.round(def.splash.damage * mult) } } : {}) };
    this.body.setAllowGravity(false);
    this.body.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    this.lifeLeft = 2000;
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
    this.look.update(delta, this.body.velocity.x, this.body.velocity.y);
    this.lifeLeft -= delta;
    if (this.lifeLeft <= 0) this.onExpire?.(this);
  }
}
