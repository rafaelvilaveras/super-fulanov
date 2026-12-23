// Magias do Ato 2: água sob pressão, bolhas, gelo, coral e bicho vivo na mão. `lv` 1 e 2 (Mk II e Mk III): mais fundo e,
// no Mk III, o tema de cada magia (coral, ácido, tinta, ouro).

import {
  bp, crackWave, drift, drive, drop, env, fall, fm, hp, level, loop, lp, noise, pink, put, ring, shape, shock, silence, slide, squash, tap, tone, unit, type Rng, type Sig,
} from '../dsp';
import { arc, bubble, bubbles, debris, hum, knock, splash, squelch, whoosh, zap } from '../matter';
import { echoes } from './guns';

/** Soco de água: massa que empurra, sem estalo */
const surge = (r: Rng, from: number, to: number, t60: number): Sig => {
  const s = level(fall(tone(t60 * 1.2, drop(from * r.near(0.04), to, t60 * 0.18)), t60, 0.004), 0.22);
  put(s, level(fall(lp(noise(r, t60 * 1.2), (t) => 380 + 1700 * Math.exp(-t / 0.035), 0.8), t60 * 1.1, 0.003), 0.36));
  return drive(s, 1.8);
};
/** Fundo a mais nos Mk II e Mk III: a água responde lá embaixo */
const depth = (s: Sig, lv: number, hz = 62): Sig => (lv ? put(s, fall(tone(0.4, drop(hz * 1.7, hz * 0.8, 0.05)), 0.24 + lv * 0.08, 0.003), 0, 0.17 * lv) : s);

/** Chicote de Maré: a espinha molhada corta o ar e estala na ponta (~0,1 s) */
export function whip(r: Rng, lv: number): Sig {
  const s = silence(0.62);
  put(s, whoosh(r, 0.115, 420, 3200, 0.86, 1.3), 0, 0.75);
  put(s, env(bp(noise(r, 0.12), 6200, 0.8), [0, 0.01], [0.1, 1], [0.12, 0.01]), 0, 0.2);
  // Vértebras correndo umas nas outras
  for (let i = 0; i < 7; i++) put(s, knock(r, 'bone', 0.7), 0.018 + i * 0.012, 0.07 + i * 0.012);
  const at = 0.1;
  put(s, crackWave(0.28), at, 1);
  put(s, shock(0.45), at, 0.9);
  put(s, level(fall(bp(noise(r, 0.14), (t) => 1200 + 3600 * Math.exp(-t / 0.008), 0.55), 0.09, 0.0002), 0.44), at);
  put(s, level(splash(r, 0.42, 0.75), 0.2), at + 0.004);
  put(s, surge(r, 190, 74, 0.14), at, 0.7);
  drive(unit(squash(s, 0.2, 0.05)), 1.9);
  put(s, level(echoes(r, 0.5, 0.45), 0.06), at);
  return depth(s, lv, 70);
}

/** Leque de Gelo: sopro gelado e lascas soltas */
export function iceFan(r: Rng, lv: number): Sig {
  const s = silence(0.95);
  put(s, surge(r, 170, 58, 0.2), 0, 1);
  put(s, level(fall(bp(noise(r, 0.34), (t) => 900 + 3000 * Math.exp(-t / 0.02), 0.5), 0.24, 0.0002), 0.42));
  put(s, level(env(hp(noise(r, 0.5), 4200), [0, 0.1], [0.03, 1], [0.5, 0.001]), 0.06));
  drive(unit(squash(s, 0.24, 0.06)), 2.4);
  debris(s, r, 'ice', { at: 0.004, dur: 0.36 + lv * 0.08, count: 26 + lv * 8, size: [0.7, 1.8], g: 0.17 });
  put(s, level(echoes(r, 0.9, 0.8, 3600), 0.08), 0.006);
  return depth(s, lv);
}

/** Rajada de Granizo: a mesma família, com o peso do dobro */
export function hail(r: Rng, lv: number): Sig {
  const s = silence(1.35);
  put(s, shock(2.2), 0, 0.7);
  put(s, surge(r, 138, 44, 0.34), 0, 1.2);
  put(s, level(fall(bp(noise(r, 0.46), (t) => 720 + 2800 * Math.exp(-t / 0.03), 0.5), 0.34, 0.0002), 0.44));
  put(s, level(whoosh(r, 0.6, 1900, 480, 0.12, 0.7), 0.16));
  drive(unit(squash(s, 0.28, 0.08)), 3);
  debris(s, r, 'ice', { at: 0.004, dur: 0.6 + lv * 0.1, count: 40 + lv * 14, size: [0.9, 2.8], g: 0.2 });
  put(s, level(echoes(r, 1.2, 1.2, 3200), 0.1), 0.008);
  return depth(s, lv, 50);
}

