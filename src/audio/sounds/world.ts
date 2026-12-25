// O mundo: portões, alavancas, olhos rúnicos, chaves, itens, água das comportas; e o som dos menus.

import {
  bp, brown, drift, drive, drop, env, fall, fm, hp, level, lp, mix, noise, pink, place, put, ring, shape, silence, slide, tap, tone, unit, wide, type Mode, type Rng, type Sig, type Stereo,
} from '../dsp';
import { bubble, bubbles, debris, flame, knock, squelch, whoosh, zap } from '../matter';
import { chorus } from '../throat';
import { echoes } from './guns';

/** Sino de bronze: as parciais de verdade (zumbido, prima, terça menor, quinta, nominal) e cada uma batendo com a gêmea */
export function bell(hz: number, dur: number): Sig {
  const partials: Mode[] = [];
  for (const [q, long, g] of [[0.5, 1, 0.9], [1, 0.72, 0.8], [1.183, 0.6, 0.85], [1.506, 0.42, 0.45], [2, 0.42, 0.7], [2.514, 0.26, 0.36], [2.662, 0.24, 0.3], [3.011, 0.2, 0.34], [4.166, 0.13, 0.24], [5.433, 0.09, 0.16]]) {
    partials.push([hz * q, dur * long, g], [hz * q * 1.0024, dur * long * 0.94, g * 0.6]);
  }
  return unit(ring(put(tap(0.9), tap(0.12), 0, 0.5), dur, partials));
}

/** Correntes correndo por argolas */
function chains(s: Sig, r: Rng, at: number, dur: number, g: number) {
  let t = at;
  while (t < at + dur) {
    put(s, knock(r, 'link', r.between(1.1, 1.9)), t, g * r.between(0.4, 1));
    t += r.between(0.014, 0.042);
  }
}

/** Portão de ferro subindo: a tranca solta, a corrente puxa, o ferro raspa na pedra e encaixa lá em cima (0,7 s) */
export function gateOpen(r: Rng): Stereo {
  const out = wide(1.9);
  const s = silence(1.9);
  put(s, knock(r, 'bar', 1.5), 0, 0.5);
  put(s, knock(r, 'block', 0.8), 0, 0.5);
  chains(s, r, 0.04, 0.66, 0.2);
  const stick = drift(r, 26);
  const scrape = ring(shape(noise(r, 0.7), (t) => Math.max(0, 0.25 + stick(t)) ** 2), 0.9, [[212, 0.12, 1], [337, 0.1, 0.8], [590, 0.08, 0.5], [1130, 0.06, 0.35], [2140, 0.04, 0.25]]);
  put(s, env(unit(scrape), [0, 0.1], [0.08, 1], [0.66, 0.8], [0.9, 0.01]), 0.03, 0.7);
  put(s, env(lp(brown(r, 0.75), 190), [0, 0.05], [0.1, 1], [0.75, 0.05]), 0.02, 1.2);
  // Batente
  put(s, knock(r, 'bar', 2.2), 0.71, 0.55);
  put(s, knock(r, 'block', 1.6), 0.71, 1);
  put(s, fall(tone(0.5, drop(98, 38, 0.04)), 0.34, 0.001), 0.71, 1.1);
  place(out, drive(unit(s), 1.8));
  for (const side of out) {
    put(side, unit(echoes(r, 1.1, 0.8)), 0.72, 0.12);
    debris(side, r, 'stone', { at: 0.72, dur: 0.6, count: 9, size: [0.5, 1.2], g: 0.08 });
  }
  return out;
}
/** Portão caindo atrás do jogador (0,35 s até bater) */
export function gateShut(r: Rng): Stereo {
  const out = wide(2.2);
  const s = silence(2.2);
  chains(s, r, 0, 0.32, 0.34);
  put(s, env(bp(noise(r, 0.35), (t) => 500 + 1500 * t, 0.8), [0, 0.05], [0.33, 1], [0.35, 0.02]), 0, 0.4);
  const at = 0.34;
  put(s, knock(r, 'bar', 2.6), at, 0.8);
  put(s, knock(r, 'bar', 1.7), at + 0.012, 0.5);
  put(s, knock(r, 'block', 2), at, 1.2);
  put(s, fall(tone(0.8, drop(112, 32, 0.05)), 0.6, 0.001), at, 1.4);
  put(s, fall(lp(noise(r, 0.3), 1100), 0.18, 0.0004), at, 1);
  place(out, drive(unit(s), 2.4));
  for (const side of out) {
    put(side, unit(echoes(r, 1.7, 1.3)), at, 0.2);
    debris(side, r, 'stone', { at, dur: 0.9, count: 16, size: [0.6, 1.6], g: 0.12 });
  }
  return out;
}

