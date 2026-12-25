// As músicas dos dois chefes. Cada uma tem três movimentos, um para cada forma (guerreiro, corpo original, fantasma), em dois
// trechos que se revezam; `intro` abre a luta, `break` é o tombo entre uma forma e outra e `end` é a morte.
import { settle, shift, slice } from './harmony.mjs';
import { figure, note, notes, voices } from './notes.mjs';
import * as O from './orchestra.mjs';
import * as Q from './requiem.mjs';
import * as R from './ritual.mjs';

const SEATS = [0.45, 0.2, -0.15, -0.45]; // do baixo ao soprano
const NAMES = ['bass', 'tenor', 'alto', 'soprano'];

// ================================================================== A Abominação: o ritual que o usuário aprovou

const RITE = {
  ...R.WAR,
  open: [-14, { echo: 0.55 }],
  taiko: [-14, { echo: 0.3, room: 0.4 }],
  toms: [-20.5, { echo: 0.3, room: 0.4 }],
  arrows: [-18.5, { echo: 0.28, room: 0.25 }],
  brass: [-16, { echo: 0.45 }],
  men: [-16, { echo: 0.5, room: 0.2, hp: 90 }],
  women: [-16.5, { echo: 0.65, hp: 110 }],
  violins: [-20, { echo: 0.5 }],
  guitar: [-20.5, { echo: 0.1, room: 0.15 }],
  organ: [-21.5, { echo: 0.5 }],
  bell: [-23, { echo: 0.5, room: 0.3 }],
  metal: [-20.5, { echo: 0.35 }],
  boom: [-18.5, { echo: 0.1 }],
  whisper: [-30, { echo: 1 }],
};
/** O riff do guerreiro, em semitons sobre o Ré, e onde ele acentua */
const RIFF = [0, 0, 1, 0, 3, 0, 1, 0, 0, 0, 1, 0, 6, 5, 3, 1];
const STEPS = [0, 3, 6, 8, 11, 14];

/** Violoncelos e violinos em duas oitavas: um semitom por passo de `line` */
function saws(s, b, base, line, accents = STEPS) {
  line.forEach((up, i) => {
    if (up == null) return;
    for (const [octave, side] of [
      [0, 0.3],
      [12, -0.3],
    ]) {
      const m = base + up + octave;
      const bow = O.takes(s.r, `serra ${m}`, 4, () => O.strings(s.r, m, 0.2, { style: 'short', n: 5, vel: 0.9, side, spread: 0.32 }));
      s.play('arrows', bow, b, i / 4, (accents.includes(i) ? 1 : 0.62) * (octave ? 0.85 : 1));
    }
  });
}
/** A tropa do chefe: tambores, tímpanos, caixa e bigorna */
function horde(
  s,
  { taiko = 'B.bbB.bbB.bbBbBb', toms = '.xx..x.x.xx.xxxx', kettle = 'X.....x.X.....x.', back = '....X.......X...', from = 0, to = s.bars } = {},
) {
  const range = { from, to };
  s.drum(taiko, (c, beat, b) => s.play('taiko', O.drums(s.r, { n: 4, f: 58, t: 0.8, vel: c === 'B' ? 1 : 0.5 }), b, beat), range);
  s.drum(kettle, (c, beat, b) => s.play('taiko', O.timpani(s.r, c === 'X' ? 'D2' : 'A2', 0.9), b, beat, 0.8), range);
  s.drum('X.......X.......', (_c, beat, b) => s.play('boom', O.bassDrum(s.r, 1), b, beat), range);
  s.drum(toms, (_c, beat, b) => s.play('toms', O.drums(s.r, { n: 2, f: 112, t: 0.35, vel: 0.65, dry: 0.8 }), b, beat, 0.8), range);
  s.drum(
    back,
    (_c, beat, b) => {
      s.play('toms', O.snare(s.r, 1), b, beat);
      s.play(
        'bell',
        O.takes(s.r, 'bigorna do chefe', 3, () => O.anvil(s.r, 1, 1180 * s.r.near(0.03))),
        b,
        beat,
        1,
        0.3,
      );
    },
    range,
  );
}
/** O coro grita e os metais batem nos acentos; `list` = as quatro vozes do acorde, do baixo ao soprano */
function chant(s, b, list, bass, { steps = STEPS, choir = true, grip = [bass, bass + 7] } = {}) {
  steps.forEach((i, k) => {
    const strong = k === 0 || k === 3;
    const dur = ((k % 3 === 2 ? 1.6 : 2.4) / 4) * s.beat;
    const at = i / 4;
    if (choir)
      list.forEach((m, v) =>
        s.play(
          'men',
          O.choir(s.r, NAMES[v], m, dur, {
            shout: true,
            vowels: 'oea'[k % 3],
            consonant: 'dks'[k % 3],
            n: 5,
            vel: strong ? 1 : 0.82,
            side: SEATS[v],
          }),
          b,
          at,
          v === 3 ? 0.7 : 1,
        ),
      );
    s.play('brass', O.brass(s.r, bass, dur, { vel: strong ? 1 : 0.85, n: 4 }), b, at, strong ? 1 : 0.8);
    s.play('brass', O.brass(s.r, list[1], dur, { vel: strong ? 1 : 0.85, n: 3, side: 0 }), b, at, 0.75);
    s.play('guitar', O.guitars(s.r, grip, dur, { muted: !strong }), b, at);
  });
}
/** O chão de cada compasso: baixo elétrico e o pedal do órgão */
function floor(s, t, { from = 0, to = s.bars } = {}) {
  for (let b = from; b < to; b++) {
    s.play('boom', O.bass(s.r, R.above(t.bass[b], 33), s.bar * 0.96, { dirt: 5 }), b, 0, 0.5);
    s.play('organ', O.organ(s.r, t.bass[b], s.bar * 0.98, O.PEDAL), b, 0, 0.9);
  }
}
/** Coral pesado: coro, órgão e metais segurando o acorde inteiro */
function monument(s, t, { from = 0, to = s.bars, top = 65, stops = O.FULL, g = 0.4 } = {}) {
  const v = settle(t.chords, { top, parts: 3, range: 16 });
  for (let b = from; b < to; b++) {
    const low = R.above(t.bass[b], 36);
    const long = s.bar * 0.95;
    [low, ...[...v[b]].reverse()].forEach((m, i) => {
      s.play('organ', O.organ(s.r, m, s.bar * 0.98, stops), b, 0, g);
      if (i < 3) s.play('men', O.choir(s.r, NAMES[i], m, long, { vowels: 'a', n: 6, vel: 0.95, side: SEATS[i] }), b, 0, 0.85);
    });
    s.play('brass', O.brass(s.r, low, long, { vel: 1, n: 4 }), b);
    s.play('brass', O.brass(s.r, low < 45 ? low : low - 12, long, { vel: 1, n: 2, kind: 'tuba', side: 0.1 }), b);
    s.play('brass', O.brass(s.r, v[b][2], long, { vel: 0.9, n: 3, side: 0 }), b, 0, 0.7);
  }
}
/** Sopranos com a melodia, e os violinos nela e uma oitava acima */
function crown(s, list, { bar = 0, choir = 1.15 } = {}) {
  if (choir)
    s.sing('women', list, (n, dur) => O.choir(s.r, 'soprano', n.m, dur, { vowels: 'a', n: 7, vel: 0.95, side: -0.4, attack: 0.08 }), {
      bar,
      legato: 0.97,
      g: choir,
    });
  s.sing('violins', list, (n, dur) => O.strings(s.r, n.m, dur, { n: 8, vel: 1, side: -0.4, spread: 0.4, attack: 0.07 }), { bar, legato: 0.97 });
  s.sing('violins', list, (n, dur) => O.strings(s.r, n.m + 12, dur, { n: 6, vel: 0.9, side: -0.5, spread: 0.3, attack: 0.07 }), {
    bar,
    legato: 0.97,
    g: 0.5,
  });
}
const gates = (s, at, bell = 'D3') => {
  for (const b of at) {
    s.play('metal', O.crash(s.r, 1, 2.2), b);
    s.play('bell', O.bell(s.r, bell, 0.6), b, 0, 0.5);
  }
  s.play('metal', O.cymbalSwell(s.r, s.bar, 0.8), s.bars - 1);
};
/** A pancada que abre tudo: metais num acorde torto, tantã, tambores e um gemido do coro */
function slam(s, { list = ['D1', 'D2', 'A2', 'Eb3'], moan = [null, null, 'Eb3', 'D2'], vowels = 'ou', dur = 1.7 } = {}) {
  list.forEach((m, i) =>
    s.play(
      'open',
      O.brass(s.r, m, dur, { kind: i ? 'trombone' : 'tuba', n: 4, vel: 1, release: 0.7, side: 0, spread: 0.7 }),
      0,
      0,
      i === 3 ? 0.6 : 1,
    ),
  );
  s.play('open', O.tamtam(s.r, 1, 6), 0, 0, 0.7);
  s.play('open', O.drums(s.r, { n: 5, f: 46, t: 1.5, vel: 1 }), 0, 0, 1.2);
  s.play('open', O.chorus(s.r, moan, dur - 0.2, { vowels, vel: 0.95, release: 0.8, n: 6 }), 0, 0, 1.4);
}

