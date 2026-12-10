import Phaser from 'phaser';
import { GLOW_DEPTH, lightingOf } from '../systems/Lighting';

/** Duração do golpe (ms): sai, estala na ponta e volta */
const LASH_MS = 260;
/** Fração do golpe em que o chicote está todo esticado (o estalo) */
const PEAK = 0.4;
/** Distância entre os pedaços desenhados (px) */
const GAP = 6;
/** Pontos da curva do chicote */
const POINTS = 24;
const TIDE = 0x7ff0e0;
/** Textura do chicote em cada nível: 4 quadros (grosso, médio, fino, ponta), gerados por scripts/art/whip.mjs */
export const whipTexture = (level: number) => `whip-mk${level + 1}`;

/**
 * Desenho do Chicote de Maré (Ato 2): uma corrente de pedaços que se desenrola da mão até o alcance,
 * estala na ponta e volta, seguindo o jogador. O dano é do Combat (na hora do golpe); isto é só o visual.
 */
export class WhipLash {
  private parts: Phaser.GameObjects.Image[] = [];
  private tip: Phaser.GameObjects.Image;
  private glow: Phaser.GameObjects.Image;
  private sparks?: Phaser.GameObjects.Particles.ParticleEmitter;
  private t = -1;
  private reach = 112;
  private level = 0;
  private angle = 0;
  private cracked = false;
  private pts: [number, number][] = Array.from({ length: POINTS + 1 }, () => [0, 0]);

  constructor(private scene: Phaser.Scene) {
    this.tip = scene.add.image(0, 0, whipTexture(0), 3).setOrigin(4 / 24, 0.5).setVisible(false);
    this.glow = scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(TIDE).setDepth(GLOW_DEPTH).setVisible(false);
  }

  get active() {
    return this.t >= 0;
  }

  start(level: number, reach: number, angle: number) {
    this.t = 0;
    this.level = level;
    this.reach = reach;
    this.angle = angle;
    this.cracked = false;
    const n = Math.ceil(reach / GAP);
    while (this.parts.length < n) this.parts.push(this.scene.add.image(0, 0, whipTexture(0), 0).setVisible(false));
    const key = whipTexture(level);
    for (const p of this.parts) p.setTexture(key, 0);
    this.tip.setTexture(key, 3);
  }

  /** (x, y): mão do jogador; `depth`: na frente do jogador */
  update(delta: number, x: number, y: number, depth: number) {
    if (this.t < 0) return;
    this.t += delta / LASH_MS;
    if (this.t >= 1) return this.stop();
    const p = this.t;
    // Sai rápido, estica, volta mais devagar; no caminho de ida a curva sobe (o braço joga por cima)
    const ext = p < PEAK ? 1 - (1 - p / PEAK) ** 3 : 1 - ((p - PEAK) / (1 - PEAK)) ** 2;
    const len = Math.max(8, this.reach * ext);
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    const side = cos >= 0 ? 1 : -1; // "para cima" da curva, olhando para a esquerda ou para a direita
    for (let i = 0; i <= POINTS; i++) {
      const s = i / POINTS;
      const curl = (p < PEAK ? -1 : 0.5) * Math.sin(Math.PI * s) * (1 - ext) * this.reach * 0.3;
      const wave = Math.sin(s * 7 - p * 22) * 2.5 * s * ext;
      const u = s * len;
      const v = (curl + wave) * side;
      this.pts[i][0] = x + cos * u - sin * v;
      this.pts[i][1] = y + sin * u + cos * v;
    }
    // Pedaços ao longo da curva: grossos perto da mão, finos perto da ponta
    const total = this.length();
    const shown = Math.max(1, Math.floor((total - 8) / GAP));
    this.parts.forEach((part, i) => {
      if (i >= shown) return part.setVisible(false);
      const [px, py, a] = this.along(i * GAP);
      const s = i / shown;
      part.setFrame(s < 0.35 ? 0 : s < 0.7 ? 1 : 2).setPosition(px, py).setRotation(a).setDepth(depth).setVisible(true);
    });
    const [tx, ty, ta] = this.along(Math.max(0, total - 8));
    this.tip.setPosition(tx, ty).setRotation(ta).setDepth(depth).setVisible(true);
    // Brilho na ponta (Mk II e III) e estalo quando estica
    if (this.level) {
      const gx = tx + Math.cos(ta) * 8;
      const gy = ty + Math.sin(ta) * 8;
      this.glow.setPosition(gx, gy).setScale(this.level === 2 ? 0.55 : 0.35).setAlpha(this.level === 2 ? 0.55 : 0.4).setVisible(true);
    }
    if (!this.cracked && p >= PEAK) {
      this.cracked = true;
      const cx = tx + Math.cos(ta) * 14;
      const cy = ty + Math.sin(ta) * 14;
      this.emitter().explode(4 + this.level * 4, cx, cy);
      lightingOf(this.scene)?.flash(cx, cy, 40 + this.level * 20, 120);
    }
    // Mk III: faíscas soltas ao longo do chicote
    if (this.level === 2 && Math.random() < 0.6) {
      const [sx, sy] = this.along(Math.random() * total);
      this.emitter().emitParticleAt(sx, sy - 3);
    }
  }

  stop() {
    this.t = -1;
    for (const p of this.parts) p.setVisible(false);
    this.tip.setVisible(false);
    this.glow.setVisible(false);
  }

  destroy() {
    for (const p of this.parts) p.destroy();
    this.tip.destroy();
    this.glow.destroy();
    this.sparks?.destroy();
  }

  private emitter() {
    this.sparks ??= this.scene.add
      .particles(0, 0, 'pixel', {
        emitting: false,
        blendMode: Phaser.BlendModes.ADD,
        tint: [TIDE, 0xc8fff4, 0xffffff],
        scale: { start: 0.8, end: 0 },
        lifespan: 260,
        speed: { min: 20, max: 90 },
      })
      .setDepth(GLOW_DEPTH);
    return this.sparks;
  }

  private length() {
    let l = 0;
    for (let i = 1; i <= POINTS; i++) l += Math.hypot(this.pts[i][0] - this.pts[i - 1][0], this.pts[i][1] - this.pts[i - 1][1]);
    return l;
  }

  /** Ponto e ângulo a uma distância `d` ao longo da curva */
  private along(d: number): [number, number, number] {
    for (let i = 1; i <= POINTS; i++) {
      const [ax, ay] = this.pts[i - 1];
      const [bx, by] = this.pts[i];
      const l = Math.hypot(bx - ax, by - ay);
      if (d <= l && l > 0) {
        const t = d / l;
        return [ax + (bx - ax) * t, ay + (by - ay) * t, Math.atan2(by - ay, bx - ax)];
      }
      d -= l;
    }
    const [ax, ay] = this.pts[POINTS - 1];
    const [bx, by] = this.pts[POINTS];
    return [bx, by, Math.atan2(by - ay, bx - ax)];
  }
}
