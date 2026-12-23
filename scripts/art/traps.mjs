// Armadilhas: espinhos bem destacados do cenário (pedido do usuário): fio claro, contorno preto, fundo escuro e sangue
// vivo. Cada peça tem um tile de 32×32 e emenda com a vizinha; o jogo sorteia a variação (src/systems/Level.ts).
import { toFrame } from './atlas.mjs';
import { develop, mat } from './develop.mjs';
import { model, render } from './sculpt.mjs';

const T = 32;
const rnd = (a, b, s) => {
  const n = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453;
  return n - Math.floor(n);
};
const range = (n) => Array.from({ length: n }, (_, i) => i);

/** Ferro forjado e afiado, sobre uma chapa rebitada; sangue escorrido dos últimos que caíram */
const FERRO = {
  mats: {
    fio: mat(0xb4c0cc, { spec: 0.5, gloss: 16, bias: -0.06, gain: 1.9, hard: true, light: 0xfff4e0 }),
    aco: mat(0x78848f, { spec: 0.45, gloss: 16, bias: -0.06, gain: 1.9, hard: true }),
    fundo: mat(0x464c56, { spec: 0.2, bias: -0.06, gain: 1.5 }),
    chapa: mat(0x3a3230, { spec: 0.35, bias: -0.04, hard: true }),
    rebite: mat(0xb88c5a, { spec: 0.6 }),
    sangue: mat(0xa80e1a, { spec: 0.7, gloss: 24, bias: -0.04, gain: 1.4, light: 0xe86a60, warm: 0.1 }),
  },
  build(m, v) {
    // Fileira de trás, mais baixa e escura: dá fundo para a da frente
    for (const k of range(4)) {
      const x = 8 * k + (rnd(k, v, 1) - 0.5) * 2;
      const h = 14 + rnd(k, v, 2) * 5;
      m.part('fundo', {}, (g) => g.cone([x, T, -4], [x + (rnd(k, v, 3) - 0.5) * 3, T - h, -4], 2.6, 0.3));
    }
    for (const k of range(4)) {
      const x = 4 + 8 * k + (rnd(k, v, 4) - 0.5) * 1.6;
      const h = 22.5 + rnd(k, v, 5) * 6;
      const lean = (rnd(k, v, 6) - 0.5) * 3;
      const bloody = rnd(k, v, 7) < 0.42;
      const from = T - h * (0.72 + 0.16 * rnd(k, v, 8));
      const paint = ([px, py]) => {
        if (bloody && py > from - 1 && py < from + 6 + Math.sin(px * 1.9 + k) * 3.4) return 'sangue';
        return py < T - h * 0.5 ? 'fio' : null;
      };
      m.part('aco', { paint }, (g) => g.cone([x, T, 0], [x + lean, T - h, 0], 3.5, 0.25));
    }
    m.part('chapa', {}, (g) => g.box([T / 2, T, 3], [T, 3.4, 3], 0.6));
    for (const k of range(4)) m.part('rebite', {}, (g) => g.ball([8 * k + 0.2, T - 1.6, 6], [1.2, 1.2, 1]));
  },
};

/** Cidade afogada: ouriços de espinhos de osso com a ponta de coral em brasa */
const CORAL = {
  mats: {
    osso: mat(0xc4b896, { spec: 0.3, gloss: 16, bias: -0.05, gain: 1.9 }),
    ponta: mat(0xf0502e, { spec: 0.4, gloss: 16, bias: 0, gain: 1.6, warm: 0.3 }),
    fundo: mat(0x5e5254, { bias: -0.06, gain: 1.4 }),
    casca: mat(0x2c1c2c, { spec: 0.5, bias: -0.04 }),
    craca: mat(0xc8bca8, { spec: 0.2 }),
  },
  build(m, v) {
    for (const k of range(6)) {
      const x = 2.6 + 5.4 * k;
      const a = (rnd(k, v, 11) - 0.5) * 9;
      const h = 13 + rnd(k, v, 12) * 5;
      m.part('fundo', {}, (g) => g.cone([x, T, -4], [x + a, T - h, -4], 1.7, 0.3));
    }
    for (const k of range(5)) {
      const x = 3.2 + 6.4 * k + (rnd(k, v, 13) - 0.5) * 1.6;
      const h = 21 + rnd(k, v, 14) * 7.5;
      const a = (rnd(k, v, 15) - 0.5) * 9;
      m.part('osso', { paint: ([, py]) => (py < T - h * 0.68 ? 'ponta' : null) }, (g) => g.cone([x, T, 0], [x + a, T - h, 0], 2.5, 0.3));
    }
    m.part('casca', { k: 1.4, bump: [0.7, 0.4] }, (g) => {
      for (const k of range(4)) g.ball([8 * k + 3, T + 1, 2], [6, 5 + rnd(k, v, 16) * 1.6, 4]);
      g.box([T / 2, T + 1, 1], [T, 2.6, 3], 0.6);
    });
    for (const k of range(2)) m.part('craca', {}, (g) => g.cone([5 + 17 * k + rnd(k, v, 17) * 6, T - 1.4, 5], [5 + 17 * k + rnd(k, v, 17) * 6, T - 3.4, 6], 1.8, 1));
  },
};

export const SPIKE_VARIANTS = 4;
/** Folha dos espinhos: as variações de ferro (Ato 1) e depois as de coral (Ato 2) */
export function spikeFrames() {
  return [FERRO, CORAL].flatMap(({ mats, build }) =>
    range(SPIKE_VARIANTS).map((v) => {
      const m = model();
      build(m, v);
      const look = develop(render(m, T, T, { ss: 3, aoDist: 3, shadowLen: 10 }), mats, { rim: { dir: [-0.8, -0.4], k: 0.45 }, inner: 1.2 });
      return toFrame({ ...look, w: T, h: T, ox: 0, oy: T });
    }),
  );
}
