import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { fixedCamera } from '../systems/View';
import { MAP_KEYS } from '../data/rooms';

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  preload() {
    fixedCamera(this);
    // Barra de carregamento simples
    const barW = GAME_WIDTH / 2;
    const x = (GAME_WIDTH - barW) / 2;
    const y = GAME_HEIGHT / 2;
    this.add.rectangle(x, y, barW, 4, 0x333c57).setOrigin(0, 0.5);
    const bar = this.add.rectangle(x, y, 0, 4, 0x41a6f6).setOrigin(0, 0.5);
    this.load.on('progress', (p: number) => (bar.width = barW * p));

    this.load.image('tileset', 'assets/tiles/tileset.png');
    for (const key of MAP_KEYS) this.load.tilemapTiledJSON(key, `assets/maps/${key}.json`);
  }

  create() {
    this.scene.start('Title');
  }
}
