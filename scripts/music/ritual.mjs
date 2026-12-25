// O estilo do Ato 1, "Ritual de guerra": cordas graves, metais, coro de homens, tambores de guerra e guitarra. Aqui estão as
// peças do arranjo; cada fase (act1.mjs) escolhe as suas e lhes dá a própria melodia, os próprios acordes e o próprio passo.
import { chordTone, figure, note, notes, phrase, voices } from './notes.mjs';
import * as O from './orchestra.mjs';
import { settle, shift } from './harmony.mjs';

/** Traz a nota para a oitava em que o instrumento fala bem */
const above = (m, floor) => {
  while (m < floor) m += 12;
  return m;
};
const S = 0.25; // semicolcheia, em tempos

// ================================================================== explorar

export const CALM = {
  low: [-30, { echo: 0.5 }],
  pad: [-27, { echo: 1.1, hp: 90 }],
  lute: [-28, { echo: 0.7 }],
  drum: [-26, { echo: 0.8 }],
  iron: [-37, { echo: 1 }],
  bell: [-31, { echo: 0.9 }],
  throat: [-34, { echo: 0.8 }],
};
export const SOLO = { solo: [-23.5, { echo: 0.75, hp: 80 }] };

/** Contrabaixos que enchem e esvaziam, um arco por compasso; de dois em dois, os violoncelos dobram em cima */
export function lowWaves(s, t, { vel = 0.5, high = 0.35 } = {}) {
  t.bass.forEach((m, b) => {
    s.play('low', O.strings(s.r, m, s.bar * 0.98, { n: 5, vel, form: 'wave', release: 0.9, body: 'bass' }), b);
    if (high && b % 2 === 0)
      s.play('low', O.strings(s.r, m + 12, s.bar * (t.bass[b + 1] === m ? 1.9 : 0.98), { n: 4, vel: high, form: 'wave', release: 0.9 }), b, 0, 0.5);
  });
}
/** Coro de boca quase fechada, em acordes que se movem o mínimo */
export function hum(s, t, { vowels = 'u', vel = 0.42, top = 57, parts = 3, form = 'wave' } = {}) {
  settle(t.chords, { top, parts }).forEach((v, b) => {
    // A última voz de cada acorde é do baixo; as outras, dos naipes acima
    const list = [null, null, null, null];
    v.forEach((m, i) => (list[4 - parts + i] = m));
    s.play('pad', O.chorus(s.r, list, s.bar * 0.94, { vowels, vel, form, release: 0.9, n: 4 }), b);
  });
}
/** Acorde quebrado num instrumento pinçado: `draw` sobre a nota mais grave, nos tempos `beats` (ou por igual no compasso) */
export function broken(
  s,
  t,
  { from = 'D3', beats, skip = [], draw = '0 1 2 3', vel = 0.5, rise = 0.12, who = 'lute', channel = 'lute', pan = 0.25 } = {},
) {
  t.chords.forEach((ch, b) => {
    if (skip.includes(b)) return;
    const list = figure(ch, chordTone(ch, note(from) - 5), draw);
    list.forEach((m, i) => {
      if (m == null) return;
      const at = beats?.[i] ?? (i * s.beats) / list.length;
      // A mão abafa as cordas na virada do compasso: o acorde velho não mancha o novo
      const dur = Math.min(2.4, (s.beats - at) * s.beat + 0.2);
      s.play(channel, O[who](s.r, m, dur, vel + rise * Math.min(i, 3)), b, at, 1, pan);
    });
  });
}
/** Acordes de cordas ou de órgão macio, no lugar do coro */
export function strungPad(s, t, { top = 60, vel = 0.4, parts = 3 } = {}) {
  settle(t.chords, { top, parts }).forEach((v, b) =>
    v.forEach((m, i) => s.play('pad', O.strings(s.r, m, s.bar * 0.97, { n: 5, vel, form: 'wave', release: 0.8, side: 0.4 - i * 0.35 }), b)),
  );
}
export function organPad(s, t, { top = 62, stops = O.SOFT, g = 1 } = {}) {
  settle(t.chords, { top }).forEach((v, b) => {
    v.forEach((m) => s.play('pad', O.organ(s.r, m, s.bar * 0.99, stops, { release: 0.25 }), b, 0, g));
    s.play('pad', O.organ(s.r, above(t.bass[b], 36), s.bar * 0.99, ['bourdon16'], { release: 0.25 }), b, 0, g);
  });
}
/** Pingos nas notas do acorde, onde caírem */
export function drips(s, t, { count = 22, from = 'D6', channel = 'iron' } = {}) {
  for (let i = 0; i < count; i++) {
    const b = s.r.int(0, s.bars - 1);
    s.play(
      channel,
      O.drop(s.r, chordTone(t.chords[b], note(from) + s.r.int(-6, 9)), s.r.between(0.3, 1)),
      b,
      s.r.between(0, s.beats - 0.5),
      1,
      s.r.between(-0.9, 0.9),
    );
  }
}
/** Coro cantando a quatro vozes, acorde a acorde, sob a melodia do soprano */
export function chorale(s, t, list, { channel = 'solo', vowels = 'a', vel = 0.55, n = 4, attack = 0.12 } = {}) {
  s.sing(channel, list, (x, dur) => {
    const b = Math.floor(x.at / s.beats + 1e-6);
    return O.chorus(s.r, voices(t.chords[b], x.m, above(t.bass[b], 40)), dur, { vowels, vel, n, attack, release: 0.35 });
  });
}
/** Tambores ao longe, quase parados */
export function farDrums(s, { f = 58, vel = 0.6, every = 1 } = {}) {
  for (let b = 0; b < s.bars; b += every) {
    s.play('drum', O.drums(s.r, { n: 2, f, vel }), b);
    s.play('drum', O.drums(s.r, { n: 1, f, vel: vel * 0.58 }), b, 0.5);
    if (b % 2) s.play('drum', O.drums(s.r, { n: 1, f: f * 1.28, vel: vel / 2 }), b, 2.75);
  }
}
/** Correntes que se mexem e ferro que canta: [compasso, tempo, elos] e [compasso, tempo, nota, segundos] */
export function rust(s, { links = [], sung = [] }) {
  for (const [b, beat, count] of links) s.play('iron', O.chains(s.r, 0.9, count), b, beat, 1, s.r.between(-0.6, 0.6));
  for (const [b, beat, m, dur] of sung) s.play('iron', O.bowed(s.r, m, dur, { modes: [1, 2.76, 5.4] }), b, beat, 0.6, s.r.between(-0.6, 0.6));
}
/** Voz de garganta que não para: [compasso em que começa, quantos dura] */
export function throat(s, list = ['D1', 'A1'], { cut = 260, dirt = 3, bars = s.bars } = {}) {
  const d = O.drone(s.r, list, bars * s.bar, { cut, dirt, rise: 2, sink: 2 });
  s.play('throat', d, 0);
}