/** Agulhas de Coral: jato fino e seco; precisa ser curto, sai uma a cada 0,1 s */
export function needles(r: Rng, lv: number): Sig {
  const s = silence(0.26);
  put(s, crackWave(0.18), 0, 0.5);
  put(s, fall(bp(noise(r, 0.1), (t) => 1900 + 5200 * Math.exp(-t / 0.009), 0.9), 0.055, 0.0003), 0, 1);
  put(s, fall(tone(0.1, drop(330 * r.near(0.06), 120, 0.014)), 0.08, 0.0008), 0, 0.85);
  put(s, knock(r, 'coral', 0.9), 0.001, 0.3 + lv * 0.1);
  bubble(s, 0.012, r.between(3.2, 5.2), 0.3, 0.12);
  drive(unit(s), 1.9);
  if (lv === 2) debris(s, r, 'coral', { at: 0.01, dur: 0.12, count: 5, size: [0.6, 1.1], g: 0.12 });
  return depth(s, lv, 95);
}

/** Bolhas Abissais: membrana grossa inchando e soltando */
export function abyssBubble(r: Rng, lv: number): Sig {
  const s = silence(0.72);
  put(s, level(squelch(r, 0.2, 1.5), 0.3));
  bubble(s, 0.02, 20 + lv * 3, 0.5, 0.05);
  bubble(s, 0.06, 13 + lv * 2, 0.24, 0.07);
  put(s, level(env(bp(pink(r, 0.4), (t) => 420 + 1500 * Math.exp(-t / 0.06), 0.6), [0, 0.05], [0.03, 1], [0.4, 0.002]), 0.36), 0.008);
  put(s, surge(r, 150, 66, 0.2), 0.006, 0.5);
  bubbles(s, r, { at: 0.04, dur: 0.45, count: 44, mm: [0.7, 4.5], g: 0.12, rise: 0.05 });
  drive(unit(s), 1.7);
  if (lv === 2) put(s, env(hp(noise(r, 0.5), 3800), [0, 0.05], [0.05, 1], [0.5, 0.002]), 0.03, 0.1); // ácido fervendo dentro
  return depth(s, lv, 54);
}

/** Torpedo de Tinta: a lula aperta e dispara */
export function inkJet(r: Rng, lv: number): Sig {
  const s = silence(1.2);
  put(s, squelch(r, 0.16, 1.5), 0, 0.7);
  put(s, surge(r, 120, 38, 0.34), 0.012, 1.15);
  const jet = env(bp(pink(r, 1.1), (t) => 380 + 1700 * Math.exp(-Math.abs(t - 0.1) / 0.14), 0.7), [0, 0.02], [0.08, 1], [0.35, 0.4], [1.1, 0.001]);
  const churn = drift(r, 40);
  put(s, level(shape(jet, (t) => 0.7 + 0.5 * churn(t)), 0.4), 0.012);
  drive(unit(squash(s, 0.24, 0.08)), 2.5);
  bubbles(s, r, { at: 0.05, dur: 0.9, count: 90, mm: [0.8, 5.5], g: 0.1, rise: 0.05 });
  put(s, level(echoes(r, 1.1, 0.9, 1900), 0.07), 0.01);
  return depth(s, lv, 46);
}
/** Torpedo na água (laço): jato grosso e bolhas */
export function inkFlight(r: Rng): Sig {
  const churn = drift(r, 26);
  const s = shape(bp(pink(r, 1.8), 620, 0.7), (t) => 0.7 + 0.5 * churn(t));
  put(unit(s), hum(1.8, 58, 2, 360), 0, 0.35);
  bubbles(s, r, { dur: 1.75, count: 130, mm: [0.8, 5], g: 0.13, thin: 1, rise: 0.05 });
  return loop(s, 0.2);
}

/** Enguia: jato d'água com o raio correndo dentro (laço) */
export function eelLoop(r: Rng, lv: number): Sig {
  const churn = drift(r, 30);
  const s = level(shape(bp(noise(r, 1.9), 1300, 0.45), (t) => 0.75 + 0.4 * churn(t)), 0.2);
  put(s, level(lp(arc(r, 1.9, 78, 0.55), 2800), 0.26));
  put(s, level(hum(1.9, 47, 3, 520 + lv * 160), 0.13));
  bubbles(s, r, { dur: 1.85, count: 150, mm: [0.6, 4], g: 0.14, thin: 1, rise: 0.05 });
  if (lv === 2) put(s, level(arc(r, 1.9, 133, 0.9), 0.1));
  return loop(drive(unit(s), 1.6), 0.2);
}
export function eelStart(r: Rng, lv: number): Sig {
  const s = silence(0.42);
  put(s, level(lp(zap(r, 0.2, 2000), 3600), 0.24));
  put(s, level(splash(r, 0.4, 0.7), 0.24));
  put(s, surge(r, 180, 70, 0.18), 0, 0.8);
  return depth(s, lv);
}
export function eelEnd(r: Rng): Sig {
  const s = silence(0.5);
  put(s, env(bp(noise(r, 0.35), slide(1500, 500, 0.3), 0.7), [0, 1], [0.35, 0.003]), 0, 0.5);
  bubbles(s, r, { at: 0.02, dur: 0.4, count: 18, mm: [1.6, 8], g: 0.4 });
  return s;
}

