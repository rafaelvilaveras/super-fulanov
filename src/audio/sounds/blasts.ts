// Explosões por matéria (as mesmas cores dos desenhos: fogo, energia, água, tinta, ácido, coral, ouro e pedra) e
// tamanho: 0 pequena, 1 média, 2 gigante. Estéreo: o choque vem do meio e o entulho cai para os lados.

import {
  bp, brown, crackWave, db, drift, drive, drop, env, fall, fm, gain, hp, level, lp, mix, noise, pink, place, put, ring, sec, shape, shock, silence, slide, squash, SR, tap,
  tone, unit, wide, type Rng, type Sig, type Stereo,
} from '../dsp';
import { arc, bubbles, debris, flame, splash, squelch, zap, type Matter } from '../matter';
import { echoes } from './guns';

type Size = 0 | 1 | 2;
const by = (size: Size, a: number, b: number, c: number) => [a, b, c][size];

/** Choque + soco grave: o miolo de toda explosão. `soft` = embaixo d'água, sem estalo */
function core(r: Rng, size: Size, soft = false): Sig {
  const dur = by(size, 0.6, 1.3, 2.4);
  const [from, to, len] = [by(size, 160, 118, 88), by(size, 58, 40, 30), by(size, 0.3, 0.75, 1.6)];
  // Embaixo: massa de ar (ruído grave) com uma nota curta só para dar o soco; nota longa vira bumbo
  const low = level(fall(lp(noise(r, len * 1.3), (t) => 200 + 1300 * Math.exp(-t / (len * 0.14)), 0.8), len * 1.1, soft ? 0.006 : 0.0008), 0.4);
  put(low, level(fall(tone(len, drop(from * r.near(0.04), to, len * 0.1)), len * 0.5, soft ? 0.006 : 0.001), 0.27));
  const s = put(silence(dur), drive(low, soft ? 2 : 2.8), 0, soft ? 0.85 : by(size, 0.95, 1.15, 1.3));
  if (soft) return s;
  const top = silence(dur);
  put(top, crackWave(0.35), 0, 0.8);
  put(top, shock(by(size, 1.5, 2.8, 4.6)), 0, 1);
  put(top, shock(by(size, 2.6, 5, 8)), 0.0016, -0.6);
  put(top, shock(by(size, 2, 3.6, 6)), by(size, 0.004, 0.006, 0.009), 0.5);
  put(top, level(fall(bp(noise(r, dur), (t) => 640 + 2600 * Math.exp(-t / 0.025), 0.45), by(size, 0.22, 0.45, 0.75), 0.0003), 0.44));
  drive(unit(squash(top, 0.32, 0.1)), by(size, 3, 4, 4.5), 0.05);
  return put(s, lp(top, (t) => by(size, 4200, 2600, 1900) + 12000 * Math.exp(-t / by(size, 0.04, 0.06, 0.09)), 0.6), 0, 0.9);
}

/** Espalha a mesma receita nos dois lados com sorteios diferentes */
function sides(out: Stereo, make: () => Sig, at: number, g: number) {
  put(out[0], make(), at, g);
  put(out[1], make(), at, g);
}
/** Entulho caindo pelos lados */
function rain(out: Stereo, r: Rng, matter: Matter, at: number, dur: number, count: number, size: [number, number], g: number) {
  for (const side of out) debris(side, r, matter, { at, dur, count: Math.ceil(count / 2), size, g });
}

function fire(r: Rng, size: Size): Stereo {
  const long = by(size, 1, 2.1, 3.6);
  const out = wide(long);
  place(out, core(r, size), 0, 1);
  // Bola de fogo: o ronco abre logo depois do choque e treme até apagar
  sides(out, () => level(env(flame(r, long, (t) => 420 + 2100 * Math.exp(-t / (long * 0.13)), 22), [0, 0.05], [by(size, 0.03, 0.05, 0.09), 1], [long * 0.4, 0.24], [long, 0.001]), by(size, 0.2, 0.32, 0.38)), 0.004, 1);
  sides(out, () => level(env(bp(pink(r, long * 0.8), (t) => 640 + 1100 * Math.exp(-t / 0.12), 0.5), [0, 0.01], [0.05, 1], [long * 0.8, 0.002]), by(size, 0.12, 0.18, 0.2)), 0.01, 1);
  sides(out, () => level(echoes(r, long, long * 0.8, 2300), by(size, 0.05, 0.1, 0.14)), 0.01, 1);
  if (size) rain(out, r, 'stone', 0.09, long * 0.55, by(size, 0, 34, 60), [0.7, 2.2], 0.16);
  if (size) rain(out, r, 'block', 0.14, long * 0.5, by(size, 0, 6, 14), [0.6, 1.4], 0.2);
  return out;
}

