// Vozes dos monstros: cada um tem o próprio tamanho de garganta e o próprio jeito de ameaçar, atacar, sofrer e morrer.

import {
  backwards, bp, crackWave, drift, drive, drop, env, fall, level, lp, mix, noise, place, put, ring, shape, silence, slide, SR, tap, tone, tube, unit, warp, wide, type Rng,
  type Sig, type Stereo,
} from '../dsp';
import { bubbles, debris, knock, splash, squelch, whoosh, zap } from '../matter';
import { breathe, chorus, throat } from '../throat';
import { clack } from './guns';
import { blade, bronze, flesh, snap, swing } from './hits';

/** idle: de vez em quando; alert: viu o jogador; windup: vai atacar; attack: o golpe; pain: levou tiro; die: morreu */
export type Act = 'idle' | 'alert' | 'windup' | 'attack' | 'pain' | 'die';
export interface Cry {
  /** Volume percebido (dB) */
  loud: number;
  takes: number;
  make: (r: Rng) => Sig | Stereo;
}

/** Corpo caindo no chão, com o que ele carrega */
function fell(s: Sig, r: Rng, at: number, weight: number, gear?: 'plate' | 'action' | 'bone' | 'coral') {
  put(s, fall(tone(0.3, drop(130 / weight ** 0.5, 42, 0.03)), 0.22 * weight, 0.001), at, 0.7);
  put(s, fall(lp(noise(r, 0.2), 700 / weight ** 0.3), 0.12 * weight, 0.001), at, 0.6);
  if (gear) debris(s, r, gear, { at, dur: 0.4, count: 6, size: [0.6, 1.3], g: 0.3 });
  return s;
}
/** Voz por dentro de um elmo: lata em volta */
const helmet = (s: Sig, size = 1): Sig => {
  const t = tube(s, 0.0019 * size, 0.62, 2600);
  return bp(put(t, tube(s, 0.0031 * size, 0.4, 1800), 0, 0.6), 760 / size, 0.35);
};
/** Voz com água na garganta */
const drownedVoice = (s: Sig, r: Rng, g = 0.4): Sig => {
  const gargle = drift(r, 21);
  shape(lp(s, 1500), (t) => 0.62 + 0.5 * gargle(t));
  const dur = s.length / SR;
  return bubbles(s, r, { dur: dur * 0.85, count: Math.round(dur * 30), mm: [2, 9], g, thin: 1 });
};

// ------------------------------------------------------------------ Ato 1

const larva: Partial<Record<Act, Cry>> = {
  idle: {
    loud: -36, takes: 3,
    make: (r) => {
      const s = silence(0.6);
      for (let i = 0; i < 7; i++) put(s, knock(r, 'shell', 0.6), i * r.between(0.045, 0.08), r.between(0.2, 0.6));
      return put(s, squelch(r, 0.2, 1), 0.2, 0.4);
    },
  },
  attack: {
    loud: -25, takes: 3,
    make: (r) => {
      const s = silence(0.42);
      put(s, throat(r, { dur: 0.34, pitch: [[0, 380], [0.3, 640], [1, 270]], mouth: 'rxe', tract: 0.46, rough: 0.9, breath: 0.6, grit: 3 }), 0, 0.8);
      return put(s, squelch(r, 0.18, 1.4), 0.02, 0.5);
    },
  },
  pain: {
    loud: -26, takes: 3,
    make: (r) => {
      const s = silence(0.26);
      put(s, throat(r, { dur: 0.2, pitch: [[0, 560], [1, 330]], mouth: 'xe', tract: 0.46, rough: 0.8, breath: 0.6, grit: 3 }), 0, 0.7);
      return put(s, squelch(r, 0.16, 1.4), 0, 0.7);
    },
  },
  die: {
    loud: -21, takes: 2,
    make: (r) => {
      const s = silence(0.95);
      put(s, throat(r, { dur: 0.62, pitch: [[0, 520], [0.2, 600], [1, 120]], mouth: 'xeo', tract: 0.5, rough: 1, breath: 0.7, grit: 3 }), 0, 0.7);
      put(s, squelch(r, 0.3, 2.4), 0.03, 0.9);
      put(s, squelch(r, 0.2, 1.6), 0.3, 0.5);
      return bubbles(s, r, { at: 0.05, dur: 0.7, count: 22, mm: [1.6, 7], g: 0.3 });
    },
  },
};

const ghoul: Partial<Record<Act, Cry>> = {
  idle: { loud: -35, takes: 3, make: (r) => mix([throat(r, { dur: 1.15, pitch: [[0, 58], [0.5, 66], [1, 52]], mouth: 'rar', rough: 1, breath: 0.9, grit: 1.6, rise: 0.35 }), 1], [breathe(r, 1.1, 'aro', 1), 0.5]) },
  alert: {
    loud: -21, takes: 3,
    make: (r) => chorus(r, { dur: 0.78, pitch: [[0, 128], [0.25, 236], [0.7, 196], [1, 112]], mouth: 'rxxa', tract: 0.95, rough: 0.95, breath: 0.5, grit: 3.6, rise: 0.16 }, [[1, 1, 1], [0.5, 1.25, 0.6]]),
  },
  // Rosnado de dentes cerrados: rompe de uma vez, para avisar logo, e sobe até o golpe sair (0,5 s)
  windup: {
    loud: -22.5, takes: 3,
    make: (r) => {
      const v = throat(r, { dur: 0.5, pitch: [[0, 104], [0.2, 92], [0.65, 122], [1, 176]], mouth: 'xrx', tract: 1.05, rough: 1, breath: 0.6, grit: 3.2, rise: 0.03, release: 0.12 });
      return shape(v, (t) => (0.62 + 0.75 * Math.exp(-t / 0.07)) * (0.72 + 0.28 * Math.sin(t * 31 * 6.28)));
    },
  },
  attack: { loud: -24, takes: 3, make: (r) => mix([throat(r, { dur: 0.36, pitch: [[0, 190], [0.3, 270], [1, 150]], mouth: 'xa', tract: 0.95, rough: 0.9, breath: 0.5, grit: 3.4 }), 0.8], [swing(r, 1), 0.7, 0.04]) },
  pain: { loud: -25, takes: 3, make: (r) => mix([throat(r, { dur: 0.25, pitch: [[0, 250], [1, 150]], mouth: 'xe', tract: 0.95, rough: 0.9, breath: 0.5, grit: 3 }), 0.9], [flesh(r, 0.8), 0.5]) },
  die: {
    loud: -20, takes: 2,
    make: (r) => {
      const s = silence(1.4);
      put(s, chorus(r, { dur: 1.05, pitch: [[0, 240], [0.15, 262], [1, 60]], mouth: 'xao', tract: 1, rough: 1, breath: 0.6, grit: 3.4, release: 0.6 }, [[1, 1, 1], [0.5, 1.3, 0.6]]), 0, 0.9);
      return fell(s, r, 0.72, 1, 'bone');
    },
  },
};

