// Mostra um mapa gerado (ou um trecho) em texto: pnpm map:ascii <mapa> [x0 x1 y0 y1]
// # sólido  = viga  | grade  x rachada  ^ espinhos  % parede falsa  . vazio; objetos: S spawn E inimigo I item P powerup W arma C checkpoint J jumppad K chave L alavanca R runa H perigo
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [key, ...r] = process.argv.slice(2);
if (!key) throw new Error('uso: pnpm map:ascii <mapa> [x0 x1 y0 y1]');
const { GID } = await import(pathToFileURL(`${root}/scripts/art/tileset.mjs`).href);
const json = JSON.parse(readFileSync(`${root}/public/assets/maps/${key}.json`, 'utf8'));
const W = json.width, H = json.height, T = json.tilewidth;
const [x0, x1, y0, y1] = r.length ? r.map(Number) : [0, W - 1, 0, H - 1];
const clampX = (v) => Math.max(0, Math.min(W - 1, v));
const clampY = (v) => Math.max(0, Math.min(H - 1, v));
const ground = json.layers.find((l) => l.name === 'ground').data;
const ch = { [GID.SOLID]: '#', [GID.TOP]: '#', [GID.BEAM]: '=', [GID.GRATE]: '|', [GID.CRACKED]: 'x', [GID.SPIKES]: '^' };
const grid = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => ch[ground[y * W + x]] ?? '.'));
const letter = { spawn: 'S', enemy: 'E', item: 'I', powerup: 'P', weapon: 'W', checkpoint: 'C', jumppad: 'J', key: 'K', lever: 'L', rune: 'R' };
for (const o of json.layers.find((l) => l.name === 'objects').objects) {
  if (o.type === 'hazard' || o.type === 'fakewall') {
    const c = o.type === 'hazard' ? 'H' : '%';
    for (let y = o.y / T; y < (o.y + o.height) / T; y++) for (let x = o.x / T; x < (o.x + o.width) / T; x++) grid[y][x] = c;
    continue;
  }
  const l = letter[o.type];
  if (!l) continue;
  const x = Math.floor(o.x / T), y = o.point ? Math.floor((o.y - 1) / T) : o.y / T;
  if (grid[y]?.[x] !== undefined) grid[y][x] = l;
}
const tens = '    ' + Array.from({ length: x1 - x0 + 1 }, (_, i) => ((x0 + i) % 10 === 0 ? String(Math.floor((x0 + i) / 10) % 10) : ' ')).join('');
const ones = '    ' + Array.from({ length: x1 - x0 + 1 }, (_, i) => (x0 + i) % 10).join('');
console.log(tens + '\n' + ones);
for (let y = clampY(y0); y <= clampY(y1); y++) console.log(String(y).padStart(3) + ' ' + grid[y].slice(clampX(x0), clampX(x1) + 1).join(''));
