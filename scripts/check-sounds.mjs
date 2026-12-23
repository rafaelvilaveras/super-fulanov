// pnpm check:sounds [filtro] [--desenha=pasta] : prepara os sons do jogo em Node e mede cada um (duração, pico, volume
// percebido, onde está a energia, tempo de preparo), acusando os defeituosos. Os ecos dos lugares são os `room.*`. Com
// --desenha, grava o WAV e o espectrograma (tempo na horizontal, frequência na vertical, 50 Hz embaixo e 16 kHz em cima).

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
import { png } from './lib/png.mjs';

const args = process.argv.slice(2);
const folder = args.find((a) => a.startsWith('--desenha='))?.slice(10);
const filter = new RegExp(args.find((a) => !a.startsWith('--')) ?? '.');
const RATE = 48000; // a mesma do audio/baker.ts

const vite = await createServer({ configFile: false, root: process.cwd(), server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' });
const { BANK, bake } = await vite.ssrLoadModule('/src/audio/bank.ts');
const { loudness, setRate } = await vite.ssrLoadModule('/src/audio/dsp.ts');
const { PLACES, wetOf } = await vite.ssrLoadModule('/src/audio/rooms.ts');

/** Transformada rápida de Fourier no lugar */
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const w = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len)
      for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(w * k), s = Math.sin(w * k);
        const a = i + k, b = a + len / 2;
        const x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
        re[b] = re[a] - x;
        im[b] = im[a] - y;
        re[a] += x;
        im[a] += y;
      }
  }
}
const N = 1024;
const hann = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
/** Força (dB) de cada frequência no trecho que começa em `at` */
function slice(s, at) {
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N; i++) re[i] = (s[at + i] ?? 0) * hann[i];
  fft(re, im);
  return Float64Array.from({ length: N / 2 }, (_, k) => (re[k] ** 2 + im[k] ** 2) / (N * N * 0.09));
}

const HEAT = [[0, 0, 4], [40, 10, 70], [120, 20, 100], [200, 50, 60], [245, 130, 30], [255, 220, 110], [255, 255, 240]];
const heat = (v) => {
  const x = Math.min(0.9999, Math.max(0, v)) * (HEAT.length - 1);
  const i = Math.floor(x);
  return HEAT[i].map((c, k) => Math.round(c + (HEAT[i + 1][k] - c) * (x - i)));
};
/** Desenho: onda em cima (40 px), espectrograma embaixo (160 px) */
function picture(s, rate) {
  const W = Math.max(60, Math.min(900, Math.round((s.length / rate) * 300)));
  const H = 200;
  const img = Buffer.alloc(W * H * 4);
  const dot = (x, y, [r, g, b]) => img.set([r, g, b, 255], (y * W + x) * 4);
  for (let x = 0; x < W; x++) {
    const a = Math.floor((x / W) * s.length), b = Math.max(a + 1, Math.floor(((x + 1) / W) * s.length));
    let lo = 0, hi = 0;
    for (let i = a; i < b; i++) {
      lo = Math.min(lo, s[i]);
      hi = Math.max(hi, s[i]);
    }
    for (let y = 0; y < 40; y++) dot(x, y, y >= 20 - hi * 19 && y <= 20 - lo * 19 ? [120, 220, 240] : [16, 18, 26]);
    const spec = slice(s, Math.max(0, a - N / 2));
    for (let y = 0; y < 160; y++) {
      const hz = 50 * (16000 / 50) ** (1 - y / 159);
      const k = (hz * N) / rate;
      const i = Math.min(N / 2 - 1, Math.floor(k));
      dot(x, y + 40, heat((10 * Math.log10(spec[i] * (hz / 400) ** 0.6 + 1e-12) + 84) / 74));
    }
  }
  return png(W, H, img);
}
function wav(channels, rate) {
  const n = channels[0].length, c = channels.length;
  const b = Buffer.alloc(44 + n * c * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * c * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(c, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * c * 2, 28);
  b.writeUInt16LE(c * 2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * c * 2, 40);
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, channels[k][i])) * 32767), 44 + (i * c + k) * 2);
  return b;
}