const spitter: Partial<Record<Act, Cry>> = {
  idle: { loud: -35, takes: 2, make: (r) => drownedVoice(throat(r, { dur: 0.9, pitch: [[0, 74], [1, 60]], mouth: 'uou', tract: 1.35, rough: 0.8, breath: 0.6, rise: 0.3 }), r, 0.5) },
  // Enche a bolsa: gargarejo subindo (0,28 s até cuspir)
  windup: {
    loud: -25, takes: 3,
    make: (r) => {
      const s = silence(0.34);
      put(s, throat(r, { dur: 0.32, pitch: [[0, 66], [1, 118]], mouth: 'uro', tract: 1.3, rough: 1, breath: 0.8, grit: 3, rise: 0.6, release: 0.1 }), 0, 0.8);
      return bubbles(s, r, { dur: 0.3, count: 22, mm: [2.2, 9], g: 0.5, thin: 0.8 });
    },
  },
  attack: {
    loud: -20, takes: 3,
    make: (r) => {
      const s = silence(0.6);
      put(s, crackWave(0.4), 0, 0.4);
      put(s, squelch(r, 0.24, 2.4), 0, 1);
      put(s, throat(r, { dur: 0.32, pitch: [[0, 150], [1, 62]], mouth: 'xou', tract: 1.3, rough: 1, breath: 1, grit: 4, rise: 0.04 }), 0, 0.7);
      put(s, env(bp(noise(r, 0.4), (t) => 700 + 2100 * Math.exp(-t / 0.07), 1), [0, 0.05], [0.03, 1], [0.4, 0.002]), 0, 0.5);
      return bubbles(s, r, { at: 0.03, dur: 0.4, count: 20, mm: [1.6, 6], g: 0.2 });
    },
  },
  pain: { loud: -25, takes: 3, make: (r) => mix([drownedVoice(throat(r, { dur: 0.28, pitch: [[0, 130], [1, 82]], mouth: 'ou', tract: 1.3, rough: 0.9, breath: 0.5, grit: 3 }), r, 0.5), 0.9], [squelch(r, 0.2, 2), 0.6]) },
  die: {
    loud: -19, takes: 2,
    make: (r) => {
      const s = silence(1.6);
      put(s, drownedVoice(throat(r, { dur: 1.15, pitch: [[0, 142], [0.2, 128], [1, 38]], mouth: 'aou', tract: 1.35, rough: 1, breath: 0.7, grit: 3.4 }), r, 0.7), 0, 0.9);
      put(s, squelch(r, 0.4, 3), 0.5, 0.9); // a bolsa estoura
      put(s, unit(splash(r, 0.7, 1)), 0.52, 0.4);
      return fell(s, r, 0.86, 1.3);
    },
  },
};

const carcass: Partial<Record<Act, Cry>> = {
  // Batida das asas de couro
  idle: {
    loud: -36, takes: 3,
    make: (r) => {
      const s = silence(0.5);
      for (const at of [0, 0.2]) {
        put(s, env(lp(noise(r, 0.14), 520), [0, 0.02], [0.05, 1], [0.14, 0.01]), at, 1);
        put(s, env(bp(noise(r, 0.1), 1600, 0.8), [0, 0.02], [0.03, 1], [0.1, 0.01]), at + 0.02, 0.16);
      }
      return s;
    },
  },
  windup: {
    loud: -22, takes: 3,
    make: (r) => {
      const v = throat(r, { dur: 0.46, pitch: [[0, 720], [0.3, 1240], [1, 940]], mouth: 'eixi', tract: 0.5, rough: 0.6, breath: 0.45, grit: 4, rise: 0.1, release: 0.25 });
      return shape(v, (t) => 0.62 + 0.38 * Math.sin(t * 27 * 6.28));
    },
  },
  attack: {
    loud: -21, takes: 3,
    make: (r) => mix([throat(r, { dur: 0.62, pitch: [[0, 1180], [0.2, 1330], [1, 520]], mouth: 'xixe', tract: 0.5, rough: 0.7, breath: 0.6, grit: 4, rise: 0.05 }), 0.8], [whoosh(r, 0.66, 700, 2100, 0.6, 1), 0.9]),
  },
  pain: { loud: -25, takes: 3, make: (r) => mix([throat(r, { dur: 0.2, pitch: [[0, 1180], [1, 700]], mouth: 'xe', tract: 0.5, rough: 0.8, breath: 0.5, grit: 4 }), 0.8], [knock(r, 'bone', 0.9), 0.6]) },
  die: {
    loud: -21, takes: 2,
    make: (r) => {
      const s = silence(1.2);
      put(s, throat(r, { dur: 0.8, pitch: [[0, 1240], [0.15, 1360], [1, 210]], mouth: 'xieo', tract: 0.55, rough: 0.9, breath: 0.6, grit: 4 }), 0, 0.8);
      debris(s, r, 'bone', { at: 0.1, dur: 0.8, count: 18, size: [0.5, 1.4], g: 0.5 });
      return put(s, env(lp(noise(r, 0.3), 600), [0, 0.05], [0.05, 1], [0.3, 0.01]), 0.02, 0.6);
    },
  },
};

