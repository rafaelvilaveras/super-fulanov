import Phaser from 'phaser';
import { CATARACT_FRAGMENT } from '../art/lightShaders';
import { sceneTexture, type SceneData } from '../art/scenes';
import type { SetUniform } from '../ui/shaderSheet';

/**
 * Água que despenca ao longe (`flow` no scene.json). Na paisagem do meio ela está pintada e parada: esta folha vai por cima,
 * no mesmo lugar da vista, e faz os fios descerem.
 */
export class Cataract {
  /** Folha do tamanho da vista; quem usa a posiciona no canto dela */
  readonly image: Phaser.GameObjects.Image;
  private pass: Phaser.GameObjects.Shader;
  private corner: [number, number] = [0, 0];

  /** null = a fase não tem, ou o navegador não tem WebGL */
  static over(scene: Phaser.Scene, room: string, { flow }: SceneData, width: number, height: number) {
    return flow && scene.renderer.type === Phaser.WEBGL ? new Cataract(scene, sceneTexture(room, 'mid'), flow, width, height) : null;
  }

  private constructor(scene: Phaser.Scene, sheet: string, flow: NonNullable<SceneData['flow']>, width: number, height: number) {
    const key = `cataract-${scene.scene.key}`;
    const { width: sheetW, height: sheetH } = scene.textures.getFrame(sheet)!;
    const setupUniforms = (set: SetUniform) => {
      set('uSheet', 0);
      set('uSheetSize', [sheetW, sheetH]);
      set('uSize', [width, height]);
      set('uAt', this.corner);
      set('uBox', flow);
      set('uTime', (scene.time.now / 1000) % 1000);
    };
    const config = { name: 'cataract', fragmentSource: CATARACT_FRAGMENT, setupUniforms } as Phaser.Types.GameObjects.Shader.ShaderQuadConfig;
    this.pass = new Phaser.GameObjects.Shader(scene, config, 0, 0, width, height, [sheet]).setRenderToTexture(key);
    this.pass.renderImmediate();
    this.image = scene.add.image(0, 0, key).setOrigin(0);
    // A folha some com a imagem, no fim da cena (destruir o shader já apaga a textura dele)
    this.image.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.pass.destroy();
      if (scene.textures.exists(key)) scene.textures.remove(key);
    });
  }

  /** Pinta de novo; (x, y) = que ponto da paisagem está no canto da vista (px) */
  paint(x: number, y: number) {
    this.corner = [x, y];
    this.pass.renderImmediate();
  }
}
