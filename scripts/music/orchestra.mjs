// A orquestra: cada função toca um instrumento e devolve um som mono ou um par estéreo. Nada de gravação: tudo é conta. O
// que tem altura leva junto as notas (`score`), para o verificador da partitura.
import { hz, note } from './notes.mjs';
import { D, gauss, high, M, peak, RATE, takes, TAU } from './tools.mjs';

const {
  silence,
  sec,
  tone,
  noise,
  lp,
  hp,
  bp,
  env,
  fall,
  fade,
  shape,
  drive,
  gain,
  even,
  unit,
  put,
  place,
  wide,
  ring,
  tap,
  drift,
  smooth,
  clamp,
  lerp,
  warp,
  level,
} = D;

/** Faz o mesmo nos dois lados */
const both = (pair, f) => {
  f(pair[0]);
  f(pair[1]);
  return pair;
};
/** Soma um som estéreo em outro */
export const pour = (out, s, at = 0, g = 1) => {
  put(out[0], s[0], at, g);
  put(out[1], s[1], at, g);
  return out;
};
/** Prende ao som as notas que ele toca: [altura, segundos até entrar, segundos que dura] */
const scored = (s, ...list) => Object.assign(s, { score: list });
/** Onde fica cada tocador de um naipe, da esquerda para a direita */
const seat = (i, n, side, spread) => clamp(side + spread * (n > 1 ? (i / (n - 1)) * 2 - 1 : 0), -0.95, 0.95);

// ------------------------------------------------------------------ cordas de arco

const BODY = {
  bass: (s) => lp(peak(peak(peak(s, 95, 1.2, 3), 250, 1, 2), 700, 1.2, -3), 3000, 0.6),
  cello: (s) => lp(peak(peak(peak(peak(s, 180, 1.2, 3), 420, 1.4, 3), 800, 1.5, -3), 1700, 1, 3), 4600, 0.6),
  violin: (s) => lp(peak(peak(peak(peak(s, 290, 1.5, 2), 520, 1.5, 3), 1000, 1, -2), 2700, 1, 4), 7200, 0.6),
};
const bodyFor = (m) => (m < 45 ? 'bass' : m < 61 ? 'cello' : 'violin');

/**
 * Naipe de cordas. `style`: `long`, `short` (o arco pula) ou `tremolo`; `form`: `firm`, `swell` (cresce até o fim) ou
 * `wave` (enche e esvazia)
 */
export function strings(
  r,
  m,
  dur,
  { n = 6, vel = 0.8, style = 'long', side = 0, spread = 0.5, body, attack = 0.16, release = 0.35, form = 'firm' } = {},
) {
  m = note(m);
  body ??= bodyFor(m);
  const f = hz(m);
  const short = style === 'short';
  const total = short ? 0.5 : dur + release + 0.06;
  const out = wide(total);
  for (let i = 0; i < n; i++) {
    const tune = 2 ** ((gauss(r) * 6) / 1200);
    const rate = r.between(4.7, 6.3);
    const depth = short ? 0 : r.between(0.0035, 0.008);
    const turn = r.next() * TAU;
    const wander = drift(r, 3);
    const late = short ? r.between(0, 0.009) : r.between(0, 0.045);
    const pitch = (t) => f * tune * (1 + depth * smooth(0.15, 0.7, t) * Math.sin(t * rate * TAU + turn) + 0.002 * wander(t));
    const s = tone(total - late, pitch, 'saw', r.next());
    if (style === 'tremolo') {
      const speed = r.between(6.4, 7.6);
      const from = r.next() * TAU;
      const shake = drift(r, 9);
      shape(s, (t) => 0.35 + 0.65 * Math.abs(Math.sin(t * speed * TAU + from + 0.4 * shake(t))));
    }
    place(out, s, late, 0.5 / Math.sqrt(n), clamp(seat(i, n, side, spread) + r.between(-0.08, 0.08), -0.95, 0.95));
  }
  const bow = bp(noise(r, total), clamp(f * 9, 1900, 5200), 0.6);
  both(out, (s) => put(s, bow, 0, short ? 0.05 : 0.018 + 0.02 * vel));
  const open = short
    ? (t) => (900 + 4200 * vel) * (0.35 + 0.65 * Math.exp(-t / 0.09))
    : (t) => (700 + 3600 * vel) * (0.55 + 0.45 * (form === 'swell' ? (t / dur) ** 1.5 : smooth(0, attack * 1.5, t)));
  both(out, (s) => BODY[body](lp(s, open, 0.6)));
  scored(out, [m, 0, short ? Math.min(dur, 0.2) : dur]);
  if (short) return both(out, (s) => env(s, [0, 0], [0.007, 1], [0.08, 0.5], [0.2, 0.12], [total, 0]));
  const points = {
    swell: [
      [0, 0],
      [0.05, 0.12],
      [dur * 0.6, 0.4],
      [dur, 1],
      [dur + release, 0],
    ],
    wave: [
      [0, 0],
      [dur * 0.45, 1],
      [dur, 0.45],
      [dur + release, 0],
    ],
    firm: [
      [0, 0],
      [attack, 1],
      [Math.max(attack + 0.01, dur * 0.7), 0.86],
      [Math.max(attack + 0.02, dur), 0.82],
      [dur + release, 0],
    ],
  }[form];
  return both(out, (s) => gain(env(s, ...points), vel));
}