const brute: Partial<Record<Act, Cry>> = {
  idle: { loud: -32, takes: 2, make: (r) => mix([breathe(r, 1.2, 'uoau', 1.9), 0.8], [throat(r, { dur: 1.2, pitch: [[0, 44], [0.5, 50], [1, 40]], mouth: 'uou', tract: 1.9, rough: 0.9, breath: 0.6, rise: 0.35 }), 0.8]) },
  windup: {
    loud: -16, takes: 2,
    make: (r) => {
      const v = { dur: 0.95, pitch: [[0, 60], [0.35, 104], [0.75, 92], [1, 54]] as [number, number][], mouth: 'roao', tract: 1.7, rough: 0.95, breath: 0.5, grit: 4.5, rise: 0.22 };
      const s = chorus(r, v, [[1, 1, 1], [0.5, 1.2, 0.8], [1.5, 0.85, 0.35]]);
      return put(s, env(tone(0.9, slide(52, 38, 0.8)), [0, 0.02], [0.25, 1], [0.9, 0.01]), 0, 0.5);
    },
  },
  attack: { loud: -18, takes: 2, make: (r) => chorus(r, { dur: 0.62, pitch: [[0, 96], [0.3, 116], [1, 62]], mouth: 'aox', tract: 1.65, rough: 0.95, breath: 0.6, grit: 4.5 }, [[1, 1, 1], [0.5, 1.2, 0.7]]) },
  pain: { loud: -23, takes: 3, make: (r) => mix([throat(r, { dur: 0.32, pitch: [[0, 108], [1, 66]], mouth: 'ao', tract: 1.7, rough: 0.9, breath: 0.4, grit: 3.6 }), 0.9], [flesh(r, 1.2), 0.5]) },
  die: {
    loud: -14, takes: 2,
    make: (r) => {
      const s = silence(2.3);
      put(s, chorus(r, { dur: 1.7, pitch: [[0, 118], [0.12, 128], [0.5, 80], [1, 30]], mouth: 'xaou', tract: 1.7, rough: 1, breath: 0.6, grit: 4.5, release: 0.6 }, [[1, 1, 1], [0.5, 1.25, 0.9]]), 0, 0.9);
      fell(s, r, 1.25, 2.4);
      return fell(s, r, 1.5, 1.8);
    },
  },
};

/** Soldados mortos: a mesma voz oca, cada vez maior e mais enterrada no elmo */
const soldier = (size: number, helm: number): Partial<Record<Act, Cry>> => {
  const voice = (s: Sig) => (helm ? helmet(s, helm) : s);
  const hz = 1 / size;
  return {
    idle: { loud: -35, takes: 3, make: (r) => voice(throat(r, { dur: 1.1, pitch: [[0, 92 * hz], [0.4, 100 * hz], [1, 76 * hz]], mouth: 'uomu', tract: 1.05 * size, rough: 0.55, breath: 0.6, rise: 0.3 })) },
    alert: { loud: -23, takes: 3, make: (r) => mix([voice(throat(r, { dur: 0.62, pitch: [[0, 104 * hz], [0.35, 152 * hz], [1, 88 * hz]], mouth: 'rao', tract: size, rough: 0.85, breath: 0.5, grit: 3 })), 1], [clack(r, 1.2 * size), 0.3, 0.32]) },
    pain: { loud: -26, takes: 3, make: (r) => mix([voice(throat(r, { dur: 0.24, pitch: [[0, 168 * hz], [1, 104 * hz]], mouth: 'ae', tract: size, rough: 0.7, breath: 0.5, grit: 2.6 })), 0.9], [knock(r, 'plate', 0.7), 0.2]) },
    die: {
      loud: -20, takes: 2,
      make: (r) => {
        const s = silence(1.5);
        put(s, voice(throat(r, { dur: 1.05, pitch: [[0, 172 * hz], [0.15, 184 * hz], [1, 52 * hz]], mouth: 'aou', tract: size, rough: 0.9, breath: 0.6, grit: 3, release: 0.6 })), 0, 0.95);
        fell(s, r, 0.72, size, 'plate');
        return fell(s, r, 0.86, size * 0.8, 'action');
      },
    },
  };
};

const fallen: Partial<Record<Act, Cry>> = {
  idle: { loud: -34, takes: 2, make: (r) => mix([helmet(breathe(r, 1.1, 'uou', 1.3), 1.4), 1], [knock(r, 'plate', 0.8), 0.12, 0.4], [knock(r, 'plate', 1), 0.1, 0.62]) },
  alert: { loud: -21, takes: 2, make: (r) => mix([helmet(chorus(r, { dur: 0.75, pitch: [[0, 84], [0.35, 118], [1, 70]], mouth: 'roa', tract: 1.25, rough: 0.85, breath: 0.5, grit: 3.4 }, [[1, 1, 1], [0.5, 1.2, 0.7]]), 1.4), 1], [knock(r, 'plate', 1.1), 0.35, 0.05]) },
  windup: { loud: -27, takes: 3, make: (r) => mix([rattle(r, 0.3), 0.7], [helmet(throat(r, { dur: 0.36, pitch: [[0, 78], [1, 112]], mouth: 'mo', tract: 1.25, rough: 0.7, breath: 0.5, rise: 0.5 }), 1.4), 0.7]) },
  attack: { loud: -20, takes: 3, make: (r) => mix([blade(r, 1.25), 1], [helmet(throat(r, { dur: 0.3, pitch: [[0, 128], [1, 82]], mouth: 'ao', tract: 1.25, rough: 0.8, breath: 0.5, grit: 3 }), 1.4), 0.5]) },
  pain: { loud: -25, takes: 3, make: (r) => mix([helmet(throat(r, { dur: 0.26, pitch: [[0, 128], [1, 84]], mouth: 'ae', tract: 1.25, rough: 0.8, breath: 0.4, grit: 3 }), 1.4), 0.8], [knock(r, 'plate', 1), 0.35]) },
  die: {
    loud: -18, takes: 2,
    make: (r) => {
      const s = silence(1.9);
      put(s, helmet(throat(r, { dur: 1.1, pitch: [[0, 134], [0.2, 128], [1, 42]], mouth: 'aou', tract: 1.25, rough: 0.9, breath: 0.6, grit: 3, release: 0.6 }), 1.4), 0, 0.9);
      fell(s, r, 0.8, 1.6, 'plate');
      debris(s, r, 'plate', { at: 0.8, dur: 0.8, count: 9, size: [0.8, 1.8], g: 0.4 });
      return put(s, ring(tap(0.2), 0.9, [[610, 0.7, 1], [616, 0.7, 0.8], [1490, 0.4, 0.5], [2410, 0.25, 0.4]]), 1.02, 0.12); // a espada
    },
  },
};
/** Placas da armadura se mexendo */
function rattle(r: Rng, dur: number): Sig {
  const s = silence(dur + 0.3);
  return debris(s, r, 'plate', { dur, count: 5, size: [0.6, 1.1], g: 0.6, thin: 1 });
}

