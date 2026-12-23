// Impactos: tiro na pedra, no metal, no osso, na carne, na casca; golpes, cortes e corpos se partindo.

import { bp, crackWave, drift, drop, drive, env, fall, hp, level, noise, pink, put, ring, shape, silence, slide, tap, tone, unit, type Rng, type Sig } from '../dsp';
import { bubbles, debris, knock, squelch, whoosh, type Matter } from '../matter';

/** Bala na rocha: estalo, lascas e areia */
export function stone(r: Rng): Sig {
  const s = silence(0.42);
  put(s, crackWave(0.16), 0, 0.5);
  put(s, knock(r, 'stone', 1.5), 0, 1);
  put(s, fall(bp(noise(r, 0.06), (t) => 1500 + 3200 * Math.exp(-t / 0.006), 0.6), 0.04, 0.0002), 0, 0.9);
  put(s, fall(tone(0.06, drop(230, 105, 0.01)), 0.045, 0.0005), 0, 0.5);
  debris(s, r, 'stone', { at: 0.015, dur: 0.32, count: r.int(5, 10), size: [0.5, 1.2], g: 0.16 });
  put(s, env(hp(pink(r, 0.25), 3000), [0, 0.02], [0.03, 1], [0.25, 0.01]), 0, 0.06);
  return s;
}
/** Ricochete: a bala sai torta, cantando e caindo */
export function ricochet(r: Rng): Sig {
  const s = silence(0.62);
  put(s, stone(r), 0, 0.8);
  const from = r.log(2300, 3700);
  const spin = r.between(34, 60);
  const path = (t: number) => from * (0.5 + 0.5 * Math.exp(-t / 0.2)) * (1 + 0.012 * Math.sin(t * spin * 6.28));
  const whine = bp(noise(r, 0.55), path, 26);
  put(whine, tone(0.55, path), 0, 0.35);
  put(s, shape(env(unit(whine), [0, 0.02], [0.03, 1], [0.55, 0.003]), (t) => 0.7 + 0.3 * Math.sin(t * spin * 6.28)), 0.006, 0.26);
  return s;
}
/** Bala em chapa ou grade */
export function metal(r: Rng, matter: Matter = 'plate', size = 0.9): Sig {
  const s = silence(0.6);
  put(s, crackWave(0.14), 0, 0.5);
  put(s, knock(r, matter, size), 0, 0.9);
  put(s, knock(r, 'action', 0.8), 0, 0.5);
  put(s, fall(hp(noise(r, 0.05), 4200), 0.03, 0.0002), 0, 0.4);
  return s;
}
/** Sino de bronze rachado do Caranguejo e da Carapaça: responde a cada tiro */
export function bronze(r: Rng): Sig {
  const f = r.pick([196, 208, 220]);
  const s = ring(tap(0.7), 1.5, [[f, 1.3, 0.8], [f * 1.007, 1.2, 0.6], [f * 2.02, 0.9, 0.8], [f * 2.41, 0.8, 0.9], [f * 3.02, 0.5, 0.6], [f * 4.13, 0.34, 0.5], [f * 5.46, 0.22, 0.4], [f * 6.9, 0.14, 0.3]]);
  put(unit(s), knock(r, 'plate', 1.1), 0, 0.4);
  put(s, crackWave(0.16), 0, 0.3);
  return s;
}
/** Bala na carne: baque surdo e molhado */
export function flesh(r: Rng, weight = 1): Sig {
  const s = silence(0.26);
  put(s, level(squelch(r, 0.2, weight), 0.5));
  put(s, level(fall(tone(0.12, drop(230, 88, 0.014)), 0.075, 0.0006), 0.36 * weight));
  put(s, level(fall(bp(noise(r, 0.05), (t) => 1100 + 1900 * Math.exp(-t / 0.006), 0.6), 0.04, 0.0002), 0.34)); // o tapa
  return drive(level(s, 0.6), 1.3);
}
/** Carne podre com osso por baixo (mortos-vivos) */
export function rotten(r: Rng): Sig {
  const s = flesh(r, 0.9);
  put(s, level(knock(r, 'bone', 1.1), 0.4), 0.001);
  if (r.chance(0.6)) put(s, level(knock(r, 'bone', 0.8), 0.24), r.between(0.01, 0.035));
  return s;
}
/** Só osso */
export function bone(r: Rng): Sig {
  const s = silence(0.3);
  put(s, knock(r, 'bone', 1.2), 0, 1);
  debris(s, r, 'bone', { at: 0.006, dur: 0.16, count: 5, size: [0.5, 1], g: 0.4 });
  put(s, fall(tone(0.07, drop(180, 90, 0.012)), 0.05, 0.0006), 0, 0.5);
  return s;
}
/** Casca e coral */
export function shell(r: Rng): Sig {
  const s = silence(0.32);
  put(s, knock(r, 'coral', 1.6), 0, 1);
  debris(s, r, 'coral', { at: 0.004, dur: 0.2, count: 6, size: [0.6, 1.3], g: 0.34 });
  put(s, fall(tone(0.08, drop(200, 90, 0.014)), 0.06, 0.0006), 0, 0.6);
  return s;
}
/** Gelatina (água-viva) */
export function jelly(r: Rng): Sig {
  const s = squelch(r, 0.24, 1.7);
  bubbles(s, r, { dur: 0.16, count: 9, mm: [2, 8], g: 0.4 });
  return s;
}
/** Madeira e palha (alvos de treino) */
export function wood(r: Rng): Sig {
  const s = silence(0.24);
  put(s, knock(r, 'wood', 1), 0, 1);
  put(s, knock(r, 'wood', 0.6), 0.003, 0.4);
  put(s, fall(bp(noise(r, 0.05), 2600, 0.6), 0.03, 0.0003), 0, 0.4);
  return s;
}
/** Sem corpo (espectros): o tiro atravessa névoa */
export function mist(r: Rng): Sig {
  const s = whoosh(r, 0.3, 900, 380, 0.12, 2);
  put(unit(s), fall(bp(noise(r, 0.3), slide(1900, 700, 0.25), 7), 0.22, 0.004), 0, 0.9);
  return s;
}

