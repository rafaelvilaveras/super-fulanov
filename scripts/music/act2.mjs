// As músicas do Ato 2: o tema do "Réquiem" (Lá, Si bemol, Lá, Sol, Fá, em três tempos) mora em todas. Escritas em Ré menor;
// `key` leva para o tom da fase. A luta corre no dobro do andamento: nela, a melodia da fase volta na mesma velocidade, com a
// orquestra galopando embaixo. `war` = os acordes e a melodia da outra metade da luta.
import { shift, slice } from './harmony.mjs';
import * as O from './orchestra.mjs';
import * as R from './requiem.mjs';

const { CALM, SOLO, TENSE, WAR } = R;
const sea = (theme) => ({ beats: 3, place: 'drowned', shapes: { war1: { bars: 16 }, war2: { bars: 16 } }, ...theme });
/** As duas metades de uma melodia de 16 compassos */
const first = (song) => slice(song, 3, 0, 8);
const second = (song) => slice(song, 3, 8, 16);
const WAVE = '0 -1 -2 -3 -4 -3 -2 -1 0 -1 -2 -3';
const RISE = '-4 -3 -2 -1 0 -1 -2 -3 -4 -3 -2 -1';
const SWIRL = '0 -1 -2 0 -1 -2 0 -1 -2 0 -1 -2';
const TURN = '0 0- 0 -1 -2 -1 0 0- 0 -1 -2 -3';

