// Tarefas do gerador de sprites (scripts/gen-sprites.mjs), rodadas em paralelo: cada função esculpe e revela uma parte
// e devolve quadros prontos (atlas.mjs). Aqui também fica a lista de tudo que existe: roupas, armas e inimigos.
import { ABOMINATION } from './abomination.mjs';
import { TIDE_BEASTS } from './drowned.mjs';
import { TIDE_MOTHER } from './tidemother.mjs';
import { checkMargins, crop, toFrame, trim } from './atlas.mjs';
import { BEASTS } from './beasts.mjs';
import { blade, BLADE_IDS, BLADE_MATS } from './blades.mjs';
import { ARM_FORMS, ARM_MATS, cursedArm } from './cursed.mjs';
import { develop } from './develop.mjs';
import { diver } from './diver.mjs';
import { EFFECT_SHEETS } from './effects.mjs';
import { FIGHTERS, TEAM_SUFFIXES } from './fighters.mjs';
import {
  ANGLES, BODY, bodyBuffer, farArm, gunIcon, gunLayer, holdFor, HOLDS, loose, muzzleOf, nearArm, REACH_DIRS, reachArm, REACHES, shoulders, suitBuffer,
} from './figures.mjs';
import { gun, GUN_FOREND, GUN_IDS, GUN_MATS } from './guns.mjs';
import { MOLTS } from './molt.mjs';
import { MARINE_FOREND, MARINE_IDS, MARINE_MATS, marineGun } from './marine.mjs';
import { relic } from './relics.mjs';
import { move, render } from './sculpt.mjs';
import { BASE_POSES, POSES } from './skeleton.mjs';
import { soldier } from './soldier.mjs';
import { UNDEAD } from './undead.mjs';

const TIERS = [0, 1, 2, 3];
/**
 * Roupas por forma. `looks` = [chave da folha, materiais]: no PvP a mesma forma sai nas 4 cores. `family` = atlas dos
 * braços que seguram armas de fogo (arms-<family>.png). `duel` = luta com lâmina no Ato 2 (o mergulhador e, no cheat MARINE, o
 * Bastião): poses a mais e braços soltos.
 */
export const SHAPES = [
  ...TIERS.map((t) => ({ family: 'soldado', outfit: soldier(t), looks: [[t ? `soldado-a${t}` : 'soldado', soldier(t).mats]] })),
  ...TIERS.map((t) => ({ duel: true, outfit: diver(t), looks: [[`fulanov-b${t}`, diver(t).mats]] })),
  ...Object.entries(FIGHTERS).map(([id, outfit]) => ({ family: id, duel: id === 'bastiao', outfit, looks: TEAM_SUFFIXES.map((s) => [`${id}${s}`, outfit.matsFor(s)]) })),
];
/** Corpo que fica atrás das armas quando elas são reveladas (o fuzileiro serve para todos) */
const BEHIND_GUNS = soldier(1);
/** Inclinação das armas de fogo para o lado de quem vê (graus): mostra um pouco do topo */
const GUN_ROLL = 14;
/** Armas de fogo por conjunto; o nome é o começo da textura (weapon-mg, marine-mg-mk3...) */
export const ARSENALS = {
  weapon: { ids: GUN_IDS, mats: GUN_MATS, forend: GUN_FOREND, draw: (id, t) => (m, pivot, ang) => gun(m, id, t, pivot, ang, GUN_ROLL) },
  marine: { ids: MARINE_IDS, mats: MARINE_MATS, forend: MARINE_FOREND, draw: (id, t) => (m, pivot, ang) => marineGun(m, id, t, pivot, ang) },
};
export const MONSTERS = { ...BEASTS, ...UNDEAD, ...ABOMINATION, ...TIDE_BEASTS, ...TIDE_MOTHER, ...MOLTS };
/** Quadros do corpo de uma forma */
export const framesOf = (shape) => (SHAPES[shape].duel ? POSES.length : BASE_POSES);
export const AIMS = ANGLES.length;

/** Um quadro do corpo, em cada cor da forma */
export function body(shape, f) {
  const { outfit, looks } = SHAPES[shape];
  const buf = bodyBuffer(outfit, f);
  return looks.map(([key, mats]) => checkMargins(toFrame({ ...develop(buf, mats), ...BODY }), `${key}, quadro ${f}`));
}
/** Onde fica o ombro de perto (ou o de longe) em cada quadro do corpo, a partir dos pés */
export const shoulderPath = (shape, side) => shoulders(SHAPES[shape].outfit, framesOf(shape), side);

/** Braços num ângulo de mira, em cada cor da forma: [perto, longe em cada lugar da mão de apoio...] */
export function arms(shape, a) {
  const { outfit, looks } = SHAPES[shape];
  const near = nearArm(outfit, ANGLES[a]);
  const far = HOLDS.map((_, hold) => farArm(outfit, hold, ANGLES[a]));
  return looks.map(([key, mats]) => [near, ...far].map((arm) => checkMargins(toFrame(arm(mats)), `${key}, braço a ${ANGLES[a]}°`)));
}

