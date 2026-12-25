import Phaser from 'phaser';
import { Turning } from '../../art/turning';
import { lightingOf } from '../../systems/Lighting';
import type { Enemy } from './Enemy';

const { Clamp: clamp } = Phaser.Math;

/** Bate na rocha a mais que isto (px/s) e sente */
const IMPACT = 240;
/** Quem é levado não corre mais que isto (px/s): acima de 960, a física atravessa a rocha */
const PULL_MAX = 900;
/** Solto por mais que isto (ms), volta a si onde estiver */
const LOOSE_MS = 2600;
/** Tempo entre duas batidas de quem está sendo girado (ms) */
const BRUISE_MS = 260;

/** Quem segura ou arremessou fica sabendo das batidas */
export interface Handler {
  /** Bateu na rocha com esta velocidade (px/s) */
  onSlam(enemy: Enemy, speed: number, loose: boolean): void;
  /** Solto e rápido, encostou em outro */
  onBump(enemy: Enemy, speed: number): void;
}

/**
 * Monstro nas mãos de alguém ou voando pelo ar: a cabeça dele para, o corpo de física continua (não atravessa rocha) e quem
 * aparece é uma cópia que gira. Pousando, volta a si meio tonto.
 */
export class Puppet {
  /** Solto no ar (falso: alguém o segura) */
  loose = false;
  readonly doll: Turning;
  private angle = 0;
  private spin = 0;
  private age = 0;
  private bruised = 0;
  private last = new Phaser.Math.Vector2();
  private over = false;

  constructor(
    readonly enemy: Enemy,
    private handler: Handler,
  ) {
    enemy.puppet?.end(0);
    enemy.stagger(200);
    enemy.anims.stop();
    const { body } = enemy;
    // O giro é em volta do meio do corpo
    const left = enemy.x - enemy.width * enemy.originX;
    const top = enemy.y - enemy.height * enemy.originY;
    this.doll = new Turning(enemy.scene, enemy, { x: Math.round(body.center.x - left), y: Math.round(body.center.y - top) });
    lightingOf(enemy.scene)?.shade?.(this.doll.image);
    enemy.setVisible(false);
    enemy.puppet = this;
    body.setAllowGravity(false);
    enemy.once('died', this.vanish, this);
    enemy.once(Phaser.GameObjects.Events.DESTROY, this.vanish, this);
    this.pose();
  }

  /** Leva o meio do corpo para (x, y), inclinado de `lean` (radianos) */
  carry(x: number, y: number, delta: number, lean = 0) {
    const { center } = this.enemy.body;
    const rate = delta > 0 ? 700 / delta : 0;
    const [vx, vy] = [(x - center.x) * rate, (y - center.y) * rate];
    const fast = Math.max(1, Math.hypot(vx, vy) / PULL_MAX);
    this.enemy.body.setVelocity(vx / fast, vy / fast);
    this.angle = lean;
  }

  /** Arrasta com esta velocidade (px/s), inclinado de `lean` (radianos) */
  drag(vx: number, vy: number, lean = 0) {
    this.enemy.body.setVelocity(vx, vy);
    this.angle = lean;
  }

  /** Solta no ar */
  hurl(vx: number, vy: number, spin = Math.sign(vx || 1) * 11) {
    this.loose = true;
    this.age = 0;
    this.spin = spin;
    this.enemy.body.setAllowGravity(true).setVelocity(vx, vy);
    this.last.set(vx, vy);
  }

  /** A cada quadro, no lugar da cabeça do monstro */
  update(delta: number) {
    if (this.over) return;
    const { enemy, last } = this;
    const { body } = enemy;
    this.age += delta;
    this.bruised -= delta;
    const speed = last.length();
    const { down, up, left, right } = body.blocked;
    // Só conta a parede para onde ele ia
    const hit = (down && last.y > 0) || (up && last.y < 0) || (left && last.x < 0) || (right && last.x > 0);
    const into = Math.max(down || up ? Math.abs(last.y) : 0, left || right ? Math.abs(last.x) : 0);
    last.copy(body.velocity);
    if (this.loose) {
      this.angle += (this.spin * delta) / 1000;
      if (speed > 200) this.handler.onBump(enemy, speed);
      if (this.over) return;
      if (hit && into > IMPACT) this.handler.onSlam(enemy, into, true);
      if (this.over || !enemy.alive) return;
      if ((down && this.age > 60) || this.age > LOOSE_MS) return this.end(750);
      if (hit) body.setVelocityX(body.velocity.x * 0.4);
    } else if (hit && into > IMPACT && this.bruised <= 0) {
      this.bruised = BRUISE_MS;
      this.handler.onSlam(enemy, into, false);
      if (this.over || !enemy.alive) return;
    }
    this.pose();
  }

  private pose() {
    const { x, y } = this.enemy.body.center;
    this.doll.image.setPosition(Math.round(x), Math.round(y)).setAlpha(this.enemy.alpha);
    this.doll.turn(this.angle);
  }

  /** Volta a si, tonto por `ms` */
  end(ms: number) {
    if (this.over) return;
    const { enemy } = this;
    this.vanish();
    enemy.puppet = null;
    enemy.setVisible(true);
    enemy.body.setVelocity(clamp(enemy.body.velocity.x, -120, 120), Math.min(enemy.body.velocity.y, 60));
    enemy.afterGroup();
    if (ms) enemy.stagger(ms);
  }

  /** Tira a cópia de cena */
  private vanish() {
    if (this.over) return;
    this.over = true;
    this.enemy.off('died', this.vanish, this).off(Phaser.GameObjects.Events.DESTROY, this.vanish, this);
    this.doll.destroy();
  }
}