/** Uma melodia para um instrumento só */
export const SOLOIST = {
  cello: (s, list, o) => O.soloBow(s.r, list, s.beat, { vel: 0.72, ...o }),
  violin: (s, list, o) => O.soloBow(s.r, list, s.beat, { body: 'violin', vel: 0.7, ...o }),
  voice: (s, list, o) => O.soloVoice(s.r, list, s.beat, { vel: 0.62, vowels: 'uoaou', ...o }),
};
export const solo = (s, list, who = 'cello', { pan = -0.12, g = 1, channel = 'solo', ...o } = {}) =>
  s.play(channel, SOLOIST[who](s, list, o), 0, 0, g, pan);
/** A mesma melodia por um naipe ou um pinçado, nota a nota */
export const PLAYERS = {
  horn: (s, n, dur, o) => O.brass(s.r, n.m, dur, { kind: 'horn', n: 2, vel: 0.55, form: 'firm', side: -0.2, release: 0.3, ...o }),
  trombone: (s, n, dur, o) => O.brass(s.r, n.m, dur, { n: 2, vel: 0.5, form: 'firm', side: 0.2, release: 0.25, ...o }),
  // Numa corda só: cada nota cala a anterior
  lute: (s, n, dur) => O.lute(s.r, n.m, dur + 0.12, 0.85),
  men: (s, n, dur, o) => {
    const out = O.choir(s.r, 'tenor', n.m, dur, { vowels: 'o', n: 5, vel: 0.62, side: 0.1, ...o });
    return O.pour(out, O.choir(s.r, 'bass', n.m - 12, dur, { vowels: 'o', n: 5, vel: 0.62, side: 0.3, ...o }), 0, 0.9);
  },
  strings: (s, n, dur, o) => O.strings(s.r, n.m, dur, { n: 6, vel: 0.62, attack: 0.14, release: 0.35, side: -0.1, ...o }),
  trumpet: (s, n, dur, o) => O.brass(s.r, n.m, dur, { kind: 'trumpet', n: 2, vel: 0.8, form: 'firm', side: -0.15, release: 0.2, ...o }),
  flute: (s, n, dur) => O.organ(s.r, n.m, dur, ['flute8', 'flute4'], { release: 0.2 }),
  chime: (s, n) => O.chime(s.r, n.m, 0.9),
  glass: (s, n, dur) => O.glass(s.r, n.m, dur * 1.05),
};
export const sing = (s, channel, list, who, { bar = 0, g = 1, pan = 0, legato = 0.97, ...o } = {}) =>
  s.sing(channel, list, (n, dur) => PLAYERS[who](s, n, dur, o), { bar, g, pan, legato });
