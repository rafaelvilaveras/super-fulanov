// Tarefas do gerador de sprites (scripts/gen-sprites.mjs), rodadas em paralelo: cada função esculpe e revela uma parte
// e devolve quadros prontos (atlas.mjs). Aqui também fica a lista de tudo que existe: roupas, armas e inimigos.
import { ABOMINATION } from './abomination.mjs';
import { TIDE_BEASTS } from './drowned.mjs';
import { TIDE_MOTHER } from './tidemother.mjs';
import { checkMargins, crop, toFrame, trim } from './atlas.mjs';
import { BEASTS } from './beasts.mjs';
import { develop } from './develop.mjs';
import { diver } from './diver.mjs';
import { EFFECT_SHEETS } from './effects.mjs';
import { FIGHTERS, TEAM_SUFFIXES } from './fighters.mjs';
import { ANGLES, BODY, bodyBuffer, farArm, gunIcon, gunLayer, holdFor, HOLDS, muzzleOf, nearArm, shoulders, suitBuffer } from './figures.mjs';
import { gun, GUN_FOREND, GUN_IDS, GUN_MATS } from './guns.mjs';
import { magic, MAGIC_FOREND, MAGIC_IDS, MAGIC_MATS } from './magic.mjs';
import { MOLTS } from './molt.mjs';
import { MARINE_FOREND, MARINE_IDS, MARINE_MATS, marineGun } from './marine.mjs';
import { relic } from './relics.mjs';
import { move, render } from './sculpt.mjs';
import { POSES } from './skeleton.mjs';
import { soldier } from './soldier.mjs';
import { UNDEAD } from './undead.mjs';

const TIERS = [0, 1, 2, 3];
/**
 * Roupas por forma. `looks` = [chave da folha, materiais]: no PvP a mesma forma sai nas 4 cores. `family` = atlas dos
 * braços (arms-<family>.png).
 */
export const SHAPES = [
  ...TIERS.map((t) => ({ family: 'soldado', outfit: soldier(t), looks: [[t ? `soldado-a${t}` : 'soldado', soldier(t).mats]] })),
  ...TIERS.map((t) => ({ family: 'fulanov-b', outfit: diver(t), looks: [[`fulanov-b${t}`, diver(t).mats]] })),
  ...Object.entries(FIGHTERS).map(([id, outfit]) => ({ family: id, outfit, looks: TEAM_SUFFIXES.map((s) => [`${id}${s}`, outfit.matsFor(s)]) })),
];
/** Corpo que fica atrás das armas quando elas são reveladas (o fuzileiro serve para todos) */
const BEHIND_GUNS = soldier(1);
/** Inclinação das armas de fogo para o lado de quem vê (graus): mostra um pouco do topo */
const GUN_ROLL = 14;
/** Armas por conjunto; o nome é o começo da textura (weapon-mg, magic-mg-mk2, marine-mg-mk3...) */
export const ARSENALS = {
  weapon: { ids: GUN_IDS, mats: GUN_MATS, forend: GUN_FOREND, draw: (id, t) => (m, pivot, ang) => gun(m, id, t, pivot, ang, GUN_ROLL) },
  magic: { ids: MAGIC_IDS, mats: MAGIC_MATS, forend: MAGIC_FOREND, draw: (id, t) => (m, pivot, ang) => magic(m, id, t, pivot, ang) },
  marine: { ids: MARINE_IDS, mats: MARINE_MATS, forend: MARINE_FOREND, draw: (id, t) => (m, pivot, ang) => marineGun(m, id, t, pivot, ang) },
};
export const MONSTERS = { ...BEASTS, ...UNDEAD, ...ABOMINATION, ...TIDE_BEASTS, ...TIDE_MOTHER, ...MOLTS };
export const FRAMES = POSES.length;
export const AIMS = ANGLES.length;

/** Um quadro do corpo, em cada cor da forma */
export function body(shape, f) {
  const { outfit, looks } = SHAPES[shape];
  const buf = bodyBuffer(outfit, f);
  return looks.map(([key, mats]) => checkMargins(toFrame({ ...develop(buf, mats), ...BODY }), `${key}, quadro ${f}`));
}
/** Onde fica o ombro de perto em cada quadro do corpo, a partir dos pés */
export const shoulderPath = (shape) => shoulders(SHAPES[shape].outfit);

/** Braços num ângulo de mira, em cada cor da forma: [perto, longe em cada lugar da mão de apoio...] */
export function arms(shape, a) {
  const { outfit, looks } = SHAPES[shape];
  const near = nearArm(outfit, ANGLES[a]);
  const far = HOLDS.map((_, hold) => farArm(outfit, hold, ANGLES[a]));
  return looks.map(([key, mats]) => [near, ...far].map((arm) => checkMargins(toFrame(arm(mats)), `${key}, braço a ${ANGLES[a]}°`)));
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
