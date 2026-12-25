// Objetos do cenário se quebrando. Cada matéria tem três tempos: a pancada que parte, o que se solta no ar e os pedaços
// chegando ao chão (uns 200 ms depois).

import { bp, crackWave, drift, drive, drop, env, fall, hp, level, lp, noise, pink, put, ring, shape, silence, slide, tap, tone, type Mode, type Rng, type Sig } from '../dsp';
import { bounces, bubbles, debris, knock, squelch } from '../matter';

/** Fibras se rasgando: estalinhos amontoados no começo e cada vez mais raros */
function splinter(r: Rng, dur: number, hz: number): Sig {
  const s = silence(dur);
  for (let t = 0; t < dur - 0.012; t += r.between(0.0015, 0.004) * (1 + (t / dur) * 9)) {
    put(s, fall(bp(noise(r, 0.012), hz * r.log(0.5, 1.8), 1.6), 0.008, 0.0001), t, r.between(0.3, 1) * (1 - 0.7 * (t / dur)));
  }
  return s;
}

/** Barril, caixote, mesa: a tábua racha, as fibras rasgam, o oco responde e as ripas caem */
export function wood(r: Rng): Sig {
  const s = silence(1.25);
  put(s, crackWave(0.22), 0, 0.5);
  put(s, level(fall(tone(0.2, drop(210, 82, 0.022)), 0.16, 0.0008), 0.34));
  for (const [at, size, g] of [[0, 1.5, 0.5], [0.006, 0.8, 0.42], [0.016, 1.1, 0.4], [0.034, 0.6, 0.3]]) put(s, level(knock(r, 'wood', size * r.near(0.15)), g), at * r.between(0.7, 1.4));
  put(s, level(splinter(r, 0.24, 1900), 0.3), 0.002);
  drive(level(s, 0.55), 1.5);
  debris(s, r, 'wood', { at: 0.2, dur: 0.65, count: 11, size: [0.45, 1.3], g: 0.4, thin: 1.3 });
  for (let i = 0; i < 3; i++) bounces(s, r, 'wood', { at: r.between(0.24, 0.5), first: r.between(0.08, 0.13), hops: 3, size: r.between(0.8, 1.5), g: 0.32 });
  // Os pregos
  debris(s, r, 'link', { at: 0.1, dur: 0.6, count: 4, size: [0.7, 1.4], g: 0.06 });
  return s;
}
/** Vaso, urna, ânfora: a barriga do pote canta um instante e vira louça no chão */
export function clay(r: Rng): Sig {
  const s = silence(1.05);
  const f = r.log(310, 520);
  put(s, level(ring(tap(0.5), 0.2, [[f, 0.09, 1], [f * 1.52, 0.06, 0.7], [f * 2.63, 0.045, 0.6], [f * 3.9, 0.03, 0.4]]), 0.4));
  put(s, crackWave(0.12), 0, 0.5);
  put(s, level(knock(r, 'coral', 1.7), 0.5));
  put(s, level(knock(r, 'coral', 1.1), 0.36), r.between(0.004, 0.012));
  debris(s, r, 'coral', { at: 0.004, dur: 0.16, count: 12, size: [0.6, 1.8], g: 0.5 });
  debris(s, r, 'coral', { at: 0.17, dur: 0.6, count: 18, size: [0.5, 1.7], g: 0.36, thin: 1.5 });
  bounces(s, r, 'coral', { at: r.between(0.22, 0.36), first: 0.075, hops: 5, size: 1.5, g: 0.34 });
  // A terra que havia dentro
  put(s, level(env(hp(pink(r, 0.5), 2600), [0, 0.02], [0.05, 1], [0.5, 0.01]), 0.05), 0.02);
  return s;
}
/** Candelabro, estante, balança: ferro que desaba batendo em si mesmo */
export function iron(r: Rng): Sig {
  const s = silence(1.3);
  put(s, crackWave(0.16), 0, 0.4);
  put(s, level(knock(r, 'bar', 1.2), 0.6));
  put(s, level(knock(r, 'plate', 0.8), 0.46), 0.004);
  put(s, level(knock(r, 'action', 1.2), 0.42), 0.001);
  debris(s, r, 'link', { at: 0.01, dur: 0.3, count: 8, size: [0.8, 1.6], g: 0.2 });
  bounces(s, r, 'bar', { at: r.between(0.2, 0.28), first: 0.14, hops: 5, size: 0.9, g: 0.3 });
  bounces(s, r, 'bar', { at: r.between(0.26, 0.4), first: 0.1, hops: 4, size: 0.6, g: 0.2 });
  bounces(s, r, 'plate', { at: r.between(0.24, 0.42), first: 0.12, hops: 4, size: 0.6, g: 0.22 });
  return s;
}
/** Lampião: o vidro estoura e o fogo morre com um chiado */
export function glass(r: Rng): Sig {
  const s = silence(0.95);
  put(s, crackWave(0.1), 0, 0.5);
  put(s, level(fall(hp(noise(r, 0.05), 3600), 0.04, 0.0002), 0.4));
  put(s, level(knock(r, 'ice', 1.3), 0.4));
  debris(s, r, 'ice', { at: 0.002, dur: 0.22, count: 16, size: [0.5, 1.5], g: 0.5 });
  debris(s, r, 'ice', { at: 0.18, dur: 0.6, count: 18, size: [0.5, 1.2], g: 0.3, thin: 1.4 });
  bounces(s, r, 'plate', { at: 0.2, first: 0.1, hops: 4, size: 0.5, g: 0.2 });
  put(s, level(fall(bp(noise(r, 0.4), (t) => 900 + 2600 * Math.exp(-t / 0.3), 0.8), 0.35, 0.02), 0.14), 0.02);
  return s;
}
/** Velas: tombam moles com o pratinho de ferro, e a chama apaga */
export function wax(r: Rng): Sig {
  const s = silence(0.6);
  for (let i = 0; i < 4; i++) put(s, level(knock(r, 'wood', r.between(0.5, 0.9), 3), i ? r.between(0.12, 0.26) : 0.42), i ? r.between(0.02, 0.3) : 0);
  put(s, level(fall(lp(noise(r, 0.1), 900), 0.07, 0.001), 0.34));
  bounces(s, r, 'brass', { at: 0.06, first: 0.07, hops: 3, size: 1.8, g: 0.1 });
  put(s, level(env(bp(pink(r, 0.3), (t) => 420 + 1500 * Math.exp(-t / 0.14), 0.9), [0, 0.02], [0.03, 1], [0.3, 0.01]), 0.16), 0.01);
  return s;
}
/** Ossada: chocalha inteira, e um crânio sai quicando */
export function bones(r: Rng): Sig {
  const s = silence(1.1);
  put(s, crackWave(0.16), 0, 0.4);
  put(s, level(knock(r, 'bone', 1.6), 0.5));
  put(s, level(fall(tone(0.1, drop(200, 90, 0.014)), 0.07, 0.0008), 0.26));
  debris(s, r, 'bone', { at: 0.002, dur: 0.24, count: 16, size: [0.5, 1.7], g: 0.6 });
  debris(s, r, 'bone', { at: 0.2, dur: 0.6, count: 14, size: [0.5, 1.5], g: 0.36, thin: 1.4 });
  bounces(s, r, 'bone', { at: r.between(0.2, 0.3), first: 0.13, hops: 5, size: 2.2, g: 0.5 });
  return s;
}
/** Lápide: racha com peso e desaba em blocos */
export function rock(r: Rng): Sig {
  const s = silence(1.35);
  put(s, crackWave(0.3), 0, 0.5);
  put(s, level(fall(tone(0.3, drop(150, 48, 0.03)), 0.22, 0.001), 0.4));
  put(s, level(knock(r, 'block', 1.1), 0.5));
  put(s, level(splinter(r, 0.2, 2600), 0.24), 0.001);
  debris(s, r, 'stone', { at: 0.01, dur: 0.5, count: 18, size: [0.7, 1.9], g: 0.34 });
  drive(level(s, 0.55), 1.4);
  for (let i = 0; i < 4; i++) put(s, level(knock(r, 'block', r.between(0.8, 1.5)), r.between(0.14, 0.28)), r.between(0.2, 0.6));
  debris(s, r, 'stone', { at: 0.25, dur: 0.9, count: 20, size: [0.5, 1.5], g: 0.22, thin: 1.5 });
  put(s, level(env(hp(pink(r, 0.9), 1900), [0, 0.02], [0.1, 1], [0.9, 0.01]), 0.06), 0.05);
  return s;
}
/** Saco e rolo de pano: o tecido rasga e o grão escorre */
export function cloth(r: Rng): Sig {
  const s = silence(0.95);
  const [tear, pour] = [drift(r, 90), drift(r, 30)];
  put(s, level(fall(tone(0.14, drop(130, 62, 0.02)), 0.1, 0.002), 0.36));
  put(s, level(fall(lp(noise(r, 0.1), 700), 0.08, 0.001), 0.3));
  put(s, level(shape(env(bp(noise(r, 0.26), slide(1300, 3900, 0.26), 0.9), [0, 0.1], [0.04, 1], [0.26, 0.02]), (t) => 0.25 + Math.abs(tear(t))), 0.4), 0.004);
  put(s, level(shape(env(hp(noise(r, 0.7), 3400), [0, 0.02], [0.12, 1], [0.7, 0.01]), (t) => 0.5 + 0.5 * Math.abs(pour(t))), 0.14), 0.14);
  return s;
}
/** Ovo, casulo, ova: a pele estoura e tudo escorre */
export function pod(r: Rng): Sig {
  const s = silence(0.8);
  put(s, crackWave(0.2), 0, 0.3);
  put(s, level(squelch(r, 0.34, 2.6), 0.5));
  put(s, level(fall(tone(0.16, drop(240, 70, 0.02)), 0.12, 0.001), 0.36));
  drive(level(s, 0.55), 1.4);
  for (const [from, to, g] of [[0.14, 0.22, 0.24], [0.24, 0.36, 0.16], [0.34, 0.5, 0.1]]) put(s, level(squelch(r, 0.16, 1.7), g), r.between(from, to));
  bubbles(s, r, { at: 0.04, dur: 0.6, count: 46, mm: [0.8, 5], g: 0.22 });
  return s;
}
/** Cogumelo: um estouro fofo, e o pó de luz que sobe tilintando */
export function spores(r: Rng): Sig {
  const s = silence(0.95);
  put(s, level(fall(tone(0.12, drop(320, 120, 0.02)), 0.09, 0.001), 0.34));
  put(s, level(fall(bp(pink(r, 0.3), (t) => 500 + 1500 * Math.exp(-t / 0.05), 0.7), 0.22, 0.003), 0.4));
  put(s, level(knock(r, 'wood', 0.6, 2.4), 0.2));
  for (let i = 0; i < 5; i++) {
    const f = r.log(1400, 3300);
    put(s, level(ring(tap(1.2), 0.5, [[f, 0.4, 1], [f * 1.34, 0.3, 0.5], [f * 2.52, 0.2, 0.25]]), 0.05 * r.between(0.5, 1)), 0.02 + i * r.between(0.03, 0.08));
  }
  return s;
}
/** Harpa e cravo: as cordas rebentam uma atrás da outra */
export function strings(r: Rng): Sig {
  const s = silence(1.9);
  for (let i = 0; i < 9; i++) {
    const f = 98 * 2 ** (r.pick([0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19, 20, 24]) / 12);
    const modes = Array.from({ length: 9 }, (_, k): Mode => [f * (k + 1) * Math.sqrt(1 + 0.0005 * (k + 1) ** 2), (1.3 * r.between(0.6, 1)) / (k + 1) ** 0.55, 1 / (k + 1) ** 0.8]);
    const at = i * r.between(0.012, 0.045);
    put(s, level(ring(tap(0.3), 1.4, modes), r.between(0.1, 0.26)), at);
    put(s, level(fall(hp(noise(r, 0.01), 3000), 0.007, 0.0001), 0.12), at);
  }
  return s;
}
