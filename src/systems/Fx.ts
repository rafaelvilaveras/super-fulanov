import Phaser from 'phaser';
import { ZOOM } from '../config';

/** Partículas de "juice": faísca do tiro, poeira do pouso, explosão de inimigo. */
export class Fx {
  private emitters = new Map<string, Phaser.GameObjects.Particles.ParticleEmitter>();

  constructor(private scene: Phaser.Scene) {}

  private emitter(name: string, config: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig) {
    let e = this.emitters.get(name);
    if (!e) {
      e = this.scene.add.particles(0, 0, 'pixel', { emitting: false, ...config }).setDepth(10);
      this.emitters.set(name, e);
    }
    return e;
  }

  /** Faísca na boca do canhão, na direção do tiro. */
  muzzle(x: number, y: number, dirX: number, dirY: number, tint = 0xffcd75) {
    // Arredonda o ângulo para reaproveitar emissores (no máximo 8 direções por cor)
    const angle = Math.round(Phaser.Math.RadToDeg(Math.atan2(dirY, dirX)) / 45) * 45;
    this.emitter(`muzzle${angle}-${tint}`, {
      speed: { min: 30, max: 90 },
      angle: { min: angle - 30, max: angle + 30 },
      lifespan: 120,
      scale: { start: 1, end: 0 },
      tint,
    }).explode(4, x, y);
  }

  /** Tiro batendo na parede. */
  spark(x: number, y: number) {
    this.emitter('spark', {
      speed: { min: 20, max: 60 },
      lifespan: 150,
      scale: { start: 1, end: 0 },
      tint: [0xffcd75, 0xf4f4f4],
    }).explode(5, x, y);
  }

  /** Poeira nos pés (pouso e pulo duplo). */
  dust(x: number, y: number, count = 6) {
    this.emitter('dust', {
      speedX: { min: -40, max: 40 },
      speedY: { min: -25, max: -5 },
      lifespan: 260,
      alpha: { start: 0.8, end: 0 },
      tint: 0x94b0c2,
    }).explode(count, x, y);
  }

  /** Explosão de arma: clarão no raio de dano + estilhaços. */
  explosion(x: number, y: number, radius: number, tint: number) {
    const flash = this.scene.add.circle(x, y, radius, tint, 0.45).setDepth(10);
    const core = this.scene.add.circle(x, y, radius * 0.45, 0xf4f4f4, 0.9).setDepth(10);
    this.scene.tweens.add({
      targets: [flash, core],
      alpha: 0,
      scale: 1.25,
      duration: 220,
      onComplete: () => {
        flash.destroy();
        core.destroy();
      },
    });
    this.burst(x, y, tint);
  }

  /** Texto curto subindo e sumindo (item pego, dano). */
  popText(x: number, y: number, text: string, color = '#f4f4f4') {
    const t = this.scene.add
      .text(x, y, text, { fontFamily: 'monospace', fontSize: '7px', color, stroke: '#1a1c2c', strokeThickness: 2, resolution: ZOOM })
      .setOrigin(0.5)
      .setDepth(11);
    this.scene.tweens.add({ targets: t, y: y - 12, alpha: 0, delay: 300, duration: 600, onComplete: () => t.destroy() });
  }

  /** Explosão colorida (inimigo morto). */
  burst(x: number, y: number, tint: number) {
    this.emitter(`burst${tint}`, {
      speed: { min: 40, max: 120 },
      lifespan: 400,
      gravityY: 300,
      scale: { start: 1.5, end: 0 },
      tint,
    }).explode(14, x, y);
  }
}
