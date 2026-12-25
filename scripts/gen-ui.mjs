// Gera public/assets/ui/: as letras do jogo, as peças das telas (medalhas das fases, corrente, lacre, retratos, molduras, ícones,
// o nome do jogo), as camadas da tela de título e o ícone do jogo. `pnpm gen:ui`
import { mkdirSync, writeFileSync } from 'node:fs';
import { pack } from './art/atlas.mjs';
import { BUST_SHAPES, BUSTS } from './art/busts.mjs';
import { CHAMPION_NAMES, CHAMPIONS } from './art/champions.mjs';
import { FURNITURE } from './art/furniture.mjs';
import { enlarge, icon } from './art/icon.mjs';
import { MEDALS } from './art/medals.mjs';
import { PORTRAIT_NAMES } from './art/portraits.mjs';
import { pngSmall } from './lib/png.mjs';
import { runAll } from './lib/pool.mjs';

const OUT = new URL('../public/assets/ui/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const save = (name, data) => writeFileSync(new URL(name, OUT), data);
const log = (name, w, h, png) => console.log(`${name}: ${w}x${h}, ${(png.length / 1024).toFixed(1)} KB`);

/** Letra → altura das maiúsculas em relevo (a de texto não tem) */
const FONTS = { texto: 0, menu: 13, titulo: 20 };
const faces = Object.entries(FONTS);
const PIECES = [...MEDALS, ...PORTRAIT_NAMES, 'logo', ...FURNITURE, ...BUSTS, ...CHAMPION_NAMES];
/** Tela de título (scripts/art/cover.mjs) */
const LAYERS = ['longe', 'amanhecer', 'perto', 'perto-amanhecer'];
const made = await runAll(new URL('./art/ui.mjs', import.meta.url), [
  ...faces.map(([face, cap]) => ['font', face, cap]),
  ...MEDALS.map((name) => ['piece', name]),
  ...PORTRAIT_NAMES.map((name) => ['figure', name]),
  ['title'],
  ...FURNITURE.map((name) => ['furnishing', name]),
  ...BUST_SHAPES.map((shape) => ['heads', shape]),
  ...CHAMPIONS.map((id) => ['champions', id]),
  ...LAYERS.map((name) => ['layer', name]),
]);

faces.forEach(([face], i) => {
  const { png, xml, w, h } = made[i];
  save(`${face}.png`, png);
  save(`${face}.xml`, xml);
  log(face, w, h, png);
});

// Peças: um atlas só, no formato do Phaser (cada quadro é o recorte de um quadrado, com a peça no meio)
const layers = made.splice(-LAYERS.length);
const frames = made.slice(faces.length).flat();
const atlas = pack(frames, 512);
const png = pngSmall(atlas.w, atlas.h, atlas.px);
const drawn = icon();
for (const k of [3, 8]) {
  const { w, h, px } = enlarge(drawn, k);
  const big = pngSmall(w, h, px);
  save(`icone-${w}.png`, big);
  log(`icone-${w}`, w, h, big);
}
save('pecas.png', png);
const place = ([x, y, w, h, ox, oy], { w: W, h: H }) => ({
  frame: { x, y, w, h },
  trimmed: true,
  sourceSize: { w: W, h: H },
  spriteSourceSize: { x: W / 2 - ox, y: H / 2 - oy, w, h },
});
save('pecas.json', JSON.stringify({ frames: Object.fromEntries(PIECES.map((name, i) => [name, place(atlas.places[i], frames[i])])) }));
log('pecas', atlas.w, atlas.h, png);

LAYERS.forEach((name, i) => {
  const { w, h, px } = layers[i];
  const layer = pngSmall(w, h, px);
  save(`titulo-${name}.png`, layer);
  log(`titulo-${name}`, w, h, layer);
});
