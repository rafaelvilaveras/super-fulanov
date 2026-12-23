// Música sintetizada na hora: "Ritual de guerra", 76 BPM, Ré menor harmônico (Dm - Bb - Gm - A), com tambores de
// guerra, coro, órgão, metais graves e guitarras doom. Introdução, depois em ciclo: tambores → marcha pesada → coro
// com a melodia. Duas camadas: exploração (calma) e combate (completa).

import { mixer, type Desk } from './Mixer';

/** A mesa enquanto as notas são marcadas */
let desk: Desk;
const noiseBuf: Record<'w' | 'p' | 'b', AudioBuffer> = {} as never;
const curves = new Map<number, Float32Array<ArrayBuffer>>();

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function G(v = 1) {
  const g = desk.ctx.createGain();
  g.gain.value = v;
  return g;
}
function BQ(type: BiquadFilterType, f: number, q = 0.7) {
  const b = desk.ctx.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  return b;
}
function curve(k: number) {
  k = Math.max(0.5, Math.round(k * 2) / 2);
  let c = curves.get(k);
  if (!c) {
    const n = 2048, d = Math.tanh(k);
    c = new Float32Array(n);
    for (let i = 0; i < n; i++) c[i] = Math.tanh(k * ((i / (n - 1)) * 2 - 1)) / d;
    curves.set(k, c);
  }
  return c;
}

/** Dois segundos de ruído branco, rosa e marrom, reaproveitados por todas as notas */
function makeNoise() {
  const sr = desk.ctx.sampleRate, len = sr * 2;
  for (const kind of ['w', 'p', 'b'] as const) {
    const buf = desk.ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, br = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'w') d[i] = w;
      else if (kind === 'p') {
        b0 = 0.997 * b0 + w * 0.029591;
        b1 = 0.985 * b1 + w * 0.032534;
        b2 = 0.95 * b2 + w * 0.048056;
        d[i] = (b0 + b1 + b2 + w * 0.05) * 2.2;
      } else {
        br = (br + 0.02 * w) / 1.02;
        d[i] = br * 3.5;
      }
    }
    noiseBuf[kind] = buf;
  }
}

// ------------------------------------------------------------------ vozes

interface Voice {
  t: number;
  /** Duração da queda depois do ataque (e da sustentação) */
  dur: number;
  vol: number;
  a?: number;
  hold?: number;
  /** Saturação (tanh) */
  drive?: number;
  /** Realce/corte de médios: [frequência, dB] */
  peak?: [number, number];
  lp?: number;
  lpTo?: number;
  lpTime?: number;
  pan?: number;
  /** Quanto vai para o eco de catedral */
  send?: number;
}
interface NoiseVoice extends Voice {
  color?: 'w' | 'p' | 'b';
  f: number;
  ft?: BiquadFilterType;
  q?: number;
}
interface OscVoice extends Voice {
  type?: OscillatorType;
  f: number;
  f2?: number;
  glide?: number;
}

/** Envelope + efeitos + saída de uma voz. Devolve o instante em que ela acaba. */
function route(n: AudioNode, p: Voice) {
  const c = desk.ctx;
  if (p.drive) {
    const s = c.createWaveShaper();
    s.curve = curve(p.drive);
    s.oversample = '2x';
    n.connect(s);
    n = s;
  }
  if (p.peak) {
    const f = BQ('peaking', p.peak[0], 1.2);
    f.gain.value = p.peak[1];
    n.connect(f);
    n = f;
  }
  if (p.lp) {
    const f = BQ('lowpass', p.lp, 0.8);
    if (p.lpTo) {
      f.frequency.setValueAtTime(p.lp, p.t);
      f.frequency.exponentialRampToValueAtTime(p.lpTo, p.t + (p.lpTime ?? 0.1));
    }
    n.connect(f);
    n = f;
  }
  const e = c.createGain(), t = p.t, a = p.a ?? 0.002, h = p.hold ?? 0;
  const vol = Math.max(0.0002, p.vol);
  e.gain.setValueAtTime(0.0001, t);
  e.gain.linearRampToValueAtTime(vol, t + a);
  if (h) e.gain.setValueAtTime(vol, t + a + h);
  e.gain.exponentialRampToValueAtTime(0.0001, t + a + h + p.dur);
  n.connect(e);
  let out: AudioNode = e;
  if (p.pan) {
    const sp = c.createStereoPanner();
    sp.pan.value = p.pan;
    e.connect(sp);
    out = sp;
  }
  out.connect(desk.music);
  if (p.send) out.connect(G(p.send)).connect(desk.musicEcho);
  return t + a + h + p.dur;
}

