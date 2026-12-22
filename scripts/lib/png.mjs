// PNG mínimo (sem dependências), compartilhado pelos geradores de assets.
import { deflateSync, crc32 } from 'node:zlib';

const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
const file = (width, height, colorType, chunks) => {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, colorType, 0, 0, 0], 8); // 8 bits por canal (ou por índice)
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), ...chunks, chunk('IEND', Buffer.alloc(0))]);
};

/** RGBA (Buffer com 4 bytes por pixel) → PNG */
export function png(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height); // cada linha começa com o filtro "none" (0)
  for (let y = 0; y < height; y++) rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  return file(width, height, 6, [chunk('IDAT', deflateSync(raw))]);
}

/** Uint32Array 0xAARRGGBB → PNG com paleta (bem menor); acima de 256 cores, RGBA comum */
export function pngSmall(width, height, px) {
  const colors = [...new Set(px)].sort((a, b) => (a >>> 24) - (b >>> 24) || ((a >> 8) & 255) - ((b >> 8) & 255));
  if (colors.length > 256) {
    const rgba = Buffer.alloc(px.length * 4);
    px.forEach((c, i) => rgba.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, c >>> 24], i * 4));
    return png(width, height, rgba);
  }
  const index = new Map(colors.map((c, i) => [c, i]));
  const plte = Buffer.from(colors.flatMap((c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255]));
  const trns = Buffer.from(colors.map((c) => c >>> 24));
  const raw = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) raw[y * (width + 1) + 1 + x] = index.get(px[y * width + x]);
  return file(width, height, 3, [chunk('PLTE', plte), chunk('tRNS', trns), chunk('IDAT', deflateSync(raw, { level: 9, memLevel: 9 }))]);
}

/** 0xRRGGBB → [r, g, b, 255] */
export const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255, 255];