export const tune = (s, list, who, o) => sing(s, 'solo', list, who, o);

// ================================================================== tensão: entra por cima da exploração

export const TENSE = {
  tick: [-23, { echo: 0.3, room: 0.25 }],
  beat: [-22, { echo: 0.4, room: 0.3 }],
  shiver: [-29, { echo: 0.7 }],
  extra: [-28, { echo: 0.5, room: 0.3 }],
};
/** Arcos curtos e baixos repetindo o baixo do acorde */
export function ticking(s, t, { draw = '0 0 0 0 0 0 0 0+', vel = 0.55, octave = 12 } = {}) {
  t.chords.forEach((ch, b) => {
    const list = figure(ch, above(t.bass[b], 36), draw);
    list.forEach((m, i) => {
      if (m == null) return;
      const at = (i * s.beats) / list.length;
      const loud = Number.isInteger(at) ? 1 : 0.62;
      for (const up of octave ? [0, octave] : [0])
        s.play(
          'tick',
          O.takes(s.r, `tique ${m + up}`, 4, () => O.strings(s.r, m + up, 0.2, { style: 'short', n: 5, vel, side: up ? 0.1 : 0.3, spread: 0.3 })),
          b,
          at,
          loud * (up ? 0.6 : 1),
        );
    });
  });
}
/** Pulso de tambor grave ('X' forte, 'x' fraco) */
export function pulse(s, pattern = 'X......x', { f = 52, sound } = {}) {
  s.drum(pattern, (c, beat, b) =>
    s.play('beat', sound ? sound(c === 'X' ? 0.8 : 0.45) : O.drums(s.r, { n: 2, f, t: 0.8, vel: c === 'X' ? 0.7 : 0.4 }), b, beat),
  );
}
/** Violinos que tremem no alto, nas notas do acorde */
export function shivering(s, t, { top = 'A5', vel = 0.5, parts = 2 } = {}) {
  settle(t.chords, { top: note(top), parts, range: 9 }).forEach((v, b) =>
    v.forEach((m) => s.play('shiver', O.strings(s.r, m, s.bar * 0.98, { style: 'tremolo', form: 'wave', n: 5, vel, release: 0.4, side: -0.35 }), b)),
  );
}

// ================================================================== lutar

export const WAR = {
  arrows: [-19.5, { echo: 0.28, room: 0.25 }],
  taiko: [-15.5, { echo: 0.34, room: 0.35 }],
  toms: [-21, { echo: 0.35, room: 0.4 }],
  sticks: [-27, { echo: 0.3, room: 0.4 }],
  boom: [-20, { echo: 0.1 }],
  brass: [-18, { echo: 0.42 }],
  horns: [-20, { echo: 0.55 }],
  men: [-18, { echo: 0.55, hp: 90 }],
  women: [-18, { echo: 0.65, hp: 120 }],
  violins: [-20.5, { echo: 0.5 }],
  guitar: [-23, { echo: 0.12, room: 0.15 }],
  organ: [-26, { echo: 0.5 }],
  metal: [-22, { echo: 0.35 }],
  bell: [-25, { echo: 0.6 }],
  extra: [-22, { echo: 0.4, room: 0.3 }],
};

