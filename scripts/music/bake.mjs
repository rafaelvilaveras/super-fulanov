// Uma tarefa do gerador da música (gen-music.mjs): toca um trecho da partitura e o devolve comprimido.
import { loudness } from './desk.mjs';
import { encode } from './opus.mjs';
import { perform } from './score.mjs';
import { RATE } from './tools.mjs';

/** `time` = [amostras por tempo, tempos por compasso, compassos]: é com isto que o jogo emenda um trecho no outro */
export function record(name, part) {
  const { sides, kbps, bar, beat, bars } = perform(name, part);
  return { file: encode(sides, kbps), time: [beat * RATE, bar / beat, bars].map(Math.round), seconds: sides[0].length / RATE, loud: loudness(sides) };
}