const wraith: Partial<Record<Act, Cry>> = {
  idle: { loud: -36, takes: 3, make: (r) => mix([breathe(r, 1.7, 'uieuo', 1.1, 0.5), 1], [env(tone(1.6, (t) => 246 + 9 * Math.sin(t * 29)), [0, 0.01], [0.7, 1], [1.6, 0.005]), 0.16]) },
  // Suga o ar enquanto a mira trava (0,45 s)
  windup: {
    loud: -24, takes: 3,
    make: (r) => {
      const s = backwards(mix([breathe(r, 0.5, 'iaou', 1, 0.06), 1], [throat(r, { dur: 0.5, pitch: [[0, 520], [1, 210]], mouth: 'iau', tract: 0.95, rough: 0.25, breath: 0.9, vibrato: [7, 0.03], rise: 0.03 }), 0.8]));
      return put(s, env(tone(0.48, slide(120, 420, 0.45)), [0, 0.01], [0.45, 1], [0.48, 0.02]), 0, 0.2);
    },
  },
  attack: { loud: -21, takes: 3, make: (r) => mix([whoosh(r, 0.5, 1500, 380, 0.08, 1.4), 1], [zap(r, 0.12, 1900), 0.4], [fall(tone(0.4, drop(340, 92, 0.06)), 0.3, 0.002), 0.7]) },
  pain: { loud: -26, takes: 3, make: (r) => mix([throat(r, { dur: 0.3, pitch: [[0, 700], [1, 430]], mouth: 'iau', tract: 0.9, rough: 0.3, breath: 1.1, vibrato: [9, 0.04] }), 0.8], [breathe(r, 0.3, 'iau', 1, 0.1), 0.8]) },
  die: {
    loud: -21, takes: 2,
    make: (r) => {
      const s = silence(1.9);
      const v = { dur: 1.7, pitch: [[0, 660], [0.12, 740], [1, 130]] as [number, number][], mouth: 'iaou', tract: 0.95, rough: 0.35, breath: 0.9, vibrato: [6.5, 0.04] as [number, number], release: 0.7 };
      put(s, chorus(r, v, [[1, 1, 1], [1.19, 0.9, 0.6], [0.5, 1.3, 0.5]]), 0, 0.9);
      return put(s, breathe(r, 1.7, 'iauo', 1, 0.15), 0, 0.7);
    },
  },
};

// ------------------------------------------------------------------ Ato 2

const drowned: Partial<Record<Act, Cry>> = {
  idle: { loud: -34, takes: 3, make: (r) => drownedVoice(throat(r, { dur: 1.3, pitch: [[0, 88], [0.5, 82], [1, 66]], mouth: 'uomu', tract: 1.05, rough: 0.6, breath: 0.6, rise: 0.3 }), r, 0.45) },
  alert: { loud: -23, takes: 3, make: (r) => drownedVoice(throat(r, { dur: 0.8, pitch: [[0, 94], [0.4, 142], [1, 78]], mouth: 'roau', tract: 1.05, rough: 0.8, breath: 0.6, grit: 3 }), r, 0.5) },
  windup: { loud: -26, takes: 2, make: (r) => drownedVoice(throat(r, { dur: 0.42, pitch: [[0, 84], [1, 136]], mouth: 'uoa', tract: 1.05, rough: 0.8, breath: 0.9, rise: 0.5 }), r, 0.5) },
  attack: { loud: -22, takes: 3, make: (r) => mix([swing(r, 1.4), 0.7], [unit(splash(r, 0.35, 0.7)), 0.6, 0.03], [squelch(r, 0.2, 1.8), 0.7, 0.05]) },
  pain: { loud: -25, takes: 3, make: (r) => mix([drownedVoice(throat(r, { dur: 0.28, pitch: [[0, 150], [1, 92]], mouth: 'ao', tract: 1.05, rough: 0.8, breath: 0.6, grit: 2.8 }), r, 0.5), 0.9], [squelch(r, 0.16, 1.6), 0.5]) },
  die: {
    loud: -20, takes: 2,
    make: (r) => {
      const s = silence(1.7);
      put(s, drownedVoice(throat(r, { dur: 1.2, pitch: [[0, 160], [0.2, 146], [1, 46]], mouth: 'aou', tract: 1.05, rough: 0.9, breath: 0.7, grit: 3 }), r, 0.7), 0, 0.9);
      put(s, unit(splash(r, 0.8, 1.1)), 0.7, 0.55);
      return fell(s, r, 0.72, 1.1);
    },
  },
};

const crab: Partial<Record<Act, Cry>> = {
  // Patas na pedra
  idle: { loud: -34, takes: 3, make: (r) => { const s = silence(0.55); for (let i = 0; i < 9; i++) put(s, knock(r, 'coral', r.between(1.2, 2.2)), i * 0.05 + r.between(0, 0.014), r.between(0.3, 0.8)); return s; } },
  alert: { loud: -23, takes: 2, make: (r) => { const s = silence(0.8); for (let i = 0; i < 5; i++) put(s, snap(r, 'coral', 1.1), i * 0.085, 0.5 + i * 0.1); return put(s, bronze(r), 0.42, 0.35); } },
  windup: { loud: -24, takes: 2, make: (r) => mix([env(ring(noise(r, 0.34), 0.6, [[196, 0.6, 1], [402, 0.4, 0.7], [811, 0.3, 0.5], [1390, 0.2, 0.3]]), [0, 0.02], [0.3, 1], [0.6, 0.02]), 0.012], [bubblesOf(r, 0.35), 0.4]) },
  attack: { loud: -18, takes: 3, make: (r) => mix([snap(r, 'coral', 2.4), 1], [unit(splash(r, 0.3, 0.6)), 0.3, 0.01]) },
  pain: { loud: -24, takes: 3, make: (r) => mix([throat(r, { dur: 0.2, pitch: [[0, 340], [1, 220]], mouth: 'er', tract: 0.7, rough: 1, breath: 1.2, grit: 4 }), 0.5], [snap(r, 'coral', 1.3), 0.6]) },
  die: {
    loud: -19, takes: 2,
    make: (r) => {
      const s = silence(2);
      put(s, throat(r, { dur: 0.6, pitch: [[0, 360], [1, 130]], mouth: 'xeo', tract: 0.7, rough: 1, breath: 1.2, grit: 4 }), 0, 0.5);
      debris(s, r, 'coral', { at: 0.02, dur: 0.6, count: 26, size: [0.7, 2], g: 0.5 });
      put(s, bronze(r), 0.34, 0.9); // o sino cai
      put(s, bronze(r), 0.62, 0.4);
      return fell(s, r, 0.34, 1.3);
    },
  },
};
const bubblesOf = (r: Rng, dur: number): Sig => bubbles(silence(dur + 0.1), r, { dur, count: Math.round(dur * 60), mm: [1.6, 8], g: 0.5, thin: 1 });