/** Ruído filtrado */
function N(p: NoiseVoice) {
  const s = desk.ctx.createBufferSource();
  s.buffer = noiseBuf[p.color ?? 'w'];
  s.loop = true;
  const f = BQ(p.ft ?? 'bandpass', p.f, p.q ?? 1);
  s.connect(f);
  const end = route(f, p);
  s.start(p.t, Math.random() * 1.5);
  s.stop(end + 0.05);
}

/** Oscilador com queda de altura */
function O(p: OscVoice) {
  const o = desk.ctx.createOscillator();
  o.type = p.type ?? 'sine';
  o.frequency.setValueAtTime(p.f, p.t);
  if (p.f2) o.frequency.exponentialRampToValueAtTime(p.f2, p.t + (p.glide ?? p.dur));
  const end = route(o, p);
  o.start(p.t);
  o.stop(end + 0.05);
}

/** FM: metal, clangor */
function FM(p: Voice & { f: number; ratio: number; index: number }) {
  const c = desk.ctx.createOscillator(), m = desk.ctx.createOscillator(), mg = desk.ctx.createGain();
  c.frequency.value = p.f;
  m.frequency.value = p.f * p.ratio;
  mg.gain.setValueAtTime(p.f * p.index, p.t);
  mg.gain.exponentialRampToValueAtTime(p.f * p.index * 0.05 + 1, p.t + p.dur);
  m.connect(mg).connect(c.frequency);
  const end = route(c, p);
  c.start(p.t);
  m.start(p.t);
  c.stop(end + 0.05);
  m.stop(end + 0.05);
}

/** Sino de igreja (parciais inarmônicos) */
function bell(t: number, note: number, vol: number) {
  const f = midi(note);
  const partials = [[0.5, 0.6, 1], [1, 1, 0.8], [1.183, 0.7, 0.6], [1.506, 0.5, 0.5], [2, 0.4, 0.4], [2.514, 0.25, 0.3], [2.662, 0.2, 0.25], [3.011, 0.15, 0.2]];
  for (const [r, a, d] of partials) O({ t, f: f * r, dur: 4 * d, vol: vol * a * 0.3, send: 0.5 });
  N({ t, f: f * 4, q: 3, dur: 0.03, vol: vol * 0.3 });
}

// ------------------------------------------------------------------ instrumentos

function kick(t: number, v: number) {
  O({ t, f: 150, f2: 42, glide: 0.07, dur: 0.35, vol: v, drive: 2 });
  N({ t, f: 4000, ft: 'highpass', dur: 0.006, vol: 0.4 * v });
}
function snare(t: number, v: number, send = 0.25) {
  N({ t, f: 1900, q: 0.7, dur: 0.17, vol: 0.8 * v, send });
  O({ t, type: 'triangle', f: 200, f2: 150, dur: 0.07, vol: 0.5 * v });
}
function hat(t: number, v: number) {
  N({ t, f: 8000, ft: 'highpass', dur: 0.025, vol: 0.25 * v });
}
function crash(t: number, v: number) {
  N({ t, f: 5000, ft: 'highpass', dur: 1.6, vol: 0.35 * v, send: 0.3 });
  FM({ t, f: 450, ratio: 3.7, index: 4, dur: 1.2, vol: 0.05 * v });
}
/** Tambor de guerra */
function taiko(t: number, v: number) {
  O({ t, f: 95, f2: 52, glide: 0.15, dur: 0.9, vol: 1.1 * v, drive: 1.5, send: 0.5 });
  N({ t, color: 'b', f: 250, ft: 'lowpass', dur: 0.3, vol: 0.6 * v });
  N({ t, f: 800, dur: 0.015, vol: 0.3 * v });
}

