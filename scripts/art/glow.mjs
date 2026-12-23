// Pincéis dos projéteis e das explosões: quadros com energia (campo de força → cores de calor), vidro/água (escultura
// translúcida) e sólidos (escultura comum), que se sobrepõem num quadro só. Um quadro é { w, h, px, nor }, como em atlas.mjs.
import { HEAT } from '../../src/art/heat.ts';
import { toFrame } from './atlas.mjs';
import { develop, mixLab } from './develop.mjs';
import { model, noise3, render, rotM } from './sculpt.mjs';

/** Cores de calor: do mais quente para o mais frio, [a partir de que força, cor, opacidade] */
export { HEAT };

const blank = (w, h) => ({ w, h, ox: w / 2, oy: h / 2, px: new Uint32Array(w * h), nor: new Uint32Array(w * h) });
const argb = (c, a = 1) => ((Math.round(Math.max(0, Math.min(1, a)) * 255) << 24) | c) >>> 0;

/** Quadro w×h pintado ponto a ponto: fn(x, y) no centro do pixel devolve [cor, opacidade] ou null */
export function plot(w, h, fn) {
  const out = blank(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = fn(x + 0.5, y + 0.5);
      if (p && p[1] !== 0) out.px[y * w + x] = argb(p[0], p[1]);
    }
  return out;
}

/** Força (0 a 1 ou mais) → cor de calor */
export function burn(v, heat) {
  for (const [from, color, alpha = 1] of heat) if (v >= from) return [color, alpha];
  return null;
}

/**
 * Energia num quadro quadrado: field(u, v) com a origem no meio e u apontando para `ang` (graus); v cresce para baixo
 * quando se atira para a direita.
 */
export function energy(size, ang, heat, field) {
  const a = (ang * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return plot(size, size, (x, y) => {
    const [dx, dy] = [x - size / 2, y - size / 2];
    return burn(field(dx * c + dy * s, dy * c - dx * s, dx, dy), heat);
  });
}

/** Põe `top` por cima de `under` (mesmo tamanho) */
export function over(under, ...tops) {
  const out = { ...under, px: under.px.slice(), nor: under.nor.slice() };
  for (const top of tops)
    for (let i = 0; i < out.px.length; i++) {
      const a = (top.px[i] >>> 24) / 255;
      if (!a) continue;
      const below = out.px[i];
      const b = (below >>> 24) / 255;
      const sum = a + b * (1 - a);
      const ch = (k) => Math.round((((top.px[i] >> k) & 255) * a + ((below >> k) & 255) * b * (1 - a)) / sum);
      out.px[i] = argb((ch(16) << 16) | (ch(8) << 8) | ch(0), sum);
      out.nor[i] = top.nor[i] || out.nor[i];
    }
  return out;
}

/** Escultura no meio de um quadro quadrado; build(m) desenha em volta da origem, com x para a frente do tiro */
function sculpt(size, ang, build, { roll = 0, yaw = 0, ss = 3 } = {}) {
  const m = model();
  m.push(rotM(roll, yaw, ang), [size / 2, size / 2, 0]);
  build(m);
  m.pop();
  return render(m, size, size, { ss, aoDist: 2, shadowLen: 6 });
}

/** Peça sólida revelada como o resto do jogo */
export function solid(size, ang, mats, build, opts = {}) {
  const buf = sculpt(size, ang, build, opts);
  const style = { rim: { dir: [-0.6, -0.7], k: 0.3 }, inner: 1.2, ...opts.style };
  return toFrame({ ...develop(buf, mats, style), w: size, h: size, ox: size / 2, oy: size / 2 });
}

/**
 * Peça de água, gelo ou vidro: miolo quase transparente, borda acesa e um brilho onde a luz bate.
 * look = { core, edge, shine, fill (opacidade do miolo), line (opacidade da borda) }
 */
export function glass(size, ang, look, build, opts = {}) {
  const { core, edge, shine = 0xffffff, fill = 0.45, line = 1, steps = 5 } = look;
  const { px, key } = sculpt(size, ang, build, opts);
  const half = [key[0], key[1], key[2] + 1];
  const hl = Math.hypot(...half);
  return plot(size, size, (x, y) => {
    const p = px[Math.floor(y)][Math.floor(x)];
    if (!p) return null;
    const [nx, ny, nz] = p.n;
    const spec = (nx * half[0] + ny * half[1] + nz * half[2]) / hl;
    if (spec > 0.965) return [shine, 1];
    // Quanto mais de lado a superfície, mais acesa e opaca; embaixo a luz atravessa e clareia de novo
    let f = (1 - nz) ** 1.3 + Math.max(0, ny) * 0.22;
    const near = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].some(([dx, dy]) => !px[Math.floor(y) + dy]?.[Math.floor(x) + dx]);
    if (near) f = Math.max(f, 0.9);
    f = Math.round(Math.min(1, f) * steps) / steps;
    return [mixLab(core, edge, f), fill + (line - fill) * f];
  });
}

// ---------- campos de força ----------
/** 1 no eixo do segmento a→b, caindo até 0 na distância r (ra na ponta a, rb na ponta b) */
export function beam(u, v, [ax, ay], [bx, by], ra, rb = ra) {
  const [ex, ey] = [bx - ax, by - ay];
  const t = Math.max(0, Math.min(1, ((u - ax) * ex + (v - ay) * ey) / (ex * ex + ey * ey || 1)));
  const r = ra + (rb - ra) * t;
  return r <= 0 ? 0 : Math.max(0, 1 - Math.hypot(u - ax - ex * t, v - ay - ey * t) / r);
}
/** Disco: 1 no centro, 0 em r */
export const disc = (u, v, r) => Math.max(0, 1 - Math.hypot(u, v) / r);
/** Anel de raio (rx, ry) e meia espessura e */
export function hoop(u, v, rx, ry, e) {
  const q = Math.hypot(u / rx, v / ry);
  // distância aproximada até a elipse
  const g = Math.hypot(u / (rx * rx), v / (ry * ry)) || 1e-6;
  return Math.max(0, 1 - Math.abs((q * (q - 1)) / g) / e);
}
/** Ruído de -1 a 1 */
export const wobble = (x, y, z) => noise3(x + 11.3, y + 5.7, z + 2.9) * 2 - 1;
export const TAU = Math.PI * 2;
