// O ar de cada lugar. Leitos: laços longos e baixos, um por tipo de fase. Fontes: laços que ficam num ponto do mapa
// (tocha, lava, ácido, corrente). Acasos: sons soltos que o jogo sorteia de longe em longe, para o leito nunca se repetir.

import {
  backwards, bp, brown, drift, drop, env, even, fall, gain, hp, level, loop, lp, mix, noise, pink, place, put, ring, shape, silence, sec, SR, slide, tap, tone, unit, warp, wide, type Rng, type Sig,
  type Stereo,
} from '../dsp';
import { bubble, bubbles, debris, flame, hum, knock, squelch } from '../matter';
import { breathe, throat } from '../throat';
import { bell } from './world';

const LONG = 13;
const SEAM = 2.4;
type Side = (r: Rng, dur: number) => Sig;
/** Leito: cada lado sorteado à parte, com a emenda escondida */
const bed = (make: Side) => (r: Rng): Stereo => [loop(make(r, LONG), SEAM), loop(make(r, LONG), SEAM)];

/** Vento por corredores: a faixa passeia, e às vezes a fresta assobia */
function wind(r: Rng, dur: number, hz: number, whistle = 0): Sig {
  const roam = drift(r, 0.35);
  const gust = drift(r, 0.5);
  const s = even(shape(bp(pink(r, dur), (t) => hz * 1.5 * 2 ** (0.7 * roam(t)), 0.9), (t) => 0.55 + 0.45 * gust(t)), 0.3);
  put(s, even(lp(brown(r, dur), hz * 0.7), 0.16));
  // O ar em si: quase nada, mas sem ele o vento parece máquina
  put(s, even(shape(bp(pink(r, dur), hz * 7, 0.5), (t) => (0.5 + 0.5 * gust(t)) ** 2), 0.045));
  if (whistle) {
    const sing = drift(r, 0.6);
    put(s, even(shape(bp(noise(r, dur), (t) => hz * 3.1 * 2 ** (0.35 * roam(t + 9)), 22), (t) => Math.max(0, sing(t)) ** 2), 0.12 * whistle));
  }
  return s;
}
/** Ronco do chão */
const ground = (r: Rng, dur: number, hz: number): Sig => {
  const sway = drift(r, 0.4);
  return even(shape(lp(brown(r, dur), hz * 1.4, 0.9), (t) => 0.75 + 0.25 * sway(t)), 0.2);
};
/** Água parada lambendo pedra */
function lapping(r: Rng, dur: number, per: number, size: number): Sig {
  const s = silence(dur);
  for (let i = 0; i < dur * per; i++) {
    const at = r.between(0, dur);
    const len = r.between(0.4, 1.1) * size;
    put(s, env(bp(pink(r, len), (t) => 380 + 700 * Math.sin((t / len) * Math.PI), 0.8), [0, 0.01], [len * 0.4, 1], [len, 0.01]), at, r.between(0.2, 0.8));
    bubbles(s, r, { at, dur: len, count: r.int(1, 5), mm: [2, 9], g: 0.12 });
  }
  return s;
}
/** Mar aberto: ondas que vêm, quebram e recuam */
function sea(r: Rng, dur: number, storm = 0): Sig {
  const s = silence(dur);
  let at = -1;
  while (at < dur) {
    const len = r.between(3.6, 5.4);
    const swell = env(bp(pink(r, len), (t) => 260 + 900 * Math.sin(Math.min(1, t / len) * Math.PI) ** 2 + storm * 500, 0.5), [0, 0.02], [len * 0.42, 1], [len, 0.01]);
    put(swell, env(hp(noise(r, len), 2300), [0, 0.001], [len * 0.4, 0.02], [len * 0.5, 1], [len, 0.004]), 0, 0.12 + storm * 0.1);
    put(s, swell, at, r.between(0.6, 1));
    at += r.between(1.9, 3);
  }
  return s;
}
/** Notas graves paradas, quase embaixo do que se ouve */
const drone = (r: Rng, dur: number, notes: number[], bright = 420): Sig => {
  const s = silence(dur);
  for (const hz of notes) {
    const breath = drift(r, 0.22);
    put(s, shape(lp(tone(dur, hz * r.near(0.002), 'saw', r.next()), bright), (t) => 0.55 + 0.45 * breath(t)), 0, 0.4);
  }
  return even(s, 0.2);
};

