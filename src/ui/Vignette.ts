import type Phaser from 'phaser';
import { UI_HEIGHT, UI_WIDTH } from '../config';

const KEY = 'vinheta';
/** Degraus de força, da beira para dentro */
const STEPS = 7;

/** Moldura branca que some para o meio, em degraus com pontilhado; na metade da resolução do mundo */
function texture(scene: Phaser.Scene) {
  if (scene.textures.exists(KEY)) return;
  const [w, h] = [UI_WIDTH, UI_HEIGHT];
  const canvas = scene.textures.createCanvas(KEY, w, h)!;
  const image = canvas.getContext().createImageData(w, h);
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [u, v] = [((x + 0.5) / w) * 2 - 1, ((y + 0.5) / h) * 2 - 1];
      const d = Math.min(1, Math.max(0, (Math.hypot(Math.abs(u) ** 1.6, Math.abs(v) ** 1.6) - 0.62) / 0.62));
      const k = Math.floor(d * STEPS + (bayer[(y % 4) * 4 + (x % 4)] + 0.5) / 16) / STEPS;
      image.data.set([255, 255, 255, Math.round(k * 255)], (y * w + x) * 4);
    }
  canvas.getContext().putImageData(image, 0, 0);
  canvas.refresh();
}

/** Vermelho nas beiras da tela: um clarão a cada golpe levado e, quase morto, uma pulsação junto com o coração */
export class Vignette {
  private image: Phaser.GameObjects.Image;
  private flash = 0;
  private pulse = 0;

  constructor(scene: Phaser.Scene) {
    texture(scene);
    this.image = scene.add.image(0, 0, KEY).setOrigin(0).setDepth(-2).setTint(0xb01020).setVisible(false);
  }

  /** Levou um golpe; `share` = fração da vida máxima que saiu */
  hurt(share: number) {
    this.flash = Math.min(1, Math.max(this.flash, 0.35 + share * 1.6));
  }
  /** O coração bateu (com pouca vida) */
  beat() {
    this.pulse = 1;
  }

  update(delta: number, low: boolean) {
    this.flash *= Math.exp(-delta / 190);
    this.pulse *= Math.exp(-delta / 260);
    const force = Math.max(this.flash * 0.75, low ? 0.2 + this.pulse * 0.32 : 0);
    this.image.setVisible(force > 0.01).setAlpha(force);
  }
}
