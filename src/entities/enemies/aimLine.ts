import Phaser from 'phaser';
import { fxOf } from '../../systems/Fx';
import type { Pen } from '../../systems/PixelFx';

/** A mira congela este tempo antes do disparo: quem se mexe nessa janela escapa */
export const AIM_LOCK_MS = 250;

type Point = { x: number; y: number };

/**
 * Linha de mira de um monstro durante o preparo do tiro: pontilhado fraco que corre enquanto acompanha o jogador;
 * AIM_LOCK_MS antes do disparo congela, vira um risco forte e o tiro sai nela (`angle`).
 */
export class AimLine {
  angle = 0;
  private locked = false;
  /** Apaga a linha que está na tela */
  private erase?: () => void;

  constructor(
    private readonly scene: Phaser.Scene,
    /** Boca da arma */
    private readonly from: () => Point,
    /** Para onde mira enquanto acompanha (centro do jogador) */
    private readonly to: () => Point,
    /** Comprimento máximo da linha */
    private readonly range: number,
  ) {}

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
    // Na folha que brilha: acima da escuridão, para ser vista mesmo longe de tochas
    this.erase ??= fxOf(this.scene)?.pixels.paint('glow', Infinity, (pen, _k, ms) => this.draw(pen, ms));
  }

  private draw(pen: Pen, ms: number) {
    const o = this.from();
    const t = this.to();
    const len = Math.min(this.range, Math.hypot(t.x - o.x, t.y - o.y) + 60);
    const [ux, uy] = [Math.cos(this.angle), Math.sin(this.angle)];
    for (let d = 0; d < len; d++) {
      const [x, y] = [o.x + ux * d, o.y + uy * d];
      const fade = 1 - (d / len) * 0.45;
      if (this.locked) {
        pen.dot(x, y, (0.62 + 0.2 * Math.sin(d * 0.3 - ms * 0.05)) * fade, 'laser');
        if (d < 10) for (const s of [-1, 1]) pen.dot(x - uy * s, y + ux * s, 0.4, 'laser');
      } else if ((d + 800 - ms * 0.05) % 8 < 4) pen.dot(x, y, 0.36 * fade, 'laser');
    }
  }

  /** Esconde (fim do disparo) */
  hide() {
    this.erase?.();
    this.erase = undefined;
  }

  destroy() {
    this.hide();
  }

  private track() {
    const o = this.from();
    const t = this.to();
    this.angle = Math.atan2(t.y - o.y, t.x - o.x);
  }
}