/** Energia: o clarão estala, o ar é sugado e sobram raios correndo no chão */
function energy(r: Rng, size: Size): Stereo {
  const long = by(size, 0.55, 1.5, 3.2);
  const out = wide(long);
  const mid = silence(long);
  put(mid, size ? core(r, size) : core(r, 0), 0, by(size, 0.6, 0.9, 1));
  put(mid, zap(r, by(size, 0.07, 0.14, 0.22), 3300), 0, 0.6);
  // Tom que despenca e se torce
  const len = by(size, 0.24, 0.8, 1.9);
  put(mid, level(fall(lp(fm(len, slide(by(size, 620, 430, 300), by(size, 140, 82, 52), len * 0.6), 1.41, (t) => 4.5 * Math.exp(-t / (len * 0.25))), (t) => 900 + 3200 * Math.exp(-t / (len * 0.2))), len, 0.002), by(size, 0.2, 0.2, 0.22)));
  place(out, mid);
  if (size) {
    sides(out, () => level(env(arc(r, long * 0.8, 92, 0.95), [0, 0.4], [0.05, 1], [long * 0.8, 0.002]), by(size, 0, 0.12, 0.15)), 0.01, 1);
    sides(out, () => level(env(flame(r, long, (t) => 380 + 1700 * Math.exp(-t / (long * 0.14)), 26), [0, 0.05], [0.05, 1], [long, 0.001]), by(size, 0, 0.22, 0.32)), 0.005, 1);
    rain(out, r, 'stone', 0.1, long * 0.5, by(size, 0, 16, 44), [0.7, 2], 0.12);
  }
  sides(out, () => level(echoes(r, long, long * 0.8, 2800), by(size, 0.03, 0.09, 0.13)), 0.008, 1);
  return out;
}

/** Debaixo d'água: soco surdo, a bolha de gás respira e a água cai de volta. `thick` = tinta, mais grossa e escura */
function water(r: Rng, size: Size, thick = false): Stereo {
  const long = by(size, 0.7, 1.7, 3.2);
  const out = wide(long);
  const mid = silence(long);
  put(mid, core(r, size, true), 0, 1);
  // A bolha encolhe e estoura de novo, cada vez mais fraca
  let at = 0;
  let gap = by(size, 0.045, 0.09, 0.17);
  for (let i = 0; i < 4; i++) {
    const hz = by(size, 120, 72, 44) * (1 + i * 0.16);
    put(mid, level(fall(tone(gap * 2.4, (t) => hz * (1 + 0.8 * Math.exp(-t / 0.02))), gap * 1.8, 0.004), 0.2 * 0.62 ** i), at);
    put(mid, level(fall(lp(noise(r, gap * 1.6), 900 - i * 120), gap * 1.4, 0.008), 0.26 * 0.66 ** i), at);
    at += gap;
    gap *= 0.8;
  }
  if (thick) put(mid, level(squelch(r, 0.3, 1.8), 0.4), 0.004);
  place(out, drive(unit(mid), 2));
  sides(out, () => level(splash(r, long, by(size, 0.8, 1.3, 1.9)), thick ? 0.18 : 0.34), 0.012, 1);
  if (thick) sides(out, () => level(env(bp(pink(r, long), (t) => 420 + 700 * Math.exp(-t / 0.2), 0.5), [0, 0.02], [0.06, 1], [long, 0.001]), 0.26), 0.01, 1);
  for (const side of out) bubbles(side, r, { at: 0.06, dur: long * 0.75, count: by(size, 30, 90, 180), mm: thick ? [1.2, 6.5] : [0.7, 4.5], g: 0.09, rise: 0.05 });
  sides(out, () => level(echoes(r, long, long * 0.75, 1900), by(size, 0.03, 0.07, 0.11)), 0.012, 1);
  return out;
}

