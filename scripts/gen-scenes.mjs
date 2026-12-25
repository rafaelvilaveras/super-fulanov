// Gera os cenários desenhados das fases, das arenas e do treino (scripts/art/scene/), em paralelo.
// Uso: pnpm gen:scenes [fase]  →  public/assets/scenes/<fase>/*.png + scene.json (lidos por src/art/scenes.ts)
// Sem o nome da fase, refaz todas e também as peças comuns (portão, chamas, lava...).
//
// O cenário segue a planta de public/assets/maps/<fase>.json: depois de mexer num mapa, rode antes `pnpm gen:assets`.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { pack } from './art/atlas.mjs';
import { SCENES, swingKinds, swings, walled } from './art/scene/bake.mjs';
import { swingParts } from './art/scene/swings.mjs';
import { fittings } from './art/scene/fittings.mjs';
import { candleSheet, flameSheet } from './art/scene/flames.mjs';
import { acidSheet, FALLS, fallSheet, lavaSheet, splashSheet } from './art/scene/liquids.mjs';
import { pngSmall } from './lib/png.mjs';
import { runAll } from './lib/pool.mjs';
import { Plan } from './art/scene/plan.mjs';

const ROOT = new URL('../public/assets/scenes/', import.meta.url);
const start = Date.now();
const saveFile = (path, data) => writeFileSync(new URL(path, ROOT), data);
const save = (path, { w, h, px }) => saveFile(path, pngSmall(w, h, px));
const saveJson = (path, data) => saveFile(path, JSON.stringify(data));
/** Cor e normais: <nome>.png e <nome>-n.png */
const saveLit = (path, { w, h, px, nor }) => {
  save(`${path}.png`, { w, h, px });
  save(`${path}-n.png`, { w, h, px: nor });
};
const range = (n) => Array.from({ length: n }, (_, i) => i);
/** Parede atrás de ao menos tanto do objeto: ele faz sombra nela */
const SHADED = 0.45;
/** Folhas das partes vivas de uma fase: uma por tipo e tamanho */
const livingSheets = (room) => [...new Set((SCENES[room].living ?? []).map(([kind, , , r]) => `${kind} ${r}`))].map((id) => id.split(' '));

const [only] = process.argv.slice(2);
if (only && !SCENES[only]) throw new Error(`fase sem cenário: ${only} (há: ${Object.keys(SCENES).join(', ')})`);
const rooms = only ? [only] : Object.keys(SCENES);

const tasks = [];
const want = (...task) => tasks.push(task) - 1;
const jobs = rooms.map((room) => ({
  room,
  chunks: range(SCENES[room].chunks[0] * SCENES[room].chunks[1]).map((i) => want('chunk', room, i)),
  veils: new Plan(room, SCENES[room]).secrets.map((_, i) => want('veil', room, i)),
  patches: new Plan(room, SCENES[room]).patches.map((_, i) => want('patch', room, i)),
  living: livingSheets(room).map(([kind, r]) => want('living', room, kind, Number(r))),
  far: want('far', room),
  mid: want('mid', room),
  deep: SCENES[room].deep ? want('deep', room) : null,
  mists: (SCENES[room].mists ?? []).map((_, i) => want('mist', room, i)),
  card: SCENES[room].card ? want('card', room) : null,
  loose: SCENES[room].loose ? want('loose', room) : null,
  swings: swingKinds(room).map(([name, args]) => swingParts(name).map((part) => want('swing', room, name, args, ...part))),
  facts: want('facts', room),
  front: [...new Set(SCENES[room].silhouettes.map(([name]) => name))].map((name) => [name, want('front', room, name)]),
}));
const done = await runAll(new URL('./art/scene/bake.mjs', import.meta.url), tasks);

mkdirSync(ROOT, { recursive: true });
/** Peças que valem em todas as fases: fogo, líquidos, portão, alavanca, chave... */
function shared() {
  save('flame.png', flameSheet());
  save('candle.png', candleSheet());
  save('lava.png', lavaSheet());
  save('acid.png', acidSheet());
  for (const kind of Object.keys(FALLS)) {
    save(`fall-${kind}.png`, fallSheet(kind));
    save(`splash-${kind}.png`, splashSheet(kind));
  }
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
}
if (!only) shared();
for (const job of jobs) {
  const dir = `${job.room}/`;
  rmSync(new URL(dir, ROOT), { recursive: true, force: true });
  mkdirSync(new URL(dir, ROOT), { recursive: true });
  const pair = (color, normal, image) => {
    saveFile(`${dir}${color}.png`, image.color);
    saveFile(`${dir}${normal}.png`, image.normal);
  };
  job.chunks.forEach((t, i) => pair(`c${i}`, `n${i}`, done[t]));
  job.veils.forEach((t, i) => pair(`v${i}`, `vn${i}`, done[t]));
  job.patches.forEach((t, i) => {
    pair(`k${i}`, `kn${i}`, done[t]);
    if (done[t].glow) saveFile(`${dir}kg${i}.png`, done[t].glow);
  });
  job.living.forEach((t, i) => pair(`l${i}`, `ln${i}`, done[t]));
  saveFile(`${dir}far.png`, done[job.far]);
  saveFile(`${dir}mid.png`, done[job.mid]);
  if (job.deep !== null) saveFile(`${dir}deep.png`, done[job.deep]);
  job.mists.forEach((t, i) => saveFile(`${dir}m${i}.png`, done[t]));
  if (job.card !== null) saveFile(`${dir}card.png`, done[job.card]);

  // Silhuetas numa folha só (as arenas não têm: atrapalhariam a mira)
  const sheet = job.front.length && pack(
    job.front.map(([, t]) => ({ ...done[t], px: done[t].color, nor: done[t].normal, ox: 0, oy: 0 })),
    512,
  );
  if (sheet) saveLit(`${dir}front`, sheet);

  const chunks = job.chunks.map((t) => done[t]);
  /** Marca os que têm parede atrás */
  const shaded = (things, boxes) => things.forEach((it, i) => walled(chunks, boxes[i]) >= SHADED && (it.wall = 1));
  const loose = job.loose === null ? null : done[job.loose];
  if (loose) {
    pair('objects', 'objects-n', loose);
    shaded(loose.objects.things, loose.boxes);
  }
  const swing = job.swings.length ? swings(job.room, job.swings.map((parts) => parts.map((t) => done[t]))) : null;
  if (swing) {
    pair('swings', 'swings-n', swing);
    shaded(swing.swings.things, swing.boxes);
  }

  saveJson(`${dir}scene.json`, {
    ...done[job.facts],
    ...(loose ? { objects: loose.objects } : {}),
    ...(swing ? { swings: swing.swings } : {}),
    chunks: job.chunks.map((t) => [done[t].x, done[t].y]),
    veils: job.veils.map((t) => ({ at: done[t].at, x: done[t].x, y: done[t].y, cells: done[t].cells })),
    patches: job.patches.map((t) => ({ x: done[t].x, y: done[t].y, cells: done[t].cells, glow: !!done[t].glow })),
    living: (SCENES[job.room].living ?? []).map(([kind, x, y, r]) => [x, y, livingSheets(job.room).findIndex((s) => s[0] === kind && Number(s[1]) === r)]),
    livingSheets: job.living.map((t) => ({ kind: done[t].kind, frame: done[t].frame })),
    frontFrames: Object.fromEntries(job.front.map(([name, t], k) => [name, { box: sheet.places[k].slice(0, 4), edge: done[t].edge }])),
  });
}
console.log(`cenários gerados em ${((Date.now() - start) / 1000).toFixed(0)} s: ${rooms.join(', ')}`);
