// Matérias: do que as coisas são feitas e como soam ao bater, quebrar, escorrer, queimar e faiscar.

import {
  bp, brown, clamp, drift, drive, env, even, fall, gain, hp, level, lp, noise, pink, put, ring, sec, shape, silence, SR, tap, TAU, tone, unit, warp,
  type Curve, type Mode, type Rng, type Sig,
} from './dsp';

/** Como um corpo vibra quando leva uma batida */
interface Stuff {
  /** Frequência do modo mais grave de um pedaço de tamanho 1 */
  hz: [number, number];
  /** Proporção de cada modo para o mais grave e quanto ele dura (s) */
  modes: [ratio: number, t60: number][];
  /** Tempo de contato (ms): quanto menor, mais dura a batida */
  touch: number;
  /** Raspa de ruído da batida: [frequência, duração, força] */
  grit: [hz: number, t60: number, gain: number];
}

const STUFF = {
  /** Lasca de rocha */
  stone: { hz: [760, 2100], modes: [[1, 0.026], [1.52, 0.02], [2.31, 0.016], [3.02, 0.012], [3.9, 0.009], [5.1, 0.007]], touch: 0.24, grit: [3200, 0.018, 0.55] },
  /** Bloco de rocha */
  block: { hz: [170, 420], modes: [[1, 0.07], [1.44, 0.05], [2.2, 0.036], [3.1, 0.024], [4.4, 0.016]], touch: 0.9, grit: [1500, 0.05, 0.7] },
  /** Chapa de armadura */
  plate: {
    hz: [390, 820],
    modes: [[1, 0.26], [1.59, 0.3], [2.14, 0.24], [2.65, 0.2], [2.92, 0.17], [3.6, 0.14], [4.13, 0.12], [5.02, 0.1], [6.3, 0.08], [7.4, 0.06]],
    touch: 0.17, grit: [4200, 0.012, 0.4],
  },
  /** Barra e grade de ferro */
  bar: { hz: [520, 1150], modes: [[1, 0.55], [2.76, 0.42], [5.4, 0.24], [8.93, 0.12], [1.02, 0.5]], touch: 0.14, grit: [5200, 0.01, 0.35] },
  /** Elo de corrente */
  link: { hz: [1700, 3900], modes: [[1, 0.1], [1.47, 0.08], [2.09, 0.06], [2.56, 0.045], [3.2, 0.03]], touch: 0.1, grit: [6500, 0.006, 0.35] },
  /** Peça de arma: metal preso, quase não canta */
  action: { hz: [980, 2300], modes: [[1, 0.03], [1.38, 0.036], [1.93, 0.028], [2.71, 0.022], [3.6, 0.018], [4.8, 0.012]], touch: 0.2, grit: [3400, 0.012, 0.8] },
  /** Cápsula de latão */
  brass: { hz: [3000, 4700], modes: [[1, 0.12], [1.83, 0.09], [2.61, 0.06], [3.4, 0.035]], touch: 0.08, grit: [8000, 0.004, 0.2] },
  /** Cartucho de plástico com base de latão */
  shell: { hz: [1100, 1900], modes: [[1, 0.022], [1.7, 0.018], [2.9, 0.03], [4.3, 0.02]], touch: 0.3, grit: [2600, 0.01, 0.5] },
  bone: { hz: [640, 1500], modes: [[1, 0.032], [2.1, 0.024], [2.9, 0.017], [4.2, 0.012]], touch: 0.26, grit: [2600, 0.012, 0.45] },
  wood: { hz: [210, 540], modes: [[1, 0.075], [1.9, 0.05], [2.8, 0.036], [3.9, 0.025], [5.3, 0.016]], touch: 0.5, grit: [1700, 0.02, 0.5] },
  /** Coral, louça, casca */
  coral: { hz: [1700, 3700], modes: [[1, 0.07], [1.41, 0.055], [1.93, 0.045], [2.5, 0.034], [3.3, 0.024]], touch: 0.14, grit: [5200, 0.014, 0.5] },
  ice: { hz: [2300, 5400], modes: [[1, 0.13], [1.31, 0.1], [1.86, 0.075], [2.35, 0.055], [3.1, 0.035]], touch: 0.09, grit: [7000, 0.012, 0.6] },
} satisfies Record<string, Stuff>;
export type Matter = keyof typeof STUFF;