/** Ácido: estoura molhado e fica fervendo na pedra */
function acid(r: Rng, size: Size): Stereo {
  const long = by(size, 1.15, 1.9, 3);
  const out = wide(long);
  const mid = silence(long);
  put(mid, core(r, size, true), 0, 0.5);
  put(mid, level(squelch(r, 0.3, 2), 0.42));
  put(mid, level(squelch(r, 0.24, 1.5), 0.26), 0.05);
  place(out, drive(unit(mid), 2));
  sides(out, () => {
    // Fervura: mil estalinhos que vão rareando
    const s = silence(long);
    let t = 0.03;
    while (t < long) {
      const n = Math.round(t * SR);
      const len = Math.min(sec(r.between(0.0006, 0.004)), s.length - n);
      const g = r.next() ** 2.4 * Math.exp(-t / (long * 0.36));
      for (let i = 0; i < len; i++) s[n + i] += g * (r.next() * 2 - 1) * (1 - i / len);
      t += r.between(0.0006, 0.004) * (1 + (t / long) * 4);
    }
    return level(hp(s, 1500), 0.17);
  }, 0, 1);
  sides(out, () => level(env(bp(noise(r, long), 2900, 0.45), [0, 0.01], [0.09, 1], [long, 0.002]), 0.09), 0, 1);
  for (const side of out) bubbles(side, r, { at: 0.02, dur: long * 0.7, count: by(size, 40, 70, 110), mm: [0.6, 3.4], g: 0.09, rise: 0.05 });
  return out;
}

/** Coral: casca se partindo em muitos pedaços */
function coral(r: Rng, size: Size): Stereo {
  const long = by(size, 0.7, 1.4, 2.4);
  const out = wide(long);
  place(out, core(r, size, size === 0), 0, 0.75);
  rain(out, r, 'coral', 0, long * 0.7, by(size, 26, 64, 110), [0.8, 2.8], 0.42);
  sides(out, () => level(splash(r, long, by(size, 0.6, 1.1, 1.8)), 0.18), 0.01, 1);
  return out;
}

/** Ouro: a água estoura com sinos dentro */
function gold(r: Rng, size: Size): Stereo {
  const out = water(r, size);
  const base = by(size, 587, 440, 294);
  const chord = ring(tap(0.5), out[0].length / SR, [1, 1.004, 1.5, 1.506, 2, 2.76, 4.07].map((q, i) => [base * q, by(size, 0.5, 1.2, 2.4) / (1 + i * 0.22), 1 / (1 + i * 0.35)]));
  place(out, unit(chord), 0.004, 0.14);
  return out;
}

/** Pedra: bloco que cai ou desaba; sem fogo nenhum */
function stone(r: Rng, size: Size): Stereo {
  const long = by(size, 0.9, 1.9, 3.2);
  const out = wide(long);
  const mid = silence(long);
  put(mid, level(fall(tone(0.7, drop(by(size, 128, 92, 74), by(size, 56, 42, 34), 0.05)), by(size, 0.18, 0.32, 0.5), 0.001), 0.26));
  put(mid, level(fall(lp(noise(r, 0.8), (t) => 420 + 2400 * Math.exp(-t / 0.022)), by(size, 0.22, 0.45, 0.7), 0.0004), 0.42));
  place(out, drive(unit(mid), 2.4));
  rain(out, r, 'block', 0, long * 0.5, by(size, 5, 14, 30), [0.7, 2.2], 0.4);
  rain(out, r, 'stone', 0.01, long * 0.8, by(size, 26, 70, 130), [0.6, 2.4], 0.24);
  sides(out, () => level(env(bp(pink(r, long), 520, 0.5), [0, 0.02], [0.05, 1], [long, 0.001]), 0.2), 0.01, 1);
  sides(out, () => env(hp(pink(r, long * 0.8), 2200), [0, 0.01], [0.12, 1], [long * 0.8, 0.002]), 0.02, 0.09); // areia escorrendo
  return out;
}

export type BlastKind = 'fire' | 'arc' | 'tide' | 'hex' | 'acid' | 'coral' | 'gold' | 'steel';
const KINDS: Record<BlastKind, (r: Rng, size: Size) => Stereo> = {
  fire, arc: energy, tide: water, hex: (r, size) => water(r, size, true), acid, coral, gold, steel: stone,
};
export const blast = (r: Rng, kind: BlastKind, size: Size): Stereo => KINDS[kind](r, size);

