// O som do jogo. Quem quer um som chama `play` (uma vez) ou `hold` (enquanto durar), pelo nome do audio/bank.ts. As
// amostras vêm prontas da estante (audio/baker.ts); a mesa (Mixer.ts) cuida dos canais, dos volumes e do eco, e a
// música fica em Music.ts.

import type Phaser from 'phaser';
import { cardOf, sampleOf, whenReady, type Card } from '../audio/baker';
import { mixer, setPlace, submerge, type Desk } from './Mixer';

export { prepare } from '../audio/baker';
export { applyVolumes, duckMusic, initAudio, submerge } from './Mixer';
export { bossMusic, inKey, readyMusic, setMood, startMusic, sting, stopMusic } from './Music';

export interface Spot {
  x: number;
  y: number;
  /** Vem de longe, pelo ar (sons soltos do lugar): parede nenhuma o abafa */
  afar?: boolean;
}
export interface Touch {
  vol?: number;
  /** Altura: 1 = como foi feito, 2 = uma oitava acima */
  pitch?: number;
  /** Segundos até tocar */
  delay?: number;
}

/** Vozes ao mesmo tempo: passou disto, sai a mais fraca */
const VOICES = 40;
/** Um som que ainda estava sendo feito só toca se ficar pronto até aqui (ms) */
const LATE = 150;
/** Repetições do mesmo som mais juntas que isto (ms) perdem força; as quase juntas viram uma só */
const BURST = 70;
const TWIN = 16;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// ------------------------------------------------------------------ quem escuta

interface Ear {
  scene: Phaser.Scene;
  /** Há parede entre o jogador e o ponto? */
  blocked?: (at: Spot) => boolean;
}
let ear: Ear | null = null;

/** Passa a escutar da câmera desta cena, com o eco do lugar. Sem ouvinte, todo som sai de perto. */
export function listen(scene: Phaser.Scene, place: string, blocked?: Ear['blocked']) {
  const mine: Ear = { scene, blocked };
  ear = mine;
  setPlace(place);
  submerge(false);
  scene.events.once('shutdown', () => {
    if (ear !== mine) return;
    ear = null;
    submerge(false);
  });
}

interface Heard {
  /** 1 = na tela, 0 = longe demais */
  near: number;
  pan: number;
  /** Agudo que sobra (Hz) */
  cut: number;
  wall: boolean;
}
const HERE: Heard = { near: 1, pan: 0, cut: 20000, wall: false };

/** Como um som neste ponto chega a quem escuta (null = não chega). `wall` já sabido poupa a conta da parede. */
function hear(at: Spot | null | undefined, reach: number, wall?: boolean): Heard | null {
  if (!at || !ear) return HERE;
  const view = ear.scene.cameras.main.worldView;
  const dx = at.x - view.centerX;
  const far = Math.hypot(dx, (at.y - view.centerY) * 1.3);
  const near = clamp(1.15 - far / reach, 0, 1);
  if (near < 0.03) return null;
  wall ??= far > 90 && !at.afar && !!ear.blocked?.(at);
  return { near, pan: clamp(dx / (view.width * 0.6 || 1), -0.85, 0.85), cut: clamp(20000 * near ** 1.2, 700, wall ? 1500 : 20000), wall };
}
const direct = (h: Heard) => h.near ** 1.4 * (h.wall ? 0.7 : 1);
/** O eco cai mais devagar que o som direto: o que está longe chega mais lavado */
const washed = (h: Heard) => h.near ** 0.7 * (h.wall ? 0.8 : 1);

// ------------------------------------------------------------------ uma vez

interface Voice {
  name: string;
  out: GainNode;
  src: AudioBufferSourceNode;
  power: number;
}
const voices = new Set<Voice>();
const recent = new Map<string, { at: number; count: number }>();

/** Quanto sobra da força de um som repetido em seguida (rajada de chumbos, bando de monstros) */
function tire(name: string, delay: number) {
  const now = performance.now() + delay * 1000;
  const last = recent.get(name);
  if (!last || Math.abs(now - last.at) > BURST) {
    recent.set(name, { at: now, count: 0 });
    return 1;
  }
  if (Math.abs(now - last.at) < TWIN) return 0;
  last.at = now;
  return 0.78 ** ++last.count;
}

