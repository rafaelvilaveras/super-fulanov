// Folhas dos efeitos: projéteis, clarões, impactos e o chicote (fx-shots) e baforadas, pedaços, manchas e fuligem
// (fx-blasts). Cada chave tem `variants` jogos de `frames` quadros: um por ângulo de mira (turns 'aim') ou um por
// desenho diferente. Quem usa: src/art/effects.ts.
import { ANGLES } from './figures.mjs';
import { FLASHES } from './flashes.mjs';
import { GORE } from './gore.mjs';
import { mattersOf, PUFF_SIZES, puffs } from './puffs.mjs';
import { shotFrames, SHOTS } from './shots.mjs';
import { TIDE_SHOTS } from './tideShots.mjs';
import { WHIP_PARTS } from './whip.mjs';

const drawn = (list) => Object.entries(list).map(([key, spec]) => ({ key, make: () => [[key, spec, spec.turns === 'aim' ? ANGLES.length : 1, shotFrames(spec)]] }));
/** Uma tarefa por tamanho de baforada: as matérias saem da mesma simulação */
const clouds = Object.entries(PUFF_SIZES).map(([size, { frames, variants }]) => ({
  key: `puff-${size}`,
  make: () => {
    const sets = puffs(size);
    return mattersOf(size).map((matter) => [`puff-${size}-${matter}`, { turns: 'still', frames, fps: { x: 22, g: 24, m: 24, p: 22 }[size] }, variants, sets.flatMap((v) => v[matter])]);
  },
}));

/** Tarefas de cada folha, para rodar em paralelo */
export const EFFECT_SHEETS = {
  'fx-shots': drawn({ ...SHOTS, ...TIDE_SHOTS, ...FLASHES, ...WHIP_PARTS }),
  'fx-blasts': [...clouds, ...drawn(GORE)],
};
