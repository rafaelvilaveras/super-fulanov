import Phaser from 'phaser';
import { ZOOM } from '../config';

/** Câmera fixa de telas e HUD: mostra a área 320x180 inteira, ampliada pelo ZOOM. */
export function fixedCamera(scene: Phaser.Scene) {
  scene.cameras.main.setZoom(ZOOM).setOrigin(0);
}