/** Alavanca: a catraca corre e trava, o mecanismo responde dentro da parede */
export function lever(r: Rng): Sig {
  const s = silence(1.1);
  for (let i = 0; i < 7; i++) put(s, knock(r, 'action', 1.5), 0.01 + i * 0.026, 0.3 + i * 0.05);
  put(s, env(ring(noise(r, 0.2), 0.3, [[540, 0.05, 1], [860, 0.04, 0.6], [1490, 0.03, 0.4]]), [0, 0.1], [0.16, 1], [0.3, 0.01]), 0, 0.03);
  put(s, knock(r, 'bar', 1.7), 0.2, 0.5);
  put(s, knock(r, 'block', 1), 0.2, 0.9);
  put(s, fall(tone(0.24, drop(124, 52, 0.02)), 0.17, 0.001), 0.2, 0.9);
  chains(s, r, 0.34, 0.5, 0.05);
  put(s, env(lp(brown(r, 0.6), 240), [0, 0.02], [0.2, 1], [0.6, 0.01]), 0.3, 0.5);
  return s;
}

/** Olho rúnico: desperta com um sopro, abre num acorde de coro e apaga */
export function rune(r: Rng): Stereo {
  const out = wide(2.6);
  for (const [k, side] of out.entries()) {
    put(side, env(bp(noise(r, 1), slide(380, 2100, 0.7), 5), [0, 0.02], [0.6, 1], [1, 0.02]), 0, 0.5);
    const v = { dur: 2.2, pitch: [[0, 146.8], [1, 146.8]] as [number, number][], mouth: 'uoau', tract: 1.05, rough: 0.05, breath: 0.35, grit: 1.2, vibrato: [4.6, 0.01] as [number, number], rise: 0.3, release: 0.6 };
    put(side, chorus(r, v, k ? [[1, 1, 1], [1.498, 1, 0.7], [2.119, 0.95, 0.4]] : [[1, 1, 1], [1.189, 1, 0.6], [2, 0.95, 0.5]]), 0.1, 0.5);
    put(side, ring(tap(0.4), 2.2, [[587, 1.8, 1], [590, 1.7, 0.8], [1108, 1.1, 0.5], [1661, 0.7, 0.35]]), 0.55, 0.1);
    put(side, fall(tone(0.8, drop(94, 49, 0.1)), 0.7, 0.01), 0.55, 0.5);
  }
  return out;
}
/** Segredo achado: a pedra cede e um sino pequeno responde */
export function secret(r: Rng): Stereo {
  const out = rune(r);
  for (const side of out) debris(side, r, 'stone', { dur: 0.7, count: 22, size: [0.6, 1.6], g: 0.14 });
  for (const [i, hz] of [440, 587.3, 698.5, 880].entries()) place(out, bell(hz, 1.6), 0.5 + i * 0.13, 0.16, i * 0.4 - 0.6);
  return out;
}

/** Chave: argola de ferro e o brilho dela */
export function key(r: Rng): Sig {
  const s = silence(1.7);
  for (const [at, g] of [[0, 1], [0.05, 0.6], [0.11, 0.8], [0.19, 0.4]]) put(s, knock(r, 'link', 1.5), at, 0.6 * g);
  put(s, bell(587.3, 1.6), 0.02, 0.3);
  put(s, bell(880, 1.3), 0.14, 0.22);
  return s;
}
/** Portão trancado: a fechadura segura */
export function locked(r: Rng): Sig {
  const s = silence(0.5);
  for (const at of [0, 0.09]) {
    put(s, knock(r, 'bar', 1.1), at, 0.5);
    put(s, knock(r, 'action', 1.6), at, 0.8);
  }
  return s;
}

/** Jump pad: mola de pressão que estoura e o ar que leva junto */
export function pad(r: Rng, wet: boolean): Sig {
  const s = silence(0.95);
  put(s, level(fall(tone(0.4, drop(92, 168, 0.03)), 0.2, 0.001), 0.36));
  put(s, level(knock(r, 'bar', 1.8), 0.34));
  put(s, level(knock(r, 'action', 2), 0.3), 0.004);
  put(s, level(fall(bp(noise(r, 0.12), 1100, 0.5), 0.08, 0.0005), 0.4));
  put(s, level(whoosh(r, 0.75, 420, 2200, 0.16, 0.7), 0.44), 0.005);
  // A mola continua tremendo
  put(s, level(shape(ring(tap(0.4), 0.7, [[164, 0.4, 1], [331, 0.3, 0.8], [664, 0.2, 0.5], [1240, 0.12, 0.3]]), (t) => 0.6 + 0.4 * Math.sin(t * 150)), 0.18));
  if (wet) bubbles(s, r, { at: 0.02, dur: 0.6, count: 60, mm: [0.8, 5], g: 0.2, rise: 0.05 });
  return s;
}