/** Uma linha tocada por um só: as notas se ligam, a altura escorrega de uma para a outra e o vibrato nasce depois do ataque */
function line(list, beat, tail, slide = 0.07) {
  const l = list.map((n) => ({ m: n.m, f: hz(n.m), from: n.at * beat, to: (n.at + n.dur) * beat, v: n.v ?? 1 }));
  const end = l.at(-1).to + tail;
  let i = 0;
  const now = (t) => {
    if (t < l[i].from && i) i = 0;
    while (i < l.length - 1 && t >= l[i + 1].from) i++;
    return l[i];
  };
  const joined = (a, b) => a && b && b.from - a.to < 0.09;
  return {
    end,
    lowest: Math.min(...l.map((n) => n.f)),
    score: l.map((n) => [n.m, n.from, n.to - n.from]),
    pitch: (t) => {
      const n = now(t);
      const last = l[i - 1];
      return last ? last.f * (n.f / last.f) ** (joined(last, n) ? smooth(-slide * 0.4, slide, t - n.from) : 1) : n.f;
    },
    age: (t) => t - now(t).from,
    force: (t) => {
      const n = now(t);
      const x = t - n.from;
      const dur = n.to - n.from;
      if (x < 0) return 0;
      const held = joined(l[i - 1], n) ? 0.55 : 0;
      const rise = held + (1 - held) * smooth(0, Math.min(0.14, dur * 0.3), x);
      const sink = 1 - 0.28 * smooth(dur * 0.55, dur, x);
      const gone = joined(n, l[i + 1]) ? 1 : 1 - smooth(0, tail, t - n.to);
      return rise * sink * gone * n.v;
    },
  };
}
/** Violoncelo ou violino sozinho cantando uma frase */
export function soloBow(r, list, beat, { body = 'cello', vel = 0.8, vib = 1, tail = 0.4 } = {}) {
  const l = line(list, beat, tail, 0.09);
  const wander = drift(r, 4);
  const shake = drift(r, 7);
  const out = silence(l.end + 0.1);
  const rate = r.between(5, 5.7);
  for (const [tune, g] of [
    [1, 1],
    [1.0015, 0.35],
  ]) {
    const pitch = (t) => l.pitch(t) * tune * (1 + 0.0095 * vib * smooth(0.18, 0.65, l.age(t)) * Math.sin(t * rate * TAU) + 0.0018 * wander(t));
    put(out, tone(l.end, pitch, 'saw', r.next()), 0, 0.4 * g);
  }
  put(out, bp(noise(r, l.end), 2900, 0.7), 0, 0.035);
  lp(out, (t) => 500 + 4300 * vel * (0.25 + 0.75 * l.force(t)), 0.7);
  peak(BODY[body](out), 1150, 2.2, 4);
  return scored(
    shape(out, (t) => l.force(t) * (0.92 + 0.08 * shake(t))),
    ...l.score,
  );
}

// ------------------------------------------------------------------ vozes

/** O que a boca realça em cada vogal: [Hz, dB, largura] */
const MOUTH = {
  bass: {
    a: [
      [600, 0, 60],
      [1040, -7, 70],
      [2250, -9, 110],
      [2450, -9, 120],
      [2750, -20, 130],
    ],
    o: [
      [400, 0, 40],
      [750, -11, 80],
      [2400, -21, 100],
      [2600, -20, 120],
      [2900, -40, 120],
    ],
    u: [
      [350, 0, 40],
      [600, -20, 80],
      [2400, -32, 100],
      [2675, -28, 120],
      [2950, -36, 120],
    ],
    e: [
      [400, 0, 40],
      [1620, -12, 80],
      [2400, -9, 100],
      [2800, -12, 120],
      [3100, -18, 120],
    ],
    i: [
      [250, 0, 60],
      [1750, -30, 90],
      [2600, -16, 100],
      [3050, -22, 120],
      [3340, -28, 120],
    ],
  },
  tenor: {
    a: [
      [650, 0, 80],
      [1080, -6, 90],
      [2650, -7, 120],
      [2900, -8, 130],
      [3250, -22, 140],
    ],
    o: [
      [400, 0, 40],
      [800, -10, 80],
      [2600, -12, 100],
      [2800, -12, 120],
      [3000, -26, 120],
    ],
    u: [
      [350, 0, 40],
      [600, -20, 60],
      [2700, -17, 100],
      [2900, -14, 120],
      [3300, -26, 120],
    ],
    e: [
      [400, 0, 70],
      [1700, -14, 80],
      [2600, -12, 100],
      [3200, -14, 120],
      [3580, -20, 120],
    ],
    i: [
      [290, 0, 40],
      [1870, -15, 90],
      [2800, -18, 100],
      [3250, -20, 120],
      [3540, -30, 120],
    ],
  },
  alto: {
    a: [
      [800, 0, 80],
      [1150, -4, 90],
      [2800, -20, 120],
      [3500, -36, 130],
      [4950, -60, 140],
    ],
    o: [
      [450, 0, 70],
      [800, -9, 80],
      [2830, -16, 100],
      [3500, -28, 130],
      [4950, -55, 135],
    ],
    u: [
      [325, 0, 50],
      [700, -12, 60],
      [2530, -30, 170],
      [3500, -40, 180],
      [4950, -64, 200],
    ],
    e: [
      [400, 0, 60],
      [1600, -24, 80],
      [2700, -30, 120],
      [3300, -35, 150],
      [4950, -60, 200],
    ],
    i: [
      [350, 0, 50],
      [1700, -20, 100],
      [2700, -30, 120],
      [3700, -36, 150],
      [4950, -60, 200],
    ],
  },
  soprano: {
    a: [
      [800, 0, 80],
      [1150, -6, 90],
      [2900, -32, 120],
      [3900, -20, 130],
      [4950, -50, 140],
    ],
    o: [
      [450, 0, 70],
      [800, -11, 80],
      [2830, -22, 100],
      [3800, -22, 130],
      [4950, -50, 135],
    ],
    u: [
      [325, 0, 50],
      [700, -16, 60],
      [2700, -35, 170],
      [3800, -40, 180],
      [4950, -60, 200],
    ],
    e: [
      [350, 0, 60],
      [2000, -20, 100],
      [2800, -15, 120],
      [3600, -40, 150],
      [4950, -56, 200],
    ],
    i: [
      [270, 0, 60],
      [2140, -12, 90],
      [2950, -26, 100],
      [3900, -26, 120],
      [4950, -44, 120],
    ],
  },
};
/** Cordas vocais: um estalo por volta (quem dá a cor é a boca), com `air` de sopro */
function cords(dur, f, phase, r, air) {
  const s = tone(dur, f, 'saw', phase);
  let last = s[0];
  for (let i = 1; i < s.length; i++) {
    const v = s[i];
    s[i] = (v - last) * 6 + (r.next() * 2 - 1) * air;
    last = v;
  }
  s[0] = 0;
  return s;
}
/**
 * A boca molda a voz; `vowels` = por onde ela passa em `dur` segundos. A primeira ressonância acompanha as notas agudas, como
 * um cantor faz.
 */
