// A passagem de uma fase para a outra: a tela que queima ou alaga, a medalha, o lacre e a luz que corre pela corrente.

import {
  bp,
  brown,
  drift,
  drop,
  env,
  fall,
  hp,
  lp,
  noise,
  pink,
  place,
  put,
  ring,
  shape,
  silence,
  slide,
  tap,
  tone,
  unit,
  wide,
  type Rng,
  type Stereo,
} from '../dsp';
import { bubbles, debris, flame, knock, splash, squelch, whoosh } from '../matter';
import { bell } from './world';

/** A tela pega fogo de um lado ao outro (1 s) e sobra o estalo das brasas */
export function burn(r: Rng): Stereo {
  const out = wide(2);
  for (const side of out) {
    put(side, env(unit(whoosh(r, 0.9, 240, 1500, 0.3, 0.8)), [0, 0], [0.16, 1], [0.9, 0]), 0, 0.8);
    put(side, env(unit(flame(r, 1.7, slide(420, 760, 0.8), 22)), [0, 0], [0.22, 1], [0.9, 0.55], [1.7, 0]), 0, 0.7);
    put(side, env(unit(bp(noise(r, 1), slide(700, 2600, 0.9), 0.8)), [0, 0], [0.3, 1], [1, 0]), 0, 0.4);
    put(side, env(lp(brown(r, 1.3), 150), [0, 0], [0.2, 1], [1.3, 0]), 0, 0.28);
    debris(side, r, 'wood', { at: 0.12, dur: 1.5, count: 40, size: [0.18, 0.5], g: 0.3, thin: 1.4 });
  }
  return out;
}
/** A água sobe e cobre a tela (1 s); depois, só bolhas */
export function flood(r: Rng): Stereo {
  const out = wide(2.4);
  for (const side of out) {
    put(side, env(unit(splash(r, 1.1, 1.8)), [0, 0.2], [0.18, 1], [1.1, 0]), 0, 0.8);
    put(side, env(unit(bp(pink(r, 1.5), slide(1500, 210, 1.1), 0.9)), [0, 0], [0.25, 1], [1, 0.5], [1.5, 0]), 0, 0.9);
    put(side, env(unit(bp(noise(r, 1.2), slide(2600, 520, 1), 0.7)), [0, 0], [0.2, 1], [1.2, 0]), 0, 0.5);
    put(side, env(lp(brown(r, 1.7), slide(240, 90, 1.2)), [0, 0], [0.5, 1], [1.7, 0]), 0, 0.34);
    bubbles(side, r, { at: 0.5, dur: 1.7, count: 46, mm: [2.4, 9], g: 0.16, thin: 1.7 });
  }
  return out;
}

/** A medalha cai no lugar: ferro na pedra e o canto do metal */
export function medal(r: Rng): Stereo {
  const out = wide(2.4);
  const s = silence(2.4);
  put(s, knock(r, 'plate', 2.4), 0, 0.9);
  put(s, knock(r, 'bar', 2), 0.004, 0.5);
  put(s, knock(r, 'block', 1.7), 0, 1);
  put(s, fall(tone(0.6, drop(120, 41, 0.04)), 0.42, 0.001), 0, 1.1);
  put(s, knock(r, 'plate', 1.9), 0.11, 0.24);
  put(s, bell(196, 2.2), 0.01, 0.3);
  place(out, unit(s));
  for (const side of out) debris(side, r, 'stone', { at: 0.01, dur: 0.6, count: 10, size: [0.5, 1.1], g: 0.08 });
  return out;
}
/** O lacre dos 100%: a cera cede, o sinete bate e o ouro responde */
export function seal(r: Rng): Stereo {
  const out = wide(2.6);
  const s = silence(2.6);
  put(s, squelch(r, 0.2, 0.7), 0, 0.5);
  put(s, knock(r, 'wood', 2.2), 0.01, 0.9);
  put(s, fall(tone(0.4, drop(150, 58, 0.03)), 0.26, 0.001), 0.01, 1);
  place(out, unit(s));
  for (const [i, hz] of [392, 523.3, 659.3, 784].entries()) place(out, bell(hz, 1.9), 0.16 + i * 0.09, 0.17, i * 0.4 - 0.6);
  return out;
}

/** A luz corre pela corrente (0,8 s) e a próxima medalha desperta */
export function links(r: Rng): Stereo {
  const out = wide(2.8);
  const run = 0.8;
  for (let t = 0; t < run; t += r.between(0.028, 0.05))
    place(out, knock(r, 'link', r.between(0.9, 1.5)), t, 0.16 * r.between(0.4, 1), (t / run) * 1.2 - 0.6);
  const breath = drift(r, 9);
  for (const [k, side] of out.entries()) {
    put(
      side,
      env(
        shape(bp(noise(r, run), slide(700, 3600, run), 6), (t) => 0.6 + 0.4 * breath(t)),
        [0, 0],
        [run * 0.9, 1],
        [run, 0],
      ),
      0,
      0.42,
    );
    put(
      side,
      ring(tap(0.5), 2, [
        [293.7, 1.7, 1],
        [294.9, 1.6, 0.8],
        [440, 1.4, 0.7],
        [587.3, 1.1, 0.6],
        [880 + k * 3, 0.8, 0.4],
        [1174, 0.5, 0.25],
      ]),
      run,
      0.34,
    );
    put(side, fall(tone(0.9, drop(110, 73.4, 0.05)), 0.8, 0.004), run, 0.5);
    put(side, fall(hp(noise(r, 0.5), 3000), 0.4, 0.002), run, 0.05);
  }
  return out;
}
