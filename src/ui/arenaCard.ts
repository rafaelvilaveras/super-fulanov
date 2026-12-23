import type Phaser from 'phaser';
import { planImage } from '../systems/Minimap';
import { panel } from './panel';

/** Quadro com a planta de uma arena. (x, y) = canto; devolve também `show` para trocar de arena sem refazer o quadro */
export function arenaCard(scene: Phaser.Scene, x: number, y: number, w: number, h: number, key: string) {
  const frame = panel(scene, x, y, w, h, 1, 0.8);
  const image = scene.add.image(x + w / 2, y + h / 2, 'pixel');
  const show = (arena: string) => {
    const plan = planImage(scene, arena);
    image.setTexture(plan.key).setScale(Math.max(0.5, Math.floor(Math.min((w - 8) / plan.w, (h - 8) / plan.h) * 2) / 2));
  };
  show(key);
  return {
    show,
    destroy() {
      frame.destroy();
      image.destroy();
    },
  };
}