/** Abre espaço para uma voz: tira a mais fraca, se for mais fraca que esta */
function makeRoom(desk: Desk, power: number) {
  if (voices.size < VOICES) return true;
  let weakest: Voice | null = null;
  for (const v of voices) if (!weakest || v.power < weakest.power) weakest = v;
  if (!weakest || weakest.power >= power) return false;
  const t = desk.ctx.currentTime;
  weakest.out.gain.setTargetAtTime(0, t, 0.006);
  weakest.src.stop(t + 0.04);
  voices.delete(weakest);
  return true;
}

const loudOf = (card: Card) => 10 ** (card.loud / 20);

/** Existe um som com este nome? */
export const hasSound = (name: string) => !!cardOf(name);

/** Toca um som. Com `at`, ele vem daquele ponto do mundo; sem, é de quem joga (ou do menu). */
export function play(name: string, at?: Spot | null, { vol = 1, pitch = 1, delay = 0 }: Touch = {}) {
  const desk = mixer();
  const card = cardOf(name);
  if (import.meta.env.DEV && !card && hasSound('step.dry')) console.warn(`[som] não existe: ${name}`);
  if (!desk || !card) return;
  const heard = hear(at, card.reach);
  if (!heard) return;
  const sample = sampleOf(name);
  if (!sample) {
    const asked = performance.now();
    const spot = at && { x: at.x, y: at.y };
    whenReady(name, () => performance.now() - asked < LATE && play(name, spot, { vol, pitch, delay }));
    return;
  }
  vol *= tire(name, delay);
  const power = loudOf(card) * vol * direct(heard);
  if (!vol || !makeRoom(desk, power)) return;

  const { ctx } = desk;
  const src = ctx.createBufferSource();
  src.buffer = sample;
  src.playbackRate.value = pitch * (1 + (Math.random() * 2 - 1) * card.sway);
  let from: AudioNode = src;
  if (heard.cut < 14000) {
    const far = ctx.createBiquadFilter();
    far.type = 'lowpass';
    far.frequency.value = heard.cut;
    far.Q.value = 0.5;
    from = from.connect(far);
  }
  const out = ctx.createGain();
  out.gain.value = vol * direct(heard);
  let to: AudioNode = from.connect(out);
  if (heard.pan) {
    const side = ctx.createStereoPanner();
    side.pan.value = heard.pan;
    to = to.connect(side);
  }
  to.connect(name.startsWith('ui.') ? desk.flat : desk.world);
  const send = card.echo ? ctx.createGain() : null;
  if (send) {
    send.gain.value = vol * card.echo * washed(heard);
    from.connect(send).connect(desk.echo);
  }
  const voice = { name, out, src, power };
  voices.add(voice);
  src.onended = () => {
    voices.delete(voice);
    to.disconnect();
    send?.disconnect();
  };
  src.start(ctx.currentTime + delay);
}

// ------------------------------------------------------------------ enquanto durar

export interface Grip {
  vol?: number;
  pitch?: number;
  /** Por quanto tempo (ms) o som continua sem ser pedido de novo */
  keep?: number;
  /** Segundos para entrar e para sair */
  rise?: number;
  fall?: number;
  /** Sons que abrem e fecham */
  start?: string;
  end?: string;
}
interface Held {
  name: string;
  src: AudioBufferSourceNode;
  far: BiquadFilterNode;
  out: GainNode;
  side: StereoPannerNode;
  send: GainNode;
  until: number;
  fall: number;
  end?: string;
  at: Spot | null;
  /** Valores já pedidos aos nós: só se mexe no que mudou */
  now: { vol: number; pan: number; cut: number; wet: number; pitch: number };
  wall: boolean;
  wallAt: number;
}
const held = new Map<string, Held>();
let sweeper = 0;

export const isHeld = (key: string) => held.has(key);

/**
 * Som que não para (feixe, foguete voando, tocha): chamar a cada quadro, ou a cada `keep` ms, com a mesma chave. Quem
 * parou de ser pedido some sozinho, mesmo com o jogo pausado.
 */
