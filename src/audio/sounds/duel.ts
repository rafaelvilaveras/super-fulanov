// O combate do Ato 2: aço que corta o ar, morde e canta; e a carne no braço, que estica, rasga e mastiga.

import {
  backwards, bp, brown, crackWave, drift, drive, drop, env, fall, hp, level, loop, lp, noise, pink, place, put, ring, shape, shock, silence, slide, SR, tap, tone, unit, wide,
  type Mode, type Rng, type Sig, type Stereo,
} from '../dsp';
import { bubbles, debris, flame, knock, squelch } from '../matter';
import { chorus, throat } from '../throat';
import { heartbeat } from './body';
import { echoes, rub } from './guns';
import { flesh as meat, snap } from './hits';

// ------------------------------------------------------------------ aço

/** Ar rasgado: a faixa sobe até o meio do golpe (`peak`, fração) e desce mais devagar */
function gust(r: Rng, dur: number, lo: number, hi: number, peak = 0.26, q = 1.1): Sig {
  const bump = (t: number) => {
    const x = t / dur - peak;
    return Math.exp(-((x / (x < 0 ? peak * 0.5 : (1 - peak) * 0.4)) ** 2));
  };
  return unit(shape(bp(pink(r, dur), (t) => lo * (hi / lo) ** bump(t), q), (t) => bump(t) ** 1.4));
}
/** Barra de aço vibrando: `hz` mais baixo = lâmina maior. As notas saem aos pares, um fio desafinadas */
function sing(r: Rng, hz: number, t60: number, hit: Sig = tap(0.16)): Sig {
  const modes: Mode[] = [];
  for (const [q, t, g] of [[1, 1, 0.8], [2.76, 0.62, 1], [5.4, 0.34, 0.7], [8.93, 0.16, 0.4]])
    for (const [beat, share] of [[1, 1], [r.between(1.004, 1.009), 0.7]]) modes.push([hz * q * beat, t60 * t, g * share]);
  return unit(ring(hit, t60 + 0.06, modes));
}
/** Aço puxado contra aço: raspa e fica cantando */
function shing(r: Rng, dur: number, hz: number): Sig {
  const scrape = env(noise(r, dur * 0.5), [0, 0.05], [dur * 0.34, 1], [dur * 0.5, 0.01]);
  const s = silence(dur);
  put(s, env(sing(r, hz, dur * 0.8, scrape), [0, 0.3], [dur * 0.4, 1], [dur, 0.01]), 0, 0.5);
  return put(s, unit(env(bp(noise(r, dur * 0.5), slide(hz * 2.6, hz * 6, dur * 0.4), 1.4), [0, 0.02], [dur * 0.36, 1], [dur * 0.5, 0.01])), 0, 0.4);
}
/** O fio entrando: um rasgo curto que desce */
const slit = (r: Rng, dur: number, hz: number): Sig => unit(fall(bp(noise(r, dur), (t) => hz * (0.24 + 0.76 * Math.exp(-t / (dur * 0.28))), 1.1), dur * 0.85, 0.0015));
/** Pancada no peito: o tambor de guerra */
const drum = (dur: number, from: number, to: number): Sig => drive(fall(tone(dur, drop(from, to, 0.028)), dur * 0.8, 0.001), 2.2);

