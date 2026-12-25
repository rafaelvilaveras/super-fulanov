// A mesa em que cada trecho é gravado: canais com volume medido (cada naipe tem o seu alvo em dB), o eco do lugar por
// convolução, a cor final e a cola que junta tudo.
import { D, high, peak, RATE, TAU } from './tools.mjs';

const { silence, sec, noise, lp, hp, bp, put, gain, fade, db } = D;

// ------------------------------------------------------------------ Fourier, para a convolução

class Fourier {
  constructor(n) {
    this.n = n;
    this.turns = [];
    for (let len = 2; len <= n; len <<= 1) {
      const half = len >> 1;
      const [c, s] = [new Float64Array(half), new Float64Array(half)];
      for (let k = 0; k < half; k++) {
        c[k] = Math.cos((-TAU * k) / len);
        s[k] = Math.sin((-TAU * k) / len);
      }
      this.turns.push([c, s]);
    }
  }
  run(re, im) {
    const { n } = this;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        let t = re[i];
        re[i] = re[j];
        re[j] = t;
        t = im[i];
        im[i] = im[j];
        im[j] = t;
      }
    }
    for (let len = 2, e = 0; len <= n; len <<= 1, e++) {
      const half = len >> 1;
      const [cs, sn] = this.turns[e];
      for (let i = 0; i < n; i += len)
        for (let k = 0; k < half; k++) {
          const a = i + k;
          const b = a + half;
          const c = cs[k];
          const s = sn[k];
          const x = re[b] * c - im[b] * s;
          const y = re[b] * s + im[b] * c;
          re[b] = re[a] - x;
          im[b] = im[a] - y;
          re[a] += x;
          im[a] += y;
        }
    }
  }
  back(re, im) {
    this.run(im, re);
    for (let i = 0; i < this.n; i++) {
      re[i] /= this.n;
      im[i] /= this.n;
    }
  }
}
const SIZE = 1 << 16;
const BLOCK = SIZE / 2;
const fourier = new Fourier(SIZE);

/** O espectro de um pedaço estéreo (esquerda na parte real, direita na imaginária), já separado por lado */
function spectrum(l, r, from) {
  const re = new Float64Array(SIZE);
  const im = new Float64Array(SIZE);
  re.set(l.subarray(from, from + BLOCK));
  im.set(r.subarray(from, from + BLOCK));
  fourier.run(re, im);
  const out = Array.from({ length: 4 }, () => new Float64Array(SIZE));
  for (let q = 0; q < SIZE; q++) {
    const j = (SIZE - q) & (SIZE - 1);
    out[0][q] = (re[q] + re[j]) / 2;
    out[1][q] = (im[q] - im[j]) / 2;
    out[2][q] = (im[q] + im[j]) / 2;
    out[3][q] = (re[j] - re[q]) / 2;
  }
  return out;
}
/** Um lugar pronto para ecoar: a resposta dele, fatiada */
const sliced = ([l, r]) => ({ length: l.length, slices: Array.from({ length: Math.ceil(l.length / BLOCK) }, (_, k) => spectrum(l, r, k * BLOCK)) });

/** O som ouvido num lugar: cada fatia da resposta soma no seu bloco */
function heardIn([l, r], { length, slices }) {
  const n = l.length + length;
  const out = [new Float32Array(n), new Float32Array(n)];
  const past = [];
  const re = new Float64Array(SIZE);
  const im = new Float64Array(SIZE);
  for (let from = 0; from < n; from += BLOCK) {
    past.unshift(spectrum(l, r, from));
    past.length = Math.min(past.length, slices.length);
    re.fill(0);
    im.fill(0);
    past.forEach(([al, bl, ar, br], k) => {
      const [cl, dl, cr, dr] = slices[k];
      for (let q = 0; q < SIZE; q++) {
        re[q] += al[q] * cl[q] - bl[q] * dl[q] - (ar[q] * dr[q] + br[q] * cr[q]);
        im[q] += al[q] * dl[q] + bl[q] * cl[q] + (ar[q] * cr[q] - br[q] * dr[q]);
      }
    });
    fourier.back(re, im);
    for (let i = 0; i < SIZE && from + i < n; i++) {
      out[0][from + i] += re[i];
      out[1][from + i] += im[i];
    }
  }
  return out;
}

