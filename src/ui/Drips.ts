import type Phaser from 'phaser';
import { UI_WIDTH } from '../config';

const COLUMNS = UI_WIDTH * 2;
const DARK = 0x3a060c;
const WET = 0x7c0f18;
const SHINE = 0xc83038;

/** Sangue que escorre do alto da tela, em colunas de um pixel. Chamar `update` a cada quadro. */
export class Drips {
  readonly image: Phaser.GameObjects.Graphics;
  /** Até onde cada fio desce, quanto espera e a pressa dele */
  private threads: { x: number; w: number; reach: number; wait: number; rate: number }[] = [];
  /** Franja contínua, no alto */
  private fringe: number[];
  private t = 0;

  constructor(
    scene: Phaser.Scene,
    /** Quanto os fios descem, no máximo */
    private depth = 70,
  ) {
    this.image = scene.add.graphics();
    const waves = [0.021, 0.057, 0.13].map((f) => ({ f: f * (0.8 + Math.random() * 0.4), p: Math.random() * 6 }));
    this.fringe = Array.from({ length: COLUMNS }, (_, x) => 13 + waves.reduce((sum, { f, p }, i) => sum + (Math.sin(x * f + p) * 6) / (i + 1), 0));
    for (let x = 4 + Math.random() * 12; x < COLUMNS; x += 6 + Math.random() * 26) {
      const long = Math.random() ** 2.2;
      this.threads.push({
        x: Math.round(x),
        w: 2 + Math.round(long * 3),
        reach: 18 + long * this.depth * 2,
        wait: Math.random() * 1.6,
        rate: 0.35 + Math.random() * 0.6,
      });
    }
  }

  update(delta: number) {
    this.t += delta / 1000;
    const { image: g, t } = this;
    g.clear();
    const come = 1 - Math.exp(-t * 2.4);
    for (const [color, less] of [
      [DARK, 0],
      [WET, 5],
    ])
      for (let x = 0; x < COLUMNS; x++) {
        const h = Math.round(this.fringe[x] * come - less);
        if (h > 0) g.fillStyle(color).fillRect(x / 2, 0, 0.5, h / 2);
      }
    for (const { x, w, reach, wait, rate } of this.threads) {
      // Desce depressa, vai cansando e deixa uma gota gorda na ponta
      const k = 1 - Math.exp(-Math.max(0, t - wait) * rate);
      const end = Math.round(this.fringe[Math.min(COLUMNS - 1, x)] * come + reach * k);
      if (k <= 0) continue;
      g.fillStyle(DARK).fillRect(x / 2, 0, w / 2, end / 2);
      g.fillStyle(WET).fillRect((x + 0.5) / 2, 0, Math.max(1, w - 1) / 2, (end - 2) / 2);
      g.fillStyle(DARK).fillRect((x - 1) / 2, (end - 5) / 2, (w + 2) / 2, 2.5);
      g.fillStyle(WET).fillRect(x / 2, (end - 5) / 2, w / 2, 2.5);
      g.fillStyle(SHINE).fillRect(x / 2, (end - 5) / 2, 0.5, 1);
    }
  }
}