/** Parede desabando: racha, cede e o entulho escorre */
export function collapse(r: Rng): Stereo {
  const out = wide(2.8);
  const mid = silence(2.8);
  for (const [at, g] of [[0, 0.8], [0.09, 0.6], [0.21, 1]]) {
    put(mid, level(fall(lp(noise(r, 0.5), (t) => 420 + 2600 * Math.exp(-t / 0.018)), 0.32, 0.0004), 0.42 * g), at);
    put(mid, level(fall(tone(0.6, drop(105, 42, 0.05)), 0.28, 0.001), 0.24 * g), at);
  }
  place(out, drive(unit(mid), 2.6));
  rain(out, r, 'block', 0, 1.7, 46, [0.7, 2.6], 0.42);
  rain(out, r, 'stone', 0.02, 2.4, 170, [0.6, 2.6], 0.2);
  sides(out, () => level(env(bp(pink(r, 2.8), (t) => 380 + 420 * Math.exp(-t / 0.5), 0.5), [0, 0.05], [0.16, 1], [1, 0.4], [2.8, 0.001]), 0.26), 0, 1);
  sides(out, () => env(hp(pink(r, 2.4), 2000), [0, 0.02], [0.4, 1], [2.4, 0.002]), 0, 0.1);
  return out;
}

/** Trovão distante no fundo de uma arena: usado nas quedas do chefe e no tremor da maré */
export function quake(r: Rng): Stereo {
  const out = wide(2.4);
  sides(out, () => level(env(lp(brown(r, 2.4), 260), [0, 0.05], [0.3, 1], [2.4, 0.001]), 0.34), 0, 1);
  place(out, level(env(tone(2.2, slide(52, 32, 2)), [0, 0.02], [0.2, 1], [2.2, 0.001]), 0.1), 0, 1);
  sides(out, () => level(env(bp(pink(r, 2.4), 480, 0.5), [0, 0.02], [0.3, 1], [2.4, 0.001]), 0.1), 0, 1);
  rain(out, r, 'block', 0.1, 1.6, 12, [0.8, 2], 0.2);
  rain(out, r, 'stone', 0.1, 2, 50, [0.7, 2], 0.1);
  for (const side of out) gain(side, db(-1));
  return out;
}

/** Golpe pesado no chão (onda de choque de chefe, investida na parede) */
export function slam(r: Rng, size: 1 | 2): Stereo {
  const out = wide(size === 2 ? 2 : 1.2);
  const mid = mix(
    [level(fall(tone(1.2, drop(size === 2 ? 96 : 120, size === 2 ? 34 : 44, 0.06)), size === 2 ? 0.6 : 0.34, 0.001), 0.28), 1],
    [level(fall(lp(noise(r, 0.8), (t) => 380 + 2300 * Math.exp(-t / 0.02)), size === 2 ? 0.6 : 0.34, 0.0004), 0.42), 1],
  );
  place(out, drive(unit(mid), 2.4));
  rain(out, r, 'block', 0.004, 0.8, size * 9, [0.7, 2], 0.34);
  rain(out, r, 'stone', 0.02, 1.2, size * 34, [0.6, 2], 0.18);
  sides(out, () => level(echoes(r, 1.2 * size * 0.8, size, 1900), 0.1), 0.01, 1);
  return out;
}

/** Descarga em área: estalo e raios saindo para os lados */
export function discharge(r: Rng): Stereo {
  const out = wide(1);
  const mid = silence(1);
  put(mid, zap(r, 0.2, 2700), 0, 0.9);
  put(mid, shock(1.6), 0, 0.8);
  put(mid, level(fall(tone(0.5, drop(150, 54, 0.04)), 0.26, 0.001), 0.22));
  put(mid, level(fall(bp(noise(r, 0.5), (t) => 560 + 2200 * Math.exp(-t / 0.03), 0.6), 0.34, 0.001), 0.34));
  place(out, drive(unit(mid), 2.2));
  sides(out, () => level(env(arc(r, 0.8, 104, 0.9), [0, 1], [0.8, 0.002]), 0.2), 0, 1);
  for (const side of out) bubbles(side, r, { at: 0.02, dur: 0.6, count: 20, mm: [1.2, 6], g: 0.16 });
  return out;
}
/** Carga subindo antes da descarga (~0,65 s) */
export function buildUp(r: Rng): Sig {
  const s = silence(0.72);
  const crackle = drift(r, 24);
  put(s, env(lp(hum(slide(70, 260, 0.65)), 1500), [0, 0.02], [0.62, 1], [0.72, 0.01]), 0, 0.5);
  put(s, shape(env(arc(r, 0.7, 70, 1), [0, 0.03], [0.62, 1], [0.7, 0.01]), (t) => 0.6 + 0.6 * crackle(t)), 0, 0.5);
  return s;
}
const hum = (hz: (t: number) => number): Sig => drive(mix([tone(0.72, hz, 'saw'), 0.4], [tone(0.72, (t) => hz(t) * 1.01, 'saw', 0.3), 0.4]), 2);
