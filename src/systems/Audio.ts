// Efeitos sonoros e música sintetizados na hora com WebAudio (sem arquivos de áudio).

let ctx: AudioContext | null = null;
let master: GainNode;
let sfxBus: GainNode;
let musicBus: GainNode;
let noiseBuffer: AudioBuffer;
let muted = false;

function ensure() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.5;
    sfxBus.connect(master);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.22;
    musicBus.connect(master);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

/** Navegadores só liberam o som após uma interação; N liga/desliga o som (M abre o mapa). */
export function initAudio() {
  window.addEventListener('pointerdown', ensure);
  window.addEventListener('keydown', (e) => {
    ensure();
    if (e.code === 'KeyN') {
      muted = !muted;
      master.gain.value = muted ? 0 : 1;
    }
  });
}

const ready = () => ctx !== null && ctx.state === 'running';

function tone(type: OscillatorType, from: number, to: number, dur: number, vol: number, delay = 0, out = sfxBus) {
  if (!ready()) return;
  const t = ctx!.currentTime + delay;
  const osc = ctx!.createOscillator();
  const gain = ctx!.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur: number, vol: number, cutoff: number, delay = 0) {
  if (!ready()) return;
  const t = ctx!.currentTime + delay;
  const src = ctx!.createBufferSource();
  const filter = ctx!.createBiquadFilter();
  const gain = ctx!.createGain();
  src.buffer = noiseBuffer;
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(gain).connect(sfxBus);
  src.start(t);
  src.stop(t + dur + 0.02);
}

const arpeggio = (notes: number[], step: number, dur: number, vol: number) =>
  notes.forEach((f, i) => tone('triangle', f, f, dur, vol, i * step));

const WEAPON_SFX: Record<string, () => void> = {
  blaster: () => tone('square', 880, 440, 0.08, 0.12),
  saw: () => tone('sawtooth', 160, 150, 0.1, 0.08),
  mg: () => {
    tone('square', 300, 150, 0.05, 0.1);
    noise(0.04, 0.12, 4000);
  },
  shotgun: () => {
    noise(0.25, 0.35, 1800);
    tone('square', 140, 60, 0.15, 0.15);
  },
  grenade: () => tone('square', 200, 90, 0.12, 0.15),
  rocket: () => {
    noise(0.3, 0.2, 900);
    tone('sawtooth', 160, 80, 0.3, 0.1);
  },
  lightning: () => tone('sawtooth', 90, 110, 0.15, 0.08),
  rail: () => {
    tone('sine', 1800, 300, 0.45, 0.15);
    noise(0.12, 0.15, 6000);
  },
  plasma: () => tone('square', 1200, 700, 0.06, 0.07),
  disintegrator: () => {
    tone('sawtooth', 600, 60, 0.5, 0.15);
    tone('sine', 120, 40, 0.5, 0.2);
  },
};

export const sfx = {
  weapon: (id: string) => WEAPON_SFX[id]?.(),
  explode: (big: boolean) => {
    noise(big ? 0.6 : 0.2, big ? 0.45 : 0.2, big ? 900 : 2000);
    if (big) tone('sine', 110, 30, 0.5, 0.3);
  },
  item: () => arpeggio([660, 880], 0.05, 0.08, 0.15),
  weaponSwitch: () => tone('square', 400, 500, 0.04, 0.06),
  wallHit: () => noise(0.04, 0.12, 3000),
  jump: () => tone('square', 280, 560, 0.1, 0.1),
  doubleJump: () => tone('square', 420, 900, 0.12, 0.1),
  land: () => noise(0.06, 0.2, 700),
  enemyHit: () => {
    tone('square', 220, 110, 0.06, 0.12);
    noise(0.05, 0.12, 2000);
  },
  /** Acerto na cabeça: plim agudo */
  headshot: () => {
    tone('square', 1320, 1760, 0.08, 0.12);
    noise(0.04, 0.1, 4000);
  },
  enemyDie: () => {
    tone('square', 320, 50, 0.25, 0.14);
    noise(0.25, 0.2, 1500);
  },
  hurt: () => tone('sawtooth', 420, 90, 0.25, 0.18),
  death: () => tone('sawtooth', 440, 40, 0.9, 0.2),
  pickup: () => arpeggio([523, 659, 784, 1047, 1319], 0.07, 0.12, 0.2),
  save: () => arpeggio([392, 523, 659, 784], 0.11, 0.2, 0.18),
  select: () => tone('square', 660, 660, 0.04, 0.08),
  confirm: () => tone('square', 523, 1047, 0.1, 0.1),
};

// Música: sequenciador simples (baixo + arpejo) em Lá menor, Am-F-G-Em, 112 BPM
const CHORDS = [
  [57, 60, 64],
  [53, 57, 60],
  [55, 59, 62],
  [52, 55, 59],
];
const STEP = 60 / 112 / 4; // semicolcheia
const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);
let musicTimer = 0;
let nextTime = 0;
let step = 0;

function scheduleMusic() {
  if (!ready()) return;
  const now = ctx!.currentTime;
  if (nextTime < now - 0.2) nextTime = now; // aba ficou em segundo plano: não tenta "recuperar" notas
  while (nextTime < now + 0.12) {
    const chord = CHORDS[Math.floor(step / 16) % CHORDS.length];
    const delay = nextTime - now;
    if (step % 2 === 0) {
      const bass = midi(chord[0] - 24 + (step % 4 === 2 ? 12 : 0));
      tone('square', bass, bass, STEP * 1.6, 0.25, delay, musicBus);
    }
    const arp = midi(chord[step % 3] + (step % 8 < 4 ? 12 : 24));
    tone('triangle', arp, arp, STEP * 0.9, step % 4 === 0 ? 0.2 : 0.1, delay, musicBus);
    nextTime += STEP;
    step++;
  }
}

export function startMusic() {
  if (musicTimer) return;
  musicTimer = window.setInterval(scheduleMusic, 25);
}

export function stopMusic() {
  window.clearInterval(musicTimer);
  musicTimer = 0;
}