function mouth(src, part, vowels, f0, dur, throat = 1) {
  const shapes = [...vowels].map((v) => MOUTH[part][v]);
  const steady = shapes.length < 2;
  const out = silence(src.length / RATE);
  for (let k = 0; k < 5; k++) {
    const between = (j) => (t) => {
      const x = clamp(t / dur) * (shapes.length - 1);
      const n = Math.min(shapes.length - 2, Math.floor(x));
      return steady ? shapes[0][k][j] : lerp(shapes[n][k][j], shapes[n + 1][k][j], x - n);
    };
    const [f, loud] = [between(0), between(1)];
    const floor = k === 0 ? f0 * 1.04 : k === 1 ? f0 * 1.9 : 0;
    const q = Math.min(shapes[0][k][0] / shapes[0][k][2], 14);
    const s = bp(new Float32Array(src), steady ? Math.max(floor, f(0) * throat) : (t) => Math.max(floor, f(t) * throat), q);
    if (!steady) shape(s, (t) => D.db(loud(t)));
    put(out, s, 0, (steady ? D.db(loud(0)) : 1) * (k % 2 ? -1 : 1));
  }
  return out;
}
const CONSONANT = {
  s: (r) => [fall(hp(noise(r, 0.09), 4800), 0.09, 0.02), 0.1],
  k: (r) => [fall(bp(noise(r, 0.03), 1900, 1.2), 0.03), 0.26],
  d: (r) => [fall(bp(noise(r, 0.028), 2900, 0.9), 0.026), 0.26],
};
/** Um naipe do coro numa nota. `shout` = curto e forte; `consonant`: d, s ou k */
export function choir(
  r,
  part,
  m,
  dur,
  { vowels = 'a', n = 4, vel = 0.8, side = 0, spread = 0.25, attack = 0.12, release = 0.3, consonant, form = 'firm', shout = false } = {},
) {
  const f = hz(m);
  const total = dur + release + 0.08;
  const out = wide(total);
  for (let i = 0; i < n; i++) {
    const tune = 2 ** ((gauss(r) * 9) / 1200);
    const rate = r.between(4.9, 6.1);
    const depth = (shout ? 0.004 : 0.0075) * r.near(0.4);
    const turn = r.next() * TAU;
    const wander = drift(r, 5);
    const shake = drift(r, 8);
    const late = r.between(0, shout ? 0.018 : 0.05);
    const pitch = (t) => {
      const sway = depth * smooth(0.1, 0.6, t) * Math.sin(t * rate * TAU + turn);
      const drop = shout ? 0.05 * smooth(dur * 0.8, dur + release, t) : 0;
      return f * tune * (1 - 0.03 * Math.exp(-t / 0.045) + sway + 0.003 * wander(t) - drop);
    };
    const src = cords(total - late, pitch, r.next(), r, 0.05 + 0.05 * (1 - vel));
    if (vel < 0.95) lp(src, 900 + 5200 * vel * vel, 0.5);
    const s = even(mouth(src, part, vowels, f, dur, r.near(0.05)), 0.2);
    shape(s, (t) => 0.92 + 0.12 * shake(t));
    const points = shout
      ? [
          [0, 0],
          [0.018, 1],
          [dur * 0.6, 0.75],
          [dur, 0.5],
          [dur + release, 0],
        ]
      : {
          swell: [
            [0, 0],
            [0.08, 0.1],
            [dur * 0.6, 0.38],
            [dur, 1],
            [dur + release, 0],
          ],
          wave: [
            [0, 0],
            [dur * 0.5, 1],
            [dur, 0.4],
            [dur + release, 0],
          ],
          firm: [
            [0, 0],
            [attack * r.near(0.25), 1],
            [Math.max(attack * 1.3, dur * 0.75), 0.85],
            [Math.max(attack * 1.4, dur), 0.8],
            [dur + release, 0],
          ],
        }[form];
    env(s, ...points);
    place(out, s, late, vel / Math.sqrt(n), seat(i, n, side, spread));
  }
  if (consonant) {
    const [c, g] = CONSONANT[consonant](r);
    both(out, (s) => put(s, c, 0, g * vel));
  }
  return scored(out, [note(m), 0, dur]);
}
export const PARTS = [
  ['soprano', -0.45],
  ['alto', -0.15],
  ['tenor', 0.2],
  ['bass', 0.45],
];
/** Acorde do coro, do soprano ao baixo (nulo = naipe calado) */
export function chorus(r, list, dur, options = {}) {
  const out = wide(dur + (options.release ?? 0.3) + 0.08);
  const score = [];
  list.forEach((m, i) => {
    if (m == null) return;
    const s = choir(r, PARTS[i][0], m, dur, { side: PARTS[i][1], ...options });
    pour(out, s, 0, i ? 1 : 0.85);
    score.push(...s.score);
  });
  return scored(out, ...score);
}
/** Uma voz sozinha cantando uma frase */
export function soloVoice(r, list, beat, { part = 'soprano', vowels = 'oua', vel = 0.7, tail = 0.5, vib = 1 } = {}) {
  const l = line(list, beat, tail, 0.1);
  const wander = drift(r, 4);
  const shake = drift(r, 6);
  const pitch = (t) => l.pitch(t) * (1 + 0.0125 * vib * smooth(0.2, 0.8, l.age(t)) * Math.sin(t * 5.4 * TAU) + 0.0025 * wander(t));
  const src = lp(cords(l.end, pitch, 0, r, 0.09), (t) => 700 + 4600 * vel * l.force(t), 0.5);
  const s = mouth(src, part, vowels, l.lowest, l.end);
  return scored(unit(shape(s, (t) => l.force(t) * (0.95 + 0.08 * shake(t)))), ...l.score);
}
/** Sussurros: ar batendo em sílabas */
export function whispers(r, dur) {
  const src = noise(r, dur);
  const out = silence(dur);
  const vowels = Object.values(MOUTH.tenor);
  for (let t = 0; t < dur - 0.3;) {
    const d = r.between(0.08, 0.24);
    const b = r.pick(vowels);
    const p = silence(d);
    for (let k = 0; k < 4; k++) put(p, bp(src.slice(sec(t), sec(t) + sec(d)), b[k][0] * 1.1, 6), 0, D.db(b[k][1] * 0.5));
    put(out, env(p, [0, 0], [d * 0.3, 1], [d, 0]), t, r.between(0.4, 1));
    t += d * r.between(0.7, 1.4) + (r.chance(0.2) ? r.between(0.15, 0.5) : 0);
  }
  return unit(hp(out, 500));
}

