// Gera os tilesets (PNG) e os mapas no formato JSON do Tiled, descritos com a DSL (scripts/maps/).
// Uso: node scripts/gen-placeholder-assets.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { TILES_ATO2, tilesetPng } from './art/tileset.mjs';
import { writeMaps } from './maps/index.mjs';

const TILES = new URL('../public/assets/tiles/', import.meta.url);

mkdirSync(TILES, { recursive: true });
writeFileSync(new URL('tileset.png', TILES), tilesetPng());
writeFileSync(new URL('tileset-ato2.png', TILES), tilesetPng(TILES_ATO2));
const maps = writeMaps();
console.log(`tilesets e ${maps.length} mapas gerados: ${maps.join(', ')}`);
