// Monta uma letra desenhada numa folha só (PNG) com a ficha que o Phaser lê (BitmapFont em XML).
import { pngSmall } from '../../lib/png.mjs';

const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * `glyphs`: caractere → { w, h, px (0xAARRGGBB), dx, dy, advance }, com dx/dy a partir do canto de cima da linha.
 * `kerning`: [a, b, px]. Devolve { png, xml }.
 */
export function fontSheet({ face, size, line, base, space, glyphs, kerning = [], wide = 512 }) {
  const items = [...glyphs].sort((a, b) => b[1].h - a[1].h || b[1].w - a[1].w);
  const spots = new Map();
  let [x, y, row] = [1, 1, 0];
  for (const [char, g] of items) {
    if (x + g.w + 1 > wide) [x, y, row] = [1, y + row + 1, 0];
    spots.set(char, [x, y]);
    x += g.w + 1;
    row = Math.max(row, g.h);
  }
  const high = y + row + 1;
  const px = new Uint32Array(wide * high);
  for (const [char, g] of glyphs) {
    const [gx, gy] = spots.get(char);
    for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) px[(gy + j) * wide + gx + i] = g.px[j * g.w + i];
  }
  const chars = [...glyphs].map(([char, g]) => {
    const [gx, gy] = spots.get(char);
    return `<char id="${char.codePointAt(0)}" x="${gx}" y="${gy}" width="${g.w}" height="${g.h}" xoffset="${g.dx}" yoffset="${g.dy}" xadvance="${g.advance}" page="0" chnl="15"/>`;
  });
  chars.push(`<char id="32" x="0" y="0" width="0" height="0" xoffset="0" yoffset="0" xadvance="${space}" page="0" chnl="15"/>`);
  const pairs = kerning.map(([a, b, amount]) => `<kerning first="${a.codePointAt(0)}" second="${b.codePointAt(0)}" amount="${amount}"/>`);
  const doc = [
    '<?xml version="1.0"?>',
    '<font>',
    `<info face="${xml(face)}" size="${size}"/>`,
    `<common lineHeight="${line}" base="${base}" scaleW="${wide}" scaleH="${high}" pages="1" packed="0"/>`,
    `<pages><page id="0" file="${xml(face)}.png"/></pages>`,
    `<chars count="${chars.length}">`,
    ...chars,
    '</chars>',
    `<kernings count="${pairs.length}">${pairs.join('')}</kernings>`,
    '</font>',
    '',
  ].join('\n');
  return { png: pngSmall(wide, high, px), xml: doc, w: wide, h: high, px };
}

/** Contorno escuro de 1 px em volta da tinta, para a letra se ler em cima de qualquer coisa */
export function outlined(w, h, ink, dark) {
  const W = w + 2;
  const H = h + 2;
  const px = new Uint32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const own = ink(x - 1, y - 1);
      if (own) px[y * W + x] = own;
      else for (let j = -1; j <= 1 && !px[y * W + x]; j++) for (let i = -1; i <= 1; i++) if (ink(x - 1 + i, y - 1 + j)) px[y * W + x] = dark;
    }
  return { w: W, h: H, px };
}
