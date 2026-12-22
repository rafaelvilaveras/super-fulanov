import Phaser from 'phaser';
import { ZOOM } from '../config';
import { GLOW_DEPTH, OVERLAY_DEPTH } from './Lighting';

/** Raio da textura 'glow' */
const GLOW_R = 64;
const FIRE = [0xfff1a8, 0xffb13b, 0xe0561f];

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
      speed: { min: 60, max: 180 },
      angle: { min: angle - 30, max: angle + 30 },
      lifespan: 120,
      scale: { start: 1, end: 0 },
      tint,
    }).explode(4, x, y);
  }

  /** Tiro batendo na parede. */
  spark(x: number, y: number) {
    this.emitter('spark', {
      speed: { min: 40, max: 120 },
      lifespan: 150,
      scale: { start: 1, end: 0 },
      tint: [0xffcd75, 0xf4f4f4],
    }).explode(5, x, y);
  }

  /** Poeira nos pés (pouso e pulo duplo). */
  dust(x: number, y: number, count = 6) {
    this.emitter('dust', {
      speedX: { min: -80, max: 80 },
      speedY: { min: -50, max: -10 },
      lifespan: 260,
      alpha: { start: 0.8, end: 0 },
      tint: 0x94b0c2,
    }).explode(count, x, y);
  }

  /** Explosão de arma: clarão no raio de dano + estilhaços. */
  explosion(x: number, y: number, radius: number, tint: number) {
    const scene = this.scene;
    // Explosivo (foguete, granada): fogo; energia esverdeada/azulada (Desintegrador): a cor da arma
    const fire = ((tint >> 16) & 255) >= ((tint >> 8) & 255);
    const [hot, mid, edge] = fire ? FIRE : [0xffffff, tint, Phaser.Display.Color.ValueToColor(tint).darken(30).color];
    const glow = (gx: number, gy: number, color: number, r: number, alpha: number, depth = GLOW_DEPTH, add = true) => {
      const img = scene.add.image(gx, gy, 'glow').setTint(color).setAlpha(alpha).setScale(r / GLOW_R).setDepth(depth);
      if (add) img.setBlendMode(Phaser.BlendModes.ADD);
      return img;
    };
    const fade = (target: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics, props: object, duration: number, delay = 0) =>
      scene.tweens.add({ targets: target, ...props, alpha: 0, duration, delay, ease: 'Quad.out', onComplete: () => target.destroy() });

    // Clarão branco curto
    const flash = glow(x, y, hot, radius * 1.2, 0.9);
    fade(flash, { scale: (radius * 1.5) / GLOW_R }, 140);
    // Bola de fogo: bolhas que crescem e esfriam
    const blobs = Phaser.Math.Clamp(Math.round(radius / 12), 4, 10);
    for (let i = 0; i < blobs; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * radius * 0.45;
      const r = radius * Phaser.Math.FloatBetween(0.35, 0.6);
      const b = glow(x + Math.cos(a) * d, y + Math.sin(a) * d, i % 3 === 0 ? hot : i % 3 === 1 ? mid : edge, r, 0.8);
      fade(b, { scale: (r * 1.6) / GLOW_R, x: b.x + Math.cos(a) * d * 0.6, y: b.y + Math.sin(a) * d * 0.6 - 6 }, Phaser.Math.Between(260, 420));
    }
    // Anel de choque na cor da arma
    const ring = scene.add.graphics().setDepth(GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD);
    const state = { r: radius * 0.3 };
    scene.tweens.add({
      targets: state,
      r: radius,
      duration: 220,
      ease: 'Quad.out',
      onUpdate: (tw) => {
        const k = 1 - tw.progress;
        ring.clear().lineStyle(2 + 4 * k, tint, 0.7 * k).strokeCircle(x, y, state.r);
      },
      onComplete: () => ring.destroy(),
    });
    // Fumaça escura subindo (no mundo, sob a escuridão)
    for (let i = 0; i < Math.round(blobs * 0.7); i++) {
      const sx = x + Phaser.Math.FloatBetween(-0.4, 0.4) * radius;
      const r = radius * Phaser.Math.FloatBetween(0.3, 0.5);
      const s = glow(sx, y + Phaser.Math.FloatBetween(-0.2, 0.2) * radius, 0x2a2420, r, 0, 9, false);
      scene.tweens.add({ targets: s, alpha: 0.55, duration: 160, delay: 120 });
      fade(s, { y: s.y - radius * 0.8, scale: (r * 2) / GLOW_R }, 900, 280);
    }
    // Fagulhas e estilhaços
    this.emitter(`blast-${mid}`, {
      speed: { min: radius * 2, max: radius * 6 },
      lifespan: { min: 300, max: 600 },
      gravityY: 500,
      scale: { start: 1.2, end: 0 },
      tint: [hot, mid, edge],
      blendMode: Phaser.BlendModes.ADD,
    })
      .setDepth(GLOW_DEPTH)
      .explode(Phaser.Math.Clamp(Math.round(radius / 3), 10, 40), x, y);
  }

  /** Texto curto subindo e sumindo (item pego, dano). */
  popText(x: number, y: number, text: string, color = '#f4f4f4') {
    const t = this.scene.add
      .text(x, y, text, { fontFamily: 'monospace', fontSize: '14px', color, stroke: '#1a1c2c', strokeThickness: 4, resolution: ZOOM })
      .setOrigin(0.5)
      .setDepth(OVERLAY_DEPTH);
    this.scene.tweens.add({ targets: t, y: y - 24, alpha: 0, delay: 300, duration: 600, onComplete: () => t.destroy() });
  }

  /** Explosão colorida (inimigo morto). */
  burst(x: number, y: number, tint: number) {
    this.emitter(`burst${tint}`, {
      speed: { min: 80, max: 240 },
      lifespan: 400,
      gravityY: 600,
      scale: { start: 1.5, end: 0 },
      tint,
    }).explode(14, x, y);
  }
}
