// Gera os cenários desenhados das fases da campanha (scripts/art/scene/), em paralelo.
// Uso: pnpm gen:scenes [fase]  →  public/assets/scenes/<fase>/*.png + scene.json (lidos por src/art/scenes.ts)
//
// O cenário segue a planta de public/assets/maps/<fase>.json: depois de mexer num mapa, rode antes `pnpm gen:assets`.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { pack } from './art/atlas.mjs';
import { facts, SCENES } from './art/scene/bake.mjs';
import { fittings } from './art/scene/fittings.mjs';
import { candleSheet, flameSheet } from './art/scene/flames.mjs';
import { pngSmall } from './lib/png.mjs';
import { runAll } from './lib/pool.mjs';
import { Plan } from './art/scene/plan.mjs';

const ROOT = new URL('../public/assets/scenes/', import.meta.url);
const start = Date.now();
const save = (path, { w, h, px }) => writeFileSync(new URL(path, ROOT), pngSmall(w, h, px));
const saveJson = (path, data) => writeFileSync(new URL(path, ROOT), JSON.stringify(data));
/** Cor e normais: <nome>.png e <nome>-n.png */
const saveLit = (path, { w, h, px, nor }) => {
  save(`${path}.png`, { w, h, px });
  save(`${path}-n.png`, { w, h, px: nor });
};
const range = (n) => Array.from({ length: n }, (_, i) => i);

const [only] = process.argv.slice(2);
if (only && !SCENES[only]) throw new Error(`fase sem cenário: ${only} (há: ${Object.keys(SCENES).join(', ')})`);
const rooms = only ? [only] : Object.keys(SCENES);

const tasks = [];
const want = (...task) => tasks.push(task) - 1;
const jobs = rooms.map((room) => ({
  room,
  chunks: range(SCENES[room].chunks[0] * SCENES[room].chunks[1]).map((i) => want('chunk', room, i)),
  veils: new Plan(room, SCENES[room]).secrets.map((_, i) => want('veil', room, i)),
  far: want('far', room),
  mid: want('mid', room),
  front: [...new Set(SCENES[room].silhouettes.map(([name]) => name))].map((name) => [name, want('front', room, name)]),
}));
const done = await runAll(new URL('./art/scene/bake.mjs', import.meta.url), tasks);

mkdirSync(ROOT, { recursive: true });
save('flame.png', flameSheet());
save('candle.png', candleSheet());
// Portão, alavanca, chave...: atlas no formato do Phaser, com o ponto de apoio de cada peça
const { pieces: byName, candles } = fittings();
const pieces = Object.entries(byName);
const board = pack(
  pieces.map(([, f]) => f),
  256,
);
saveLit('fittings', board);
saveJson('fittings.json', {
  frames: Object.fromEntries(
    pieces.map(([name], i) => {
      const [x, y, w, h, ox, oy] = board.places[i];
      return [
        name,
        {
          frame: { x, y, w, h },
          rotated: false,
          trimmed: false,
          sourceSize: { w, h },
          spriteSourceSize: { x: 0, y: 0, w, h },
          anchor: { x: ox / w, y: oy / h },
        },
      ];
    }),
  ),
  candles,
});
for (const job of jobs) {
  const dir = `${job.room}/`;
  rmSync(new URL(dir, ROOT), { recursive: true, force: true });
  mkdirSync(new URL(dir, ROOT), { recursive: true });
  const pair = (color, normal, { w, h, ...image }) => {
    save(`${dir}${color}.png`, { w, h, px: image.color });
    save(`${dir}${normal}.png`, { w, h, px: image.normal });
  };
  job.chunks.forEach((t, i) => pair(`c${i}`, `n${i}`, done[t]));
  job.veils.forEach((t, i) => pair(`v${i}`, `vn${i}`, done[t]));
  save(`${dir}far.png`, done[job.far]);
  save(`${dir}mid.png`, done[job.mid]);

  // Silhuetas numa folha só
  const sheet = pack(
    job.front.map(([, t]) => ({ ...done[t], px: done[t].color, nor: done[t].normal, ox: 0, oy: 0 })),
    512,
  );
  saveLit(`${dir}front`, sheet);

  saveJson(`${dir}scene.json`, {
    ...facts(job.room),
    chunks: job.chunks.map((t) => [done[t].x, done[t].y]),
    veils: job.veils.map((t) => ({ at: done[t].at, x: done[t].x, y: done[t].y })),
    frontFrames: Object.fromEntries(job.front.map(([name, t], k) => [name, { box: sheet.places[k].slice(0, 4), edge: done[t].edge }])),
  });
}
console.log(`cenários gerados em ${((Date.now() - start) / 1000).toFixed(0)} s: ${rooms.join(', ')}`);