/** Violoncelos correndo em semicolcheias, em duas ou três oitavas. `riff` = desenho sobre o acorde (ou um por compasso) */
export function running(s, t, riff, { from = 0, to = s.bars, high = 4, accents, g = 1, floor = 33 } = {}) {
  for (let b = from; b < to; b++) {
    const draw = Array.isArray(riff) ? riff[b % riff.length] : riff;
    const list = figure(t.chords[b], above(t.bass[b], floor), draw);
    list.forEach((m, i) => {
      if (m == null) return;
      const at = (i * s.beats) / list.length;
      const loud = g * (accents ? (accents[i] === 'X' ? 1 : 0.62) : Number.isInteger(at) ? 1 : Number.isInteger(at * 2) ? 0.76 : 0.62);
      const arrow = (up, takes, o) =>
        O.takes(s.r, `arco ${m + up}`, takes, () => O.strings(s.r, m + up, 0.2, { style: 'short', n: 5, vel: 0.85, spread: 0.3, ...o }));
      s.play('arrows', arrow(0, 4, { side: 0.35 }), b, at, loud);
      s.play('arrows', arrow(12, 4, { side: 0.1, spread: 0.35 }), b, at, loud * 0.8);
      if (b >= high) s.play('arrows', arrow(24, 3, { side: -0.4, vel: 0.7 }), b, at, loud * 0.45);
    });
  }
}
/** Tropa de tambores: `B` = pancada com o bumbo, `b` = resposta. No fim de cada quadra, a virada */
export function warDrums(s, { taiko, toms, sticks, f = 56, from = 0, to = s.bars, fills = [3, 7] }) {
  const last = (b) => fills.includes(b);
  if (taiko)
    s.drum(
      taiko,
      (c, beat, b) => {
        s.play('taiko', O.drums(s.r, { n: 4, f, t: 1, vel: c === 'B' ? 1 : 0.6 }), b, beat);
        if (c === 'B') s.play('boom', O.bassDrum(s.r, 0.9), b, beat);
      },
      { from, to, skip: (b, k) => last(b) && k > 0.6 },
    );
  if (toms)
    s.drum(toms, (_c, beat, b, i) => s.play('toms', O.drums(s.r, { n: 2, f: i % 3 ? 104 : 88, t: 0.45, vel: 0.62, dry: 0.7 }), b, beat, 0.9), {
      from,
      to,
    });
  if (sticks)
    s.drum(
      sticks,
      (c, beat, b) => s.play('sticks', O.drums(s.r, { n: 2, f: 236, t: 0.13, vel: c === 'X' ? 0.9 : 0.5, dry: 1.2, shell: 0.3 }), b, beat),
      { from, to },
    );
  for (const b of fills)
    if (b >= from && b < to)
      for (let i = 0; i < 12; i++)
        s.play(
          'toms',
          O.drums(s.r, { n: 3, f: 130 - i * 5, t: 0.5, vel: 0.6 + i * 0.035, dry: 0.7 }),
          b,
          (s.beats * 10) / 16 + i * (s.beats / 32),
          1.1,
        );
}
/** Uma batida qualquer que é a cara do lugar: `make(letra)` devolve o som */
export const mark = (s, pattern, make, { from = 0, to = s.bars, g = 1, pan = 0, channel = 'extra' } = {}) =>
  s.drum(pattern, (c, beat, b, i) => s.play(channel, make(c, i), b, beat, g, pan), { from, to });
/** Caixa: `X` forte, `x` fantasma */
export const snares = (s, pattern, { from = 0, to = s.bars, g = 1 } = {}) =>
  s.drum(pattern, (c, beat, b) => s.play('toms', O.snare(s.r, c === 'X' ? 1 : 0.35), b, beat, (c === 'X' ? 0.8 : 0.6) * g, -0.1), { from, to });

/** Trombones e tuba no baixo do acorde: uma nota longa e as pancadas `[tempo, desenho]` do fim do compasso */
export function lowBrass(
  s,
  t,
  {
    from = 0,
    to = s.bars,
    hold = 2.7,
    hits = [
      [3, '0'],
      [3.5, '0-'],
    ],
    floor = 36,
    vel = 0.95,
  } = {},
) {
  for (let b = from; b < to; b++) {
    const m = above(t.bass[b], floor);
    const ch = t.chords[b];
    if (hold) {
      s.play('brass', O.brass(s.r, m, hold * s.beat, { vel, n: 3 }), b);
      s.play('brass', O.brass(s.r, fifthOver(ch, m), hold * s.beat, { vel: vel * 0.95, n: 2 }), b, 0, 0.8);
      s.play('brass', O.brass(s.r, m < 45 ? m : m - 12, hold * s.beat, { vel: vel * 0.95, n: 2, kind: 'tuba', side: 0.1 }), b, 0, 0.9);
    }
    for (const [beat, draw] of hits) s.play('brass', O.brass(s.r, figure(ch, m, draw)[0], 1.5 * S * s.beat, { vel: vel * 0.9, n: 3 }), b, beat, 0.8);
  }
}
/** A quinta do acorde sobre o baixo (ou a nota do acorde mais perto dela) */
const fifthOver = (ch, m) => (ch.pcs.includes((m + 7) % 12) ? m + 7 : chordTone(ch, m, 2));

