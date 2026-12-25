// Grava a música do jogo: a orquestra (scripts/music/) toca a partitura inteira e cada trecho vira um arquivo.
// Uso: pnpm gen:music               →  public/assets/music/<música>-<trecho>.ogg + music.json (~3 min)
//      pnpm gen:music cripta porto  →  só essas músicas (nomes em THEMES, music/score.mjs)
//
// Quem toca é o src/systems/Music.ts: ele emenda os trechos pelos tempos anotados em music.json, com a cauda de um soando por
// cima do começo do outro. Os volumes entre um trecho e outro já saem daqui prontos.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { runAll } from './lib/pool.mjs';
import { tasks, THEMES } from './music/score.mjs';

const OUT = new URL('../public/assets/music/', import.meta.url);
const CATALOG = new URL('music.json', OUT);
mkdirSync(OUT, { recursive: true });
const start = Date.now();
const asked = process.argv.slice(2);
for (const name of asked) if (!THEMES[name]) throw new Error(`Música desconhecida: ${name} (existem: ${Object.keys(THEMES).join(', ')})`);

// As lutas primeiro: são os trechos mais demorados
const heavy = ([, part]) => /^(war|m\d|b$)/.test(part);
const list = tasks(asked.length ? asked : undefined).sort((a, b) => heavy(b) - heavy(a));
const made = await runAll(
  new URL('./music/bake.mjs', import.meta.url),
  list.map((task) => ['record', ...task]),
);

/** { música: { act, key: semitons acima de Ré menor, parts: { trecho: [amostras por tempo, tempos por compasso, compassos] } } } */
const catalog = asked.length ? JSON.parse(readFileSync(CATALOG, 'utf8')) : {};
for (const name of new Set(list.map(([name]) => name)))
  catalog[name] = { act: THEMES[name].place === 'drowned' ? 2 : 1, key: THEMES[name].key ?? 0, parts: {} };
let bytes = 0;
list.forEach(([name, part], i) => {
  const { file, time, seconds, loud } = made[i];
  writeFileSync(new URL(`${name}-${part}.ogg`, OUT), file);
  catalog[name].parts[part] = time;
  bytes += file.length;
  const [top, mean] = loud.map((dB) => dB.toFixed(1));
  console.log(
    `${`${name}-${part}`.padEnd(20)} ${seconds.toFixed(1).padStart(5)} s  ${top} dB (média ${mean})  ${(file.length / 1024).toFixed(0).padStart(4)} KB`,
  );
});
const ordered = Object.fromEntries(
  Object.keys(THEMES)
    .filter((name) => catalog[name])
    .map((name) => [name, catalog[name]]),
);
writeFileSync(CATALOG, JSON.stringify(ordered));

// Trechos que saíram da partitura
const alive = new Set(tasks().map(([name, part]) => `${name}-${part}.ogg`));
for (const file of readdirSync(OUT)) if (file.endsWith('.ogg') && !alive.has(file)) rmSync(new URL(file, OUT));
console.log(`${list.length} trechos, ${(bytes / 1048576).toFixed(1)} MB em ${((Date.now() - start) / 1000).toFixed(0)} s`);