/** O corte passando. Quem o toca é o começo do corte: o ar é mais forte no meio dele. Este é o de quem apara */
export function light(r: Rng): Sig {
  const s = silence(0.24);
  put(s, gust(r, 0.17, 800, 4300 * r.near(0.12), 0.24, 1.2));
  put(s, gust(r, 0.12, 2600, 8200, 0.3, 1.7), 0.004, 0.42);
  return put(s, sing(r, 1720 * r.near(0.05), 0.15), 0.02, 0.05);
}
/** Degoladoras: dois fios curtos, um atrás do outro */
export function twin(r: Rng): Sig {
  const s = silence(0.28);
  for (const [at, hi, g] of [[0, 5000, 1], [0.05 * r.near(0.1), 6700, 0.85]]) {
    put(s, gust(r, 0.1, 1100, hi * r.near(0.1), 0.26, 1.3), at, g);
    put(s, gust(r, 0.075, 3600, 9800, 0.3, 1.9), at + 0.003, g * 0.45);
    put(s, sing(r, (at ? 2620 : 2210) * r.near(0.03), 0.12), at + 0.014, 0.05);
  }
  return s;
}
/** Montante: a lâmina larga abre o ar */
export function mid(r: Rng): Sig {
  const s = silence(0.46);
  put(s, gust(r, 0.32, 330, 2100 * r.near(0.1), 0.25));
  put(s, gust(r, 0.24, 1300, 5600, 0.3, 1.5), 0.006, 0.4);
  put(s, env(tone(0.24, drop(150, 74, 0.05)), [0, 0.02], [0.07, 1], [0.24, 0.01]), 0, 0.4);
  return put(s, sing(r, 780 * r.near(0.04), 0.4), 0.03, 0.06);
}
/** Partasana: o ar furado sobe reto e para de repente; a haste verga */
export function thrust(r: Rng): Sig {
  const s = silence(0.46);
  put(s, unit(env(bp(pink(r, 0.22), slide(620, 5400 * r.near(0.08), 0.095), 2.3), [0, 0.02], [0.088, 1], [0.12, 0.1], [0.22, 0.004])));
  put(s, unit(env(bp(noise(r, 0.14), slide(2400, 9600, 0.09), 2.6), [0, 0.01], [0.08, 1], [0.105, 0.06], [0.14, 0.004])), 0, 0.4);
  const bend = fall(tone(0.3, drop(250, 158, 0.03)), 0.24, 0.002);
  put(s, shape(bend, (t) => 0.55 + 0.45 * Math.cos(t * 6.28 * 31)), 0.088, 0.42);
  put(s, knock(r, 'action', 1.7), 0.088, 0.16);
  return put(s, sing(r, 1310 * r.near(0.03), 0.3), 0.088, 0.07);
}
/** Ceifadeira: assobio comprido que dá a volta, com a corrente atrás */
export function reaping(r: Rng): Sig {
  const s = silence(0.72);
  const hi = 2500 * r.near(0.08);
  put(s, gust(r, 0.6, 420, hi, 0.19, 2.2));
  put(s, gust(r, 0.58, 880, hi * 0.8, 0.21, 9), 0.01, 0.5);
  for (let t = 0.05; t < 0.5; t += r.between(0.022, 0.05)) put(s, knock(r, 'link', r.between(1.3, 1.9)), t, r.between(0.06, 0.16));
  return put(s, sing(r, 655 * r.near(0.03), 0.55), 0.06, 0.05);
}
/** Rodela: o disco gira e canta, dente a dente */
export function saw(r: Rng): Sig {
  const s = silence(0.42);
  const teeth = r.between(66, 78);
  const bite = (t: number) => 0.25 + 0.75 * Math.abs(Math.sin(Math.PI * teeth * t * (1 - 0.55 * t))) ** 0.6;
  put(s, shape(gust(r, 0.3, 900, 3500 * r.near(0.08), 0.28, 1.6), bite));
  put(s, shape(sing(r, 1240 * r.near(0.03), 0.34, fall(hp(noise(r, 0.12), 2600), 0.1, 0.01)), bite), 0.006, 0.34);
  return put(s, shape(gust(r, 0.22, 3400, 8800, 0.3, 2), bite), 0.004, 0.3);
}
/** Malho */
export function heavy(r: Rng): Sig {
  const s = silence(0.62);
  put(s, gust(r, 0.46, 130, 950 * r.near(0.1), 0.22, 0.9));
  put(s, gust(r, 0.32, 520, 2700, 0.28, 1.2), 0.004, 0.34);
  put(s, env(tone(0.4, drop(104, 50, 0.08)), [0, 0.02], [0.09, 1], [0.4, 0.01]), 0, 0.75);
  for (let i = 0; i < 4; i++) put(s, knock(r, 'link', 1.5), 0.02 + i * r.between(0.02, 0.05), 0.045);
  put(s, sing(r, 410 * r.near(0.04), 0.42), 0.04, 0.05);
  return drive(unit(s), 1.5);
}
/** A cabeça do Malho no chão */
export function thud(r: Rng): Sig {
  const s = silence(0.7);
  put(s, drum(0.4, 126, 40), 0, 0.8);
  put(s, knock(r, 'block', 0.8), 0, 0.8);
  put(s, unit(fall(lp(noise(r, 0.16), 760), 0.13, 0.0006)), 0, 0.6);
  put(s, knock(r, 'plate', 0.7), 0.001, 0.16);
  debris(s, r, 'stone', { at: 0.02, dur: 0.4, count: 14, size: [0.5, 1.5], g: 0.2 });
  return drive(unit(s), 1.8);
}
/** Mk III: o fogo na lâmina lambe o ar */
export const ember = (r: Rng): Sig => env(flame(r, 0.42, (t) => 420 + 1500 * Math.exp(-(((t - 0.1) / 0.09) ** 2)), 30), [0, 0.02], [0.09, 1], [0.42, 0.004]);

