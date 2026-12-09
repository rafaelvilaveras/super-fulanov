import Phaser from 'phaser';
import { WEAPONS, type WeaponId } from '../data/weapons';
import { sfx } from '../systems/Audio';
import type { Fx } from '../systems/Fx';
import { Gore } from '../systems/Gore';
import { GLOW_DEPTH, lightingOf } from '../systems/Lighting';
import { getSetting } from '../systems/Settings';

/**
 * Efeito visual/sonoro de combate, serializável: quem simula (solo ou host) desenha e,
 * no multiplayer, repassa aos clientes, que só desenham.
 */
export type Visual =
  /** Disparo: som da arma + faísca na boca do cano */
  | { k: 'shot'; w: WeaponId; x: number; y: number; dx: number; dy: number; /** cor da faísca (arma com upgrade) */ c?: number }
  /** `lv`: nível de upgrade da arma (Mk III solta brasas ao longo do tiro) */
  | { k: 'tracer'; w: WeaponId; x1: number; y1: number; x2: number; y2: number; c: number; lv?: number }
  | { k: 'beam'; x1: number; y1: number; x2: number; y2: number; c: number; lv?: number }
  /** Faísca (tiro na parede, lâmina); `snd` toca o som de impacto */
  | { k: 'spark'; x: number; y: number; snd?: boolean }
  | { k: 'boom'; x: number; y: number; r: number; c: number }
  /** Estilhaços de quem morreu */
  | { k: 'burst'; x: number; y: number; c: number }
  /** Jato de sangue (n gotas, cor c) na direção (dx, dy) */
  | { k: 'blood'; x: number; y: number; dx: number; dy: number; n: number; c: number }
  /** Corpo despedaçado: n pedaços */
  | { k: 'gibs'; x: number; y: number; n: number; c: number };

const BEAM_SOUND_MS = 150;

/** Desenha os efeitos de combate na cena. */
export class VisualRenderer {
  private lastBeamSound = 0;

  /** Volume de um som no mundo: cheio perto da câmera, some aos poucos fora da tela */
  private loudness(x: number, y: number) {
    const view = this.scene.cameras.main.worldView;
    const d = Math.hypot(x - view.centerX, (y - view.centerY) * 1.3);
    return Phaser.Math.Clamp(1.15 - d / 700, 0, 1);
  }

  private gore: Gore;

  constructor(
    private scene: Phaser.Scene,
    private fx: Fx,
    ground: Phaser.Tilemaps.TilemapLayer,
  ) {
    this.gore = new Gore(scene, ground);
  }

  render(v: Visual) {
    switch (v.k) {
      case 'shot':
        sfx.weapon(v.w, this.loudness(v.x, v.y));
        this.fx.muzzle(v.x, v.y, v.dx, v.dy, v.c ?? WEAPONS[v.w].color);
        lightingOf(this.scene)?.flash(v.x, v.y, 60, 90);
        break;
      case 'tracer':
        if (v.w === 'rail') this.rail(v.x1, v.y1, v.x2, v.y2, v.c);
        else this.streak(v.x1, v.y1, v.x2, v.y2, v.c, v.w === 'shotgun' || v.w === 'dshotgun');
        if (v.lv) this.embers(v.x1, v.y1, v.x2, v.y2, v.lv);
        break;
      case 'beam':
        this.beam(v.x1, v.y1, v.x2, v.y2, v.c);
        if (v.lv) this.embers(v.x1, v.y1, v.x2, v.y2, v.lv);
        lightingOf(this.scene)?.flash(v.x1, v.y1, 50, 60);
        break;
      case 'spark':
        this.fx.spark(v.x, v.y);
        if (v.snd) sfx.wallHit();
        break;
      case 'boom': {
        const big = v.r >= 60;
        this.fx.explosion(v.x, v.y, v.r, v.c);
        lightingOf(this.scene)?.flash(v.x, v.y, v.r * 2, 350);
        sfx.explode(big, this.loudness(v.x, v.y));
        if (big) this.scene.cameras.main.shake(90, 0.004);
        break;
      }
      case 'burst':
        this.fx.burst(v.x, v.y, v.c);
        break;
      // Com o sangue desligado (preferência de cada jogador), viram faísca e estilhaços
      case 'blood':
        if (getSetting('blood')) this.gore.spray(v.x, v.y, v.dx, v.dy, v.n, v.c);
        else this.fx.spark(v.x, v.y);
        break;
      case 'gibs':
        if (getSetting('blood')) {
          this.gore.burst(v.x, v.y, v.n, v.c);
          sfx.gib();
        } else this.fx.burst(v.x, v.y, v.c);
        break;
    }
  }

  private emberEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;

  /** Brasas que se soltam ao longo do tiro de arma com upgrade (poucas no Mk II, muitas no Mk III) */
  private embers(x1: number, y1: number, x2: number, y2: number, level: number) {
    if (!this.emberEmitter?.active) {
      this.emberEmitter = this.scene.add
        .particles(0, 0, 'pixel', {
          emitting: false,
          blendMode: Phaser.BlendModes.ADD,
          tint: [0xff6a20, 0xff8a30, 0xffd060],
          scale: { start: 0.9, end: 0 },
          lifespan: { min: 250, max: 520 },
          speedX: { min: -20, max: 20 },
          speedY: { min: -50, max: -10 },
          gravityY: 40,
        })
        .setDepth(GLOW_DEPTH);
    }
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const step = level >= 2 ? 34 : 70;
    for (let d = Phaser.Math.Between(0, step); d < dist; d += step) {
      const t = d / dist;
      this.emberEmitter.emitParticleAt(x1 + (x2 - x1) * t + Phaser.Math.Between(-2, 2), y1 + (y2 - y1) * t + Phaser.Math.Between(-2, 2));
    }
  }