export const BEDS = {
  /** Cripta: corredores de calcário, ar parado */
  crypt: bed((r, d) => mix([wind(r, d, 210, 0.5), 1], [ground(r, d, 90), 0.7])),
  /** Fortaleza: fornalha longe, ferro e canos */
  dungeon: bed((r, d) => {
    const rough = drift(r, 3);
    return mix([ground(r, d, 120), 0.8], [even(shape(bp(brown(r, d), 420, 0.5), (t) => 0.5 + 0.5 * rough(t)), 0.2), 1], [even(hum(d, 98, 1.6, 420), 0.05), 1], [wind(r, d, 330), 0.7]);
  }),
  /** Catedral: o vento passa pelos tubos do órgão */
  nave: bed((r, d) => mix([wind(r, d, 160, 0.9), 1], [drone(r, d, [146.8, 220, 293.7], 620), 0.3], [ground(r, d, 80), 0.4])),
  /** Fosso: o fundo que não acaba */
  pit: bed((r, d) => mix([wind(r, d, 120, 0.4), 1], [wind(r, d, 420, 0.8), 0.6], [ground(r, d, 60), 0.6])),
  /** Fundição: lava embaixo, foles e máquinas */
  forge: bed((r, d) => {
    const bellows = (t: number) => 0.6 + 0.4 * Math.max(0, Math.sin((t * Math.PI * 2) / 2.65)) ** 2;
    return mix([even(shape(flame(r, d, 380, 7), bellows), 0.3), 1], [ground(r, d, 100), 0.7], [even(hum(d, 82, 2, 380), 0.05), 1], [even(shape(bp(pink(r, d), 1500, 0.5), bellows), 0.09), 1]);
  }),
  /** Claustro: noite aberta */
  cloister: bed((r, d) => mix([wind(r, d, 290, 0.9), 1], [even(shape(hp(pink(r, d), 2600), drift01(r, 0.7)), 0.05), 1], [ground(r, d, 70), 0.3])),
  /** Covil: por dentro de alguma coisa viva */
  lair: bed((r, d) => {
    const breath = (t: number) => 0.35 + 0.65 * Math.sin((t * Math.PI) / 2.65) ** 2;
    return mix([even(shape(bp(pink(r, d), 420, 0.5), breath), 0.3), 1], [ground(r, d, 90), 0.8], [drone(r, d, [110, 116.5], 420), 0.5]);
  }),
  harbor: bed((r, d) => mix([sea(r, d), 1], [wind(r, d, 340, 0.4), 0.35], [even(rainfall(r, d), 0.1), 0.5])),
  canal: bed((r, d) => mix([shape(bp(pink(r, d), 620, 0.5), drift01(r, 1.4)), 0.7], [lapping(r, d, 1.6, 1), 0.8], [bubbles(silence(d), r, { dur: d - 0.2, count: 420, mm: [0.9, 6], g: 0.1, thin: 1, rise: 0.05 }), 1])),
  market: bed((r, d) => mix([even(lapping(r, d, 1.1, 1.3), 0.26), 1], [wind(r, d, 230, 0.4), 0.6], [ground(r, d, 90), 0.3])),
  storm: bed((r, d) => mix([wind(r, d, 380, 1), 1], [even(sea(r, d, 1), 0.26), 1], [even(rainfall(r, d), 0.1), 1])),
  cistern: bed((r, d) => mix([ground(r, d, 80), 0.5], [even(lapping(r, d, 0.6, 1.4), 0.22), 1], [wind(r, d, 150, 0.4), 0.9])),
  palace: bed((r, d) => mix([drone(r, d, [130.8, 196, 261.6, 311.1], 640), 0.6], [ground(r, d, 80), 0.5], [even(lapping(r, d, 0.6, 1.2), 0.14), 1], [wind(r, d, 180, 0.4), 0.6])),
  /** Fenda: o peso da água toda por cima */
  rift: bed((r, d) => mix([ground(r, d, 90), 1], [drone(r, d, [73.4, 110, 116.5], 360), 0.7], [even(shape(bp(pink(r, d), 340, 0.5), drift01(r, 0.3)), 0.2), 1], [bubbles(silence(d), r, { dur: d - 0.3, count: 260, mm: [1.2, 9], g: 0.08, thin: 1, rise: 0.05 }), 1])),
  ruins: bed((r, d) => mix([wind(r, d, 310, 0.6), 1], [wind(r, d, 120), 0.5])),
};
export type Bed = keyof typeof BEDS;

