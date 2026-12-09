import Phaser from 'phaser';
import { GLOW_DEPTH } from '../../systems/Lighting';

/** A mira congela este tempo antes do disparo: quem se mexe nessa janela escapa */
export const AIM_LOCK_MS = 250;
const TRACK_COLOR = 0xff5a3c;
const LOCK_COLOR = 0xff2020;

type Point = { x: number; y: number };

/**
 * Linha de mira de um monstro durante o preparo do tiro: fina e fraca enquanto acompanha o jogador;
 * AIM_LOCK_MS antes do disparo congela, fica forte e o tiro sai nela (`angle`).
 */
export class AimLine {
  angle = 0;
  private locked = false;
  private readonly g: Phaser.GameObjects.Graphics;

  constructor(
    private readonly scene: Phaser.Scene,
    /** Boca da arma */
    private readonly from: () => Point,
    /** Para onde mira enquanto acompanha (centro do jogador) */
    private readonly to: () => Point,
    /** Comprimento máximo da linha */
    private readonly range: number,
  ) {
    // Acima da escuridão, para ser vista mesmo longe de tochas
    this.g = scene.add.graphics().setDepth(GLOW_DEPTH + 1).setBlendMode(Phaser.BlendModes.ADD);
  }

  /** Começa a mirar; trava AIM_LOCK_MS antes de `windup` acabar */
  start(windup: number) {
    this.locked = false;
    this.track();
    this.scene.time.delayedCall(Math.max(0, windup - AIM_LOCK_MS), () => {
      this.track();
      this.locked = true;
    });
  }

  /** Chamar a cada quadro durante o preparo */
  update() {
    if (!this.locked) this.track();
    const o = this.from();
    const t = this.to();
    const len = Math.min(this.range, Math.hypot(t.x - o.x, t.y - o.y) + 60);
    this.g.clear();
    this.g.lineStyle(1, this.locked ? LOCK_COLOR : TRACK_COLOR, this.locked ? 0.85 : 0.35);
    this.g.lineBetween(o.x, o.y, o.x + Math.cos(this.angle) * len, o.y + Math.sin(this.angle) * len);
  }

  /** Esconde (fim do disparo) */
  hide() {
    this.g.clear();
  }

  destroy() {
    this.g.destroy();
  }

  private track() {
    const o = this.from();
    const t = this.to();
    this.angle = Math.atan2(t.y - o.y, t.x - o.x);
  }
}