/** Liga vários osciladores num nó e dispara/encerra todos com a voz */
function stack(oscs: OscillatorNode[], into: AudioNode, t: number, voice: Voice) {
  const end = route(into, voice);
  for (const o of oscs) {
    o.start(t);
    o.stop(end + 0.05);
  }
}
function osc(type: OscillatorType, f: number, detune: number, into: AudioNode, gain = 1) {
  const o = desk.ctx.createOscillator();
  o.type = type;
  o.frequency.value = f;
  o.detune.value = detune;
  if (gain === 1) o.connect(into);
  else o.connect(G(gain)).connect(into);
  return o;
}

function bass(t: number, n: number, len: number, v: number, filt: number, drive: number) {
  const sum = G(0.5);
  stack([osc('sawtooth', midi(n), 0, sum), osc('square', midi(n) / 2, 0, sum)], sum, t, { t, a: 0.005, hold: len * 0.8, dur: 0.12, vol: v, drive, lp: filt, send: 0.02 });
}
/** Guitarra distorcida dobrada (esquerda/direita) */
function guitar(t: number, notes: number[], len: number, mute: boolean, v: number) {
  [-0.65, 0.65].forEach((pan, side) => {
    const sum = G(0.5), hp = BQ('highpass', 100);
    sum.connect(hp);
    const oscs = notes.map((n) => osc('sawtooth', midi(n), (side ? 7 : -7) + rnd(-3, 3), sum));
    stack(oscs, hp, t, { t, a: 0.003, hold: mute ? 0 : Math.max(0, len - 0.08), dur: mute ? 0.11 : 0.14, vol: v * 0.16, drive: 28, peak: [750, -6], lp: mute ? 950 : 3000, send: 0.12, pan });
  });
}
/** Coro por formantes */
function choir(t: number, notes: number[], len: number, v: number, vowel: 'a' | 'u') {
  const F = vowel === 'a' ? [[730, 1], [1090, 0.5], [2440, 0.22]] : [[440, 1], [1020, 0.3], [2240, 0.15]];
  const sum = G(0.3), lfo = desk.ctx.createOscillator(), lg = G(9);
  lfo.frequency.value = 4.8;
  lfo.connect(lg);
  const oscs = [lfo];
  for (const n of notes)
    for (const d of [-11, 0, 10]) {
      const o = osc('sawtooth', midi(n), d + rnd(-3, 3), sum);
      lg.connect(o.detune);
      oscs.push(o);
    }
  const form = G();
  for (const [ff, gg] of F) {
    const b = BQ('bandpass', ff, 8);
    sum.connect(b);
    b.connect(G(gg * 3)).connect(form);
  }
  stack(oscs, form, t, { t, a: Math.min(0.9, len * 0.4), hold: len * 0.6, dur: Math.max(0.6, len * 0.5), vol: v, send: 0.6 });
}
function organ(t: number, notes: number[], len: number, v: number) {
  const sum = G(0.15), oscs: OscillatorNode[] = [];
  for (const n of notes)
    for (const [h, a] of [[1, 1], [2, 0.7], [3, 0.5], [4, 0.4], [6, 0.2], [8, 0.15]]) oscs.push(osc('sine', midi(n) * h, 0, sum, a));
  stack(oscs, sum, t, { t, a: 0.08, hold: len, dur: 0.4, vol: v, send: 0.4 });
}
/** Metais graves: ataque que abre o filtro */
function brass(t: number, notes: number[], len: number, v: number) {
  const sum = G(0.25), oscs: OscillatorNode[] = [];
  for (const n of notes) for (const d of [-8, 8]) oscs.push(osc('sawtooth', midi(n - 12), d, sum));
  stack(oscs, sum, t, { t, a: 0.03, hold: len, dur: 0.3, vol: v, drive: 3, lp: 400, lpTo: 2200, lpTime: 0.12, send: 0.4 });
}

// ------------------------------------------------------------------ partitura