const drift01 = (r: Rng, hz: number) => {
  const d = drift(r, hz);
  return (t: number) => 0.5 + 0.5 * d(t);
};
function rainfall(r: Rng, dur: number): Sig {
  const s = hp(noise(r, dur), 1800);
  gain(s, 0.25);
  for (let i = 0; i < dur * 160; i++) {
    const at = Math.floor(r.next() * (s.length - 60));
    const g = r.next() ** 3 * 0.9;
    for (let k = 0; k < 40; k++) s[at + k] += g * (r.next() * 2 - 1) * (1 - k / 40);
  }
  return s;
}

/** Fontes paradas no mapa */
export const EMITTERS = {
  /** Tocha: chama pequena, estalinhos de resina */
  torch: (r: Rng): Sig => {
    const s = even(hp(flame(r, 6, 760, 14), 90), 0.16);
    for (let i = 0; i < 30; i++) {
      const at = r.between(0, 5.8);
      const n = sec(at);
      const len = sec(r.between(0.0006, 0.004));
      const g = r.next() ** 2 * 0.9;
      for (let k = 0; k < len && n + k < s.length; k++) s[n + k] += g * (r.next() * 2 - 1) * (1 - k / len) ** 2;
    }
    return loop(s, 0.5);
  },
  /** Lava: bolhas grossas estourando devagar em cima de um ronco */
  lava: (r: Rng): Sig => {
    const s = even(lp(brown(r, 8), 170), 0.14);
    for (let i = 0; i < 40; i++) {
      const at = r.between(0, 7.4);
      bubble(s, at, r.between(9, 26), r.between(0.2, 0.6), 0.3);
      put(s, level(squelch(r, 0.24, 0.7), r.between(0.05, 0.24)), at + 0.02);
    }
    put(s, even(flame(r, 8, 620, 9), 0.14));
    return loop(s, 0.7);
  },
  /** Ácido: fervura miúda que chia, com uma bolha grossa de vez em quando */
  acid: (r: Rng): Sig => {
    const s = even(shape(hp(pink(r, 7), 2400), (t) => 0.65 + 0.35 * Math.sin(t * 2.7) * Math.sin(t * 0.9)), 0.05);
    bubbles(s, r, { dur: 6.7, count: 760, mm: [0.6, 3.2], g: 0.16, thin: 1, rise: 0.05 });
    for (let i = 0; i < 16; i++) {
      const at = r.between(0, 6.4);
      bubble(s, at, r.between(6, 15), r.between(0.16, 0.42), 0.2);
      put(s, level(squelch(r, 0.16, 1.2), r.between(0.03, 0.12)), at + 0.02);
    }
    return loop(s, 0.6);
  },
  /** Corrente de água forte */
  current: (r: Rng): Sig => {
    const s = shape(bp(pink(r, 6), 560, 0.45), (t) => 0.75 + 0.25 * Math.sin(t * 5.2));
    put(unit(s), hp(noise(r, 6), 2700), 0, 0.06);
    bubbles(s, r, { dur: 5.8, count: 620, mm: [0.8, 5], g: 0.14, thin: 1, rise: 0.05 });
    return loop(s, 0.6);
  },
  /** Queda d'água: o jorro no ar, o ronco de onde ela bate e as gotas em volta */
  cascade: (r: Rng): Sig => {
    const roam = drift(r, 1.6);
    const s = even(shape(bp(pink(r, 7), (t) => 900 + 260 * roam(t), 0.4), (t) => 0.8 + 0.2 * roam(t + 3)), 0.12);
    put(s, even(shape(lp(brown(r, 7), 260), (t) => 0.75 + 0.25 * roam(t * 2 + 1)), 0.09));
    put(s, even(hp(noise(r, 7), 3200), 0.018));
    bubbles(s, r, { dur: 6.7, count: 900, mm: [0.8, 6], g: 0.12, thin: 1, rise: 0.05 });
    return loop(s, 0.6);
  },
  /** Coluna de bolhas do respiradouro */
  ventColumn: (r: Rng): Sig => loop(put(bubbles(silence(5), r, { dur: 4.9, count: 620, mm: [0.9, 8], g: 0.4, thin: 1, rise: 0.06 }), even(bp(pink(r, 5), 700, 0.5), 0.07)), 0.4),
} satisfies Record<string, (r: Rng) => Sig>;
export type Emitter = keyof typeof EMITTERS;

/** Abafa e afasta: o que se ouve de um som que aconteceu a uns corredores daqui */
const far = (s: Sig, dark: number): Sig => lp(lp(s, dark, 0.6), dark * 1.6, 0.6);

