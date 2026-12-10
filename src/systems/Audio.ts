// Efeitos sonoros e música sintetizados na hora com WebAudio (sem arquivos de áudio).
// Estilo escolhido (versão 2, "Ritual de guerra"): tiros em camadas (estalo, corpo, estrondo grave e cauda)
// com eco longo de catedral; música lenta e pesada com tambores de guerra, coro, órgão, metais graves e
// guitarras doom. A música tem duas camadas: exploração (calma) e combate (completa).

import { getSetting, VOLUME_DEFAULT } from './Settings';
import { isTyping } from '../ui/typing';
import { weaponAct } from '../data/weapons';

let ctx: AudioContext | null = null;
let master: GainNode;
let sfxBus: GainNode;
let musBus: GainNode;
/** Entradas do eco por canal: seguem o volume do canal (o eco não passa pelos barramentos) */
let sfxSend: GainNode;
let musSend: GainNode;
let reverb: ConvolverNode;
let muted = false;
const noiseBuf: Record<'w' | 'p' | 'b', AudioBuffer> = {} as never;
const curves = new Map<number, Float32Array<ArrayBuffer>>();

/** Volume do efeito em andamento (tiros e explosões longe da câmera soam mais baixo) */
let level = 1;

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function G(v = 1) {
  const g = ctx!.createGain();
  g.gain.value = v;
  return g;
}
function BQ(type: BiquadFilterType, f: number, q = 0.7) {
  const b = ctx!.createBiquadFilter();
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

/** Resposta de impulso sintética: cauda longa e escura de catedral */
function makeReverb(sec: number, pow: number, damp: number) {
  const sr = ctx!.sampleRate, len = Math.floor(sr * sec), b = ctx!.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      lp += damp * (Math.random() * 2 - 1 - lp);
      d[i] = i < sr * 0.012 ? 0 : lp * Math.pow(1 - i / len, pow);
    }
  }
  const cv = ctx!.createConvolver();
  cv.buffer = b;
  cv.connect(G(0.6)).connect(master);
  return cv;
}

