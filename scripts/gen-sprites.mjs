// Gera as folhas de sprites a partir dos desenhos em scripts/art/.
// Uso: pnpm gen:sprites  →  public/assets/sprites/*.png + rig.json + fx.json + items.json
//      pnpm gen:sprites efeitos inimigos  →  só essas partes (personagens, efeitos, inimigos, itens)
//      pnpm gen:sprites crab abomknight  →  só estes inimigos (nomes em MONSTERS, art/bake.mjs)
//
// Personagens, armas, lâminas, inimigos e chefes são esculturas 3D (sculpt.mjs) reveladas em pixel art de poucos tons
// (develop.mjs), calculadas em paralelo por bake.mjs, assim como os itens (relics.mjs) e os efeitos (projéteis, clarões,
// explosões, gore: effects.mjs).
// Os PNGs podem ser retocados no Aseprite, mas rodar o script de novo sobrescreve.
import { mkdirSync, writeFileSync } from 'node:fs';
import { bounds, crop, pack, sheet, trim } from './art/atlas.mjs';
import { AIMS, ARMS, ARSENALS, BLADES, framesOf, MONSTERS, SHAPES, shoulderPath } from './art/bake.mjs';
import { EFFECT_SHEETS } from './art/effects.mjs';
import { HOLDS, REACH_DIRS } from './art/figures.mjs';
import { RELIC_SIZE, RELICS } from './art/relics.mjs';
import { spikeFrames } from './art/traps.mjs';
import { pngSmall } from './lib/png.mjs';
import { runAll } from './lib/pool.mjs';

const OUT = new URL('../public/assets/sprites/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const write = (name, data) => writeFileSync(new URL(name, OUT), data);
const save = (name, { w, h, px }) => write(name, pngSmall(w, h, px));
/**
 * Folha com as normais junto, em <nome>-n.png, para a luz por pixel (lista igual a hasNormals em src/art/sprites.ts). As
 * outras cores dos modelos do PvP usam as da primeira.
 */
const LIT = /^(soldado|fulanov$|fulanov-b|cacador$|templario$|bastiao$|arms-|guns-|blades$|cursed$|monster-|spikes$|items$)/;
const saveSheet = (name, { w, h, px, nor }) => {
  save(`${name}.png`, { w, h, px });
  if (LIT.test(name)) save(`${name}-n.png`, { w, h, px: nor });
};
const start = Date.now();
const parts = process.argv.slice(2);
const PARTS = ['personagens', 'efeitos', 'inimigos', 'itens'];
for (const p of parts) if (!PARTS.includes(p) && !MONSTERS[p]) throw new Error(`Parte desconhecida: ${p} (existem: ${PARTS.join(', ')} e os inimigos)`);
const asked = (part) => !parts.length || parts.includes(part);
const range = (n) => Array.from({ length: n }, (_, i) => i);
const TIERS = [0, 1, 2];
const mk = (t) => (t ? `-mk${t + 1}` : '');

// ---------- esculturas (em paralelo) ----------
// As armas vão primeiro: são as tarefas mais demoradas
const tasks = [];
const want = (...task) => tasks.push(task) - 1;
const guns = !asked('personagens') ? [] : Object.entries(ARSENALS).flatMap(([set, { ids }]) => ids.flatMap((id) => TIERS.map((t) => ({ set, id, t, job: want('weapon', set, id, t) }))));
const steel = !asked('personagens') ? [] : BLADES.flatMap((id) => TIERS.map((t) => ({ id, t, job: want('bladeSet', id, t) })));
const flesh = !asked('personagens') ? [] : ARMS.flatMap((id) => TIERS.map((t) => ({ id, t, job: want('armSet', id, t) })));
const clothes = !asked('personagens') ? [] : SHAPES.map((shape, s) => ({
  ...shape,
  bodies: range(framesOf(s)).map((f) => want('body', s, f)),
  arms: shape.family ? range(AIMS).map((a) => want('arms', s, a)) : [],
  reach: shape.duel ? range(REACH_DIRS).map((i) => want('reach', s, i)) : [],
  // Armadura achada nas fases (níveis 1 a 3): o item é a própria roupa
  suit: /-(a|b)[1-3]$/.test(shape.looks[0][0]) ? want('suit', s) : null,
}));
const monsters = Object.entries(MONSTERS)
  .filter(([kind]) => asked('inimigos') || parts.includes(kind))
  .map(([kind, { frames }]) => ({ kind, jobs: frames.map((_, i) => want('monster', kind, i)) }));
const effects = !asked('efeitos') ? [] : Object.entries(EFFECT_SHEETS).map(([name, list]) => ({ name, jobs: list.map((_, i) => want('effect', name, i)) }));
const items = !asked('itens') ? [] : Object.entries(RELICS).flatMap(([key, { frames }]) => range(frames).map((i) => ({ name: `${key}/${i}`, job: want('item', key, i) })));
const baked = await runAll(new URL('./art/bake.mjs', import.meta.url), tasks);

// ---------- personagens ----------
/** O que o jogo precisa para montar as camadas (src/art/rig.ts) */
const rig = { shoulders: {}, far: {}, arms: {}, reach: {}, guns: {}, blades: {}, cursed: {} };
const families = Map.groupBy(
  clothes.filter((c) => c.family),
  (c) => c.family,
);
clothes.forEach((c, s) => {
  c.looks.forEach(([key], look) => {
    saveSheet(key, sheet(c.bodies.map((job) => baked[job][look])));
    rig.shoulders[key] = shoulderPath(s);
  });
  if (c.duel) rig.far[c.looks[0][0]] = shoulderPath(s, 'shF');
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

/** Junta várias listas de quadros num atlas só e devolve os lugares, lista por lista */
const packLists = (name, lists) => {
  const atlas = pack(lists.flat(), 2048);
  saveSheet(name, atlas);
  let at = 0;
  return lists.map((list) => atlas.places.slice(at, (at += list.length)));
};
/** Ícones (itens no chão, HUD, catálogo): os três níveis no mesmo recorte */
const saveIcons = (name, icons) => {
  const boxes = icons.map(bounds);
  const box = [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3]))];
  icons.forEach((f, t) => save(`${name}${mk(t)}.png`, crop(f, box)));
};

