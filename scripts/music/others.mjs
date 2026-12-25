// O que toca fora das fases: a tela do título, o epílogo (os dois em dois trechos que se revezam) e as frases curtas de cada
// ato. As frases são escritas em Ré; o jogo as leva para o tom da fase.
import { shift, slice } from './harmony.mjs';
import { notes, phrase } from './notes.mjs';
import * as O from './orchestra.mjs';
import * as Q from './requiem.mjs';
import * as R from './ritual.mjs';

const NAMES = ['soprano', 'alto', 'tenor', 'bass'];
/** Um acorde do coro inteiro, do soprano ao baixo */
const amen = (s, channel, list, bar, beat, dur, options = {}) =>
  s.play(channel, O.chorus(s.r, notes(list), dur, { vowels: 'a', n: 6, vel: 0.95, attack: 0.07, release: 0.5, ...options }), bar, beat);

export const OTHERS = {
  // O tema da campanha: um violoncelo no escuro, depois a catedral toda
  title: {
    bpm: 66,
    shape: { loud: -13, kbps: 80 },
    sheets: {
      a: {
        chords: 'Dm Dm Bb A | Gm Dm/F Eb A',
        bass: 'D2 D2 Bb1 A1 | G1 F2 Eb2 A1',
        songs: ['A3:3 Bb3:1 | A3:2 G3:1 F3:1 | D4:2 C4:1 Bb3:1 | C#4:2 E4:1 A3:1 | Bb3:2 D4:1 Bb3:1 | A3:2 D4:1 F4:1 | G4:2 F4:1 Eb4:1 | E4:2 C#4:2'],
      },
      b: {
        chords: 'Dm Bb Gm A | Dm C Eb A7',
        bass: 'D2 Bb1 G1 A1 | D2 C2 Eb2 A1',
        songs: ['A3:2 Bb3:1 A3:1 | G3:2 F3:2 | G3:1 A3:1 Bb3:1 C#4:1 | D4:2 C#4:2 | D4:2 E4:1 F4:1 | E4:2 C4:2 | Eb4:2 D4:1 Bb3:1 | C#4:3 .:1'],
      },
    },
    a(s, t) {
      const [song] = t.songs;
      s.channels({ ...R.CALM, ...R.SOLO, solo: [-19.5, { echo: 0.8, hp: 70 }], horns: [-22, { echo: 0.8 }], rise: [-20, { echo: 0.6 }] });
      R.throat(s);
      R.lowWaves(s, t, { vel: 0.5 });
      R.hum(s, t);
      R.farDrums(s, { f: 48, vel: 0.65, every: 2 });
      R.rust(s, {
        links: [
          [1, 2.4, 6],
          [5, 1.2, 8],
        ],
        sung: [
          [2, 1, 'D5', 3.6],
          [6, 0.5, 'Bb4', 3.4],
        ],
      });
      for (const [b, m, v] of [
        [0, 'D3', 1],
        [4, 'A2', 0.8],
      ])
        s.play('bell', O.bell(s.r, m, v), b);
      R.solo(s, slice(song, 4, 0, 4));
      s.sing(
        'horns',
        slice(song, 4, 4, 8),
        (n, dur) => O.brass(s.r, n.m, dur, { kind: 'horn', n: 3, vel: 0.6, form: 'firm', side: -0.2, release: 0.3 }),
        { bar: 4 },
      );
      // O último compasso cresce até a porta abrir
      s.play('rise', O.cymbalSwell(s.r, s.bar, 0.9), 7);
      s.play(
        'rise',
        O.roll(s.r, (v) => O.timpani(s.r, 'A2', v, 0.7), s.bar * 0.97, 0.08, 1, 17),
        7,
      );
      for (const m of notes('A2 E3 A3 C#4'))
        s.play('rise', O.strings(s.r, m, s.bar * 0.97, { style: 'tremolo', form: 'swell', vel: 0.9, release: 0.08 }), 7, 0, 0.8);
    },
    b(s, t) {
      const [song] = t.songs;
      s.channels(R.WAR);
      R.warDrums(s, { taiko: 'B.......B.b.....', toms: '............x.xx' });
      R.mark(s, 'X.......x.......', (c) => O.timpani(s.r, 'D2', c === 'X' ? 1 : 0.6), { channel: 'taiko' });
      R.running(s, t, '0 . 0 . 1 . 0 . 2 . 1 . 0 . 0- .', { high: 4 });
      R.lowBrass(s, t, { hold: 3.6, hits: [] });
      R.fullOrgan(s, t);
      R.bassline(s, t);
      R.menSing(s, slice(song, 4, 0, 4));
      R.sing(s, 'horns', slice(song, 4, 0, 4), 'horn', { n: 4, vel: 0.85 });
      R.womenSing(s, shift(slice(song, 4, 4, 8), 12), { bar: 4 });
      R.heldChoir(s, t);
      R.crashes(s, { end: false });
    },
  },

  // O mar em paz: o tema dos dois atos, enfim em tom maior
  epilogue: {
    bpm: 76,
    beats: 3,
    place: 'drowned',
    shape: { bars: 16, loud: -13.5, kbps: 80 },
    sheets: {
      a: {
        major: true,
        chords: 'D G/D A7/C# D | Bm F#m/A G A | D G/D A7/C# D | Bm G A7 D',
        bass: 'D2 D2 C#2 D2 | B1 A1 G1 A1 | D2 D2 C#2 D2 | B1 G1 A1 D2',
        songs: [
          'A4:2 B4:1 | B4:1 A4:1 G4:1 | G4:1 F#4:1 E4:1 | F#4:3 | D5:2 C#5:.5 B4:.5 | C#5:1 A4:2 | B4:1 A4:1 G4:1 | A4:3 | A4:2 B4:1 | D5:1 B4:1 G4:1 | E4:1 G4:1 C#5:1 | D5:3 | F#5:2 E5:.5 D5:.5 | D5:1 B4:1 G4:1 | A4:1 C#5:1 E5:1 | D5:3',
        ],
      },
      b: {
        major: true,
        chords: 'G A/G F#m Bm | Em A7 D D | G A/G F#m Bm | Em G A7 D',
        bass: 'G1 G1 F#2 B1 | E2 A1 D2 D2 | G1 G1 F#2 B1 | E2 G1 A1 D2',
        songs: [
          'B4:1 D5:1 G5:1 | E5:2 C#5:1 | A4:1 C#5:1 F#5:1 | D5:3 | G5:2 F#5:.5 E5:.5 | E5:1 C#5:1 A4:1 | F#5:2 E5:1 | D5:3 | B4:1 D5:1 G5:1 | A5:2 E5:1 | F#5:1 E5:1 C#5:1 | D5:2 B4:1 | G5:2 F#5:.5 E5:.5 | D5:1 G5:1 B5:1 | A5:2 C#5:1 | D5:3',
        ],
      },
    },
    a(s, t) {
      const [song] = t.songs;
      s.channels({ ...Q.CALM, solo: [-20, { echo: 0.9, hp: 100 }], violins: [-22, { echo: 0.8 }], sea: [-31, { echo: 0.3 }] });
      Q.waves(s, { every: 4 });
      Q.harping(s, t);
      Q.organPad(s, t, { top: 57 });
      Q.lowWaves(s, t, { high: 0 });
      Q.glassy(s, t, { every: 2 });
      Q.tune(s, shift(slice(song, 3, 0, 8), -12), 'horn', { n: 3 });
      Q.solo(
        s,
        slice(song, 3, 8, 16).map((n) => ({ ...n, at: n.at + 24 })),
        'voice',
        { vowels: 'uoaoa', pan: 0 },
      );
      s.sing('violins', slice(song, 3, 8, 16), (n, dur) => O.strings(s.r, n.m, dur, { n: 6, vel: 0.6, attack: 0.16, side: -0.3 }), {
        bar: 8,
        legato: 0.98,
      });
      Q.bells(s, [
        [0, 0, 'D4', 0.8],
        [8, 0, 'D4', 0.6],
        [12, 0, 'B3', 0.5],
      ]);
    },
    b(s, t) {
      const [song] = t.songs;
      s.channels({ ...Q.WAR, keys: [-23, { echo: 0.5 }], harp: [-23, { echo: 0.6 }] });
      Q.harping(s, t, { draw: '0 1 2 3 2 1 2 3 4 3 2 1', from: 'D3' });
      Q.ground(s, t, { draw: '0 . . 0 2 .', keys: 0 });
      Q.pipes(s, t, { hold: 2.9 });
      Q.kettles(s, t, 'X...........', { to: 8 });
      Q.kettles(s, t, 'X.......x.x.', { from: 8 });
      Q.womenSing(s, slice(song, 3, 0, 8), { choir: null });
      Q.sing(s, 'horns', shift(slice(song, 3, 0, 8), -12), 'horn', { n: 4, vel: 0.8 });
      Q.womenSing(s, slice(song, 3, 8, 16), { bar: 8 });
      Q.sing(s, 'brass', slice(song, 3, 8, 16), 'trumpet', { bar: 8 });
      Q.heldChoir(s, t, { from: 4, top: 66 });
      Q.lowBrass(s, t, { vel: 0.8 });
      s.play('metal', O.crash(s.r, 1, 2.4), 0);
      s.play('metal', O.cymbalSwell(s.r, s.bar, 0.8), 7);
      s.play('metal', O.crash(s.r, 1, 2.4), 8);
      Q.bells(s, [
        [0, 0, 'D4', 1],
        [8, 0, 'D4', 1],
        [15, 0, 'D3', 1],
      ]);
    },
  },

  // As frases curtas do Ato 1
  signs1: {
    bpm: 96,
    shape: { bars: 1, loud: -13, kbps: 80 },
    shapes: { secret: { loud: -15.5, tail: 3.2 }, clear: { bars: 2, bpm: 84, loud: -12.5, tail: 3.6 }, death: { bpm: 60, loud: -14, tail: 3.6 } },
    secret(s) {
      s.channels({ lute: [-18, { echo: 0.8 }], pad: [-22, { echo: 1 }], glass: [-24, { echo: 1 }], bell: [-24, { echo: 1 }] });
      notes('D4 F4 A4 E5').forEach((m, i) => s.play('lute', O.lute(s.r, m, 2, 0.75), 0, i * 0.5, 1, -0.3 + i * 0.2));
      s.play('pad', O.chorus(s.r, [null, ...notes('A4 F4 D3')], 2.2, { vowels: 'uo', vel: 0.5, form: 'swell', n: 4, release: 0.8 }), 0);
      s.play('glass', O.glass(s.r, 'A5', 2.2), 0, 1.5, 1, 0.3);
      s.play('bell', O.bell(s.r, 'D5', 0.8, 5), 0, 2);
    },
    weapon(s) {
      s.channels({
        brass: [-14, { echo: 0.5 }],
        men: [-17, { echo: 0.6, hp: 90 }],
        taiko: [-17, { echo: 0.4, room: 0.3 }],
        metal: [-21, { echo: 0.4 }],
        bell: [-24, { echo: 0.6 }],
      });
      for (const [beat, dur, low, top] of [
        [0, 0.9, 'Bb2 F3', 'Bb3 D4 F4'],
        [1, 0.9, 'C3 G3', 'C4 E4 G4'],
        [2, 2.4, 'D2 D3 A3', 'D4 F#4 A4'],
      ]) {
        const long = dur * s.beat;
        for (const m of notes(low)) s.play('brass', O.brass(s.r, m, long, { n: 3, vel: 0.95 }), 0, beat);
        for (const m of notes(top))
          s.play('brass', O.brass(s.r, m, long, { kind: 'trumpet', n: 2, vel: 0.85, form: 'firm', side: -0.2 }), 0, beat, 0.8);
        amen(s, 'men', `${top.split(' ').reverse().join(' ')} ${low.split(' ').at(-2)}`, 0, beat, long);
        s.play('taiko', O.drums(s.r, { n: 4, f: 56, t: 1, vel: beat === 2 ? 1 : 0.7 }), 0, beat);
      }
      s.play(
        'taiko',
        O.roll(s.r, (v) => O.timpani(s.r, 'A2', v, 0.6), s.beat * 1.9, 0.1, 0.9, 17),
        0,
        0,
        0.6,
      );
      s.play('metal', O.cymbalSwell(s.r, s.beat * 2, 0.8), 0);
      s.play('metal', O.crash(s.r, 1, 2.2), 0, 2);
      s.play('bell', O.bell(s.r, 'D4', 1, 5), 0, 2);
    },
    clear(s) {
      s.channels({
        choir: [-14.5, { echo: 0.6, hp: 90 }],
        organ: [-19, { echo: 0.5 }],
        brass: [-16, { echo: 0.5 }],
        violins: [-19, { echo: 0.6 }],
        taiko: [-17, { echo: 0.4, room: 0.3 }],
        metal: [-20, { echo: 0.4 }],
        bell: [-21, { echo: 0.6 }],
      });
      for (const [bar, beat, dur, list] of [
        [0, 0, 1.9, 'Bb4 G4 D4 G2'],
        [0, 2, 1.9, 'C#5 A4 E4 A2'],
        [1, 0, 4.4, 'D5 A4 F#4 D3'],
      ]) {
        const long = dur * s.beat;
        amen(s, 'choir', list, bar, beat, long, { consonant: 'd' });
        for (const m of notes(list)) s.play('organ', O.organ(s.r, m, long, O.FULL), bar, beat, 0.4);
        const low = notes(list).at(-1);
        s.play('organ', O.organ(s.r, low, long, O.PEDAL), bar, beat, 0.9);
        s.play('brass', O.brass(s.r, low, long, { n: 4, vel: 1 }), bar, beat);
        s.play('brass', O.brass(s.r, low + 7, long, { n: 3, vel: 0.9 }), bar, beat, 0.8);
        s.play('taiko', O.drums(s.r, { n: 4, f: 54, t: 1, vel: 1 }), bar, beat);
      }
      s.sing(
        'violins',
        phrase('Bb4:1 D5:1 C#5:1 E5:1 | F#5:4', 4),
        (n, dur) => O.strings(s.r, n.m, dur, { n: 8, vel: 0.95, side: -0.4, attack: 0.08 }),
        { legato: 0.97 },
      );
      s.sing(
        'brass',
        phrase('D4:1 G4:1 E4:1 A4:1 | A4:4', 4),
        (n, dur) => O.brass(s.r, n.m, dur, { kind: 'trumpet', n: 3, vel: 0.85, form: 'firm', side: -0.15 }),
        { legato: 0.97 },
      );
      s.play(
        'taiko',
        O.roll(s.r, (v) => O.timpani(s.r, 'A2', v, 0.6), s.beat * 1.9, 0.2, 1, 17),
        0,
        2,
        0.6,
      );
      s.play('metal', O.cymbalSwell(s.r, s.bar, 0.9), 0);
      s.play('metal', O.crash(s.r, 1, 2.8), 1);
      s.play('bell', O.bell(s.r, 'D3', 1, 6), 1);
      s.play('bell', O.bell(s.r, 'A3', 0.6, 5), 1, 1.5);
    },
    death(s) {
      s.channels({
        low: [-16, { echo: 0.6 }],
        brass: [-18, { echo: 0.6 }],
        men: [-19, { echo: 0.8, hp: 80 }],
        bell: [-20, { echo: 0.8 }],
        metal: [-20, { echo: 0.5 }],
        drum: [-17, { echo: 0.5 }],
      });
      s.sing('low', phrase('D4:.5 C#4:.5 C4:.5 B3:.5 Bb3:.5 A3:1.5', 4), (n, dur) => O.strings(s.r, n.m, dur, { n: 8, vel: 0.85, attack: 0.07 }));
      s.sing('low', phrase('D3:.5 C#3:.5 C3:.5 B2:.5 Bb2:.5 A2:1.5', 4), (n, dur) =>
        O.strings(s.r, n.m, dur, { n: 7, vel: 0.9, attack: 0.07, side: 0.3 }),
      );
      s.play('men', O.chorus(s.r, [null, null, ...notes('F3 D2')], 3, { vowels: 'ou', vel: 0.7, form: 'wave', n: 6, release: 1 }), 0, 1);
      s.play('brass', O.brass(s.r, 'D2', 2.6, { n: 3, vel: 0.7, release: 0.9 }), 0, 2.5);
      s.play('drum', O.drums(s.r, { n: 4, f: 48, t: 1.4, vel: 1 }), 0);
      s.play('drum', O.drums(s.r, { n: 3, f: 48, t: 1.4, vel: 0.7 }), 0, 2.5);
      s.play('metal', O.tamtam(s.r, 0.8, 6), 0, 2.5);
      s.play('bell', O.bell(s.r, 'D3', 1, 6), 0);
    },
  },

  // E as do Ato 2
  signs2: {
    bpm: 108,
    beats: 3,
    place: 'drowned',
    shape: { bars: 1, loud: -13, kbps: 80 },
    shapes: {
      secret: { loud: -15.5, tail: 3.4 },
      weapon: { bars: 2, tail: 3.2 },
      clear: { bars: 3, loud: -12.5, tail: 3.6 },
      death: { bpm: 60, loud: -14, tail: 3.8 },
    },
    secret(s) {
      s.channels({ harp: [-18, { echo: 0.8 }], pad: [-23, { echo: 1 }], glass: [-22, { echo: 1 }], iron: [-28, { echo: 1.2 }] });
      notes('D4 F4 A4 D5 F5 A5 E6').forEach((m, i) => s.play('harp', O.harp(s.r, m, 2.4, 0.75), 0, i * 0.25, 1, -0.5 + i * 0.15));
      for (const m of notes('D3 A3 F4')) s.play('pad', O.organ(s.r, m, 2.2, O.SOFT, { release: 0.6 }), 0);
      s.play('glass', O.glass(s.r, 'A5', 2), 0, 1.5, 1, 0.3);
      for (const [beat, m] of [
        [1, 'A6'],
        [2, 'D7'],
        [2.7, 'F6'],
      ])
        s.play('iron', O.drop(s.r, m, 0.8), 0, beat, 1, s.r.between(-0.7, 0.7));
    },
    weapon(s) {
      s.channels({
        choir: [-15, { echo: 0.6, hp: 90 }],
        organ: [-16, { echo: 0.5 }],
        brass: [-18, { echo: 0.5 }],
        timpani: [-18, { echo: 0.4, room: 0.2 }],
        bell: [-21, { echo: 0.6 }],
        metal: [-22, { echo: 0.4 }],
        runs: [-20, { echo: 0.4 }],
      });
      for (const [bar, beat, dur, list] of [
        [0, 0, 1.4, 'F4 D4 Bb3 Bb2'],
        [0, 1.5, 1.4, 'G4 E4 C4 C3'],
        [1, 0, 3.4, 'A4 F#4 D4 D3'],
      ]) {
        const long = dur * s.beat;
        amen(s, 'choir', list, bar, beat, long, { consonant: 'd' });
        for (const m of notes(list)) s.play('organ', O.organ(s.r, m + 12, long, O.FULL), bar, beat, 0.35);
        s.play('organ', O.organ(s.r, notes(list).at(-1), long, O.PEDAL), bar, beat, 0.9);
        s.play('brass', O.brass(s.r, notes(list).at(-1), long, { n: 4, vel: 0.95 }), bar, beat);
        s.play('timpani', O.timpani(s.r, bar ? 'D2' : beat ? 'C3' : 'Bb2', 1), bar, beat);
      }
      notes('D4 F#4 A4 D5 F#5 A5 D6').forEach((m, i) => s.play('runs', O.harpsichord(s.r, m, 1.6, 0.8), 1, i * 0.12, 1, 0.2));
      s.play('metal', O.cymbalSwell(s.r, s.bar, 0.8), 0);
      s.play('metal', O.crash(s.r, 1, 2), 1);
      s.play('bell', O.bell(s.r, 'D4', 1, 5), 1);
    },
    clear(s) {
      s.channels({
        choir: [-14.5, { echo: 0.62, hp: 90 }],
        organ: [-16, { echo: 0.5 }],
        brass: [-18, { echo: 0.5 }],
        violins: [-19, { echo: 0.6 }],
        timpani: [-17, { echo: 0.4, room: 0.2 }],
        bell: [-20, { echo: 0.6 }],
        metal: [-21, { echo: 0.4 }],
      });
      for (const [bar, dur, list] of [
        [0, 2.9, 'Bb4 G4 D4 G2'],
        [1, 2.9, 'C#5 A4 E4 A2'],
        [2, 4.6, 'D5 A4 F#4 D3'],
      ]) {
        const long = dur * s.beat;
        amen(s, 'choir', list, bar, 0, long, { consonant: 'd' });
        for (const m of notes(list)) s.play('organ', O.organ(s.r, m, long, bar === 2 ? O.TUTTI : O.FULL), bar, 0, 0.4);
        const low = notes(list).at(-1);
        s.play('organ', O.organ(s.r, low, long, O.PEDAL), bar, 0, 0.9);
        s.play('brass', O.brass(s.r, low, long, { n: 4, vel: 0.95 }), bar);
        s.play('timpani', O.timpani(s.r, bar === 2 ? 'D2' : bar ? 'A2' : 'G2', 1), bar);
        s.play('bell', O.bell(s.r, bar === 2 ? 'D3' : 'A3', bar === 2 ? 1 : 0.5, 6), bar);
      }
      s.sing(
        'violins',
        phrase('Bb4:1 D5:1 G5:1 | E5:1 C#5:1 A5:1 | F#5:3', 3),
        (n, dur) => O.strings(s.r, n.m, dur, { n: 8, vel: 0.95, side: -0.4, attack: 0.08 }),
        { legato: 0.97 },
      );
      s.play(
        'timpani',
        O.roll(s.r, (v) => O.timpani(s.r, 'A2', v, 0.6), s.bar * 0.9, 0.1, 0.9, 17),
        1,
        0,
        0.6,
      );
      s.play('metal', O.cymbalSwell(s.r, s.bar, 0.9), 1);
      s.play('metal', O.crash(s.r, 1, 2.6), 2);
    },
    death(s) {
      s.channels({
        solo: [-16, { echo: 1, hp: 120 }],
        organ: [-18, { echo: 0.6 }],
        low: [-19, { echo: 0.6 }],
        bell: [-19, { echo: 0.8 }],
        sea: [-24, { echo: 0.4 }],
        drum: [-19, { echo: 0.5 }],
      });
      s.play('solo', O.soloVoice(s.r, phrase('A4:.5 G#4:.5 G4:.5 F#4:.5 F4:1'), s.beat, { vowels: 'aou', vel: 0.75, tail: 0.9 }), 0);
      for (const [m, beat] of [
        ['D3', 0],
        ['C#3', 1],
        ['C3', 2],
      ])
        s.play('low', O.strings(s.r, m, s.beat * 0.98, { n: 7, vel: 0.85, attack: 0.08 }), 0, beat);
      s.play('organ', O.organ(s.r, 'D2', 3.6, ['bourdon16', 'principal16', 'principal8'], { release: 1.4 }), 0);
      s.play('drum', O.drums(s.r, { n: 4, f: 48, t: 1.4, vel: 1 }), 0);
      s.play('bell', O.bell(s.r, 'D3', 1, 6), 0);
      s.play('bell', O.bell(s.r, 'D3', 0.6, 5), 0, 2);
      s.play('sea', O.surf(s.r, 5, 1), 0, 0.5);
    },
  },
};
