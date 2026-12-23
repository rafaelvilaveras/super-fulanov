// Armas do Ato 1 (e do PvP). Cada tiro é montado como um estampido de verdade: onda de choque, corpo do cano, soco
// grave, peças da arma e a volta do som nas paredes. `lv` 1 e 2 (Mk II e Mk III) somam a energia ciano por cima.

import {
  bp, crackWave, drift, drive, drop, env, fade, fall, fm, hp, level, loop, lp, mix, noise, pink, put, ring, shape, shock, silence, slide, squash, SR, tap, tone, unit, walls,
  type Rng, type Sig,
} from '../dsp';
import { arc, bounces, flame, hum, knock, whoosh, zap } from '../matter';

interface Shot {
  dur: number;
  /** Tempo da onda de choque (ms): o calibre */
  bore: number;
  /** Corpo do cano: [frequência, largura, duração, força] */
  body: [hz: number, q: number, t60: number, gain: number];
  /** Soco grave: [de, até, duração, força] */
  punch: [from: number, to: number, t60: number, gain: number];
  /** Volta das paredes: [duração, força] */
  tail: [t60: number, gain: number];
  /** Saturação */
  grit: number;
}

/** O som voltando das paredes: grave que dura, agudo que some logo, tremendo no começo */
export function echoes(r: Rng, dur: number, t60: number, dark = 3400): Sig {
  const s = mix(
    [fall(lp(pink(r, dur), 300), t60 * 1.15, 0.012), 1.7],
    [fall(bp(pink(r, dur), 780, 0.5), t60 * 0.75, 0.007), 1],
    [fall(hp(noise(r, dur), 2600), t60 * 0.3, 0.003), 0.16],
  );
  const flick = drift(r, 33);
  lp(s, (t) => 700 + dark * Math.exp(-t / (t60 * 0.22)), 0.6);
  return shape(s, (t) => 1 + 0.6 * flick(t) * Math.exp(-t / (t60 * 0.4)));
}

/** Estampido */
export function shot(r: Rng, p: Shot): Sig {
  // Em cima: o tiro chega três vezes quase juntas (do cano, do chão e da parede) e o gás rasga o ar
  const top = silence(p.dur);
  put(top, crackWave(0.22), 0, 0.7);
  put(top, shock(p.bore), 0, 1);
  put(top, shock(p.bore * 1.8), r.between(0.0006, 0.0014), -0.6);
  put(top, shock(p.bore * 1.35), r.between(0.0022, 0.0036), 0.42);
  const [hz, q, t60, g] = p.body;
  const center = hz * r.near(0.05);
  put(top, level(fall(bp(noise(r, t60 * 2.2), (t) => center * (1 + 0.9 * Math.exp(-t / 0.007)), q), t60 * 1.5, 0.0002), 0.42 * g));
  // Embaixo: a massa de ar e o soco
  const low = level(fall(lp(noise(r, t60 * 2.4), 640, 0.8), t60 * 2, 0.0005), 0.3 * g);
  const [from, to, len, pg] = p.punch;
  const punch = level(fall(tone(len * 1.1, drop(from * r.near(0.03), to, len * 0.15)), len, 0.0007), 0.27 * pg);
  // Cada metade satura sozinha: juntas, o grave engoliria o estalo
  const near = put(drive(unit(squash(top, 0.3, 0.05)), p.grit, 0.06), drive(put(low, punch), 2.2), 0, 0.85);
  lp(near, (t) => 5200 + 13000 * Math.exp(-t / 0.05), 0.6);
  const out = walls(near, r, 0.55, 0.3);
  const [back, bg] = p.tail;
  return put(out, level(echoes(r, out.length / SR, back), bg), 0.006);
}

/** Peça da arma batendo no fim do curso: dois toques quase juntos */
export function clack(r: Rng, size = 1): Sig {
  const s = silence(0.12);
  put(s, knock(r, 'action', size), 0);
  put(s, knock(r, 'action', size * r.between(0.7, 0.9)), r.between(0.004, 0.011), 0.7);
  return s;
}
/** Peça correndo no trilho */
export const rub = (r: Rng, dur: number, hz = 2300): Sig => env(bp(noise(r, dur), hz, 0.8), [0, 0.05], [dur * 0.6, 1], [dur, 0.02]);

