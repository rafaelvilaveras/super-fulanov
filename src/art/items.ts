import type Phaser from 'phaser';

// Itens do chão, poderes, melhorias e alvos de treino: um atlas só (items.png, esculpido em scripts/art/relics.mjs), com
// um punhado de quadros por item, chamados "<item>/<número>".

export const ITEMS_SHEET = 'items';
/** Lado do quadro; o meio do item fica no meio dele */
export const ITEM_SIZE = 64;
/** Quadros por segundo: o item que balança (vai e volta) é mais calmo que o que dá a volta */
const FPS = { sway: 6, spin: 10 };

const animOf = (item: string) => `item-${item}`;

export function loadItems(scene: Phaser.Scene) {
  for (const key of [ITEMS_SHEET, `${ITEMS_SHEET}-n`]) scene.load.atlas(key, `assets/sprites/${key}.png`, `assets/sprites/${ITEMS_SHEET}.json`);
}

/** Chamar depois do carregamento */
export function createItemAnims(scene: Phaser.Scene) {
  const { anims } = scene.textures.get(ITEMS_SHEET).customData as { anims: Record<string, [frames: number, yoyo: boolean]> };
  for (const [item, [frames, yoyo]] of Object.entries(anims))
    scene.anims.create({
      key: animOf(item),
      frames: scene.anims.generateFrameNames(ITEMS_SHEET, { prefix: `${item}/`, end: frames - 1 }),
      frameRate: yoyo ? FPS.sway : FPS.spin,
      yoyo,
      repeat: -1,
    });
}

/** Mostra no sprite um item do atlas (cada um começa num quadro, para não balançarem juntos) ou uma textura própria: arma, roupa */
export function showItem(sprite: Phaser.GameObjects.Sprite, look: string) {
  const anim = sprite.scene.anims.get(animOf(look));
  if (anim) sprite.play({ key: anim.key, startFrame: Math.floor(Math.random() * anim.frames.length) });
  else sprite.stop().setTexture(look);
}
