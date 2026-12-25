// O estilo do Ato 2, "Réquiem": órgão de tubos, coro, cravo, cordas e sino, sempre em três tempos, como uma igreja que
// afunda. O que serve aos dois atos vem de ritual.mjs; aqui fica o que é só do mar.
import { settle } from './harmony.mjs';
import { chordTone, figure, note, notes, tied, voices } from './notes.mjs';
import * as O from './orchestra.mjs';
import { above } from './ritual.mjs';

export * from './ritual.mjs';
export { broad } from './harmony.mjs';

// ================================================================== explorar

export const CALM = {
  harp: [-25, { echo: 0.75 }],
  pad: [-29, { echo: 0.7 }],
  low: [-28, { echo: 0.5 }],
  bell: [-28, { echo: 0.8 }],
  iron: [-37, { echo: 1.3 }],
  glass: [-34, { echo: 1 }],
  sea: [-33, { echo: 0.3 }],
  drum: [-27, { echo: 0.7 }],
};
export const SOLO = { solo: [-21.5, { echo: 0.95, hp: 110 }] };

/** Harpa, cravo ou caixinha sobre o acorde (`draw`, um por compasso em roda), a partir do baixo trazido para cima de `from` */
export function harping(s, t, { draw = '0 2 3 4 3 2', from = 'G2', vel = 0.6, who = 'harp', ring = 0.6, skip = [], g = 1, channel = 'harp' } = {}) {
  const draws = [draw].flat();
  t.chords.forEach((ch, b) => {
    if (skip.includes(b)) return;
    const list = figure(ch, above(t.bass[b], note(from)), draws[b % draws.length]);
    list.forEach((m, i) => {
      if (m == null) return;
      const at = (i * s.beats) / list.length;
      const loud = vel + (i ? 0 : 0.2) + 0.08 * Math.sin(i);
      const sound = who === 'chime' ? O.chime(s.r, m, loud) : O[who](s.r, m, Math.min(2.8, (s.beats - at) * s.beat + ring), loud);
      s.play(channel, sound, b, at, g, -0.35 + (0.7 * i) / list.length);
    });
  });
}
/** Taças de vidro: a nota de cima de cada acorde, cantando longe */
export function glassy(s, t, { top = 'D6', every = 1, beat = 1, vel = 1 } = {}) {
  settle(t.chords, { top: note(top), parts: 1, range: 4 }).forEach(([m], b) => {
    if (b % every === 0) s.play('glass', O.glass(s.r, m, (s.beats - beat) * s.beat, vel), b, beat, 1, s.r.between(-0.6, 0.6));
  });
}
/** Ondas que chegam e voltam */
export function waves(s, { every = 2, vel = 1 } = {}) {
  for (let b = 0; b < s.bars; b += every) s.play('sea', O.surf(s.r, s.bar * every * 1.2, vel * s.r.near(0.2)), b, s.r.between(0, 0.6));
}
/** Sinos: [compasso, tempo, nota, força] */
export function bells(s, list) {
  for (const [b, beat, m, v] of list) s.play('bell', O.bell(s.r, m, v), b, beat);
}

/** A nota do acorde número `k` a partir de uma altura escrita */
export const toneOf = (ch, from, k = 0) => chordTone(ch, note(from), k);

// ================================================================== lutar

export const WAR = {
  keys: [-20, { echo: 0.3, room: 0.3 }],
  runs: [-19.5, { echo: 0.32, room: 0.25 }],
  low: [-18.5, { echo: 0.25, room: 0.25 }],
  strokes: [-20, { echo: 0.35, room: 0.25 }],
  organ: [-20.5, { echo: 0.5 }],
  violins: [-18.5, { echo: 0.55 }],
  women: [-17.5, { echo: 0.65, hp: 120 }],
  men: [-18.5, { echo: 0.62, hp: 90 }],
  horns: [-20, { echo: 0.55 }],
  brass: [-19, { echo: 0.45 }],
  timpani: [-18, { echo: 0.35, room: 0.2 }],
  drums: [-19.5, { echo: 0.3, room: 0.35 }],
  bell: [-23, { echo: 0.6 }],
  metal: [-23, { echo: 0.35 }],
  extra: [-23, { echo: 0.45, room: 0.3 }],
};

/** Os mesmos acordes duas vezes seguidas */
export const again = (t) => ({ ...t, chords: [...t.chords, ...t.chords], bass: [...t.bass, ...t.bass] });
/** Cada acorde valendo por dois compassos: o passo da exploração, com a luta correndo o dobro */
export const spread = (t) => ({ ...t, chords: t.chords.flatMap((c) => [c, c]), bass: t.bass.flatMap((m) => [m, m]) });

const FALL = ['0 -1 -2 -1 -2 -3 -2 -3 -4 -3 -2 -1', '-4 -3 -2 -3 -2 -1 -2 -1 0 -1 -2 -3'];
/**
 * Cravo e violinos em cascatas pelas notas do acorde. `top` = a nota mais alta de cada compasso, em roda; de `high` em diante
 * tudo sobe uma oitava e os violinos dobram
 */