/** Fio na carne */
export function bite(r: Rng): Sig {
  const s = silence(0.36);
  put(s, slit(r, 0.13, 5600 * r.near(0.12)), 0, 0.8);
  put(s, meat(r, 1.25), 0.004, 1);
  put(s, squelch(r, 0.26, 1.8), 0.02, 0.45);
  if (r.chance(0.7)) put(s, knock(r, 'bone', 1.2), 0.008, 0.4);
  return drive(unit(s), 1.4);
}
/** Ferro que esmaga: osso e casca cedendo */
export function crush(r: Rng): Sig {
  const s = silence(0.6);
  put(s, crackWave(0.3), 0, 0.6);
  put(s, drum(0.34, 150, 44), 0, 0.45);
  put(s, knock(r, 'block', 1.2), 0, 0.9);
  put(s, squelch(r, 0.3, 2.4), 0.004, 0.8);
  debris(s, r, 'bone', { at: 0.004, dur: 0.24, count: 13, size: [0.6, 1.8], g: 0.8 });
  return drive(unit(s), 2.2);
}
/** Partido ao meio: o fio atravessa, a carne abre e as metades caem */
export function cleave(r: Rng): Sig {
  const s = silence(1.15);
  put(s, slit(r, 0.24, 6400), 0, 0.9);
  put(s, squelch(r, 0.36, 2.6), 0.03, 0.9);
  put(s, drum(0.4, 128, 40), 0.02, 0.4);
  const tear = drift(r, 60);
  put(s, unit(shape(fall(bp(noise(r, 0.34), (t) => 620 + 1900 * Math.exp(-t / 0.06), 0.8), 0.3, 0.01), (t) => 0.3 + 0.9 * Math.abs(tear(t)))), 0.05, 0.6);
  debris(s, r, 'bone', { at: 0.02, dur: 0.3, count: 16, size: [0.6, 1.8], g: 0.6 });
  drive(unit(s), 1.8);
  put(s, sing(r, 690, 0.8), 0.01, 0.07);
  for (const [at, g] of [[0.46, 0.5], [0.58, 0.36]]) {
    put(s, meat(r, 1.2), at * r.near(0.08), g);
    put(s, fall(tone(0.2, drop(105, 46, 0.03)), 0.16, 0.001), at, g * 0.5);
  }
  return bubbles(s, r, { at: 0.06, dur: 0.6, count: 50, mm: [0.7, 3.4], g: 0.11, rise: 0.05 });
}