// ------------------------------------------------------------------ lugares

/**
 * A resposta de um lugar: faixas [Hz, segundos até sumir, força] que morrem em tempos diferentes, depois das primeiras
 * voltas nas paredes (`before` s até a cauda, `size` em metros)
 */
function place({ bands, before, bounces = 18, size = 22, dur = 4.2 }, seed) {
  const r = new D.Rng(seed);
  const out = [silence(dur), silence(dur)];
  const start = sec(before);
  for (const s of out)
    for (const [f, t60, g] of bands) {
      const b = f < 180 ? lp(noise(r, dur), f * 1.4, 0.6) : f > 5000 ? hp(noise(r, dur), f * 0.8, 0.6) : bp(noise(r, dur), f, 0.7);
      const keep = 10 ** (-3 / (t60 * RATE));
      let energy = 0;
      for (const v of b) energy += v * v;
      let v = g / Math.sqrt(energy / b.length);
      for (let i = 0; i + start < s.length; i++, v *= keep) s[i + start] += b[i] * v * Math.min(1, i / (0.045 * RATE));
    }
  for (let i = 0; i < bounces; i++) {
    const at = before * 0.5 + (size * (0.4 + 3 * ((i + r.next()) / bounces) ** 1.2)) / 343;
    const side = r.between(-0.9, 0.9);
    const g = 2.2 * (1 - i / bounces) ** 1.1 * (r.chance(0.5) ? 1 : -1);
    const tick = lp(noise(r, 0.003), 5200 * (1 - i / 26), 0.7);
    put(out[0], tick, at, g * (1 - side) * 0.6);
    put(out[1], tick, at + 0.0004 * side, g * (1 + side) * 0.6);
  }
  let energy = 0;
  for (const s of out) for (const v of s) energy += v * v;
  for (const s of out) fade(gain(s, 1 / Math.sqrt(energy / 2)), 0, 0.4);
  return out;
}
/** A catedral do Ato 1 (tambores e metais pedem uma cauda mais curta), a igreja afogada do Ato 2 e a sala onde se bate tambor */
const HALLS = {
  cathedral: {
    bands: [
      [110, 3.2, 0.5],
      [320, 3.4, 0.9],
      [850, 3.1, 1],
      [2100, 2.3, 0.75],
      [4600, 1.3, 0.42],
      [9000, 0.7, 0.2],
    ],
    before: 0.032,
  },
  drowned: {
    bands: [
      [110, 4.2, 0.45],
      [320, 4.4, 0.9],
      [850, 4, 1],
      [2100, 2.9, 0.8],
      [4600, 1.7, 0.45],
      [9000, 0.9, 0.2],
    ],
    before: 0.04,
    size: 30,
  },
  room: {
    bands: [
      [120, 0.5, 0.4],
      [500, 0.55, 1],
      [1600, 0.5, 0.9],
      [5200, 0.35, 0.5],
    ],
    before: 0.008,
    bounces: 26,
    size: 6,
    dur: 1.1,
  },
};
const built = new Map();
const hall = (name) => {
  if (!built.has(name)) built.set(name, sliced(place(HALLS[name], name)));
  return built.get(name);
};

// ------------------------------------------------------------------ medida

/** Volume como o ouvido sente, em janelas de 400 ms: [o momento mais cheio, a média do que soa], em dB */
export function loudness(sides) {
  const n = sec(0.4);
  const hop = sec(0.1);
  const power = [];
  for (const side of sides) {
    const s = high(hp(side.slice(), 60, 0.6), 1600, 4);
    const sum = new Float64Array(s.length + 1);
    for (let i = 0; i < s.length; i++) sum[i + 1] = sum[i] + s[i] * s[i];
    for (let at = 0, k = 0; at + n <= s.length || !k; at += hop, k++) power[k] = (power[k] ?? 0) + (sum[Math.min(s.length, at + n)] - sum[at]) / n;
  }
  const max = Math.max(...power);
  const heard = power.filter((p) => p > max * 0.01);
  const dB = (p) => 10 * Math.log10(p + 1e-12) - 0.7;
  return [dB(max), dB(heard.reduce((a, b) => a + b, 0) / heard.length)];
}

// ------------------------------------------------------------------ mesa