export function cascade(s, t, { draw = FALL, top = 'D5', from = 0, to = s.bars, high = 8, keys = 1, bows = 0.7 } = {}) {
  const draws = [draw].flat();
  const tops = notes(top);
  for (let b = from; b < to; b++) {
    const ch = t.chords[b];
    const up = b >= high;
    const list = figure(ch, chordTone(ch, tops[b % tops.length] + (up ? 12 : 0) - 2), draws[b % draws.length]);
    list.forEach((m, i) => {
      if (m == null) return;
      const at = (i * s.beats) / list.length;
      const loud = Math.abs(at - Math.round(at)) < 1e-6 ? 1 : 0.72;
      const bow = (n, o) =>
        O.takes(s.r, `corre ${n}${o.side}`, 4, () => O.strings(s.r, n, 0.2, { style: 'short', n: 6, vel: 0.9, spread: 0.35, ...o }));
      if (keys)
        s.play(
          'keys',
          O.takes(s.r, `cravo ${m}`, 3, () => O.harpsichord(s.r, m, 0.42)),
          b,
          at,
          loud * keys,
          0.25,
        );
      if (bows) s.play('runs', bow(m, { side: -0.4 }), b, at, loud * (up ? 1 : bows));
      if (bows && up) s.play('runs', bow(m - 12, { side: -0.1 }), b, at, loud * 0.7);
    });
  }
}
/** O chão: contrabaixos, violoncelos uma oitava acima e a mão esquerda do cravo. No desenho, `o` = a oitava do baixo */
export function ground(s, t, { draw = '0 o 0 o 0 o', from = 0, to = s.bars, floor = 33, keys = 0.6 } = {}) {
  const draws = [draw].flat();
  for (let b = from; b < to; b++) {
    const root = above(t.bass[b], floor);
    const list = draws[b % draws.length].split(' ').map((k) => (k === 'o' ? root + 12 : figure(t.chords[b], root, k)[0]));
    list.forEach((m, i) => {
      if (m == null) return;
      const at = (i * s.beats) / list.length;
      const strong = Number.isInteger(at);
      const bow = (n, o) => O.takes(s.r, `chao ${n}`, 4, () => O.strings(s.r, n, 0.2, { style: 'short', n: 7, vel: 0.95, spread: 0.25, ...o }));
      s.play('low', bow(m, { side: 0.4 }), b, at, strong ? 1 : 0.7);
      s.play('low', bow(m + 12, { side: 0.25, n: 6 }), b, at, strong ? 0.8 : 0.55);
      if (keys)
        s.play(
          'keys',
          O.takes(s.r, `cravo ${m + (m < 36 ? 12 : 0)}`, 3, () => O.harpsichord(s.r, m + (m < 36 ? 12 : 0), 0.42)),
          b,
          at,
          keys,
          0.35,
        );
    });
  }
}
/** Acordes curtos das cordas: `X` forte, `x` fraco */
export function strokes(s, t, pattern = 'X...x...x...', { top = 'D5', from = 0, to = s.bars, g = 1 } = {}) {
  const v = settle(t.chords, { top: note(top), parts: 3, range: 16 });
  s.drum(
    pattern,
    (c, beat, b) =>
      v[b].forEach((m) =>
        s.play(
          'strokes',
          O.takes(s.r, `golpe ${m}`, 3, () => O.strings(s.r, m, 0.3, { style: 'short', n: 6, vel: 0.95, spread: 0.6 })),
          b,
          beat,
          (c === 'X' ? 1 : 0.55) * g,
        ),
      ),
    { from, to },
  );
}
/** Órgão: o pedal segura o compasso e o acorde bate e solta; de `full` em diante, com os registros abertos */
export function pipes(s, t, { from = 0, to = s.bars, full = 8, top = 'D5', hold = 1.9, g = 1 } = {}) {
  const v = settle(t.chords, { top: note(top), parts: 3, range: 14 });
  for (let b = from; b < to; b++) {
    const open = b >= full;
    s.play('organ', O.organ(s.r, t.bass[b], s.bar * 0.97, open ? O.PEDAL : ['bourdon16', 'principal8']), b);
    for (const m of v[b]) s.play('organ', O.organ(s.r, m, hold * s.beat, open ? O.FULL : ['principal8', 'octave4']), b, 0, (open ? 0.5 : 0.4) * g);
  }
}
/**
 * Duas vozes que se cruzam, uma nota por compasso: cada uma segura a sua enquanto a outra desce. Cordas ou, com `choir`,
 * sopranos e contraltos por cima delas
 */