/** Energia dos Mk II e Mk III por cima do tiro */
function charge(r: Rng, lv: number, size = 1): Sig {
  const s = silence(0.45);
  if (!lv) return s;
  put(s, zap(r, (lv === 2 ? 0.13 : 0.07) * size, lv === 2 ? 3100 : 3900), 0.001, lv === 2 ? 0.34 : 0.24);
  put(s, fall(lp(fm(0.2, slide(1500, 330, 0.09), 1.5, (t) => 2.4 * Math.exp(-t / 0.03)), 3800), 0.09 * size), 0.002, lv === 2 ? 0.2 : 0.12);
  if (lv === 2) {
    // Cristal da bobina respondendo ao disparo
    put(s, ring(tap(0.12), 0.4, [[1318, 0.3, 1], [1326, 0.28, 0.8], [1976, 0.2, 0.6], [2959, 0.12, 0.4]]), 0.003, 0.05);
    put(s, fall(tone(0.22, drop(128, 44, 0.03)), 0.2, 0.001), 0, 0.45);
  }
  return s;
}
const withCharge = (s: Sig, r: Rng, lv: number, size = 1): Sig => put(s, charge(r, lv, size));

// ------------------------------------------------------------------ armas

export function pistol(r: Rng, lv: number): Sig {
  const s = shot(r, { dur: 0.62, bore: 0.42, body: [2050, 0.55, 0.07, 1], punch: [265, 96, 0.1, 0.8], tail: [0.62, 0.075], grit: 2.6 });
  put(s, clack(r, 0.8), 0.044, 0.16);
  put(s, clack(r, 0.95), 0.088, 0.2);
  return withCharge(s, r, lv);
}

export function rifle(r: Rng, lv: number): Sig {
  const s = shot(r, { dur: 0.42, bore: 0.52, body: [1550, 0.5, 0.062, 1], punch: [205, 74, 0.11, 0.95], tail: [0.42, 0.06], grit: 3 });
  put(s, clack(r, 1.05), 0.034, 0.18);
  put(s, clack(r, 0.85), 0.062, 0.12);
  return withCharge(s, r, lv, 0.7);
}

export function shotgun(r: Rng, lv: number): Sig {
  const s = shot(r, { dur: 1.15, bore: 1.15, body: [1080, 0.45, 0.14, 1], punch: [152, 47, 0.27, 1.1], tail: [1.05, 0.1], grit: 4 });
  // Bomba: puxa, solta, empurra
  put(s, rub(r, 0.07, 2100), 0.335, 0.1);
  put(s, clack(r, 1.7), 0.39, 0.34);
  put(s, rub(r, 0.06, 2700), 0.475, 0.1);
  put(s, clack(r, 1.35), 0.525, 0.4);
  return withCharge(s, r, lv, 1.2);
}

export function doubleShotgun(r: Rng, lv: number): Sig {
  const s = silence(1.75);
  const barrel = { dur: 1.6, bore: 1.5, body: [860, 0.42, 0.19, 1], punch: [122, 36, 0.4, 1.25], tail: [1.5, 0.12], grit: 5 } satisfies Shot;
  put(s, shot(r, barrel));
  put(s, shot(r, { ...barrel, bore: 1.3, body: [990, 0.42, 0.15, 1] }), r.between(0.016, 0.022), 0.75);
  put(s, clack(r, 2.1), 0.56, 0.3);
  put(s, rub(r, 0.08, 1700), 0.6, 0.08);
  put(s, clack(r, 1.7), 0.74, 0.34);
  return withCharge(s, r, lv, 1.4);
}