export const ACT2 = {
  // A praia depois do naufrágio: harpa, ondas e uma voz grave
  ressaca: sea({
    bpm: [60, 120],
    chords: 'Dm F/C Bb Gm | Dm F Gm A',
    bass: 'D2 C2 Bb1 G1 | D2 F2 G1 A1',
    songs: [
      'A4:2 Bb4:1 | A4:2 F4:1 | D5:2 C5:.5 Bb4:.5 | Bb4:1 A4:1 G4:1 | F4:1 G4:1 A4:1 | C5:2 A4:1 | Bb4:1 A4:1 G4:1 | A4:3',
      'D3:1 F3:1 A3:1 | C4:2 A3:1 | Bb3:1 D4:1 F4:1 | D4:2 Bb3:1 | A3:2 D4:1 | C4:1 A3:1 F3:1 | G3:1 Bb3:1 D4:1 | C#4:2 E4:1',
    ],
    war: {
      chords: 'Dm F C Gm | Bb Dm/F Em7b5 A7',
      bass: 'D2 F2 C2 G2 | Bb1 F2 E2 A1',
      songs: ['D5:2 E5:1 | F5:2 C5:1 | E5:2 D5:1 | D5:2 Bb4:1 | D5:2 F5:1 | F5:2 D5:1 | E5:1 D5:1 Bb4:1 | C#5:2 E5:1'],
    },
    bed(s, t) {
      s.channels({ ...CALM, sea: [-27, { echo: 0.3 }] });
      R.waves(s);
      R.harping(s, t, { vel: 0.5 });
      R.lowWaves(s, t, { vel: 0.4, high: 0 });
      s.play('glass', O.wind(s.r, s.length, { f: 520, vel: 0.6 }), 0);
      R.bells(s, [
        [0, 0, 'D4', 0.6],
        [2, 1.5, 'D4', 0.3],
        [5, 0.5, 'D4', 0.45],
      ]);
    },
    song1(s, t) {
      s.channels(SOLO);
      R.solo(s, t.songs[0], 'voice', { part: 'alto', vowels: 'uoaou', vel: 0.6, pan: 0 });
    },
    song2(s, t) {
      s.channels(SOLO);
      R.solo(s, t.songs[1], 'cello', { vel: 0.66 });
    },
    pulse(s, t) {
      s.channels(TENSE);
      R.ticking(s, t, { draw: '0 . 0 0 . 0 0 . 0 0 . 0+', vel: 0.5 });
      R.pulse(s, 'X.......x...', { f: 50 });
      R.shivering(s, t, { top: 'D5' });
    },
    war1(s, t) {
      const w = R.again(t.war);
      const [tune] = t.war.songs;
      s.channels({ ...WAR, sea: [-24, { echo: 0.3 }] });
      R.cascade(s, w, { top: 'A4 A4 G4 Bb4 F4 A4 G4 G4', draw: [WAVE, RISE] });
      R.ground(s, w, { draw: '0 . 0 o . 0 0 . 0 o . 0' });
      R.strokes(s, w, 'X.....x.x...');
      R.pipes(s, w, { from: 8 });
      R.kettles(s, w, 'X.....x.....');
      R.drumming(s, { big: 'B.....b.....', snare: '......x.x.xx', to: 8 });
      R.drumming(s, { big: 'B.....b...b.', snare: '....X...X.xx', from: 8 });
      R.hornsSing(s, shift(tune, -12), { vel: 0.9 });
      R.womenSing(s, tune, { choir: null });
      R.womenSing(s, tune, { bar: 8, up: 12 });
      R.heldChoir(s, w, { from: 8, top: 65 });
      R.lowBrass(s, w);
      for (const b of [0, 8]) s.play('sea', O.surf(s.r, s.bar * 5), b);
      R.doors(s);
    },
    war2(s, t) {
      const w = R.spread(t);
      const song = R.broad(t.songs[0]);
      s.channels(WAR);
      R.cascade(s, w, { draw: [RISE, WAVE], top: 'A4' });
      R.ground(s, w, { draw: ['0 . 0 0 . 0 o . 0 0 . 0', '0 . 0 0 . 0 o . 0 1 . 0+'] });
      R.strokes(s, w, 'X.....X...x.');
      R.pipes(s, w);
      R.kettles(s, w, 'X.......x.x.');
      R.drumming(s, { big: 'B.....B...b.', snare: '....x.....xx', to: 8 });
      R.drumming(s, { big: 'B.....B...b.', snare: '....X..xX.xx', from: 8 });
      R.menSing(s, shift(first(song), -12));
      R.hornsSing(s, shift(first(song), -12), { channel: 'brass' });
      R.womenSing(s, second(song), { bar: 8, up: 12 });
      R.heldChoir(s, w, { from: 8, top: 62 });
      R.lowBrass(s, w);
      R.doors(s);
    },
  }),

  // A partitura que o usuário aprovou
  porto: sea({
    bpm: [63, 126],
    chords: 'Dm Gm/D A7/C# Dm | Bb F/A Gm A',
    bass: 'D2 D2 C#2 D2 | Bb1 A1 G1 A1',
    songs: [
      'A4:2 Bb4:1 | A4:1 G4:2 | G4:1 F4:1 E4:1 | F4:2 A4:1 | D5:2 C5:.5 Bb4:.5 | C5:1 A4:2 | Bb4:1 A4:1 G4:1 | A4:3',
      'F3:1 G3:1 A3:1 | D4:2 Bb3:1 | C#4:1 E4:1 A3:1 | D4:3 | D4:1 F4:1 D4:1 | C4:2 A3:1 | Bb3:1 D4:1 G3:1 | A3:2 C#4:1',
    ],
    war: { chords: 'Dm Gm7 C7 F | Bb Em7b5 A7 Dm', bass: 'D2 G2 C2 F2 | Bb1 E2 A1 D2' },
    bed(s, t) {
      s.channels(CALM);
      R.harping(s, t);
      R.organPad(s, t, { top: 57 });
      R.lowWaves(s, t, { high: 0 });
      R.glassy(s, t);
      R.drips(s, t, { count: 34 });
      R.bells(s, [
        [0, 0, 'D3', 0.9],
        [3, 0, 'A3', 0.6],
        [6, 0, 'G2', 0.5],
      ]);
    },
    song1(s, t) {
      s.channels(SOLO);
      R.solo(s, t.songs[0], 'voice', { vowels: 'uoaou', pan: 0.05 });
    },
    song2(s, t) {
      s.channels(SOLO);
      R.tune(s, t.songs[1], 'horn', { vel: 0.5 });
    },
    pulse(s, t) {
      s.channels(TENSE);
      R.ticking(s, t, { draw: '0 0 0 0 0 0+' });
      R.pulse(s, 'X.......x.x.', { sound: (v) => O.timpani(s.r, 'D2', v) });
      R.shivering(s, t, { top: 'F5' });
    },
    war1(s, t) {
      const w = R.again(t.war);
      const [high, low] = ['F5 F5 E5 E5 D5 D5 C#5 D5', 'A4 Bb4 Bb4 A4 A4 G4 G4 F4'];
      s.channels(WAR);
      R.cascade(s, w, { top: high });
      R.ground(s, w);
      R.strokes(s, w, 'X...x...x...', { top: 'F5' });
      R.pipes(s, w);
      R.kettles(s, w, 'X...........', { to: 8 });
      R.kettles(s, w, 'X.......x.x.', { from: 8 });
      R.drumming(s, { big: 'B...........', snare: '....x...x.xx', to: 8 });
      R.drumming(s, { big: 'B.....b...b.', snare: '...xX.xxX.xx', from: 8 });
      R.chain(s, high, low);
      R.chain(s, high, low, { bar: 8, choir: true });
      R.under(s, w, high);
      R.doors(s);
    },
    war2(s, t) {
      const w = R.spread(t);
      const song = R.broad(t.songs[0]);
      s.channels(WAR);
      R.cascade(s, w, { draw: [WAVE, WAVE, TURN, RISE] });
      R.ground(s, w, { draw: ['0 o 0 o 0 o', '0 o 1 0 0+ 0-'] });
      R.strokes(s, w, 'X.....x...x.', { top: 'F5' });
      R.pipes(s, w);
      R.kettles(s, w, 'X.....x.x.x.');
      R.drumming(s, { big: 'B.....b.....', snare: '....x...x.xx', to: 8 });
      R.drumming(s, { big: 'B...b.B...b.', snare: '....X..xX.xx', from: 8 });
      R.menSing(s, shift(first(song), -12), { vowels: 'a' });
      R.sing(s, 'brass', first(song), 'trumpet', { vel: 0.7 });
      R.womenSing(s, second(song), { bar: 8, up: 12 });
      R.sing(s, 'horns', R.broad(t.songs[1]), 'horn', { vel: 0.8, n: 4, side: -0.35 });
      R.heldChoir(s, w, { from: 8, top: 62 });
      R.lowBrass(s, w);
      R.doors(s);
    },
  }),

  // Água que corre e sobe: o cravo não para, e o baixo anda sempre um degrau para cima
  canais: sea({
    key: -2,
    bpm: [66, 132],
    chords: 'Dm Bb/D C/E F | Gm Dm/A Bb A',
    bass: 'D2 D2 E2 F2 | G1 A1 Bb1 A1',
    songs: [
      'A3:1 Bb3:1 A3:1 | F3:2 D3:1 | G3:1 A3:1 G3:1 | F3:2 C4:1 | Bb3:1 A3:1 G3:1 | A3:2 F3:1 | D3:1 F3:1 Bb3:1 | A3:3',
      'A4:2 D5:1 | D5:2 Bb4:1 | C5:2 G4:1 | A4:3 | Bb4:2 A4:.5 G4:.5 | F4:1 A4:1 D5:1 | D5:2 Bb4:1 | C#5:1 E5:1 A4:1',
    ],
    war: { chords: 'Dm Bb/D Em7b5 C/E | F Dm/F Gm A7', bass: 'D2 D2 E2 E2 | F2 F2 G2 A2' },
    bed(s, t) {
      s.channels({ ...CALM, harp: [-27, { echo: 0.6 }], iron: [-33, { echo: 1.3 }] });
      R.harping(s, t, { who: 'harpsichord', vel: 0.4, ring: 0.25, from: 'D3', draw: ['0 2 3 4 3 2 3 4 5 4 3 2', '0 3 2 4 3 5 4 3 2 3 1 2'] });
      R.lowWaves(s, t, { vel: 0.42 });
      R.organPad(s, t, { top: 58 });
      R.drips(s, t, { count: 46 });
      R.glassy(s, t, { every: 2 });
      R.bells(s, [
        [0, 0, 'A3', 0.6],
        [4, 0, 'G3', 0.45],
      ]);
    },
    song1(s, t) {
      s.channels(SOLO);
      R.solo(s, t.songs[0], 'cello', { vel: 0.68 });
    },
    song2(s, t) {
      s.channels(SOLO);
      R.solo(s, t.songs[1], 'voice', { part: 'alto', vowels: 'aoeoa', vel: 0.6, pan: 0 });
    },
    pulse(s, t) {
      s.channels(TENSE);
      R.ticking(s, t, { draw: '0 1 0 1 0 1 0 1 0 1 0 0+', vel: 0.45 });
      R.pulse(s, 'X.....x..x..', { f: 54 });
      R.shivering(s, t, { top: 'A5', parts: 1 });
    },
    war1(s, t) {
      const w = R.again(t.war);
      const [low, high] = ['F4 F4 G4 G4 A4 A4 Bb4 A4', 'A4 Bb4 Bb4 C5 C5 D5 D5 C#5'];
      s.channels(WAR);
      R.cascade(s, w, { top: high, draw: [RISE, '-2 -1 0 -1 -2 -3 -2 -1 0 -1 -2 -3'], keys: 1.1 });
      R.ground(s, w, { draw: ['0 0 o 0 0 o 0 0 o 0 o 0', '0 0 o 0 0 o 0 0 o 0+ 0 0-'] });
      R.strokes(s, w, 'X.....x.....', { top: 'D5' });
      R.pipes(s, w, { top: 'C5' });
      R.kettles(s, w, 'X.....x.....', { to: 8 });
      R.kettles(s, w, 'X..x..x..x..', { from: 8 });
      R.drumming(s, { big: 'B.....b.....', snare: '..x..x..x..x', to: 8 });
      R.drumming(s, { big: 'B..b..B..b..', snare: 'x.xX.xx.xX.x', from: 8 });
      R.chain(s, high, low);
      // As vozes trocam de lugar: a de baixo passa por cima da outra
      const above = 'F5 F5 G5 G5 A5 A5 Bb5 A5';
      R.chain(s, above, high, { bar: 8, choir: true });
      R.under(s, w, above);
      R.doors(s);
    },
    war2(s, t) {
      const w = R.spread(t);
      const song = R.broad(t.songs[1]);
      s.channels(WAR);
      R.cascade(s, w, { draw: ['0 -1 -2 -1 0 -1 -2 -1 0 -1 -2 -1', WAVE], keys: 1.2 });
      R.ground(s, w, { draw: '0 1 2 o 2 1' });
      R.strokes(s, w, 'X...x.....x.');
      R.pipes(s, w);
      R.kettles(s, w, 'X.....x...x.');
      R.drumming(s, { big: 'B.....b...b.', snare: '....x..x..x.', to: 8 });
      R.drumming(s, { big: 'B..b..B...b.', snare: '....X..xX.xx', from: 8 });
      R.womenSing(s, first(song), { choir: 'alto' });
      R.hornsSing(s, R.broad(t.songs[0]), { vel: 0.95, channel: 'brass' });
      R.womenSing(s, second(song), { bar: 8, up: 12 });
      R.heldChoir(s, w, { from: 8, top: 62 });
      R.lowBrass(s, w);
      R.doors(s);
    },
  }),

  // Um mercado sem fregueses: a caixinha de música ainda toca a valsa
  mercado: sea({
    key: 2,
    bpm: [72, 144],
    chords: 'Dm A7/C# Dm Gm | Eb Dm/A A7 Dm',
    bass: 'D2 C#2 D2 G1 | Eb2 A1 A1 D2',
    songs: [
      'A4:1 D5:1 F5:1 | E5:2 C#5:1 | D5:1 A4:1 Bb4:1 | A4:1 G4:2 | G4:1 Bb4:1 Eb5:1 | D5:2 A4:1 | C#5:1 E5:1 G4:1 | F4:3',
      'D5:1 A4:1 F4:1 | G4:1 E4:1 C#4:1 | F4:1 A4:1 D5:1 | Bb4:2 A4:1 | G4:1 Bb4:1 Eb5:1 | D5:1 A4:1 F4:1 | E4:1 G4:1 C#5:1 | D5:3',
    ],
    war: {
      chords: 'Dm A7/C# D7/C Gm/Bb | Eb Dm/A A7 Dm',
      bass: 'D2 C#2 C2 Bb1 | Eb2 A1 A1 D2',
      songs: ['D5:1 F5:1 A5:1 | A5:2 G5:1 | F#5:1 A5:1 C6:1 | Bb5:2 G5:1 | G5:1 Bb5:1 Eb6:1 | D6:1 A5:1 F5:1 | E5:1 G5:1 C#5:1 | D5:3'],
    },
    bed(s, t) {
      s.channels({ ...CALM, harp: [-26, { echo: 0.6 }], drum: [-33, { echo: 0.6 }] });
      R.waltz(s, t);
      R.lowWaves(s, t, { vel: 0.36, high: 0 });
      s.drum('..x.xx', (_c, beat, b, i) => s.play('drum', O.tambourine(s.r, i === 2 ? 0.6 : 0.35), b, beat, 1, 0.4));
      R.glassy(s, t, { every: 2, top: 'F6' });
      R.drips(s, t, { count: 16 });
      R.bells(s, [
        [0, 0, 'D5', 0.4],
        [4, 0, 'Eb5', 0.35],
      ]);
    },
    song1(s, t) {
      s.channels(SOLO);
      R.solo(s, t.songs[0], 'violin', { vel: 0.64, vib: 1.3, pan: 0.1 });
    },
    song2(s, t) {
      s.channels({ solo: [-24, { echo: 0.8, hp: 200 }] });
      R.tune(s, shift(t.songs[1], 12), 'chime', { pan: 0.15 });
      R.tune(s, shift(t.songs[1], 24), 'chime', { pan: -0.2, g: 0.35 });
    },
    pulse(s, t) {
      s.channels({ ...TENSE, extra: [-31, { echo: 0.5, room: 0.4 }] });
      R.ticking(s, t, { draw: '0 . . 1 . 1 . . 1 . 0+ .', vel: 0.55 });
      R.pulse(s, 'X..........x', { f: 56 });
      R.mark(s, '....x...x.x.', (_c, i) => O.tambourine(s.r, i === 4 ? 0.7 : 0.45), { pan: 0.35 });
      R.shivering(s, t, { top: 'F5' });
    },
    war1(s, t) {
      const w = R.again(t.war);
      const [tune] = t.war.songs;
      s.channels({ ...WAR, extra: [-25, { echo: 0.35, room: 0.4 }], strokes: [-18.5, { echo: 0.35, room: 0.25 }] });
      R.ground(s, w, { draw: '0 . . . 2 .' });
      R.strokes(s, w, '....X...x...', { top: 'A4' });
      R.waltz(s, w, { who: 'harpsichord', vel: 0.75, channel: 'keys' });
      R.cascade(s, w, { from: 8, high: 99, top: 'F5', draw: [TURN, WAVE], bows: 1 });
      R.pipes(s, w, { from: 8, top: 'C5' });
      R.kettles(s, w, 'X.......x...');
      R.drumming(s, { big: 'B.....b.....', snare: '....x...x...', to: 8 });
      R.drumming(s, { big: 'B.....b...b.', snare: '....X...X.xx', from: 8 });
      R.mark(s, '....x.x.x.xx', (_c, i) => O.tambourine(s.r, i % 4 ? 0.5 : 0.9), { pan: 0.35 });
      R.womenSing(s, tune, { choir: null });
      R.womenSing(s, tune, { bar: 8, choir: null });
      R.sing(s, 'brass', shift(tune, -12), 'trumpet', { bar: 8, n: 3 });
      R.heldChoir(s, w, { from: 8, top: 67 });
      R.doors(s, { bell: 'D4' });
    },
    war2(s, t) {
      const w = R.spread(t);
      const song = R.broad(t.songs[0]);
      s.channels({ ...WAR, extra: [-26, { echo: 0.35, room: 0.4 }] });
      R.cascade(s, w, { draw: [SWIRL, TURN], top: 'A4' });
      R.ground(s, w, { draw: '0 . o . o .' });
      R.strokes(s, w, '....X...X...', { top: 'A4' });
      R.pipes(s, w, { hold: 0.9 });
      R.kettles(s, w, 'X.........x.');
      R.drumming(s, { big: 'B.......b...', snare: '....x...x.xx', to: 8 });
      R.drumming(s, { big: 'B.......b.b.', snare: '....X...X.xx', from: 8 });
      R.mark(s, '..x.x.x.x.x.', (_c, i) => O.tambourine(s.r, i % 4 ? 0.45 : 0.85), { pan: 0.35 });
      R.womenSing(s, first(song), { choir: 'alto', up: 12 });
      R.hornsSing(s, shift(first(song), -12));
      R.womenSing(s, second(song), { bar: 8, up: 12 });
      R.sing(s, 'brass', second(song), 'trumpet', { bar: 8 });
      R.heldChoir(s, w, { from: 8, top: 62 });
      R.lowBrass(s, w);
      R.doors(s, { bell: 'D4' });
    },
  }),

  // Tempestade e uma escada que não acaba: o baixo sobe a oitava inteira e já está embaixo de novo
  farol: sea({
    key: -1,
    bpm: [63, 126],
    chords: 'Dm C/E F Gm | Dm/A Bb C A/C#',
    bass: 'D2 E2 F2 G2 | A2 Bb2 C3 C#3',
    songs: [
      'A3:3 | G3:2 A3:.5 Bb3:.5 | A3:1 C4:2 | Bb3:1 A3:1 G3:1 | F3:1 A3:1 D4:1 | D4:2 C4:.5 Bb3:.5 | C4:1 E4:1 D4:.5 C4:.5 | C#4:3',
      'D4:1 A4:1 F4:1 | G4:2 E4:1 | F4:1 A4:1 C5:1 | D5:2 Bb4:1 | A4:2 F4:1 | D4:1 F4:1 Bb4:1 | G4:1 C5:1 E5:1 | E5:2 C#5:1',
    ],
    war: {
      chords: 'Dm C/E F Gm | Dm/A Bb C A7/C#',
      bass: 'D2 E2 F2 G2 | A2 Bb2 C3 C#3',
      songs: ['D4:2 A4:1 | G4:2 C5:1 | A4:2 F4:1 | Bb4:2 D5:1 | D5:2 F5:1 | F5:1 D5:1 Bb4:1 | E5:2 G5:1 | E5:1 C#5:1 A4:1'],
    },
    bed(s, t) {
      s.channels({ ...CALM, sea: [-28, { echo: 0.4 }], low: [-26, { echo: 0.5 }] });
      R.stairs(s, t);
      R.harping(s, t, { draw: '0 1 2 3 4 5', from: 'D3', vel: 0.48 });
      R.organPad(s, t, { top: 60 });
      for (const f of [380, 640]) s.play('sea', O.wind(s.r, s.length, { f, vel: 1 }), 0);
      R.farDrums(s, { f: 42, vel: 0.6, every: 4 });
      R.bells(s, [
        [0, 0, 'D3', 1],
        [4, 0, 'A2', 0.7],
      ]);
    },
    song1(s, t) {
      s.channels(SOLO);
      R.tune(s, t.songs[0], 'horn', { vel: 0.6, n: 3 });
    },
    song2(s, t) {
      s.channels(SOLO);
      R.solo(s, t.songs[1], 'voice', { vowels: 'aouoa', vel: 0.64, pan: 0 });
    },
    pulse(s, t) {
      s.channels(TENSE);
      R.ticking(s, t, { draw: '0 1 2 0 1 2 0 1 2 0 1 2', vel: 0.5, octave: 0 });
      R.pulse(s, 'X..x..x..x..', { f: 46 });
      R.shivering(s, t, { top: 'A5' });
    },
    war1(s, t) {
      const w = R.again(t.war);
      const [tune] = t.war.songs;
      s.channels({ ...WAR, organ: [-19, { echo: 0.5 }], extra: [-27, { echo: 0.4 }] });
      R.cascade(s, w, { draw: ['-4 -3 -2 -3 -2 -1 -2 -1 0 -1 0 1', '-5 -4 -3 -4 -3 -2 -3 -2 -1 -2 -1 0'], top: 'A4 C5 C5 D5 D5 D5 E5 E5' });
      R.ground(s, w, { draw: '0 0 o 0 0 o 0 0 o 0 0 o', floor: 26 });
      R.strokes(s, w, 'X..x..x..x..', { top: 'F5' });
      R.pipes(s, w, { full: 0, top: 'C5', hold: 2.8 });
      R.kettles(s, w, 'X.....x.....', { to: 8 });
      R.kettles(s, w, 'X..x..x..x..', { from: 8 });
      R.drumming(s, { big: 'B.....b.....', snare: '.........xxx', to: 8 });
      R.drumming(s, { big: 'B..b..B..b..', snare: 'x.xX.xx.xXxx', from: 8 });
      R.sing(s, 'brass', tune, 'trombone', { vel: 0.95, n: 4 });
      R.womenSing(s, tune, { bar: 8, choir: 'alto', up: 12 });
      R.sing(s, 'brass', tune, 'trumpet', { bar: 8, n: 3 });
      R.heldChoir(s, w, { from: 8, top: 69 });
      s.play('extra', O.wind(s.r, s.length, { f: 700, vel: 1 }), 0);
      R.doors(s, { gong: true });
    },
    war2(s, t) {
      const w = R.spread(t);
      const song = R.broad(shift(t.songs[0], 12));
      s.channels({ ...WAR, extra: [-27, { echo: 0.4 }] });
      R.cascade(s, w, { draw: [SWIRL, RISE], top: 'A4 A4 G4 G4 A4 C5 D5 D5' });
      R.ground(s, w, { draw: ['0 . 0 0 . 0 0 . 0 0 . 0', '0 . 0 0 . 0 1 . 1 2 . 1'], floor: 26 });
      R.strokes(s, w, 'X..X..X..X..', { to: 8 });
      R.strokes(s, w, 'X.....X...x.', { from: 8 });
      R.pipes(s, w);
      R.kettles(s, w, 'X.....x..x..');
      R.drumming(s, { big: 'B..b..b..b..', snare: '.........x.x', to: 8 });
      R.drumming(s, { big: 'B.....B...b.', snare: '....X..xX.xx', from: 8 });
      R.menSing(s, shift(first(song), -12), { vowels: 'a' });
      R.hornsSing(s, shift(first(song), -12), { vel: 0.95 });
      R.womenSing(s, second(song), { bar: 8, up: 12 });
      R.sing(s, 'brass', second(song), 'trumpet', { bar: 8 });
      R.heldChoir(s, w, { from: 8, top: 62 });
      R.lowBrass(s, w);
      s.play('extra', O.wind(s.r, s.length, { f: 560, vel: 1 }), 0);
      R.doors(s);
    },
  }),

  // Embaixo de tudo, a pedra pinga no compasso e homens cantam como quem reza com medo
  cisternas: sea({
    key: -3,
    bpm: [56, 112],
    chords: 'Dm Cm/Eb Dm Eb | Bb/D Gm Eb A',
    bass: 'D2 Eb2 D2 Eb2 | D2 G1 Eb2 A1',
    songs: [
      'A3:3 | G3:2 Eb3:1 | F3:1 G3:1 A3:1 | Bb3:3 | Bb3:1 A3:1 F3:1 | G3:2 D3:1 | Eb3:1 G3:1 Bb3:1 | A3:3',
      'D5:2 F5:1 | Eb5:2 C5:1 | D5:1 F5:1 A5:1 | G5:2 Bb5:1 | A5:1 Bb5:1 F5:1 | D5:2 Bb4:1 | G5:1 Eb5:1 Bb4:1 | C#5:2 E5:1',
    ],
    war: {
      chords: 'Dm Dm Cm/Eb Cm/Eb | Bb/D Gm Eb A7',
      bass: 'D2 D2 Eb2 Eb2 | D2 G1 Eb2 A1',
      songs: ['A3:2 A3:1 | A3:1 G3:1 F3:1 | G3:2 G3:1 | G3:1 F3:1 Eb3:1 | F3:2 Bb3:1 | Bb3:1 A3:1 G3:1 | G3:1 Bb3:1 Eb4:1 | C#4:2 A3:1'],
    },
    bed(s, t) {
      s.channels({ ...CALM, pad: [-27, { echo: 1.2, hp: 80 }], iron: [-29, { echo: 1.3 }], glass: [-31, { echo: 1.1 }] });
      R.hum(s, t, { vowels: 'u', top: 55, vel: 0.36 });
      R.lowWaves(s, t, { vel: 0.5, high: 0 });
      R.glassy(s, t, { top: 'A5' });
      // Três goteiras, cada uma no seu passo
      for (const [pattern, k, pan] of [
        ['x..x..', 0, -0.6],
        ['..x...', 1, 0.5],
        ['....x.', 2, 0.1],
      ])
        s.drum(pattern, (_c, beat, b) => s.play('iron', O.drop(s.r, R.toneOf(t.chords[b], 'A5', k), s.r.between(0.5, 1)), b, beat, 1, pan));
      R.farDrums(s, { f: 40, vel: 0.55, every: 2 });
      R.bells(s, [
        [0, 0, 'D2', 0.9],
        [4, 0, 'A2', 0.6],
      ]);
    },
    song1(s, t) {
      s.channels(SOLO);
      R.tune(s, t.songs[0], 'men', { vowels: 'uo', vel: 0.6 });
    },
    song2(s, t) {
      s.channels({ solo: [-23, { echo: 1.1, hp: 150 }] });
      R.tune(s, t.songs[1], 'glass');
      R.tune(s, shift(t.songs[1], -12), 'glass', { g: 0.5, pan: 0.3 });
    },
    pulse(s, t) {
      s.channels(TENSE);
      R.ticking(s, t, { draw: '0 0 . 0 0 . 0 0 . 0 0+ .', vel: 0.55 });
      R.pulse(s, 'X.x.....X...', { f: 42 });
      R.shivering(s, t, { top: 'D5' });
    },
    war1(s, t) {
      const w = R.again(t.war);
      const [tune] = t.war.songs;
      s.channels({ ...WAR, men: [-17, { echo: 0.62, hp: 80 }], extra: [-26, { echo: 0.7 }], drums: [-17.5, { echo: 0.35, room: 0.35 }] });
      R.ground(s, w, { draw: ['0 0 0 0 0 0', '0 0 0 0 0+ 0'] });
      R.cascade(s, w, { draw: ['0 . -1 . -2 . -1 . -2 . -3 .', '0 -1 -2 -1 0 -1 -2 -1 0 -1 -2 -1'], top: 'D5', high: 8, keys: 0.8 });
      R.mark(s, 'x..x..x..x..', () => O.drop(s.r, 'D6', 1), { pan: -0.4 });
      R.strokes(s, w, 'X...........', { to: 8 });
      R.strokes(s, w, 'X.....x...x.', { from: 8 });
      R.pipes(s, w, { top: 'A4' });
      R.kettles(s, w, 'X.......X...');
      R.drumming(s, { big: 'B..b....B...', to: 8 });
      R.drumming(s, { big: 'B..b..B.B.b.', snare: '....X...X.xx', from: 8 });
      R.menSing(s, tune);
      R.menSing(s, tune, { bar: 8 });
      R.womenSing(s, shift(tune, 12), { bar: 8, choir: 'alto', up: 12 });
      R.lowBrass(s, w, { from: 0, vel: 0.8 });
      R.doors(s, { bell: 'D2', gong: true });
    },
    war2(s, t) {
      const w = R.spread(t);
      const song = R.broad(t.songs[0]);
      s.channels({ ...WAR, men: [-17, { echo: 0.62, hp: 80 }], extra: [-27, { echo: 0.7 }] });
      R.cascade(s, w, { draw: ['0 0 -1 -1 -2 -2 -1 -1 0 0 -1 -1', WAVE], top: 'D5' });
      R.ground(s, w, { draw: ['0 0 0 0 0 0', '0 0 0 o 0+ 0'] });
      R.strokes(s, w, 'X...x...x...');
      R.pipes(s, w, { top: 'A4' });
      R.kettles(s, w, 'X.....x.x...');
      R.drumming(s, { big: 'B.....B.....', snare: '........x.xx', to: 8 });
      R.drumming(s, { big: 'B..b..B...b.', snare: '....X..xX.xx', from: 8 });
      R.mark(s, 'x..x..x..x..', () => O.drop(s.r, 'A5', 1), { pan: 0.4, to: 8 });
      R.menSing(s, first(song));
      R.hornsSing(s, first(song), { channel: 'brass' });
      R.menSing(s, second(song), { bar: 8 });
      R.womenSing(s, shift(second(song), 12), { bar: 8, choir: 'alto', up: 12 });
      R.lowBrass(s, w);
      R.doors(s, { bell: 'D3' });
    },
  }),

  // A corte afundou dançando: uma sarabanda, com o peso no segundo tempo
  palacio: sea({
    key: 1,
    bpm: [60, 120],
    chords: 'Dm A7/C# Dm C | F C/E Dm A7',
    bass: 'D2 C#2 D2 C2 | F2 E2 D2 A1',
    songs: [
      'A4:1 D5:1.5 C5:.5 | Bb4:1 A4:2 | F4:1 A4:1.5 G4:.5 | G4:1 E4:2 | A4:1 C5:1.5 Bb4:.5 | G4:1 C5:2 | D5:1 A4:1.5 F4:.5 | E4:3',
      'D5:1 F5:1.5 E5:.5 | E5:1 C#5:2 | D5:1 F5:1.5 D5:.5 | E5:1 G5:2 | F5:1 A5:1.5 G5:.5 | G5:1 E5:2 | F5:1 D5:1.5 A4:.5 | C#5:3',
    ],
    war: { chords: 'Dm A7/C# Dm C | F C/E Dm A7', bass: 'D2 C#2 D2 C2 | F2 E2 D2 A1' },
    bed(s, t) {
      s.channels({ ...CALM, harp: [-25, { echo: 0.6 }] });
      R.harping(s, t, { who: 'harpsichord', vel: 0.5, from: 'D3', draw: ['0 . 1 2 3 . 2 . 1 . 2 .', '0 . 1 2 3 . 4 3 2 . 1 .'] });
      R.strungPad(s, t, { top: 62, vel: 0.36 });
      R.lowWaves(s, t, { vel: 0.4, high: 0 });
      R.glassy(s, t, { every: 2, top: 'A5' });
      R.drips(s, t, { count: 14 });
      R.bells(s, [
        [0, 0, 'D3', 0.7],
        [4, 0, 'F3', 0.5],
      ]);
    },
    song1(s, t) {
      s.channels(SOLO);
      R.tune(s, t.songs[0], 'strings', { vel: 0.7 });
      R.tune(s, shift(t.songs[0], -12), 'strings', { vel: 0.6, side: 0.3, g: 0.7 });
    },
    song2(s, t) {
      s.channels(SOLO);
      R.solo(s, t.songs[1], 'violin', { vel: 0.64 });
    },
    pulse(s, t) {
      s.channels(TENSE);
      R.ticking(s, t, { draw: '0 . 0 1 . 0+ . 0 1 . 0 .', vel: 0.5 });
      R.pulse(s, 'x...X.....x.', { sound: (v) => O.timpani(s.r, 'D2', v) });
      R.shivering(s, t, { top: 'F5' });
    },
    war1(s, t) {
      const w = R.again(t.war);
      const [high, low] = ['F5 E5 F5 G5 A5 G5 F5 E5', 'D5 C#5 D5 E5 F5 E5 D5 C#5'];
      s.channels({ ...WAR, brass: [-17.5, { echo: 0.45 }] });
      R.cascade(s, w, { top: low, draw: [TURN, WAVE], keys: 1.2 });
      R.ground(s, w, { draw: ['0 1 2 o 2 1', '0 o 2 1 0+ 0-'] });
      // O acento da sarabanda
      R.strokes(s, w, 'x...X.....x.', { top: 'F5' });
      R.pipes(s, w);
      R.kettles(s, w, 'x...X.......', { to: 8 });
      R.kettles(s, w, 'x...X...x.x.', { from: 8 });
      R.drumming(s, { big: 'b...B.......', snare: '....x...x.xx', to: 8 });
      R.drumming(s, { big: 'b...B...b.b.', snare: 'x.xxX.xxX.xx', from: 8 });
      R.chain(s, high, low);
      R.chain(s, high, low, { bar: 8, choir: true });
      R.under(s, w, high);
      R.sing(s, 'brass', R.phrase('D5:1 D5:2 | C#5:3 | D5:1 D5:2 | E5:3 | F5:1 F5:2 | E5:3 | D5:1 D5:2 | C#5:3', 3), 'trumpet', { bar: 8, n: 3 });
      R.doors(s);
    },
    war2(s, t) {
      const w = R.spread(t);
      const song = R.broad(t.songs[0]);
      s.channels(WAR);
      R.cascade(s, w, { draw: [SWIRL, WAVE], top: 'D5 D5 E5 E5' });
      R.ground(s, w, { draw: '0 . 0 0 o . 0 0 o . 0 0' });
      R.strokes(s, w, 'x...X...x...', { top: 'D5' });
      R.pipes(s, w);
      R.kettles(s, w, 'x...X.....x.');
      R.drumming(s, { big: 'b...B.....b.', snare: '........x.xx', to: 8 });
      R.drumming(s, { big: 'b...B..b..b.', snare: 'x.xxX..xX.xx', from: 8 });
      R.hornsSing(s, shift(first(song), -12), { vel: 0.95, channel: 'brass' });
      R.womenSing(s, first(song), { choir: null });
      R.womenSing(s, second(song), { bar: 8, up: 12 });
      R.sing(s, 'brass', second(song), 'trumpet', { bar: 8 });
      R.heldChoir(s, w, { from: 8, top: 62 });
      R.lowBrass(s, w);
      R.doors(s);
    },
  }),

  // O fim do mar: o baixo afunda de meio em meio tom, e algo grande responde lá de baixo
  fenda: sea({
    bpm: [58, 116],
    chords: 'Dm A/C# Dm/C G/B | Gm/Bb Dm/A G#dim7 A',
    bass: 'D2 C#2 C2 B1 | Bb1 A1 G#1 A1',
    songs: [
      'A4:3 | A4:2 G4:1 | F4:2 A4:1 | D5:2 B4:1 | Bb4:2 G4:1 | A4:2 F4:1 | D5:2 B4:1 | C#5:3',
      'D4:2 F4:1 | E4:2 C#4:1 | D4:1 C4:1 A3:1 | B3:2 D4:1 | G3:1 Bb3:1 D4:1 | F4:2 D4:1 | D4:1 B3:1 G#3:1 | A3:3',
    ],
    war: { chords: 'Dm A/C# Dm/C G/B | Gm/Bb Dm/A G#dim7 A7', bass: 'D2 C#2 C2 B1 | Bb1 A1 G#1 A1' },
    bed(s, t) {
      s.channels({ ...CALM, pad: [-27, { echo: 0.9 }], sea: [-28, { echo: 1.1 }], glass: [-33, { echo: 1.2 }] });
      R.organPad(s, t, { top: 57 });
      R.lowWaves(s, t, { vel: 0.55, high: 0 });
      R.harping(s, t, { draw: '0 . 2 . 3 .', vel: 0.55 });
      R.glassy(s, t, { top: 'A5' });
      for (const [b, beat, from, to] of [
        [0, 2, 'D3', 'A2'],
        [3, 1, 'G3', 'D3'],
        [5, 1.5, 'F3', 'C3'],
      ])
        s.play('sea', O.whale(s.r, s.bar * 1.5, { from, to }), b, beat, 1, s.r.between(-0.7, 0.7));
      s.drum('X.....', (_c, beat, b) => s.play('drum', O.sub(s.beat * 2, 52, 38, 0.8), b, beat));
      R.bells(s, [
        [0, 0, 'D2', 1],
        [4, 0, 'G2', 0.6],
      ]);
    },
    song1(s, t) {
      s.channels(SOLO);
      R.solo(s, t.songs[0], 'voice', { vowels: 'uouau', vel: 0.62, pan: 0 });
    },
    song2(s, t) {
      s.channels(SOLO);
      R.solo(s, t.songs[1], 'cello', { vel: 0.7, vib: 1.2 });
    },
    pulse(s, t) {
      s.channels(TENSE);
      R.ticking(s, t, { draw: '0 0 0 0 0 0 0 0 0 0 0 0+', vel: 0.5 });
      R.pulse(s, 'X.x.....X.x.', { f: 44 });
      R.shivering(s, t, { top: 'D5' });
    },
    war1(s, t) {
      const w = R.again(t.war);
      const [high, low] = ['D5 E5 D5 D5 D5 D5 D5 C#5', 'A4 A4 A4 G4 G4 F4 F4 E4'];
      const above = 'F5 E5 F5 G5 G5 F5 F5 E5';
      s.channels({ ...WAR, organ: [-19, { echo: 0.5 }], sea: [-27, { echo: 0.8 }] });
      R.cascade(s, w, { top: 'A4 A4 A4 B4 Bb4 A4 B4 A4', draw: [WAVE, SWIRL] });
      R.ground(s, w, { draw: ['0 0 0 o 0 0', '0 0 0 o 0 0+'] });
      R.strokes(s, w, 'X...x...x...', { top: 'F5' });
      R.pipes(s, w, { hold: 2.8 });
      R.kettles(s, w, 'X.......x...', { to: 8 });
      R.kettles(s, w, 'X...x...x.x.', { from: 8 });
      R.drumming(s, { big: 'B.....b.....', snare: '........x.xx', to: 8 });
      R.drumming(s, { big: 'B..b..B...b.', snare: '....X..xX.xx', from: 8 });
      R.chain(s, high, low);
      R.chain(s, above, 'D5 C#5 D5 D5 D5 D5 D5 C#5', { bar: 8, choir: true });
      R.under(s, w, above);
      R.lowBrass(s, w, { from: 0, vel: 0.85 });
      s.play('sea', O.whale(s.r, s.bar * 5, { from: 'D3', to: 'A2' }), 0, 0, 1, -0.3);
      R.doors(s, { gong: true });
    },
    war2(s, t) {
      const w = R.spread(t);
      const song = R.broad(t.songs[0]);
      s.channels({ ...WAR, organ: [-19, { echo: 0.5 }] });
      R.cascade(s, w, { draw: [SWIRL, SWIRL, RISE, WAVE], top: 'D5' });
      R.ground(s, w, { draw: ['0 0 . 0 0 . 0 0 . 0 0 .', '0 0 . 0 0 . 0 0 0+ 0 0- 0'] });
      R.strokes(s, w, 'X.....x..x..', { top: 'F5' });
      R.pipes(s, w, { hold: 2.8 });
      R.kettles(s, w, 'X..x..x.....');
      R.drumming(s, { big: 'B..b..b.....', snare: '.........xxx', to: 8 });
      R.drumming(s, { big: 'B..b..B...b.', snare: '....X..xX.xx', from: 8 });
      R.menSing(s, shift(first(song), -12));
      R.hornsSing(s, R.broad(t.songs[1]), { vel: 0.95, channel: 'brass' });
      R.womenSing(s, second(song), { bar: 8, up: 12 });
      R.heldChoir(s, w, { from: 8, top: 62 });
      R.doors(s, { bell: 'D3', gong: true });
    },
  }),
};