export function chain(s, high, low, { bar = 0, choir = false } = {}) {
  for (const [text, side, part, loud] of [
    [high, -0.45, 'soprano', 1],
    [low, -0.1, 'alto', 0.95],
  ])
    for (const n of tied(notes(text))) {
      const dur = n.dur * s.bar;
      s.play(
        'violins',
        O.strings(s.r, n.m, dur * 0.98, { n: 8, vel: 0.92, side, spread: 0.35, attack: 0.1, release: 0.2 }),
        bar + n.at,
        0,
        loud * (choir ? 0.8 : 1),
      );
      if (choir)
        s.play(
          'women',
          O.choir(s.r, part, n.m, dur * 0.97, { vowels: n.dur > 1 ? 'ao' : 'a', n: 7, vel: 0.92, side, attack: 0.08, consonant: 'd' }),
          bar + n.at,
          0,
          loud,
        );
    }
}
/** Tenores e baixos por baixo das duas vozes da corrente, com uma sílaba por compasso */
export function under(s, t, high, { bar = 8 } = {}) {
  notes(high).forEach((m, i) => {
    const [, , tenor] = voices(t.chords[bar + i], m > 76 ? m - 12 : m, 0);
    const sing = (part, n, side, count) => O.choir(s.r, part, n, s.bar * 0.96, { vowels: 'a', n: count, vel: 0.95, side, consonant: 'd' });
    s.play('men', sing('tenor', tenor, 0.2, 6), bar + i, 0, 0.9);
    s.play('men', sing('bass', above(t.bass[bar + i], 38), 0.45, 7), bar + i);
  });
}
/** Tímpanos em Ré ou Lá, o que couber no acorde: `X` forte, `x` fraco */
export function kettles(s, t, pattern, { from = 0, to = s.bars, g = 1 } = {}) {
  const tuned = notes('D2 A2');
  s.drum(
    pattern,
    (c, beat, b) => {
      const ch = t.chords[b];
      const fits = tuned.filter((m) => ch.pcs.includes(m % 12));
      const m = fits.length ? fits[c === 'x' ? fits.length - 1 : 0] : chordTone(ch, tuned[0]);
      s.play('timpani', O.timpani(s.r, m, c === 'X' ? 1 : 0.6), b, beat, g);
    },
    { from, to },
  );
}
/** Tambor (`B` grave, `b` médio) e caixa (`X` forte, `x` fantasma) */
export function drumming(s, { big, snare, from = 0, to = s.bars, g = 1 } = {}) {
  if (big)
    s.drum(
      big,
      (c, beat, b) =>
        s.play('drums', c === 'B' ? O.drums(s.r, { n: 3, f: 60, t: 0.8, vel: 1 }) : O.drums(s.r, { n: 2, f: 84, t: 0.5, vel: 0.6 }), b, beat, g),
      { from, to },
    );
  if (snare) s.drum(snare, (c, beat, b) => s.play('drums', O.snare(s.r, c === 'X' ? 0.9 : 0.32), b, beat, 0.8 * g, 0.1), { from, to });
}
/** Pratos e sino nas portas de cada metade, e o crescendo que leva à seguinte */
export function doors(s, { at = [0, 8], bell = 'D3', gong = false } = {}) {
  for (const b of at) {
    s.play('metal', O.crash(s.r, 1, 2), b);
    if (bell) s.play('bell', O.bell(s.r, bell, 1), b);
    if (b) s.play('metal', O.cymbalSwell(s.r, s.bar, 0.8), b - 1);
  }
  if (gong) s.play('metal', O.tamtam(s.r, 1, 6), at[0], 0, 0.8);
  s.play('metal', O.cymbalSwell(s.r, s.bar, 0.8), s.bars - 1);
}
/** Metais graves segurando o baixo do acorde */
export function lowBrass(s, t, { from = 8, to = s.bars, vel = 0.9, floor = 38 } = {}) {
  for (let b = from; b < to; b++) {
    const m = above(t.bass[b], floor);
    s.play('brass', O.brass(s.r, m, s.bar * 0.92, { vel, n: 3 }), b);
    s.play('brass', O.brass(s.r, m < 45 ? m : m - 12, s.bar * 0.92, { vel, n: 2, kind: 'tuba', side: 0.1 }), b, 0, 0.9);
  }
}

/** Valsa: o baixo no um, o acorde no dois e no três */
export function waltz(s, t, { top = 'A4', who = 'harp', vel = 0.5, channel = 'harp' } = {}) {
  settle(t.chords, { top: note(top), parts: 3 }).forEach((v, b) => {
    s.play(channel, O[who](s.r, above(t.bass[b], 36), s.bar * 0.9, vel + 0.25), b, 0, 1, -0.3);
    for (const beat of [1, 2])
      v.forEach((m, i) => s.play(channel, O[who](s.r, m, s.beat * 0.8, vel * (beat === 1 ? 1 : 0.8)), b, beat + i * 0.012, 1, 0.1 + i * 0.15));
  });
}
/** Escada sem fim: o baixo sobe a oitava inteira enquanto a mesma linha, uma oitava abaixo, acende para tomar o lugar dele */
export function stairs(s, t, { vel = 0.55 } = {}) {
  t.bass.forEach((m, b) => {
    const k = b / t.bass.length;
    for (const [n, loud] of [
      [m, 1 - k],
      [m - 12, k],
    ])
      if (loud) s.play('low', O.strings(s.r, n, s.bar * 0.98, { n: 5, vel, form: 'wave', release: 0.9 }), b, 0, loud);
  });
}