const jellyfish: Partial<Record<Act, Cry>> = {
  idle: { loud: -37, takes: 2, make: (r) => mix([env(tone(1.3, (t) => 392 + 14 * Math.sin(t * 4.4)), [0, 0.01], [0.5, 1], [1.3, 0.01]), 0.5], [env(tone(1.3, (t) => 588 + 11 * Math.sin(t * 5.1)), [0, 0.01], [0.6, 1], [1.3, 0.01]), 0.25], [bubblesOf(r, 1), 0.2]) },
  pain: { loud: -26, takes: 3, make: (r) => mix([squelch(r, 0.24, 2), 0.9], [zap(r, 0.08, 3200), 0.3], [fall(tone(0.2, drop(760, 420, 0.04)), 0.16, 0.002), 0.2]) },
  die: { loud: -21, takes: 2, make: (r) => mix([squelch(r, 0.4, 3), 1], [zap(r, 0.3, 2400), 0.5], [bubblesOf(r, 0.6), 0.7, 0.05], [fall(tone(0.6, slide(520, 130, 0.5)), 0.5, 0.004), 0.3]) },
};

const eel: Partial<Record<Act, Cry>> = {
  attack: {
    loud: -20, takes: 3,
    make: (r) => mix(
      [whoosh(r, 0.42, 500, 2000, 0.3, 0.9), 0.9],
      [throat(r, { dur: 0.36, pitch: [[0, 210], [0.3, 330], [1, 180]], mouth: 'xe', tract: 0.75, rough: 1, breath: 1.3, grit: 4 }), 0.7],
      [unit(splash(r, 0.4, 0.8)), 0.5],
      [snap(r, 'bone', 1.2), 0.7, 0.26],
    ),
  },
  pain: { loud: -25, takes: 3, make: (r) => mix([throat(r, { dur: 0.22, pitch: [[0, 320], [1, 190]], mouth: 'xe', tract: 0.75, rough: 1, breath: 1.4, grit: 4 }), 0.8], [flesh(r, 0.9), 0.6]) },
  die: { loud: -21, takes: 2, make: (r) => mix([throat(r, { dur: 0.7, pitch: [[0, 340], [1, 80]], mouth: 'xeu', tract: 0.8, rough: 1, breath: 1.4, grit: 4 }), 0.8], [squelch(r, 0.3, 2.2), 0.7, 0.1], [bubblesOf(r, 0.7), 0.6, 0.1]) },
};

const barnacle: Partial<Record<Act, Cry>> = {
  windup: { loud: -24, takes: 2, make: (r) => { const s = silence(0.6); for (let i = 0; i < 12; i++) put(s, knock(r, 'coral', 1.6), i * 0.038 * r.near(0.2), 0.3 + i * 0.05); return put(s, squelch(r, 0.24, 1.4), 0.3, 0.5); } },
  attack: {
    loud: -19, takes: 3,
    make: (r) => {
      const s = silence(0.5);
      for (const at of [0, 0.014, 0.031]) {
        put(s, crackWave(0.3), at, 0.6);
        put(s, fall(bp(noise(r, 0.08), (t) => 900 + 2600 * Math.exp(-t / 0.012), 0.8), 0.05, 0.0004), at, 0.8);
        put(s, knock(r, 'coral', 1), at, 0.4);
      }
      put(s, fall(tone(0.2, drop(180, 62, 0.02)), 0.16, 0.001), 0, 1);
      return drive(unit(s), 2);
    },
  },
  pain: { loud: -24, takes: 3, make: (r) => mix([snap(r, 'coral', 1.4), 0.9], [squelch(r, 0.18, 1.4), 0.5]) },
  die: { loud: -20, takes: 2, make: (r) => { const s = silence(1.1); debris(s, r, 'coral', { dur: 0.8, count: 44, size: [0.7, 2.6], g: 0.6 }); put(s, squelch(r, 0.3, 2.2), 0.05, 0.8); return fell(s, r, 0.1, 1.2); } },
};

const banshee: Partial<Record<Act, Cry>> = {
  idle: { loud: -34, takes: 3, make: (r) => throat(r, { dur: 1.7, pitch: [[0, 392], [0.3, 440], [0.6, 370], [1, 330]], mouth: 'muou', tract: 0.88, rough: 0.12, breath: 0.35, vibrato: [5.4, 0.022], rise: 0.35, grit: 1.4 }) },
  // Puxa o ar (0,6 s) antes do grito
  windup: { loud: -25, takes: 2, make: (r) => backwards(breathe(r, 0.6, 'aei', 0.85, 0.05)) },
  attack: {
    loud: -15, takes: 3,
    make: (r) => {
      const v = { dur: 0.95, pitch: [[0, 740], [0.12, 1180], [0.6, 1090], [1, 620]] as [number, number][], mouth: 'axxa', tract: 0.82, rough: 0.55, breath: 0.6, grit: 3.6, vibrato: [8, 0.03] as [number, number], rise: 0.05 };
      return chorus(r, v, [[1, 1, 1], [1.06, 0.95, 0.7], [0.5, 1.1, 0.5]]);
    },
  },
  pain: { loud: -25, takes: 3, make: (r) => throat(r, { dur: 0.3, pitch: [[0, 860], [1, 560]], mouth: 'xe', tract: 0.85, rough: 0.5, breath: 0.6, grit: 3 }) },
  die: { loud: -19, takes: 2, make: (r) => mix([chorus(r, { dur: 1.9, pitch: [[0, 980], [0.1, 1160], [0.5, 640], [1, 190]], mouth: 'xaou', tract: 0.85, rough: 0.5, breath: 0.6, grit: 3, vibrato: [6, 0.04], release: 0.7 }, [[1, 1, 1], [0.75, 1.05, 0.5], [0.5, 1.2, 0.5]]), 1], [bubblesOf(r, 1.4), 0.3, 0.4]) },
};

