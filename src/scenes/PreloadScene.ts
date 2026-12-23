import Phaser from 'phaser';
import { createAnims, loadSprites } from '../art/anims';
import { loadSceneBasics } from '../art/scenes';
import { TILE_SIZE } from '../config';
import { loadingBar } from '../systems/View';
import { MAP_KEYS } from '../data/rooms';
import { loadType } from '../ui/type';

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  preload() {
    loadingBar(this);

    // Tilesets dos dois atos, como imagem (camadas) e como folha de quadros (tochas e portões usam os tiles como sprites)
    for (const suffix of ['', '-ato2']) {
      this.load.image(`tileset${suffix}`, `assets/tiles/tileset${suffix}.png`);
      this.load.spritesheet(`tiles${suffix}`, `assets/tiles/tileset${suffix}.png`, { frameWidth: TILE_SIZE, frameHeight: TILE_SIZE });
    }
    for (const key of MAP_KEYS) this.load.tilemapTiledJSON(key, `assets/maps/${key}.json`);
    loadSprites(this);
    loadSceneBasics(this);
    loadType(this);
  }

  create() {
    createAnims(this);
    this.scene.start('Title');
  }
}