const FIGHT = { loud: -11, kbps: 96 };
const abomination = {
  bpm: 96,
  shape: FIGHT,
  shapes: { intro: { bars: 1, tail: 5 }, break: { bars: 2, tail: 4, loud: -13 }, end: { bars: 3, tail: 5 }, m3a: { bpm: 104 }, m3b: { bpm: 104 } },
  sheets: {
    m1a: {
      chords: 'Dm Dm Eb/D Eb/D | Dm Dm Eb/D C#dim7/D',
      bass: 'D2 D2 D2 D2 | D2 D2 D2 D2',
      songs: ['.:4 | .:4 | Bb4:2 G4:1 Bb4:1 | Eb5:4 | A4:2 D5:2 | F5:3 D5:1 | Bb4:1 Eb5:1 G5:2 | E5:3 C#5:1'],
    },
    // O tema da campanha volta, marchando
    m1b: {
      chords: 'Dm Bb Gm A | Dm C Eb A7',
      bass: 'D2 Bb1 G1 A1 | D2 C2 Eb2 A1',
      songs: ['A4:2 Bb4:1 A4:1 | G4:2 F4:2 | G4:1 A4:1 Bb4:1 C#5:1 | D5:2 C#5:2 | D5:2 E5:1 F5:1 | E5:2 C5:2 | Eb5:2 D5:1 Bb4:1 | C#5:3 E5:1'],
    },
    m2a: {
      chords: 'Dm Dm/C Bm7b5 Bb | Gm Em7b5/G A A7',
      bass: 'D2 C2 B1 Bb1 | G2 G2 A1 A1',
      songs: ['A4:2 D5:2 | D5:2 F5:2 | F5:3 D5:1 | D5:2 Bb4:1 D5:1 | G5:2 D5:2 | E5:2 D5:2 | C#5:2 E5:2 | G5:2 E5:2'],
    },
    m2b: {
      chords: 'Bb F/A Gm Dm/F | Eb Bb/D C#dim7 A7',
      bass: 'Bb1 A1 G1 F2 | Eb2 D2 C#2 A1',
      songs: ['F5:2 D5:2 | C5:2 F5:2 | G5:1 F5:1 D5:2 | D5:2 A4:2 | Bb4:2 Eb5:2 | F5:2 D5:2 | E5:1 G5:1 Bb5:2 | A5:2 G5:1 E5:1'],
    },
    m3a: {
      chords: 'Dm Dm Eb/D Eb/D | Bb/D Gm C#dim7 A7',
      bass: 'D2 D2 D2 D2 | D2 G1 C#2 A1',
      songs: ['A5:3 Bb5:1 | A5:2 F5:2 | G5:3 Bb5:1 | Eb5:4 | F5:2 D5:2 | G5:2 Bb5:2 | E5:2 G5:2 | C#5:4'],
    },
    m3b: {
      chords: 'Dm C Bb A | Gm Dm/F Eb A7',
      bass: 'D2 C2 Bb1 A1 | G1 F2 Eb2 A1',
      songs: ['F5:2 A5:2 | G5:2 E5:2 | F5:2 D5:2 | E5:2 C#5:2 | D5:1 G5:1 Bb5:2 | A5:2 F5:2 | G5:1 Bb5:1 G5:1 Eb5:1 | E5:2 C#5:1 E5:1'],
    },
  },
  intro(s) {
    s.channels(RITE);
    slam(s);
    for (const pan of [-0.4, 0.5]) s.play('whisper', O.whispers(s.r, s.bar + 0.4), 0, pan > 0 ? 0.3 : 0, 1, pan);
    s.play('metal', O.cymbalSwell(s.r, s.beat * 2, 0.8), 0, 2);
  },
  // O guerreiro: gritos e o riff
  m1a(s, t) {
    s.channels(RITE);
    const v = settle(t.chords, { top: 69, parts: 3, range: 14 });
    for (let b = 0; b < 8; b++) {
      saws(s, b, t.bass[b], b % 4 === 3 ? RIFF.map((x, i) => (i > 11 ? [8, 6, 5, 3][i - 12] : x)) : RIFF);
      chant(s, b, [t.bass[b] + 12, ...[...v[b]].reverse()], t.bass[b]);
    }
    horde(s);
    floor(s, t);
    crown(s, t.songs[0], { choir: 1 });
    gates(s, [0, 4]);
  },
  m1b(s, t) {
    s.channels(RITE);
    R.running(s, t, '0 0 0+ 0 1 0 0+ 0 0 0 1 0 2 1 0+ 0-', { high: 0, floor: 38, accents: 'X..X..X.X..X..X.' });
    horde(s, { taiko: 'B.b.B.b.B.b.BbBb', toms: '..xx..xx..xx.xxx', back: '....X.......X..x' });
    floor(s, t);
    for (let b = 0; b < 8; b++) {
      const low = R.above(t.bass[b], 38);
      chant(s, b, voices(t.chords[b], 'A4', low).reverse(), low, {
        steps: b % 4 === 3 ? STEPS : [0, 3, 6, 8],
        choir: b % 4 === 3,
        grip: R.power(t.chords[b], low),
      });
    }
    R.sing(s, 'brass', t.songs[0], 'trumpet', { vel: 0.95, n: 4 });
    R.sing(s, 'brass', shift(t.songs[0], -12), 'horn', { vel: 1, n: 4 });
    R.menSing(s, shift(slice(t.songs[0], 4, 0, 4), -12));
    R.heldChoir(s, t, { top: 67, g: 0.9 });
    crown(s, slice(t.songs[0], 4, 4, 8), { bar: 4 });
    gates(s, [0, 4]);
  },
  // O corpo original: o coral que esmaga
  m2a(s, t) {
    s.channels(RITE);
    for (let b = 0; b < 8; b++) {
      const base = R.above(t.bass[b], 36);
      saws(
        s,
        b,
        base,
        figure(t.chords[b], base, '0 1 2 3 2 1 0 1 2 3 2 1 0 1 2 3').map((m) => m - base),
      );
      chant(s, b, [base, base + 12], base, { choir: false, grip: R.power(t.chords[b], base) });
    }
    horde(s, { taiko: 'B..bB.bbB..bB.bb' });
    floor(s, t);
    monument(s, t);
    crown(s, t.songs[0]);
    gates(s, [0, 4]);
    s.play('open', O.tamtam(s.r, 1, 6), 0, 0, 0.6);
  },
  m2b(s, t) {
    s.channels(RITE);
    for (let b = 0; b < 8; b++) {
      const base = R.above(t.bass[b], 36);
      saws(
        s,
        b,
        base,
        figure(t.chords[b], base, b % 2 ? '0 0 0 1 0 0 0 2 0 0 0 1 2 3 2 1' : '0 0 0 1 0 0 0 2 0 0 0 3 0 0 0 2').map((m) => m - base),
        [0, 4, 8, 12],
      );
      chant(s, b, [base, base + 12], base, { steps: [0, 4, 8, 10, 12], choir: false, grip: R.power(t.chords[b], base) });
    }
    // Passo de bicho grande: o peso cai inteiro no um e no três
    horde(s, { taiko: 'B...b.bbB...b.bb', toms: '......xx......xx', kettle: 'X...X...X.x.X.x.', back: '........X.......' });
    floor(s, t);
    monument(s, t, { top: 67, stops: O.TUTTI, g: 0.36 });
    crown(s, t.songs[0]);
    R.sing(s, 'brass', R.phrase('D4:4 | C4:4 | Bb3:2 D4:2 | A3:4 | G3:4 | F3:2 Bb3:2 | E3:2 G3:2 | C#4:4', 4), 'horn', { vel: 1, n: 5, side: -0.35 });
    gates(s, [0, 4]);
  },
  // O fantasma: agudo, sem chão nos primeiros compassos; depois o ritual inteiro em volta dele
  m3a(s, t) {
    s.channels({ ...RITE, whisper: [-25, { echo: 1 }], arrows: [-17.5, { echo: 0.4, room: 0.2 }], extra: [-24, { echo: 0.9 }] });
    R.flourish(s, t, ['0 1 2 1 0 1 2 1 0 1 2 3 2 1 0 -1', '3 2 1 2 1 0 1 0 -1 0 1 0 1 2 1 0'], { top: 'A5' });
    R.flourish(s, t, '0 -1 -2 -1 0 -1 -2 -1 0 -1 -2 -1 0 1 0 -1', { from: 4, top: 'A4', g: 0.8 });
    for (let b = 0; b < 8; b += 2) s.play('whisper', O.whispers(s.r, s.bar * 1.8), b, 0, 1, b % 4 ? 0.6 : -0.6);
    s.drum('X...X...', (_c, beat, b) => s.play('taiko', O.heart(s.r, 1), b, beat, 1.3), { to: 4 });
    s.drum('....x.......x.x.', (_c, beat, b) => s.play('toms', O.drums(s.r, { n: 2, f: 150, t: 0.2, vel: 0.6, dry: 1 }), b, beat), { to: 4 });
    settle(t.chords, { top: note('D5'), parts: 3, range: 14 }).forEach((v, b) => {
      for (const m of v)
        s.play('violins', O.strings(s.r, m, s.bar * 0.97, { style: 'tremolo', n: 6, vel: 0.95, side: 0.2, attack: 0.05, release: 0.12 }), b);
      if (b < 4)
        for (const m of v)
          s.play(
            'women',
            O.choir(s.r, 'alto', m - 12 < 55 ? m : m - 12, s.bar * 0.95, { vowels: 'uo', n: 5, vel: 0.75, side: -0.1, form: 'wave' }),
            b,
            0,
            0.8,
          );
      s.play('extra', O.glass(s.r, v[0] + 12, s.bar * 0.9), b, 0, 1, b % 2 ? 0.4 : -0.4);
    });
    crown(s, t.songs[0], { choir: 1 });
    R.running(s, t, '0 0 0 0+ 0 0 1 0+ 0 0 0 0- 0 0+ 1 0+', { from: 4, high: 8, floor: 36 });
    horde(s, { from: 4, taiko: 'B.b.B.bbB.b.BbBb' });
    floor(s, t, { from: 4 });
    R.lowBrass(s, t, { from: 4, hold: 3.6, hits: [] });
    gates(s, [0, 4], 'D4');
  },
  m3b(s, t) {
    s.channels({ ...RITE, whisper: [-27, { echo: 1 }] });
    const v = settle(t.chords, { top: 69, parts: 3, range: 14 });
    R.flourish(s, t, ['3 2 1 0 3 2 1 0 3 2 1 0 2 1 0 -1', '0 1 2 3 0 1 2 3 0 1 2 3 4 3 2 1'], { top: 'D5' });
    for (let b = 0; b < 8; b++) {
      const base = R.above(t.bass[b], 36);
      saws(
        s,
        b,
        base,
        figure(t.chords[b], base, '0 0 1 0 0 2 0 0 3 0 0 2 0 1 0 2').map((m) => m - base),
        [0, 3, 6, 9, 12, 14],
      );
      chant(s, b, [base, ...[...v[b]].reverse()], base, { steps: [0, 3, 6, 9, 12, 14], grip: R.power(t.chords[b], base) });
      if (b % 2 === 0) s.play('whisper', O.whispers(s.r, s.bar * 1.6), b, 0, 1, b % 4 ? 0.6 : -0.6);
    }
    horde(s, { taiko: 'B..B..B..B..BbBb', toms: '.xx.xx.xx.xx.xxx' });
    floor(s, t);
    v.forEach((list, b) => list.forEach((m) => s.play('organ', O.organ(s.r, m, s.bar * 0.98, O.TUTTI), b, 0, 0.3)));
    crown(s, t.songs[0]);
    gates(s, [0, 4]);
  },
  break(s) {
    s.channels({ ...RITE, throat: [-24, { echo: 0.8 }] });
    slam(s, { list: ['D1', 'D2', 'G#2', 'Eb3'], moan: [null, 'G#3', 'Eb3', 'D2'], vowels: 'au', dur: 1.3 });
    s.play('throat', O.drone(s.r, ['D1', 'Eb1', 'A1'], s.length + 2, { cut: 240, dirt: 3, rise: 0.4, sink: 3 }), 0);
    for (const [b, beat, pan] of [
      [0, 2, -0.6],
      [1, 0, 0.6],
      [1, 2, 0],
    ])
      s.play('whisper', O.whispers(s.r, 2), b, beat, 1, pan);
    s.drum('X...X...', (_c, beat, b) => s.play('boom', O.heart(s.r, 1), b, beat, 0.8 - b * 0.2), { from: 1 });
  },
  // A pancada final, e o que sobra dela: um acorde maior, longe
  end(s) {
    s.channels({ ...RITE, violins: [-24, { echo: 1 }], horns: [-24, { echo: 0.9 }] });
    slam(s, { list: ['D1', 'D2', 'A2', 'D3'], moan: ['D5', 'A4', 'D4', 'D3'], vowels: 'a', dur: 1.8 });
    s.play('metal', O.crash(s.r, 1, 3), 0);
    s.play('open', O.bell(s.r, 'D3', 1, 6), 0, 0, 0.7);
    for (const m of notes('D3 A3 D4 F#4 A4')) s.play('violins', O.strings(s.r, m, s.bar * 1.8, { n: 6, vel: 0.6, form: 'wave', release: 1.4 }), 1);
    s.sing(
      'horns',
      R.phrase('.:1 A3:1 D4:1 E4:1 | F#4:4', 4),
      (n, dur) => O.brass(s.r, n.m, dur, { kind: 'horn', n: 3, vel: 0.6, form: 'firm', release: 0.6 }),
      { bar: 1 },
    );
    s.play('bell', O.bell(s.r, 'A3', 0.7), 2);
  },
};