  /** Camada de brilho (aditiva, acima da escuridão) para os tiros instantâneos */
  private glowLayer() {
    return this.scene.add.graphics().setDepth(GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD);
  }

  /**
   * Bala traçante (Metralhadora) ou bago (Escopeta): um risco curto e quente que corre do cano
   * até o ponto de impacto, com halo na cor da arma.
   */
  private streak(x1: number, y1: number, x2: number, y2: number, color: number, pellet: boolean) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    if (dist < 1) return;
    const g = this.glowLayer();
    const len = pellet ? 14 : 30;
    const speed = pellet ? 2600 : 3200; // px/s
    const ux = (x2 - x1) / dist;
    const uy = (y2 - y1) / dist;
    const state = { d: 0 };
    this.scene.tweens.add({
      targets: state,
      d: dist + len,
      duration: ((dist + len) / speed) * 1000,
      onUpdate: () => {
        const head = Math.min(dist, state.d);
        const tail = Math.max(0, state.d - len);
        g.clear();
        if (head <= tail) return;
        const ax = x1 + ux * tail;
        const ay = y1 + uy * tail;
        const bx = x1 + ux * head;
        const by = y1 + uy * head;
        g.lineStyle(pellet ? 4 : 5, color, 0.25).lineBetween(ax, ay, bx, by);
        g.lineStyle(pellet ? 1.5 : 2, color, 0.9).lineBetween(ax, ay, bx, by);
        g.lineStyle(1, 0xfff6d0, 1).lineBetween(x1 + ux * (tail + (head - tail) * 0.5), y1 + uy * (tail + (head - tail) * 0.5), bx, by);
      },
      onComplete: () => g.destroy(),
    });
  }

  /** Trilho: feixe grosso de núcleo branco com espiral na cor da arma, que afina e some */
  private rail(x1: number, y1: number, x2: number, y2: number, color: number) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    if (dist < 1) return;
    const g = this.glowLayer();
    const ux = (x2 - x1) / dist;
    const uy = (y2 - y1) / dist;
    const phase = Math.random() * Math.PI * 2;
    const state = { t: 0 };
    const draw = () => {
      const k = 1 - state.t;
      g.clear();
      g.lineStyle(12 * k, color, 0.18 * k).lineBetween(x1, y1, x2, y2);
      g.lineStyle(5 * k, color, 0.6 * k).lineBetween(x1, y1, x2, y2);
      g.lineStyle(Math.max(1, 2 * k), 0xffffff, k).lineBetween(x1, y1, x2, y2);
      // Espiral: abre conforme some
      const amp = 4 + state.t * 6;
      g.fillStyle(color, 0.9 * k);
      for (let d = 0; d < dist; d += 3) {
        const o = Math.sin(d / 7 + phase) * amp;
        g.fillRect(x1 + ux * d - uy * o - 1, y1 + uy * d + ux * o - 1, 2, 2);
      }
    };
    draw();
    this.scene.tweens.add({ targets: state, t: 1, duration: 500, ease: 'Quad.out', onUpdate: draw, onComplete: () => g.destroy() });
    // Clarão ao longo do feixe
    const light = lightingOf(this.scene);
    if (light) for (let d = 0; d <= dist; d += 90) light.flash(x1 + ux * d, y1 + uy * d, 55, 300);
  }

  /** Feixe elétrico em zigue-zague com ramificações, redesenhado a cada tique da arma. */
  private beam(x1: number, y1: number, x2: number, y2: number, color: number) {
    const g = this.glowLayer();
    // Zigue-zague a cada ~20 px, para o feixe longo não ficar liso
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const segments = Math.max(4, Math.round(dist / 20));
    const len = dist || 1;
    const nx = -(y2 - y1) / len;
    const ny = (x2 - x1) / len;
    const points: Phaser.Math.Vector2[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const jitter = i === 0 || i === segments ? 0 : Phaser.Math.FloatBetween(-6, 6);
      points.push(new Phaser.Math.Vector2(x1 + (x2 - x1) * t + nx * jitter, y1 + (y2 - y1) * t + ny * jitter));
    }
    g.lineStyle(8, color, 0.18).strokePoints(points);
    g.lineStyle(3, color, 0.85).strokePoints(points);
    g.lineStyle(1, 0xffffff, 1).strokePoints(points);
    // Ramificações curtas saindo de pontos ao acaso
    for (let b = 0; b < Math.min(4, segments >> 2); b++) {
      const p = points[Phaser.Math.Between(1, segments - 1)];
      const side = Math.random() < 0.5 ? -1 : 1;
      const fork = [p];
      for (let s = 1; s <= 3; s++) {
        const q = fork[s - 1];
        fork.push(new Phaser.Math.Vector2(q.x + ((x2 - x1) / len) * 7 + nx * side * Phaser.Math.FloatBetween(2, 7), q.y + ((y2 - y1) / len) * 7 + ny * side * Phaser.Math.FloatBetween(2, 7)));
      }
      g.lineStyle(2, color, 0.6).strokePoints(fork);
    }
    this.scene.time.delayedCall(60, () => g.destroy());
    // Luz ao longo do feixe (cada tique renova)
    const light = lightingOf(this.scene);
    if (light) for (let d = 0; d <= dist; d += 110) light.flash(x1 + ((x2 - x1) / len) * d, y1 + ((y2 - y1) / len) * d, 50, 90);
    // Som contínuo do feixe, sem repetir a cada tique
    const now = this.scene.time.now;
    if (now - this.lastBeamSound >= BEAM_SOUND_MS) {
      sfx.weapon('lightning');
      this.lastBeamSound = now;
    }
  }
}
