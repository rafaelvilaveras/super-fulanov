// Quadros revelados → folhas: recorte, faixa de quadros iguais e atlas empacotado.
// Um quadro é { w, h, ox, oy, px, nor }: px = Uint32Array 0xAARRGGBB (0 = transparente), (ox, oy) = ponto de apoio e
// nor = as normais no mesmo formato (normals.mjs). As folhas devolvem as duas imagens, com tudo no mesmo lugar.
import { normalColor, PLANE } from './normals.mjs';

const blank = (w, h) => ({ w, h, px: new Uint32Array(w * h), nor: new Uint32Array(w * h) });
/** Copia o quadro `f` para (x, y) da folha `to` */
function place(to, f, x, y) {
  for (const layer of ['px', 'nor']) for (let r = 0; r < f.h; r++) to[layer].set(f[layer].subarray(r * f.w, (r + 1) * f.w), (y + r) * to.w + x);
}

/** Grades da revelação (color: null = transparente; normal e glow: develop.mjs) → quadro */
export function toFrame({ color, normal, glow, w, h, ox, oy }, plane = PLANE.actor) {
  const f = { ...blank(w, h), ox, oy };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (color[y][x] == null) continue;
      const [nx, ny] = normal[y][x] ?? [0, 0];
      f.px[y * w + x] = (0xff000000 | color[y][x]) >>> 0;
      f.nor[y * w + x] = normalColor(nx, ny, glow[y][x] == null ? plane : PLANE.glow);
    }
  return f;
}

/** Caixa do que está pintado: [x0, y0, x1, y1] (vazio: um pixel no canto) */
export function bounds({ w, h, px }) {
  let [x0, y0, x1, y1] = [w, h, 0, 0];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (px[y * w + x]) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x + 1);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y + 1);
      }
  return x1 > x0 ? [x0, y0, x1, y1] : [0, 0, 1, 1];
}
/** Corta o quadro numa caixa, que pode passar da borda (o ponto de apoio acompanha) */
export function crop(f, [x0, y0, x1, y1]) {
  const out = { ...blank(x1 - x0, y1 - y0), ox: f.ox - x0, oy: f.oy - y0 };
  for (let y = 0; y < out.h; y++)
    for (let x = 0; x < out.w; x++) {
      const [sx, sy] = [x + x0, y + y0];
      if (sx < 0 || sy < 0 || sx >= f.w || sy >= f.h) continue;
      for (const layer of ['px', 'nor']) out[layer][y * out.w + x] = f[layer][sy * f.w + sx];
    }
  return out;
}
export const trim = (f) => crop(f, bounds(f));

/** Quadro com pixel encostado na borda = desenho cortado: acusa na geração, não no jogo */
export function checkMargins(f, name) {
  for (let i = 0; i < f.w; i++) if (f.px[i] || f.px[(f.h - 1) * f.w + i]) throw new Error(`${name}: desenho cortado em cima ou embaixo`);
  for (let i = 0; i < f.h; i++) if (f.px[i * f.w] || f.px[i * f.w + f.w - 1]) throw new Error(`${name}: desenho cortado do lado`);
  return f;
}

/** Quantos quadros de `w` px cabem numa fileira da folha */
export const columns = (w, count, width = 2048) => Math.min(count, Math.floor(width / w));
/** Quadros do mesmo tamanho em fileiras (o Phaser os numera na ordem da leitura) */
export function sheet(frames) {
  const { w, h } = frames[0];
  const cols = columns(w, frames.length);
  const out = blank(w * cols, h * Math.ceil(frames.length / cols));
  frames.forEach((f, i) => place(out, f, (i % cols) * w, Math.floor(i / cols) * h));
  return out;
}

/**
 * Recorta e empacota em prateleiras, com 1 px de folga. Devolve a imagem e, na ordem da lista, o lugar de cada quadro:
 * [x, y, largura, altura, apoio x, apoio y].
 */
export function pack(frames, width = 1024) {
  const items = frames.map((f) => ({ f: trim(f) }));
  const order = [...items].sort((a, b) => b.f.h - a.f.h || b.f.w - a.f.w);
  let [x, y, shelf] = [1, 1, 0];
  for (const it of order) {
    if (x + it.f.w + 1 > width) [x, y, shelf] = [1, y + shelf + 1, 0];
    Object.assign(it, { x, y });
    x += it.f.w + 1;
    shelf = Math.max(shelf, it.f.h);
  }
  const out = blank(width, y + shelf + 1);
  for (const it of items) place(out, it.f, it.x, it.y);
  return { ...out, places: items.map((it) => [it.x, it.y, it.f.w, it.f.h, Math.round(it.f.ox), Math.round(it.f.oy)]) };
}
