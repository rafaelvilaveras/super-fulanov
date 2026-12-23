// Gera public/assets/ui/: as letras do jogo e as peças das telas (medalhas das fases, corrente, lacre, retratos). `pnpm gen:ui`
import { mkdirSync, writeFileSync } from 'node:fs';
import { pack } from './art/atlas.mjs';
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
const PIECES = [...MEDALS, ...PORTRAIT_NAMES];
const made = await runAll(new URL('./art/ui.mjs', import.meta.url), [
  ...faces.map(([face, cap]) => ['font', face, cap]),
  ...MEDALS.map((name) => ['piece', name]),
  ...PORTRAIT_NAMES.map((name) => ['figure', name]),
]);

faces.forEach(([face], i) => {
  const { png, xml, w, h } = made[i];
  save(`${face}.png`, png);
  save(`${face}.xml`, xml);
  log(face, w, h, png);
});

// Peças: um atlas só, no formato do Phaser (cada quadro é o recorte de um quadrado, com a peça no meio)
const frames = made.slice(faces.length);
const atlas = pack(frames, 512);
const png = pngSmall(atlas.w, atlas.h, atlas.px);
save('pecas.png', png);
const place = ([x, y, w, h, ox, oy], { w: W, h: H }) => ({
  frame: { x, y, w, h },
  trimmed: true,
  sourceSize: { w: W, h: H },
  spriteSourceSize: { x: W / 2 - ox, y: H / 2 - oy, w, h },
});
save('pecas.json', JSON.stringify({ frames: Object.fromEntries(PIECES.map((name, i) => [name, place(atlas.places[i], frames[i])])) }));
log('pecas', atlas.w, atlas.h, png);
