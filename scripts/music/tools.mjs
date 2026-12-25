// As ferramentas de som do jogo (src/audio/dsp.ts e matter.ts) abertas no Node, na taxa em que a música é gravada, e o que
// falta nelas: realces de faixa e as versões prontas de uma nota.
import { registerHooks } from 'node:module';

// Os arquivos do jogo se importam sem a extensão
registerHooks({
  resolve(name, context, next) {
    try {
      return next(name, context);
    } catch (e) {
      if (name.startsWith('.')) return next(`${name}.ts`, context);
      throw e;
    }
  },
});
export const D = await import('../../src/audio/dsp.ts');
export const M = await import('../../src/audio/matter.ts');

/** Amostras por segundo: a mesma do jogo (audio/baker.ts) */
export const RATE = 48000;
D.setRate(RATE);
export const { TAU } = D;

function biquad(s, b0, b1, b2, a0, a1, a2) {
  b0 /= a0;
  b1 /= a0;
  b2 /= a0;
  a1 /= a0;
  a2 /= a0;
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let i = 0; i < s.length; i++) {
    const x = s[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    s[i] = y;
  }
  return s;
}
/** Realça (ou corta) `dB` em volta de `f` */
export function peak(s, f, q, dB) {
  const A = 10 ** (dB / 40);
  const w = (TAU * f) / RATE;
  const al = Math.sin(w) / (2 * q);
  const c = Math.cos(w);
  return biquad(s, 1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A);
}
/** Sobe (ou desce) `dB` de `f` para cima */
export function high(s, f, dB) {
  const A = 10 ** (dB / 40);
  const w = (TAU * f) / RATE;
  const c = Math.cos(w);
  const k = 2 * Math.sqrt(A) * (Math.sin(w) / 2) * Math.SQRT2;
  const [p, m] = [A + 1, A - 1];
  return biquad(s, A * (p + m * c + k), -2 * A * (m + p * c), A * (p + m * c - k), p - m * c + k, 2 * (m - p * c), p - m * c - k);
}

const ready = new Map();
/** Cada trecho começa sem nenhuma nota pronta: assim ele sai igual em qualquer ordem de gravação */
export const forget = () => ready.clear();
/** Até `most` versões da mesma nota, sorteadas: a orquestra repete muito, e refazer cada uma custaria caro */
export function takes(r, key, most, make) {
  let list = ready.get(key);
  if (!list) ready.set(key, (list = []));
  if (list.length >= most) return r.pick(list);
  const s = make();
  list.push(s);
  return s;
}
/** Sorteio em volta do zero, quase sempre perto dele */
export const gauss = (r) => (r.next() + r.next() + r.next() - 1.5) / 0.87;