// ------------------------------------------------------------------ itens

/** Munição: carregador batendo e balas chacoalhando */
export function ammo(r: Rng): Sig {
  const s = silence(0.5);
  put(s, knock(r, 'action', 1.5), 0, 0.8);
  put(s, knock(r, 'action', 1.1), 0.07, 1);
  return debris(s, r, 'brass', { at: 0.01, dur: 0.24, count: 8, size: [0.9, 1.5], g: 0.12, thin: 1 });
}
/** Vida: ampola que estala, ar que volta e um calor grave */
export function heal(r: Rng): Sig {
  const s = silence(0.95);
  put(s, knock(r, 'ice', 1.3), 0, 0.5);
  put(s, env(bp(pink(r, 0.4), slide(500, 1500, 0.35), 1.2), [0, 0.05], [0.12, 1], [0.4, 0.01]), 0.02, 0.5);
  for (const [i, hz] of [220, 277.2, 329.6].entries()) put(s, env(lp(tone(0.8, hz, 'tri'), 1300), [0, 0.02], [0.12, 1], [0.8, 0.004]), 0.05 + i * 0.05, 0.28);
  return put(s, fall(tone(0.2, 82), 0.16, 0.006), 0.05, 0.6);
}
/** Armadura e escudo: placas encaixando */
export function plates(r: Rng): Sig {
  const s = silence(0.8);
  put(s, knock(r, 'plate', 0.9), 0, 0.6);
  put(s, knock(r, 'action', 1.8), 0.09, 0.8);
  put(s, knock(r, 'plate', 1.2), 0.1, 0.8);
  put(s, fall(tone(0.2, drop(140, 74, 0.03)), 0.15, 0.001), 0.1, 0.8);
  return s;
}
/** Arma nova: aço puxado, trava, e as cordas graves que dizem que é importante */
export function weapon(r: Rng): Stereo {
  const out = wide(2.3);
  const s = silence(2.3);
  put(s, knock(r, 'action', 2), 0, 0.8);
  put(s, env(bp(noise(r, 0.14), 2600, 0.8), [0, 0.05], [0.09, 1], [0.14, 0.02]), 0.05, 0.22);
  put(s, knock(r, 'action', 1.5), 0.17, 1);
  put(s, knock(r, 'plate', 1.1), 0.17, 0.4);
  put(s, fall(tone(0.9, drop(104, 49, 0.06)), 0.7, 0.001), 0.17, 1);
  place(out, unit(s), 0, 0.8);
  for (const [k, side] of out.entries())
    for (const [i, hz] of [73.4, 146.8, 174.6, 220, 293.7].entries()) {
      const swell = env(lp(tone(2, hz * (k ? 1.003 : 0.997), 'saw'), (t) => 300 + 1500 * Math.exp(-Math.abs(t - 0.35) / 0.5)), [0, 0.01], [0.3, 1], [2, 0.002]);
      put(side, swell, 0.17, 0.13 / (1 + i * 0.12));
    }
  return out;
}
/** Power-up da campanha: a mesma família, mais claro e com sinos */
export function relic(r: Rng): Stereo {
  const out = weapon(r);
  for (const [i, hz] of [293.7, 440, 587.3, 698.5].entries()) place(out, bell(hz, 2), 0.2 + i * 0.09, 0.2, i * 0.5 - 0.75);
  return out;
}
/** Poder temporário da arena */
export function power(r: Rng): Stereo {
  const out = wide(1.6);
  place(out, level(zap(r, 0.2, 2300), 0.3));
  place(out, level(fall(tone(0.8, drop(165, 73.4, 0.05)), 0.5, 0.001), 0.34));
  for (const side of out) {
    put(side, level(env(lp(fm(1.5, slide(146.8 * r.near(0.004), 293.7, 0.3), 2.005, 2.6), 2600), [0, 0.02], [0.14, 1], [1.5, 0.002]), 0.36));
    put(side, level(whoosh(r, 0.7, 600, 2600, 0.3, 1), 0.3));
  }
  return out;
}

/** Salvar no altar: o sino grande e as velas pegando fogo uma a uma */
export function save(r: Rng): Stereo {
  const out = wide(5);
  place(out, bell(196, 4.8), 0, 0.9);
  place(out, bell(392, 3), 0.02, 0.2);
  for (let i = 0; i < 6; i++) place(out, env(unit(flame(r, 0.34, (t) => 700 + 2600 * Math.exp(-t / 0.05), 30)), [0, 0.02], [0.03, 1], [0.34, 0.003]), 0.25 + i * 0.13, 0.12, (i % 2 ? 1 : -1) * r.between(0.2, 0.8));
  for (const [k, side] of out.entries())
    put(side, chorus(r, { dur: 3, pitch: [[0, 98], [1, 98]], mouth: 'muou', tract: 1.1, rough: 0.04, breath: 0.3, grit: 1.1, vibrato: [4.4, 0.008], rise: 0.35, release: 0.6 }, [[1, 1, 1], [k ? 1.498 : 1.5, 1, 0.6], [2, 0.95, 0.4]]), 0.25, 0.2);
  return out;
}

