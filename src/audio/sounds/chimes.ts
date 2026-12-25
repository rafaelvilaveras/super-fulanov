// Objetos grandes do cenário que respondem a um golpe (systems/Swings.ts): sinos, lustres, gaiolas, boias, órgão...

import { bp, brown, drift, drive, drop, env, fall, hp, level, lp, mix, noise, pink, place, put, ring, shape, silence, SR, tap, tone, unit, wide, type Mode, type Rng, type Sig, type Stereo } from '../dsp';
import { debris, knock } from '../matter';
import { bell } from './world';

/** Elos que batem uns nos outros enquanto a corrente balança: cada vez mais raros */
function sway(s: Sig, r: Rng, { at = 0, dur, count, g }: { at?: number; dur: number; count: number; g: number }) {
  for (let i = 0; i < count; i++) {
    const k = (i / count) ** 1.4;
    put(s, knock(r, 'link', r.between(1.1, 2.1)), at + k * dur + r.between(0, 0.05), g * r.between(0.3, 1) * (1 - k * 0.75));
  }
  return s;
}
/** Metal que range: gruda e solta muitas vezes por segundo, e o corpo dele canta junto */
function squeal(r: Rng, dur: number, hz: number, rate: [slow: number, fast: number], modes: Mode[]): Sig {
  const ticks = silence(dur);
  const bow = drift(r, 4);
  for (let t = 0.02; t < dur - 0.05; ) {
    const n = Math.round(t * SR);
    for (let k = 0; k < 5; k++) ticks[n + k] += (0.5 + 0.5 * r.next()) * (1 - k / 5);
    t += 1 / (rate[0] + (rate[1] - rate[0]) * (0.5 + 0.5 * bow(t)));
  }
  return env(ring(ticks, dur, modes.map(([q, t60, g]): Mode => [hz * q, t60, g])), [0, 0.02], [dur * 0.35, 1], [dur, 0.01]);
}

/** Sino grande de bronze, em ré: o ferro bate, a prima abre e o zumbido fica no ar */
export function toll(r: Rng): Sig {
  const s = silence(6.5);
  put(s, bell(146.8, 6.4), 0.002, 1);
  // O golpe: ferro no bronze, com o peso por baixo
  put(s, level(knock(r, 'bar', 3.2), 0.16));
  put(s, level(knock(r, 'plate', 2.6), 0.12));
  put(s, fall(tone(0.5, drop(98, 73.4, 0.05)), 0.4, 0.002), 0, 0.5);
  return s;
}

/** Sino de mergulho: casco oco de bronze, o ar preso dentro dele e a corrente do navio */
export function gong(r: Rng): Sig {
  const s = silence(4.2);
  const hz = r.pick([87.3, 92.5]);
  const hollow: Mode[] = [[1, 3.6, 1], [1.006, 3.3, 0.7], [1.72, 2.6, 0.8], [2.41, 2, 0.75], [3.36, 1.3, 0.5], [4.9, 0.8, 0.42], [6.7, 0.5, 0.3], [9.1, 0.3, 0.2]];
  put(s, unit(ring(tap(1.6), 4, hollow.map(([q, t60, g]): Mode => [hz * q, t60, g]))));
  put(s, level(knock(r, 'plate', 3), 0.2));
  put(s, fall(tone(0.7, drop(118, 52, 0.06)), 0.5, 0.002), 0, 0.7);
  put(s, env(bp(brown(r, 1.4), 176, 4), [0, 0.02], [0.08, 1], [1.4, 0.01]), 0, 0.5);
  return sway(s, r, { at: 0.1, dur: 1.2, count: 9, g: 0.12 });
}
/** A corrente do navio geme com o peso dele */
export function groan(r: Rng): Sig {
  const s = squeal(r, 1.1, r.between(148, 176), [36, 74], [[1, 0.12, 1], [2.13, 0.09, 0.8], [3.41, 0.06, 0.5], [5.2, 0.04, 0.3]]);
  return sway(lp(s, 1900), r, { dur: 0.7, count: 4, g: 0.1 });
}

