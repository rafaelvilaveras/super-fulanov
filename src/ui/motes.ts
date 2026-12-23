import Phaser from 'phaser';
import { UI_HEIGHT, UI_WIDTH } from '../config';

const { FloatBetween: between } = Phaser.Math;

/** O que paira no ar das telas: brasas que sobem ou, na água, bolhas e plâncton. Chamar `update` a cada quadro. */
export class Motes {
  readonly image: Phaser.GameObjects.Graphics;
  private live: ReturnType<Motes['spawn']>[];
  private t = 0;

  constructor(
    scene: Phaser.Scene,
    private water: boolean,
    count = 26,
  ) {
    this.image = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    this.live = Array.from({ length: count }, () => this.spawn(between(0, UI_HEIGHT)));
  }

  private spawn(y: number) {
    return {
      x: between(-20, UI_WIDTH + 20),
      y,
      v: between(5, 17),
      phase: between(0, 6),
      size: Math.random() < 0.25 ? 1 : 0.5,
      color: this.water ? 0x5fd8cc : Math.random() < 0.4 ? 0xffc060 : 0xe05a20,
    };
  }

  update(delta: number) {
    this.t += delta / 1000;
    const { image: g, t } = this;
    g.clear();
    this.live.forEach((m, i) => {
      m.y -= (m.v * delta) / 1000;
      if (m.y < -4) this.live[i] = this.spawn(UI_HEIGHT + 4);
      const x = Math.round((m.x + Math.sin(t * 0.9 + m.phase) * 5) * 2) / 2;
      g.fillStyle(m.color, 0.35 + 0.35 * Math.sin(t * 3 + m.phase * 3)).fillRect(x, Math.round(m.y * 2) / 2, m.size, m.size);
    });
  }
}
