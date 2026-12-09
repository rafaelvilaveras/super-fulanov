// Mapas descritos com a DSL (scripts/maps/lib.mjs). Cada módulo exporta uma função que grava o mapa.
// Mapa novo: criar o módulo aqui e acrescentar a chave em MAP_KEYS (src/data/rooms.ts).
import bestiario from './bestiario.mjs';
import catedral from './catedral.mjs';
import covil from './covil.mjs';
import claustro from './claustro.mjs';
import cripta from './cripta.mjs';
import fosso from './fosso.mjs';
import fundicao from './fundicao.mjs';
import masmorras from './masmorras.mjs';
import profunda from './profunda.mjs';
import ruinas from './ruinas.mjs';
import teste from './teste.mjs';

export const MAPS = [cripta, masmorras, catedral, fosso, fundicao, claustro, covil, ruinas, profunda, teste, bestiario];

export function writeMaps() {
  return MAPS.map((write) => write());
}