/** A lâmina sobe e junta força (~0,35 s) */
export function charge(r: Rng): Sig {
  const s = silence(0.52);
  put(s, backwards(fall(sing(r, 640, 0.36), 0.34)), 0, 0.4);
  put(s, env(bp(pink(r, 0.5), slide(240, 1500, 0.36), 1.3), [0, 0.02], [0.36, 1], [0.5, 0.01]), 0, 0.7);
  return put(s, env(lp(drive(tone(0.5, slide(52, 118, 0.36), 'saw'), 2), 520), [0, 0.02], [0.36, 1], [0.5, 0.01]), 0, 0.3);
}
/** Pronta: o aço brilha */
export function ready(r: Rng): Sig {
  const s = silence(0.85);
  put(s, shing(r, 0.2, 1500), 0, 0.5);
  put(s, sing(r, 990, 0.7), 0.05, 0.6);
  put(s, sing(r, 1485, 0.5), 0.055, 0.28);
  return put(s, drum(0.22, 120, 58), 0.05, 0.3);
}
/** Desce cravando */
export function plunge(r: Rng): Sig {
  const s = silence(0.6);
  put(s, gust(r, 0.5, 260, 2600, 0.2, 1.2));
  put(s, gust(r, 0.4, 1500, 6800, 0.18, 1.6), 0, 0.36);
  put(s, sing(r, 560, 0.45), 0.03, 0.08);
  return put(s, env(tone(0.5, slide(190, 62, 0.45)), [0, 0.02], [0.08, 1], [0.5, 0.01]), 0, 0.4);
}
/** Atravessa quem está no caminho: dois fios cruzados e o corpo passando */
export function pass(r: Rng): Sig {
  const s = silence(0.55);
  put(s, gust(r, 0.36, 420, 3600, 0.26));
  put(s, gust(r, 0.13, 2600, 8600, 0.3, 1.7), 0.03, 0.6);
  put(s, gust(r, 0.13, 2200, 7400, 0.3, 1.7), 0.085, 0.55);
  put(s, shing(r, 0.34, 1240), 0.02, 0.16);
  return put(s, env(tone(0.3, drop(170, 60, 0.07)), [0, 0.02], [0.06, 1], [0.3, 0.01]), 0, 0.5);
}
/** Arremesso: sai da mão e vai girando */
export function hurl(r: Rng): Sig {
  const s = silence(0.66);
  put(s, rub(r, 0.07, 1300), 0, 0.25);
  put(s, gust(r, 0.34, 240, 2300, 0.24), 0.02);
  const spin = gust(r, 0.6, 700, 1700, 0.2, 1.6);
  put(s, shape(spin, (t) => 0.5 + 0.5 * Math.cos(t * 6.28 * 21)), 0.03, 0.5);
  return put(s, sing(r, 860, 0.5), 0.03, 0.06);
}
/** De volta na palma */
export function grip(r: Rng): Sig {
  const s = silence(0.42);
  put(s, unit(fall(bp(noise(r, 0.08), 1000, 0.8), 0.06, 0.0006)), 0, 0.8);
  put(s, fall(tone(0.1, drop(210, 96, 0.012)), 0.08, 0.0008), 0, 0.7);
  put(s, knock(r, 'action', 1.4), 0.002, 0.5);
  return put(s, sing(r, 940, 0.32), 0.002, 0.13);
}
/** Cravada: entra na pedra e fica tremendo */
export function stick(r: Rng): Sig {
  const s = silence(0.95);
  put(s, crackWave(0.24), 0, 0.7);
  put(s, knock(r, 'block', 0.9), 0, 0.7);
  put(s, knock(r, 'bar', 0.9), 0, 0.5);
  put(s, drum(0.2, 170, 62), 0, 0.8);
  debris(s, r, 'stone', { at: 0.01, dur: 0.4, count: 9, size: [0.5, 1.3], g: 0.16 });
  put(s, shape(sing(r, 172, 0.85), (t) => 0.55 + 0.45 * Math.cos(t * 6.28 * (25 - 9 * t))), 0.004, 0.42);
  return put(s, shape(sing(r, 1130, 0.5), (t) => 0.5 + 0.5 * Math.cos(t * 6.28 * 25)), 0.004, 0.1);
}
/** Corrente correndo */
export function chain(r: Rng): Sig {
  const s = silence(0.7);
  put(s, gust(r, 0.34, 420, 2300, 0.2), 0, 0.5);
  let gap = 0.009;
  for (let t = 0.006; t < 0.56; gap *= 1.05) {
    put(s, knock(r, 'link', r.between(0.9, 1.5)), t, r.between(0.3, 0.75) * (1 - t));
    t += gap * r.near(0.3);
  }
  return put(s, knock(r, 'bar', 0.7), 0.004, 0.25);
}

/** Aparou: duas lâminas se encontram, o aço canta e o ar treme */
export function parry(r: Rng): Stereo {
  const out = wide(1.7);
  const s = silence(1.7);
  put(s, crackWave(0.3), 0, 0.9);
  put(s, shock(0.8), 0, 0.7);
  put(s, knock(r, 'bar', 0.7), 0, 0.7);
  put(s, knock(r, 'bar', 0.85), 0.0032, 0.55);
  put(s, knock(r, 'plate', 1.2), 0.001, 0.5);
  put(s, drum(0.4, 180, 46), 0, 0.9);
  put(s, unit(fall(hp(noise(r, 0.3), 4600), 0.2, 0.0004)), 0, 0.22);
  place(out, drive(unit(s), 2));
  // Cada lâmina canta de um lado
  const hz = r.pick([1046, 1109, 1175]);
  place(out, sing(r, hz, 1.5), 0.001, 0.26, -0.5);
  place(out, sing(r, hz * 1.335, 1.25), 0.003, 0.2, 0.5);
  return out;
}