export function hold(key: string, name: string, at: Spot | null = null, grip: Grip = {}) {
  const desk = mixer();
  const card = cardOf(name);
  if (!desk || !card) return;
  let h = held.get(key);
  if (h && h.name !== name) {
    release(desk, key, h);
    h = undefined;
  }
  const time = performance.now();
  const fresh = !h || time > h.wallAt + 200;
  const heard = hear(at, card.reach, fresh ? undefined : h!.wall);
  if (!heard) {
    if (h) release(desk, key, h);
    return;
  }
  const next = { vol: (grip.vol ?? 1) * direct(heard), pan: heard.pan, cut: heard.cut, wet: (grip.vol ?? 1) * card.echo * washed(heard), pitch: grip.pitch ?? 1 };
  const t = desk.ctx.currentTime;
  if (!h) {
    const sample = sampleOf(name);
    if (!sample) return;
    if (grip.start) play(grip.start, at);
    h = seize(desk, name, sample, next, grip.rise ?? 0.04);
    held.set(key, h);
    sweeper ||= window.setInterval(sweep, 40);
  } else {
    const move = (param: AudioParam, was: number, to: number, grain: number) => {
      if (Math.abs(to - was) > grain) param.setTargetAtTime(to, t, 0.04);
      else return was;
      return to;
    };
    const { now } = h;
    now.vol = move(h.out.gain, now.vol, next.vol, now.vol * 0.03 + 0.002);
    now.wet = move(h.send.gain, now.wet, next.wet, now.wet * 0.05 + 0.002);
    now.pan = move(h.side.pan, now.pan, next.pan, 0.02);
    now.cut = move(h.far.frequency, now.cut, next.cut, now.cut * 0.06);
    now.pitch = move(h.src.playbackRate, now.pitch, next.pitch, 0.004);
  }
  h.at = at && { x: at.x, y: at.y };
  h.until = time + (grip.keep ?? 90);
  h.fall = grip.fall ?? 0.08;
  h.end = grip.end;
  if (fresh) {
    h.wall = heard.wall;
    h.wallAt = time;
  }
}

function seize({ ctx, world, echo }: Desk, name: string, sample: AudioBuffer, now: Held['now'], rise: number): Held {
  const src = ctx.createBufferSource();
  src.buffer = sample;
  src.loop = true;
  src.playbackRate.value = now.pitch;
  const far = ctx.createBiquadFilter();
  far.type = 'lowpass';
  far.frequency.value = now.cut;
  far.Q.value = 0.5;
  const out = ctx.createGain();
  const side = ctx.createStereoPanner();
  side.pan.value = now.pan;
  const send = ctx.createGain();
  for (const [node, v] of [[out, now.vol], [send, now.wet]] as const) {
    node.gain.value = 0;
    node.gain.setTargetAtTime(v, ctx.currentTime, rise / 3);
  }
  src.connect(far).connect(out).connect(side).connect(world);
  far.connect(send).connect(echo);
  // Cada laço começa num ponto: duas tochas iguais não soam em coro
  src.start(0, Math.random() * sample.duration);
  return { name, src, far, out, side, send, now, until: 0, fall: 0.08, at: null, wall: false, wallAt: performance.now() };
}

function release({ ctx }: Desk, key: string, h: Held) {
  held.delete(key);
  const t = ctx.currentTime;
  h.out.gain.setTargetAtTime(0, t, h.fall / 3);
  h.send.gain.setTargetAtTime(0, t, h.fall / 3);
  h.src.stop(t + h.fall * 2);
  h.src.onended = () => {
    h.side.disconnect();
    h.send.disconnect();
  };
}

/** Apaga os laços que ninguém pediu mais */
function sweep() {
  const desk = mixer();
  if (!desk) return;
  const time = performance.now();
  for (const [key, h] of held) {
    if (h.until > time) continue;
    release(desk, key, h);
    if (h.end) play(h.end, h.at);
  }
}

/** Para medir: vozes e laços tocando agora */
export const soundReport = () => ({ voices: [...voices].map((v) => v.name), loops: [...held.values()].map((h) => h.name) });
