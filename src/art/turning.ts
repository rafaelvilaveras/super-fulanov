import Phaser from 'phaser';
import { normalsOf } from './sprites';

/** Passo do giro: a cada um, o desenho é refeito no tamanho dele (nenhum pixel fica torto na tela) */
const STEP = Math.PI / 12;
let made = 0;

/** Que pixels do quadro ficam (x, y a partir do canto dele); devolver uma cor 0xRRGGBB pinta o pixel dela */
export type Keep = (x: number, y: number) => boolean | number;

/**
 * Cópia de um quadro que gira em volta de um ponto dele, com os pixels sempre retos: o corpo de um monstro arremessado ou
 * partido ao meio. Leva junto as normais, para a luz por pixel.
 */
export class Turning {
  readonly image: Phaser.GameObjects.Image;
  private readonly layers: { from: HTMLCanvasElement; to: Phaser.Textures.CanvasTexture }[] = [];
  private readonly half: number;
  private step = NaN;

  /** `pivot`: ponto do quadro (já espelhado, se `flip`) que fica em (image.x, image.y) */
  constructor(
    private scene: Phaser.Scene,
    source: Phaser.GameObjects.Sprite,
    private readonly pivot: { x: number; y: number },
    keep: Keep = () => true,
  ) {
    const { cutX, cutY, cutWidth: w, cutHeight: h } = source.frame;
    this.half = Math.ceil(Math.max(...[0, w].flatMap((x) => [0, h].map((y) => Math.hypot(x - pivot.x, y - pivot.y)))));
    const key = `turning-${made++}`;
    for (const [sheet, name] of [
      [source.texture.key, key],
      [normalsOf(source.texture.key), normalsOf(key)],
    ]) {
      if (!scene.textures.exists(sheet)) continue;
      const from = document.createElement('canvas');
      [from.width, from.height] = [w, h];
      const c = from.getContext('2d', { willReadFrequently: true })!;
      if (source.flipX) c.setTransform(-1, 0, 0, 1, w, 0);
      c.drawImage(scene.textures.get(sheet).getSourceImage() as HTMLImageElement, cutX, cutY, w, h, 0, 0, w, h);
      this.carve(c, w, h, keep, name === key);
      this.layers.push({ from, to: scene.textures.createCanvas(name, this.half * 2, this.half * 2)! });
    }
    this.image = scene.add.image(source.x, source.y, key).setDepth(source.depth);
    this.turn(0);
    this.image.once(Phaser.GameObjects.Events.DESTROY, () => {
      for (const { to } of this.layers) scene.textures.remove(to.key);
    });
  }

  private carve(c: CanvasRenderingContext2D, w: number, h: number, keep: Keep, painted: boolean) {
    const data = c.getImageData(0, 0, w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (!data.data[i + 3]) continue;
        const kept = keep(x, y);
        if (!kept) data.data[i + 3] = 0;
        else if (painted && typeof kept === 'number') for (const [n, shift] of [16, 8, 0].entries()) data.data[i + n] = (kept >> shift) & 255;
      }
    c.putImageData(data, 0, 0);
  }

  /** Gira para este ângulo (radianos) */
  turn(angle: number) {
    const step = Math.round(angle / STEP);
    if (step === this.step || !this.scene.sys) return;
    this.step = step;
    const { half, pivot } = this;
    for (const { from, to } of this.layers) {
      const c = to.context;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, half * 2, half * 2);
      c.imageSmoothingEnabled = false;
      c.translate(half, half);
      c.rotate(step * STEP);
      c.drawImage(from, -pivot.x, -pivot.y);
      to.refresh();
    }
  }

  destroy() {
    this.image.destroy();
  }
}
