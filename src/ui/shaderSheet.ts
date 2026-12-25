import Phaser from 'phaser';
import { SHEET_SIZE } from '../art/screenShaders';
import { PX } from './type';

export type SetUniform = (name: string, value: unknown) => void;

export interface ShaderSheet {
  image: Phaser.GameObjects.Image;
  /** Pinta a folha de novo (os uniforms mudaram) */
  paint(): void;
}

/** Folha do tamanho do mundo (640x360) pintada por um shader (art/screenShaders.ts), cobrindo a tela; null sem WebGL */
export function shaderSheet(scene: Phaser.Scene, name: string, fragmentSource: string, setupUniforms: (set: SetUniform) => void): ShaderSheet | null {
  if (scene.renderer.type !== Phaser.WEBGL) return null;
  // Duas cenas podem ter a mesma folha ao mesmo tempo
  const key = `${name}-${scene.scene.key}`;
  const [w, h] = SHEET_SIZE;
  const config = { name, fragmentSource, setupUniforms } as Phaser.Types.GameObjects.Shader.ShaderQuadConfig;
  const pass = new Phaser.GameObjects.Shader(scene, config, 0, 0, w, h).setRenderToTexture(key);
  pass.renderImmediate();
  const image = scene.add.image(0, 0, key).setOrigin(0).setScale(PX);
  // A folha some com a imagem, no fim da cena ou antes (destruir o shader já apaga a textura dele)
  image.once(Phaser.GameObjects.Events.DESTROY, () => {
    pass.destroy();
    if (scene.textures.exists(key)) scene.textures.remove(key);
  });
  return { image, paint: () => image.active && pass.renderImmediate() };
}