// ------------------------------------------------------------------ água

/** Comporta: a trava cede e a água corre (2,2 s) */
export function sluice(r: Rng): Stereo {
  const out = wide(3.4);
  const s = silence(3.4);
  put(s, knock(r, 'bar', 2.4), 0, 0.7);
  put(s, knock(r, 'block', 1.8), 0, 1);
  put(s, fall(tone(0.7, drop(96, 34, 0.06)), 0.5, 0.001), 0, 1);
  chains(s, r, 0.05, 0.5, 0.12);
  place(out, unit(s), 0, 0.8);
  for (const side of out) {
    const churn = drift(r, 14);
    put(side, shape(env(bp(pink(r, 3.3), (t) => 420 + 500 * Math.sin((t / 3.3) * Math.PI), 0.5), [0, 0.01], [0.5, 1], [2.1, 0.8], [3.3, 0.002]), (t) => 0.8 + 0.4 * churn(t)), 0.05, 1.6);
    put(side, env(hp(noise(r, 3.2), 2600), [0, 0.01], [0.6, 1], [2, 0.7], [3.2, 0.002]), 0.05, 0.12);
    bubbles(side, r, { at: 0.1, dur: 2.9, count: 190, mm: [1.6, 14], g: 0.22, thin: 1 });
  }
  return out;
}
/** Respiradouro: o ar enche a máscara */
export function vent(r: Rng): Sig {
  const s = silence(0.95);
  bubbles(s, r, { dur: 0.8, count: 50, mm: [2, 12], g: 0.4, thin: 1.1 });
  bubble(s, 0.02, 15, 0.6, 0.14);
  return put(s, env(bp(noise(r, 0.5), 900, 0.8), [0, 0.02], [0.2, 1], [0.5, 0.02]), 0.05, 0.24);
}

// ------------------------------------------------------------------ menus

/** Passar de uma opção para outra: pedrinha no ferro */
export function tick(r: Rng): Sig {
  const s = silence(0.12);
  put(s, knock(r, 'action', 0.85), 0, 0.7);
  return put(s, knock(r, 'wood', 0.8), 0, 0.5);
}
/** Confirmar: porta pesada que encosta */
export function confirm(r: Rng): Stereo {
  const out = wide(1.3);
  const s = silence(1.3);
  put(s, knock(r, 'block', 1.3), 0, 0.8);
  put(s, knock(r, 'bar', 2), 0, 0.3);
  put(s, fall(tone(0.7, drop(110, 49, 0.05)), 0.5, 0.001), 0, 1);
  place(out, drive(unit(s), 1.6));
  for (const side of out) put(side, unit(echoes(r, 1.2, 0.9)), 0.005, 0.14);
  return out;
}
/** Voltar: a mesma porta, mais leve */
export function back(r: Rng): Sig {
  const s = silence(0.4);
  put(s, knock(r, 'wood', 1.4), 0, 0.9);
  put(s, knock(r, 'action', 1.2), 0.035, 0.5);
  return put(s, fall(tone(0.18, drop(130, 70, 0.03)), 0.14, 0.001), 0, 0.6);
}
/** Aviso na tela */
export const notice = (): Sig => mix([bell(293.7, 1.6), 1], [bell(440, 1.2), 0.5, 0.09]);

/** Frag no PvP: osso e tambor */
export function frag(r: Rng): Sig {
  const s = silence(0.9);
  put(s, level(fall(tone(0.6, drop(170, 58, 0.03)), 0.34, 0.001), 0.42));
  put(s, level(squelch(r, 0.2, 1.4), 0.4));
  put(s, level(knock(r, 'bone', 1.4), 0.34), 0.002);
  put(s, level(bell(293.7, 0.9), 0.26), 0.005);
  return s;
}
/** Fim de partida ou de fase: três badaladas graves */
export function toll(r: Rng): Stereo {
  const out = wide(6);
  for (const [i, hz] of [146.8, 146.8, 110].entries()) {
    place(out, bell(hz * 2, 4), i * 0.95, 0.7, 0);
    place(out, bell(hz, 4), i * 0.95, 0.4, 0);
    place(out, fall(tone(0.8, drop(110, 52, 0.05)), 0.5, 0.001), i * 0.95, 0.24);
  }
  for (const side of out) put(side, unit(echoes(r, 5, 3)), 0.02, 0.14);
  return out;
}