/** Lança-granadas: sopro oco do tubo e o tambor girando para a próxima */
export function launcher(r: Rng, lv: number): Sig {
  const s = silence(0.95);
  const puff = mix([shock(2.6), 1], [fall(lp(noise(r, 0.06), 1100), 0.045, 0.0006), 1.1]);
  put(s, ring(puff, 0.4, [[112 * r.near(0.03), 0.2, 1], [229, 0.12, 0.7], [352, 0.08, 0.5], [610, 0.05, 0.3], [1040, 0.03, 0.16]]), 0, 1);
  level(s, 0.3);
  put(s, puff, 0, 0.8);
  put(s, level(fall(tone(0.24, drop(170, 58, 0.03)), 0.2, 0.001), 0.22));
  put(s, level(fall(bp(pink(r, 0.4), (t) => 900 - 900 * t, 0.6), 0.32, 0.012), 0.26), 0.004);
  drive(unit(s), 2.4);
  put(s, level(echoes(r, 0.85, 0.7), 0.07), 0.006);
  for (let i = 0; i < 4; i++) put(s, knock(r, 'action', 1.1), 0.36 + i * 0.03, 0.14 + (i === 3 ? 0.12 : 0));
  put(s, clack(r, 1.5), 0.47, 0.3);
  return withCharge(s, r, lv, 1.1);
}

/** Foguete: coice da saída e o motor pegando fogo */
export function rocketLaunch(r: Rng, lv: number): Sig {
  const s = silence(1.35);
  put(s, shock(3.2), 0, 0.9);
  put(s, level(fall(tone(0.35, drop(135, 42, 0.05)), 0.3, 0.001), 0.3));
  put(s, level(fall(lp(noise(r, 0.3), 1500), 0.2, 0.0005), 0.42));
  // Motor: chiado que abre em 60 ms, voa para longe e escurece
  const jet = flame(r, 1.3, (t) => 500 + 2600 * Math.exp(-Math.abs(t - 0.09) / 0.2), 42);
  put(s, level(env(jet, [0, 0.02], [0.07, 1], [0.35, 0.5], [1.3, 0.002]), 0.34), 0.012);
  put(s, level(env(bp(noise(r, 1.2), (t) => 760 + 2600 * Math.exp(-t / 0.18), 0.6), [0, 0.02], [0.05, 1], [0.3, 0.36], [1.2, 0.001]), 0.24), 0.012);
  drive(unit(squash(s, 0.2, 0.08)), 2.6);
  put(s, level(echoes(r, 1.2, 1), 0.08), 0.01);
  return withCharge(s, r, lv, 1.3);
}
/** Motor do foguete no ar (laço): chama apertada e turbina */
export function rocketFlight(r: Rng, lv: number): Sig {
  const s = level(bp(flame(r, 1.7, 2400, 55), 520, 0.4), 0.26);
  put(s, level(bp(noise(r, 1.7), 1900 + lv * 400, 1.1), 0.13));
  put(s, level(hum(1.7, 96 + lv * 14, 3, 900), 0.07));
  return loop(s, 0.2);
}

/** Projetor de arco: descarga que não para (laço) */
export function arcLoop(r: Rng, lv: number): Sig {
  const s = silence(1.9);
  put(s, level(arc(r, 1.9, 100, 1), 0.3));
  put(s, level(arc(r, 1.9, 61 + lv * 9, 0.62), 0.2));
  put(s, level(hum(1.9, 50, 3.4, 620 + lv * 240), 0.13));
  put(s, level(bp(noise(r, 1.9), 5600, 0.8), 0.05));
  if (lv) {
    const beat = drift(r, 9);
    put(s, shape(lp(fm(1.9, 196 * lv, 2.01, 3), 2400), (t) => 0.5 + 0.4 * beat(t)), 0, 0.09 * lv);
  }
  return loop(drive(unit(s), 1.8), 0.2);
}
export function arcStart(r: Rng, lv: number): Sig {
  const s = silence(0.42);
  put(s, level(lp(zap(r, 0.24, 1500 + lv * 250), 5200), 0.2));
  put(s, level(fall(bp(noise(r, 0.24), (t) => 480 + 1100 * Math.exp(-t / 0.03), 0.7), 0.17, 0.001), 0.36));
  put(s, level(fade(arc(r, 0.3, 100, 0.8), 0, 0.24), 0.2));
  put(s, level(fall(tone(0.16, drop(210, 78, 0.025)), 0.13, 0.001), 0.26));
  put(s, crackWave(0.3), 0, 0.6);
  put(s, level(echoes(r, 0.4, 0.4), 0.05), 0.004);
  return drive(unit(s), 2);
}
export function arcEnd(r: Rng): Sig {
  const s = silence(0.4);
  put(s, level(env(arc(r, 0.36, 74, 0.8), [0, 1], [0.36, 0.004]), 0.3));
  put(s, level(fall(hum(0.3, slide(100, 48, 0.25), 3, 800), 0.25), 0.16));
  return s;
}

