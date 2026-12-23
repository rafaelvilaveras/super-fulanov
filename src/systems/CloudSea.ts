import type Phaser from 'phaser';
import { sceneTexture, type SceneData } from '../art/scenes';

/** Atrás do cenário; e na frente dos personagens, já por cima da luz (a cor da imagem é a final) */
const BEHIND = -38.5;
const AHEAD = 30.2;

/**
 * Mar de nuvens das arenas ao ar livre (`SceneData.mists`): faixas que se repetem de lado a lado e andam com o vento, cada uma
 * no seu ritmo. A da frente engole quem cai.
 */
export class CloudSea {
  private strips: { image: Phaser.GameObjects.TileSprite; top: number; speed: number; wind: number }[];

  constructor(
    private scene: Phaser.Scene,
    room: string,
    { mists = [], look }: SceneData,
  ) {
    this.strips = mists.map(([top, speed, wind, ahead], i) => {
      const key = sceneTexture(room, `m${i}`);
      const { width, height } = scene.textures.getFrame(key);
      const image = scene.add.tileSprite(0, 0, width, height, key).setOrigin(0);
      image.setDepth(ahead ? AHEAD : BEHIND);
      // A de trás recebe o tom da paisagem na luz; a da frente precisa dele aqui
      if (ahead) image.setTint(look.far.reduce((rgb, v) => (rgb << 8) | Math.round(Math.min(1, v) * 255), 0));
      return { image, top, speed, wind };
    });
  }

  /** (x, y) = canto da vista em px inteiros, `w` = largura dela */
  place(x: number, y: number, w: number) {
    const t = this.scene.time.now / 1000;
    for (const { image, top, speed, wind } of this.strips) {
      if (image.width !== w) image.setSize(w, image.height);
      image.setPosition(x, y + top - Math.floor(y * speed));
      image.tilePositionX = Math.floor(x * speed - t * wind);
    }
  }
}