/** Arpão de Corrente: a mola solta, os elos correm e a ponta crava longe */
export function harpoon(r: Rng, lv: number): Sig {
  const s = silence(1.35);
  put(s, crackWave(0.4), 0, 0.7);
  put(s, shock(1.5), 0, 0.8);
  put(s, surge(r, 150, 42, 0.32), 0, 1.15);
  put(s, level(fall(bp(noise(r, 0.26), (t) => 860 + 3200 * Math.exp(-t / 0.014), 0.5), 0.18, 0.0002), 0.42));
  put(s, knock(r, 'plate', 0.55), 0, 0.5);
  drive(unit(squash(s, 0.24, 0.06)), 2.8);
  // Corrente desenrolando: cada vez mais espaçada
  let t = 0.012;
  let gap = 0.0085;
  while (t < 0.52) {
    put(s, knock(r, 'link', r.between(0.9, 1.35)), t, r.between(0.12, 0.24) * (1 - t));
    t += gap * r.near(0.25);
    gap *= 1.035;
  }
  put(s, level(whoosh(r, 0.4, 2600, 700, 0.15, 1), 0.08), 0.004);
  bubbles(s, r, { at: 0.05, dur: 0.6, count: 40, mm: [0.7, 3.6], g: 0.09, rise: 0.05 });
  put(s, level(echoes(r, 1.3, 1.2), 0.1), 0.006);
  if (lv) put(s, ring(tap(0.14), 0.9, [[932, 0.7, 1], [939, 0.7, 0.7], [1867, 0.4, 0.5], [2790, 0.25, 0.35]]), 0.001, 0.045 * lv);
  return depth(s, lv, 48);
}

/** Orbe Bioluminescente: gota pesada com um sino de vidro dentro */
export function orb(r: Rng, lv: number): Sig {
  const s = silence(0.46);
  put(s, surge(r, 210, 78, 0.12), 0, 0.9);
  bubble(s, 0.004, r.between(9, 12), 0.34, 0.06);
  put(s, level(fall(bp(noise(r, 0.2), (t) => 620 + 2200 * Math.exp(-t / 0.025), 0.9), 0.15, 0.0008), 0.34));
  drive(unit(s), 1.7);
  const note = r.pick([740, 831, 988]);
  put(s, ring(tap(0.3), 0.42, [[note, 0.28, 1], [note * 1.005, 0.26, 0.8], [note * 2.76, 0.12, 0.35], [note * 5.4, 0.05, 0.14]]), 0.002, 0.05 + lv * 0.02);
  if (lv === 2) put(s, ring(tap(0.16), 0.42, [[note * 1.5, 0.36, 1], [note * 1.507, 0.36, 0.7]]), 0.012, 0.035);
  return depth(s, lv, 76);
}

/** Vórtice: o mar inteiro sendo puxado para um ponto */
export function vortex(r: Rng, lv: number): Sig {
  const s = silence(2.7);
  put(s, surge(r, 92, 24, 1.3), 0, 1.3);
  put(s, level(splash(r, 1.8, 1.8), 0.34));
  const spin = (t: number) => 0.6 + 0.4 * Math.sin(t * (18 + 26 * t));
  put(s, level(shape(env(bp(pink(r, 2.5), (t) => 320 + 1700 * Math.exp(-Math.abs(t - 0.35) / 0.5), 0.8), [0, 0.02], [0.3, 1], [2.5, 0.001]), spin), 0.4));
  put(s, level(env(lp(fm(2.4, slide(72, 37, 1.8), 1.5, (t) => 4 * Math.exp(-t / 0.7)), 1200), [0, 0.02], [0.12, 1], [2.4, 0.001]), 0.15));
  drive(unit(squash(s, 0.28, 0.12)), 2.6);
  bubbles(s, r, { at: 0.1, dur: 2.2, count: 260, mm: [0.8, 7], g: 0.1, thin: 1.1, rise: 0.05 });
  put(s, level(echoes(r, 2.6, 2.2, 1800), 0.11), 0.01);
  return depth(s, lv, 40);
}
/** Vórtice viajando (laço) */
export function vortexFlight(r: Rng): Sig {
  const s = shape(bp(pink(r, 2.2), 480, 0.9), (t) => 0.6 + 0.4 * Math.sin(t * 23));
  put(level(s, 0.24), level(hum(2.2, 41, 3, 480), 0.14));
  bubbles(s, r, { dur: 2.1, count: 160, mm: [0.9, 6], g: 0.12, thin: 1, rise: 0.05 });
  return loop(s, 0.25);
}

/** Troca de magia: o bicho se mexe na mão */
export function drawMagic(r: Rng): Sig {
  const s = silence(0.36);
  put(s, squelch(r, 0.12, 1), 0, 0.6);
  put(s, squelch(r, 0.1, 0.8), 0.09, 0.8);
  put(s, knock(r, 'coral', 1.2), 0.1, 0.2);
  return bubbles(s, r, { at: 0.05, dur: 0.24, count: 16, mm: [0.7, 3], g: 0.16, rise: 0.05 });
}
