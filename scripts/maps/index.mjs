// Mapas descritos com a DSL (scripts/maps/lib.mjs). Cada módulo exporta uma função que grava o mapa.
// Mapa novo: criar o módulo aqui e acrescentar a chave em MAP_KEYS (src/data/rooms.ts).
import anel from './anel.mjs';
import bestiario from './bestiario.mjs';
import campo from './campo.mjs';
import canais from './canais.mjs';
import catedral from './catedral.mjs';
import cisternas from './cisternas.mjs';
import covil from './covil.mjs';
import claustro from './claustro.mjs';
import cripta from './cripta.mjs';
import farol from './farol.mjs';
import fenda from './fenda.mjs';
import fosso from './fosso.mjs';
import fundicao from './fundicao.mjs';
import masmorras from './masmorras.mjs';
import mercado from './mercado.mjs';
import palacio from './palacio.mjs';
import porto from './porto.mjs';
import profunda from './profunda.mjs';
import ressaca from './ressaca.mjs';
import ruinas from './ruinas.mjs';
import teste from './teste.mjs';
import treino from './treino.mjs';

export const MAPS = [campo, cripta, masmorras, catedral, fosso, fundicao, claustro, covil, ressaca, porto, canais, mercado, farol, cisternas, palacio, fenda, ruinas, profunda, anel, treino, teste, bestiario];

export function writeMaps() {
  return MAPS.map((write) => write());
}
