// O corpo do Fulanov: passos, pulos, quedas, dor. No Ato 1, bota e equipamento de fuzileiro; no Ato 2, roupa de
// mergulho molhada. Nada de voz de desenho animado: o golpe e o equipamento falam mais alto que o gemido.

import { bp, drive, drop, drift, env, fall, hp, level, lp, mix, noise, pink, put, shape, silence, slide, tone, type Rng, type Sig } from '../dsp';
import { bubbles, debris, knock, splash, squelch, whoosh } from '../matter';
import { breathe, throat } from '../throat';

/** Correias, fivelas e placas balançando */
function gear(r: Rng, dur: number, g: number, wet: boolean): Sig {
  const s = silence(dur + 0.1);
  if (wet) {
    // Borracha esticando e mosquetão
    put(s, env(bp(noise(r, dur), (t) => 700 + 500 * Math.sin(t * 60), 3), [0, 0.02], [dur * 0.4, 1], [dur, 0.02]), 0, 0.4 * g);
    if (r.chance(0.6)) put(s, knock(r, 'link', 1.2), r.between(0, dur), 0.18 * g);
    return s;
  }
  put(s, env(bp(noise(r, dur), 2900, 0.6), [0, 0.03], [dur * 0.35, 1], [dur, 0.02]), 0, 0.24 * g);
  return debris(s, r, 'link', { dur, count: 4, size: [0.8, 1.4], g: 0.12 * g, thin: 1 });
}

/** Passo: calcanhar, sola e areia rangendo. `wet` = chão molhado e pé de borracha */
export function step(r: Rng, wet: boolean): Sig {
  const s = silence(0.26);
  put(s, level(fall(tone(0.09, drop(168 * r.near(0.1), 84, 0.01)), 0.055, 0.001), 0.34));
  put(s, level(fall(bp(noise(r, 0.07), r.between(420, 620), 0.6), 0.045, 0.0008), 0.46)); // a sola
  if (wet) {
    put(s, level(fall(bp(noise(r, 0.12), (t) => 900 + 2400 * Math.exp(-t / 0.02), 0.8), 0.09, 0.003), 0.3), 0.004);
    bubbles(s, r, { at: 0.008, dur: 0.07, count: 7, mm: [0.8, 3.4], g: 0.3, rise: 0.05 });
  } else {
    // A sola gira e mói a areia
    put(s, level(knock(r, 'stone', 1.7), 0.2), 0.001);
    const grind = drift(r, 130);
    put(s, level(shape(env(bp(noise(r, 0.13), r.between(1700, 2900), 0.7), [0, 0.05], [0.03, 1], [0.13, 0.01]), (t) => Math.max(0, 0.2 + 0.9 * grind(t))), 0.2), 0.012);
  }
  return put(s, level(gear(r, 0.09, 0.5, wet), 0.07), 0.02);
}