const CHORDS = [[50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52]];
const ROOTS = [38, 34, 31, 33];
/** Melodia do coro: [semicolcheia na frase de 4 compassos, nota, duração] */
const MELODY = [[0, 69, 8], [8, 70, 4], [12, 69, 4], [16, 67, 8], [24, 65, 8], [32, 67, 4], [36, 69, 4], [40, 70, 4], [44, 73, 4], [48, 74, 16]];
const TAIKO = 'B..b..B.B..b..b.';
const SECTIONS = [
  { bars: 2, k: 'I' },
  { bars: 4, k: 'A' },
  { bars: 4, k: 'B' },
  { bars: 4, k: 'C' },
];
const TOTAL_BARS = SECTIONS.reduce((a, s) => a + s.bars, 0);
const LOOP_FROM = 2;
const STEP = 60 / 76 / 4; // semicolcheia

function sectionAt(bar: number) {
  let b = bar < TOTAL_BARS ? bar : LOOP_FROM + ((bar - TOTAL_BARS) % (TOTAL_BARS - LOOP_FROM));
  for (const s of SECTIONS) {
    if (b < s.bars) return { k: s.k, bi: b };
    b -= s.bars;
  }
  return { k: 'A', bi: 0 };
}

let musicTimer = 0;
let nextTime = 0;
let step = 0;
/** Intensidade pedida (0 = exploração, 1 = combate) e a que vale no compasso atual */
let wanted = 1;
let barIntensity = 1;

function tick(step: number, t: number) {
  const bar = Math.floor(step / 16), s = step % 16, { k, bi } = sectionAt(bar);
  if (s === 0) barIntensity = wanted; // a troca de camada só acontece na virada do compasso
  const ch = CHORDS[bar % 4], r = ROOTS[bar % 4];
  if (s === 0) organ(t, [r, r + 7], 16 * STEP, 0.25);
  if (s === 0 && bi === 0) bell(t, 50, 0.6);
  if (k === 'I' || barIntensity === 0) {
    if (s === 0) {
      choir(t, ch.map((n) => n + 12), 16 * STEP, 0.3, 'u');
      taiko(t, 0.6);
      bass(t, r - 12, 16 * STEP, 0.25, 180, 3);
    }
    if (s === 8 && bar % 2) taiko(t, 0.35);
    return;
  }
  if (TAIKO[s] === 'B') taiko(t, 1);
  if (TAIKO[s] === 'b') taiko(t, 0.55);
  if (s === 0) {
    choir(t, ch.map((n) => n + 12), 16 * STEP, 0.4, 'a');
    bass(t, r - 12, 16 * STEP, 0.35, 250, 4);
  }
  if (k !== 'A') {
    if (s === 0) guitar(t, [r, r + 7, r + 12], 13 * STEP, false, 1);
    if (s === 14 || s === 15) guitar(t, [r, r + 7], STEP, true, 0.9);
    if (s === 0 || s === 6) brass(t, ch, (s === 0 ? 3 : 2) * STEP, 0.45);
    if (s === 4 || s === 12) snare(t, 1.1, 0.6);
    if (TAIKO[s] === 'B') kick(t, 0.9);
    if (s === 0 && bi === 0) crash(t, 1);
    if (s % 4 === 2) hat(t, 0.3);
  }
  if (k === 'C') {
    const n = MELODY.find((m) => m[0] === bi * 16 + s);
    if (n) choir(t, [n[1], n[1] - 12], n[2] * STEP, 0.45, 'a');
  }
}

function scheduleMusic() {
  const open = mixer();
  if (!open) return;
  desk = open;
  if (!noiseBuf.w) makeNoise();
  const now = desk.ctx.currentTime;
  if (nextTime < now - 0.2) nextTime = now + 0.05; // aba ficou em segundo plano: não tenta "recuperar" notas
  while (nextTime < now + 0.15) {
    tick(step, nextTime);
    nextTime += STEP;
    step++;
  }
}

/** Liga a música (se já estiver tocando, só ajusta a intensidade: ela segue sem recomeçar entre cenas) */
export function startMusic(intensity: 0 | 1 = 1) {
  wanted = intensity;
  if (musicTimer) return;
  step = 0;
  nextTime = 0;
  barIntensity = intensity;
  musicTimer = window.setInterval(scheduleMusic, 25);
}

/** 0 = exploração (calma), 1 = combate (completa); vale a partir do próximo compasso */
export function setMusicIntensity(intensity: 0 | 1) {
  wanted = intensity;
}

export function stopMusic() {
  window.clearInterval(musicTimer);
  musicTimer = 0;
}