// ------------------------------------------------------------------ metais

const BRASS = {
  trombone: { open: 13, color: (s) => peak(peak(s, 520, 1.1, 4), 1500, 1, 2) },
  horn: { open: 6.5, color: (s) => lp(peak(peak(s, 380, 1.1, 4), 1000, 1, -2), 3400, 0.6) },
  tuba: { open: 6, color: (s) => lp(peak(s, 230, 1, 3), 1900, 0.6) },
  trumpet: { open: 11, color: (s) => peak(peak(s, 1200, 1, 4), 2600, 1, 2) },
};
/** Metais. `form`: `hit` (ataque e recuo), `firm` ou `swell` */
export function brass(r, m, dur, { kind = 'trombone', n = 3, vel = 0.9, form = 'hit', side = 0.3, spread = 0.2, release = 0.16 } = {}) {
  const f = hz(m);
  const total = dur + release + 0.05;
  const out = wide(total);
  const force = {
    swell: (t) => 0.12 + 0.88 * clamp(t / dur) ** 1.7,
    hit: (t) => smooth(0, 0.05, t) * (0.62 + 0.38 * Math.exp(-Math.max(0, t - 0.06) / 0.16) + 0.16 * smooth(dur * 0.4, dur, t)),
    firm: (t) => smooth(0, 0.09, t) * (0.9 - 0.1 * smooth(dur * 0.6, dur, t)),
  }[form];
  const { open, color } = BRASS[kind];
  for (let i = 0; i < n; i++) {
    const tune = 2 ** ((gauss(r) * 5) / 1200);
    const wander = drift(r, 5);
    const late = r.between(0, 0.02);
    const rate = r.between(4.6, 5.4);
    const pitch = (t) =>
      f * tune * (1 - 0.028 * Math.exp(-t / 0.035) + 0.002 * wander(t) + (kind === 'horn' ? 0.0025 * Math.sin(t * rate * TAU) : 0));
    const cut = (t) => Math.min(9500, 140 + f * (1 + open * vel * force(t + late)));
    const s = lp(lp(tone(total - late, pitch, 'saw', r.next()), cut, 0.8), (t) => cut(t) * 1.5, 0.6);
    place(out, s, late, 0.6 / Math.sqrt(n), seat(i, n, side, spread));
  }
  scored(out, [note(m), 0, dur]);
  return both(out, (s) => {
    shape(color(s), force);
    gain(drive(fade(s, 0, release), 1.4), vel);
  });
}

// ------------------------------------------------------------------ órgão: cada registro é um conjunto de tubos

const PRINCIPAL = [1, 0.7, 0.5, 0.34, 0.25, 0.16, 0.11, 0.07, 0.05];
const FLUTE = [1, 0.07, 0.2, 0.02, 0.05];
const REED = Array.from({ length: 22 }, (_, i) => (i + 1) ** -0.55 * (1 + 0.9 * Math.exp(-(((i + 1 - 6) / 3) ** 2))));
/** [oitava, tubos, força] */
const STOP = {
  bourdon16: [0.5, FLUTE, 0.8],
  flute8: [1, FLUTE, 0.8],
  flute4: [2, FLUTE, 0.35],
  principal16: [0.5, PRINCIPAL, 0.6],
  principal8: [1, PRINCIPAL, 0.8],
  octave4: [2, PRINCIPAL, 0.55],
  fifth: [3, PRINCIPAL, 0.3],
  super2: [4, PRINCIPAL, 0.36],
  mixture: [6, PRINCIPAL, 0.22],
  mixture2: [8, PRINCIPAL, 0.18],
  trumpet8: [1, REED, 0.3],
  bombarde16: [0.5, REED, 0.34],
};
export const SOFT = ['bourdon16', 'flute8'];
export const FULL = ['principal8', 'octave4', 'fifth', 'super2', 'mixture'];
export const TUTTI = ['principal16', ...FULL, 'mixture2', 'trumpet8'];
export const PEDAL = ['bourdon16', 'principal16', 'principal8', 'bombarde16'];

function pipe(out, f, a, phase) {
  const w = (TAU * f) / RATE;
  const c = 2 * Math.cos(w);
  let [y1, y2] = [Math.sin(phase - w), Math.sin(phase - 2 * w)];
  for (let i = 0; i < out.length; i++) {
    const y = c * y1 - y2;
    y2 = y1;
    y1 = y;
    out[i] += y * a;
  }
}
export function organ(r, m, dur, stops, { vel = 1, release = 0.12 } = {}) {
  const f = hz(m);
  const total = dur + release;
  const out = silence(total);
  for (const name of stops) {
    const [octave, pipes, g] = STOP[name];
    const s = silence(total);
    const base = f * octave * 2 ** ((gauss(r) * 1.6) / 1200);
    pipes.forEach((a, i) => {
      const x = base * (i + 1);
      if (x < 11000) pipe(s, x, a * g * r.near(0.18) * 0.25, r.next() * TAU);
    });
    const speak = clamp(0.09 - base / 9000, 0.014, 0.08);
    put(s, fall(bp(noise(r, 0.07), Math.min(9000, base * 3), 4), 0.06, 0.006), 0, 0.09 * g);
    put(out, env(s, [0, 0], [speak, 1.06], [speak * 2.2, 1], [Math.max(speak * 2.3, dur), 1], [total, 0]));
  }
  return scored(gain(out, vel), [note(m), 0, dur]);
}

