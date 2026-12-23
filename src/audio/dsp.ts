// Ferramentas de síntese: sinais em Float32Array, sem nada do navegador. Rodam no worker que prepara os sons do
// jogo (audio/worker.ts) e no verificador em Node (scripts/check-sounds.mjs).
// Quem recebe um sinal e devolve um sinal mexe nele no lugar, para encadear sem copiar.

/** Amostras por segundo do que está sendo feito agora */
export let SR = 44100;
export const setRate = (hz: number) => {
  SR = hz;
};

export type Sig = Float32Array<ArrayBuffer>;
export type Stereo = [Sig, Sig];
/** Valor fixo ou que muda com o tempo (em segundos) */
export type Curve = number | ((t: number) => number);

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Sobe de 0 a 1 entre `a` e `b`, suave nas pontas */
export const smooth = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
export const sec = (s: number) => Math.max(1, Math.round(s * SR));
export const silence = (dur: number): Sig => new Float32Array(sec(dur));
export const db = (d: number) => 10 ** (d / 20);

/** De `a` até `b` caindo depressa no começo (altura de um soco grave, de um raio) */
export const drop = (a: number, b: number, tau: number) => (t: number) => b + (a - b) * Math.exp(-t / tau);
/** De `a` até `b` em `dur` segundos, em escala de altura (oitavas) */
export const slide = (a: number, b: number, dur: number) => (t: number) => a * (b / a) ** clamp(t / dur);

/** Sorteio com semente: o mesmo nome dá sempre o mesmo som */
export class Rng {
  private state: number;

  constructor(seed: string) {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
    this.state = h >>> 0;
  }
  next() {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  between(a: number, b: number) {
    return a + (b - a) * this.next();
  }
  /** Entre `a` e `b` em escala de altura: bom para frequências e tamanhos */
  log(a: number, b: number) {
    return a * (b / a) ** this.next();
  }
  int(a: number, b: number) {
    return Math.floor(this.between(a, b + 1));
  }
  chance(p: number) {
    return this.next() < p;
  }
  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length)];
  }
  /** 1 mais ou menos `q` */
  near(q: number) {
    return 1 + (this.next() * 2 - 1) * q;
  }
}

// ------------------------------------------------------------------ fontes

/** Ruído branco */
export function noise(r: Rng, dur: number): Sig {
  const s = silence(dur);
  for (let i = 0; i < s.length; i++) s[i] = r.next() * 2 - 1;
  return s;
}
/** Ruído rosa: cheio no grave, macio no agudo */
export function pink(r: Rng, dur: number): Sig {
  const s = silence(dur);
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < s.length; i++) {
    const w = r.next() * 2 - 1;
    a = 0.99765 * a + w * 0.099046;
    b = 0.963 * b + w * 0.2965164;
    c = 0.57 * c + w * 1.0526913;
    s[i] = (a + b + c + w * 0.1848) * 0.32;
  }
  return s;
}
/** Ruído marrom: só o ronco */
export function brown(r: Rng, dur: number): Sig {
  const s = silence(dur);
  const keep = Math.exp((-TAU * 25) / SR);
  const gain = Math.sqrt(1 - keep * keep) * 1.7;
  let y = 0;
  for (let i = 0; i < s.length; i++) {
    y = y * keep + (r.next() * 2 - 1) * gain;
    s[i] = y;
  }
  return s;
}

/** Curva que passeia sozinha entre -1 e 1, mudando de rumo `hz` vezes por segundo */
export function drift(r: Rng, hz: number): (t: number) => number {
  const points: number[] = [];
  return (t) => {
    const x = Math.max(0, t * hz);
    const i = Math.floor(x);
    while (points.length <= i + 1) points.push(r.next() * 2 - 1);
    const f = x - i;
    return points[i] + (points[i + 1] - points[i]) * f * f * (3 - 2 * f);
  };
}

