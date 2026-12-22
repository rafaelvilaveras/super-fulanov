// Campo de distância até a rocha, para as sombras da luz por pixel: cada texel cobre CELL px do mundo e guarda quanto
// falta até a borda da pedra (vermelho acima de 128 = espaço livre, abaixo = dentro dela).

export const ROCK_CELL = 4;
/** Degraus do vermelho por px (o shader desfaz a mesma conta) */
const SCALE = 1.6;

/** `solid(x, y)` responde por tile; devolve RGBA pronto para uma textura de (w × h) texels */
export function rockField(tilesW: number, tilesH: number, tileSize: number, solid: (x: number, y: number) => boolean) {
  const per = tileSize / ROCK_CELL;
  const w = tilesW * per;
  const h = tilesH * per;
  const stone = new Uint8Array(w * h);
  for (let ty = 0; ty < tilesH; ty++)
    for (let tx = 0; tx < tilesW; tx++) {
      if (!solid(tx, ty)) continue;
      for (let y = 0; y < per; y++) stone.fill(1, (ty * per + y) * w + tx * per, (ty * per + y) * w + (tx + 1) * per);
    }
  const outside = distanceTo(stone, w, h, 1);
  const inside = distanceTo(stone, w, h, 0);
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    // As distâncias são entre centros de texel: a borda fica meio texel antes
    const px = stone[i] ? -(inside[i] - 0.5) * ROCK_CELL : (outside[i] - 0.5) * ROCK_CELL;
    const v = Math.round(128 + px * SCALE);
    rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = v;
    rgba[i * 4 + 3] = 255;
  }
  return { w, h, rgba };
}

/** Distância (em texels) até o texel mais próximo com `value`, em duas passadas */
function distanceTo(grid: Uint8Array, w: number, h: number, value: number) {
  const d = new Float32Array(w * h).fill(1e6);
  for (let i = 0; i < d.length; i++) if (grid[i] === value) d[i] = 0;
  const relax = (i: number, x: number, y: number, step: 1 | -1) => {
    let v = d[i];
    const side = step > 0 ? x > 0 : x < w - 1;
    const row = step > 0 ? y > 0 : y < h - 1;
    if (side) v = Math.min(v, d[i - step] + 1);
    if (row) {
      const j = i - step * w;
      v = Math.min(v, d[j] + 1);
      if (x > 0) v = Math.min(v, d[j - 1] + Math.SQRT2);
      if (x < w - 1) v = Math.min(v, d[j + 1] + Math.SQRT2);
    }
    d[i] = v;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) relax(y * w + x, x, y, 1);
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) relax(y * w + x, x, y, -1);
  return d;
}