/** Lustre de ferro: o aro tine, as hastes tremem e a corrente responde */
export function iron(r: Rng): Sig {
  const s = silence(2.4);
  put(s, level(knock(r, 'bar', 2.4), 0.5));
  put(s, level(knock(r, 'bar', 1.7), 0.3), 0.008);
  put(s, level(knock(r, 'plate', 1.4), 0.2));
  for (let i = 0; i < 6; i++) put(s, knock(r, 'bar', r.between(1.2, 1.9)), 0.07 + i * r.between(0.06, 0.11), 0.14 * (1 - i / 7));
  return sway(s, r, { at: 0.03, dur: 1.5, count: 20, g: 0.26 });
}
/** Um elo que range no fim de cada ida */
export function creak(r: Rng): Sig {
  const s = squeal(r, 0.5, r.between(640, 880), [70, 150], [[1, 0.06, 1], [1.52, 0.05, 0.7], [2.36, 0.035, 0.5], [3.9, 0.02, 0.25]]);
  return sway(s, r, { at: 0.05, dur: 0.34, count: 4, g: 0.3 });
}

/** Gaiola: as grades tremem e os ossos lá dentro sacodem */
export function cage(r: Rng): Sig {
  const s = silence(2.1);
  for (const [at, size, g] of [[0, 1.9, 0.5], [0.012, 1.4, 0.34], [0.09, 1.7, 0.2], [0.2, 1.5, 0.13]]) put(s, level(knock(r, 'bar', size), g), at);
  debris(s, r, 'bone', { at: 0.03, dur: 0.9, count: 12, size: [0.9, 1.7], g: 0.5 });
  return sway(s, r, { at: 0.05, dur: 1.4, count: 16, g: 0.24 });
}
/** Ossos e grade no fim de cada ida */
export function rattle(r: Rng): Sig {
  const s = silence(0.7);
  debris(s, r, 'bone', { dur: 0.35, count: 6, size: [0.9, 1.6], g: 0.6 });
  put(s, knock(r, 'bar', r.between(1.5, 2)), r.between(0, 0.05), 0.12);
  return sway(s, r, { dur: 0.4, count: 5, g: 0.3 });
}

/** Incensário: latão oco e as três correntes finas */
export function brass(r: Rng): Sig {
  const s = silence(1.9);
  put(s, bell(r.pick([587.3, 659.3]), 1.5), 0, 0.5);
  put(s, level(knock(r, 'brass', 2.2), 0.24));
  put(s, level(knock(r, 'plate', 0.8), 0.12));
  return sway(s, r, { at: 0.02, dur: 1.2, count: 16, g: 0.3 });
}
/** Lanterna de ferro: a armação, a portinhola solta e a corrente */
export function lantern(r: Rng): Sig {
  const s = silence(1.3);
  put(s, level(knock(r, 'bar', 0.95), 0.34));
  put(s, level(knock(r, 'action', 1.4), 0.3), 0.004);
  for (let i = 0; i < 4; i++) put(s, knock(r, 'action', r.between(0.9, 1.3)), 0.08 + i * r.between(0.05, 0.09), 0.3 * (1 - i / 5));
  return sway(s, r, { at: 0.02, dur: 0.9, count: 11, g: 0.3 });
}

/** Sino pequeno da boia, com a água embaixo dela */
export function buoy(r: Rng): Sig {
  const s = silence(2.6);
  put(s, bell(415, 2.4), 0, 1);
  put(s, level(knock(r, 'bar', 1.1), 0.12));
  put(s, env(lp(pink(r, 0.9), 700), [0, 0.02], [0.25, 1], [0.9, 0.01]), 0.05, 0.16);
  return s;
}

/** Bigorna: o aço canta alto e o cepo segura o baque */
export function anvil(r: Rng): Sig {
  const s = silence(2);
  const hz = r.between(1080, 1180);
  const steel: Mode[] = [[1, 1.5, 1], [1.004, 1.3, 0.6], [1.87, 1.1, 0.8], [2.76, 0.8, 0.6], [4.12, 0.5, 0.42], [5.43, 0.3, 0.3], [7.1, 0.16, 0.2]];
  put(s, level(ring(tap(0.13), 1.9, steel.map(([q, t60, g]): Mode => [hz * q, t60, g])), 0.4));
  put(s, level(knock(r, 'block', 0.9), 0.3));
  put(s, level(knock(r, 'wood', 1.6), 0.16));
  return s;
}

