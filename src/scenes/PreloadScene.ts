import Phaser from 'phaser';
import { createAnims, loadSprites } from '../art/anims';
import { TILE_SIZE, UI_HEIGHT, UI_WIDTH } from '../config';
import { fixedCamera } from '../systems/View';
import { MAP_KEYS } from '../data/rooms';

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  preload() {
    fixedCamera(this);
    // Barra de carregamento simples
    const barW = UI_WIDTH / 2;
    const x = (UI_WIDTH - barW) / 2;
    const y = UI_HEIGHT / 2;
    this.add.rectangle(x, y, barW, 4, 0x333c57).setOrigin(0, 0.5);
    const bar = this.add.rectangle(x, y, 0, 4, 0x41a6f6).setOrigin(0, 0.5);
    this.load.on('progress', (p: number) => (bar.width = barW * p));

    // Tilesets dos dois atos, como imagem (camadas) e como folha de quadros (tochas e portões usam os tiles como sprites)
    for (const suffix of ['', '-ato2']) {
      this.load.image(`tileset${suffix}`, `assets/tiles/tileset${suffix}.png`);
      this.load.spritesheet(`tiles${suffix}`, `assets/tiles/tileset${suffix}.png`, { frameWidth: TILE_SIZE, frameHeight: TILE_SIZE });
    }
    for (const key of MAP_KEYS) this.load.tilemapTiledJSON(key, `assets/maps/${key}.json`);
    loadSprites(this);
  }

  create() {
    createAnims(this);
    this.scene.start('Title');
  }
}
