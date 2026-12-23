// Mesa de som: o contexto de áudio, os canais, os volumes das opções, o eco de cada lugar e a proteção contra estouro.
//
//   mundo ─ água ┬───────── EFEITOS ─ limitador ─┐
//   menus ───────┤                               ├─ GERAL e mudo ─ proteção ─ saída
//   eco do lugar ┘                               │
//   MÚSICA e o eco dela ─ compressor ─ abaixa ───┘

import { RATE, whenReady } from '../audio/baker';
import { isTyping } from '../ui/typing';
import { getSetting, VOLUME_DEFAULT } from './Settings';

export interface Desk {
  ctx: AudioContext;
  /** Sons do mundo: abafam debaixo d'água */
  world: AudioNode;
  /** Sons de menu */
  flat: AudioNode;
  /** Entrada do eco do lugar */
  echo: AudioNode;
  music: GainNode;
  /** Entrada do eco da música */
  musicEcho: GainNode;
}
interface Desks extends Desk {
  water: BiquadFilterNode;
  effects: GainNode;
  duck: GainNode;
  out: GainNode;
}

/** Corte do agudo debaixo d'água (Hz) */
const UNDER = 1100;

let desk: Desks | null = null;
let muted = false;
let place = 'crypt';
let echoing: { name: string; hall: ConvolverNode; wet: GainNode } | null = null;
let under = false;

const gain = (ctx: AudioContext, v: number, to: AudioNode) => {
  const g = ctx.createGain();
  g.gain.value = v;
  g.connect(to);
  return g;
};

function squeeze(ctx: AudioContext, threshold: number, knee: number, ratio: number, attack: number, release: number, to: AudioNode) {
  const c = ctx.createDynamicsCompressor();
  c.threshold.value = threshold;
  c.knee.value = knee;
  c.ratio.value = ratio;
  c.attack.value = attack;
  c.release.value = release;
  c.connect(to);
  return c;
}

/** Até 0,8 passa intacto; daí em diante dobra a ponta sem nunca passar de 1 (aceita entrada até 2) */
function guard(ctx: AudioContext) {
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 1024 - 1) * 2;
    const a = Math.abs(x);
    curve[i] = a < 0.8 ? x : Math.sign(x) * (0.8 + 0.19 * Math.tanh((a - 0.8) / 0.19));
  }
  const s = ctx.createWaveShaper();
  s.curve = curve;
  s.connect(ctx.destination);
  return gain(ctx, 0.5, s);
}

/** Cauda longa e escura de catedral: o eco da música */
function cathedral(ctx: AudioContext) {
  const len = Math.floor(ctx.sampleRate * 3.8);
  const buffer = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buffer.getChannelData(ch);
    let low = 0;
    for (let i = 0; i < len; i++) {
      low += 0.22 * (Math.random() * 2 - 1 - low);
      d[i] = i < ctx.sampleRate * 0.012 ? 0 : low * (1 - i / len) ** 2.2;
    }
  }
  const cv = ctx.createConvolver();
  cv.buffer = buffer;
  return cv;
}

function open(): Desks {
  const ctx = new AudioContext({ sampleRate: RATE });
  const out = gain(ctx, 0, guard(ctx));
  const effects = gain(ctx, 0, squeeze(ctx, -7, 4, 14, 0.002, 0.14, out));
  const water = ctx.createBiquadFilter();
  water.type = 'lowpass';
  water.frequency.value = 20000;
  water.Q.value = 0.4;
  water.connect(effects);
  // Os números da música são os do estilo escolhido ("Ritual de guerra"): não mexer
  const duck = gain(ctx, 1, out);
  const band = gain(ctx, 0.85, squeeze(ctx, -16, 8, 4, 0.003, 0.2, duck));
  const hall = cathedral(ctx);
  hall.connect(gain(ctx, 0.6, band));
  return { ctx, out, effects, water, duck, world: water, flat: effects, echo: gain(ctx, 1, water), music: gain(ctx, 0, band), musicEcho: gain(ctx, 0, hall) };
}

function ensure() {
  if (!desk) {
    desk = open();
    applyVolumes();
    setPlace(place);
  }
  if (desk.ctx.state === 'suspended') void desk.ctx.resume();
}

/** A mesa, se o navegador já liberou o som */
export const mixer = (): Desk | null => (desk?.ctx.state === 'running' ? desk : null);

/** Ganho de um volume das opções: curva ao quadrado (soa linear ao ouvido); o padrão vale 1 */
const gainOf = (key: 'volMaster' | 'volMusic' | 'volSfx') => (getSetting(key) / VOLUME_DEFAULT) ** 2;

/** Aplica os volumes das opções (GERAL, MÚSICA, EFEITOS) e o mudo do N. Chamar quando mudarem. */
export function applyVolumes() {
  if (!desk) return;
  desk.out.gain.value = muted ? 0 : gainOf('volMaster');
  desk.music.gain.value = 0.42 * gainOf('volMusic');
  desk.musicEcho.gain.value = gainOf('volMusic');
  desk.effects.gain.value = gainOf('volSfx');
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

/** Muda o eco para o de um lugar (audio/rooms.ts), passando de um para o outro aos poucos */
export function setPlace(name: string) {
  place = name;
  if (!desk || echoing?.name === name) return;
  const { ctx, echo, world } = desk;
  whenReady(`room.${name}`, (sample) => {
    if (place !== name || echoing?.name === name) return;
    const hall = ctx.createConvolver();
    hall.normalize = false;
    hall.buffer = sample;
    const wet = gain(ctx, 0, world);
    echo.connect(hall).connect(wet);
    wet.gain.setTargetAtTime(1, ctx.currentTime, 0.15);
    const old = echoing;
    echoing = { name, hall, wet };
    if (!old) return;
    old.wet.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    window.setTimeout(() => {
      echo.disconnect(old.hall);
      old.wet.disconnect();
    }, 1500);
  });
}

/** Cabeça debaixo d'água: o mundo fica abafado */
export function submerge(on: boolean) {
  if (under === on) return;
  under = on;
  if (desk) desk.water.frequency.setTargetAtTime(on ? UNDER : 20000, desk.ctx.currentTime, on ? 0.05 : 0.09);
}

/** Abaixa a música até `to` por `hold` segundos (explosão grande, urro de chefe) */
export function duckMusic(to: number, hold: number) {
  if (!desk) return;
  const t = desk.ctx.currentTime;
  const { gain: g } = desk.duck;
  g.cancelScheduledValues(t);
  g.setTargetAtTime(to, t, 0.02);
  g.setTargetAtTime(1, t + hold, 0.5);
}