export type Wave = 'sine' | 'tri' | 'saw' | 'square';
/** Degrau amaciado para a serra e a quadrada não chiarem */
function blep(p: number, inc: number) {
  if (p < inc) {
    const x = p / inc;
    return x + x - x * x - 1;
  }
  if (p > 1 - inc) {
    const x = (p - 1) / inc;
    return x * x + x + x + 1;
  }
  return 0;
}
/** Nota contínua */
export function tone(dur: number, f: Curve, wave: Wave = 'sine', phase = 0): Sig {
  const s = silence(dur);
  const fn = typeof f === 'number' ? null : f;
  let inc = (fn ? fn(0) : (f as number)) / SR;
  let p = phase - Math.floor(phase);
  for (let i = 0; i < s.length; i++) {
    if (fn && (i & 15) === 0) inc = fn(i / SR) / SR;
    if (wave === 'sine') s[i] = Math.sin(p * TAU);
    else if (wave === 'tri') s[i] = 1 - 4 * Math.abs(p - 0.5);
    else if (wave === 'saw') s[i] = 2 * p - 1 - blep(p, inc);
    else s[i] = (p < 0.5 ? 1 : -1) + blep(p, inc) - blep((p + 0.5) % 1, inc);
    p += inc;
    p -= Math.floor(p);
  }
  return s;
}
/** Uma nota sacudindo a altura da outra: metal, energia */
export function fm(dur: number, f: Curve, ratio: number, index: Curve): Sig {
  const s = silence(dur);
  const at = (c: Curve, t: number) => (typeof c === 'number' ? c : c(t));
  let p = 0, m = 0, hz = 0, ix = 0;
  for (let i = 0; i < s.length; i++) {
    if ((i & 15) === 0) {
      hz = at(f, i / SR);
      ix = at(index, i / SR);
    }
    s[i] = Math.sin(p * TAU + ix * Math.sin(m * TAU));
    p += hz / SR;
    m += (hz * ratio) / SR;
    if (p > 1e6) p -= 1e6;
  }
  return s;
}

/** Onda de choque de um estampido: sobe na hora, cai e puxa o ar de volta. `ms` = tempo até inverter (calibre) */
export function shock(ms: number): Sig {
  const td = ms / 1000;
  const s = silence(td * 7);
  for (let i = 0; i < s.length; i++) {
    const x = i / SR / td;
    s[i] = (1 - x) * Math.exp(-x * 0.9);
  }
  return s;
}
/** Estalo de algo mais rápido que o som: de +1 a -1 em linha reta */
export function crackWave(ms: number): Sig {
  const s = silence(ms / 1000);
  for (let i = 0; i < s.length; i++) s[i] = 1 - (2 * i) / Math.max(1, s.length - 1);
  return s;
}
/** Batida curta e redonda (contato de dois corpos): quanto menor o tempo, mais dura */
export function tap(ms: number): Sig {
  const s = silence(ms / 1000 + 2 / SR);
  for (let i = 0; i < s.length; i++) s[i] = Math.sin((Math.PI * (i + 0.5)) / s.length);
  return s;
}

// ------------------------------------------------------------------ envelopes