if (folder) mkdirSync(folder, { recursive: true });
const names = Object.keys(BANK).filter((n) => filter.test(n));
let spent = 0, bytes = 0, bad = 0;
for (const name of names) {
  const def = BANK[name];
  for (let take = 0; take < def.takes; take++) {
    const t0 = performance.now();
    const { channels, rate } = bake(name, take, RATE);
    const ms = performance.now() - t0;
    spent += ms;
    bytes += channels.length * channels[0].length * 4;
    if (take && !folder) continue;
    const s = channels[0];
    let peak = 0, broken = false;
    for (const c of channels) for (const v of c) {
      if (!Number.isFinite(v)) broken = true;
      peak = Math.max(peak, Math.abs(v));
    }
    setRate(rate);
    const loud = loudness(channels, def.loop);
    // Quanto da energia está em grave (<200 Hz), médio (200–2000) e agudo
    const band = [0, 0, 0];
    for (let at = 0; at < s.length; at += N / 2) slice(s, at).forEach((e, k) => (band[(k * rate) / N < 200 ? 0 : (k * rate) / N < 2000 ? 1 : 2] += e));
    const sum = band[0] + band[1] + band[2] || 1;
    // Tempo até o pico
    let hit = 0;
    for (let i = 0; i < s.length; i++) if (Math.abs(s[i]) > Math.abs(s[hit])) hit = i;
    const faults = [broken && 'NÚMERO INVÁLIDO', peak < 0.003 && 'MUDO', Math.abs(loud - def.loud) > 2.5 && `volume saiu ${(loud - def.loud).toFixed(1)} dB do pedido`, s.length / rate > 7 && !def.loop && 'LONGO DEMAIS'].filter(Boolean);
    bad += faults.length ? 1 : 0;
    if (!take)
      console.log(
        `${name.padEnd(24)} ${(s.length / rate).toFixed(2).padStart(5)} s  pico ${peak.toFixed(2)}  ${loud.toFixed(1).padStart(6)} dB  g/m/a ${band.map((e) => String(Math.round((e / sum) * 100)).padStart(3)).join(' ')}  ataque ${((hit / rate) * 1000).toFixed(0).padStart(4)} ms  ${ms.toFixed(0).padStart(4)} ms  ${faults.join(', ')}`,
      );
    if (folder && !take) {
      writeFileSync(join(folder, `${name}.png`), picture(s, rate));
      writeFileSync(join(folder, `${name}.wav`), wav(channels, rate));
    }
  }
}
for (const place of PLACES.filter((p) => filter.test(`room.${p}`))) {
  const { channels, rate } = bake(`room.${place}`, 0, RATE);
  const energy = channels.reduce((sum, c) => sum + c.reduce((s, v) => s + v * v, 0), 0) / channels.length;
  // Tempo até cair 60 dB: onde sobra um milionésimo da energia
  const left = channels[0].slice();
  let tail = 0, end = 0;
  for (let i = left.length - 1; i >= 0; i--) if ((tail += left[i] ** 2) > energy * 1e-5) { end = i; break; }
  const fault = !(Math.abs(Math.sqrt(energy) - wetOf(place)) < 0.05) && `força ${Math.sqrt(energy).toFixed(2)}, pedida ${wetOf(place)}`;
  bad += fault ? 1 : 0;
  console.log(`${`room.${place}`.padEnd(24)} ${(channels[0].length / rate).toFixed(2).padStart(5)} s  some em ${(end / rate).toFixed(2)} s  ${fault || ''}`);
  if (folder) {
    writeFileSync(join(folder, `room.${place}.png`), picture(channels[0], rate));
    writeFileSync(join(folder, `room.${place}.wav`), wav(channels, rate));
  }
}
console.log(`\n${names.length} sons, ${(spent / 1000).toFixed(1)} s de preparo, ${(bytes / 1048576).toFixed(1)} MB em amostras, ${bad} com defeito`);
await vite.close();
process.exit(bad ? 1 : 0);
