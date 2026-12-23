// O eco de cada lugar: as primeiras voltas do som nas paredes e a cauda, em três faixas que morrem em tempos
// diferentes (pedra guarda o grave; água, névoa e carne comem o agudo). Sai como resposta para o ConvolverNode.

import { bp, fade, gain, hp, level, lp, noise, place, put, Rng, SR, silence, type Sig, type Stereo } from './dsp';

interface Room {
  /** Metros até as paredes: quanto demoram as primeiras voltas */
  size: number;
  /** Segundos até sumir no grave, no médio e no agudo */
  tail: [number, number, number];
  /** Quanto do agudo sobra nas voltas (Hz) */
  dark: number;
  /** Força das primeiras voltas diante da cauda */
  walls: number;
  /** Volume do eco */
  wet: number;
}

const ROOMS: Record<string, Room> = {
  // Ato 1
  crypt: { size: 9, tail: [2.6, 2.2, 0.9], dark: 3800, walls: 1, wet: 0.95 },
  dungeon: { size: 5, tail: [2, 1.6, 0.8], dark: 4600, walls: 1.5, wet: 0.85 },
  nave: { size: 20, tail: [4.4, 3.8, 1.5], dark: 4200, walls: 0.6, wet: 1.1 },
  pit: { size: 34, tail: [4, 2.8, 0.9], dark: 2600, walls: 1.3, wet: 0.95 },
  forge: { size: 14, tail: [2.6, 2.2, 1.3], dark: 5600, walls: 1.3, wet: 0.85 },
  cloister: { size: 11, tail: [1.9, 1.5, 0.8], dark: 4200, walls: 1.1, wet: 0.8 },
  lair: { size: 13, tail: [3, 1.8, 0.5], dark: 2000, walls: 0.9, wet: 0.95 },
  // Ato 2
  harbor: { size: 38, tail: [1.6, 1.1, 0.5], dark: 2400, walls: 1.6, wet: 0.6 },
  canal: { size: 4, tail: [2.4, 2.6, 1.4], dark: 6000, walls: 1.7, wet: 0.95 },
  market: { size: 10, tail: [2, 1.6, 0.8], dark: 3600, walls: 1.2, wet: 0.8 },
  storm: { size: 30, tail: [1.5, 1, 0.5], dark: 2400, walls: 1.5, wet: 0.6 },
  cistern: { size: 17, tail: [4.4, 4.2, 1.8], dark: 5000, walls: 0.8, wet: 1.15 },
  palace: { size: 15, tail: [3.2, 3, 1.5], dark: 5200, walls: 0.9, wet: 1 },
  rift: { size: 28, tail: [4.4, 2.8, 0.7], dark: 2000, walls: 0.8, wet: 1 },
  // Arenas e telas
  ruins: { size: 32, tail: [1.8, 1.2, 0.6], dark: 3000, walls: 1.5, wet: 0.6 },
};

export const PLACES = Object.keys(ROOMS);
export const wetOf = (place: string) => ROOMS[place].wet;

/** Ruído que morre em `t60` segundos, só numa faixa */
function band(r: Rng, dur: number, t60: number, filter: (s: Sig) => Sig, g: number): Sig {
  const s = level(filter(noise(r, dur)), g);
  const keep = 10 ** (-3 / (t60 * SR));
  let v = 1;
  // A cauda nasce aos poucos (30 ms): antes dela vêm as voltas soltas
  const rise = 0.03 * SR;
  for (let i = 0; i < s.length; i++, v *= keep) s[i] *= v * Math.min(1, i / rise);
  return s;
}

/** A resposta do lugar em estéreo: devolve a força do som que entra, vezes `wet` */
export function echoOf(name: string): Stereo {
  const room = ROOMS[name] ?? ROOMS.crypt;
  const r = new Rng(`eco ${name}`);
  const dur = Math.min(3.6, Math.max(...room.tail) * 0.85);
  const start = (room.size * 1.2) / 343;
  const out: Stereo = [silence(dur + start), silence(dur + start)];
  for (const side of out) {
    put(side, band(r, dur, room.tail[0], (s) => lp(s, 240, 0.6), 0.42), start);
    put(side, band(r, dur, room.tail[1], (s) => bp(s, 850, 0.45), 1), start);
    put(side, band(r, dur, room.tail[2], (s) => lp(hp(s, 2400, 0.6), room.dark * 1.8, 0.6), 0.55), start);
  }
  for (let i = 0; i < 14; i++) {
    const far = (room.size * (0.5 + 2.6 * ((i + r.next()) / 14) ** 1.2)) / 343;
    const tick = lp(noise(r, 0.004), room.dark * (1 - i / 22), 0.7);
    place(out, fade(level(tick, 1), 0.0003, 0.002), far, room.walls * 1.6 * (1 - i / 15) ** 1.2 * (r.chance(0.5) ? 1 : -1), r.between(-0.9, 0.9));
  }
  let sum = 0;
  for (const side of out) for (const v of side) sum += v * v;
  for (const side of out) fade(gain(side, room.wet / Math.sqrt(sum / 2)), 0, 0.2);
  return out;
}