/** Envelope por pontos [segundos, valor]; entre dois valores positivos a passagem é exponencial */
export function env(s: Sig, ...points: [number, number][]): Sig {
  let k = 0;
  let [t0, v0] = points[0];
  let [t1, v1] = points[1] ?? points[0];
  for (let i = 0; i < s.length; i++) {
    const t = i / SR;
    while (t > t1 && k < points.length - 2) {
      k++;
      [t0, v0] = points[k];
      [t1, v1] = points[k + 1];
    }
    const x = t1 > t0 ? clamp((t - t0) / (t1 - t0)) : 1;
    s[i] *= v0 > 0 && v1 > 0 ? v0 * (v1 / v0) ** x : v0 + (v1 - v0) * x;
  }
  return s;
}
/** Sobe em `attack` e morre: `t60` = tempo até sumir (60 dB) */
export function fall(s: Sig, t60: number, attack = 0): Sig {
  const a = Math.round(attack * SR);
  const keep = 10 ** (-3 / (t60 * SR));
  let v = 1;
  for (let i = 0; i < s.length; i++) {
    if (i < a) s[i] *= i / a;
    else {
      s[i] *= v;
      v *= keep;
    }
  }
  return s;
}
/** Multiplica por uma curva do tempo */
export function shape(s: Sig, f: (t: number) => number): Sig {
  let a = f(0);
  for (let i = 0; i < s.length; i += 16) {
    const b = f((i + 16) / SR);
    for (let j = 0; j < 16 && i + j < s.length; j++) s[i + j] *= a + ((b - a) * j) / 16;
    a = b;
  }
  return s;
}
/** Pontas sem estalo */
export function fade(s: Sig, start: number, end: number): Sig {
  const a = Math.round(start * SR);
  const b = Math.round(end * SR);
  for (let i = 0; i < a && i < s.length; i++) s[i] *= i / a;
  for (let i = 0; i < b && i < s.length; i++) s[s.length - 1 - i] *= i / b;
  return s;
}

// ------------------------------------------------------------------ filtros

type Band = 'lp' | 'hp' | 'bp';
/** Filtro de 12 dB por oitava que aguenta a frequência correndo */
function sieve(s: Sig, band: Band, f: Curve, q: number): Sig {
  const fn = typeof f === 'number' ? null : f;
  const k = 1 / q;
  let a = 0, b = 0, a1 = 0, a2 = 0, a3 = 0;
  const tune = (hz: number) => {
    const g = Math.tan((Math.PI * clamp(hz, 10, SR * 0.47)) / SR);
    a1 = 1 / (1 + g * (g + k));
    a2 = g * a1;
    a3 = g * a2;
  };
  tune(fn ? fn(0) : (f as number));
  for (let i = 0; i < s.length; i++) {
    if (fn && (i & 15) === 0) tune(fn(i / SR));
    const x = s[i];
    const v3 = x - b;
    const v1 = a1 * a + a2 * v3;
    const v2 = b + a2 * a + a3 * v3;
    a = 2 * v1 - a;
    b = 2 * v2 - b;
    s[i] = band === 'lp' ? v2 : band === 'bp' ? v1 * k : x - k * v1 - v2;
  }
  return s;
}
/** Só o grave */
export const lp = (s: Sig, f: Curve, q = 0.7) => sieve(s, 'lp', f, q);
/** Só o agudo */
export const hp = (s: Sig, f: Curve, q = 0.7) => sieve(s, 'hp', f, q);
/** Só uma faixa (o pico mantém o volume) */
export const bp = (s: Sig, f: Curve, q = 1) => sieve(s, 'bp', f, q);

// ------------------------------------------------------------------ corpos que ressoam

/** Um modo de vibrar: [frequência, segundos até sumir, força] */
export type Mode = [hz: number, t60: number, gain: number];
/** Bate `hit` num corpo com estes modos e devolve só o que ele canta */
export function ring(hit: Sig, dur: number, modes: Mode[]): Sig {
  const out = silence(dur);
  for (const [hz, t60, gain] of modes) {
    if (hz > SR * 0.45 || hz < 15) continue;
    const keep = 10 ** (-3 / (t60 * SR));
    const w = (TAU * hz) / SR;
    const c = 2 * keep * Math.cos(w);
    const d = keep * keep;
    const g = gain * Math.sin(w);
    let y1 = 0, y2 = 0;
    for (let i = 0; i < out.length; i++) {
      const y = (i < hit.length ? hit[i] * g : 0) + c * y1 - d * y2;
      y2 = y1;
      y1 = y;
      out[i] += y;
      if (i > hit.length && (i & 255) === 0 && Math.abs(y1) + Math.abs(y2) < 1e-6) break;
    }
  }
  return out;
}

