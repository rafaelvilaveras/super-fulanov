import Phaser from 'phaser';
import type { Heat } from '../art/heat';
import type { Decals } from './Decals';
import { STONE, type Fx } from './Fx';
import { SHOT_DEPTH } from './Lighting';

const { FloatBetween: between } = Phaser.Math;
const TAU = Math.PI * 2;
/** Clarão grande do estouro, para as cores que têm um */
const BIG_HIT: Partial<Record<Heat, string>> = { fire: 'bighit-fire', gold: 'bighit-fire', coral: 'bighit-fire', arc: 'bighit-arc', tide: 'bighit-tide' };
/** Explosões que queimam e arrancam pedra (as de água e ácido só respingam) */
const BURNS: Heat[] = ['fire', 'arc'];
/** De onde a explosão conta como grande ou enorme (raio em px) */
const BIG = 50;
const HUGE = 130;
/** Trama 4×4: enche de pontinhos em vez de transparência */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bayer = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];

/** Onda de choque: borda de ar quente que abre até o raio do dano e se desfaz em pontinhos */
export function shockRing(fx: Fx, x: number, y: number, r: number, heat: Heat, life: number, thick: number, force = 0.7) {
  // Falhas da borda em volta do círculo (64 setores)
  const seed = Math.random() * 9;
  const lumps = Array.from({ length: 65 }, (_, i) => 0.75 + 0.18 * Math.sin((i / 64) * TAU * 5 + seed) + 0.14 * Math.sin((i / 64) * TAU * 11 - seed * 2));
  const [cx, cy] = [Math.floor(x), Math.floor(y)];
  fx.pixels.paint('glow', life, (pen, k) => {
    const open = 1 - (1 - k) ** 2.4;
    const edge = r * (0.3 + 0.7 * open);
    const left = 1 - k * 0.9;
    const v = force * (1 - k * 0.55);
    pen.ring(cx, cy, edge - thick / 2, thick, (dx, dy, q) => {
      const dither = bayer(cx + dx, cy + dy);
      if (dither > q * q * left * 1.07) return 0;
      return dither < q * q * left * lumps[Math.round((Math.atan2(dy, dx) / TAU + 0.5) * 64)] ? v : 0;
    }, heat);
  });
}