/** Acasos */
export const OMENS = {
  /** Goteira: a gota e a poça */
  drip: (r: Rng): Sig => {
    const s = silence(0.5);
    put(s, fall(bp(noise(r, 0.01), r.log(2800, 5200), 2), 0.006, 0.0002), 0, 0.6);
    bubble(s, 0.012, r.between(1.7, 3.4), 0.9, 0.05);
    if (r.chance(0.5)) bubble(s, 0.05, r.between(1.3, 2.2), 0.4, 0.05);
    return s;
  },
  /** Pedrinhas soltando do teto */
  settle: (r: Rng): Sig => {
    const s = silence(1.7);
    debris(s, r, 'stone', { dur: 1.3, count: r.int(5, 12), size: [0.7, 2], g: 0.8, thin: 1 });
    return far(put(s, knock(r, 'block', 0.9), r.between(0, 0.4), 0.5), 2600);
  },
  /** Gemido de alguém, muito longe */
  moan: (r: Rng): Sig => {
    const hz = r.between(96, 150);
    return far(throat(r, { dur: r.between(1.6, 2.4), pitch: [[0, hz], [0.4, hz * 1.22], [1, hz * 0.72]], mouth: r.pick(['uou', 'moa', 'oau']), tract: 1.05, rough: 0.3, breath: 0.5, grit: 1.3, rise: 0.35, release: 0.6 }), 820);
  },
  /** Corrente balançando */
  chain: (r: Rng): Sig => {
    const s = silence(1.9);
    for (let i = 0; i < 13; i++) put(s, knock(r, 'link', r.between(1.1, 2)), (i / 13) * 1.5 + r.between(0, 0.08), r.between(0.2, 0.9));
    return far(s, 3000);
  },
  /** Ferro batendo em ferro, lá embaixo */
  clang: (r: Rng): Sig => {
    const s = silence(2.2);
    put(s, knock(r, 'bar', 2.6), 0, 1);
    put(s, knock(r, 'plate', 2), 0, 0.6);
    if (r.chance(0.6)) put(s, knock(r, 'bar', 2.4), r.between(0.5, 0.8), 0.7);
    return far(s, 1500);
  },
  /** Sino da torre */
  bell: (): Sig => far(bell(130.8, 4.2), 1100),
  /** Vozes que somem quando se presta atenção */
  whisper: (r: Rng): Sig => {
    const s = silence(2);
    let at = 0;
    while (at < 1.6) {
      const len = r.between(0.09, 0.24);
      put(s, breathe(r, len, r.pick(['iu', 'ue', 'ai', 'eu', 'oi']), 0.95, 0.3), at, r.between(0.3, 1));
      if (r.chance(0.5)) put(s, env(hp(noise(r, 0.09), 4300), [0, 0.02], [0.04, 1], [0.09, 0.02]), at + len * 0.8, 0.16);
      at += len + r.between(0.01, 0.12);
    }
    return r.chance(0.4) ? backwards(s) : s;
  },
  crow: (r: Rng): Sig => {
    const s = silence(1.6);
    const n = r.int(2, 3);
    for (let i = 0; i < n; i++) put(s, throat(r, { dur: 0.3, pitch: [[0, 520], [0.2, 610], [1, 470]], mouth: 'xa', tract: 0.62, rough: 0.95, breath: 0.7, grit: 4, rise: 0.08 }), i * 0.42, 1 - i * 0.15);
    return far(s, 2300);
  },
  steam: (r: Rng): Sig => env(hp(pink(r, 1.6), 1500), [0, 0.005], [0.14, 1], [0.7, 0.6], [1.6, 0.003]),
  /** Madeira de navio torcendo */
  creak: (r: Rng): Sig => {
    // Gruda e solta: estalidos que aceleram e mudam o tom da tábua
    const ticks = silence(1.5);
    let t = 0.05;
    const bow = drift(r, 3);
    while (t < 1.4) {
      const n = Math.round(t * SR);
      for (let k = 0; k < 6; k++) ticks[n + k] += (0.5 + 0.5 * r.next()) * (1 - k / 6);
      t += 1 / (62 + 38 * bow(t));
    }
    const base = r.between(210, 300);
    return env(ring(ticks, 1.7, [[base, 0.05, 1], [base * 1.9, 0.04, 0.8], [base * 3.1, 0.03, 0.6], [base * 4.7, 0.02, 0.3]]), [0, 0.05], [0.5, 1], [1.7, 0.01]);
  },
  /** Sino de boia */
  buoy: (r: Rng): Sig => {
    const s = silence(3.2);
    put(s, bell(415, 2.4), 0, 1);
    put(s, bell(415, 2), r.between(0.7, 1.1), 0.6);
    return far(s, 1700);
  },
  gull: (r: Rng): Sig => {
    const s = silence(1.7);
    const n = r.int(2, 4);
    for (let i = 0; i < n; i++) put(s, throat(r, { dur: 0.32, pitch: [[0, 820], [0.25, 1180], [1, 900]], mouth: 'ixa', tract: 0.5, rough: 0.3, breath: 0.3, grit: 2, rise: 0.1 }), i * 0.36, 1 - i * 0.2);
    return far(s, 2100);
  },
  thunder: (r: Rng): Sig => {
    const s = silence(4.6);
    const roll = drift(r, 5);
    put(s, shape(env(lp(brown(r, 4.5), (t) => 90 + 420 * Math.exp(-t / 0.6)), [0, 0.02], [0.18, 1], [1.6, 0.4], [4.5, 0.002]), (t) => 0.6 + 0.6 * Math.abs(roll(t))), 0, 1);
    return s;
  },
  /** Buzina de nevoeiro */
  foghorn: (r: Rng): Sig => far(env(mix([tone(3, 87.3, 'saw'), 0.5], [tone(3, 88, 'saw', 0.4), 0.5], [lp(noise(r, 3), 300), 0.2]), [0, 0.01], [0.5, 1], [2.2, 0.8], [3, 0.004]), 420),
  /** Canto de baleia (ou de coisa pior) */
  whale: (r: Rng): Sig => {
    const hz = r.between(74, 120);
    const v = throat(r, { dur: 2.8, pitch: [[0, hz], [0.3, hz * 2.1], [0.6, hz * 1.5], [1, hz * 0.8]], mouth: 'uouu', tract: 2.6, rough: 0.1, breath: 0.1, grit: 1.3, vibrato: [3, 0.02], rise: 0.35, release: 0.6 });
    return far(put(v, warp(new Float32Array(v), 2), 0, 0.2), 760);
  },
  /** Bolhas soltando do fundo */
  belch: (r: Rng): Sig => bubbles(silence(1.4), r, { dur: 1.1, count: 60, mm: [1.2, 9], g: 0.5, rise: 0.06 }),
  /** Um coração enorme atrás da parede */
  pulse: (): Sig => {
    const s = silence(1.2);
    for (const [at, g] of [[0, 1], [0.27, 0.7]]) put(s, fall(tone(0.5, drop(74, 36, 0.05)), 0.34, 0.02), at, g);
    return s;
  },
  /** Coisa molhada se arrastando */
  slither: (r: Rng): Sig => {
    const s = silence(1.5);
    for (let i = 0; i < 6; i++) put(s, squelch(r, 0.24, 1.3), i * 0.2 + r.between(0, 0.08), r.between(0.3, 0.9));
    return far(s, 1300);
  },
  /** Coro atrás das paredes: uma sílaba e acaba */
  choir: (r: Rng): Stereo => {
    const out = wide(4.2);
    const root = r.pick([146.8, 164.8, 130.8]);
    for (const [i, q] of [1, 1.189, 1.498, 2].entries())
      place(out, far(throat(r, { dur: 3.9, pitch: [[0, root * q], [1, root * q * 0.985]], mouth: 'uaou', tract: 1.05 - i * 0.05, rough: 0.05, breath: 0.4, grit: 1.1, vibrato: [4.8 + i * 0.3, 0.012], rise: 0.4, release: 0.6 }), 1100), r.between(0, 0.15), 0.5, i * 0.5 - 0.75);
    return out;
  },
  /** Ratos correndo */
  rats: (r: Rng): Sig => {
    const s = silence(1.1);
    for (let i = 0; i < 16; i++) put(s, knock(r, 'stone', 0.5), i * 0.05 + r.between(0, 0.02), r.between(0.1, 0.3));
    for (let i = 0; i < 3; i++) put(s, env(tone(0.05, slide(3300, 4300, 0.04)), [0, 0.05], [0.015, 1], [0.05, 0.02]), r.between(0, 0.9), 0.14);
    return far(s, 4200);
  },
  /** Batida numa bigorna que ninguém mais usa */
  anvil: (r: Rng): Sig => {
    const s = silence(2.6);
    for (const at of [0, 0.62, 1.24]) put(s, ring(tap(0.2), 1.2, [[930, 0.8, 1], [2110, 0.5, 0.7], [3340, 0.3, 0.5]]), at + r.between(0, 0.03), 0.8);
    return far(s, 2200);
  },
} satisfies Record<string, (r: Rng) => Sig | Stereo>;
export type Omen = keyof typeof OMENS;
