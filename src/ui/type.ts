import Phaser from 'phaser';

// Letras do jogo (scripts/gen-ui.mjs): desenhadas em pixel art, claras, para receber a cor de quem escreve.
//   texto   leitura: 9 px de altura nas maiúsculas
//   menu    capitulares pequenas (13 px): itens de menu
//   titulo  capitulares em relevo (20 px): nomes e títulos (só maiúsculas, números e sinais)

export const INK = {
  bone: 0xe8dcc4,
  dim: 0x9a8f86,
  iron: 0x6a6070,
  gold: 0xf2c46a,
  ember: 0xff8a4a,
  tide: 0x7ff0e0,
  blood: 0xd8434e,
} as const;

/** Altura das maiúsculas e linha em que elas se apoiam, em px da folha (as mesmas de scripts/art/type/fonts.mjs) */
const FACES = { texto: { cap: 9, base: 13 }, menu: { cap: 13, base: 19 }, titulo: { cap: 20, base: 28 } } as const;
export type Face = keyof typeof FACES;

/** Um px da folha vale 1 px do mundo: metade no espaço das telas (320x180) */
export const PX = 0.5;

export const PIECES = 'pecas';

export function loadType(scene: Phaser.Scene) {
  for (const face of Object.keys(FACES)) scene.load.bitmapFont(face, `assets/ui/${face}.png`, `assets/ui/${face}.xml`);
  scene.load.atlas(PIECES, `assets/ui/${PIECES}.png`, `assets/ui/${PIECES}.json`);
  for (const layer of ['longe', 'amanhecer', 'perto', 'perto-amanhecer']) scene.load.image(`titulo-${layer}`, `assets/ui/titulo-${layer}.png`);
}

export interface Hand {
  face?: Face;
  color?: number;
  /** 0 = começa em x; 0,5 = centrado; 1 = acaba em x */
  align?: number;
  /** Vezes o tamanho da folha (só números inteiros ficam nítidos) */
  size?: number;
}

/** Escreve em (x, y) do espaço das telas; `y` = meio das maiúsculas da primeira linha */
export function write(scene: Phaser.Scene, x: number, y: number, text: string, { face = 'texto', color = INK.bone, align = 0, size = 1 }: Hand = {}) {
  const { cap, base } = FACES[face];
  const label = scene.add
    .bitmapText(x, y - (base - cap / 2) * PX * size, face, text)
    .setScale(PX * size)
    .setOrigin(align, 0)
    .setTint(color);
  if (align === 0.5) label.setCenterAlign();
  else if (align === 1) label.setRightAlign();
  return label;
}

/** Escreve uma linha num canvas da página, fora do jogo; false se as letras ainda não chegaram */
export function stampText(game: Phaser.Game, canvas: HTMLCanvasElement, text: string, face: Face = 'texto', color: number = INK.dim) {
  const font = game.cache.bitmapFont.get(face) as { data: Phaser.Types.GameObjects.BitmapText.BitmapFontData } | undefined;
  if (!font) return false;
  const { data } = font;
  // A folha inteira: o primeiro quadro dela é uma letra
  const sheet = game.textures.get(face).getSourceImage() as CanvasImageSource;
  type Glyph = Phaser.Types.GameObjects.BitmapText.BitmapFontCharacterData & { xAdvance: number };
  const glyphs = [...text].flatMap((c) => (data.chars[c.codePointAt(0)!] as Glyph | undefined) ?? []);
  canvas.width = glyphs.reduce((sum, g) => sum + g.xAdvance, 2);
  canvas.height = data.lineHeight;
  const ctx = canvas.getContext('2d')!;
  let at = 1;
  for (const g of glyphs) {
    ctx.drawImage(sheet, g.x, g.y, g.width, g.height, at + g.xOffset, g.yOffset, g.width, g.height);
    at += g.xAdvance;
  }
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return true;
}

/** Peça desenhada (medalha, corrente, lacre...) no tamanho das telas */
export const piece = (scene: Phaser.Scene, x: number, y: number, name: string) => scene.add.image(x, y, PIECES, name).setScale(PX);