// ------------------------------------------------------------------ cordas pinçadas: a onda corre pela corda e volta

/** Quanto a corda perde a cada volta: toda ela some em `t60` s, e o brilho (4 kHz) em `bright` s */
function losses(f, t60, bright) {
  const keep = 10 ** (-3 / (f * t60));
  const g = Math.min(1, 10 ** (-3 / (f * bright)) / keep);
  const x = Math.min(0.25, (1 - g * g) / (2 * (1 - Math.cos((TAU * 4000) / RATE))));
  return [keep, 0.5 - Math.sqrt(Math.max(0, 0.25 - x))];
}
/** `at` = onde se pinça (0 a 1), `wide` = largura do dedo ou da palheta */
export function pluck(r, m, dur, { t60 = 3, bright = 0.7, at = 0.13, wide: finger = 3, scratch = 0.15, release = 0.06 } = {}) {
  const f = hz(m);
  const lap = RATE / f;
  const total = dur + release;
  const out = silence(total);
  const [keep, soft] = losses(f, t60, bright);
  const n = Math.floor(lap - soft - 0.1);
  const rest = lap - soft - n;
  const c = (1 - rest) / (1 + rest);
  const push = new Float32Array(Math.ceil(lap) + Math.ceil(finger) + 4);
  for (let i = 0; i < finger; i++) {
    const v = (Math.sin((Math.PI * (i + 0.5)) / finger) * 2.4) / finger;
    push[i] += v;
    const j = Math.round(i + at * lap);
    if (j < push.length) push[j] -= v * 0.92;
  }
  if (scratch) for (let i = 0; i < lap; i++) push[i] += (r.next() * 2 - 1) * scratch * 0.25;
  let [x1, y1] = [0, 0];
  for (let i = 0; i < out.length; i++) {
    const a = i >= n ? out[i - n] : 0;
    const b = i > n ? out[i - n - 1] : 0;
    const v = keep * ((1 - soft) * a + soft * b);
    const w = c * v + x1 - c * y1;
    x1 = v;
    y1 = w;
    out[i] = (i < push.length ? push[i] : 0) + w;
  }
  return scored(fade(hp(out, Math.max(25, f * 0.5), 0.6), 0, release), [note(m), 0, dur]);
}
/** Cravo: duas cordas por tecla e uma oitava acima; o martinete estala */
export function harpsichord(r, m, dur, vel = 1) {
  m = note(m);
  const o = {
    t60: clamp(5.5 - (m - 40) * 0.075, 1.2, 5.5),
    bright: clamp(1.7 - (m - 40) * 0.02, 0.5, 1.7),
    at: 0.12,
    wide: 2.2,
    scratch: 0.05,
    release: 0.05,
  };
  const a = pluck(r, m, dur, o);
  put(a, pluck(r, m + 0.018, dur, { ...o, at: 0.09 }), 0.0012, 0.8);
  put(a, pluck(r, m + 12.01, dur, { ...o, t60: o.t60 * 0.6 }), 0.002, 0.35);
  put(a, fall(bp(noise(r, 0.012), 2600, 1.4), 0.01), 0, 0.07);
  return gain(lp(peak(peak(hp(a, 90), 420, 1.2, 2), 2400, 0.8, 2), 5200, 0.55), 0.8 * vel);
}
export function harp(r, m, dur, vel = 0.8) {
  m = note(m);
  const o = {
    t60: clamp(5 - (m - 40) * 0.06, 1.2, 5),
    bright: 0.45,
    at: 0.35,
    wide: clamp(22 - (m - 40) * 0.36, 4, 24),
    scratch: 0.04,
    release: 0.25,
  };
  return gain(peak(pluck(r, m, dur, o), 210, 1.2, 3), vel);
}
export function lute(r, m, dur, vel = 0.8) {
  m = note(m);
  const o = { t60: clamp(3 - (m - 40) * 0.035, 0.9, 3), bright: 0.5, at: 0.16, wide: 9, scratch: 0.25, release: 0.12 };
  const a = pluck(r, m, dur, o);
  put(a, pluck(r, m + 0.03, dur, o), 0.004, 0.6);
  return gain(lp(peak(peak(peak(a, 130, 1.6, 4), 270, 1.4, 3), 1700, 1, 2), 5200, 0.6), vel);
}

// ------------------------------------------------------------------ guitarra e baixo distorcidos

