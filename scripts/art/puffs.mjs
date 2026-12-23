// Baforadas: bolas de fogo, energia, água, ácido e fumaça que se abrem, esfriam e se desmancham. O jogo monta cada
// explosão com várias delas, de tamanhos diferentes (src/systems/Blasts.ts). Aqui sai uma folha por matéria.
import { wobble } from './glow.mjs';

/** Tamanhos: raio, lado do quadro, quadros, bolas por baforada e quantos desenhos diferentes (`only`: só estas matérias) */
export const PUFF_SIZES = {
  x: { r: 62, size: 168, frames: 14, balls: 30, variants: 1, only: ['arc', 'tide'] },
  g: { r: 33, size: 88, frames: 14, balls: 11, variants: 2 },
  m: { r: 18, size: 50, frames: 12, balls: 8, variants: 3 },
  p: { r: 8.5, size: 26, frames: 10, balls: 5, variants: 3 },
};
/** Cores do mais quente ao mais frio; `rest` = o que sobra depois de esfriar, da sombra à luz */
const MATTER = {
  fire: { heat: [0xfffbe6, 0xffec94, 0xffc648, 0xf78a22, 0xca481a, 0x7e2814], rest: [0x191315, 0x292021, 0x3c302e, 0x51433e, 0x68574f], alpha: 1 },
  arc: { heat: [0xffffff, 0xd8fbff, 0x90f2ff, 0x4accf8, 0x2a8ce2, 0x2452ac], rest: [0x10183c, 0x162250, 0x1d2e68, 0x263c82, 0x30509c], alpha: 0.72 },
  tide: { heat: [0xffffff, 0xeafffb, 0xb4f4ea, 0x68dace, 0x2eb0a6, 0x1c7880], rest: [0x0f3844, 0x144a58, 0x1a5e6a, 0x26787e, 0x3a9694], alpha: 0.7 },
  acid: { heat: [0xfcffdc, 0xe8fa92, 0xc2ec56, 0x90cc30, 0x5c961e, 0x366c18], rest: [0x162412, 0x1f3417, 0x2c481e, 0x3a5c26, 0x4c7232], alpha: 0.85 },
  hex: { heat: [0xfff6ff, 0xf0dcff, 0xd0a6ff, 0xa46cf6, 0x743ccc, 0x46228e], rest: [0x160c2c, 0x20123e, 0x2c1a54, 0x3a246c, 0x4c3286], alpha: 0.8 },
  smoke: { heat: null, rest: [0x282226, 0x3e373b, 0x585052, 0x766b69, 0x968a82], alpha: 0.86 },
  dust: { heat: null, rest: [0x4c443e, 0x62584f, 0x7c7164, 0x978b7b, 0xb4a894], alpha: 0.85 },
};
export const mattersOf = (kind) => PUFF_SIZES[kind].only ?? Object.keys(MATTER);

/** Sorteio repetível */
const dice = (seed) => {
  let s = (seed * 2654435761) >>> 0;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0) / 4294967296);
};
const LIGHT = [-0.36, -0.8, 0.48];
const { cos, sin, hypot, sqrt, max, min, floor, PI } = Math;

/** Um quadro: calor e luz de cada pixel (null = vazio) */
function cloud({ r: R, size, frames, balls }, seed, f) {
  const rnd = dice(seed + 1);
  const t = f / (frames - 1);
  const open = 1 - (1 - t) ** 2.6;
  const fade = max(0, (t - 0.5) / 0.5);
  const list = Array.from({ length: balls }, (_, i) => {
    const a = (i / (balls - 1)) * PI * 2 * 1.618 + rnd() * 0.7;
    const far = i ? 0.45 + 0.55 * rnd() : 0;
    const [big, cold, deep, late] = [rnd(), rnd(), rnd(), rnd()];
    const d = R * 0.66 * far * (0.35 + 0.65 * open);
    const grow = min(1, 0.5 + t * 4.5) * (1 - fade * (0.35 + 0.4 * late));
    return {
      x: cos(a) * d,
      y: sin(a) * d * 0.92 - R * 0.34 * t * t * (0.6 + deep),
      z: (deep - 0.5) * R * 0.5,
      r: R * (i ? 0.3 + 0.16 * big : 0.5) * grow,
      heat: 1.16 - 1.22 * t ** 0.75 - 0.24 * cold * min(1, t * 6) + (i ? 0 : 0.1),
    };
  });
  const out = Array(size * size).fill(null);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [px, py] = [x + 0.5 - size / 2, y + 0.5 - size / 2];
      let best = null;
      for (const b of list) {
        const [dx, dy] = [px - b.x, py - b.y];
        const d = hypot(dx, dy);
        const a = 1 + 0.17 * wobble((dx / (d || 1)) * 1.7 + b.z, (dy / (d || 1)) * 1.7 + seed, t * 1.4);
        const r = b.r * a;
        if (d >= r) continue;
        const h = sqrt(r * r - d * d);
        if (best && best.z >= b.z + h) continue;
        best = { z: b.z + h, n: [dx / r, dy / r, h / r], heat: b.heat };
      }
      if (!best) continue;
      // Desmancha em buracos
      if (fade && wobble(px * 0.19 + seed * 3, py * 0.19 - t * 2, best.z * 0.12) * 0.5 + 0.5 < fade * 1.12 - 0.14) continue;
      const [nx, ny, nz] = best.n;
      const lit = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
      const grain = wobble(px * 0.2 + seed, py * 0.2 + t * 3, best.z * 0.2);
      out[y * size + x] = { v: best.heat - 0.42 * (1 - nz) ** 1.4 + 0.1 * lit + 0.13 * grain, lit: lit + 0.22 * grain };
    }
  return out;
}

const paint = ({ heat, rest, alpha }, p, t) => {
  const step = heat ? floor((0.96 - p.v) / 0.135) : 9;
  if (step < 6) return (0xff000000 | heat[max(0, step)]) >>> 0;
  const tone = max(0, min(4, floor((p.lit + 0.42) * 3.6)));
  return ((Math.round(255 * alpha * (t > 0.75 ? 0.82 : 1)) << 24) | rest[tone]) >>> 0;
};

/** Folhas de todas as matérias: { matéria: { tamanho+variante: [quadros] } } */
export function puffs(kind) {
  const spec = PUFF_SIZES[kind];
  return Array.from({ length: spec.variants }, (_, v) => {
    const clouds = Array.from({ length: spec.frames }, (_, f) => cloud(spec, v * 7 + kind.charCodeAt(0), f));
    return Object.fromEntries(
      mattersOf(kind).map((matter) => [
        matter,
        clouds.map((c, f) => ({
          w: spec.size,
          h: spec.size,
          ox: spec.size / 2,
          oy: spec.size / 2,
          px: Uint32Array.from(c, (p) => (p ? paint(MATTER[matter], p, f / (spec.frames - 1)) : 0)),
          nor: new Uint32Array(spec.size * spec.size),
        })),
      ]),
    );
  });
}