// ---------- lâmina e braço (Ato 2) ----------
if (clothes.length) {
  const duelists = clothes.filter((c) => c.duel);
  // Braços soltos: em cada direção, perto do corpo e esticado
  const near = packLists('arms-duel', duelists.flatMap((c) => [0, 1].map((r) => c.reach.map((job) => baked[job][r]))));
  duelists.forEach((c, i) => (rig.reach[c.looks[0][0]] = near.slice(i * 2, i * 2 + 2)));
  packLists('blades', steel.map((b) => baked[b.job].dirs)).forEach((places, i) => {
    const { id, t, job } = steel[i];
    rig.blades[`blade-${id}${mk(t)}`] = { dirs: places, tip: baked[job].tip };
  });
  const states = flesh.flatMap((a) => baked[a.job].states.map((dirs) => ({ a, dirs })));
  packLists('cursed', states.map((s) => s.dirs)).forEach((places, i) => {
    const { id, t } = states[i].a;
    (rig.cursed[`arm-${id}${mk(t)}`] ??= []).push(places);
  });
  for (const id of BLADES) saveIcons(`blade-${id}`, steel.filter((b) => b.id === id).map((b) => baked[b.job].icon));
  for (const id of ARMS) saveIcons(`arm-${id}`, flesh.filter((a) => a.id === id).map((a) => baked[a.job].icon));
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
  for (const id of ARSENALS[set].ids) saveIcons(`${set}-${id}`, own.filter((g) => g.id === id).map((g) => baked[g.job].icon));
}
if (guns.length) write('rig.json', JSON.stringify(rig));

// ---------- efeitos ----------
// fx.json: em cada folha, os lugares dos quadros em fila (6 números cada: pack) e, por efeito, onde começam os dele
const fx = {};
for (const { name, jobs } of effects) {
  const list = jobs.flatMap((job) => baked[job]);
  const atlas = pack(list.flatMap((e) => e.cels), 2048);
  save(`${name}.png`, atlas);
  let first = 0;
  fx[name] = { places: atlas.places.flat(), effects: {} };
  for (const { key, size, turns, variants, frames, fps, cels } of list) {
    fx[name].effects[key] = [first, size, turns, variants, frames, fps];
    first += cels.length;
  }
}
if (effects.length) write('fx.json', JSON.stringify(fx));

// ---------- itens ----------
// items.json: atlas no formato do Phaser (cada quadro é o recorte de um quadrado igual para todos, com o item no meio) e,
// por item, quantos quadros tem e se a animação vai e volta
if (items.length) {
  const atlas = pack(items.map(({ job }) => baked[job]), 512);
  saveSheet('items', atlas);
  const place = ([x, y, w, h, ox, oy]) => ({
    frame: { x, y, w, h },
    trimmed: true,
    sourceSize: { w: RELIC_SIZE, h: RELIC_SIZE },
    spriteSourceSize: { x: RELIC_SIZE / 2 - ox, y: RELIC_SIZE / 2 - oy, w, h },
  });
  const frames = Object.fromEntries(items.map(({ name }, i) => [name, place(atlas.places[i])]));
  const anims = Object.fromEntries(Object.entries(RELICS).map(([key, { frames: n, yoyo }]) => [key, [n, yoyo]]));
  write('items.json', JSON.stringify({ frames, anims }));
}

// ---------- inimigos e armadilhas ----------
for (const { kind, jobs } of monsters) saveSheet(`monster-${kind}`, sheet(jobs.map((job) => baked[job])));
if (asked('inimigos')) saveSheet('spikes', sheet(spikeFrames()));

const count = Object.entries({
  roupas: Object.keys(rig.shoulders).length,
  'armas e lâminas': guns.length + steel.length + flesh.length,
  inimigos: monsters.length,
  efeitos: effects.reduce((n, e) => n + Object.keys(fx[e.name].effects).length, 0),
  itens: items.length && Object.keys(RELICS).length,
}).filter(([, n]) => n);
console.log(`sprites gerados em ${((Date.now() - start) / 1000).toFixed(0)} s: ${count.map(([what, n]) => `${n} ${what}`).join(', ')}`);