/** Vai executar: o tambor e o aço saindo */
export function doom(r: Rng): Sig {
  const s = silence(0.7);
  put(s, drum(0.6, 118, 38), 0, 0.5);
  put(s, unit(fall(lp(noise(r, 0.14), 900), 0.1, 0.0006)), 0, 0.5);
  put(s, sing(r, 590, 0.6), 0.02, 0.12);
  return put(s, shing(r, 0.32, 1180), 0.03, 0.9);
}
/** Executado: a lâmina sai rasgando, dois golpes de tambor e o coro lá embaixo */
export function reap(r: Rng): Stereo {
  const out = wide(2);
  const s = silence(1.4);
  put(s, slit(r, 0.3, 6000), 0, 0.7);
  put(s, squelch(r, 0.42, 3), 0.01, 1);
  put(s, squelch(r, 0.3, 2.2), 0.13, 0.7);
  debris(s, r, 'bone', { at: 0.01, dur: 0.36, count: 20, size: [0.6, 1.9], g: 0.6 });
  put(s, drum(0.7, 132, 36), 0, 0.5);
  put(s, drum(0.6, 112, 34), 0.17, 0.32);
  bubbles(s, r, { at: 0.08, dur: 0.8, count: 60, mm: [0.7, 3.6], g: 0.1, rise: 0.05 });
  place(out, drive(unit(s), 2));
  const deep = { dur: 1.5, pitch: [[0, 73.4], [1, 69.3]] as [number, number][], mouth: 'aou', tract: 1.12, rough: 0.12, breath: 0.12, grit: 1.4, rise: 0.12, release: 0.7 };
  place(out, chorus(r, deep, [[1, 1, 1], [1.5, 1, 0.6]]), 0.03, 0.26, -0.5);
  place(out, chorus(r, deep, [[1, 1.05, 1], [2, 1, 0.4]]), 0.05, 0.26, 0.5);
  place(out, sing(r, 720, 1.2), 0.01, 0.07);
  return out;
}

/** Fúria cheia: o sangue bate e a carne rosna */
export function brim(r: Rng): Sig {
  const s = silence(1.15);
  put(s, heartbeat(), 0, 0.5);
  put(s, throat(r, { dur: 0.95, pitch: [[0, 54], [0.5, 82], [1, 60]], mouth: 'uoxo', tract: 1.7, rough: 1, breath: 0.5, grit: 4, rise: 0.4, release: 0.4 }), 0.05, 0.7);
  put(s, unit(env(flame(r, 0.9, slide(300, 1300, 0.6)), [0, 0.02], [0.5, 1], [0.9, 0.004])), 0.05, 0.5);
  return put(s, sing(r, 660, 0.7), 0.3, 0.16);
}
/** Fúria solta */
export function rage(r: Rng): Stereo {
  const out = wide(1.7);
  const s = silence(1.4);
  put(s, shock(3.4), 0, 1);
  put(s, drum(0.9, 110, 32), 0, 0.6);
  put(s, unit(fall(bp(noise(r, 0.6), (t) => 420 + 2600 * Math.exp(-t / 0.05), 0.5), 0.42, 0.0006)), 0, 1);
  drive(unit(s), 2.6);
  put(s, env(flame(r, 1.1, slide(1500, 340, 0.8), 26), [0, 0.5], [0.06, 1], [1.1, 0.003]), 0.02, 0.6);
  place(out, s);
  const roar = { dur: 0.95, pitch: [[0, 118], [0.14, 176], [0.6, 128], [1, 62]] as [number, number][], mouth: 'xaxo', tract: 1.45, rough: 1, breath: 0.55, grit: 4.6, rise: 0.05, release: 0.5 };
  place(out, chorus(r, roar, [[1, 1, 1], [0.5, 1.2, 0.8]]), 0.01, 0.5, -0.3);
  place(out, chorus(r, roar, [[1.02, 1.08, 1], [0.75, 1.1, 0.5]]), 0.02, 0.5, 0.3);
  for (const side of out) put(side, level(echoes(r, 1.5, 1.3, 1900), 0.09), 0.01);
  return out;
}

// ------------------------------------------------------------------ carne

/** Tendão esticando: prende e solta, de `from` a `to` vezes por segundo */
function strain(r: Rng, dur: number, from: number, to: number, size = 1): Sig {
  const hits = silence(dur);
  for (let t = 0; t < dur; t += r.near(0.3) / (from * (to / from) ** (t / dur))) hits[Math.min(hits.length - 1, Math.round(t * SR))] = r.between(0.35, 1);
  return unit(ring(hits, dur, [[250, 0.034, 1], [610, 0.024, 0.9], [1180, 0.014, 0.6], [2300, 0.008, 0.25]].map(([hz, t60, g]) => [(hz / size) * r.near(0.06), t60, g])));
}
/** Garras se fechando, uma atrás da outra */
function talons(s: Sig, r: Rng, at: number, g: number, gap = 0.006) {
  for (let i = 0; i < 4; i++) put(s, knock(r, 'bone', r.between(0.7, 1.1)), at + i * gap * r.near(0.4), g * r.between(0.6, 1));
  return s;
}