export function jump(r: Rng, wet: boolean): Sig {
  const s = silence(0.32);
  put(s, level(step(r, wet), 0.4));
  put(s, level(gear(r, 0.16, 1, wet), 0.2), 0.01);
  put(s, level(whoosh(r, 0.24, 420, 1000, 0.3, 0.8), 0.26), 0.015);
  put(s, level(breathe(r, 0.13, 'ua', 1, 0.15), 0.1), 0.004);
  return s;
}
/** Segundo pulo: no Ato 1, jato curto das costas; no 2, empurrão de água */
export function airJump(r: Rng, wet: boolean): Sig {
  const s = silence(0.5);
  if (wet) {
    put(s, level(splash(r, 0.42, 0.9), 0.45));
    put(s, level(fall(tone(0.2, drop(210, 84, 0.025)), 0.14, 0.003), 0.3));
    bubbles(s, r, { at: 0.01, dur: 0.32, count: 40, mm: [0.7, 3.6], g: 0.22, rise: 0.05 });
  } else {
    put(s, level(fall(tone(0.16, drop(230, 78, 0.018)), 0.1, 0.001), 0.32));
    put(s, level(env(bp(noise(r, 0.34), (t) => 520 + 1900 * Math.exp(-t / 0.05), 0.7), [0, 0.05], [0.01, 1], [0.34, 0.003]), 0.46));
    put(s, level(env(hp(noise(r, 0.24), 4600), [0, 0.02], [0.015, 1], [0.24, 0.003]), 0.1));
  }
  return put(s, level(gear(r, 0.12, 0.7, wet), 0.1), 0.01);
}
/** `hard`: queda alta */
export function land(r: Rng, wet: boolean, hard: boolean): Sig {
  const s = silence(hard ? 0.6 : 0.36);
  const k = hard ? 1.7 : 1;
  put(s, level(fall(tone(0.24, drop(165 / k ** 0.4, 62 / k ** 0.3, 0.016)), 0.09 * k, 0.001), 0.34 * k ** 0.4));
  put(s, level(fall(bp(noise(r, 0.16), (t) => 380 + 700 * Math.exp(-t / 0.01), 0.6), 0.07 * k, 0.0005), 0.46));
  put(s, level(step(r, wet), 0.3), 0.014);
  put(s, level(gear(r, 0.16 * k, 1.2 * k, wet), 0.16 * k ** 0.5), 0.008);
  if (hard) {
    put(s, level(breathe(r, 0.24, 'ue', 1, 0.1), 0.1), 0.02);
    if (wet) put(s, level(splash(r, 0.36, 0.7), 0.24));
    else debris(s, r, 'stone', { at: 0.01, dur: 0.4, count: 14, size: [0.5, 1.4], g: 0.5 });
  }
  return drive(s, 1.2);
}
/** Investida: o corpo rasga a água */
export function dash(r: Rng): Sig {
  const s = silence(0.62);
  put(s, level(whoosh(r, 0.4, 480, 2100, 0.2, 0.8), 0.5));
  put(s, level(fall(tone(0.3, drop(190, 70, 0.04)), 0.2, 0.006), 0.28));
  put(s, level(splash(r, 0.5, 1), 0.34), 0.01);
  return bubbles(s, r, { at: 0.04, dur: 0.45, count: 60, mm: [0.7, 4], g: 0.2, rise: 0.05 });
}
/** Entrar ou sair da água */
export function plunge(r: Rng, into: boolean): Sig {
  const s = silence(into ? 0.95 : 0.6);
  put(s, level(splash(r, into ? 0.8 : 0.5, into ? 1.4 : 0.8), 0.5));
  if (!into) return put(s, level(fall(bp(noise(r, 0.2), 520, 0.7), 0.16, 0.004), 0.2));
  put(s, level(fall(tone(0.4, drop(170, 60, 0.045)), 0.26, 0.004), 0.32));
  put(s, level(fall(bp(noise(r, 0.3), (t) => 260 + 500 * Math.exp(-t / 0.05), 0.7), 0.26, 0.003), 0.34)); // o buraco que se fecha
  return bubbles(s, r, { at: 0.08, dur: 0.75, count: 90, mm: [0.8, 6], g: 0.2, rise: 0.05 });
}
/** Braçada */
export function stroke(r: Rng): Sig {
  const s = silence(0.5);
  put(s, level(env(bp(pink(r, 0.42), 520, 0.5), [0, 0.03], [0.14, 1], [0.42, 0.01]), 0.4));
  return bubbles(s, r, { at: 0.05, dur: 0.36, count: 24, mm: [0.8, 4], g: 0.14, rise: 0.05 });
}