/** Buzina de nevoeiro: o fole enche, a palheta pega e o ar acaba */
export function horn(r: Rng): Stereo {
  const out = wide(3.4);
  for (const [k, side] of out.entries()) {
    // O tom cai quando falta ar
    const note = (t: number) => (k ? 87.9 : 87.3) * (1 - 0.16 * Math.max(0, t - 1.9) ** 1.4);
    const reed = drive(mix([tone(3, note, 'saw', k * 0.4), 0.6], [tone(3, (t) => note(t) * 1.498, 'saw', k * 0.2), 0.3], [tone(3, (t) => note(t) / 2, 'square', 0.1), 0.24]), 2.2);
    put(side, env(bp(lp(reed, (t) => 420 + 900 * Math.exp(-(((t - 0.7) / 0.8) ** 2))), 360, 0.5), [0, 0.01], [0.28, 1], [1.8, 0.85], [3, 0.004]), 0.08, 1);
    put(side, env(bp(noise(r, 3), 900, 0.7), [0, 0.3], [0.2, 0.6], [1.6, 0.4], [3, 0.01]), 0, 0.07);
    put(side, level(knock(r, 'plate', 1.6), 0.1));
  }
  return out;
}

/** Órgão atingido: o fole velho solta o ar pelos tubos, um acorde menor que desafina enquanto morre */
export function organ(r: Rng): Stereo {
  const out = wide(5);
  const pipes: [hz: number, g: number, at: number][] = [[73.4, 1, 0], [110, 0.6, 0.05], [146.8, 0.8, 0.02], [174.6, 0.55, 0.09], [220, 0.5, 0.06], [293.7, 0.34, 0.13], [349.2, 0.2, 0.17]];
  for (const [k, side] of out.entries()) {
    for (const [hz, g, at] of pipes) {
      const dying = r.between(0.05, 0.12);
      const wind = drift(r, 5);
      const note = (t: number) => hz * (k ? 1.0022 : 0.9984) * (1 + 0.003 * wind(t) - dying * Math.max(0, (t - 1.7) / 2.6) ** 1.8);
      const pipe = mix([tone(4.4, note, 'saw'), 0.34], [tone(4.4, (t) => note(t) * 2, 'tri'), 0.5], [tone(4.4, note), 0.7]);
      put(side, env(lp(pipe, (t) => 500 + hz * 3 * Math.exp(-t / 2)), [0, 0.01], [0.1 + at, 1], [1.7, 0.8], [4.4 - at * 3, 0.004]), at, g * 0.3);
      // O sopro na boca do tubo
      put(side, env(bp(noise(r, 1.2), Math.min(4200, hz * 9), 1.4), [0, 0.02], [0.05, 1], [1.2, 0.02]), at, g * 0.05);
    }
    put(side, env(hp(pink(r, 3), 700), [0, 0.02], [0.3, 1], [3, 0.01]), 0, 0.05);
    put(side, level(knock(r, 'wood', 2.2), 0.16));
    put(side, level(knock(r, 'plate', 1.9), 0.1), 0.01);
  }
  return out;
}

/** Relógio de pé-direito: a catraca corre, o martelo cai e ele dá três badaladas */
export function clock(r: Rng): Stereo {
  const out = wide(6.6);
  const works = silence(1.4);
  for (let i = 0; i < 15; i++) put(works, knock(r, 'action', i % 2 ? 1.9 : 1.5), i * 0.05 + r.between(0, 0.008), 0.3 + 0.3 * (i / 15));
  put(works, env(lp(shape(brown(r, 0.9), (t) => 0.6 + 0.4 * Math.sin(t * 125)), 300), [0, 0.05], [0.2, 1], [0.9, 0.02]), 0, 0.5);
  put(works, knock(r, 'bar', 2.2), 0.78, 0.4);
  place(out, works, 0, 0.5, -0.15);
  for (let i = 0; i < 3; i++) {
    const at = 0.84 + i * 1.32;
    place(out, bell(220, 3), at, 0.62 - i * 0.06, 0.12);
    place(out, bell(440, 1.6), at, 0.12, -0.2);
    place(out, knock(r, 'plate', 1.7), at, 0.16, 0.1);
  }
  return out;
}