/** O acorde de força da guitarra: com a quinta só quando ela mora no acorde (nas inversões, a oitava) */
export const power = (ch, m) => (ch.pcs.includes((m + 7) % 12) ? [m, m + 7] : [m, m + 12]);

/** Guitarras: acorde aberto nos `X` (dura até a próxima batida) e palma na corda nos `m` */
export function riffGuitars(s, t, pattern, { from = 0, to = s.bars, floor = 38 } = {}) {
  const steps = pattern.replace(/\s/g, '');
  for (let b = from; b < to; b++) {
    const m = above(t.bass[b], floor);
    const grip = power(t.chords[b], m);
    for (let i = 0; i < steps.length; i++) {
      if (steps[i] === '.') continue;
      let long = 1;
      while (i + long < steps.length && steps[i + long] === '.') long++;
      const muted = steps[i] === 'm';
      const list = muted || grip[1] === m + 12 ? grip : [...grip, m + 12];
      const step = (s.beats / steps.length) * s.beat;
      s.play('guitar', O.guitars(s.r, list, muted ? step : step * long * 0.98, { muted }), b, (i * s.beats) / steps.length);
    }
  }
}
/** Baixo elétrico por baixo de tudo */
export const bassline = (s, t, { from = 0, to = s.bars, g = 0.55 } = {}) => {
  for (let b = from; b < to; b++) s.play('boom', O.bass(s.r, above(t.bass[b], 33), s.bar * 0.95, { dirt: 4 }), b, 0, g);
};
/** Órgão cheio: pedal no baixo e o acorde fechado */
export function fullOrgan(s, t, { from = 0, to = s.bars, top = 57, g = 0.3, stops = O.FULL } = {}) {
  const v = settle(t.chords, { top });
  for (let b = from; b < to; b++) {
    s.play('organ', O.organ(s.r, t.bass[b], s.bar * 0.98, O.PEDAL), b, 0, 0.7);
    for (const m of v[b]) s.play('organ', O.organ(s.r, m, s.bar * 0.98, stops), b, 0, g);
  }
}

/** Um instrumento só dele correndo em cima da luta: violinos, órgão ou alaúde em desenhos sobre o acorde */
export function flourish(s, t, draw, { from = 0, to = s.bars, top = 'A4', who = 'violins', g = 1, channel = 'arrows' } = {}) {
  for (let b = from; b < to; b++) {
    const list = figure(t.chords[b], chordTone(t.chords[b], note(top) - 4), Array.isArray(draw) ? draw[b % draw.length] : draw);
    const step = s.bar / list.length;
    list.forEach((m, i) => {
      if (m == null) return;
      const at = (i * s.beats) / list.length;
      const loud = g * (Number.isInteger(at) ? 1 : 0.72);
      const made = {
        violins: () => O.takes(s.r, `corre ${m}`, 4, () => O.strings(s.r, m, 0.2, { style: 'short', n: 6, vel: 0.9, side: -0.4, spread: 0.35 })),
        organ: () => O.organ(s.r, m, step * 0.94, ['principal8', 'octave4', 'super2', 'mixture'], { release: 0.05 }),
        lute: () => O.takes(s.r, `alaude ${m}`, 3, () => O.lute(s.r, m, 0.7, 0.9)),
      }[who]();
      s.play(channel, made, b, at, loud, who === 'lute' ? 0.2 : 0);
    });
  }
}
/** Um acorde fechado do órgão, com o pedal embaixo */
export function closeChord(s, t, b, channel, beat, dur, { top = 65, stops = O.TUTTI, g = 0.45 } = {}) {
  for (const m of settle(t.chords, { top })[b]) s.play(channel, O.organ(s.r, m, dur, stops), b, beat, g);
  s.play(channel, O.organ(s.r, t.bass[b], dur, O.PEDAL), b, beat, 0.9);
}
/** Homens em oitavas cantando uma melodia escrita no registro do tenor */
export const menSing = (s, list, { bar = 0, vowels = 'o', vel = 0.95 } = {}) =>
  s.sing(
    'men',
    list,
    (n, dur) => {
      const out = O.choir(s.r, 'tenor', n.m, dur, { vowels, n: 6, vel, side: 0.15, attack: 0.07, consonant: n.dur > 1 ? 'd' : null });
      return O.pour(out, O.choir(s.r, 'bass', n.m - 12, dur, { vowels, n: 6, vel, side: 0.4, attack: 0.07 }), 0, 0.9);
    },
    { bar },
  );
