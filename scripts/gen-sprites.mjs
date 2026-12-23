// Gera as folhas de sprites a partir dos desenhos em scripts/art/.
// Uso: pnpm gen:sprites  →  public/assets/sprites/*.png + rig.json + fx.json
//      pnpm gen:sprites efeitos inimigos  →  só essas partes (personagens, efeitos, inimigos, itens)
//
// Personagens, armas, magias e inimigos do Ato 1 são esculturas 3D (sculpt.mjs) reveladas em pixel art de poucos tons
// (develop.mjs), calculadas em paralelo por bake.mjs, assim como os efeitos (projéteis, clarões, explosões, gore:
// effects.mjs). Chefes, monstros do Ato 2 e itens usam o pincel volumétrico de antes (volume.mjs).
// Os PNGs podem ser retocados no Aseprite, mas rodar o script de novo sobrescreve.
import { mkdirSync, writeFileSync } from 'node:fs';
import { bounds, crop, pack, strip, trim } from './art/atlas.mjs';
import { AIMS, ARSENALS, FRAMES, MONSTERS, SHAPES, shoulderPath } from './art/bake.mjs';
import { BOSS_SHEETS } from './art/bosses.mjs';
import { EFFECT_SHEETS } from './art/effects.mjs';
import { HOLDS } from './art/figures.mjs';
import { ITEM_SHEETS } from './art/items.mjs';
import { MONSTER_SHEETS } from './art/monsters.mjs';
import { MONSTER_SHEETS_2 } from './art/monsters2.mjs';
import { spikeFrames } from './art/traps.mjs';
import { colorSheetPng } from './art/volume.mjs';
import { pngSmall } from './lib/png.mjs';
import { runAll } from './lib/pool.mjs';

const OUT = new URL('../public/assets/sprites/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const write = (name, data) => writeFileSync(new URL(name, OUT), data);
const save = (name, { w, h, px }) => write(name, pngSmall(w, h, px));
/**
 * Folha de personagem: quem aparece nas fases com luz por pixel leva junto as normais, em <nome>-n.png (lista igual a
 * hasNormals em src/art/sprites.ts).
 */
const LIT = /^(soldado|bastiao$|arms-(soldado|bastiao)$|guns-(weapon|marine)$|monster-|spikes$)/;
const saveSheet = (name, { w, h, px, nor }) => {
  save(`${name}.png`, { w, h, px });
  if (LIT.test(name)) save(`${name}-n.png`, { w, h, px: nor });
};
const start = Date.now();
const parts = process.argv.slice(2);
const PARTS = ['personagens', 'efeitos', 'inimigos', 'itens'];
for (const p of parts) if (!PARTS.includes(p)) throw new Error(`Parte desconhecida: ${p} (existem: ${PARTS.join(', ')})`);
const asked = (part) => !parts.length || parts.includes(part);
const range = (n) => Array.from({ length: n }, (_, i) => i);
const TIERS = [0, 1, 2];
const mk = (t) => (t ? `-mk${t + 1}` : '');

// ---------- esculturas (em paralelo) ----------
// As armas vão primeiro: são as tarefas mais demoradas
const tasks = [];
const want = (...task) => tasks.push(task) - 1;
const guns = !asked('personagens') ? [] : Object.entries(ARSENALS).flatMap(([set, { ids }]) => ids.flatMap((id) => TIERS.map((t) => ({ set, id, t, job: want('weapon', set, id, t) }))));
const clothes = !asked('personagens') ? [] : SHAPES.map((shape, s) => ({
  ...shape,
  bodies: range(FRAMES).map((f) => want('body', s, f)),
  arms: range(AIMS).map((a) => want('arms', s, a)),
  // Armadura achada nas fases (níveis 1 a 3): o item é a própria roupa
  suit: /-(a|b)[1-3]$/.test(shape.looks[0][0]) ? want('suit', s) : null,
}));
const monsters = !asked('inimigos') ? [] : Object.entries(MONSTERS).map(([kind, { frames }]) => ({ kind, jobs: frames.map((_, i) => want('monster', kind, i)) }));
const effects = !asked('efeitos') ? [] : Object.entries(EFFECT_SHEETS).map(([sheet, list]) => ({ sheet, jobs: list.map((_, i) => want('effect', sheet, i)) }));
const baked = await runAll(new URL('./art/bake.mjs', import.meta.url), tasks);

// ---------- personagens ----------
/** O que o jogo precisa para montar as camadas (src/art/rig.ts) */
const rig = { shoulders: {}, arms: {}, guns: {} };
const families = Map.groupBy(clothes, (c) => c.family);
clothes.forEach((c, s) => {
  c.looks.forEach(([key], look) => {
    saveSheet(key, strip(c.bodies.map((job) => baked[job][look])));
    rig.shoulders[key] = shoulderPath(s);
  });
  if (c.suit !== null) save(`item-suit-${c.looks[0][0]}.png`, trim(baked[c.suit]));
});
for (const [family, members] of families) {
  // Um atlas por família: em cada ângulo de mira, o braço de perto e os de longe (um por lugar da mão de apoio)
  const frames = [];
  const lists = []; // em que lista entra o lugar de cada quadro (mesma ordem de frames)
  for (const c of members)
    c.looks.forEach(([key], look) => {
      const near = [];
      const far = HOLDS.map(() => []);
      rig.arms[key] = { atlas: `arms-${family}`, near, far };
      for (const job of c.arms)
        baked[job][look].forEach((f, i) => {
          frames.push(f);
          lists.push(i ? far[i - 1] : near);
        });
    });
  const atlas = pack(frames);
  atlas.places.forEach((place, i) => lists[i].push(place));
  saveSheet(`arms-${family}`, atlas);
}

// ---------- armas ----------
for (const set of guns.length ? Object.keys(ARSENALS) : []) {
  const own = guns.filter((g) => g.set === set);
  const atlas = pack(own.flatMap((g) => baked[g.job].aims));
  saveSheet(`guns-${set}`, atlas);
  own.forEach((g, i) => {
    const { hold, tip } = baked[g.job];
    rig.guns[`${set}-${g.id}${mk(g.t)}`] = { atlas: `guns-${set}`, frames: atlas.places.slice(i * AIMS, (i + 1) * AIMS), hold, tip };
  });
  // Ícones (itens no chão, HUD, catálogo): os três níveis no mesmo recorte
  for (const id of ARSENALS[set].ids) {
    const icons = TIERS.map((t) => baked[own.find((g) => g.id === id && g.t === t).job].icon);
    const boxes = icons.map(bounds);
    const box = [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3]))];
    icons.forEach((f, t) => save(`${set}-${id}${mk(t)}.png`, crop(f, box)));
  }
}
if (guns.length) write('rig.json', JSON.stringify(rig));

