// Tarefas do gen-ui.mjs, calculadas em paralelo (lib/pool.mjs): as letras e as peças das telas.
import { checkMargins, toFrame } from './atlas.mjs';
import { bust } from './busts.mjs';
import { champion } from './champions.mjs';
import { ledge, skyline } from './cover.mjs';
import { fitting } from './furniture.mjs';
import { logo } from './logo.mjs';
import { medal } from './medals.mjs';
import { portrait } from './portraits.mjs';
import { capitalFont, plainFont } from './type/fonts.mjs';

/** Uma letra inteira: { png, xml, w, h }; sem altura, a de texto */
export const font = (face, cap) => (cap ? capitalFont(face, cap) : plainFont());
export const piece = (name) => checkMargins(toFrame(medal(name)), name);
export const figure = (name) => checkMargins(toFrame(portrait(name)), name);
export const title = () => checkMargins(logo(), 'logo');
export const furnishing = (name) => checkMargins(toFrame(fitting(name)), name);
/** Os retratos de uma roupa, um por cor */
export const heads = (shape) => bust(shape).map(toFrame);
/** Um modelo do PvP em corpo inteiro, nas 4 cores */
export const champions = (id) => champion(id).map((f, i) => checkMargins(toFrame(f), `${id}, cor ${i}`));
/** Camadas da tela de título: { w, h, px } */
export const layer = (name) =>
  ({ longe: () => skyline(), amanhecer: () => skyline(true), perto: () => ledge(), 'perto-amanhecer': () => ledge(true) })[name]();
