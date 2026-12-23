import type Phaser from 'phaser';
import { postcardOf } from '../art/scenes';
import { UI_SCALE } from '../config';
import { panel } from './panel';
import { write } from './type';

/** Tamanho do quadro: o cartão-postal (scripts/art/scene/postcard.mjs) mais a moldura */
const W = 108;
const H = 46;

/** Quadro com o cartão-postal de uma arena (e, se quiser, o nome dela), com o meio em (x, y); `show` troca de arena sem refazer o quadro */
export function arenaCard(scene: Phaser.Scene, x: number, y: number, key: string, name?: string) {
  const frame = panel(scene, x - W / 2, y - H / 2, W, H);
  // Duas imagens: a nova aparece por cima da anterior
  const [under, image] = [0, 1].map(() => scene.add.image(x, y, postcardOf(key)).setScale(1 / UI_SCALE));
  const label = name ? [scene.add.rectangle(x, y + H / 2 - 7, W - 4, 10, 0x07050a, 0.72), write(scene, x, y + H / 2 - 7, name, { align: 0.5 })] : [];
  return {
    show(arena: string) {
      under.setTexture(image.texture.key);
      image.setTexture(postcardOf(arena)).setAlpha(0);
      scene.tweens.add({ targets: image, alpha: 1, duration: 220 });
    },
    destroy() {
      for (const o of [frame, under, image, ...label]) o.destroy();
    },
  };
}