const cabinet = (s) => lp(lp(peak(peak(peak(peak(hp(s, 82, 0.8), 115, 1.1, 3), 430, 0.8, -5), 1700, 0.8, 2), 2900, 1.2, 5), 4700, 0.75), 5600, 0.7);
/** Amplificador: distorce em quatro vezes a taxa, para não chiar, em dois estágios; depois vem a caixa */
function amplify(s, push) {
  peak(hp(s, 105, 0.6), 820, 0.7, 6);
  const out = new Float32Array(s.length);
  const k = 1 - Math.exp((-TAU * 40) / (RATE * 4));
  let [last, m1, m2] = [0, 0, 0];
  for (let i = 0; i < s.length; i++) {
    let sum = 0;
    for (let j = 1; j <= 4; j++) {
      let y = Math.tanh((last + ((s[i] - last) * j) / 4) * push + 0.12);
      m1 += k * (y - m1);
      y = Math.tanh((y - m1) * 3.2);
      m2 += k * (y - m2);
      sum += y - m2;
    }
    last = s[i];
    out[i] = sum / 4;
  }
  return cabinet(out);
}
/** Acorde de guitarra; `muted` = palma na corda */
export function guitar(r, list, dur, { muted = false, vel = 1, push = 34, release = 0.05, vib = 0 } = {}) {
  const total = dur + 0.03;
  const s = silence(total);
  const how = muted ? { t60: 0.42, bright: 0.07, at: 0.07, wide: 3, scratch: 0.5 } : { t60: 9, bright: 1.5, at: 0.1, wide: 3, scratch: 0.4 };
  for (const m of list) put(s, pluck(r, note(m) + gauss(r) * 0.03, total, how), r.between(0, 0.006), 0.6 / Math.sqrt(list.length));
  if (vib) s.set(warp(s, (t) => 1 + vib * smooth(0.2, 0.7, t) * Math.sin(t * 5.2 * TAU)).subarray(0, s.length));
  return fade(gain(amplify(s, push * vel), 0.5 * vel), 0.001, muted ? 0.03 : release);
}
/** Duas guitarras, uma de cada lado, tocadas de verdade duas vezes */
export function guitars(r, list, dur, options = {}) {
  const n = list.map(note);
  const { muted, vel = 1 } = options;
  const made = takes(r, `guitarras ${n} ${dur.toFixed(2)} ${muted ? 'abafa' : 'solta'} ${vel}`, muted ? 4 : 2, () => {
    const out = wide(dur + 0.03);
    place(out, guitar(r, n, dur, options), 0, 1, -0.85);
    place(out, guitar(r, n, dur, options), 0.004, 1, 0.85);
    return out;
  });
  return scored(made, ...n.map((m) => [m, 0, dur]));
}
export function bass(r, m, dur, { vel = 1, dirt = 6 } = {}) {
  m = note(m);
  const s = pluck(r, m, dur, { t60: 5, bright: 0.35, at: 0.12, wide: 6, scratch: 0.25, release: 0.04 });
  const clean = lp(new Float32Array(s), 320, 0.7);
  lp(peak(hp(drive(gain(s, 2), dirt), 180), 900, 0.9, 4), 3000, 0.7);
  put(s, clean, 0, 1.9);
  return scored(gain(s, 0.6 * vel), [m, 0, dur]);
}

// ------------------------------------------------------------------ peles

const SKIN = [
  [1, 1, 1],
  [1.594, 0.55, 0.55],
  [2.136, 0.42, 0.42],
  [2.296, 0.24, 0.36],
  [2.653, 0.3, 0.32],
  [2.918, 0.2, 0.26],
  [3.5, 0.16, 0.2],
  [4.06, 0.1, 0.15],
];
/** Tambor: a pele estica na batida (a nota cai) e os modos altos morrem antes */
export function drum(r, { f = 62, t = 0.9, vel = 1, dry = 0.4, shell = 1 } = {}) {
  const dur = t * 1.5 + 0.05;
  const out = silence(dur);
  for (const [q, g, k] of SKIN) {
    const s = tone(dur, (x) => f * q * (1 + 0.32 * vel * Math.exp(-x / 0.026)), 'sine', r.next() * 0.1);
    put(out, fall(s, t * 1.6 * k * r.near(0.12), 0.0015), 0, g * r.between(0.8, 1.1) * (q > 1 ? 0.4 + 0.6 * vel : 1));
  }
  put(out, fall(bp(noise(r, 0.05), 1500 + 900 * vel, 0.8), 0.02), 0, dry * 1.4 * vel);
  put(out, fall(lp(noise(r, 0.2), 420), 0.12), 0, 0.5 * vel);
  if (shell)
    put(
      out,
      ring(tap(1.6), 0.3, [
        [f * 3.7, 0.13, 0.5],
        [f * 5.9, 0.1, 0.34],
        [f * 9.1, 0.07, 0.2],
      ]),
      0,
      0.12 * shell * vel,
    );
  return gain(drive(gain(out, 0.55), 1.6), vel);
}
/** Vários tocadores juntos, nunca no mesmo instante */
export function drums(r, options = {}) {
  const { n = 3, vel = 1, f = 62, t = 0.9, loose = 0.012, spread = 0.6, dry = 0.4 } = options;
  return takes(r, `tropa ${f} ${t} ${n} ${dry} ${vel.toFixed(1)}`, 5, () => {
    const out = wide(t * 1.5 + 0.1);
    for (let i = 0; i < n; i++)
      place(out, drum(r, { ...options, f: f * r.near(0.07), vel: vel * r.near(0.12) }), r.between(0, loose), 1 / Math.sqrt(n), seat(i, n, 0, spread));
    return out;
  });
}
export const bassDrum = (r, vel = 1) => lp(drum(r, { f: 41, t: 1.7, vel, dry: 0.12, shell: 0.4 }), 900, 0.6);

const KETTLE = [
  [1, 1, 2.3],
  [1.504, 0.62, 1.8],
  [1.742, 0.2, 0.5],
  [2, 0.42, 1.5],
  [2.245, 0.14, 0.4],
  [2.494, 0.26, 1.1],
  [2.98, 0.16, 0.9],
  [3.46, 0.1, 0.7],
];
export function timpani(r, m, vel = 1, t = 1) {
  const f = hz(m);
  const dur = 2.6 * t;
  const out = silence(dur);
  for (const [q, g, k] of KETTLE)
    put(
      out,
      fall(
        tone(dur, (x) => f * q * (1 + 0.018 * vel * Math.exp(-x / 0.05)), 'sine', r.next()),
        k * t,
        0.002,
      ),
      0,
      g * (q > 1.6 ? 0.4 + 0.6 * vel : 1),
    );
  put(out, fall(lp(noise(r, 0.12), 700), 0.07), 0, 0.8 * vel);
  put(out, fall(bp(noise(r, 0.02), 1800, 0.8), 0.012), 0, 0.25 * vel);
  return gain(out, 0.45 * vel);
}
/** Rufo que vai de `from` a `to` de força; `hit` toca uma batida com a força pedida */
export function roll(r, hit, dur, from, to, rate = 15) {
  const out = wide(dur + 2.6);
  for (let t = 0; t < dur; t += (1 / rate) * r.near(0.12)) {
    const k = t / dur;
    const s = hit(from + (to - from) * k * k);
    if (Array.isArray(s)) pour(out, s, t);
    else place(out, s, t, 1, r.between(-0.2, 0.2));
  }
  return out;
}
export function snare(r, vel = 1, ringing = 0.18) {
  const out = silence(0.4);
  put(
    out,
    ring(tap(0.5), 0.3, [
      [186, 0.12, 1],
      [332, 0.09, 0.8],
      [420, 0.06, 0.4],
      [610, 0.05, 0.3],
    ]),
    0,
    0.14,
  );
  put(out, fall(bp(noise(r, 0.4), 2300, 0.4), ringing + 0.12 * vel, 0.0008), 0, 0.8);
  put(out, fall(hp(noise(r, 0.05), 4200), 0.03), 0, 0.5);
  return gain(drive(out, 1.8), vel * 0.8);
}
/** Pandeiro: a pele seca e as platinelas */
export function tambourine(r, vel = 1) {
  const out = drum(r, { f: 210, t: 0.12, vel: vel * 0.7, dry: 0.9, shell: 0.2 });
  const long = silence(0.4);
  put(long, out);
  for (let i = 0; i < 7; i++)
    put(long, fall(bp(noise(r, 0.2), r.between(6200, 9800), 7), r.between(0.08, 0.2), 0.001), r.between(0, 0.022), 0.5 * vel);
  return long;
}