// ---------- efeitos ----------
// fx.json: em cada folha, os lugares dos quadros em fila (6 números cada: pack) e, por efeito, onde começam os dele
const fx = {};
for (const { sheet, jobs } of effects) {
  const list = jobs.flatMap((job) => baked[job]);
  const atlas = pack(list.flatMap((e) => e.cels), 2048);
  save(`${sheet}.png`, atlas);
  let first = 0;
  fx[sheet] = { places: atlas.places.flat(), effects: {} };
  for (const { key, size, turns, variants, frames, fps, cels } of list) {
    fx[sheet].effects[key] = [first, size, turns, variants, frames, fps];
    first += cels.length;
  }
}
if (effects.length) write('fx.json', JSON.stringify(fx));

// ---------- inimigos, armadilhas e itens ----------
for (const { kind, jobs } of monsters) saveSheet(`monster-${kind}`, strip(jobs.map((job) => baked[job])));
const drawn = asked('inimigos') ? Object.entries({ ...MONSTER_SHEETS, ...MONSTER_SHEETS_2, ...BOSS_SHEETS }) : [];
for (const [key, { frames }] of drawn) write(`monster-${key}.png`, colorSheetPng(frames));
if (asked('inimigos')) saveSheet('spikes', strip(spikeFrames()));
const items = asked('itens') ? Object.entries(ITEM_SHEETS) : [];
for (const [key, grid] of items) write(`${key}.png`, colorSheetPng([grid]));

const count = Object.entries({
  roupas: Object.keys(rig.shoulders).length,
  'armas e magias': guns.length,
  inimigos: monsters.length + drawn.length,
  efeitos: effects.reduce((n, e) => n + Object.keys(fx[e.sheet].effects).length, 0),
  itens: items.length,
}).filter(([, n]) => n);
console.log(`sprites gerados em ${((Date.now() - start) / 1000).toFixed(0)} s: ${count.map(([what, n]) => `${n} ${what}`).join(', ')}`);