// ================================================================== A Mãe das Marés: o órgão despenca e o coral desce

const TIDE = {
  ...Q.WAR,
  toccata: [-14.5, { echo: 0.5 }],
  organ: [-16, { echo: 0.5 }],
  runs: [-20, { echo: 0.35, room: 0.2 }],
  women: [-15.5, { echo: 0.62, hp: 110 }],
  men: [-16, { echo: 0.62, hp: 90 }],
  shiver: [-20.5, { echo: 0.4 }],
  low: [-18, { echo: 0.25, room: 0.25 }],
  timpani: [-16, { echo: 0.35, room: 0.2 }],
  drums: [-16.5, { echo: 0.3, room: 0.35 }],
  brass: [-18.5, { echo: 0.45 }],
  bell: [-21, { echo: 0.6 }],
  metal: [-21, { echo: 0.35 }],
  guitar: [-23, { echo: 0.12, room: 0.15 }],
  violins: [-19, { echo: 0.55 }],
  sea: [-25, { echo: 0.8 }],
};
const HIGH = ['principal8', 'octave4', 'super2', 'mixture'];

/** Órgão e violinos correndo juntos, a partir da nota de cima de cada compasso */
function torrent(
  s,
  t,
  tops,
  {
    from = 0,
    to = s.bars,
    up = [7, 12],
    half = 8,
    organ = 0.55,
    draws = ['0 -1 -2 -1 -2 -3 -2 -3 -4 -3 -2 -1', '-4 -3 -2 -3 -2 -1 -2 -1 0 -1 -2 -3'],
  } = {},
) {
  for (let b = from; b < to; b++) {
    const ch = t.chords[b];
    let start = tops[b % tops.length] + (b < half ? up[0] : up[1]);
    while (!ch.pcs.includes(start % 12)) start--;
    figure(ch, start, draws[b % draws.length]).forEach((m, i) => {
      if (m == null) return;
      const loud = i % 4 ? 0.75 : 1;
      s.play(
        'runs',
        O.takes(s.r, `corre ${m}-0.4`, 4, () => O.strings(s.r, m, 0.2, { style: 'short', n: 6, vel: 0.9, side: -0.4, spread: 0.35 })),
        b,
        i / 4,
        loud,
      );
      if (organ) s.play('toccata', O.organ(s.r, m, (s.beat / 4) * 0.92, HIGH, { release: 0.05 }), b, i / 4, loud * organ);
    });
  }
}
/** Um acorde por compasso, com tudo: coro a quatro vozes, órgão aberto, arcos que tremem, metais e guitarra */
function cathedral(s, t, tops, { from = 0, to = s.bars, vowels = 'a', stops = O.TUTTI } = {}) {
  for (let b = from; b < to; b++) {
    const bass = t.bass[b];
    const v = voices(t.chords[b], tops[b % tops.length], bass);
    if (v[2] > 67) v[2] -= 12; // o tenor não sobe com o soprano
    v.forEach((m, i) => {
      const part = NAMES[3 - i];
      s.play(
        i < 2 ? 'women' : 'men',
        O.choir(s.r, part, m, s.bar * 0.96, { vowels, n: 7, vel: 0.95, side: SEATS[3 - i], attack: 0.06, consonant: 'd' }),
        b,
        0,
        i ? 0.95 : 1.05,
      );
      s.play('organ', O.organ(s.r, m, s.bar * 0.98, i === 3 ? O.PEDAL : stops), b, 0, i === 3 ? 0.9 : 0.42);
      if (i < 3)
        s.play(
          'shiver',
          O.strings(s.r, m, s.bar * 0.97, { style: 'tremolo', n: 6, vel: 0.95, side: [-0.4, 0, 0.3][i], attack: 0.05, release: 0.12 }),
          b,
        );
    });
    s.play('organ', O.organ(s.r, bass - 12, s.bar * 0.98, ['principal16', 'bombarde16']), b, 0, 0.6);
    s.play('brass', O.brass(s.r, bass, s.bar * 0.94, { vel: 1, n: 4 }), b);
    s.play('brass', O.brass(s.r, v[2], s.bar * 0.94, { vel: 0.9, n: 3, side: 0 }), b, 0, 0.7);
    s.play('guitar', O.guitars(s.r, R.power(t.chords[b], bass), s.bar * 0.96), b);
  }
}
/** Baixo em colcheias, em duas oitavas */
function undertow(s, t, { from = 0, to = s.bars, draw = 'XxXxXx' } = {}) {
  s.drum(
    draw,
    (c, beat, b) => {
      for (const m of [t.bass[b], t.bass[b] - 12])
        s.play(
          'low',
          O.takes(s.r, `chao ${m}`, 4, () => O.strings(s.r, m, 0.2, { style: 'short', n: 7, vel: 0.95, side: 0.4, spread: 0.25 })),
          b,
          beat,
          c === 'X' ? 1 : 0.7,
        );
    },
    { from, to },
  );
}
function surge(s, t, { from = 0, to = s.bars, big = 'X...........', back = '....X...X...', toms = '..x...xx..xx', kettle = 'X.......x.x.' } = {}) {
  const range = { from, to };
  s.drum(
    big,
    (_c, beat, b) => {
      s.play('drums', O.drums(s.r, { n: 4, f: 56, t: 1, vel: 1 }), b, beat);
      s.play('drums', O.bassDrum(s.r, 1), b, beat, 0.7);
    },
    range,
  );
  s.drum(back, (c, beat, b) => s.play('drums', O.snare(s.r, c === 'X' ? 1 : 0.4), b, beat, 0.8, 0.1), range);
  s.drum(toms, (_c, beat, b) => s.play('drums', O.drums(s.r, { n: 2, f: 92, t: 0.4, vel: 0.6, dry: 0.7 }), b, beat, 0.8), range);
  Q.kettles(s, t, kettle, range);
}
const tolls = (s, at, bell = 'D3') => {
  for (const b of at) {
    s.play('metal', O.crash(s.r, 1, 2.2), b);
    s.play('bell', O.bell(s.r, bell, 1), b);
  }
  s.play('metal', O.cymbalSwell(s.r, s.bar, 0.8), s.bars - 1);
};
const topsOf = (text) => notes(text.replaceAll('|', ' '));

