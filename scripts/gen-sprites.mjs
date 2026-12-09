// Gera as folhas de sprites (PNG) a partir dos desenhos em scripts/art/ (estilo volumétrico, volume.mjs).
// Uso: pnpm gen:sprites  →  public/assets/sprites/*.png + weapons.json (cabo e telha de cada arma)
// Os PNGs podem ser retocados no Aseprite, mas rodar o script de novo sobrescreve.
import { mkdirSync, writeFileSync } from 'node:fs';
import { ARM_PARTS, FIGHTER_SHEETS } from './art/fighters.mjs';
import { ITEM_SHEETS } from './art/items.mjs';
import { MONSTER_SHEETS } from './art/monsters.mjs';
import { PROJECTILE_SHEETS } from './art/projectiles.mjs';
import { colorSheetPng } from './art/volume.mjs';
import { WEAPON_ART, WEAPON_TIERS } from './art/weapons.mjs';

const OUT = new URL('../public/assets/sprites/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const write = (name, data) => writeFileSync(new URL(name, OUT), data);

// Personagens: uma folha por modelo × cor, e os segmentos dos braços
for (const [key, frames] of Object.entries(FIGHTER_SHEETS)) write(`${key}.png`, colorSheetPng(frames));
for (const [key, grid] of Object.entries(ARM_PARTS)) write(`${key}.png`, colorSheetPng([grid]));

// Armas + onde as mãos seguram (coordenadas da textura)
const holds = {};
for (const [id, { grid, pivot, forend }] of Object.entries(WEAPON_ART)) {
  write(`weapon-${id}.png`, colorSheetPng([grid]));
  holds[id] = { pivot, forend, width: grid[0].length, height: grid.length };
  // Upgrades Mk II e Mk III (mesmo tamanho: usam o mesmo cabo e telha)
  WEAPON_TIERS[id].forEach((tier, i) => write(`weapon-${id}-mk${i + 2}.png`, colorSheetPng([tier])));
}
write('weapons.json', JSON.stringify(holds, null, 2));

// Monstros: uma folha por tipo
for (const [key, { frames }] of Object.entries(MONSTER_SHEETS)) write(`monster-${key}.png`, colorSheetPng(frames));

// Projéteis: uma folha de 2 quadros por tipo
for (const [key, { png }] of Object.entries(PROJECTILE_SHEETS)) write(`proj-${key}.png`, png);

// Itens e power-ups: um quadro por textura
for (const [key, grid] of Object.entries(ITEM_SHEETS)) write(`${key}.png`, colorSheetPng([grid]));

console.log(
  `sprites gerados: ${Object.keys(FIGHTER_SHEETS).length} personagens, ${Object.keys(ARM_PARTS).length} segmentos de braço, ` +
    `${Object.keys(WEAPON_ART).length} armas, ${Object.keys(MONSTER_SHEETS).length} monstros, ${Object.keys(PROJECTILE_SHEETS).length} projéteis, ${Object.keys(ITEM_SHEETS).length} itens`,
);
