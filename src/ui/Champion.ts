import Phaser from 'phaser';
import { teamColor } from '../art/sprites';
import { piece, PX } from './type';

/**
 * Um modelo do PvP em corpo inteiro (scripts/art/champions.mjs), com a luz da cor do time atrás e a sombra no chão.
 * (x, y) = o chão entre os pés. Sem ninguém (`wear(null)`), só a silhueta.
 */
export class Champion {
  readonly root: Phaser.GameObjects.Container;
  private halo: Phaser.GameObjects.Image;
  private figure: Phaser.GameObjects.Image;
  private flicker: Phaser.Tweens.Tween;

  constructor(
    private scene: Phaser.Scene,
    x: number,
    private y: number,
  ) {
    this.halo = scene.add.image(2, -34, 'glow').setBlendMode(Phaser.BlendModes.ADD).setScale(0.72, 0.86);
    const ground = scene.add.graphics();
    for (const [w, h, a] of [
      [58, 9, 0.35],
      [44, 6, 0.4],
      [30, 3.5, 0.5],
    ])
      ground.fillStyle(0x040206, a).fillEllipse(0, 0, w, h);
    this.figure = piece(scene, 0, 0, 'modelo-fulanov');
    this.root = scene.add.container(x, y, [this.halo, ground, this.figure]);
    this.flicker = scene.tweens.add({
      targets: this.halo,
      alpha: { from: 0.3, to: 0.4 },
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  wear(sheet: string | null) {
    this.halo.setVisible(!!sheet).setTint(teamColor(sheet ?? ''));
    this.figure.setFrame(`modelo-${sheet ?? 'fulanov'}`);
    if (sheet) this.figure.clearTint().setTintMode(Phaser.TintModes.MULTIPLY).setAlpha(1);
    else this.figure.setTint(0x120c14).setTintMode(Phaser.TintModes.FILL).setAlpha(0.7);
    return this;
  }

  /** Entra em cena: sobe um pouco e clareia */
  enter(delay = 0) {
    const { root, y } = this;
    const { tweens } = this.scene;
    tweens.killTweensOf(root);
    root.setAlpha(0).setY(y + 4);
    tweens.add({ targets: root, alpha: 1, duration: 220, delay });
    tweens.add({ targets: root, y, duration: 260, delay, ease: 'Cubic.easeOut', onUpdate: () => (root.y = Math.round(root.y / PX) * PX) });
    return this;
  }

  destroy() {
    this.flicker.remove();
    this.root.destroy();
  }
}