/** Levou dano: a pancada, o equipamento e só um resto de gemido abafado pela máscara */
export function hurt(r: Rng, wet: boolean): Sig {
  const s = silence(0.5);
  put(s, level(squelch(r, 0.16, 1), 0.4));
  put(s, level(fall(tone(0.18, drop(190, 70, 0.018)), 0.11, 0.0008), 0.4));
  put(s, level(fall(bp(noise(r, 0.06), 1500, 0.6), 0.045, 0.0002), 0.3));
  if (!wet) put(s, level(knock(r, 'plate', 0.7), 0.16));
  put(s, level(gear(r, 0.16, 1, wet), 0.18), 0.005);
  const from = r.between(150, 176);
  const groan = throat(r, { dur: r.between(0.2, 0.28), pitch: [[0, from], [0.2, from * 1.12], [1, from * 0.66]], mouth: r.pick(['ae', 'oa', 'eo']), tract: 1, rough: 0.35, breath: 0.45, grit: 1.8, rise: 0.08 });
  put(s, level(lp(groan, 1700), 0.26), 0.012);
  if (wet) bubbles(s, r, { at: 0.03, dur: 0.36, count: 34, mm: [0.8, 4], g: 0.2, rise: 0.05 });
  return s;
}
/** Morte: último ar, joelhos, corpo e equipamento no chão */
export function death(r: Rng, wet: boolean): Sig {
  const s = silence(2.1);
  put(s, level(squelch(r, 0.2, 1.4), 0.44));
  put(s, level(fall(tone(0.3, drop(180, 58, 0.025)), 0.19, 0.001), 0.42));
  put(s, level(lp(throat(r, { dur: 1.05, pitch: [[0, 176], [0.1, 190], [0.5, 128], [1, 68]], mouth: 'aou', tract: 1.02, rough: 0.55, breath: 0.6, grit: 2, release: 0.7 }), 1900), 0.34), 0.02);
  for (const [at, g] of [[0.62, 0.6], [0.98, 1]]) {
    put(s, level(fall(tone(0.3, drop(140, 52, 0.025)), 0.18, 0.001), 0.4), at, g);
    put(s, level(fall(bp(noise(r, 0.2), 460, 0.6), 0.12, 0.001), 0.4), at, g);
    put(s, level(gear(r, 0.3, 1.6, wet), 0.24), at, g);
  }
  if (!wet) debris(s, r, 'plate', { at: 0.98, dur: 0.6, count: 9, size: [0.5, 1], g: 0.3 });
  else bubbles(s, r, { at: 0.3, dur: 1.5, count: 90, mm: [0.8, 5], g: 0.16, rise: 0.05 });
  return drive(s, 1.2);
}
/** Sem ar: engole água */
export function choke(r: Rng): Sig {
  const s = silence(0.8);
  const gulp = drift(r, 13);
  put(s, shape(lp(throat(r, { dur: 0.6, pitch: [[0, 120], [0.4, 150], [1, 80]], mouth: 'uou', tract: 1.05, rough: 0.7, breath: 0.6, grit: 2 }), 900), (t) => 0.6 + 0.6 * gulp(t)), 0, 0.7);
  return bubbles(s, r, { dur: 0.7, count: 34, mm: [2.4, 12], g: 0.4, thin: 1 });
}
/** Puxou ar de novo */
export const gasp = (r: Rng): Sig => mix([breathe(r, 0.5, 'iea', 0.95, 0.62), 1], [bubbles(silence(0.5), r, { dur: 0.3, count: 8, mm: [2, 6], g: 0.3 }), 0.5]);
/** Coração batendo alto (vida no fim) */
export function heartbeat(): Sig {
  const s = silence(0.62);
  for (const [at, g] of [[0, 1], [0.19, 0.72]]) {
    put(s, fall(tone(0.2, slide(74, 46, 0.1)), 0.16, 0.01), at, g);
    put(s, fall(tone(0.1, slide(190, 96, 0.05)), 0.07, 0.005), at, 0.7 * g);
  }
  // Saturado, para também aparecer em caixa pequena, que não fala abaixo de 100 Hz
  return drive(s, 2.6, 0.25);
}