const angler: Partial<Record<Act, Cry>> = {
  idle: { loud: -32, takes: 2, make: (r) => drownedVoice(throat(r, { dur: 1.3, pitch: [[0, 31], [0.5, 36], [1, 27]], mouth: 'uou', tract: 2.3, rough: 0.9, breath: 0.4, rise: 0.3 }), r, 0.4) },
  alert: { loud: -19, takes: 2, make: (r) => drownedVoice(chorus(r, { dur: 1.1, pitch: [[0, 48], [0.4, 74], [1, 40]], mouth: 'uoau', tract: 2.1, rough: 1, breath: 0.6, grit: 4 }, [[1, 1, 1], [1.5, 0.8, 0.5]]), r, 0.4) },
  windup: { loud: -21, takes: 2, make: (r) => mix([throat(r, { dur: 0.52, pitch: [[0, 42], [1, 86]], mouth: 'uoa', tract: 2.1, rough: 1, breath: 0.8, grit: 4, rise: 0.6, release: 0.1 }), 0.9], [backwards(breathe(r, 0.5, 'ao', 2, 0.1)), 0.7]) },
  attack: { loud: -15, takes: 3, make: (r) => mix([snap(r, 'bone', 2.8), 1], [unit(splash(r, 0.6, 1.3)), 0.6], [throat(r, { dur: 0.4, pitch: [[0, 92], [1, 48]], mouth: 'ao', tract: 2.1, rough: 1, breath: 0.6, grit: 4 }), 0.6]) },
  pain: { loud: -23, takes: 3, make: (r) => mix([throat(r, { dur: 0.36, pitch: [[0, 86], [1, 48]], mouth: 'ao', tract: 2.1, rough: 1, breath: 0.5, grit: 3.6 }), 0.9], [flesh(r, 1.3), 0.6]) },
  die: {
    loud: -15, takes: 2,
    make: (r) => {
      const s = silence(2.4);
      put(s, drownedVoice(chorus(r, { dur: 1.8, pitch: [[0, 96], [0.15, 104], [1, 22]], mouth: 'aou', tract: 2.1, rough: 1, breath: 0.6, grit: 4, release: 0.6 }, [[1, 1, 1], [1.5, 0.8, 0.6]]), r, 0.5), 0, 0.9);
      put(s, unit(splash(r, 1.2, 1.9)), 1.1, 0.7);
      return fell(s, r, 1.12, 2.4);
    },
  },
};

// ------------------------------------------------------------------ chefes

/** Rugido de chefe em estéreo: várias gargantas, cada uma num canto */
function giant(r: Rng, make: (r: Rng, k: number) => Sig, count: number, dur: number): Stereo {
  const out = wide(dur);
  for (let k = 0; k < count; k++) place(out, make(r, k), r.between(0, 0.05), 1 / count ** 0.6, count > 1 ? (k / (count - 1)) * 1.3 - 0.65 : 0);
  return out;
}
const bass = (dur: number, from: number, to: number): Sig => env(tone(dur, slide(from, to, dur * 0.9)), [0, 0.02], [dur * 0.2, 1], [dur, 0.004]);

const abomination: Partial<Record<Act, Cry>> = {
  alert: {
    loud: -11, takes: 2,
    make: (r) => {
      const out = giant(r, (q, k) => throat(q, { dur: 2.3, pitch: [[0, 46], [0.25, 88], [0.6, 80], [1, 38]].map(([x, hz]) => [x, hz * [1, 1.52, 0.52, 2.3][k]]), mouth: 'roaxo', tract: [1.9, 1.5, 2.5, 1.1][k], rough: 1, breath: 0.6, grit: 5, rise: 0.16 }), 4, 2.5);
      place(out, bass(2.3, 58, 31), 0, 0.5);
      for (const side of out) put(side, squelch(r, 0.4, 2.4), r.between(0.2, 0.6), 0.3);
      return out;
    },
  },
  windup: { loud: -18, takes: 3, make: (r) => mix([chorus(r, { dur: 0.7, pitch: [[0, 48], [1, 82]], mouth: 'uro', tract: 1.9, rough: 1, breath: 0.7, grit: 4, rise: 0.4 }, [[1, 1, 1], [1.5, 0.8, 0.5]]), 0.9], [squelch(r, 0.4, 2.4), 0.5, 0.1]) },
  attack: { loud: -15, takes: 3, make: (r) => mix([chorus(r, { dur: 0.8, pitch: [[0, 98], [0.2, 112], [1, 48]], mouth: 'xao', tract: 1.8, rough: 1, breath: 0.6, grit: 5 }, [[1, 1, 1], [1.5, 0.8, 0.6], [0.5, 1.3, 0.8]]), 1], [squelch(r, 0.3, 2.4), 0.5]) },
  pain: { loud: -23, takes: 3, make: (r) => mix([throat(r, { dur: 0.34, pitch: [[0, 92], [1, 54]], mouth: 'ao', tract: 1.9, rough: 1, breath: 0.5, grit: 4 }), 0.8], [flesh(r, 1.5), 0.7]) },
  die: {
    loud: -10, takes: 1,
    make: (r) => {
      const out = giant(r, (q, k) => throat(q, { dur: 3.2, pitch: [[0, 104], [0.1, 124], [0.5, 70], [1, 22]].map(([x, hz]) => [x, hz * [1, 1.49, 0.5, 2.2][k]]), mouth: 'xaoau', tract: [1.9, 1.5, 2.5, 1.1][k], rough: 1, breath: 0.7, grit: 5, release: 0.6 }), 4, 3.6);
      for (const side of out) {
        put(side, squelch(r, 0.6, 3), 0.7, 0.7);
        put(side, squelch(r, 0.5, 3), 1.3, 0.7);
        fell(side, r, 2.1, 3, 'bone');
      }
      return out;
    },
  },
};

