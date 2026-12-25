// A partitura inteira do jogo: o que existe para gravar e como cada trecho é tocado.
import { ACT1 } from './act1.mjs';
import { ACT2 } from './act2.mjs';
import { BOSSES } from './bosses.mjs';
import { setKey, sheet } from './notes.mjs';
import { OTHERS } from './others.mjs';
import { Section } from './section.mjs';
import { forget } from './tools.mjs';

export const THEMES = { ...ACT1, ...ACT2, ...BOSSES, ...OTHERS };

/** Volume do momento mais cheio (dB) e kbps de cada tipo de trecho */
const PARTS = {
  bed: { loud: -18.5, kbps: 64 },
  song1: { loud: -15.8, kbps: 64 },
  song2: { loud: -15.8, kbps: 64 },
  pulse: { loud: -17, kbps: 72 },
  war1: { loud: -11.8, kbps: 88 },
  war2: { loud: -11.8, kbps: 88 },
};
const partsOf = (name) => Object.keys(THEMES[name]).filter((k) => typeof THEMES[name][k] === 'function');

/** Tudo o que há para gravar: [música, trecho] */
export const tasks = (names = Object.keys(THEMES)) => names.flatMap((name) => partsOf(name).map((part) => [name, part]));

/** Toca um trecho e devolve o som, os tempos e o que cada canal tocou */
export function perform(name, part) {
  const theme = THEMES[name];
  setKey(theme.key ?? 0);
  forget();
  const { beats = 4, place = 'cathedral' } = theme;
  const [calm, war] = [theme.bpm].flat();
  const { loud, kbps, ...shape } = { bpm: part.startsWith('war') ? war : calm, ...PARTS[part], ...theme.shape, ...theme.shapes?.[part] };
  const s = new Section(`${name} ${part}`, { beats, ...shape });
  // Os acordes e as melodias só viram notas aqui, já no tom da fase
  const page = theme.sheets?.[part] ?? theme;
  theme[part](s, { ...(page.chords && sheet(page, s.beats)), war: theme.war && sheet(theme.war, s.beats) });
  const { played } = s.desk;
  return { sides: s.close({ place, loud }), kbps, length: s.length, bar: s.bar, beat: s.beat, bars: s.bars, played };
}