/** Trilho: estalo seco do projétil, coice grave, trilhos cantando e o ar chiando; no fim, a carga do próximo tiro */
export function rail(r: Rng, lv: number): Sig {
  const top = silence(1.7);
  put(top, crackWave(0.3), 0, 1);
  put(top, shock(0.7), 0.0003, 1);
  put(top, shock(1.9), 0.0018, -0.6);
  put(top, level(fall(bp(noise(r, 0.5), (t) => 820 + 4200 * Math.exp(-t / 0.018), 0.55), 0.34, 0.0002), 0.42));
  const deep = level(fall(tone(0.7, drop(125, 34, 0.09)), 0.5, 0.0008), 0.26);
  put(deep, level(fall(lp(noise(r, 0.7), (t) => 260 + 900 * Math.exp(-t / 0.06), 0.8), 0.55, 0.0006), 0.26));
  const s = put(drive(unit(squash(top, 0.28, 0.06)), 3.6), drive(deep, 2.6), 0, 0.85);
  const strike = mix([tap(0.16), 1], [fall(noise(r, 0.006), 0.004), 0.4]);
  const rails = ring(strike, 1.5, [[418, 1.2, 0.8], [421.6, 1.2, 0.7], [871, 0.9, 0.7], [877, 0.85, 0.5], [1523, 0.6, 0.45], [2310, 0.4, 0.35], [3710, 0.24, 0.3]]);
  put(s, level(rails, 0.1 + lv * 0.02), 0.001);
  const sizzle = drift(r, 90);
  put(s, level(shape(fall(hp(noise(r, 0.9), 4200), 0.7 + lv * 0.2, 0.004), (t) => 0.5 + 0.5 * sizzle(t)), 0.1), 0.004);
  put(s, level(echoes(r, 1.6, 1.4), 0.11), 0.006);
  // Capacitores enchendo de novo e a trava
  const refill = env(lp(tone(0.6, slide(210, 880, 0.6), 'saw'), 1300), [0, 0.01], [0.5, 1], [0.6, 0.01]);
  put(s, refill, 0.78, 0.022);
  put(s, clack(r, 1.2), 1.4, 0.09);
  return withCharge(s, r, lv, 1.6);
}

/** Plasma: bolha de gás quente cuspida: seca no começo, chiando no fim */
export function plasma(r: Rng, lv: number): Sig {
  const s = silence(0.42);
  put(s, zap(r, 0.05, 3400), 0, 0.5);
  const core = fm(0.24, drop(390 * r.near(0.04), 104, 0.028), 1.51, (t) => 3.4 * Math.exp(-t / 0.035));
  put(s, level(fall(lp(core, (t) => 900 + 3000 * Math.exp(-t / 0.05)), 0.17, 0.0008), 0.26));
  put(s, level(fall(bp(noise(r, 0.24), (t) => 560 + 2500 * Math.exp(-t / 0.035), 1.2), 0.18, 0.001), 0.3));
  put(s, level(fall(tone(0.18, drop(150, 58, 0.02)), 0.12, 0.0008), 0.17));
  drive(unit(squash(s, 0.2, 0.04)), 2.2);
  put(s, level(echoes(r, 0.4, 0.36), 0.05), 0.004);
  return withCharge(s, r, lv, 0.7);
}