// ------------------------------------------------------------------ força

export function peakOf(s: Sig) {
  let m = 0;
  for (let i = 0; i < s.length; i++) m = Math.max(m, Math.abs(s[i]));
  return m;
}
export function gain(s: Sig, g: number): Sig {
  for (let i = 0; i < s.length; i++) s[i] *= g;
  return s;
}
/** Pico em `level` */
export const unit = (s: Sig, level = 1): Sig => gain(s, level / (peakOf(s) || 1));
/** Força `g` no trecho de 20 ms mais cheio: ruído, nota e estalo ficam comparáveis (o pico engana) */
export function level(s: Sig, g: number): Sig {
  const n = Math.min(s.length, sec(0.02));
  let sum = 0, best = 1e-9;
  for (let i = 0; i < s.length; i++) {
    sum += s[i] * s[i] - (i >= n ? s[i - n] * s[i - n] : 0);
    best = Math.max(best, sum);
  }
  return gain(s, g / Math.sqrt(best / n));
}
/** Força média `g` no som inteiro: para o que não para (vento, chama, máquina) */
export function even(s: Sig, g: number): Sig {
  let sum = 1e-12;
  for (let i = 0; i < s.length; i++) sum += s[i] * s[i];
  return gain(s, g / Math.sqrt(sum / s.length));
}
/** Satura como uma gravação estourada: `k` = quanto (1 leve, 8 muito); `bias` torce um lado */
export function drive(s: Sig, k: number, bias = 0): Sig {
  const zero = Math.tanh(bias);
  const g = 1 / Math.tanh(k);
  for (let i = 0; i < s.length; i++) s[i] = (Math.tanh(s[i] * k + bias) - zero) * g;
  return s;
}
/** Aproxima o fraco do forte (0 = nada, 1 = tudo igual): dá corpo e cola as camadas */
export function squash(s: Sig, amount: number, release = 0.08): Sig {
  const keep = Math.exp(-1 / (release * SR));
  let e = 0;
  for (let i = 0; i < s.length; i++) {
    e = Math.max(Math.abs(s[i]), e * keep);
    s[i] *= (e + 0.02) ** -amount;
  }
  return s;
}

// ------------------------------------------------------------------ montagem

/** Soma `s` em `out` a partir de `at` segundos */
export function put(out: Sig, s: Sig, at = 0, g = 1): Sig {
  const o = Math.round(at * SR);
  const n = Math.min(s.length, out.length - o);
  for (let i = Math.max(0, -o); i < n; i++) out[o + i] += s[i] * g;
  return out;
}
/** Soma num par estéreo; `pan` de -1 (esquerda) a 1 */
export function place(out: Stereo, s: Sig, at = 0, g = 1, pan = 0) {
  const a = ((pan + 1) * Math.PI) / 4;
  put(out[0], s, at, g * Math.cos(a) * 1.414);
  put(out[1], s, at, g * Math.sin(a) * 1.414);
}
export const wide = (dur: number): Stereo => [silence(dur), silence(dur)];
/** Junta sinais num só (o mais longo manda) */
export function mix(...parts: [Sig, number, number?][]): Sig {
  const out = new Float32Array(Math.max(...parts.map(([s, , at = 0]) => s.length + Math.round(at * SR))));
  for (const [s, g, at = 0] of parts) put(out, s, at, g);
  return out;
}
/** Toca mais depressa (>1, mais agudo) ou mais devagar */
export function warp(s: Sig, rate: Curve): Sig {
  const fn = typeof rate === 'number' ? null : rate;
  const slowest = fn ? Math.min(fn(0), fn(s.length / SR / 2), fn(s.length / SR)) : (rate as number);
  const out: number[] | Sig = new Float32Array(Math.ceil(s.length / Math.max(0.05, slowest)) + 1);
  let p = 0, n = 0, v = fn ? fn(0) : (rate as number);
  while (p < s.length - 1 && n < out.length) {
    if (fn && (n & 15) === 0) v = fn(n / SR);
    const i = Math.floor(p);
    out[n++] = s[i] + (s[i + 1] - s[i]) * (p - i);
    p += v;
  }
  return out.slice(0, Math.max(1, n));
}
export const backwards = (s: Sig): Sig => s.reverse();

