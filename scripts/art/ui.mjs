// Tarefas do gen-ui.mjs, calculadas em paralelo (lib/pool.mjs): as letras e as peças das telas.
import { checkMargins, toFrame } from './atlas.mjs';
import { medal } from './medals.mjs';
import { portrait } from './portraits.mjs';
import { capitalFont, plainFont } from './type/fonts.mjs';

/** Uma letra inteira: { png, xml, w, h }; sem altura, a de texto */
export const font = (face, cap) => (cap ? capitalFont(face, cap) : plainFont());
export const piece = (name) => checkMargins(toFrame(medal(name)), name);
export const figure = (name) => checkMargins(toFrame(portrait(name)), name);
