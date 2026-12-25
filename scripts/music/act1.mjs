// As músicas do Ato 1: o tema do "Ritual de guerra" (Lá, Si bemol, Lá, Sol, Fá) mora em todas, e cada fase o canta do seu
// jeito. Escritas em Ré menor; `key` leva para o tom da fase. `bpm` = [explorando, lutando].
import { slice } from './harmony.mjs';
import * as O from './orchestra.mjs';
import * as R from './ritual.mjs';

const { CALM, SOLO, TENSE, WAR, shift, phrase } = R;
/** As duas metades de uma canção; a segunda, em geral, uma oitava acima, com as mulheres e os violinos */
const first = (song) => slice(song, 4, 0, 4);
const second = (song, up = 0) => shift(slice(song, 4, 4, 8), up);

export const ACT1 = {
  // Um cemitério à noite: alaúde, dobre de sino e um baixo que desce degrau por degrau
  campo: {
    key: -2,
    bpm: [66, 84],
    chords: 'Dm Dm/C Bb A | Gm Dm/F Eb A',
    bass: 'D2 C2 Bb1 A1 | G1 F2 Eb2 A1',
    songs: [
      'A4:2 Bb4:1 A4:1 | G4:2 F4:2 | D5:2 C5:1 Bb4:1 | A4:3 .:1 | Bb4:2 C5:1 Bb4:1 | A4:2 F4:2 | G4:2 F4:1 Eb4:1 | E4:2 C#4:2',
      '.:1 A3:1 D4:1 E4:1 | F4:2 E4:1 D4:1 | D4:2 F4:1 D4:1 | C#4:2 E4:1 A3:1 | Bb3:2 D4:1 G4:1 | F4:2 D4:1 A3:1 | Bb3:2 G3:1 Bb3:1 | A3:2 G3:1 E3:1',
    ],
    bed(s, t) {
      s.channels({ ...CALM, lute: [-30, { echo: 0.7 }], drum: [-28, { echo: 0.9 }] });
      R.lowWaves(s, t, { vel: 0.42 });
      R.strungPad(s, t, { top: 58, vel: 0.36 });
      R.broken(s, t, { draw: '0 2 1 3 2 1 3 2', from: 'D3', vel: 0.4, rise: 0.05 });
      R.farDrums(s, { f: 50, vel: 0.5, every: 4 });
      R.rust(s, {
        sung: [
          [1, 2, 'A4', 3.6],
          [5, 1, 'D5', 3.4],
        ],
      });
      for (const [b, beat, m, v] of [
        [0, 0, 'D3', 1],
        [2, 0, 'D3', 0.6],
        [4, 0, 'A2', 0.9],
        [6, 0, 'A2', 0.55],
      ])
        s.play('bell', O.bell(s.r, m, v), b, beat);
    },
    song1(s, t) {
      s.channels({ ...SOLO, extra: [-32, { echo: 1 }] });
      R.tune(s, t.songs[0], 'lute', { pan: 0.05 });
      s.sing(
        'extra',
        t.songs[0].filter((n) => n.dur >= 2),
        (n, dur) => O.glass(s.r, n.m + 12, dur * 1.1),
        { pan: -0.4 },
      );
    },
    song2(s, t) {
      s.channels(SOLO);
      R.solo(s, t.songs[1]);
    },
    pulse(s, t) {
      s.channels(TENSE);
      R.ticking(s, t, { draw: '0 0 0 0+', vel: 0.5 });
      R.pulse(s, 'X......xX.......', { f: 48 });
      R.shivering(s, t, { top: 'D5' });
    },
    war1(s, t) {
      s.channels(WAR);
      R.running(s, t, '0 . 2 . 3 . 2 . 1 . 2 . 3 2 1 0+', { high: 4 });
      R.warDrums(s, { taiko: 'B.....b.B...b.b.', toms: '......xx......xx', sticks: 'X..xX..xX..xX.xx' });
      R.lowBrass(s, t, { hold: 3.4, hits: [], vel: 0.85 });
      R.bassline(s, t, { g: 0.45 });
      R.menSing(s, shift(first(t.songs[0]), -12));
      R.hornsSing(s, phrase('F3:4 | D3:4 | F3:4 | E3:4 | G3:4 | A3:4 | G3:4 | A3:2 G3:2', 4));
      R.womenSing(s, second(t.songs[0]), { bar: 4, choir: 'alto', up: 12 });
      R.heldChoir(s, t, { top: 65 });
      R.snares(s, 'X.....x.X...x.x.', { from: 4, g: 0.8 });
      R.crashes(s);
    },
    war2(s, t) {
      s.channels(WAR);
      R.running(s, t, '0 0 . 0 2 . 0 0 3 . 2 . 1 2 1 0-', { high: 4, accents: 'X..XX..XX..XX.xx' });
      R.warDrums(s, { taiko: 'B..bb.B.B..bb.b.', toms: '...x...x...x.xxx', sticks: 'X.xxX.xxX.xxX.xx' });
      R.lowBrass(s, t, {
        hold: 1.6,
        hits: [
          [3, '0'],
          [3.5, '0-'],
        ],
      });
      R.bassline(s, t);
      R.hornsSing(s, first(t.songs[1]), { vel: 0.92, channel: 'brass' });
      R.flourish(s, t, '3 2 1 2 3 2 1 2 4 3 2 3 4 3 2 1', { to: 4, top: 'D5' });
      R.womenSing(s, second(t.songs[1], 12), { bar: 4 });
      R.heldChoir(s, t, { top: 65 });
      R.snares(s, 'X..xX..xX..xX.xx', { from: 4, g: 0.8 });
      R.crashes(s);
    },
  },

  // A partitura que o usuário aprovou, inteira
  cripta: {
    bpm: [76, 76],
    chords: 'Dm Bb Gm A | Dm C Eb A7',
    bass: 'D2 Bb1 G1 A1 | D2 C2 Eb2 A1',
    songs: [
      'A3:2 Bb3:1 A3:1 | G3:2 F3:2 | G3:1 A3:1 Bb3:1 C#4:1 | D4:2 C#4:2 | D4:2 E4:1 F4:1 | E4:2 C4:2 | Eb4:2 D4:1 Bb3:1 | C#4:3 .:1',
      '.:2 A3:1 D4:1 | D4:2 F4:1 D4:1 | Bb3:2 G3:2 | A3:3 .:1 | .:1 A3:1 D4:1 F4:1 | G4:2 E4:2 | G4:2 F4:1 Eb4:1 | E4:2 C#4:1 A3:1',
    ],
    bed(s, t) {
      s.channels(CALM);
      R.lowWaves(s, t);
      R.hum(s, t);
      R.broken(s, t, { beats: [0, 2, 2.5, 3], skip: [0, 4] });
      R.farDrums(s);
      R.rust(s, {
        links: [
          [0, 2.4, 7],
          [2, 3.2, 5],
          [5, 1.6, 6],
        ],
        sung: [
          [1, 1.2, 'D5', 3.4],
          [3, 2.4, 'C#5', 3],
          [6, 0.5, 'Bb4', 3],
        ],
      });
      s.play('bell', O.bell(s.r, 'D3', 1), 0);
      s.play('bell', O.bell(s.r, 'A2', 0.8), 4);
      R.throat(s);
    },
    song1(s, t) {
      s.channels(SOLO);
      R.solo(s, t.songs[0]);
    },
    song2(s, t) {
      s.channels(SOLO);
      R.tune(s, t.songs[1], 'horn');
    },
    pulse(s, t) {
      s.channels(TENSE);
      R.ticking(s, t);
      R.pulse(s, 'X......x........');
      R.shivering(s, t);
    },
    war1(s, t) {
      s.channels(WAR);
      R.running(s, t, '0 0 2 0 2+ 0 2 0 1 0 0+ 0 1 0+ 0 0-');
      R.warDrums(s, { taiko: 'B..b..B.B..b..b.', toms: '..x.xx...xx..xxx', sticks: 'X.xxX.xxX.xXxxxx' });
      R.snares(s, '....X..x..x.X..x', { from: 4 });
      R.lowBrass(s, t);
      R.riffGuitars(s, t, 'X.............mm');
      R.bassline(s, t);
      R.fullOrgan(s, t);
      R.menSing(s, first(t.songs[0]));
      R.hornsSing(s, phrase('F3:2 G3:1 F3:1 | D3:4 | D3:3 E3:1 | E3:4 | A3:4 | G3:4 | G3:4 | A3:2 G3:2', 4));
      R.womenSing(s, second(t.songs[0], 12), { bar: 4 });
      R.heldChoir(s, t);
      R.crashes(s);
    },
    war2(s, t) {
      s.channels(WAR);
      R.running(s, t, '0 . 0 0 2 . 0 0 3 . 2 0 1 0 0+ 0-', { high: 4, accents: 'X..xX..xX..xX.xx' });
      R.warDrums(s, { taiko: 'B.b.B..bB.b.B.bb', toms: '...x..xx...x.xxx', sticks: 'XxxXxxXxXxxXxxXx' });
      R.lowBrass(s, t, {
        hold: 1.6,
        hits: [
          [2, '0'],
          [2.75, '0'],
          [3.5, '0-'],
        ],
      });
      R.riffGuitars(s, t, 'X..mX...X..mX.mm');
      R.bassline(s, t);
      R.hornsSing(s, first(t.songs[1]), { vel: 0.95, channel: 'brass' });
      R.shouts(
        s,
        t,
        [
          [0, 0.8],
          [3, 0.8, 0.7],
        ],
        { to: 4, brass: false },
      );
      R.womenSing(s, second(t.songs[1], 12), { bar: 4 });
      R.heldChoir(s, t);
      R.snares(s, 'X..xX..xX..xX.xx', { from: 4, g: 0.8 });
      R.crashes(s);
    },
  },

  // Canto de presos: só homens, corrente batendo no lugar da caixa, um riff que não sai do lugar
  masmorras: {
    key: -3,
    bpm: [72, 86],
    chords: 'Dm Dm Eb/D Dm | Bb Gm Eb A',
    bass: 'D2 D2 D2 D2 | Bb1 G1 Eb2 A1',
    songs: [
      'A3:3 Bb3:1 | A3:2 G3:1 F3:1 | G3:2 Bb3:1 G3:1 | A3:3 .:1 | D4:3 C4:1 | Bb3:2 D4:1 Bb3:1 | G3:2 Bb3:1 Eb4:1 | C#4:2 A3:2',
      '.:1 D3:1 F3:1 A3:1 | Bb3:1 A3:3 | G3:2 F3:1 Eb3:1 | D3:3 .:1 | F3:2 D3:1 F3:1 | G3:2 A3:1 Bb3:1 | Bb3:2 G3:2 | A3:1 G3:1 E3:1 C#3:1',
    ],
    bed(s, t) {
      s.channels({ ...CALM, pad: [-30, { echo: 1.2, hp: 90 }], iron: [-33, { echo: 1 }], throat: [-30, { echo: 0.8 }], drum: [-25, { echo: 0.9 }] });
      R.throat(s, ['D1', 'A1'], { cut: 320 });
      R.lowWaves(s, t, { vel: 0.55, high: 0 });
      R.hum(s, t, { vowels: 'o', vel: 0.3, top: 50, parts: 2 });
      R.farDrums(s, { f: 46, vel: 0.65, every: 2 });
      // O passo de quem arrasta corrente, e uma porta que bate longe
      R.rust(s, {
        links: [
          [0, 2, 9],
          [1, 2, 6],
          [2, 2, 9],
          [3, 2.5, 5],
          [4, 2, 9],
          [5, 2, 6],
          [6, 2, 9],
          [7, 2.5, 7],
        ],
        sung: [
          [2, 0.5, 'Eb4', 4],
          [6, 0, 'G4', 3.4],
        ],
      });
      for (const [b, beat, f, v] of [
        [1, 0, 310, 0.8],
        [3, 3, 420, 0.5],
        [5, 0, 310, 0.8],
        [7, 1, 260, 0.6],
      ])
        s.play('iron', O.anvil(s.r, v, f), b, beat, 1.4, s.r.between(-0.7, 0.7));
    },
    song1(s, t) {
      s.channels(SOLO);
      R.tune(s, t.songs[0], 'men');
    },
    song2(s, t) {
      s.channels(SOLO);
      R.tune(s, t.songs[1], 'trombone');
    },
    pulse(s, t) {
      s.channels(TENSE);
      R.ticking(s, t, { draw: '0 . 0 0 . 0 0+ 0', vel: 0.6 });
      R.pulse(s, 'X..x..X.........', { f: 46 });
      R.mark(s, '....x.......x.x.', () => O.chains(s.r, 0.16, 5, [0.6, 1.4]), { pan: 0.3 });
      R.shivering(s, t, { top: 'D5', parts: 1 });
    },
    war1(s, t) {
      s.channels({ ...WAR, guitar: [-21, { echo: 0.12, room: 0.15 }], extra: [-23, { echo: 0.35, room: 0.4 }] });
      const steps = 'X..X..X.X..X..X.';
      R.running(s, t, ['0 0 0 0 0 0 0+ 0 0 0 0 0 0 0 0- 0', '0 0 0 0 0 0 0+ 0 1 0 0+ 1 0 0+ 0 0-'], { accents: steps, high: 6 });
      R.warDrums(s, { taiko: 'B..b..B.B..b..B.', toms: '....x.......x.xx' });
      R.mark(s, '....X.......X..x', (c) => O.chains(s.r, 0.14, c === 'X' ? 9 : 4, [0.8, 2.2]), { pan: -0.2 });
      R.snares(s, '....X.......X...');
      R.lowBrass(s, t, {
        hold: 1.4,
        hits: [
          [1.5, '0+'],
          [2, '0'],
          [2.75, '0'],
          [3.5, '0-'],
        ],
      });
      R.riffGuitars(s, t, 'X..m..X.X..m..mm');
      R.bassline(s, t);
      R.menSing(s, t.songs[0]);
      R.hornsSing(s, second(t.songs[0]), { bar: 4 });
      R.womenSing(s, second(t.songs[0], 12), { bar: 4, choir: null });
      R.crashes(s, { bells: null });
    },
    war2(s, t) {
      s.channels({ ...WAR, guitar: [-21, { echo: 0.12, room: 0.15 }], extra: [-21, { echo: 0.35, room: 0.4 }] });
      R.riffGuitars(s, t, 'X.mmX.mmX.mmX.X.');
      R.running(s, t, '0 . 0 0 0 . 0 0 0 . 0 0 0+ . 0 .', { high: 4, accents: 'X...X...X...X.X.' });
      R.warDrums(s, { taiko: 'B...B...B...B.bb', toms: '..xx..xx..xx.xxx' });
      R.mark(s, 'X...X...X...X...', () => O.anvil(s.r, 0.7, 330 * s.r.near(0.03)), { to: 4, pan: 0.25 });
      R.mark(s, '..X...X...X...XX', () => O.chains(s.r, 0.14, 7, [0.8, 2.2]), { pan: -0.3 });
      R.shouts(
        s,
        t,
        [
          [0, 0.9],
          [2, 0.9, 0.8],
        ],
        { to: 4, top: 62, words: 'oo' },
      );
      R.bassline(s, t);
      R.sing(s, 'brass', t.songs[1], 'trombone', { vel: 0.95, n: 4 });
      R.menSing(s, second(t.songs[0]), { bar: 4 });
      R.snares(s, '....X..x....X.xx', { from: 4 });
      R.crashes(s, { bells: null });
    },
  },

  // Missa: órgão de flautas, uma voz só na nave, depois o coral
  catedral: {
    key: 2,
    bpm: [63, 80],
    chords: 'Dm Gm/D A7/C# Dm | Bb F/A Gm A',
    bass: 'D2 D2 C#2 D2 | Bb1 A1 G1 A1',
    songs: [
      'A4:3 Bb4:1 | Bb4:2 A4:1 G4:1 | G4:2 F4:1 E4:1 | F4:3 .:1 | D5:2 C5:1 Bb4:1 | C5:2 A4:2 | Bb4:2 A4:1 G4:1 | A4:3 .:1',
      'F4:2 G4:1 A4:1 | Bb4:2 G4:2 | A4:2 G4:1 E4:1 | F4:3 .:1 | F4:1 G4:1 A4:1 Bb4:1 | A4:2 C5:2 | Bb4:1 A4:1 G4:2 | E4:3 .:1',
    ],
    bed(s, t) {
      s.channels({ ...CALM, pad: [-26, { echo: 0.9 }], bell: [-29, { echo: 1 }] });
      R.organPad(s, t);
      R.lowWaves(s, t, { vel: 0.4 });
      for (const [b, beat, m, v] of [
        [0, 0, 'D3', 1],
        [2, 0, 'A2', 0.5],
        [4, 0, 'D3', 0.8],
        [5, 2, 'F3', 0.45],
        [6, 0, 'G2', 0.6],
      ])
        s.play('bell', O.bell(s.r, m, v), b, beat);
      R.rust(s, {
        sung: [
          [3, 0.5, 'A5', 3.4],
          [7, 0, 'E5', 3.2],
        ],
      });
    },
    song1(s, t) {
      s.channels(SOLO);
      R.solo(s, t.songs[0], 'voice', { vowels: 'aoaeoa', vel: 0.64, pan: 0 });
    },
    song2(s, t) {
      s.channels({ solo: [-22.5, { echo: 1, hp: 90 }] });
      R.chorale(s, t, t.songs[1], { vowels: 'a', vel: 0.5 });
    },
    pulse(s, t) {
      s.channels(TENSE);
      R.ticking(s, t, { draw: '0 0 0 0 0 0 0 0', vel: 0.5 });
      R.pulse(s, 'X.....x.X.......', { sound: (v) => O.timpani(s.r, 'D2', v) });
      R.shivering(s, t, { top: 'F5' });
      t.bass.forEach((m, b) => s.play('extra', O.organ(s.r, m, s.beat * 3.6, O.PEDAL), b, 0, 0.7));
    },
    war1(s, t) {
      s.channels({ ...WAR, organ: [-20, { echo: 0.5 }], bell: [-22, { echo: 0.6 }], extra: [-23, { echo: 0.5 }] });
      R.running(s, t, '0 2 0 1 0 2 0 1 0 2 0 1 0+ 1 0 0-');
      R.flourish(s, t, ['0 1 2 3 2 1 2 1 0 1 2 3 4 3 2 1', '4 3 2 3 2 1 2 1 0 1 2 1 2 3 2 3'], { who: 'organ', channel: 'organ', top: 'D5', g: 0.5 });
      R.fullOrgan(s, t, { top: 62, g: 0.35 });
      R.warDrums(s, { taiko: 'B.....b.B..b..b.', toms: '...x..x....x..xx' });
      R.mark(s, 'X.......X.x.....', (c) => O.timpani(s.r, 'D2', c === 'X' ? 1 : 0.6));
      R.lowBrass(s, t, {
        hits: [
          [3, '0'],
          [3.5, '0'],
        ],
      });
      R.menSing(s, shift(first(t.songs[0]), -12), { vowels: 'a' });
      R.womenSing(s, t.songs[0]);
      R.heldChoir(s, t);
      R.bassline(s, t, { g: 0.4 });
      R.crashes(s);
      for (const b of [2, 6]) s.play('bell', O.bell(s.r, 'A3', 0.8), b);
    },
    war2(s, t) {
      s.channels({ ...WAR, organ: [-19, { echo: 0.5 }], bell: [-22, { echo: 0.6 }], extra: [-22, { echo: 0.4, room: 0.3 }] });
      // O coro e o órgão batem juntos; as cordas respondem correndo
      R.shouts(
        s,
        t,
        [
          [0, 0.9],
          [1.5, 0.45, 0.7],
          [2, 0.9, 0.9],
        ],
        { to: 4, words: 'aea' },
      );
      s.drum('X.....x.X.......', (_c, beat, b) => R.closeChord(s, t, b, 'organ', beat, 0.7 * s.beat), { to: 4 });
      R.flourish(s, t, '. . . . . . . . . . . . 1 2 3 4', { top: 'D5' });
      R.running(s, t, '0 0 1 0 2 0 1 0 0 0 1 0 2 1 0+ 0-', { from: 0, high: 4 });
      R.fullOrgan(s, t, { from: 4, top: 65, g: 0.42, stops: O.TUTTI });
      R.warDrums(s, { taiko: 'B..b..B.B..b..bb', toms: '......xx....xxxx', sticks: 'X.xxX.xxX.xxX.xx' });
      R.mark(s, 'X.....x.X.....x.', (c) => O.timpani(s.r, 'A1', c === 'X' ? 1 : 0.6));
      R.lowBrass(s, t, { from: 4, hold: 3.6, hits: [] });
      R.womenSing(s, t.songs[1]);
      R.heldChoir(s, t);
      R.snares(s, '....X..x....X.xx', { from: 4 });
      R.crashes(s);
    },
  },

  // Vertigem: o baixo escorrega de meio em meio tom e tudo é contado de três em três
  fosso: {
    key: -1,
    bpm: [69, 92],
    chords: 'Dm A/C# Dm/C G/B | Bb Dm/A Gm A',
    bass: 'D2 C#2 C2 B1 | Bb1 A1 G1 A1',
    songs: [
      'A3:2 Bb3:1 A3:1 | G3:2 E3:2 | F3:2 A3:2 | G3:2 B3:1 D4:1 | D4:2 Bb3:2 | A3:2 F3:2 | G3:1 A3:1 Bb3:1 G3:1 | A3:3 .:1',
      'F4:3 E4:1 | E4:2 C#4:2 | D4:3 C4:1 | B3:2 D4:2 | D4:2 F4:1 D4:1 | A3:2 D4:2 | Bb3:1 A3:1 G3:1 Bb3:1 | A3:2 C#4:2',
    ],
    bed(s, t) {
      s.channels({ ...CALM, low: [-28, { echo: 0.6 }], iron: [-36, { echo: 1.2 }], lute: [-29, { echo: 0.9 }] });
      R.lowWaves(s, t, { vel: 0.55, high: 0.4 });
      R.hum(s, t, { top: 57, vel: 0.34 });
      R.broken(s, t, { draw: '4 3 2 1', beats: [0, 0.75, 1.5, 2.25], from: 'D3', rise: 0, vel: 0.62 });
      R.drips(s, t);
      R.farDrums(s, { f: 44, vel: 0.6, every: 2 });
      R.throat(s, ['D1'], { cut: 200 });
      // De tempos em tempos, o fundo puxa
      for (const b of [3, 7]) s.play('throat', O.sub(s.bar, 73, 31, 0.9), b);
    },
    song1(s, t) {
      s.channels({ solo: [-23.5, { echo: 1.15, hp: 80 }] });
      R.tune(s, t.songs[0], 'horn', { vel: 0.5 });
    },
    song2(s, t) {
      s.channels(SOLO);
      R.solo(s, t.songs[1], 'cello', { vel: 0.7 });
    },
    pulse(s, t) {
      s.channels(TENSE);
      R.ticking(s, t, { draw: '0 . 0 . 0 . 0 1', vel: 0.55 });
      R.pulse(s, 'X..x..x.X..x..x.', { f: 50 });
      R.shivering(s, t, { top: 'A5' });
    },
    war1(s, t) {
      s.channels(WAR);
      const three = 'X..X..X..X..X.X.';
      R.running(s, t, '3 2 0 3 2 0 3 2 0 3 2 0 2 0 1 0', { accents: three, high: 4 });
      R.warDrums(s, { taiko: 'B..b..B..b..B.b.', toms: '..x..x..x..x.xxx', sticks: 'XxxXxxXxxXxxXxXx' });
      R.lowBrass(s, t, {
        hold: 1.4,
        hits: [
          [1.5, '0'],
          [2.25, '0'],
          [3, '0'],
          [3.5, '0-'],
        ],
      });
      R.riffGuitars(s, t, 'X..m..X..m..X.m.');
      R.bassline(s, t);
      R.menSing(s, first(t.songs[0]));
      R.hornsSing(s, phrase('F3:4 | E3:4 | F3:4 | D3:4 | F3:4 | F3:4 | D3:4 | E3:4', 4));
      R.womenSing(s, second(t.songs[1], 12), { bar: 4 });
      R.heldChoir(s, t);
      R.crashes(s);
    },
    war2(s, t) {
      s.channels(WAR);
      R.flourish(s, t, '4 3 2 1 0 -1 -2 -3 4 3 2 1 0 -1 -2 -3', { top: 'A5' });
      R.running(s, t, '0 . . 0 . . 0 . . 0 . . 0 . 0 0-', { accents: 'X..X..X..X..X.X.', high: 8 });
      R.warDrums(s, { taiko: 'B..B..B..b..B.b.', toms: '.xx.xx.xx.xx.xxx' });
      R.lowBrass(s, t, { hold: 3.4, hits: [] });
      R.bassline(s, t);
      R.riffGuitars(s, t, 'X..X..X..X..X.X.', { from: 4 });
      R.hornsSing(s, first(t.songs[0]), { vel: 0.95, channel: 'brass' });
      R.shouts(
        s,
        t,
        [
          [0, 0.6],
          [1.5, 0.6, 0.8],
          [3, 0.8, 0.9],
        ],
        { to: 4, brass: false },
      );
      R.womenSing(s, second(t.songs[1], 12), { bar: 4 });
      R.heldChoir(s, t);
      R.snares(s, 'X..x..X..x..X.xx', { from: 4, g: 0.8 });
      R.crashes(s);
    },
  },

  // A forja nunca para: bigorna, vapor e um trombone que manda no trabalho
  fundicao: {
    key: 1,
    bpm: [92, 98],
    chords: 'Dm Dm Bb C | Dm F Eb A',
    bass: 'D2 D2 Bb1 C2 | D2 F2 Eb2 A1',
    songs: [
      'A3:1.5 A3:.5 Bb3:1 A3:1 | G3:2 F3:2 | D3:1 F3:1 Bb3:2 | G3:2 E3:1 C3:1 | D3:1.5 D3:.5 F3:1 A3:1 | C4:2 A3:2 | Bb3:2 G3:1 Eb3:1 | E3:2 C#3:2',
      'D3:1 F3:1 A3:2 | A3:1 Bb3:1 A3:2 | F3:2 D3:2 | E3:2 G3:2 | A3:1 D4:1 A3:2 | C4:1 A3:1 F3:2 | G3:1 Bb3:1 Eb4:2 | C#4:3 .:1',
    ],
    bed(s, t) {
      s.channels({
        ...CALM,
        iron: [-30, { echo: 0.9, room: 0.5 }],
        drum: [-25, { echo: 0.5, room: 0.4 }],
        throat: [-30, { echo: 0.6 }],
        pad: [-31, { echo: 1 }],
        lute: [-29, { echo: 0.4, room: 0.4 }],
      });
      R.throat(s, ['D1', 'D2'], { cut: 340, dirt: 4 });
      R.lowWaves(s, t, { vel: 0.4, high: 0 });
      s.drum('X...x...X...x...', (c, beat, b) => s.play('drum', O.bassDrum(s.r, c === 'X' ? 0.7 : 0.45), b, beat));
      // Dois ferreiros que não batem juntos
      s.drum('X..x..x.....x...', (c, beat, b) => s.play('iron', O.anvil(s.r, c === 'X' ? 0.9 : 0.5, 1180 * s.r.near(0.02)), b, beat, 1, -0.55));
      s.drum('....x.......X..x', (c, beat, b) => s.play('iron', O.anvil(s.r, c === 'X' ? 0.7 : 0.4, 860 * s.r.near(0.02)), b, beat, 1, 0.6));
      for (const b of [1, 3, 5, 7]) s.play('iron', O.steam(s.r, 1.3, 0.5), b, 2, 1, b % 4 === 1 ? 0.7 : -0.7);
      s.drum('x.x.x.x.x.x.x.x.', (_c, beat, b) =>
        s.play(
          'lute',
          O.takes(s.r, `surdo ${t.bass[b]}`, 4, () => O.strings(s.r, t.bass[b] + 12, 0.2, { style: 'short', n: 4, vel: 0.4 })),
          b,
          beat,
          beat % 1 ? 0.6 : 1,
        ),
      );
      R.strungPad(s, t, { top: 57, vel: 0.3 });
    },
    song1(s, t) {
      s.channels({ solo: [-23, { echo: 0.6, room: 0.3, hp: 70 }] });
      R.tune(s, t.songs[0], 'trombone', { vel: 0.62 });
    },
    song2(s, t) {
      s.channels({ solo: [-23, { echo: 0.6, room: 0.2, hp: 70 }] });
      R.tune(s, t.songs[1], 'strings', { vel: 0.75 });
      R.tune(s, shift(t.songs[1], -12), 'strings', { vel: 0.75, side: 0.35 });
    },
    pulse(s, t) {
      s.channels(TENSE);
      R.ticking(s, t, { draw: '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0+ 0', vel: 0.55 });
      R.pulse(s, 'X..x....X..x..x.', { f: 54 });
      R.mark(s, 'x.xxx.xxx.xxx.xx', (_c, i) => O.anvil(s.r, i % 4 ? 0.3 : 0.6, 2100), { pan: 0.4 });
      R.shivering(s, t, { top: 'A5', parts: 1 });
    },
    war1(s, t) {
      s.channels({
        ...WAR,
        guitar: [-20, { echo: 0.1, room: 0.15 }],
        extra: [-21, { echo: 0.3, room: 0.4 }],
        arrows: [-20.5, { echo: 0.25, room: 0.25 }],
      });
      R.riffGuitars(s, t, 'X.mmX.mmX.mX.mmm');
      R.running(s, t, ['0 0 0 0 1 0 0 0 0 0 0 1 0 0+ 0 0-', '0 0 0 0 1 0 0 0 2 0 1 0 0+ 0 0- 0'], { accents: 'X...X...X..X.X..', high: 6 });
      R.warDrums(s, { taiko: 'B...b...B..b.b..', toms: '..x...x...x...xx' });
      R.mark(s, '....X.......X...', () => O.anvil(s.r, 1, 1180 * s.r.near(0.02)), { pan: -0.35 });
      R.mark(s, 'x.......x..x....', () => O.anvil(s.r, 0.55, 820 * s.r.near(0.02)), { pan: 0.4 });
      R.snares(s, '....X.......X..x');
      R.lowBrass(s, t, {
        hold: 0,
        hits: [
          [0, '0'],
          [0.5, '0'],
          [2, '0'],
          [2.75, '0+'],
          [3.5, '0'],
        ],
      });
      R.bassline(s, t);
      R.menSing(s, t.songs[0]);
      R.sing(s, 'brass', second(t.songs[0]), 'trombone', { bar: 4, vel: 0.95, n: 4 });
      R.womenSing(s, second(t.songs[0], 24), { bar: 4, choir: null });
      R.crashes(s, { bells: null });
    },
    war2(s, t) {
      s.channels({
        ...WAR,
        guitar: [-20, { echo: 0.1, room: 0.15 }],
        extra: [-20.5, { echo: 0.35, room: 0.4 }],
        arrows: [-20, { echo: 0.25, room: 0.25 }],
      });
      // Quatro compassos de martelo e grito; depois a melodia por cima da máquina
      R.riffGuitars(s, t, 'X..X..X...X.X...', { to: 4 });
      R.riffGuitars(s, t, 'X.mmX.mmX.mmX.mm', { from: 4 });
      R.running(s, t, '0 . . 0 . . 0 . . . 0 . 0+ . 0 .', { to: 4, high: 0, accents: 'X..X..X...X.X.X.' });
      R.running(s, t, '0 2 0 1 0 2 0 1 0 2 0 1 0+ 1 0 0-', { from: 4 });
      R.warDrums(s, { taiko: 'B..B..B...B.B...', toms: '.x..x..xxx.x.xxx' });
      s.drum('X..X..X...X.X...', (_c, beat, b) => s.play('extra', O.anvil(s.r, 1, 1180 * s.r.near(0.02)), b, beat, 1, -0.3), { to: 4 });
      R.mark(s, '..x...x...x...x.', () => O.anvil(s.r, 0.6, 1500 * s.r.near(0.02)), { from: 4, pan: 0.4 });
      for (const b of [1, 3]) s.play('extra', O.steam(s.r, 0.9, 0.6), b, 3, 1, 0.5);
      R.shouts(
        s,
        t,
        [
          [0, 0.6],
          [1.5, 0.7, 0.9],
          [3, 0.7, 0.8],
        ],
        { to: 4, top: 65, words: 'oea' },
      );
      R.bassline(s, t);
      R.lowBrass(s, t, { from: 4, hold: 3.4, hits: [] });
      R.womenSing(s, second(t.songs[1], 12), { bar: 4 });
      R.heldChoir(s, t);
      R.snares(s, '....X..x....X.xx', { from: 4 });
      R.crashes(s, { bells: null });
    },
  },

  // Um jardim fechado e a lua: tudo gira em doze, como uma giga que ninguém mais dança
  claustro: {
    key: 3,
    bpm: [66, 88],
    chords: 'Dm Am/C Bb F/A | Gm Dm/F Em7b5 A7',
    bass: 'D2 C2 Bb1 A1 | G1 F2 E2 A1',
    songs: [
      'A4:3 Bb4:1 | A4:2 E4:2 | D5:3 C5:1 | C5:2 A4:2 | Bb4:2 A4:1 G4:1 | A4:2 F4:2 | G4:2 Bb4:1 G4:1 | A4:3 .:1',
      'D5:2 E5:1 F5:1 | E5:3 C5:1 | D5:2 F5:1 D5:1 | C5:3 A4:1 | Bb4:1 D5:1 G5:2 | F5:2 D5:2 | E5:2 D5:1 Bb4:1 | C#5:3 .:1',
    ],
    bed(s, t) {
      s.channels({ ...CALM, lute: [-26, { echo: 0.7 }], pad: [-30, { echo: 1 }], bell: [-34, { echo: 1 }] });
      R.broken(s, t, { draw: '0 1 2 3 2 1 0 1 2 3 2 1', from: 'D3', vel: 0.55, rise: 0.05 });
      R.lowWaves(s, t, { vel: 0.38, high: 0 });
      R.strungPad(s, t, { top: 60, vel: 0.34 });
      for (const [b, m] of [
        [0, 'D5'],
        [2, 'F5'],
        [4, 'D5'],
        [6, 'E5'],
      ])
        s.play('bell', O.bell(s.r, m, 0.7, 4), b, 0, 1, 0.3);
      R.rust(s, {
        sung: [
          [1, 1, 'E5', 3.2],
          [5, 2, 'A5', 3],
        ],
      });
    },
    song1(s, t) {
      s.channels(SOLO);
      R.solo(s, t.songs[0], 'voice', { part: 'alto', vowels: 'uoaou', vel: 0.62, pan: 0 });
    },
    song2(s, t) {
      s.channels(SOLO);
      R.solo(s, t.songs[1], 'violin', { vel: 0.62 });
    },
    pulse(s, t) {
      s.channels({ ...TENSE, extra: [-31, { echo: 0.5, room: 0.4 }] });
      R.ticking(s, t, { draw: '0 . 0 0 . 1 0 . 0 0 . 0+', vel: 0.55 });
      R.pulse(s, 'X....xX....x', { f: 56 });
      R.mark(s, 'x..x..x..x.x', (_c, i) => O.tambourine(s.r, i % 6 ? 0.4 : 0.7), { pan: 0.35 });
      R.shivering(s, t, { top: 'F5' });
    },
    war1(s, t) {
      s.channels({ ...WAR, extra: [-25, { echo: 0.35, room: 0.4 }] });
      const jig = 'X..X..X..X..';
      R.running(s, t, '0 0 2 0 0 1 0 0 2 1 0+ 0-', { accents: jig, high: 8 });
      R.flourish(s, t, ['0 1 2 3 2 1 0 1 2 3 2 1', '3 2 1 2 1 0 1 2 3 4 3 2'], { top: 'D5', g: 0.85 });
      R.warDrums(s, { taiko: 'B..b.bB..b.b', toms: '..x..x..x.xx' });
      R.mark(s, 'x.xx.xx.xx.x', (_c, i) => O.tambourine(s.r, i % 3 ? 0.5 : 0.9), { pan: 0.3 });
      R.lowBrass(s, t, {
        hold: 1.6,
        hits: [
          [2, '0'],
          [3.33, '0'],
        ],
      });
      R.bassline(s, t, { g: 0.45 });
      R.menSing(s, shift(first(t.songs[0]), -12));
      R.hornsSing(s, phrase('F3:4 | E3:4 | F3:4 | F3:4 | G3:4 | A3:4 | G3:4 | A3:2 G3:2', 4));
      R.womenSing(s, second(t.songs[0]), { bar: 4, up: 12 });
      R.heldChoir(s, t, { top: 65 });
      R.crashes(s, { bells: 'D4' });
    },
    war2(s, t) {
      s.channels({ ...WAR, extra: [-25, { echo: 0.35, room: 0.4 }], arrows: [-18.5, { echo: 0.3, room: 0.25 }] });
      R.flourish(s, t, ['3 2 1 0 1 2 3 2 1 0 1 2', '4 3 2 1 2 3 4 3 2 3 2 1'], { top: 'D5' });
      R.flourish(s, t, '0 1 2 1 2 3 2 1 0 1 2 1', { top: 'D4', g: 0.7 });
      R.running(s, t, '0 . 0 0 . 0 0 . 0 1 0 0+', { accents: 'X..X..X..X..', high: 8 });
      R.warDrums(s, { taiko: 'B.b..bB.bB.b', toms: '.x.xx..x.xxx' });
      R.mark(s, 'x.xx.xx.xx.x', (_c, i) => O.tambourine(s.r, i % 3 ? 0.5 : 0.9), { pan: 0.3 });
      R.bassline(s, t);
      R.lowBrass(s, t, { hold: 3.2, hits: [], vel: 0.85 });
      R.hornsSing(s, shift(first(t.songs[1]), -12), { vel: 0.95, channel: 'brass' });
      R.womenSing(s, second(t.songs[1]), { bar: 4 });
      R.heldChoir(s, t);
      R.crashes(s, { bells: 'D4' });
    },
  },

  // Dentro de um corpo: o coração marca, o baixo não sai do Ré e o coro se esfrega nele
  covil: {
    bpm: [58, 74],
    chords: 'Dm Eb/D Dm C#dim7/D | Bb/D Eb/D Gm/D A7',
    bass: 'D2 D2 D2 D2 | D2 D2 D2 A1',
    songs: [
      'D3:3 Eb3:1 | Eb3:2 G3:2 | F3:2 E3:1 D3:1 | C#3:2 E3:2 | D3:2 F3:2 | G3:2 Eb3:2 | Bb3:2 A3:1 G3:1 | A3:3 .:1',
      'A3:3 Bb3:1 | Bb3:2 G3:2 | A3:2 F3:2 | G3:2 E3:2 | F3:3 D3:1 | Eb3:3 G3:1 | D3:2 Bb3:2 | A3:3 .:1',
    ],
    bed(s, t) {
      s.channels({
        ...CALM,
        drum: [-22, { echo: 0.35, room: 0.3 }],
        throat: [-28, { echo: 0.6 }],
        pad: [-28, { echo: 1.2, hp: 90 }],
        iron: [-38, { echo: 1 }],
      });
      s.drum('X...X...', (_c, beat, b) => s.play('drum', O.heart(s.r, 0.9), b, beat));
      R.throat(s, ['D1', 'A1', 'Eb2'], { cut: 230, dirt: 3 });
      R.lowWaves(s, t, { vel: 0.5, high: 0 });
      R.hum(s, t, { vowels: 'uo', vel: 0.36, top: 55 });
      for (const [b, beat, dur, pan] of [
        [1, 1, 4, -0.7],
        [3, 2, 3.4, 0.7],
        [5, 0.5, 4.2, 0.5],
        [6, 3, 3, -0.6],
      ])
        s.play('iron', O.whispers(s.r, dur), b, beat, 1.3, pan);
      for (const b of [3, 7]) s.play('throat', O.sub(s.bar * 0.8, 62, 33, 0.7), b, 1);
    },
    song1(s, t) {
      s.channels(SOLO);
      R.tune(s, t.songs[0], 'men', { vowels: 'uo', vel: 0.58 });
    },
    song2(s, t) {
      s.channels(SOLO);
      R.solo(s, t.songs[1], 'cello', { vel: 0.66, vib: 1.5 });
    },
    pulse(s, t) {
      s.channels(TENSE);
      R.ticking(s, t, { draw: '0 . 0+ 0 . 0- 0 .', vel: 0.6 });
      R.pulse(s, 'X.x...X.x...X.x.', { f: 44 });
      R.shivering(s, t, { top: 'Eb5' });
    },
    war1(s, t) {
      s.channels({ ...WAR, taiko: [-14.5, { echo: 0.34, room: 0.35 }], guitar: [-21, { echo: 0.12, room: 0.15 }], extra: [-28, { echo: 0.9 }] });
      R.running(s, t, '0 0 0 0+ 0 0 1 0+ 0 0 0 0- 0 0+ 1 0+', { accents: 'X..XX.X.X..XX.X.', high: 6 });
      R.warDrums(s, { taiko: 'B.b...B.B.b..bB.', toms: '....xx......xxxx', f: 48 });
      R.lowBrass(s, t, {
        hold: 1.9,
        hits: [
          [2, '0'],
          [3, '0+'],
          [3.5, '0'],
        ],
      });
      R.riffGuitars(s, t, 'X.....m.X..mX.mm');
      R.bassline(s, t);
      R.fullOrgan(s, t, { g: 0.25 });
      R.menSing(s, t.songs[0]);
      R.hornsSing(s, second(t.songs[1], 0), { bar: 4 });
      R.womenSing(s, second(t.songs[0], 12), { bar: 4 });
      for (const pan of [-0.5, 0.5]) s.play('extra', O.whispers(s.r, 3.4 * s.bar), 0, 0, 1, pan);
      R.snares(s, '....X.......X..x', { from: 4 });
      R.crashes(s, { bells: 'D3' });
    },
    war2(s, t) {
      s.channels({
        ...WAR,
        taiko: [-14.5, { echo: 0.34, room: 0.35 }],
        guitar: [-20.5, { echo: 0.12, room: 0.15 }],
        extra: [-20, { echo: 0.5, room: 0.3 }],
      });
      R.shouts(
        s,
        t,
        [
          [0, 1.2],
          [2.5, 0.6, 0.8],
          [3.25, 0.6, 0.9],
        ],
        { to: 4, top: 65, words: 'oeo' },
      );
      R.riffGuitars(s, t, 'X.........X..X..', { to: 4 });
      R.riffGuitars(s, t, 'X.mmX.mmX.mmX.mm', { from: 4 });
      R.running(s, t, '0 0+ 0 0- 0 0+ 1 0+ 0 0+ 0 0- 0 1 0+ 0', { high: 4 });
      s.drum('X.......X.......', (_c, beat, b) => s.play('extra', O.heart(s.r, 1), b, beat, 1.2), { to: 4 });
      R.warDrums(s, { taiko: 'B.........B..B..', to: 4, fills: [3], f: 46 });
      R.warDrums(s, { taiko: 'B..bB.b.B..bB.bb', toms: '..x...xx..x.xxxx', from: 4, fills: [7], f: 50 });
      R.lowBrass(s, t, { from: 4, hold: 3.2, hits: [], floor: 33 });
      R.bassline(s, t);
      R.womenSing(s, second(t.songs[1], 12), { bar: 4 });
      R.heldChoir(s, t);
      R.snares(s, '....X..x....X.xx', { from: 4 });
      R.crashes(s, { bells: 'D3' });
    },
  },
};
