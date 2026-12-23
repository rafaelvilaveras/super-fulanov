import Phaser from 'phaser';

/** Misturas que o Phaser não tem prontas: fator do que chega e do que já está lá, na cor e na transparência */
const FACTORS = {
  /** O que já está lá × a textura × 2 */
  doubleMultiply: ['DST_COLOR', 'SRC_COLOR', 'ZERO', 'ONE'],
  /** Do que já está lá, sobra só a parte coberta pela textura */
  keepCovered: ['ZERO', 'SRC_ALPHA', 'ZERO', 'SRC_ALPHA'],
} as const;
const made = new Map<string, number>();

/** Número da mistura, para `setBlendMode` (só existe com WebGL) */
export function blendMode(scene: Phaser.Scene, name: keyof typeof FACTORS) {
  let mode = made.get(name);
  if (mode === undefined) {
    const renderer = scene.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
    const { gl } = renderer;
    const factors = FACTORS[name].map((f) => gl[f]);
    renderer.addBlendMode(factors.slice(0, 2), gl.FUNC_ADD);
    mode = renderer.blendModes.length - 1; // o índice devolvido pelo addBlendMode vem errado
    renderer.updateBlendMode(mode, factors, gl.FUNC_ADD);
    made.set(name, mode);
  }
  return mode;
}
