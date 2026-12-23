import Phaser from 'phaser';
import { UI_SCALE, ZOOM } from '../config';

/** Barra de carregamento no meio da tela. Aparece depois de `delay` ms, para não piscar quando tudo chega na hora */
export function loadingBar(scene: Phaser.Scene, delay = 0) {
  const { width, height } = scene.scale;
  const px = ZOOM * UI_SCALE;
  const [x, y, w] = [width * 0.3, height / 2, width * 0.4];
  // Fio de ferro que se acende em ouro, com um losango na frente
  const g = scene.add.graphics().setVisible(!delay);
  const draw = (done: number) => {
    const at = x + w * done;
    g.clear().fillStyle(0x3a3042).fillRect(x, y - px / 4, w, px / 2);
    g.fillStyle(0xf2c46a).fillRect(x, y - px / 4, at - x, px / 2);
    for (const [cx, r, color] of [
      [x, 1.5, 0xf2c46a],
      [x + w, 1.5, done < 1 ? 0x6a6070 : 0xf2c46a],
      [at, 3, 0xf2c46a],
    ])
      g.fillStyle(color).fillTriangle(cx - r * px, y, cx, y - r * px, cx + r * px, y).fillTriangle(cx - r * px, y, cx, y + r * px, cx + r * px, y);
  };
  draw(0);
  scene.load.on('progress', draw);
  scene.load.once('complete', () => {
    scene.load.off('progress', draw);
    g.destroy();
  });
  if (delay) window.setTimeout(() => g.active && g.setVisible(true), delay);
}

/** Câmera fixa de telas e HUD: mostra o espaço de UI (320x180) inteiro, ampliado por ZOOM × UI_SCALE. */
export function fixedCamera(scene: Phaser.Scene) {
  scene.cameras.main.setZoom(ZOOM * UI_SCALE).setOrigin(0);
}
