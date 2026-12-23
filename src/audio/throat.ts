// Garganta: cordas que batem (com falhas, para rosnar), sopro, e a boca que molda a voz. Serve de homem a monstro:
// `tract` estica a garganta (2 = bicho com o dobro do tamanho), `rough` rasga e `breath` enche de ar.

import { bp, clamp, drift, drive, env, fade, noise, put, SR, silence, unit, type Curve, type Rng, type Sig } from './dsp';

/** Quatro ressonâncias da boca em cada som (homem adulto) */
const VOWELS = {
  a: [730, 1090, 2440, 3400],
  /** "é" aberto e rasgado: grito */
  x: [660, 1720, 2410, 3500],
  e: [530, 1840, 2480, 3500],
  i: [270, 2290, 3010, 3700],
  o: [570, 840, 2410, 3300],
  u: [300, 870, 2240, 3200],
  /** Língua recolhida: rosnado */
  r: [490, 1350, 1690, 3300],
  /** Boca fechada */
  m: [250, 1050, 2200, 3000],
} as const;
type Vowel = keyof typeof VOWELS;

/** Curva por pontos [fração da duração, valor], em escala de altura */
export function path(dur: number, ...points: [number, number][]): (t: number) => number {
  return (t) => {
    const x = clamp(t / dur);
    let k = 0;
    while (k < points.length - 2 && x > points[k + 1][0]) k++;
    const [x0, v0] = points[k];
    const [x1, v1] = points[k + 1] ?? points[k];
    return x1 > x0 ? v0 * (v1 / v0) ** clamp((x - x0) / (x1 - x0)) : v1;
  };
}

export interface Voice {
  dur: number;
  /** Altura (Hz) por pontos [fração da duração, Hz] */
  pitch: [number, number][];
  /** Vogais por onde a boca passa, na ordem */
  mouth: string;
  /** Tamanho da garganta (1 = homem) */
  tract?: number;
  /** 0 = canto limpo, 1 = rosnado que falha */
  rough?: number;
  /** Sopro misturado à voz */
  breath?: number;
  /** Saturação */
  grit?: number;
  /** Subida e descida (fração da duração) */
  rise?: number;
  release?: number;
  /** Tremor da altura: [vezes por segundo, quanto] */
  vibrato?: [number, number];
}

/** Uma voz sozinha */
export function throat(r: Rng, v: Voice): Sig {
  const { dur, tract = 1, rough = 0.5, breath = 0.2 } = v;
  const src = silence(dur);
  const pitch = path(dur, ...v.pitch);
  const wander = drift(r, 6);
  const grate = drift(r, 52);
  const [vr, vd] = v.vibrato ?? [0, 0];
  let hz = 100, p = 0, amp = 1, beats = 0, tremble = 1;
  for (let i = 0; i < src.length; i++) {
    if ((i & 15) === 0) {
      const t = i / SR;
      const g = grate(t);
      hz = pitch(t) * (1 + 0.025 * wander(t) + rough * 0.09 * g + vd * Math.sin(t * vr * Math.PI * 2));
      tremble = 1 - rough * 0.42 * (0.5 + 0.5 * g);
    }
    p += hz / SR;
    if (p >= 1) {
      p -= 1;
      beats++;
      // Uma batida forte, uma fraca: é o que faz a voz rosnar uma oitava abaixo
      amp = (1 - rough * 0.55 * (beats & 1)) * (1 - rough * 0.45 * r.next());
    }
    // Ar passando: abre macio, fecha de repente
    const flow = p < 0.4 ? Math.sin((Math.PI * p) / 0.4) * 0.5 : p < 0.56 ? -1.25 * Math.sin((Math.PI * (p - 0.4)) / 0.32) : 0;
    src[i] = (amp * flow + breath * (r.next() * 2 - 1) * (p < 0.56 ? 0.8 : 0.3)) * tremble;
  }
  // A boca: cada ressonância anda de uma vogal para a outra
  const stops = [...v.mouth].map((c) => VOWELS[c as Vowel]);
  const out = silence(dur);
  const strength = [1, 0.75, 0.42, 0.26];
  for (let k = 0; k < 4; k++) {
    const f: Curve = (t) => {
      const x = clamp(t / dur) * (stops.length - 1);
      const n = Math.min(stops.length - 1, Math.floor(x));
      const a = stops[n][k];
      const b = stops[Math.min(stops.length - 1, n + 1)][k];
      return (a + (b - a) * (x - n)) / tract;
    };
    put(out, bp(new Float32Array(src), f, [5, 7, 9, 9][k]), 0, strength[k] * (k % 2 ? -1 : 1));
  }
  // O corpo inteiro treme junto com as cordas
  put(out, src, 0, 0.12);
  const rise = v.rise ?? 0.12;
  const release = v.release ?? 0.4;
  env(unit(out), [0, 0.01], [dur * rise, 1], [dur * (1 - release), 0.8], [dur, 0.003]);
  return drive(out, v.grit ?? 2);
}

/** A mesma voz por várias gargantas ao mesmo tempo: [altura, tamanho, força] */
export function chorus(r: Rng, v: Voice, copies: [pitch: number, tract: number, gain: number][]): Sig {
  const out = silence(v.dur + 0.06);
  for (const [q, size, g] of copies) {
    const one = throat(r, { ...v, pitch: v.pitch.map(([x, hz]) => [x, hz * q * r.near(0.015)]), tract: (v.tract ?? 1) * size });
    put(out, one, r.between(0, 0.03), g);
  }
  return unit(out);
}

/** Ar saindo ou entrando pela boca, sem voz */
export function breathe(r: Rng, dur: number, mouth: string, tract = 1, peak = 0.35): Sig {
  const stops = [...mouth].map((c) => VOWELS[c as Vowel]);
  const src = noise(r, dur);
  const out = silence(dur);
  for (let k = 0; k < 4; k++)
    put(out, bp(new Float32Array(src), (t) => {
      const x = clamp(t / dur) * (stops.length - 1);
      const n = Math.min(stops.length - 1, Math.floor(x));
      const a = stops[n][k];
      return (a + (stops[Math.min(stops.length - 1, n + 1)][k] - a) * (x - n)) / tract;
    }, 4), 0, [0.8, 1, 0.8, 0.5][k]);
  return fade(env(unit(out), [0, 0.01], [dur * peak, 1], [dur, 0.01]), 0.004, 0.01);
}