// ------------------------------------------------------------------ metal

/** Tantã: muitas notas sem parentesco; as agudas demoram a acender */
export function tamtam(r, vel = 1, dur = 6) {
  const out = wide(dur);
  for (let i = 0; i < 110; i++) {
    const f = r.log(70, 6200);
    const up = Math.log2(f / 70) / 6.5;
    const rise = 0.01 + 0.34 * up * r.between(0.6, 1.4);
    const t60 = (7.5 - 5 * up) * r.near(0.3);
    const s = env(tone(dur, f, 'sine', r.next()), [0, 0], [rise, 1], [dur, Math.max(1e-4, 10 ** ((-3 * (dur - rise)) / t60))]);
    place(out, s, 0, (0.13 * vel * r.between(0.4, 1)) / (1 + up * 1.6), r.between(-0.7, 0.7));
  }
  place(out, bassDrum(r, 0.6 * vel), 0, 0.5);
  return both(out, (s) => fade(s, 0, 1));
}
export function crash(r, vel = 1, t = 1.7) {
  const dur = t * 1.5;
  const out = wide(dur);
  for (const side of out) {
    const s = fall(hp(noise(r, dur), 3600, 0.6), t * 1.5);
    put(s, fall(bp(noise(r, dur), 6800, 0.8), t), 0, 0.8);
    put(side, s, 0, 0.5);
  }
  for (let i = 0; i < 40; i++) {
    const f = r.log(320, 9500);
    place(
      out,
      fall(tone(dur, f, 'sine', r.next()), t * r.between(0.5, 1.6) * (1.3 - 0.5 * Math.log10(f / 320))),
      0,
      0.045 * r.next(),
      r.between(-0.8, 0.8),
    );
  }
  return both(out, (s) => gain(fade(s, 0.001, 0.4), vel));
}
/** Prato que cresce até o corte */
export function cymbalSwell(r, dur, vel = 1) {
  const out = wide(dur + 1.2);
  for (const side of out) {
    const s = bp(noise(r, dur + 1.2), (t) => 2600 + 4200 * clamp(t / dur) ** 2, 0.45);
    put(side, env(s, [0, 0.0008], [dur * 0.5, 0.05], [dur, 1], [dur + 0.12, 0.35], [dur + 1.2, 0.001]), 0, 0.6 * vel);
  }
  return out;
}
export const hat = (r, vel = 1, t = 0.05) => gain(fall(hp(noise(r, t * 2 + 0.02), 7200), t * 1.6, 0.0006), vel * 0.6);
export function anvil(r, vel = 1, f = 1240) {
  const modes = [
    [f, 1.1, 1],
    [f * 1.007, 1, 0.7],
    [f * 2.41, 0.8, 0.8],
    [f * 2.93, 0.5, 0.5],
    [f * 4.19, 0.45, 0.6],
    [f * 5.6, 0.3, 0.5],
    [f * 7.3, 0.2, 0.35],
    [f * 0.52, 0.25, 0.5],
  ];
  const out = unit(ring(tap(0.16), 1.6, modes), 0.7);
  put(out, fall(hp(noise(r, 0.02), 3000), 0.01), 0, 0.4);
  return gain(out, vel);
}
const BELL = [
  [0.5, 0.65, 1],
  [1, 1, 0.8],
  [1.19, 0.75, 0.62],
  [1.5, 0.4, 0.42],
  [2, 0.75, 0.45],
  [2.52, 0.3, 0.26],
  [2.67, 0.28, 0.24],
  [3.01, 0.26, 0.2],
  [4.17, 0.2, 0.13],
  [5.43, 0.13, 0.09],
  [6.8, 0.09, 0.07],
];
export function bell(r, m, vel = 1, dur = 7) {
  const f = hz(m);
  const out = wide(dur);
  for (const [q, g, t] of BELL)
    for (const [beat, side] of [
      [-0.22, -0.4],
      [0.22, 0.4],
    ])
      place(out, fall(tone(dur, f * q + beat * r.near(0.5), 'sine', r.next()), t * 9, 0.002), 0, 0.12 * g, side * r.next());
  place(out, fall(bp(noise(r, 0.05), f * 5, 1.5), 0.03), 0, 0.3);
  return both(out, (s) => gain(fade(s, 0, 1), vel));
}
/** Ferro esfregado: o corpo canta porque o atrito não para */
export function bowed(r, m, dur, { vel = 1, modes = [1, 2.76, 5.4, 8.93], narrow = 0.6 } = {}) {
  const f = hz(m);
  const src = noise(r, dur + 0.6);
  const out = silence(dur + 0.6);
  const wander = drift(r, 4);
  shape(src, (t) => smooth(0, dur * 0.45, t) * (1 - smooth(dur * 0.75, dur + 0.5, t)) * (0.7 + 0.5 * wander(t)));
  modes.forEach((q, i) => {
    if (f * q < 9000)
      put(
        out,
        bp(new Float32Array(src), (t) => f * q * (1 + 0.0015 * wander(t + i * 7)), 90 / narrow),
        0,
        1 / (1 + i * 1.4),
      );
  });
  return gain(unit(out), vel);
}
export const chains = (r, dur, count, size = [0.8, 2]) => unit(M.debris(silence(dur + 0.4), r, 'link', { dur, count, size, thin: 1.2 }));