/** Cor final de cada ato: tira a lama (330 Hz) e abre o agudo (2,3 e 7 kHz), em dB */
const COLORS = { cathedral: [2, 5.5, 4], drowned: [1.5, 3, 0] };

export class Desk {
  constructor(dur) {
    this.dur = dur;
    this.channels = new Map();
    /** O que foi tocado, para o verificador: { channel, m, at, dur } */
    this.played = [];
  }
  /** `level` = volume do momento mais cheio (dB); `echo` e `room` = quanto vai para o eco do lugar e para a sala */
  channel(name, options) {
    this.channels.set(name, { name, echo: 0.3, room: 0, ...options, sides: null, from: Infinity, to: 0 });
  }
  play(name, sound, at, g = 1, pan = 0) {
    const c = this.channels.get(name);
    if (!c) throw new Error(`canal ${name}`);
    c.sides ??= [silence(this.dur), silence(this.dur)];
    const [l, r] = c.sides;
    const long = (Array.isArray(sound) ? sound[0] : sound).length;
    c.from = Math.min(c.from, Math.floor(at * RATE));
    c.to = Math.max(c.to, Math.ceil(at * RATE) + long);
    if (Array.isArray(sound)) {
      put(l, sound[0], at, g);
      put(r, sound[1], at, g);
    } else {
      const a = ((pan + 1) * Math.PI) / 4;
      put(l, sound, at, g * Math.cos(a) * 1.414);
      put(r, sound, at, g * Math.sin(a) * 1.414);
    }
    for (const [m, late, dur] of sound.score ?? []) this.played.push({ channel: name, m: Math.round(m), at: at + late, dur });
  }
  /** Mistura tudo com o eco do lugar; `loud` = volume do momento mais cheio (dB) */
  close({ place: name, loud, glue = 0.35, color = COLORS[name] }) {
    const n = sec(this.dur);
    const pair = () => [new Float32Array(n), new Float32Array(n)];
    const [dry, far, near] = [pair(), pair(), pair()];
    for (const c of this.channels.values()) {
      if (!c.sides) continue;
      const from = Math.max(0, c.from - 200);
      const to = Math.min(n, c.to + 4000);
      const sides = c.sides.map((s) => {
        const part = hp(s.slice(from, to), c.hp ?? 28, 0.7);
        if (c.lp) lp(part, c.lp, 0.7);
        return part;
      });
      c.sides = null;
      const g = db(c.level - loudness(sides)[0]);
      if (!Number.isFinite(g)) throw new Error(`canal ${c.name} mudo`);
      sides.forEach((s, side) => {
        for (let i = from, j = 0; i < to; i++, j++) {
          const v = s[j] * g;
          dry[side][i] += v;
          far[side][i] += v * c.echo;
          near[side][i] += v * c.room;
        }
      });
    }
    for (const s of far) hp(s, 130, 0.7);
    for (const wet of [heardIn(far, hall(name)), heardIn(near, hall('room'))])
      wet.forEach((s, side) => dry[side].forEach((_, i, d) => (d[i] += s[i])));
    const [mud, shine, air] = color;
    for (const s of dry) high(high(peak(s, 330, 0.8, -mud), 2300, shine), 7000, air);

    // Cola: um compressor lento segura os dois lados juntos
    const [L, R] = dry;
    const limit = db(-20);
    const [up, down] = [0.02, 0.28].map((t) => 1 - Math.exp(-1 / (t * RATE)));
    let force = 0;
    for (let i = 0; i < n; i++) {
      const now = Math.sqrt((L[i] * L[i] + R[i] * R[i]) / 2);
      force += (now - force) * (now > force ? up : down);
      if (force <= limit) continue;
      const g = (limit / force) ** glue;
      L[i] *= g;
      R[i] *= g;
    }
    // Volume final, com as pontas dobradas em vez de cortadas
    const g = db(loud - loudness(dry)[0]);
    for (const s of dry) {
      for (let i = 0; i < n; i++) {
        const x = s[i] * g;
        const a = Math.abs(x);
        s[i] = a <= 0.72 ? x : Math.sign(x) * (0.72 + 0.25 * Math.tanh((a - 0.72) / 0.25));
      }
      fade(s, 0.002, 1.2);
    }
    return dry;
  }
}