/** Mulheres (`choir`: soprano, alto ou nenhuma) com a melodia, e os violinos em oitavas; `up` = quanto eles sobem acima dela */
export function womenSing(s, list, { bar = 0, choir = 'soprano', up = 0 } = {}) {
  if (choir)
    s.sing('women', list, (n, dur) => O.choir(s.r, choir, n.m, dur, { vowels: 'a', n: 7, vel: 0.9, side: -0.4, attack: 0.09 }), {
      bar,
      legato: 0.97,
    });
  s.sing('violins', list, (n, dur) => O.strings(s.r, n.m + up, dur, { n: 8, vel: 0.95, side: -0.45, spread: 0.35, attack: 0.08 }), {
    bar,
    legato: 0.97,
  });
  s.sing('violins', list, (n, dur) => O.strings(s.r, n.m + up - 12, dur, { n: 6, vel: 0.9, side: -0.1, spread: 0.3, attack: 0.08 }), {
    bar,
    legato: 0.97,
    g: 0.8,
  });
}
/** Trompas com uma segunda melodia no meio da orquestra */
export const hornsSing = (s, list, { bar = 0, vel = 0.85, n = 4, channel = 'horns' } = {}) =>
  s.sing(channel, list, (x, dur) => O.brass(s.r, x.m, dur, { kind: 'horn', n, vel, form: 'firm', side: -0.35 }), { bar, legato: 0.97 });
/** O coro inteiro segurando os acordes por baixo da melodia do soprano */
export function heldChoir(s, t, { from = 4, to = s.bars, top = 69, form = 'firm', g = 1 } = {}) {
  const v = settle(t.chords, { top, range: 19 });
  for (let b = from; b < to; b++) {
    const [a, tenor] = v[b];
    s.play('women', O.choir(s.r, 'alto', a, s.bar * 0.95, { n: 6, vel: 0.85, side: -0.1, form }), b, 0, 0.8 * g);
    s.play('men', O.choir(s.r, 'tenor', tenor, s.bar * 0.95, { n: 6, vel: 0.9, side: 0.2, form }), b, 0, g);
    s.play('men', O.choir(s.r, 'bass', above(t.bass[b], 40), s.bar * 0.95, { n: 6, vel: 0.95, side: 0.42, form }), b, 0, g);
  }
}
/** Gritos do coro em bloco, nos tempos pedidos de cada compasso; `words` = as vogais, em roda */
export function shouts(s, t, beats, { from = 0, to = s.bars, top = 69, words = 'oea', g = 1, brass = true } = {}) {
  const v = settle(t.chords, { top, parts: 3, range: 19 });
  const spoken = ['d', 'k', 's'];
  for (let b = from; b < to; b++)
    beats.forEach(([beat, long, loud = 1], k) => {
      const m = above(t.bass[b], 40);
      const list = [...v[b], m];
      list.forEach((n, i) =>
        s.play(
          'men',
          O.choir(s.r, O.PARTS[i][0], n, long * s.beat, {
            shout: true,
            vowels: words[k % words.length],
            consonant: spoken[k % 3],
            n: 5,
            vel: 0.82 + 0.18 * loud,
            side: O.PARTS[i][1],
          }),
          b,
          beat,
          g * loud * (i ? 1 : 0.7),
        ),
      );
      if (brass) s.play('brass', O.brass(s.r, m, long * s.beat, { vel: 0.85 + 0.15 * loud, n: 4 }), b, beat, loud);
    });
}
/** Pratos, tantã e sino nas portas de cada quadra, e o crescendo que leva à seguinte */
export function crashes(s, { doors = [0, 4], bells = 'D3', gong = true, lead = 2, end = true } = {}) {
  for (const b of doors) {
    s.play('metal', O.crash(s.r, 1, 2.5), b);
    if (bells) s.play('bell', O.bell(s.r, bells, 1), b);
    if (b) s.play('metal', O.cymbalSwell(s.r, lead * s.beat, 0.7), b - 1, s.beats - lead);
  }
  if (gong) s.play('metal', O.tamtam(s.r, 1, 7), doors[0], 0, 0.8);
  if (end) s.play('metal', O.cymbalSwell(s.r, s.bar, 0.9), s.bars - 1);
}

export { above, notes, phrase, shift };
