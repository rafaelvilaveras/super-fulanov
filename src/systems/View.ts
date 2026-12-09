import Phaser from 'phaser';
import { UI_SCALE, ZOOM } from '../config';

/** Câmera fixa de telas e HUD: mostra o espaço de UI (320x180) inteiro, ampliado por ZOOM × UI_SCALE. */
export function fixedCamera(scene: Phaser.Scene) {
  scene.cameras.main.setZoom(ZOOM * UI_SCALE).setOrigin(0);
}