/** Tiro na cabeça: o osso racha */
export function skull(r: Rng): Sig {
  const s = silence(0.42);
  put(s, crackWave(0.2), 0, 0.9);
  put(s, level(knock(r, 'bone', 1.5), 0.5));
  put(s, level(knock(r, 'bone', 0.9), 0.42), 0.005);
  put(s, level(knock(r, 'wood', 0.7), 0.3), 0.001);
  debris(s, r, 'bone', { at: 0.012, dur: 0.2, count: 9, size: [0.4, 1], g: 0.4 });
  put(s, level(squelch(r, 0.24, 1.6), 0.42), 0.004);
  put(s, level(fall(tone(0.16, drop(190, 58, 0.018)), 0.12, 0.0008), 0.34));
  return drive(level(s, 0.6), 1.6);
}
/** Corpo se despedaçando: rasga, os ossos soltam e os pedaços caem */
export function gibs(r: Rng): Sig {
  const s = silence(1.25);
  put(s, level(squelch(r, 0.32, 2.4), 0.5));
  put(s, level(squelch(r, 0.24, 2), 0.4), 0.045);
  put(s, level(fall(tone(0.34, drop(150, 44, 0.035)), 0.24, 0.001), 0.4));
  const tear = drift(r, 70);
  put(s, level(shape(fall(bp(noise(r, 0.3), (t) => 750 + 1700 * Math.exp(-t / 0.05), 0.8), 0.26, 0.004), (t) => 0.4 + 0.9 * Math.abs(tear(t))), 0.5));
  debris(s, r, 'bone', { at: 0.006, dur: 0.34, count: 18, size: [0.5, 1.5], g: 0.7 });
  drive(level(s, 0.6), 1.6);
  // Pedaços batendo no chão
  for (let i = 0; i < 6; i++) put(s, flesh(r, 0.6), 0.32 + r.next() ** 1.3 * 0.75, r.between(0.14, 0.34));
  bubbles(s, r, { at: 0.05, dur: 0.6, count: 60, mm: [0.7, 3.2], g: 0.12, rise: 0.05 });
  return s;
}
/** Pedaços de quem não sangra: placa, osso e pedra se soltando */
export function shatter(r: Rng): Sig {
  const s = silence(0.95);
  put(s, fall(tone(0.2, drop(140, 52, 0.03)), 0.16, 0.001), 0, 0.8);
  debris(s, r, 'wood', { dur: 0.35, count: 10, size: [0.6, 1.5], g: 0.6 });
  debris(s, r, 'stone', { at: 0.01, dur: 0.7, count: 20, size: [0.6, 1.8], g: 0.3 });
  debris(s, r, 'plate', { at: 0.01, dur: 0.4, count: 4, size: [0.4, 0.8], g: 0.18 });
  return s;
}