// ------------------------------------------------------------------ ar, máquina, água e baixo contínuo

/** Zumbido grave de várias serras quase iguais, com o filtro respirando */
export function drone(r, list, dur, { cut = 420, breath = 0.12, vel = 1, rise = 1.5, sink = 1.5, dirt = 1.4 } = {}) {
  const out = wide(dur);
  for (const m of list)
    for (let i = 0; i < 4; i++) {
      const wander = drift(r, 0.7);
      const tune = 2 ** ((gauss(r) * 7) / 1200);
      place(
        out,
        tone(dur, (t) => hz(m) * tune * (1 + 0.0015 * wander(t)), i % 2 ? 'saw' : 'tri', r.next()),
        0,
        0.12,
        r.between(-0.8, 0.8),
      );
    }
  const from = r.next() * 6;
  return both(out, (s) =>
    fade(
      gain(
        drive(
          lp(s, (t) => cut * (1 + 0.55 * Math.sin(t * breath * TAU + from)), 0.9),
          dirt,
        ),
        vel,
      ),
      rise,
      sink,
    ),
  );
}
export const sub = (dur, from, to, vel = 1) => fade(gain(tone(dur, D.slide(from, to, dur), 'sine'), vel), 0.01, dur * 0.7);
export function steam(r, dur, vel = 1) {
  const s = bp(noise(r, dur), (t) => 5200 - 2300 * clamp(t / dur), 0.6);
  return gain(env(s, [0, 0], [0.02, 1], [dur * 0.3, 0.5], [dur, 0.001]), vel);
}
/** Taça de vidro esfregada na borda */
export function glass(r, m, dur, vel = 1) {
  const f = hz(m);
  const out = silence(dur + 0.8);
  const wander = drift(r, 4);
  for (const [q, g] of [
    [1, 1],
    [2.02, 0.16],
    [3.01, 0.07],
    [4.6, 0.02],
  ])
    put(
      out,
      tone(dur + 0.8, (t) => f * q * (1 + 0.0025 * Math.sin(t * 4.4 * TAU) + 0.001 * wander(t)), 'sine', r.next()),
      0,
      g * 0.3,
    );
  return scored(gain(env(out, [0, 0], [dur * 0.35, 1], [dur, 0.7], [dur + 0.8, 0.001]), vel), [note(m), 0, dur]);
}
/** Lâmina de caixinha de música */
export function chime(r, m, vel = 1) {
  const f = hz(m);
  const out = ring(tap(0.3), 1.6, [
    [f, 1.5, 1],
    [f * 2.001, 0.7, 0.22],
    [f * 5.98, 0.22, 0.3],
    [f * 11.3, 0.06, 0.12],
  ]);
  put(out, fall(hp(noise(r, 0.012), 3500), 0.008), 0, 0.03);
  return scored(gain(unit(out), 0.6 * vel), [note(m), 0, 0.3]);
}
export function drop(r, m, vel = 1) {
  const f = hz(m);
  return gain(
    fall(
      tone(0.5, (t) => f * (1 + 0.09 * (1 - Math.exp(-t / 0.05))), 'sine'),
      0.34,
      0.002,
    ),
    0.5 * vel,
  );
}
/** Onda do mar: enche, quebra e volta chiando */
export function surf(r, dur, vel = 1) {
  const out = wide(dur);
  for (const side of out) {
    const s = lp(noise(r, dur), (t) => 260 + 2600 * smooth(0.1, 0.42, t / dur) * (1 - 0.7 * smooth(0.45, 1, t / dur)), 0.5);
    put(side, env(hp(s, 90), [0, 0.0001], [dur * 0.4, 1], [dur * 0.55, 0.6], [dur, 0.0001]), 0, vel);
  }
  return out;
}
/** Vento que passeia entre as pedras */
export function wind(r, dur, { f = 420, vel = 1 } = {}) {
  const out = wide(dur);
  for (const side of out) {
    const roam = drift(r, 0.5);
    const force = drift(r, 0.35);
    const s = bp(noise(r, dur), (t) => f * 2 ** (0.9 * roam(t)), 5);
    put(
      side,
      shape(s, (t) => 0.55 + 0.45 * force(t)),
      0,
      vel,
    );
  }
  return both(out, (s) => fade(s, dur * 0.12, dur * 0.12));
}
/** Coração: duas batidas surdas */
export function heart(r, vel = 1) {
  const out = silence(1.1);
  for (const [at, f, g] of [
    [0, 52, 1],
    [0.27, 44, 0.7],
  ])
    put(out, drum(r, { f, t: 0.42, vel: vel * g, dry: 0.05, shell: 0 }), at, g);
  return lp(out, 260, 0.6);
}
/** Chamado de bicho grande no fundo do mar */
export function whale(r, dur, { from = 'D3', to = 'A2', vel = 1 } = {}) {
  const [a, b] = [hz(from), hz(to)];
  const wander = drift(r, 1.6);
  const pitch = (t) =>
    a * (b / a) ** smooth(0.25, 0.8, t / dur) * (1 + 0.05 * smooth(0, 0.25, t / dur) * Math.sin((t / dur) * Math.PI) + 0.012 * wander(t));
  const s = tone(dur, pitch, 'tri');
  put(
    s,
    tone(dur, (t) => pitch(t) * 2.01, 'sine'),
    0,
    0.35,
  );
  put(
    s,
    bp(noise(r, dur), (t) => pitch(t) * 2, 12),
    0,
    0.5,
  );
  return gain(env(lp(s, 1400), [0, 0], [dur * 0.3, 1], [dur * 0.7, 0.6], [dur, 0]), vel);
}
export { high, level, takes, unit };
