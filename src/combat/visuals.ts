import Phaser from 'phaser';
import { WEAPONS, type WeaponId } from '../data/weapons';
import { sfx } from '../systems/Audio';
import type { Fx } from '../systems/Fx';

/**
 * Efeito visual/sonoro de combate, serializável: quem simula (solo ou host) desenha e,
 * no multiplayer, repassa aos clientes, que só desenham.
 */
export type Visual =
  /** Disparo: som da arma + faísca na boca do cano */
  | { k: 'shot'; w: WeaponId; x: number; y: number; dx: number; dy: number }
  | { k: 'tracer'; x1: number; y1: number; x2: number; y2: number; c: number; w: number; d: number }
  | { k: 'beam'; x1: number; y1: number; x2: number; y2: number; c: number }
  /** Faísca (tiro na parede, lâmina); `snd` toca o som de impacto */
  | { k: 'spark'; x: number; y: number; snd?: boolean }
  | { k: 'boom'; x: number; y: number; r: number; c: number }
  /** Estilhaços de quem morreu */
  | { k: 'burst'; x: number; y: number; c: number };

const BEAM_SOUND_MS = 150;

/** Desenha os efeitos de combate na cena. */
export class VisualRenderer {
  private lastBeamSound = 0;

  constructor(
    private scene: Phaser.Scene,
    private fx: Fx,
  ) {}

  render(v: Visual) {
    switch (v.k) {
      case 'shot':
        sfx.weapon(v.w);
        this.fx.muzzle(v.x, v.y, v.dx, v.dy, WEAPONS[v.w].color);
        break;
      case 'tracer': {
        const g = this.scene.add.graphics().setDepth(9);
        g.lineStyle(v.w, v.c, 1).lineBetween(v.x1, v.y1, v.x2, v.y2);
        this.scene.tweens.add({ targets: g, alpha: 0, duration: v.d, onComplete: () => g.destroy() });
        break;
      }
      case 'beam':
        this.beam(v.x1, v.y1, v.x2, v.y2, v.c);
        break;
      case 'spark':
        this.fx.spark(v.x, v.y);
        if (v.snd) sfx.wallHit();
        break;
      case 'boom': {
        const big = v.r >= 30;
        this.fx.explosion(v.x, v.y, v.r, v.c);
        sfx.explode(big);
        if (big) this.scene.cameras.main.shake(90, 0.004);
        break;
      }
      case 'burst':
        this.fx.burst(v.x, v.y, v.c);
        break;
    }
  }

  /** Feixe elétrico em zigue-zague, redesenhado a cada tique da arma. */
  private beam(x1: number, y1: number, x2: number, y2: number, color: number) {
    const g = this.scene.add.graphics().setDepth(9);
    // Zigue-zague a cada ~10 px, para o feixe longo não ficar liso
    const segments = Math.max(4, Math.round(Math.hypot(x2 - x1, y2 - y1) / 10));
    const nx = -(y2 - y1);
    const ny = x2 - x1;
    const len = Math.hypot(nx, ny) || 1;
    const points: Phaser.Math.Vector2[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const jitter = i === 0 || i === segments ? 0 : Phaser.Math.FloatBetween(-2.5, 2.5);
      points.push(new Phaser.Math.Vector2(x1 + (x2 - x1) * t + (nx / len) * jitter, y1 + (y2 - y1) * t + (ny / len) * jitter));
    }
    g.lineStyle(1, color, 1).strokePoints(points);
    g.lineStyle(1, 0xf4f4f4, 0.6).lineBetween(x1, y1, x2, y2);
    this.scene.time.delayedCall(60, () => g.destroy());
    // Som contínuo do feixe, sem repetir a cada tique
    const now = this.scene.time.now;
    if (now - this.lastBeamSound >= BEAM_SOUND_MS) {
      sfx.weapon('lightning');
      this.lastBeamSound = now;
    }
  }
}