/** Primeiros reflexos das paredes por perto: cópias fracas, abafadas, cada uma no seu tempo */
export function walls(s: Sig, r: Rng, size: number, g: number, count = 8, dark = 2600): Sig {
  const soft = lp(new Float32Array(s), dark, 0.6);
  const out = new Float32Array(s.length + sec(size * 0.09));
  out.set(s);
  for (let i = 0; i < count; i++) {
    const at = size * (0.006 + 0.08 * ((i + r.next()) / count) ** 1.3);
    put(out, soft, at, g * (1 - i / count) ** 1.4 * (r.chance(0.5) ? 1 : -1));
  }
  return out;
}
/** Tubo: o som volta a cada `delay` s, mais fraco (`back`) e mais escuro */
export function tube(s: Sig, delay: number, back: number, dark: number, dur = s.length / SR): Sig {
  const out = silence(dur);
  const d = Math.max(1, sec(delay));
  const k = 1 - Math.exp((-TAU * dark) / SR);
  let low = 0;
  for (let i = 0; i < out.length; i++) {
    low += k * ((i >= d ? out[i - d] : 0) - low);
    out[i] = (i < s.length ? s[i] : 0) + low * back;
  }
  return out;
}
/** Emenda o fim no começo: vira laço sem estalo (`over` s somem) */
export function loop(s: Sig, over: number): Sig {
  const n = sec(over);
  const len = s.length - n;
  const out = s.slice(0, len);
  for (let i = 0; i < n && i < len; i++) {
    const k = i / n;
    out[i] = s[i] * Math.sqrt(k) + s[len + i] * Math.sqrt(1 - k);
  }
  return out;
}

// ------------------------------------------------------------------ medida

/** Volume percebido (dB), com o peso do ouvido: o trecho de 100 ms mais forte ou, em som que não para, a média */
export function loudness(parts: Sig[], steady = false): number {
  let best = 0;
  const n = sec(0.1);
  const hop = sec(0.025);
  const energy: number[] = [];
  for (const part of parts) {
    // Peso do ouvido: corta o subgrave e realça acima de 1,5 kHz
    const w = hp(new Float32Array(part), 60, 0.6);
    const top = hp(new Float32Array(w), 1500, 0.6);
    for (let i = 0; i < w.length; i++) w[i] += top[i] * 0.55;
    for (let at = 0, k = 0; at === 0 || at + n / 2 < w.length; at += hop, k++) {
      let e = 0;
      for (let i = at; i < at + n && i < w.length; i++) e += w[i] * w[i];
      energy[k] = (energy[k] ?? 0) + e / n / parts.length;
    }
  }
  if (steady) best = energy.reduce((a, b) => a + b, 0) / energy.length;
  else for (const e of energy) best = Math.max(best, e);
  return 10 * Math.log10(best + 1e-12);
}

/** Volume percebido em `target` dB, sem passar do teto nem deixar degrau nas pontas */
export function finish(parts: Sig[], target: number, looped = false): Sig[] {
  for (const s of parts) hp(s, 22, 0.7);
  const g = db(target - loudness(parts, looped));
  for (const s of parts) {
    for (let i = 0; i < s.length; i++) {
      const x = s[i] * g;
      const a = Math.abs(x);
      // Acima de 0,7 a ponta é amassada: nunca passa de 1
      s[i] = a <= 0.7 ? x : Math.sign(x) * (0.7 + 0.29 * Math.tanh((a - 0.7) / 0.29));
    }
    if (!looped) fade(s, 0.0004, Math.min(0.02, s.length / SR / 4));
  }
  return parts;
}