/** Uma batida num pedaço de `matter`; `size` maior = mais grave e mais longo */
export function knock(r: Rng, matter: Matter, size = 1, soft = 1): Sig {
  const m: Stuff = STUFF[matter];
  const base = r.log(m.hz[0], m.hz[1]) / size;
  const long = size ** 0.6;
  const modes: Mode[] = m.modes.map(([q, t60]) => [base * q * r.near(0.05), t60 * long * r.near(0.25), r.between(0.45, 1) / q ** 0.35]);
  const dur = Math.max(...modes.map(([, t60]) => t60)) + 0.01;
  const touch = m.touch * soft * size ** 0.5;
  const out = ring(tap(touch), dur, modes);
  const n = touch * 0.001 * SR;
  gain(out, 1.6 / Math.max(1, n * 0.64)); // a força não depende do tempo de contato
  const [hz, t60, g] = m.grit;
  put(out, fall(bp(noise(r, t60 * 1.2 + 0.004), hz / size ** 0.4, 0.7), t60 * long, 0.0003), 0, g);
  return out;
}

/** Punhado de pedaços caindo: batidas cada vez mais raras e fracas */
export function debris(
  out: Sig,
  r: Rng,
  matter: Matter,
  { at = 0, dur, count, size = [0.6, 1.6], g = 1, thin = 2 }: { at?: number; dur: number; count: number; size?: [number, number]; g?: number; /** quanto rareia no fim */ thin?: number },
) {
  // Poucas batidas diferentes, tocadas em alturas diferentes: barato e nunca igual
  const pool = Array.from({ length: Math.min(9, count) }, () => knock(r, matter, r.log(size[0], size[1])));
  for (let i = 0; i < count; i++) {
    const k = r.next() ** thin;
    const s = warp(r.pick(pool), r.log(0.72, 1.4));
    put(out, s, at + k * dur, g * r.between(0.25, 1) * (1 - k * 0.72));
  }
  return out;
}

/** Peça que cai e quica no chão até parar (cápsula, moeda, pedaço de armadura) */
export function bounces(out: Sig, r: Rng, matter: Matter, { at, first, hops, size = 1, g = 1 }: { at: number; first: number; hops: number; size?: number; g?: number }) {
  let gap = first;
  let t = at;
  let v = g;
  for (let i = 0; i < hops; i++) {
    put(out, warp(knock(r, matter, size), r.near(0.06)), t, v);
    if (r.chance(0.5)) put(out, knock(r, matter, size * 0.9), t + r.between(0.004, 0.012), v * 0.5);
    t += gap;
    gap *= r.between(0.42, 0.62);
    v *= r.between(0.45, 0.65);
  }
  return out;
}

// ------------------------------------------------------------------ água

/**
 * Uma bolha de `mm` de raio: canta na frequência dela (3 kHz para 1 mm), morre depressa e sobe um pouco ao chegar à
 * superfície (`rise`).
 */
export function bubble(out: Sig, at: number, mm: number, g: number, rise = 0.1) {
  const f0 = 3000 / mm;
  const m = mm / 1000;
  const d = 0.13 / m + 0.0072 / m ** 1.5;
  const start = Math.round(at * SR);
  const n = Math.min(out.length - start, sec(7 / d));
  let p = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const e = Math.exp(-d * t) * Math.min(1, t * f0 * 1.5);
    p += (f0 * (1 + rise * d * t)) / SR;
    if (start + i >= 0) out[start + i] += g * e * Math.sin(p * TAU);
  }
}
/** Muitas bolhas: tamanhos de `mm[0]` a `mm[1]`, mais miúdas que grandes */
export function bubbles(out: Sig, r: Rng, { at = 0, dur, count, mm, g = 1, thin = 1.4, rise = 0.1 }: { at?: number; dur: number; count: number; mm: [number, number]; g?: number; /** 1 = sempre igual (laços); mais que isso, vai rareando e sumindo */ thin?: number; rise?: number }) {
  for (let i = 0; i < count; i++) {
    const size = mm[0] * (mm[1] / mm[0]) ** (r.next() ** 1.7);
    const k = r.next() ** thin;
    bubble(out, at + k * dur, size, g * (size / mm[1]) ** 0.35 * r.between(0.35, 1) * (thin === 1 ? 1 : 1 - k * 0.92), rise * r.between(0.3, 1.6));
  }
  return out;
}
/** Lençol de água rasgando o ar: chiado que nasce, abre e cai em gotas. `big` de 0,5 (tapa) a 2 (onda) */
export function splash(r: Rng, dur: number, big = 1): Sig {
  const out = silence(dur);
  const flutter = drift(r, 38);
  const sheet = bp(noise(r, dur), (t) => 1500 / big + (3600 / big) * Math.exp(-t / (0.12 * big)), 0.55);
  put(out, level(shape(fall(sheet, dur * 0.85, 0.012 * big), (t) => 0.75 + 0.35 * flutter(t)), 0.3));
  put(out, level(fall(lp(noise(r, dur * 0.7), 620 / big, 0.8), dur * 0.5, 0.004), 0.2));
  // Gotas: muitas e miúdas; poucas grandes, senão a água "canta"
  bubbles(out, r, { at: 0.02, dur: dur * 0.8, count: Math.round(110 * big), mm: [0.5, 3.4], g: 0.13, rise: 0.05 });
  return out;
}