const specterVoice = (dur: number, pitch: [number, number][], mouth: string) => ({ dur, pitch, mouth, tract: 1.1, rough: 0.5, breath: 0.9, grit: 3, vibrato: [6, 0.035] as [number, number], release: 0.5 });
const abomspecter: Partial<Record<Act, Cry>> = {
  alert: { loud: -13, takes: 1, make: (r) => giant(r, (q, k) => throat(q, { ...specterVoice(2.4, [[0, 190], [0.3, 560], [1, 210]], 'uaxiu'), tract: [1.1, 0.9, 1.7][k] }), 3, 2.6) },
  windup: { loud: -21, takes: 2, make: (r) => backwards(mix([breathe(r, 0.6, 'iaou', 1.3, 0.05), 1], [throat(r, { ...specterVoice(0.6, [[0, 420], [1, 130]], 'iau'), rise: 0.03 }), 0.9])) },
  attack: { loud: -17, takes: 3, make: (r) => mix([throat(r, specterVoice(0.8, [[0, 340], [0.15, 480], [1, 160]], 'xau')), 0.7], [whoosh(r, 0.6, 1400, 300, 0.08, 1.2), 0.9], [fall(tone(0.5, drop(210, 58, 0.06)), 0.4, 0.002), 0.9]) },
  pain: { loud: -24, takes: 3, make: (r) => mix([throat(r, specterVoice(0.34, [[0, 520], [1, 300]], 'iau')), 0.8], [breathe(r, 0.34, 'iau', 1.2, 0.1), 0.6]) },
  die: { loud: -12, takes: 1, make: (r) => giant(r, (q, k) => throat(q, { ...specterVoice(2.6, [[0, 700], [0.15, 820], [1, 90]], 'xiaou'), tract: [1.1, 0.9, 1.7][k] }), 3, 2.8) },
};
const abomknight: Partial<Record<Act, Cry>> = {
  alert: { loud: -12, takes: 1, make: (r) => mix([helmet(chorus(r, { dur: 1.9, pitch: [[0, 58], [0.3, 104], [1, 48]], mouth: 'roaxo', tract: 1.6, rough: 0.95, breath: 0.5, grit: 5 }, [[1, 1, 1], [1.5, 0.85, 0.6], [0.5, 1.3, 0.9]]), 2), 1], [rattle(r, 0.8), 0.2, 0.2]) },
  windup: { loud: -19, takes: 2, make: (r) => mix([helmet(throat(r, { dur: 0.46, pitch: [[0, 56], [1, 96]], mouth: 'mro', tract: 1.6, rough: 0.9, breath: 0.6, grit: 4, rise: 0.5 }), 2), 1], [rattle(r, 0.3), 0.4]) },
  attack: { loud: -15, takes: 3, make: (r) => mix([blade(r, 1.9), 1], [helmet(throat(r, { dur: 0.5, pitch: [[0, 118], [1, 58]], mouth: 'xao', tract: 1.6, rough: 0.95, breath: 0.6, grit: 5 }), 2), 0.7]) },
  pain: { loud: -22, takes: 3, make: (r) => mix([helmet(throat(r, { dur: 0.3, pitch: [[0, 104], [1, 62]], mouth: 'ao', tract: 1.6, rough: 0.9, breath: 0.5, grit: 4 }), 2), 0.7], [knock(r, 'plate', 1.6), 0.6]) },
  die: {
    loud: -10, takes: 1,
    make: (r) => {
      const out = giant(r, (q, k) => helmet(throat(q, { dur: 2.8, pitch: [[0, 120], [0.12, 134], [0.6, 70], [1, 24]].map(([x, hz]) => [x, hz * [1, 1.5, 0.5][k]]), mouth: 'xaoau', tract: [1.6, 1.3, 2.2][k], rough: 1, breath: 0.6, grit: 5, release: 0.6 }), 2), 3, 3.6);
      for (const side of out) {
        debris(side, r, 'plate', { at: 1.7, dur: 1.4, count: 16, size: [0.8, 2.4], g: 0.5 });
        fell(side, r, 1.7, 3, 'plate');
      }
      return out;
    },
  },
};