const tidemother = {
  beats: 3,
  place: 'drowned',
  bpm: 134,
  shape: { ...FIGHT, bars: 16 },
  shapes: { intro: { bars: 2, tail: 5 }, break: { bars: 3, tail: 4.5, loud: -13 }, end: { bars: 6, tail: 5 }, m3a: { bpm: 144 }, m3b: { bpm: 144 } },
  sheets: {
    m1a: {
      chords: 'Dm Dm/C G/B Gm/Bb | Dm/A G#dim7 A A7/G | F C/E Eb Bb/D | Asus4 A7 Dm/A A7',
      bass: 'D3 C3 B2 Bb2 | A2 G#2 A2 G2 | F2 E2 Eb2 D2 | A2 A2 A2 A2',
    },
    m1b: {
      chords: 'Bb F/A Gm Dm/F | Gm Dm/F Em7b5 A | Dm Gm/Bb F/A C | Dm A/C# Dm A7',
      bass: 'Bb2 A2 G2 F2 | G2 F2 E2 A2 | D3 Bb2 A2 C3 | D3 C#3 D3 A2',
    },
    // O canto do cais, na voz de quem o cantava primeiro
    m2a: {
      chords: 'Dm Dm Gm/D Gm/D | A7/C# A7/C# Dm Dm | Bb Bb F/A F/A | Gm Gm A A7',
      bass: 'D3 D3 D3 D3 | C#3 C#3 D3 D3 | Bb2 Bb2 A2 A2 | G2 G2 A2 A2',
      songs: [
        'A4:3 | -:1 Bb4:2 | A4:2 G4:1 | -:3 | G4:2 F4:1 | -:1 E4:2 | F4:3 | -:1 A4:2 | D5:3 | -:1 C5:1 Bb4:1 | C5:2 A4:1 | -:3 | Bb4:2 A4:1 | -:1 G4:2 | A4:3 | -:3',
      ],
    },
    m2b: {
      chords: 'Gm Gm Dm/F Dm/F | Eb Eb Bb/D Bb/D | C#dim7 C#dim7 Dm Dm | G#dim7 G#dim7 A A7',
      bass: 'G2 G2 F2 F2 | Eb2 Eb2 D2 D2 | C#3 C#3 D3 D3 | G#2 G#2 A2 A2',
      songs: [
        'D5:3 | -:1 G5:2 | F5:3 | -:1 D5:2 | Eb5:2 G5:1 | -:1 Bb5:2 | F5:3 | -:1 D5:2 | E5:2 G5:1 | -:1 Bb5:2 | A5:3 | -:1 F5:2 | F5:2 D5:1 | -:1 B4:2 | C#5:3 | -:1 E5:2',
      ],
    },
    m3a: {
      chords: 'Dm A/C# Dm/C G/B | Gm/Bb Dm/A G#dim7 A7 | Dm A/C# Dm/C G/B | Gm/Bb Dm/A G#dim7 A7',
      bass: 'D3 C#3 C3 B2 | Bb2 A2 G#2 A2 | D3 C#3 C3 B2 | Bb2 A2 G#2 A2',
      songs: ['D5:2 F5:1 | E5:2 C#5:1 | D5:1 A5:2 | G5:2 B4:1 | D5:2 Bb5:1 | A5:2 F5:1 | D5:1 B4:1 F5:1 | E5:3'],
    },
    m3b: {
      chords: 'Dm Bb/D Em7b5 C/E | F Dm/F Gm A | Bb G/B Am/C A/C# | Dm Eb G#dim7 A7',
      bass: 'D2 D2 E2 E2 | F2 F2 G2 A2 | Bb2 B2 C3 C#3 | D3 Eb3 G#2 A2',
    },
  },
  intro(s) {
    s.channels(TIDE);
    const fall = notes('Bb5 G5 E5 C#5 Bb4 G4 E4 C#4 Bb3 G3 E3 C#3');
    let q = 0;
    for (let g = 0; g < 9; g++)
      for (const d of [0, 1, 2, 1]) {
        const m = fall[Math.min(11, g + d)];
        const at = q++ / 6;
        s.play('toccata', O.organ(s.r, m, (s.beat / 6) * 0.95, [...HIGH, 'trumpet8'], { release: 0.05 }), 0, at, 0.8);
        if (g > 3) s.play('toccata', O.organ(s.r, m + 12, (s.beat / 6) * 0.95, ['principal8', 'octave4', 'super2'], { release: 0.05 }), 0, at, 0.5);
      }
    s.play('toccata', O.organ(s.r, 'D2', s.bar * 0.98, O.PEDAL), 1, 0, 1.2);
    s.play('toccata', O.organ(s.r, 'D1', s.bar * 0.98, ['principal16', 'principal8', 'bombarde16']), 1, 0, 0.8);
    s.play(
      'timpani',
      O.roll(s.r, (v) => O.timpani(s.r, 'D2', v, 0.7), s.bar, 0.15, 1, 18),
      1,
      0,
      0.7,
    );
    s.play('metal', O.cymbalSwell(s.r, s.bar, 0.9), 1);
    s.play('bell', O.bell(s.r, 'D3', 1), 0);
  },
  // O guerreiro: o coral que o usuário aprovou, com o baixo descendo de meio em meio tom
  m1a(s, t) {
    const tops = topsOf('D5 D5 D5 D5 | F5 F5 E5 E5 | F5 G5 G5 F5 | D5 C#5 F5 E5');
    s.channels(TIDE);
    torrent(s, t, tops);
    cathedral(s, t, tops);
    undertow(s, t);
    surge(s, t);
    tolls(s, [0, 8]);
  },
  m1b(s, t) {
    const tops = topsOf('D5 C5 Bb4 A4 | Bb4 A4 G4 A4 | A5 Bb5 A5 G5 | F5 E5 F5 E5');
    s.channels(TIDE);
    torrent(s, t, tops, { up: [12, 0], draws: ['0 -1 -2 0 -1 -2 0 -1 -2 0 -1 -2', '-2 -1 0 -1 -2 -3 -2 -1 0 -1 -2 -3'] });
    cathedral(s, t, tops);
    R.sing(
      s,
      'brass',
      R.phrase(
        'D4:2 D4:1 | C4:3 | Bb3:2 Bb3:1 | A3:3 | Bb3:2 Bb3:1 | A3:3 | G3:2 Bb3:1 | C#4:3 | A4:2 A4:1 | Bb4:3 | A4:2 A4:1 | G4:3 | F4:2 F4:1 | E4:3 | F4:1 E4:1 D4:1 | C#4:3',
        3,
      ),
      'trumpet',
      { vel: 0.95, n: 4 },
    );
    undertow(s, t, { draw: 'XxxXxx' });
    surge(s, t, { big: 'X.....X.....', back: '....X...X.xx', toms: '..xx....xx..' });
    tolls(s, [0, 8]);
    for (const b of [2, 4, 6, 10, 12, 14]) s.play('bell', O.bell(s.r, b % 4 ? 'A3' : 'D4', 0.6), b);
  },
  // O corpo original: o mesmo mar, na largura inteira
  m2a(s, t) {
    s.channels(TIDE);
    lament(s, t);
  },
  m2b(s, t) {
    s.channels(TIDE);
    lament(s, t, { rise: true });
  },
  // O fantasma: uma voz sozinha e os violinos que não param; o coro chega depois
  m3a(s, t) {
    const tops = topsOf('D5 E5 F5 G5 | G5 F5 F5 E5');
    s.channels({
      ...TIDE,
      toccata: [-24, { echo: 0.5 }],
      runs: [-17, { echo: 0.4, room: 0.2 }],
      keys: [-20, { echo: 0.3, room: 0.3 }],
      solo: [-15.5, { echo: 0.9, hp: 200 }],
      glass: [-26, { echo: 1 }],
    });
    torrent(s, t, tops, { up: [7, 7], organ: 0.5 });
    Q.ground(s, t, { draw: '0 1 2 o 2 1', to: 8, keys: 0.9 });
    s.play('solo', O.soloVoice(s.r, t.songs[0], s.beat, { vowels: 'aoaeoa', vel: 0.85 }), 0);
    settle(t.chords, { top: note('A5'), parts: 1, range: 4 }).forEach(
      ([m], b) => b < 8 && s.play('glass', O.glass(s.r, m, s.bar), b, 0, 1, b % 2 ? 0.5 : -0.5),
    );
    surge(s, t, { to: 8, big: 'X...........', back: '........x.xx', toms: '............', kettle: 'X.......x...' });
    cathedral(s, t, tops, { from: 8 });
    s.play('violins', O.soloBow(s.r, shift(t.songs[0], 12), s.beat, { body: 'violin', vel: 0.9 }), 8);
    s.sing('violins', t.songs[0], (n, dur) => O.strings(s.r, n.m, dur, { n: 8, vel: 1, side: -0.4, spread: 0.4, attack: 0.06 }), { bar: 8 });
    undertow(s, t, { from: 8 });
    surge(s, t, { from: 8 });
    tolls(s, [0, 8], 'D4');
  },
  m3b(s, t) {
    const tops = topsOf('F5 F5 G5 G5 | A5 A5 Bb5 A5 | F5 G5 A5 A5 | A5 Bb5 B5 A5');
    s.channels(TIDE);
    // Tudo sobe, compasso a compasso, até não haver mais para onde
    torrent(s, t, tops, { up: [5, 5], draws: ['-4 -3 -2 -3 -2 -1 -2 -1 0 -1 -2 -1', '0 -1 -2 0 -1 -2 0 -1 -2 0 -1 -2'] });
    cathedral(s, t, tops);
    undertow(s, { ...t, bass: t.bass.map((m) => R.above(m, 45)) }, { draw: 'XXXXXX' });
    surge(s, t, { to: 8, big: 'X.....X.....', back: '....X...X...', toms: '..x...xx..xx' });
    surge(s, t, { from: 8, big: 'X...X...X...', back: 'x.xxX.xxX.xx', toms: '..xx..xx..xx', kettle: 'X...x...x.x.' });
    tolls(s, [0, 8, 12]);
  },
  break(s) {
    s.channels({ ...TIDE, sea: [-21, { echo: 1.1 }] });
    for (const [m, g] of [
      ['D2', 1],
      ['Eb2', 0.6],
      ['D1', 0.8],
    ])
      s.play('organ', O.organ(s.r, m, s.bar * 1.2, ['principal16', 'principal8', 'bombarde16'], { release: 0.9 }), 0, 0, g);
    s.play('women', O.chorus(s.r, ['Eb5', 'B4', 'G#4', 'D3'], s.bar * 0.8, { vowels: 'au', vel: 0.95, attack: 0.04, release: 1.2, n: 6 }), 0);
    s.play('drums', O.drums(s.r, { n: 5, f: 50, t: 1.4, vel: 1 }), 0);
    s.play('metal', O.tamtam(s.r, 1, 6), 0);
    s.play('bell', O.bell(s.r, 'D2', 1), 0);
    s.play('sea', O.whale(s.r, s.bar * 2.4, { from: 'D3', to: 'G2' }), 0, 2);
  },
  // O último acorde, e o mar que clareia: a terça vira maior e a harpa sobe
  end(s) {
    s.channels({ ...TIDE, harp: [-23, { echo: 0.9 }], violins: [-24, { echo: 1 }] });
    ['D5', 'A4', 'F4', 'D3'].forEach((m, i) => {
      s.play(
        i < 2 ? 'women' : 'men',
        O.choir(s.r, NAMES[3 - i], m, 2.4, { vowels: 'a', n: 8, vel: 1, side: SEATS[3 - i], attack: 0.05, release: 0.5, consonant: 'd' }),
        0,
      );
      s.play('organ', O.organ(s.r, m, 2.5, i === 3 ? O.PEDAL : O.TUTTI, { release: 0.3 }), 0, 0, i === 3 ? 1 : 0.45);
    });
    for (const m of ['D2', 'A2', 'D3']) s.play('brass', O.brass(s.r, m, 2.2, { vel: 1, n: 4, release: 0.4 }), 0);
    s.play(
      'timpani',
      O.roll(s.r, (v) => O.timpani(s.r, 'D2', 1 - 0.9 * v, 0.8), 2.2, 0, 1, 17),
      0,
      0,
      0.8,
    );
    s.play('drums', O.drums(s.r, { n: 5, f: 50, t: 1.4, vel: 1 }), 0);
    s.play('metal', O.crash(s.r, 1, 2.8), 0);
    s.play('bell', O.bell(s.r, 'D3', 1.2, 6), 0);
    notes('D3 A3 D4 F#4 A4 D5 F#5 A5 D6').forEach((m, i) => s.play('harp', O.harp(s.r, m, 3.4, 0.7), 2, 0.6 + i * 0.4, 1, -0.4 + i * 0.1));
    for (const m of notes('D3 A3 F#4 A4 D5'))
      s.play('violins', O.strings(s.r, m, s.bar * 3.2, { n: 6, vel: 0.6, form: 'wave', release: 1.4 }), 2, 0.5);
    s.play('bell', O.bell(s.r, 'D4', 0.7), 4);
  },
};
/** O lamento: a melodia larga por cima, o órgão aberto e as ondas batendo no um */
function lament(s, t, { rise = false } = {}) {
  const [song] = t.songs;
  torrent(s, t, notes('A4'), { up: [0, 5], organ: 0.35, draws: ['0 -1 -2 -3 -2 -1 0 -1 -2 -3 -2 -1', '-3 -2 -1 0 -1 -2 -3 -2 -1 0 -1 -2'] });
  const v = settle(t.chords, { top: note('F4'), parts: 3, range: 14 });
  for (let b = 0; b < s.bars; b += 2) {
    const long = s.bar * 1.95;
    const bass = t.bass[b];
    v[b].forEach((m, i) => {
      s.play('organ', O.organ(s.r, m, long, O.FULL), b, 0, 0.42);
      s.play(
        i ? 'men' : 'women',
        O.choir(s.r, i ? 'tenor' : 'alto', m, long, { vowels: 'ao', n: 6, vel: 0.92, side: [-0.1, 0.1, 0.3][i], attack: 0.1 }),
        b,
        0,
        0.8,
      );
      s.play('shiver', O.strings(s.r, m, long, { style: 'tremolo', n: 6, vel: 0.95, side: [-0.3, 0, 0.3][i], attack: 0.06, release: 0.2 }), b);
    });
    s.play('men', O.choir(s.r, 'bass', bass, long, { vowels: 'ao', n: 7, vel: 0.95, side: 0.45, attack: 0.08 }), b);
    s.play('organ', O.organ(s.r, bass, long, O.PEDAL), b, 0, 0.9);
    s.play('organ', O.organ(s.r, bass - 12, long, ['principal16', 'bombarde16']), b, 0, 0.6);
    s.play('brass', O.brass(s.r, bass, long, { vel: 1, n: 4 }), b);
    s.play('brass', O.brass(s.r, bass - 12, long, { vel: 1, n: 2, kind: 'tuba', side: 0.1 }), b, 0, 0.9);
    s.play('guitar', O.guitars(s.r, R.power(t.chords[b], bass), long), b);
  }
  undertow(s, t);
  // Passo largo: a pancada só no um, e a resposta no compasso seguinte
  surge(s, t, { big: 'X...........', back: '............', toms: '......x...xx', kettle: rise ? 'X...x...x.x.' : 'X.......x...' });
  for (let b = 1; b < s.bars; b += 2) s.play('drums', O.snare(s.r, 1), b, 0, 0.8, 0.1);
  s.sing('women', song, (n, dur) => O.choir(s.r, 'soprano', n.m, dur, { vowels: 'a', n: 8, vel: 1, side: -0.4, attack: 0.08 }), {
    legato: 0.97,
    g: 1.1,
  });
  s.sing('violins', song, (n, dur) => O.strings(s.r, n.m, dur, { n: 8, vel: 1, side: -0.4, spread: 0.4, attack: 0.08 }), { legato: 0.97 });
  s.sing('violins', song, (n, dur) => O.strings(s.r, n.m + 12, dur, { n: 7, vel: 0.95, side: -0.5, spread: 0.3, attack: 0.08 }), {
    legato: 0.97,
    g: 0.7,
  });
  s.sing('brass', song, (n, dur) => O.brass(s.r, n.m, dur, { kind: 'trumpet', n: 3, vel: 0.85, form: 'firm', side: -0.15 }), {
    legato: 0.97,
    g: 0.8,
  });
  s.play('sea', O.whale(s.r, s.bar * 3, { from: 'A3', to: 'D3' }), 0, 0, 1, -0.4);
  tolls(s, [0, 8]);
  for (const b of [4, 12]) s.play('bell', O.bell(s.r, 'A2', 0.8), b);
}

export const BOSSES = { abomination, tidemother };