/** Explosão do tamanho do dano (`r`), montada com baforadas, onda de choque, fagulhas, lascas, fumaça e fuligem. */
export function explode(fx: Fx, decals: Decals, x: number, y: number, r: number, heat: Heat) {
  if (heat === 'steel') return crumble(fx, x, y, r);
  const around = (d: number, a = Math.random() * TAU): [number, number, number] => [x + Math.cos(a) * d, y + Math.sin(a) * d * 0.92, a];
  /** Baforadas já postas: as próximas caem nos vazios entre elas */
  const taken: [number, number][] = [[x, y]];
  /** `count` baforadas entre `near` e `far` (frações do raio), as mais de fora por último, empurradas para fora */
  const heap = (size: 'x' | 'g' | 'm', count: number, near: number, far: number, delay: number, push: number) => {
    for (let i = 0; i < count; i++) {
      const spots = Array.from({ length: 7 }, () => around(r * between(near, far)));
      const free = ([px, py]: [number, number, number]) => Math.min(...taken.map(([tx, ty]) => Math.hypot(px - tx, py - ty)));
      const [px, py, a] = spots.reduce((best, s) => (free(s) > free(best) ? s : best));
      taken.push([px, py]);
      const d = Math.hypot(px - x, py - y) / r;
      fx.puff(size, heat, px, py, { delay: delay + (d - near) * 160 + between(0, 24), vx: Math.cos(a) * push, vy: Math.sin(a) * push - 8, speed: between(0.88, 1.12) });
    }
  };
  const loose = (count: number, near: number, far: number, delay: number, push: number) => {
    for (let i = 0; i < count; i++) {
      const [px, py, a] = around(r * between(near, far));
      fx.puff('p', heat, px, py, { delay: delay + between(0, 80), vx: Math.cos(a) * push, vy: Math.sin(a) * push });
    }
  };
  fx.play((r >= 24 && BIG_HIT[heat]) || `hit-${heat}`, x, y, { depth: SHOT_DEPTH + 0.3 });

  if (r < BIG) {
    fx.puff('m', heat, x, y, { speed: 1.25 });
    loose(3, 0.35, 0.65, 0, 34);
    shockRing(fx, x, y, r, heat, 150, r * 0.4);
    fx.sparks(x, y, heat, 8, { speed: [90, 240] });
    if (r >= 36) splash(fx, x, y, heat, 6);
    return;
  }

  // Miolo cheio, coroa colada nele e baforadas soltas até a borda do dano
  const huge = r >= HUGE;
  fx.puff(huge ? 'x' : 'g', heat, x, y);
  if (huge) {
    heap('x', 6, 0.3, 0.5, 0, 30);
    heap('g', 9, 0.6, 0.8, 100, 42);
    heap('m', 8, 0.78, 0.92, 130, 40);
    loose(14, 0.8, 1, 150, 46);
  } else {
    heap('g', 1, 0.2, 0.3, 30, 24);
    heap('m', 7, 0.26, 0.56, 14, 34);
    loose(7, 0.6, 0.94, 60, 44);
  }
  shockRing(fx, x, y, r, heat, huge ? 260 : 190, r * 0.3);
  if (huge) {
    // Clarão que enche o raio por um instante
    const [cx, cy] = [Math.floor(x), Math.floor(y)];
    fx.pixels.paint('glow', 120, (pen, k) => pen.disc(cx, cy, r * 0.9, (q, dx, dy) => (bayer(cx + dx, cy + dy) < (1 - k) * (1.1 - q) ? 0.55 - q * 0.3 - k * 0.2 : 0), heat));
  }
  fx.sparks(x, y, heat, huge ? 46 : 24, { speed: [150, huge ? 620 : 440], life: [220, huge ? 800 : 560] });
  for (let i = 0; i < (huge ? 30 : 10); i++) {
    const [px, py] = around(r * between(0.1, 0.7));
    fx.pixels.mote({ kind: 'mote', heat, x: px, y: py, vx: between(-26, 26), vy: between(-70, -16), life: between(500, 1300), size: Math.random() < 0.25 ? 2 : 1 });
  }
  splash(fx, x, y, heat, huge ? 16 : 10);
  if (!BURNS.includes(heat)) return;
  // Pedra arrancada, fumaça que sobe e a marca no cenário
  fx.chips(x, y, STONE, huge ? 18 : 9, { speed: [130, 380], size: [1, 3], spread: 1.9 });
  for (let i = 0; i < (huge ? 7 : 3); i++) {
    const [px, py] = around(r * between(0.05, 0.5));
    fx.puff(i % 3 ? 'm' : 'g', 'smoke', px, py - r * 0.12, { delay: between(190, 380), vx: between(-9, 9), vy: between(-40, -18), speed: 0.55, alpha: 0.75 });
  }
  for (let i = 0; i < (huge ? 5 : 1); i++) {
    const [px, py] = i ? around(r * 0.45, (i / 4) * TAU) : [x, y];
    decals.stamp('soot-g', px, py, 0xffffff, huge ? 0.8 : 0.9);
  }
}

/** Pedra que se espatifa no chão: só poeira e cacos, sem luz */
function crumble(fx: Fx, x: number, y: number, r: number) {
  fx.puff('m', 'dust', x, y - 4, { vy: -10 });
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1;
    fx.puff('p', 'dust', x + side * between(4, r * 0.6), y - between(0, 8), { vx: side * between(20, 70), vy: between(-26, -6), delay: i * 16 });
  }
  fx.chips(x, y - 3, STONE, 14, { speed: [90, 300], size: [1, 3], spread: 1.5 });
}

/** Água, tinta e ácido: bolhas ou pingos para todo lado */
function splash(fx: Fx, x: number, y: number, heat: Heat, count: number) {
  if (heat === 'tide' || heat === 'hex')
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const v = between(30, 130);
      fx.pixels.mote({ kind: 'bubble', heat, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, drag: 2.4, gravity: -70, size: between(1, 3), life: between(400, 1000) });
    }
  else if (heat === 'acid')
    for (let i = 0; i < count; i++) {
      const a = between(-Math.PI, 0);
      const v = between(70, 230);
      fx.pixels.mote({ kind: 'drop', colors: [0xd6f474, 0x5e9c1e], size: Phaser.Math.Between(1, 2), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity: 620, life: 1400 });
    }
}