/** Desintegrador: rasga o ar, puxa o chão e deixa tudo zumbindo */
export function disintegrator(r: Rng, lv: number): Sig {
  const s = silence(2.6);
  put(s, crackWave(0.4), 0, 0.9);
  put(s, shock(3.4), 0, 1);
  put(s, shock(6), 0.006, -0.6);
  put(s, level(fall(bp(noise(r, 1.1), (t) => 340 + 3600 * Math.exp(-t / 0.11), 0.8), 1, 0.0006), 0.44));
  put(s, level(env(flame(r, 1.9, (t) => 520 + 1700 * Math.exp(-t / 0.3), 24), [0, 0.2], [0.05, 1], [1.9, 0.001]), 0.36));
  drive(unit(squash(s, 0.3, 0.1)), 3);
  put(s, drive(level(fall(tone(2.2, drop(120, 38, 0.2)), 1, 0.001), 0.36), 2.4), 0, 0.42);
  // O zumbido que desce: mais em cima, para aparecer também em caixa pequena
  put(s, level(env(lp(fm(2.2, slide(196, 82, 1.6), 1.414, (t) => 5 * Math.exp(-t / 0.55)), 2400), [0, 0.02], [0.08, 1], [2.2, 0.001]), 0.3), 0.01);
  put(s, level(env(arc(r, 1.5, 83, 0.75), [0, 0.6], [0.25, 0.7], [1.5, 0.002]), 0.2), 0.02);
  put(s, level(echoes(r, 2.4, 2.2), 0.13), 0.01);
  return withCharge(s, r, lv, 2);
}
/** Carga do Desintegrador voando (laço): esfera pesada zumbindo e cuspindo raios */
export function orbFlight(r: Rng): Sig {
  const s = level(hum(2.1, 58, 4, 900), 0.16);
  const sway = drift(r, 6);
  put(s, level(shape(arc(r, 2.1, 47, 0.7), (t) => 0.6 + 0.5 * sway(t)), 0.2));
  put(s, level(shape(lp(fm(2.1, 87, 1.5, 4), 1500), (t) => 0.6 + 0.3 * sway(t + 5)), 0.16));
  return loop(s, 0.25);
}

// ------------------------------------------------------------------ o que sobra do tiro

/** Cápsula de latão quicando na pedra */
export function brassCase(r: Rng): Sig {
  const s = silence(0.6);
  return bounces(s, r, 'brass', { at: 0, first: r.between(0.1, 0.16), hops: 4, size: r.between(0.9, 1.15) });
}
/** Cartucho de escopeta: plástico, sem canto */
export function hullCase(r: Rng): Sig {
  const s = silence(0.5);
  return bounces(s, r, 'shell', { at: 0, first: r.between(0.09, 0.13), hops: 3 });
}
/** Granada quicando: aço grosso na pedra */
export function grenadeBounce(r: Rng): Sig {
  const s = silence(0.3);
  put(s, knock(r, 'action', 1.7), 0, 1);
  put(s, knock(r, 'plate', 0.42), 0.0005, 0.35);
  put(s, knock(r, 'stone', 1.3), 0, 0.6);
  put(s, fall(tone(0.08, drop(210, 90, 0.015)), 0.07, 0.0006), 0, 0.7);
  return s;
}
/** Troca de arma: tira do ombro, encaixa, destrava. `size` = peso */
export function draw(r: Rng, size: number): Sig {
  const s = silence(0.42);
  put(s, whoosh(r, 0.12, 700, 1500, 0.5, 0.8), 0, 0.16);
  put(s, rub(r, 0.06, 2400 / size), 0.03, 0.12);
  put(s, clack(r, size), 0.075, 0.6);
  put(s, clack(r, size * 0.75), 0.165, 0.85);
  put(s, fall(tone(0.06, 150 / size), 0.05, 0.001), 0.165, 0.35);
  return s;
}
/** Arma de energia ligando */
export function drawEnergy(r: Rng, size: number): Sig {
  const s = draw(r, size);
  put(s, env(lp(tone(0.3, slide(130, 520, 0.24), 'saw'), 1100), [0, 0.02], [0.2, 1], [0.3, 0.02]), 0.08, 0.05);
  put(s, zap(r, 0.05, 3600), 0.17, 0.16);
  return s;
}
/** Sem munição: o cão bate no vazio */
export function dryFire(r: Rng): Sig {
  const s = silence(0.12);
  put(s, knock(r, 'action', 0.7), 0, 0.8);
  put(s, knock(r, 'action', 1), 0.012, 0.35);
  return s;
}
