// Objetos grandes que reagem a um golpe: sinos, lustres, gaiolas, boias, bigornas... Saem da pintura do cenário e viram peças
// de uma folha só, com o objeto já desenhado em cada inclinação (na tela nada gira). Quem os balança é src/systems/Swings.ts.
import { toFrame, trim } from '../atlas.mjs';
import { PLANE } from '../normals.mjs';
import { shadow } from './loose.mjs';
import { TILE } from './plan.mjs';
import { leaning } from './props.mjs';

/**
 * Inclinações desenhadas, em graus e para os dois lados (positivo = a parte de baixo vai para a direita). Os passos crescem
 * longe do prumo: ali o balanço anda mais depressa e o olho não os conta.
 */
function tilts(first, most, grow) {
  const right = [];
  for (let [at, step] = [first, first]; at <= most; step *= grow, at += step) right.push(Math.round(at * 10) / 10);
  return [...right.map((d) => -d).reverse(), 0, ...right];
}
/** Preso no chão: só treme */
const FIXED = [0];

/**
 * O que reage, com a voz de cada um e as inclinações. Do sino, o cepo (`stays`) continua pintado na parede e o badalo é uma
 * peça à parte, que balança no ritmo dela. O eixo é o `axis` do objeto ou, sem ele, o ponto de apoio.
 */
export const SWINGS = {
  bell: { voice: 'bell', body: 'body', tilts: tilts(1.2, 28, 1.14), clapper: { part: 'clapper', tilts: tilts(2, 38, 1.15) }, stays: 'yoke' },
  hungBell: { voice: 'gong', tilts: tilts(1.4, 16, 1.2) },
  divingBell: { voice: 'gong', tilts: FIXED },
  chandelier: { voice: 'chandelier', tilts: tilts(1.5, 20, 1.2) },
  cage: { voice: 'cage', tilts: tilts(1.5, 20, 1.2) },
  censer: { voice: 'censer', tilts: tilts(1.6, 24, 1.18) },
  lantern: { voice: 'lantern', tilts: tilts(3, 25, 1.15) },
  buoy: { voice: 'buoy', tilts: tilts(2, 16, 1.12) },
  foghorn: { voice: 'horn', tilts: FIXED },
  anvil: { voice: 'anvil', tilts: FIXED },
};

/** Quantas inclinações cada tarefa do gerador desenha */
const BATCH = 5;
/** O que há para desenhar de um deles, em partes que podem ser feitas ao mesmo tempo: [parte, inclinações] */
export function swingParts(name) {
  const { body = null, tilts: own, clapper } = SWINGS[name];
  const split = (part, list) => Array.from({ length: Math.ceil(list.length / BATCH) }, (_, i) => [part, list.slice(i * BATCH, (i + 1) * BATCH)]);
  return [...split(body, own), ...(clapper ? split(clapper.part, clapper.tilts) : [])];
}
/** Quem está no chão: o que passa da linha de apoio fica enterrado */
function bury({ w, h, px, nor, ...f }) {
  const high = Math.min(h, f.oy);
  return { ...f, w, h: high, px: px.subarray(0, w * high), nor: nor.subarray(0, w * high) };
}
/** Uma dessas partes, nas cores de `look`: os quadros e, do corpo, a sombra de cada um na parede */
export function swingFrames(look, name, args, part, angles) {
  const drawn = angles.map((deg) => trim(toFrame(leaning(name, part ? [...args, part] : args, look.mats.props, deg), PLANE.mid)));
  const frames = SWINGS[name].tilts === FIXED ? drawn.map(bury) : drawn;
  return { frames, shades: part === (SWINGS[name].body ?? null) ? frames.map(shadow) : null };
}
/** Junta as partes prontas: { voice, tilts, frames, shades, clapper: { tilts, frames } } */
export function swingKind(name, parts) {
  const { voice, tilts: own, clapper } = SWINGS[name];
  const [body, beat] = [parts.filter((p) => p.shades), parts.filter((p) => !p.shades)];
  const all = (list, key) => list.flatMap((p) => p[key]);
  return { voice, tilts: own, frames: all(body, 'frames'), shades: all(body, 'shades'), ...(clapper ? { clapper: { tilts: clapper.tilts, frames: all(beat, 'frames') } } : {}) };
}

/**
 * Até onde ele balança para os dois lados sem entrar na rocha (graus); `long` = o comprimento da corrente, que leva o eixo
 * junto. `at` = o eixo parado, em px do mundo
 */
export function swingRoom(plan, { tilts: angles, frames }, at, long, flip) {
  const free = (k) => {
    const [f, a] = [frames[k], ((flip ? -1 : 1) * angles[k] * Math.PI) / 180];
    const [cx, cy] = [at.x + Math.sin(a) * long, at.y + (Math.cos(a) - 1) * long];
    for (let y = 0; y < f.h; y += 2)
      for (let x = 0; x < f.w; x += 2)
        if (f.px[y * f.w + x] && plan.rock(Math.floor((cx + (x - f.ox) * (flip ? -1 : 1)) / TILE), Math.floor((cy + y - f.oy) / TILE))) return false;
    return true;
  };
  const middle = angles.indexOf(0);
  let k = 0;
  while (middle + k + 1 < angles.length && free(middle + k + 1) && free(middle - k - 1)) k++;
  return angles[middle + k];
}
