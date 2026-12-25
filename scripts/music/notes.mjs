// Notas, frases e acordes escritos em texto. Tudo se escreve em Ré menor; `setKey` leva a peça inteira para o tom da fase.

let key = 0;
/** Sobe (ou desce) tudo o que for lido daqui em diante, em semitons */
export const setKey = (semitones) => (key = semitones);

const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const LETTERS = 'CDEFGAB';
const bend = (accidental) => (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0);
const pcOf = (m) => ((m % 12) + 12) % 12;

/** 'Bb3' vira 58 (no tom da peça). Número passa direto: já foi lido */
export function note(s) {
  if (typeof s === 'number') return s;
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(s);
  if (!m) throw new Error(`nota: ${s}`);
  return 12 * (Number(m[3]) + 1) + LETTER[m[1]] + bend(m[2]) + key;
}
export const notes = (text) => text.trim().split(/\s+/).map(note);
export const hz = (m) => 440 * 2 ** ((note(m) - 69) / 12);

/**
 * 'A3:2 Bb3:1 .:1 | -:2 D4:2' vira [{ m, at, dur }], em tempos. `.` é pausa, `-` segura a nota anterior, `|` separa os
 * compassos: cada um tem de somar `beats`.
 */
export function phrase(text, beats) {
  const out = [];
  let at = 0;
  text.split('|').forEach((bar, i) => {
    const start = at;
    for (const piece of bar.trim().split(/\s+/)) {
      const [n, d = '1'] = piece.split(':');
      const dur = Number(d);
      if (n === '-') out[out.length - 1].dur += dur;
      else if (n !== '.') out.push({ m: note(n), at, dur });
      at += dur;
    }
    if (beats && Math.abs(at - start - beats) > 1e-6) throw new Error(`compasso ${i + 1} de "${text}": ${at - start} tempos, e não ${beats}`);
  });
  return out;
}

/** Tipos de acorde: [semitons, letras acima da fundamental] */
const KINDS = {
  '': [
    [0, 0],
    [4, 2],
    [7, 4],
  ],
  m: [
    [0, 0],
    [3, 2],
    [7, 4],
  ],
  5: [
    [0, 0],
    [7, 4],
  ],
  7: [
    [0, 0],
    [4, 2],
    [7, 4],
    [10, 6],
  ],
  m7: [
    [0, 0],
    [3, 2],
    [7, 4],
    [10, 6],
  ],
  maj7: [
    [0, 0],
    [4, 2],
    [7, 4],
    [11, 6],
  ],
  m6: [
    [0, 0],
    [3, 2],
    [7, 4],
    [9, 5],
  ],
  m7b5: [
    [0, 0],
    [3, 2],
    [6, 4],
    [10, 6],
  ],
  dim: [
    [0, 0],
    [3, 2],
    [6, 4],
  ],
  dim7: [
    [0, 0],
    [3, 2],
    [6, 4],
    [9, 6],
  ],
  sus4: [
    [0, 0],
    [5, 3],
    [7, 4],
  ],
  add9: [
    [0, 0],
    [2, 1],
    [4, 2],
    [7, 4],
  ],
};
const MINOR = { D: 2, E: 4, F: 5, G: 7, A: 9, B: 10, C: 0 };
const MAJOR = { D: 2, E: 4, F: 6, G: 7, A: 9, B: 11, C: 1 };

/** Acorde em cifra ('Gm7', 'A/C#'): notas, baixo e a escala daquele momento (a do tom, com as notas do acorde) */
export function chord(name, major = false) {
  const m = /^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/.exec(name);
  const kind = m && KINDS[m[3]];
  if (!kind) throw new Error(`acorde: ${name}`);
  const root = LETTER[m[1]] + bend(m[2]);
  const scale = { ...(major ? MAJOR : MINOR) };
  const pcs = kind.map(([semitones, up]) => {
    const pc = pcOf(root + semitones);
    scale[LETTERS[(LETTERS.indexOf(m[1]) + up) % 7]] = pc;
    return pc;
  });
  const bass = m[4] ? pcOf(LETTER[m[4]] + bend(m[5])) : pcs[0];
  if (m[4]) scale[m[4]] = bass;
  const move = (pc) => pcOf(pc + key);
  return { name, pcs: pcs.map(move), bass: move(bass), scale: new Set(Object.values(scale).map(move)), tonic: move(2) };
}
export const chords = (text, major) =>
  text
    .trim()
    .split(/[\s|]+/)
    .map((name) => chord(name, major));
/** Uma folha de partitura: acordes (um por compasso), o baixo deles e as melodias, já no tom da peça */
export const sheet = ({ chords: list, bass, songs = [], major }, beats) => ({
  chords: chords(list, major),
  bass: notes(bass.replaceAll('|', ' ')),
  songs: songs.map((song) => phrase(song, beats)),
});

/** A nota do acorde número `k` contando de `m` (0 = a primeira igual ou acima; negativos descem) */
export function chordTone(ch, m, k = 0) {
  const inside = (n) => ch.pcs.includes(pcOf(n)) || (k === 0 && pcOf(n) === ch.bass);
  while (!inside(m)) m++;
  for (let left = Math.abs(k); left;) if (ch.pcs.includes(pcOf((m += Math.sign(k))))) left--;
  return m;
}
/** A vizinha de `m` na escala daquele momento; abaixo da tônica é sempre a sensível */
export function neighbor(ch, m, dir) {
  if (dir < 0 && pcOf(m) === ch.tonic && !ch.pcs.includes(pcOf(m - 2))) return m - 1;
  do m += dir;
  while (!ch.scale.has(pcOf(m)));
  return m;
}
/** A nota do acorde mais perto de `m` */
export function nearest(ch, m) {
  for (let d = 0; ; d++) for (const n of [m - d, m + d]) if (ch.pcs.includes(pcOf(n))) return n;
}

/**
 * Desenho de notas sobre um acorde: `0` = a nota de partida, `1`, `2`... = as próximas notas do acorde (negativos descem),
 * `+` ou `-` no fim = a vizinha de cima ou de baixo, `.` = silêncio
 */
export const figure = (ch, from, text) =>
  text
    .trim()
    .split(/\s+/)
    .map((t) => {
      if (t === '.') return null;
      const [, k, side] = /^(-?\d+)([+-]?)$/.exec(t);
      const n = Number(k) === 0 ? note(from) : chordTone(ch, note(from), Number(k));
      return side ? neighbor(ch, n, side === '+' ? 1 : -1) : n;
    });

/** Quatro vozes: soprano e baixo dados, contralto e tenor nas notas do acorde logo abaixo do soprano */
export function voices(ch, soprano, bass) {
  const s = note(soprano);
  const under = (from) => {
    let n = from - 3;
    while (!ch.pcs.includes(pcOf(n))) n--;
    return n;
  };
  const a = under(s);
  return [s, a, under(a), note(bass)];
}
/** Junta as notas iguais que se seguem numa lista de uma nota por compasso */
export function tied(list) {
  const out = [];
  list.map(note).forEach((m, at) => {
    const last = out.at(-1);
    if (last?.m === m) last.dur++;
    else out.push({ m, at, dur: 1 });
  });
  return out;
}