/** Mãe das Marés: baleia por baixo, mulheres afogadas por cima */
const whale = (r: Rng, dur: number, pts: [number, number][]): Sig => {
  const v = throat(r, { dur, pitch: pts, mouth: 'uouau', tract: 2.4, rough: 0.35, breath: 0.25, grit: 2.4, vibrato: [3.4, 0.02], rise: 0.25, release: 0.5 });
  return put(v, warp(new Float32Array(v), 2.02), 0, 0.25);
};
const tidemother: Partial<Record<Act, Cry>> = {
  alert: {
    loud: -12, takes: 2,
    make: (r) => {
      const out = giant(r, (q, k) => (k ? throat(q, { dur: 2.5, pitch: [[0, 330], [0.3, 494], [0.7, 440], [1, 247]].map(([x, hz]) => [x, hz * [1, 1, 1.189][k]]), mouth: 'uaxau', tract: 0.95, rough: 0.4, breath: 0.5, grit: 3, vibrato: [5.4, 0.03], rise: 0.2 }) : whale(q, 2.6, [[0, 62], [0.3, 148], [0.6, 108], [1, 52]])), 3, 2.8);
      place(out, bass(2.5, 52, 30), 0, 0.5);
      for (const side of out) bubbles(side, r, { at: 0.1, dur: 2.2, count: 40, mm: [2, 13], g: 0.07 });
      return out;
    },
  },
  windup: { loud: -19, takes: 2, make: (r) => mix([whale(r, 0.8, [[0, 60], [1, 138]]), 1], [bubblesOf(r, 0.7), 0.3]) },
  attack: { loud: -16, takes: 3, make: (r) => mix([whale(r, 0.9, [[0, 170], [0.2, 190], [1, 66]]), 0.8], [throat(r, { dur: 0.8, pitch: [[0, 520], [0.2, 640], [1, 300]], mouth: 'xau', tract: 0.95, rough: 0.6, breath: 0.6, grit: 3.4 }), 0.7]) },
  pain: { loud: -23, takes: 3, make: (r) => mix([whale(r, 0.42, [[0, 152], [1, 88]]), 0.9], [squelch(r, 0.24, 2), 0.6]) },
  die: {
    loud: -10, takes: 1,
    make: (r) => {
      const out = giant(r, (q, k) => (k ? throat(q, { dur: 3.3, pitch: [[0, 620], [0.12, 780], [0.5, 440], [1, 110]].map(([x, hz]) => [x, hz * [1, 1, 1.26][k]]), mouth: 'xaou', tract: 0.95, rough: 0.6, breath: 0.6, grit: 3.4, vibrato: [5.4, 0.04], release: 0.7 }) : whale(q, 3.4, [[0, 190], [0.1, 210], [0.5, 96], [1, 30]])), 3, 3.7);
      for (const side of out) put(side, unit(splash(r, 1.6, 2.2)), 1.7, 0.35);
      return out;
    },
  },
};
const bride = (dur: number, pitch: [number, number][], mouth: string) => ({ dur, pitch, mouth, tract: 0.9, rough: 0.3, breath: 0.55, grit: 2.6, vibrato: [5.6, 0.035] as [number, number], release: 0.5 });
const tidelament: Partial<Record<Act, Cry>> = {
  alert: { loud: -13, takes: 1, make: (r) => giant(r, (q, k) => throat(q, { ...bride(2.6, [[0, 330], [0.3, 660], [0.6, 588], [1, 294]].map(([x, hz]) => [x, hz * [1, 1.189, 0.5][k]]), 'uaxau'), tract: [0.9, 0.85, 1.3][k] }), 3, 2.8) },
  windup: { loud: -21, takes: 2, make: (r) => mix([backwards(breathe(r, 0.6, 'aei', 0.9, 0.05)), 1], [throat(r, { ...bride(0.6, [[0, 294], [1, 494]], 'mua'), rise: 0.5 }), 0.5]) },
  attack: { loud: -15, takes: 3, make: (r) => chorus(r, { ...bride(1, [[0, 660], [0.12, 988], [1, 440]], 'axxa'), rough: 0.5, grit: 3.6, rise: 0.05 }, [[1, 1, 1], [1.189, 0.95, 0.7], [0.5, 1.2, 0.6]]) },
  pain: { loud: -24, takes: 3, make: (r) => throat(r, bride(0.36, [[0, 740], [1, 494]], 'xau')) },
  die: { loud: -12, takes: 1, make: (r) => giant(r, (q, k) => throat(q, { ...bride(2.8, [[0, 880], [0.12, 1108], [0.5, 587], [1, 146]].map(([x, hz]) => [x, hz * [1, 0.75, 0.5][k]]), 'xaou'), tract: [0.9, 1, 1.3][k] }), 3, 3) },
};
const tidecarapace: Partial<Record<Act, Cry>> = {
  alert: {
    loud: -12, takes: 1,
    make: (r) => {
      const s = silence(3);
      put(s, chorus(r, { dur: 1.7, pitch: [[0, 58], [0.3, 92], [1, 44]], mouth: 'roau', tract: 2, rough: 1, breath: 0.8, grit: 4.6 }, [[1, 1, 1], [1.5, 0.8, 0.6]]), 0, 0.9);
      for (const [at, g] of [[0.15, 1], [0.75, 0.7]]) put(s, warp(bronze(r), 0.56), at, 0.6 * g);
      for (let i = 0; i < 6; i++) put(s, snap(r, 'coral', 1.8), 0.9 + i * 0.09, 0.3);
      return s;
    },
  },
  windup: { loud: -19, takes: 2, make: (r) => mix([warp(env(ring(noise(r, 0.4), 0.7, [[196, 0.6, 1], [402, 0.4, 0.7], [811, 0.3, 0.5]]), [0, 0.02], [0.35, 1], [0.7, 0.02]), 0.7), 0.012], [throat(r, { dur: 0.5, pitch: [[0, 48], [1, 84]], mouth: 'uro', tract: 2, rough: 1, breath: 0.8, grit: 4, rise: 0.5 }), 0.8]) },
  attack: { loud: -14, takes: 3, make: (r) => mix([snap(r, 'coral', 4), 1], [warp(bronze(r), 0.62), 0.4], [unit(splash(r, 0.6, 1.2)), 0.4, 0.01]) },
  pain: { loud: -22, takes: 3, make: (r) => mix([snap(r, 'coral', 1.8), 0.7], [throat(r, { dur: 0.3, pitch: [[0, 100], [1, 60]], mouth: 'ao', tract: 1.9, rough: 1, breath: 0.8, grit: 4 }), 0.6]) },
  die: {
    loud: -10, takes: 1,
    make: (r) => {
      const out = giant(r, (q, k) => throat(q, { dur: 2.8, pitch: [[0, 116], [0.12, 128], [0.6, 66], [1, 24]].map(([x, hz]) => [x, hz * [1, 1.5, 0.5][k]]), mouth: 'xaou', tract: [2, 1.5, 2.6][k], rough: 1, breath: 0.8, grit: 4.6, release: 0.6 }), 3, 4.2);
      for (const side of out) {
        debris(side, r, 'coral', { at: 1.2, dur: 1.8, count: 60, size: [0.8, 3], g: 0.4 });
        put(side, warp(bronze(r), 0.5), 1.9, 0.9);
        put(side, warp(bronze(r), 0.5), 2.5, 0.45);
        fell(side, r, 1.9, 3);
      }
      return out;
    },
  },
};

export const BEASTS: Record<string, Partial<Record<Act, Cry>>> = {
  larva, ghoul, spitter, carcass, brute, fallen, wraith,
  gunner: soldier(1, 0),
  sentry: soldier(1.12, 1),
  herald: soldier(1.35, 1.6),
  drowned, crab, jelly: jellyfish, eel, barnacle, banshee, angler,
  abomination, abomspecter, abomknight, tidemother, tidelament, tidecarapace,
};

/** Passo pesado de bicho grande */
export function stomp(r: Rng, weight: number): Sig {
  const s = silence(0.5);
  const w = weight ** 0.4;
  put(s, level(fall(tone(0.4, drop(140 / w, 52 / w, 0.024)), 0.2 * w, 0.0015), 0.42));
  put(s, level(fall(bp(noise(r, 0.24), (t) => (240 + 520 * Math.exp(-t / 0.012)) / w ** 0.5, 0.6), 0.12 * w, 0.0008), 0.46));
  put(s, level(knock(r, 'block', 1.1 * w), 0.3), 0.002);
  debris(s, r, 'stone', { at: 0.01, dur: 0.26, count: 9, size: [0.6, 1.6], g: 0.5 });
  return drive(s, 1.3);
}