/** Golpe cortando o ar: `size` 1 garra, 2 espada, 3 arma de chefe */
export function swing(r: Rng, size: number): Sig {
  const dur = 0.16 + size * 0.07;
  const s = whoosh(r, dur, 1700 / size, 640 / size, 0.4, 1.5);
  put(unit(s), whoosh(r, dur * 0.7, 4200 / size, 2100 / size, 0.45, 1), 0.01, 0.3);
  return s;
}
/** Lâmina que vibra depois do golpe */
export function blade(r: Rng, size = 1): Sig {
  const s = silence(0.75);
  put(s, swing(r, 1.6 * size), 0, 0.8);
  const f = 1240 / size;
  put(s, env(ring(noise(r, 0.05), 0.7, [[f, 0.5, 1], [f * 1.008, 0.5, 0.8], [f * 2.31, 0.3, 0.6], [f * 3.9, 0.18, 0.4]]), [0, 0.02], [0.07, 1], [0.7, 0.01]), 0, 0.012);
  return s;
}
/** Mandíbula ou pinça fechando */
export function snap(r: Rng, matter: Matter, size: number): Sig {
  const s = silence(0.4);
  put(s, knock(r, matter, size), 0, 1);
  put(s, knock(r, matter, size * 0.7), 0.004, 0.6);
  put(s, crackWave(0.25), 0, 0.5);
  put(s, fall(tone(0.12, drop(170 / size ** 0.5, 60, 0.016)), 0.1, 0.0008), 0, 0.9);
  put(s, squelch(r, 0.14, 1), 0.004, 0.4);
  return drive(unit(s), 1.6);
}
/** Espinhos entrando na bota: ferro raspando e carne */
export function spikes(r: Rng): Sig {
  const s = silence(0.5);
  put(s, env(ring(noise(r, 0.08), 0.4, [[2100, 0.2, 1], [3170, 0.16, 0.7], [4630, 0.1, 0.5]]), [0, 0.05], [0.03, 1], [0.4, 0.01]), 0, 0.02);
  put(s, knock(r, 'bar', 0.6), 0, 0.5);
  put(s, squelch(r, 0.2, 1.6), 0.012, 0.9);
  put(s, fall(tone(0.1, drop(150, 60, 0.02)), 0.09, 0.001), 0.01, 0.7);
  return s;
}
/** Tiro desfeito na borda do lugar seguro: vidro mole engolindo o golpe */
export function ward(r: Rng): Sig {
  const f = r.pick([523, 587, 659]);
  const s = ring(tap(0.6), 0.8, [[f, 0.6, 1], [f * 1.006, 0.6, 0.8], [f * 2.01, 0.4, 0.4], [f * 3.02, 0.25, 0.2]]);
  put(unit(s), fall(bp(noise(r, 0.2), 2400, 1.2), 0.12, 0.004), 0, 0.4);
  put(s, fall(tone(0.12, 130), 0.1, 0.002), 0, 0.5);
  return s;
}
