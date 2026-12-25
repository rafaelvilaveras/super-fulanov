// Grava a música comprimida: Opus (biblioteca opusscript) dentro de um arquivo Ogg. O navegador devolve exatamente as mesmas
// amostras, sem sobra nas pontas, e por isso os trechos se emendam.
import { createRequire } from 'node:module';

const OpusScript = createRequire(import.meta.url)('opusscript');
const RATE = 48000;
/** Amostras por pacote (20 ms) e as que o codificador põe antes do som */
const FRAME = 960;
const SKIP = 312;
/** Pacotes por página (1 s) */
const PAGE = 50;

const CRC = Uint32Array.from({ length: 256 }, (_, i) => {
  let r = i << 24;
  for (let k = 0; k < 8; k++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
  return r >>> 0;
});
const checksum = (bytes) => {
  let c = 0;
  for (const b of bytes) c = ((c << 8) ^ CRC[(c >>> 24) ^ b]) >>> 0;
  return c;
};

/** `granule` = quantas amostras já saíram ao fim desta página */
function page(packets, seq, granule, { first = false, last = false } = {}) {
  const lengths = packets.flatMap((p) => [...Array(Math.floor(p.length / 255)).fill(255), p.length % 255]);
  const head = Buffer.alloc(27 + lengths.length);
  head.write('OggS', 0);
  head[5] = (first ? 2 : 0) | (last ? 4 : 0);
  head.writeBigInt64LE(BigInt(granule), 6);
  head.writeUInt32LE(1, 14);
  head.writeUInt32LE(seq, 18);
  head[26] = lengths.length;
  head.set(lengths, 27);
  const out = Buffer.concat([head, ...packets]);
  out.writeUInt32LE(checksum(out), 22);
  return out;
}
function headers() {
  const id = Buffer.alloc(19);
  id.write('OpusHead', 0);
  id[8] = 1;
  id[9] = 2; // canais
  id.writeUInt16LE(SKIP, 10);
  id.writeUInt32LE(RATE, 12);
  const maker = Buffer.from('super-fulanov');
  const tags = Buffer.alloc(16 + maker.length);
  tags.write('OpusTags', 0);
  tags.writeUInt32LE(maker.length, 8);
  maker.copy(tags, 12);
  return [page([id], 0, 0, { first: true }), page([tags], 1, 0)];
}

/** Um par estéreo (Float32Array, 48 kHz) vira o arquivo; `kbps` = tamanho médio por segundo */
export function encode(sides, kbps) {
  const coder = new OpusScript(RATE, 2, OpusScript.Application.AUDIO);
  coder.setBitrate(kbps * 1000);
  coder.encoderCTL(4010, 10); // esforço máximo
  coder.encoderCTL(4024, 3002); // é música, não voz
  const total = sides[0].length + SKIP;
  const packets = [];
  const pcm = Buffer.alloc(FRAME * 4);
  for (let from = 0; from < total; from += FRAME) {
    for (let i = 0; i < FRAME; i++)
      sides.forEach((s, side) => pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round((s[from + i] ?? 0) * 32767))), i * 4 + side * 2));
    packets.push(coder.encode(pcm, FRAME));
  }
  coder.delete();
  const pages = headers();
  for (let i = 0; i < packets.length; i += PAGE) {
    const last = i + PAGE >= packets.length;
    pages.push(page(packets.slice(i, i + PAGE), pages.length, last ? total : (i + PAGE) * FRAME, { last }));
  }
  return Buffer.concat(pages);
}