/** Braço solto numa direção, na primeira cor da forma: [perto do corpo, esticado] */
export function reach(shape, i) {
  const { outfit, looks } = SHAPES[shape];
  const [key, mats] = looks[0];
  const ang = (i * 360) / REACH_DIRS;
  return REACHES.map((r) => checkMargins(toFrame(reachArm(outfit, ang, r)(mats)), `${key}, braço solto a ${ang}°`));
}

// ---------- lâmina e braço (Ato 2) ----------
export const BLADES = BLADE_IDS;
export const ARMS = Object.keys(ARM_FORMS);
/** Direções desenhadas da lâmina e do braço da Abominação (volta inteira) */
export const BLADE_DIRS = 36;
export const ARM_DIRS = 24;
const turn = (n, f) => Array.from({ length: n }, (_, i) => f((i * 360) / n));

/** Uma lâmina num nível, em todas as direções, com o ícone e até onde ela vai a partir da mão */
export function bladeSet(id, t) {
  const paint = (m, pivot, ang) => blade(m, id, t, pivot, ang);
  const mats = BLADE_MATS(t);
  const name = `lâmina ${id} Mk ${t + 1}`;
  return {
    dirs: turn(BLADE_DIRS, (ang) => checkMargins(toFrame(loose(paint, mats, ang, 52)), `${name} a ${ang}°`)),
    icon: checkMargins(toFrame(loose(paint, mats, 0, 52)), `ícone ${name}`),
    tip: muzzleOf(paint)[0],
  };
}
/** O braço da Abominação numa forma e num nível: cada desenho em todas as direções, e o ícone */
export function armSet(id, t) {
  const mats = ARM_MATS(id, t);
  const name = `braço ${id} Mk ${t + 1}`;
  const draw = (state) => (m, pivot, ang) => cursedArm(m, id, state, t, pivot, ang);
  const states = ARM_FORMS[id].map((_, state) => turn(ARM_DIRS, (ang) => checkMargins(toFrame(loose(draw(state), mats, ang, 50)), `${name}/${state} a ${ang}°`)));
  return { states, icon: checkMargins(toFrame(loose(draw(ARM_FORMS[id].length - 1), mats, -8, 50)), `ícone ${name}`) };
}

/** Uma arma num nível: os ângulos de mira, o ícone, a mão de apoio e a boca do cano (a partir do cabo) */
export function weapon(set, id, t) {
  const { mats, forend, draw } = ARSENALS[set];
  const paint = draw(id, t);
  const m = mats(t);
  return {
    aims: ANGLES.map((ang) => checkMargins(toFrame(gunLayer(paint, m, BEHIND_GUNS, ang)), `${set}-${id} Mk ${t + 1} a ${ang}°`)),
    icon: checkMargins(toFrame(gunIcon(paint, m)), `ícone ${set}-${id} Mk ${t + 1}`),
    hold: holdFor(forend[id]),
    tip: muzzleOf(paint),
  };
}

/** Roupa vazia de pé: o desenho do item de armadura */
export function suit(shape) {
  const { outfit, looks } = SHAPES[shape];
  return checkMargins(toFrame({ ...develop(suitBuffer(outfit), looks[0][1]), ...BODY }), `item ${looks[0][0]}`);
}

/** Um quadro de inimigo, com a mesma folga dos dois lados do ponto de apoio (vira para a esquerda sem sair do lugar) */
export function monster(kind, i) {
  const { mats, frames } = MONSTERS[kind];
  const { m, w, h, ox, oy, dx = 0, dy = 0, after = (f) => f } = frames[i]();
  const f = checkMargins(after(toFrame({ ...develop(render(move(m, dx, dy), w, h), mats), w, h, ox, oy })), `${kind}, quadro ${i}`);
  const r = Math.max(ox, w - ox);
  return crop(f, [ox - r, 0, ox + r, h]);
}

/** Um quadro de item, com a folga da área de trabalho (o atlas recorta) */
export const item = (key, i) => checkMargins(toFrame(relic(key, i)), `item ${key}, quadro ${i}`);

/** Um efeito (ou uma família deles): [{ key, size, turns, variants, frames, fps, cels }] com os quadros já recortados */
export function effect(sheet, i) {
  return EFFECT_SHEETS[sheet][i].make().map(([key, { turns, frames, fps }, variants, cels]) => {
    if (cels.length !== variants * frames) throw new Error(`${key}: ${cels.length} quadros, esperava ${variants} x ${frames}`);
    return { key, size: cels[0].w, turns, variants, frames, fps, cels: cels.map((f) => trim(checkMargins(f, key))) };
  });
}
