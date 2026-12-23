import type Phaser from 'phaser';
import { angleIndex, relativeAim } from './rig';

// Folhas dos efeitos (projéteis, clarões, explosões, gore), geradas por scripts/gen-sprites.mjs a partir de
// scripts/art/effects.mjs. Nada gira na tela: o que aponta para algum lado tem um desenho por ângulo de mira.

/**
 * Um efeito: `variants` jogos de `frames` quadros (um por ângulo de mira em 'aim', um por desenho nos outros). 'side' =
 * desenhado para a direita, espelhado para a esquerda.
 */
export interface Effect {
  key: string;
  sheet: string;
  /** Lado do quadro inteiro (px) */
  size: number;
  turns: 'aim' | 'side' | 'spin' | 'still';
  variants: number;
  frames: number;
  fps: number;
}
interface SheetData {
  /** Lugar de cada quadro na folha, 6 números em fila: x, y, largura, altura, centro x, centro y */
  places: number[];
  /** [primeiro quadro, lado do quadro inteiro, giros, variações, quadros, quadros por segundo] */
  effects: Record<string, [number, number, Effect['turns'], number, number, number]>;
}
const SHEETS = ['fx-shots', 'fx-blasts'];
const effects = new Map<string, Effect>();

export function loadEffects(scene: Phaser.Scene) {
  scene.load.json('fx', 'assets/sprites/fx.json');
  for (const sheet of SHEETS) scene.load.image(sheet, `assets/sprites/${sheet}.png`);
}

/** Recorta as folhas; o quadro guarda o tamanho inteiro, com o apoio no centro. Chamar uma vez, depois do carregamento. */
export function createEffectFrames(scene: Phaser.Scene) {
  const data = scene.cache.json.get('fx') as Record<string, SheetData>;
  for (const [sheet, { places, effects: list }] of Object.entries(data)) {
    const texture = scene.textures.get(sheet);
    for (const [key, [first, size, turns, variants, frames, fps]] of Object.entries(list)) {
      effects.set(key, { key, sheet, size, turns, variants, frames, fps });
      for (let i = 0; i < variants * frames; i++) {
        const [x, y, w, h, ox, oy] = places.slice((first + i) * 6, (first + i) * 6 + 6);
        texture.add(`${key}/${i}`, 0, x, y, w, h)?.setTrim(size, size, size / 2 - ox, size / 2 - oy, w, h);
      }
    }
  }
}

export const hasEffect = (key: string) => effects.has(key);
export function effectOf(key: string): Effect {
  const e = effects.get(key);
  if (!e) throw new Error(`Efeito desconhecido: ${key}`);
  return e;
}

type Drawable = Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
/** Mostra um quadro; `variant` = desenho (ou ângulo) */
export function showEffect(image: Drawable, e: Effect, variant: number, frame: number) {
  const name = `${e.key}/${variant * e.frames + frame}`;
  if (image.texture.key !== e.sheet) image.setTexture(e.sheet, name);
  else if (image.frame.name !== name) image.setFrame(name);
}
/** Desenho apontado para `angle` (radianos): qual variação usar e se espelha */
export function aimed(angle: number): [variant: number, flip: boolean] {
  const facing = Math.cos(angle) >= 0 ? 1 : -1;
  return [angleIndex(relativeAim(angle, facing)), facing < 0];
}
