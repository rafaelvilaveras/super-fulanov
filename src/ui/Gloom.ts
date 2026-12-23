import type Phaser from 'phaser';
import { GLOOM_FRAGMENT } from '../art/screenShaders';
import { UI_HEIGHT, UI_WIDTH } from '../config';
import { shaderSheet, type ShaderSheet } from './shaderSheet';

/**
 * Fundo das telas: no Ato 1, fumaça sobre o clarão de um fogo que não se vê; no Ato 2, a luz que desce da superfície.
 * Sem WebGL, uma cor só. Chamar `update` a cada quadro.
 */
export class Gloom {
  readonly image: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle;
  private pass: ShaderSheet | null;

  constructor(
    scene: Phaser.Scene,
    water: boolean,
    /** Força da luz e quão fundo se está (0 a 1: escurece de baixo para cima) */
    public light = 1,
    public deep = 0,
  ) {
    this.pass = shaderSheet(scene, 'gloom', GLOOM_FRAGMENT, (set) => {
      set('uTime', (scene.time.now / 1000) % 600);
      set('uWater', water ? 1 : 0);
      set('uLight', this.light);
      set('uDeep', this.deep);
    });
    this.image = this.pass?.image ?? scene.add.rectangle(0, 0, UI_WIDTH, UI_HEIGHT, water ? 0x04141c : 0x0c0608).setOrigin(0);
  }

  update() {
    this.pass?.paint();
  }
}
