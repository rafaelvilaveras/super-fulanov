import Phaser from 'phaser';
import { UI_SCALE, ZOOM } from '../config';

/** Barra de carregamento no meio da tela. Aparece depois de `delay` ms, para não piscar quando tudo chega na hora */
export function loadingBar(scene: Phaser.Scene, delay = 0) {
  const { width, height } = scene.scale;
  const add = (w: number, color: number) =>
    scene.add
      .rectangle(width / 4, height / 2, w, 4 * ZOOM * UI_SCALE, color)
      .setOrigin(0, 0.5)
      .setVisible(!delay);
  const parts = [add(width / 2, 0x333c57), add(0, 0x41a6f6)];
  scene.load.on('progress', (p: number) => (parts[1].width = (width / 2) * p));
  scene.load.once('complete', () => parts.forEach((r) => r.destroy()));
  if (delay) window.setTimeout(() => parts.forEach((r) => r.active && r.setVisible(true)), delay);
}

/** Câmera fixa de telas e HUD: mostra o espaço de UI (320x180) inteiro, ampliado por ZOOM × UI_SCALE. */
export function fixedCamera(scene: Phaser.Scene) {
  scene.cameras.main.setZoom(ZOOM * UI_SCALE).setOrigin(0);
}