/** O braço dispara */
export function reach(r: Rng): Sig {
  const s = silence(0.36);
  put(s, squelch(r, 0.14, 2), 0, 0.7);
  put(s, gust(r, 0.26, 320, 2700, 0.4, 1.3), 0, 0.75);
  return put(s, env(strain(r, 0.24, 60, 260), [0, 1], [0.24, 0.02]), 0, 0.5);
}
/** Agarrou */
export function grab(r: Rng): Sig {
  const s = silence(0.32);
  put(s, squelch(r, 0.24, 2.4), 0, 1);
  put(s, drum(0.16, 190, 66), 0, 0.35);
  talons(s, r, 0, 0.7);
  return drive(unit(s), 1.6);
}
/** Puxado pela carne */
export function zip(r: Rng): Sig {
  const s = silence(0.5);
  put(s, gust(r, 0.46, 240, 2000, 0.5, 1.1), 0, 1);
  return put(s, env(strain(r, 0.4, 46, 190, 1.2), [0, 0.3], [0.2, 1], [0.4, 0.02]), 0, 0.55);
}
/** Três garras rasgando */
export function rip(r: Rng): Sig {
  const s = silence(0.44);
  put(s, gust(r, 0.26, 340, 2400, 0.26), 0, 0.6);
  for (let i = 0; i < 3; i++) put(s, slit(r, 0.12, r.between(2900, 4600)), 0.028 + i * 0.017, 0.62 - i * 0.1);
  put(s, squelch(r, 0.28, 2.2), 0.04, 0.8);
  return drive(unit(s), 1.5);
}
/** Um corpo girando na ponta do tentáculo */
export function whirl(r: Rng): Sig {
  const s = silence(0.55);
  put(s, gust(r, 0.5, 110, 720, 0.42, 0.9), 0, 1);
  const flap = drift(r, 24);
  put(s, unit(shape(gust(r, 0.44, 500, 1500, 0.42, 1), (t) => 0.4 + 0.8 * Math.abs(flap(t)))), 0.02, 0.4);
  return put(s, env(tone(0.45, drop(96, 56, 0.1)), [0, 0.02], [0.18, 1], [0.45, 0.01]), 0, 0.5);
}
/** Solta o preso em cima dos outros */
export function sling(r: Rng): Sig {
  const s = silence(0.6);
  put(s, env(strain(r, 0.12, 300, 90), [0, 1], [0.12, 0.05]), 0, 0.5);
  put(s, squelch(r, 0.2, 2.2), 0.01, 0.8);
  put(s, gust(r, 0.5, 170, 1700, 0.24, 1), 0.02, 1);
  return drive(unit(put(s, drum(0.3, 140, 50), 0.01, 0.8)), 1.5);
}
/** A mandíbula fecha: osso, carne e o que havia dentro */
export function chomp(r: Rng): Sig {
  const s = silence(0.62);
  put(s, snap(r, 'bone', 1.6), 0, 1);
  put(s, squelch(r, 0.34, 2.8), 0.006, 0.8);
  debris(s, r, 'bone', { at: 0.01, dur: 0.24, count: 15, size: [0.6, 1.7], g: 0.55 });
  return bubbles(drive(unit(s), 1.7), r, { at: 0.03, dur: 0.4, count: 26, mm: [0.9, 4], g: 0.12, rise: 0.05 });
}
/** Mastigando */
export function chew(r: Rng): Sig {
  const s = silence(0.24);
  put(s, squelch(r, 0.18, 2.2), 0, 0.9);
  debris(s, r, 'bone', { dur: 0.11, count: 7, size: [0.7, 1.6], g: 0.6 });
  return put(s, fall(tone(0.1, drop(150, 74, 0.02)), 0.08, 0.001), 0, 0.5);
}
/** Cospe uma carga de ossos */
export function spit(r: Rng): Sig {
  const s = silence(0.9);
  put(s, shock(1.8), 0, 0.9);
  put(s, drum(0.4, 150, 46), 0, 0.9);
  put(s, squelch(r, 0.26, 2.6), 0, 0.8);
  put(s, unit(fall(bp(noise(r, 0.34), (t) => 640 + 2500 * Math.exp(-t / 0.04), 0.7), 0.26, 0.0006)), 0, 0.6);
  put(s, throat(r, { dur: 0.4, pitch: [[0, 142], [1, 58]], mouth: 'xou', tract: 1.45, rough: 1, breath: 1, grit: 4, rise: 0.03 }), 0, 0.5);
  drive(unit(s), 2.2);
  debris(s, r, 'bone', { at: 0.004, dur: 0.3, count: 20, size: [0.6, 1.5], g: 0.42 });
  return put(s, level(echoes(r, 0.8, 0.7), 0.07), 0.006);
}
/** O tentáculo aperta: couro molhado que range e osso que estala */
export function squeeze(r: Rng): Sig {
  const s = silence(0.44);
  put(s, env(strain(r, 0.34, 30, 120, 1.6), [0, 0.3], [0.13, 1], [0.34, 0.02]), 0, 0.95);
  put(s, squelch(r, 0.24, 2), 0.02, 0.55);
  put(s, env(tone(0.32, drop(96, 56, 0.1)), [0, 0.02], [0.09, 1], [0.32, 0.01]), 0, 0.5);
  if (r.chance(0.8)) debris(s, r, 'bone', { at: 0.07, dur: 0.15, count: 6, size: [0.8, 1.8], g: 0.5 });
  return drive(unit(s), 1.5);
}
/** O chicote de carne sai do braço: o assobio corre até a ponta */
export function lash(r: Rng): Sig {
  const s = silence(0.4);
  put(s, squelch(r, 0.12, 2.2), 0, 0.5);
  put(s, gust(r, 0.32, 260, 4300 * r.near(0.1), 0.5, 1.3), 0, 1);
  return put(s, env(strain(r, 0.2, 110, 420, 0.8), [0, 0.6], [0.2, 0.02]), 0.02, 0.35);
}
/** O estalo da ponta */
export function snapTip(r: Rng): Sig {
  const s = silence(0.55);
  put(s, crackWave(0.2), 0, 1);
  put(s, shock(0.5), 0, 0.45);
  put(s, unit(fall(bp(noise(r, 0.12), (t) => 1700 + 5400 * Math.exp(-t / 0.012), 0.8), 0.08, 0.0004)), 0, 0.85);
  put(s, squelch(r, 0.16, 2.4), 0.004, 0.45);
  return put(s, level(echoes(r, 0.5, 0.5), 0.08), 0.008);
}
/** A Bocarra puxa o ar: o vento geme na goela e os dentes batem (laço) */
export function suck(r: Rng): Sig {
  const dur = 2.4;
  const s = silence(dur);
  const [slow, flap] = [drift(r, 3), drift(r, 24)];
  put(s, unit(bp(pink(r, dur), (t) => 820 + 260 * slow(t), 1.3)), 0, 0.75);
  put(s, unit(bp(noise(r, dur), (t) => 300 + 70 * slow(t + 9), 7)), 0, 0.6);
  put(s, unit(shape(bp(pink(r, dur), 2700, 1), (t) => 0.3 + 0.7 * Math.abs(flap(t)))), 0, 0.32);
  put(s, unit(shape(lp(brown(r, dur), 150, 0.8), (t) => 0.7 + 0.4 * flap(t * 0.5))), 0, 0.5);
  for (let t = 0.03; t < dur - 0.08; t += r.between(0.05, 0.17)) put(s, knock(r, 'bone', r.between(0.8, 1.5)), t, r.between(0.05, 0.15));
  return loop(s, 0.3);
}
/** O gole desce */
export function gulp(r: Rng): Sig {
  const s = silence(0.62);
  put(s, squelch(r, 0.16, 2.2), 0, 0.6);
  put(s, unit(env(bp(brown(r, 0.28), slide(620, 150, 0.22), 3.2), [0, 0.05], [0.07, 1], [0.28, 0.01])), 0.05, 0.9);
  put(s, fall(tone(0.26, drop(230, 80, 0.06)), 0.19, 0.006), 0.07, 0.65);
  return bubbles(s, r, { at: 0.09, dur: 0.4, count: 14, mm: [2, 6], g: 0.18, rise: 0.2 });
}
/** A bolsa se espreme e o jato sai */
export function squirt(r: Rng): Sig {
  const s = silence(0.52);
  put(s, squelch(r, 0.2, 2.6), 0, 0.8);
  put(s, unit(env(bp(noise(r, 0.36), slide(640, 3400, 0.2), 1.2), [0, 0.02], [0.15, 1], [0.36, 0.02])), 0.02, 0.5);
  put(s, fall(tone(0.2, drop(176, 70, 0.04)), 0.15, 0.004), 0, 0.6);
  return bubbles(s, r, { at: 0.03, dur: 0.34, count: 46, mm: [0.7, 3.2], g: 0.14, rise: 0.08 });
}
/** Ácido sob pressão (laço) */
export function spray(r: Rng): Sig {
  const dur = 2;
  const s = silence(dur);
  const [sway, shiver] = [drift(r, 8), drift(r, 34)];
  put(s, unit(shape(bp(noise(r, dur), (t) => 2200 + 620 * sway(t), 0.8), (t) => 0.8 + 0.3 * shiver(t))), 0, 0.5);
  put(s, unit(shape(bp(pink(r, dur), (t) => 560 + 150 * sway(t + 6), 1.5), (t) => 0.75 + 0.45 * shiver(t + 4))), 0, 0.85);
  bubbles(s, r, { dur, count: 460, mm: [0.6, 3], g: 0.12, thin: 1, rise: 0.06 });
  return loop(s, 0.25);
}
/** O ácido comendo carne e pedra (laço) */
export function sizzle(r: Rng): Sig {
  const dur = 2.2;
  const s = silence(dur);
  const boil = drift(r, 13);
  put(s, unit(shape(hp(noise(r, dur), 3800), (t) => 0.3 + 0.7 * Math.abs(boil(t)))), 0, 0.5);
  for (let t = 0.01; t < dur - 0.03; t += r.between(0.004, 0.03)) put(s, unit(fall(bp(noise(r, 0.016), r.log(1800, 6800), 2.2), 0.01, 0.0004)), t, r.between(0.08, 0.34));
  bubbles(s, r, { dur, count: 260, mm: [0.5, 1.8], g: 0.12, thin: 1, rise: 0.12 });
  return loop(s, 0.3);
}
/** Faminta, morde quem a carrega */
export function gnaw(r: Rng): Sig {
  const s = silence(0.8);
  put(s, throat(r, { dur: 0.6, pitch: [[0, 66], [0.3, 108], [1, 56]], mouth: 'rxor', tract: 1.55, rough: 1, breath: 0.5, grit: 4, rise: 0.15 }), 0, 0.7);
  put(s, snap(r, 'bone', 1.1), 0.02, 0.7);
  return put(s, squelch(r, 0.24, 2.2), 0.03, 0.7);
}