function ensure() {
  if (!ctx) {
    ctx = new AudioContext();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 8;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.2;
    master = G(0);
    master.connect(comp).connect(ctx.destination);
    sfxBus = G(0);
    sfxBus.connect(master);
    musBus = G(0);
    musBus.connect(master);
    const sr = ctx.sampleRate, len = sr * 2;
    for (const kind of ['w', 'p', 'b'] as const) {
      const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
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
    reverb = makeReverb(3.8, 2.2, 0.22);
    sfxSend = G(0);
    sfxSend.connect(reverb);
    musSend = G(0);
    musSend.connect(reverb);
    applyVolumes();
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

/** Ganho de um volume das opções: curva ao quadrado (soa linear ao ouvido); o padrão vale 1 */
const gainOf = (v: number) => (v / VOLUME_DEFAULT) ** 2;

/** Aplica os volumes das opções (GERAL, MÚSICA, EFEITOS) e o mudo do N. Chamar quando mudarem. */
export function applyVolumes() {
  if (!ctx) return;
  master.gain.value = muted ? 0 : 0.85 * gainOf(getSetting('volMaster'));
  const music = gainOf(getSetting('volMusic'));
  const effects = gainOf(getSetting('volSfx'));
  musBus.gain.value = 0.42 * music;
  musSend.gain.value = music;
  sfxBus.gain.value = 0.9 * effects;
  sfxSend.gain.value = effects;
}

/** Navegadores só liberam o som após uma interação; N liga/desliga o som (M abre o mapa). */
export function initAudio() {
  window.addEventListener('pointerdown', ensure);
  window.addEventListener('keydown', (e) => {
    ensure();
    if (e.code === 'KeyN' && !isTyping()) {
      muted = !muted;
      applyVolumes();
    }
  });
}

const ready = () => ctx !== null && ctx.state === 'running';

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
  hp?: number;
  pan?: number;
  /** Quanto vai para o eco de catedral */
  send?: number;
  music?: boolean;
}
interface NoiseVoice extends Voice {
  color?: 'w' | 'p' | 'b';
  f?: number;
  f2?: number;
  sweep?: number;
  ft?: BiquadFilterType;
  q?: number;
}
interface OscVoice extends Voice {
  type?: OscillatorType;
  f: number;
  f2?: number;
  glide?: number;
}

/** Saturação extra do estilo escolhido nos efeitos (a música controla a própria) */
const GRIT = 0.8;
/** Multiplicador do eco nos efeitos */
const SEND = 1.5;

/** Envelope + efeitos + saída de uma voz. Devolve o instante em que ela acaba. */
function route(n: AudioNode, p: Voice) {
  const c = ctx!;
  const drv = (p.drive ?? 0) + (p.music ? 0 : GRIT);
  if (drv > 0) {
    const s = c.createWaveShaper();
    s.curve = curve(drv);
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
  if (p.hp) {
    const f = BQ('highpass', p.hp);
    n.connect(f);
    n = f;
  }
  const e = c.createGain(), t = p.t, a = p.a ?? 0.002, h = p.hold ?? 0;
  const vol = Math.max(0.0002, p.vol * (p.music ? 1 : level));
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
  out.connect(p.music ? musBus : sfxBus);
  if (p.send) out.connect(G(p.send * (p.music ? 1 : SEND))).connect(p.music ? musSend : sfxSend);
  return t + a + h + p.dur;
}

/** Ruído filtrado */
function N(p: NoiseVoice) {
  const s = ctx!.createBufferSource();
  s.buffer = noiseBuf[p.color ?? 'w'];
  s.loop = true;
  let n: AudioNode = s;
  if (p.f) {
    const f = BQ(p.ft ?? 'bandpass', p.f, p.q ?? 1);
    if (p.f2) {
      f.frequency.setValueAtTime(p.f, p.t);
      f.frequency.exponentialRampToValueAtTime(p.f2, p.t + (p.sweep ?? p.dur));
    }
    n.connect(f);
    n = f;
  }
  const end = route(n, p);
  s.start(p.t, Math.random() * 1.5);
  s.stop(end + 0.05);
}

/** Oscilador com queda de altura */
function O(p: OscVoice) {
  const o = ctx!.createOscillator();
  o.type = p.type ?? 'sine';
  o.frequency.setValueAtTime(p.f, p.t);
  if (p.f2) o.frequency.exponentialRampToValueAtTime(p.f2, p.t + (p.glide ?? p.dur));
  const end = route(o, p);
  o.start(p.t);
  o.stop(end + 0.05);
}

/** FM: metal, clangor, sino */
function FM(p: Voice & { f: number; ratio: number; index: number }) {
  const c = ctx!.createOscillator(), m = ctx!.createOscillator(), mg = ctx!.createGain();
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

/** Estalos curtos espalhados (ossos, correntes, detritos, faíscas) */
function crackle(t: number, dur: number, n: number, vol: number, f1: number, f2: number) {
  for (let i = 0; i < n; i++) {
    const d = Math.random() * dur;
    N({ t: t + d, f: rnd(f1, f2), q: 2, dur: rnd(0.004, 0.016), vol: vol * rnd(0.4, 1) * (1 - (d / dur) * 0.6) });
  }
}

/** Voz (gemido, grunhido) por formantes */
function VOX(p: Voice & { f: number; f2?: number; glide?: number; form: [number, number][] }) {
  const o = ctx!.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(p.f, p.t);
  o.frequency.exponentialRampToValueAtTime(p.f2 ?? p.f, p.t + (p.glide ?? p.dur));
  const sum = G();
  for (const [f, g] of p.form) {
    const b = BQ('bandpass', f, 6);
    o.connect(b);
    b.connect(G(g * 2.5)).connect(sum);
  }
  const end = route(sum, p);
  o.start(p.t);
  o.stop(end + 0.05);
}

/** Sino de igreja (parciais inarmônicos) */
function bell(t: number, note: number, vol: number, music = false) {
  const f = midi(note);
  const partials = [[0.5, 0.6, 1], [1, 1, 0.8], [1.183, 0.7, 0.6], [1.506, 0.5, 0.5], [2, 0.4, 0.4], [2.514, 0.25, 0.3], [2.662, 0.2, 0.25], [3.011, 0.15, 0.2]];
  for (const [r, a, d] of partials) O({ t, f: f * r, dur: 4 * d, vol: vol * a * 0.3, send: 0.5, music });
  N({ t, f: f * 4, q: 3, dur: 0.03, vol: vol * 0.3, music });
}

// ------------------------------------------------------------------ efeitos

interface Gun {
  click?: number;
  clickF?: number;
  crackF?: number;
  crackQ?: number;
  crack?: number;
  crackVol?: number;
  boomF?: number;
  boomF2?: number;
  boom?: number;
  boomVol?: number;
  tail?: number;
  tailVol?: number;
}
/** Proporções do estilo: estrondo mais forte e longo, cauda longa */
const BOOM = 1.35, BOOM_LEN = 1.5, TAIL_LEN = 2, CRACK = 0.85;

/** Tiro em camadas: estalo, corpo, estrondo grave, cauda na sala e subgrave */
function gun(t: number, g: Gun) {
  const r = 1 + (Math.random() - 0.5) * 0.08;
  const boom = g.boom ?? 0.18;
  N({ t, f: g.clickF ?? 3500, ft: 'highpass', dur: 0.006, vol: g.click ?? 0.9 });
  N({ t, f: (g.crackF ?? 1500) * r * CRACK, q: g.crackQ ?? 0.9, dur: g.crack ?? 0.08, vol: g.crackVol ?? 0.8, drive: 1.5 });
  O({ t, f: (g.boomF ?? 140) * r, f2: g.boomF2 ?? 45, glide: 0.1, dur: boom * BOOM_LEN, vol: (g.boomVol ?? 0.9) * BOOM, drive: 2 });
  N({ t: t + 0.004, color: 'p', f: 1000, ft: 'lowpass', dur: (g.tail ?? 0.35) * TAIL_LEN, vol: g.tailVol ?? 0.25, send: 0.6 });
  O({ t, f: 60, f2: 30, glide: 0.2, dur: (0.4 * boom) / 0.18, vol: 0.6 });
}

/** Bomba da escopeta: clack-clack */
function shotgunPump(t: number) {
  N({ t, f: 1600, q: 2, dur: 0.03, vol: 0.45 });
  FM({ t, f: 850, ratio: 2.3, index: 3, dur: 0.08, vol: 0.12 });
  N({ t: t + 0.13, f: 2300, q: 2, dur: 0.025, vol: 0.5 });
  FM({ t: t + 0.13, f: 1250, ratio: 1.7, index: 2, dur: 0.1, vol: 0.12 });
}

function explosion(t: number, big: boolean) {
  N({ t, f: 1500, ft: 'highpass', dur: 0.03, vol: 1 });
  O({ t, f: big ? 85 : 120, f2: 26, glide: big ? 0.5 : 0.3, dur: (big ? 1.2 : 0.5) * BOOM_LEN, vol: 1.2 * BOOM, drive: 3 });
  N({ t, color: 'b', f: big ? 700 : 1100, f2: big ? 110 : 200, ft: 'lowpass', sweep: big ? 1.6 : 0.7, dur: (big ? 1.8 : 0.8) * TAIL_LEN, vol: big ? 1 : 0.7, send: 0.5 });
  N({ t, f: 900, q: 0.7, dur: big ? 0.25 : 0.12, vol: 0.6, drive: 3 });
  crackle(t + 0.05, big ? 1.2 : 0.5, big ? 26 : 10, 0.25, 800, 4000);
  O({ t, f: 45, f2: 24, dur: big ? 1.6 : 0.8, vol: 0.8 });
}

const WEAPON_SFX: Record<string, (t: number) => void> = {
  // Pistola: estalo seco e curto, cápsula caindo
  pistol: (t) => {
    gun(t, { click: 0.6, crackF: 2800, crack: 0.035, crackVol: 0.7, boomF: 230, boomF2: 90, boom: 0.06, boomVol: 0.55, tail: 0.22, tailVol: 0.13 });
    FM({ t: t + rnd(0.25, 0.35), f: rnd(3300, 3900), ratio: 2.7, index: 1.2, dur: 0.1, vol: 0.04 });
  },
  saw: (t) => {
    O({ t, type: 'sawtooth', f: 52, f2: 64, glide: 0.3, a: 0.02, hold: 0.15, dur: 0.15, vol: 0.35, drive: 10, lp: 1600 });
    O({ t, type: 'square', f: 104, f2: 126, glide: 0.3, a: 0.02, hold: 0.15, dur: 0.15, vol: 0.12, drive: 4, lp: 1600 });
    N({ t, f: 2400, q: 3, a: 0.02, hold: 0.15, dur: 0.15, vol: 0.35 });
    crackle(t, 0.3, 10, 0.2, 3000, 7000);
  },
  mg: (t) => {
    gun(t, { click: 0.7, crackF: 2300, crack: 0.045, crackVol: 0.7, boomF: 190, boomF2: 65, boom: 0.08, boomVol: 0.7, tail: 0.18, tailVol: 0.16 });
    // Cápsula caindo
    if (Math.random() < 0.5) FM({ t: t + rnd(0.22, 0.32), f: rnd(3100, 3700), ratio: 2.7, index: 1.2, dur: 0.12, vol: 0.05 });
  },
  // Cano único: estampido mais seco, com a bomba
  shotgun: (t) => {
    gun(t, { click: 0.8, crackF: 1400, crackQ: 0.7, crack: 0.1, crackVol: 0.9, boomF: 145, boomF2: 48, boom: 0.22, boomVol: 0.85, tail: 0.55, tailVol: 0.26 });
    shotgunPump(t + 0.36);
  },
  // Cano duplo: dois tiros quase juntos, pesado, e o estalo de abrir a arma
  dshotgun: (t) => {
    gun(t, { click: 1, crackF: 1100, crackQ: 0.6, crack: 0.14, crackVol: 1, boomF: 125, boomF2: 38, boom: 0.32, boomVol: 1.1, tail: 0.75, tailVol: 0.32 });
    gun(t + 0.03, { crackF: 1000, crack: 0.12, crackVol: 0.7, boomF: 110, boomF2: 34, boom: 0.28, boomVol: 0.8, tail: 0.6, tailVol: 0.2 });
    N({ t: t + 0.55, f: 1400, q: 2, dur: 0.04, vol: 0.4 });
    FM({ t: t + 0.55, f: 700, ratio: 2.1, index: 2.5, dur: 0.1, vol: 0.1 });
  },
  grenade: (t) => {
    O({ t, f: 240, f2: 75, glide: 0.1, dur: 0.14, vol: 0.9 });
    N({ t, f: 520, q: 2, dur: 0.1, vol: 0.6 });
    N({ t, f: 3000, ft: 'highpass', dur: 0.01, vol: 0.4 });
    N({ t, color: 'p', f: 700, ft: 'lowpass', dur: 0.25 * TAIL_LEN, vol: 0.15, send: 0.3 });
    FM({ t: t + 0.3, f: 1300, ratio: 1.5, index: 2, dur: 0.08, vol: 0.12 });
    N({ t: t + 0.3, f: 2500, dur: 0.02, vol: 0.25 });
  },
  rocket: (t) => {
    O({ t, f: 120, f2: 45, glide: 0.18, dur: 0.25, vol: 0.9 * BOOM });
    N({ t, f: 600, f2: 2600, sweep: 0.45, q: 1.4, a: 0.03, dur: 0.6, vol: 0.55, send: 0.25 });
    N({ t: t + 0.02, f: 3500, ft: 'highpass', a: 0.05, dur: 0.5, vol: 0.14 });
    N({ t, f: 2500, ft: 'highpass', dur: 0.012, vol: 0.6 });
  },
  lightning: (t) => {
    crackle(t, 0.16, 10, 0.35, 1800, 6500);
    O({ t, type: 'sawtooth', f: 55 * rnd(1, 1.1), hold: 0.02, dur: 0.16, vol: 0.22, drive: 6, lp: 2200 });
    O({ t, type: 'square', f: 110, dur: 0.12, vol: 0.06, lp: 1500 });
    N({ t, f: 5000, ft: 'highpass', dur: 0.14, vol: 0.08 });
  },
  rail: (t) => {
    N({ t, f: 3000, ft: 'highpass', dur: 0.025, vol: 1 });
    O({ t, f: 95, f2: 32, glide: 0.35, dur: 0.45 * BOOM_LEN, vol: BOOM, drive: 2 });
    O({ t, f: 2800, f2: 160, glide: 0.35, dur: 0.5, vol: 0.18 });
    FM({ t, f: 520, ratio: 1.41, index: 3, dur: 1.3 * TAIL_LEN, vol: 0.16, send: 0.5 });
    N({ t: t + 0.01, color: 'p', f: 800, ft: 'lowpass', dur: TAIL_LEN, vol: 0.25, send: 0.5 });
  },
  plasma: (t) => {
    O({ t, type: 'square', f: 230, f2: 70, glide: 0.1, dur: 0.12, vol: 0.3, lp: 1300, drive: 3 });
    N({ t, f: 3200, f2: 700, sweep: 0.1, q: 1.5, dur: 0.11, vol: 0.4 });
    O({ t, f: 95, f2: 40, dur: 0.14, vol: 0.55 * BOOM });
    N({ t, color: 'p', f: 600, ft: 'lowpass', dur: 0.2 * TAIL_LEN, vol: 0.1, send: 0.25 });
  },
  disintegrator: (t) => {
    N({ t, f: 2500, ft: 'highpass', dur: 0.03, vol: 1 });
    O({ t, f: 75, f2: 22, glide: 1, dur: 1.4 * BOOM_LEN, vol: 1.1 * BOOM, drive: 2 });
    O({ t, type: 'sawtooth', f: 58, f2: 28, glide: 0.9, dur: 1, vol: 0.35, drive: 9, lp: 900 });
    N({ t, color: 'b', f: 500, ft: 'lowpass', dur: 1.6 * TAIL_LEN, vol: 0.8, send: 0.4 });
    FM({ t, f: 170, ratio: 1.37, index: 6, dur: 1.6, vol: 0.18, send: 0.6 });
    crackle(t + 0.05, 0.9, 18, 0.25, 600, 3000);
  },
};

/** Evita empilhar o mesmo som no mesmo instante (vários acertos/tiros no mesmo quadro) */
const lastPlay = new Map<string, number>();
function play(key: string, fn: (t: number) => void, vol = 1) {
  if (!ready() || vol <= 0.01) return;
  const now = ctx!.currentTime;
  if (now - (lastPlay.get(key) ?? -1) < 0.025) return;
  lastPlay.set(key, now);
  level = vol;
  try {
    fn(now + 0.005);
  } finally {
    level = 1;
  }
}
/** Bolha: seno que sobe rápido */
const bloop = (t: number, f: number, vol: number, dur = 0.05) => O({ t, f, f2: f * 2.2, glide: dur, dur, vol });

/** Magias do Ato 2 (versão "Líquido": respingos, bolhas e estalos molhados) */
const MAGIC_SFX: Record<string, (t: number) => void> = {
  // Chicote: zunido molhado subindo e estalo seco quando estica (~0,1 s), com respingo
  saw: (t) => {
    N({ t, f: 500, f2: 2600, sweep: 0.1, q: 1.4, a: 0.02, dur: 0.09, vol: 0.35 });
    N({ t: t + 0.1, f: 4200, ft: 'highpass', dur: 0.018, vol: 0.9, drive: 2 });
    O({ t: t + 0.1, f: 1800, f2: 600, dur: 0.03, vol: 0.25 });
    N({ t: t + 0.11, color: 'p', f: 2200, f2: 600, ft: 'lowpass', dur: 0.12, vol: 0.35, send: 0.3 });
    bloop(t + 0.12, rnd(600, 900), 0.12);
  },
  shotgun: (t) => {
    N({ t, color: 'p', f: 3000, f2: 500, ft: 'lowpass', sweep: 0.2, dur: 0.28, vol: 0.8, send: 0.3 });
    for (let i = 0; i < 3; i++) bloop(t + rnd(0, 0.08), rnd(400, 900), 0.18);
    O({ t, f: 130, f2: 50, dur: 0.15, vol: 0.7 });
  },
  dshotgun: (t) => {
    N({ t, color: 'p', f: 3500, f2: 400, ft: 'lowpass', sweep: 0.25, dur: 0.38, vol: 0.95, send: 0.4 });
    for (let i = 0; i < 6; i++) bloop(t + rnd(0, 0.14), rnd(350, 1000), 0.16);
    O({ t, f: 110, f2: 40, dur: 0.22, vol: 0.9 });
  },
  mg: (t) => {
    bloop(t, rnd(800, 1000), 0.35, 0.035);
    N({ t, f: 5000, ft: 'highpass', dur: 0.012, vol: 0.3 });
    N({ t, color: 'p', f: 1200, ft: 'lowpass', dur: 0.05, vol: 0.2 });
  },
  grenade: (t) => {
    O({ t, f: 180, f2: 700, glide: 0.12, dur: 0.16, vol: 0.5 });
    N({ t, color: 'p', f: 900, ft: 'lowpass', dur: 0.12, vol: 0.35 });
    bloop(t + 0.1, 600, 0.15, 0.08);
  },
  rocket: (t) => {
    N({ t, color: 'p', f: 400, f2: 1800, sweep: 0.3, q: 1.2, dur: 0.45, vol: 0.6, send: 0.4 });
    O({ t, f: 95, f2: 55, dur: 0.35, vol: 0.7 });
    for (let i = 0; i < 5; i++) bloop(t + 0.05 + i * 0.06, rnd(300, 700), 0.12);
  },
  lightning: (t) => {
    FM({ t, f: 170, ratio: 3.1, index: 6, dur: 0.09, vol: 0.3 });
    crackle(t, 0.08, 5, 0.25, 3000, 7000);
    bloop(t, rnd(600, 900), 0.08, 0.04);
  },
  rail: (t) => {
    N({ t, f: 3200, f2: 400, q: 3, dur: 0.22, vol: 0.6, send: 0.4 });
    O({ t, f: 1400, f2: 200, dur: 0.25, vol: 0.3 });
    O({ t, f: 100, f2: 40, dur: 0.2, vol: 0.8 });
    N({ t: t + 0.05, color: 'p', f: 1500, ft: 'lowpass', dur: 0.4, vol: 0.3 });
  },
  plasma: (t) => {
    O({ t, f: 500, f2: 1100, dur: 0.12, vol: 0.3 });
    O({ t, type: 'triangle', f: 760, f2: 1600, dur: 0.1, vol: 0.15 });
    bloop(t + 0.04, 900, 0.12);
  },
  disintegrator: (t) => {
    N({ t, color: 'p', f: 200, f2: 2200, sweep: 0.6, q: 1.5, dur: 0.9, vol: 0.7, send: 0.6 });
    O({ t, f: 65, f2: 28, dur: 1.1, vol: 0.9 });
    for (let i = 0; i < 10; i++) bloop(t + i * 0.07, rnd(250, 900), 0.12, 0.07);
  },
};

/** Cria um efeito com chave própria para o limitador */
const fx = (key: string, fn: (t: number) => void) => () => play(key, fn);

export const sfx = {
  /** `vol` < 1 para tiros longe da câmera */
  weapon: (id: string, vol = 1) => {
    const fn = (weaponAct() === 2 && MAGIC_SFX[id]) || WEAPON_SFX[id];
    if (fn) play(`w-${id}`, fn, vol);
  },
  explode: (big: boolean, vol = 1) => play(big ? 'boom-big' : 'boom', (t) => explosion(t, big), vol),
  /** Munição/vida: chacoalhar de metal */
  item: fx('item', (t) =>
    [0, 0.05, 0.1].forEach((d, i) => {
      FM({ t: t + d, f: 1800 + i * 250 + rnd(0, 100), ratio: 2.4, index: 1.5, dur: 0.1, vol: 0.1 });
      N({ t: t + d, f: 3000, q: 2, dur: 0.015, vol: 0.25 });
    }),
  ),
  weaponSwitch: fx('switch', (t) => {
    N({ t, f: 2400, q: 2, dur: 0.02, vol: 0.35 });
    FM({ t, f: 1400, ratio: 1.5, index: 2, dur: 0.08, vol: 0.12 });
    N({ t: t + 0.08, f: 1800, q: 2, dur: 0.02, vol: 0.4 });
    FM({ t: t + 0.08, f: 1000, ratio: 1.7, index: 2.5, dur: 0.1, vol: 0.14 });
  }),
  wallHit: fx('wall', (t) => {
    N({ t, f: 2800, ft: 'highpass', dur: 0.02, vol: 0.35 });
    crackle(t, 0.05, 3, 0.2, 2000, 5000);
    // Ricochete de vez em quando
    if (Math.random() < 0.3) O({ t, f: rnd(3200, 4000), f2: 1700, glide: 0.25, dur: 0.25, vol: 0.05 });
  }),
  /** Armadura farfalhando */
  jump: fx('jump', (t) => {
    N({ t, f: 2600, q: 0.8, dur: 0.06, vol: 0.12 });
    crackle(t, 0.07, 4, 0.08, 4000, 8000);
    N({ t, color: 'p', f: 500, ft: 'lowpass', dur: 0.05, vol: 0.15 });
  }),
  doubleJump: fx('jump2', (t) => {
    N({ t, f: 350, f2: 1600, sweep: 0.18, q: 1.2, a: 0.03, dur: 0.18, vol: 0.3 });
    crackle(t, 0.08, 4, 0.08, 4000, 8000);
  }),
  /** Respiradouro: bolhas enchendo o fôlego */
  bubbles: fx('bubbles', (t) => {
    for (let i = 0; i < 6; i++) {
      const f = rnd(500, 1100);
      O({ t: t + i * 0.05 + rnd(0, 0.02), f, f2: f * 2.2, dur: 0.05, vol: 0.12 });
    }
  }),
  /** Investida (Ato 2): golpe de água rasgando */
  dash: fx('dash', (t) => {
    N({ t, color: 'p', f: 3000, f2: 500, ft: 'lowpass', sweep: 0.2, dur: 0.22, vol: 0.45 });
    N({ t, f: 900, f2: 2400, sweep: 0.12, q: 1.5, dur: 0.12, vol: 0.2 });
  }),
  /** Baque + placas da armadura */
  land: fx('land', (t) => {
    O({ t, f: 95, f2: 48, dur: 0.1, vol: 0.55 });
    N({ t, color: 'b', f: 450, ft: 'lowpass', dur: 0.09, vol: 0.4 });
    FM({ t: t + 0.01, f: 950, ratio: 2.3, index: 2, dur: 0.07, vol: 0.06 });
    crackle(t + 0.01, 0.06, 4, 0.07, 3500, 7000);
  }),
  /** Acerto em carne */
  enemyHit: fx('hit', (t) => {
    N({ t, color: 'p', f: 900, ft: 'lowpass', dur: 0.07, vol: 0.7 });
    O({ t, f: 130, f2: 60, dur: 0.08, vol: 0.6 });
    N({ t, f: 750, f2: 300, q: 4, dur: 0.1, vol: 0.4 });
  }),
  /** Tiro na cabeça: osso estalando */
  headshot: fx('head', (t) => {
    N({ t, f: 2600, q: 2, dur: 0.03, vol: 0.9, drive: 4 });
    crackle(t, 0.06, 5, 0.4, 1500, 4000);
    N({ t, f: 900, f2: 280, q: 5, dur: 0.14, vol: 0.5 });
    O({ t, f: 95, f2: 40, dur: 0.12, vol: 0.7 });
  }),
  /** Monstro morrendo: urro grave + baque úmido */
  enemyDie: fx('die', (t) => {
    VOX({ t, f: 90, f2: 45, glide: 0.6, a: 0.04, hold: 0.1, dur: 0.5, vol: 0.6, drive: 6, form: [[450, 1], [800, 0.6], [2300, 0.2]] });
    N({ t, f: 600, f2: 250, q: 3, dur: 0.2, vol: 0.5 });
    O({ t, f: 80, f2: 40, dur: 0.2, vol: 0.6 });
  }),
  /** Grunhido + armadura batendo */
  hurt: fx('hurt', (t) => {
    VOX({ t, f: 125, f2: 92, glide: 0.2, a: 0.015, dur: 0.2, vol: 0.7, drive: 2, form: [[520, 1], [880, 0.6], [2400, 0.2]] });
    N({ t, color: 'p', f: 1200, q: 1, dur: 0.15, vol: 0.15 });
    FM({ t, f: 700, ratio: 2.3, index: 3, dur: 0.15, vol: 0.12 });
    O({ t, f: 100, f2: 60, dur: 0.1, vol: 0.4 });
  }),
  /** Gemido longo, corpo caindo e armadura no chão */
  death: fx('death', (t) => {
    VOX({ t, f: 140, f2: 55, glide: 0.9, a: 0.03, hold: 0.3, dur: 0.8, vol: 0.8, drive: 3, form: [[650, 1], [1000, 0.5], [2500, 0.2]] });
    crackle(t + 0.2, 0.5, 10, 0.15, 300, 900);
    O({ t: t + 0.75, f: 90, f2: 40, dur: 0.3, vol: 0.9 });
    N({ t: t + 0.75, color: 'b', f: 400, ft: 'lowpass', dur: 0.3, vol: 0.7 });
    [0.78, 0.86, 0.95].forEach((d) => FM({ t: t + d, f: rnd(600, 900), ratio: 2.3, index: 3, dur: 0.15, vol: 0.12 }));
  }),
  /** Arma ou power-up: clangor + acorde sombrio */
  pickup: fx('pickup', (t) => {
    FM({ t, f: 220, ratio: 1.41, index: 5, dur: 1.1, vol: 0.25, send: 0.4 });
    [146.8, 174.6, 220, 293.7].forEach((f) => O({ t, type: 'sawtooth', f, a: 0.15, hold: 0.3, dur: 0.9, vol: 0.08, lp: 1400, send: 0.5 }));
    N({ t, color: 'b', f: 300, ft: 'lowpass', dur: 0.5, vol: 0.4 });
    O({ t, f: 70, f2: 40, dur: 0.5, vol: 0.6 });
  }),
  /** Checkpoint: sino de igreja */
  save: fx('save', (t) => {
    bell(t, 55, 0.9);
    O({ t, f: 98, a: 0.3, hold: 0.5, dur: 1.5, vol: 0.2, send: 0.4 });
  }),
  select: fx('select', (t) => {
    FM({ t, f: 620, ratio: 1.41, index: 1.5, dur: 0.07, vol: 0.15 });
    N({ t, f: 3000, ft: 'highpass', dur: 0.01, vol: 0.2 });
  }),
  confirm: fx('confirm', (t) => {
    O({ t, f: 110, f2: 55, dur: 0.45, vol: 0.7, drive: 2 });
    FM({ t, f: 220, ratio: 2.76, index: 3, dur: 0.9, vol: 0.15, send: 0.5 });
    N({ t, color: 'b', f: 400, ft: 'lowpass', dur: 0.2, vol: 0.4 });
  }),
  // Mecânicas de nível
  /** Portão: correntes, pedra arrastando e o baque no fim */
  gate: fx('gate', (t) => {
    crackle(t, 0.9, 30, 0.18, 2500, 6000);
    N({ t, color: 'b', f: 220, q: 2, a: 0.1, hold: 0.5, dur: 0.4, vol: 0.9 });
    O({ t, type: 'sawtooth', f: 62, f2: 80, glide: 0.9, a: 0.1, hold: 0.5, dur: 0.4, vol: 0.08, lp: 500 });
    O({ t: t + 1, f: 65, f2: 35, dur: 0.4, vol: 0.9 });
    N({ t: t + 1, color: 'b', f: 500, ft: 'lowpass', dur: 0.3, vol: 0.7, send: 0.4 });
    FM({ t: t + 1, f: 260, ratio: 2.4, index: 4, dur: 0.4, vol: 0.12, send: 0.4 });
  }),
  lever: fx('lever', (t) => {
    FM({ t, f: 480, ratio: 2.1, index: 3, dur: 0.15, vol: 0.2 });
    O({ t, type: 'sawtooth', f: 190, f2: 130, a: 0.02, dur: 0.25, vol: 0.08, lp: 900 });
    N({ t: t + 0.22, color: 'p', f: 600, ft: 'lowpass', dur: 0.08, vol: 0.5 });
    O({ t: t + 0.22, f: 110, f2: 60, dur: 0.12, vol: 0.5 });
  }),
  /** Olho rúnico: sopro crescente + acorde estranho */
  rune: fx('rune', (t) => {
    N({ t, f: 1400, q: 10, a: 0.5, dur: 0.4, vol: 0.5, send: 0.6 });
    [311.1, 440, 466.2].forEach((f) => O({ t, f, a: 0.6, hold: 0.2, dur: 1, vol: 0.12, send: 0.7 }));
    FM({ t: t + 0.6, f: 155.6, ratio: 3.01, index: 3, dur: 1.5, vol: 0.2, send: 0.6 });
  }),
  jumppad: fx('pad', (t) => {
    O({ t, f: 70, f2: 40, dur: 0.2, vol: 0.8 });
    N({ t, f: 300, f2: 3000, sweep: 0.3, q: 1, dur: 0.35, vol: 0.4 });
    FM({ t, f: 220, ratio: 7.1, index: 2, dur: 0.5, vol: 0.1 });
  }),
  /** Parede rachada desmoronando */
  crumble: fx('crumble', (t) => {
    N({ t, color: 'b', f: 900, f2: 150, ft: 'lowpass', sweep: 1.2, dur: 1.3, vol: 1, send: 0.4 });
    O({ t, f: 80, f2: 30, dur: 0.8, vol: 1, drive: 2 });
    crackle(t, 1.2, 35, 0.35, 500, 3500);
  }),
  key: fx('key', (t) => {
    FM({ t, f: 880, ratio: 3.5, index: 2, dur: 1.4, vol: 0.16, send: 0.5 });
    FM({ t: t + 0.06, f: 1320, ratio: 3.5, index: 2, dur: 1, vol: 0.1, send: 0.5 });
    crackle(t, 0.25, 8, 0.15, 3000, 7000);
  }),
  /** Corpo despedaçando: respingos úmidos e ossos */
  gib: fx('gib', (t) => {
    for (let i = 0; i < 5; i++) N({ t: t + Math.random() * 0.2, f: rnd(300, 1000), q: 3, dur: rnd(0.06, 0.16), vol: 0.55, drive: 2 });
    O({ t, f: 75, f2: 32, dur: 0.3, vol: 0.8 });
    crackle(t, 0.2, 8, 0.3, 1500, 3500);
  }),
};

// ------------------------------------------------------------------ música
// "Ritual de guerra", 76 BPM, Ré menor harmônico: Dm - Bb - Gm - A. Introdução, depois em ciclo:
// tambores → marcha pesada (guitarras doom, metais) → coro com a melodia.

const M = <T extends Voice>(p: T): T => ({ ...p, music: true });

function kick(t: number, v: number) {
  O(M({ t, f: 150, f2: 42, glide: 0.07, dur: 0.35, vol: v, drive: 2 }));
  N(M({ t, f: 4000, ft: 'highpass', dur: 0.006, vol: 0.4 * v }));
}
function snare(t: number, v: number, send = 0.25) {
  N(M({ t, f: 1900, q: 0.7, dur: 0.17, vol: 0.8 * v, send }));
  O(M({ t, type: 'triangle', f: 200, f2: 150, dur: 0.07, vol: 0.5 * v }));
}
function hat(t: number, v: number) {
  N(M({ t, f: 8000, ft: 'highpass', dur: 0.025, vol: 0.25 * v }));
}
function crash(t: number, v: number) {
  N(M({ t, f: 5000, ft: 'highpass', dur: 1.6, vol: 0.35 * v, send: 0.3 }));
  FM(M({ t, f: 450, ratio: 3.7, index: 4, dur: 1.2, vol: 0.05 * v }));
}
/** Tambor de guerra */
function taiko(t: number, v: number) {
  O(M({ t, f: 95, f2: 52, glide: 0.15, dur: 0.9, vol: 1.1 * v, drive: 1.5, send: 0.5 }));
  N(M({ t, color: 'b', f: 250, ft: 'lowpass', dur: 0.3, vol: 0.6 * v }));
  N(M({ t, f: 800, dur: 0.015, vol: 0.3 * v }));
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
  const o = ctx!.createOscillator();
  o.type = type;
  o.frequency.value = f;
  o.detune.value = detune;
  if (gain === 1) o.connect(into);
  else o.connect(G(gain)).connect(into);
  return o;
}

function bass(t: number, n: number, len: number, v: number, filt: number, drive: number) {
  const sum = G(0.5);
  stack([osc('sawtooth', midi(n), 0, sum), osc('square', midi(n) / 2, 0, sum)], sum, t, M({ t, a: 0.005, hold: len * 0.8, dur: 0.12, vol: v, drive, lp: filt, send: 0.02 }));
}
/** Guitarra distorcida dobrada (esquerda/direita) */
function guitar(t: number, notes: number[], len: number, mute: boolean, v: number) {
  [-0.65, 0.65].forEach((pan, side) => {
    const sum = G(0.5), hp = BQ('highpass', 100);
    sum.connect(hp);
    const oscs = notes.map((n) => osc('sawtooth', midi(n), (side ? 7 : -7) + rnd(-3, 3), sum));
    stack(oscs, hp, t, M({ t, a: 0.003, hold: mute ? 0 : Math.max(0, len - 0.08), dur: mute ? 0.11 : 0.14, vol: v * 0.16, drive: 28, peak: [750, -6], lp: mute ? 950 : 3000, send: 0.12, pan }));
  });
}
/** Coro por formantes */
function choir(t: number, notes: number[], len: number, v: number, vowel: 'a' | 'u') {
  const F = vowel === 'a' ? [[730, 1], [1090, 0.5], [2440, 0.22]] : [[440, 1], [1020, 0.3], [2240, 0.15]];
  const sum = G(0.3), lfo = ctx!.createOscillator(), lg = G(9);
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
  stack(oscs, form, t, M({ t, a: Math.min(0.9, len * 0.4), hold: len * 0.6, dur: Math.max(0.6, len * 0.5), vol: v, send: 0.6 }));
}
function organ(t: number, notes: number[], len: number, v: number) {
  const sum = G(0.15), oscs: OscillatorNode[] = [];
  for (const n of notes)
    for (const [h, a] of [[1, 1], [2, 0.7], [3, 0.5], [4, 0.4], [6, 0.2], [8, 0.15]]) oscs.push(osc('sine', midi(n) * h, 0, sum, a));
  stack(oscs, sum, t, M({ t, a: 0.08, hold: len, dur: 0.4, vol: v, send: 0.4 }));
}
/** Metais graves: ataque que abre o filtro */
function brass(t: number, notes: number[], len: number, v: number) {
  const sum = G(0.25), oscs: OscillatorNode[] = [];
  for (const n of notes) for (const d of [-8, 8]) oscs.push(osc('sawtooth', midi(n - 12), d, sum));
  stack(oscs, sum, t, M({ t, a: 0.03, hold: len, dur: 0.3, vol: v, drive: 3, lp: 400, lpTo: 2200, lpTime: 0.12, send: 0.4 }));
}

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
  if (s === 0 && bi === 0) bell(t, 50, 0.6, true);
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
  if (!ready()) return;
  const now = ctx!.currentTime;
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