// ------------------------------------------------------------------ fogo e energia

/** Labareda: ronco que treme com o ar */
export function flame(r: Rng, dur: number, hz: Curve = 520, rough = 18): Sig {
  const a = drift(r, rough);
  const b = drift(r, rough * 2.7);
  const s = even(lp(brown(r, dur), hz, 0.8), 0.3);
  put(s, even(bp(pink(r, dur), hz, 0.5), 0.26));
  put(s, even(bp(noise(r, dur), 2600, 0.5), 0.035));
  return shape(s, (t) => clamp(0.62 + 0.55 * a(t) + 0.3 * b(t), 0.08, 1.5));
}
/** Descarga elétrica contínua: a rede de `hz` rasgando o ar, com estalos soltos */
export function arc(r: Rng, dur: number, hz = 100, bright = 1): Sig {
  const hits = silence(dur);
  const force = drift(r, 11);
  let t = r.between(0, 1 / hz);
  while (t < dur) {
    const g = clamp(0.55 + 0.6 * force(t), 0.05, 1.2);
    // Cada meia onda arrebenta em alguns estouros minúsculos
    for (let k = r.int(1, 4); k > 0; k--) {
      const at = Math.round((t + r.between(0, 0.0022)) * SR);
      const v = g * r.between(0.3, 1) * (r.chance(0.5) ? 1 : -1);
      for (let i = 0; i < 5 && at + i < hits.length; i++) hits[at + i] += v * (1 - i / 5);
    }
    t += (1 / hz) * r.near(0.09);
  }
  for (let n = Math.round(dur * 26); n > 0; n--) {
    const at = Math.floor(r.next() * hits.length);
    for (let i = 0; i < 9 && at + i < hits.length; i++) hits[at + i] += r.between(-1.6, 1.6) * (1 - i / 9);
  }
  const out = ring(hits, dur, [[1450 * bright, 0.007, 1], [2500 * bright, 0.006, 0.85], [4100 * bright, 0.004, 0.45], [6900 * bright, 0.003, 0.2], [620, 0.009, 0.75]]);
  return unit(out);
}
/** Estalo elétrico solto: seco, com um rabinho de chiado */
export function zap(r: Rng, dur = 0.12, hz = 2600): Sig {
  const out = silence(dur);
  put(out, fall(bp(noise(r, dur), (t) => hz * (0.45 + 0.9 * Math.exp(-t / 0.02)), 1.3), dur * 0.8));
  let t = 0;
  while (t < dur * 0.8) {
    put(out, fall(hp(noise(r, 0.006), 2000), 0.004), t, r.between(0.4, 1.3) * (1 - t / dur));
    t += r.between(0.004, 0.02);
  }
  return drive(unit(out), 2);
}
/** Zumbido de energia: notas próximas batendo entre si */
export function hum(dur: number, hz: Curve, grit = 2, bright = 900): Sig {
  const f = typeof hz === 'number' ? () => hz : hz;
  const s = tone(dur, f, 'saw');
  put(s, tone(dur, (t) => f(t) * 1.007, 'saw', 0.3));
  put(s, tone(dur, (t) => f(t) * 0.5, 'sine'), 0, 1.4);
  return lp(drive(gain(s, 0.3), grit), bright, 0.9);
}

/** Sopro que passa: ruído numa faixa que corre, com cheiro de coisa grande ou pequena */
export const whoosh = (r: Rng, dur: number, from: number, to: number, peak = 0.35, q = 1.1): Sig =>
  env(bp(pink(r, dur), (t) => from * (to / from) ** clamp(t / dur), q), [0, 0.001], [dur * peak, 1], [dur, 0.001]);

/** Carne levando pancada: baque surdo e um chiado molhado que escorrega */
export function squelch(r: Rng, dur = 0.16, wet = 1): Sig {
  const out = silence(dur);
  put(out, fall(lp(noise(r, dur), (t) => 260 + 1500 * Math.exp(-t / 0.012), 0.8), dur * 0.55));
  const slip = drift(r, 45);
  const from = r.log(520, 900);
  put(out, shape(fall(bp(noise(r, dur), (t) => from * (0.42 + 0.58 * Math.exp(-t / 0.05)) * (1 + 0.25 * slip(t)), 5), dur * 0.8, 0.006), (t) => 0.6 + 0.5 * slip(t + 3)), 0, 1.4 * wet);
  bubbles(out, r, { dur: dur * 0.6, count: Math.round(12 * wet), mm: [0.6, 2.4], g: 0.13, rise: 0.05 });
  return out;
}