// ------------------------------------------------------------------ itens e trocas

/** Fúria pega: o coração acelera e a brasa sobe */
export function furyItem(r: Rng): Sig {
  const s = silence(0.95);
  put(s, heartbeat(), 0, 0.4);
  put(s, unit(env(flame(r, 0.7, slide(340, 1600, 0.5)), [0, 0.03], [0.3, 1], [0.7, 0.004])), 0.02, 0.6);
  return put(s, sing(r, 620, 0.6), 0.16, 0.2);
}
/** Carne engolida */
export function meatItem(r: Rng): Sig {
  const s = silence(0.7);
  put(s, chew(r), 0, 0.9);
  put(s, chew(r), 0.17, 0.7);
  // O gole
  put(s, unit(env(bp(brown(r, 0.24), slide(520, 170, 0.2), 3), [0, 0.05], [0.07, 1], [0.24, 0.01])), 0.34, 0.6);
  return put(s, fall(tone(0.2, drop(190, 90, 0.05)), 0.15, 0.006), 0.36, 0.5);
}
/** A lâmina vem para a mão: `hz` = tamanho dela */
export function drawSteel(r: Rng, hz: number): Sig {
  const s = silence(0.55);
  put(s, shing(r, 0.36, hz), 0, 0.7);
  put(s, rub(r, 0.08, hz * 1.2), 0, 0.2);
  put(s, knock(r, 'action', 900 / hz + 0.6), 0.13, 0.4);
  return put(s, fall(tone(0.12, drop(hz * 0.17, hz * 0.09, 0.02)), 0.1, 0.001), 0.13, 0.5);
}
/** A carne muda de forma */
export function morph(r: Rng): Sig {
  const s = silence(0.46);
  put(s, squelch(r, 0.2, 2.2), 0, 0.7);
  put(s, env(strain(r, 0.3, 30, 120, 1.1), [0, 0.4], [0.16, 1], [0.3, 0.02]), 0.02, 0.6);
  talons(s, r, 0.16, 0.45, 0.022);
  return put(s, squelch(r, 0.16, 1.8), 0.2, 0.6);
}
