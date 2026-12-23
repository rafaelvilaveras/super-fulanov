// Peças do farol, em relevo: parede caiada, vigias de latão, janelas fundas, tanques de óleo, caldeira, o mecanismo que
// girava a lente, a lente e a vidraça em losangos da lanterna.
import { ironBeam } from './arcade.mjs';
import { arch, cornice, crack, ogive } from './architecture.mjs';
import { fbm, hash, noise, smooth } from './noise.mjs';
import { boiler, gauge, gear, pipe, valve } from './ironwork.mjs';

/** Latão velho: azinhavre onde a água escorre */
export const brass =
  (seed, limit = 0.62) =>
  (x, y) =>
    fbm(x, y * 0.7, 12, seed) > limit ? 'azinhavre' : 'latao';
const copper =
  (seed, limit = 0.6) =>
  (x, y) =>
    fbm(x * 1.3, y * 0.5, 15, seed) > limit ? 'azinhavre' : 'cobre';
/** Meia-cana: altura de um cilindro de raio 1 em `u` */
const round = (u) => Math.sqrt(Math.max(0, 1 - u * u));

/**
 * Cal por cima da pedra já pintada: lisa, com trincas e manchas de umidade; onde descascou (`keep` = quanto sobra, 0 a 1),
 * a pedra aparece com a beirada do reboco.
 */
export function limewash(R, x0, y0, x1, y1, { seed = 1, keep = 0.62, where = () => true } = {}) {
  R.area(x0, y0, x1, y1, (x, y) => {
    if (!where(x, y)) return;
    const gap = fbm(x, y * 0.8, 46, seed) * 0.72 + fbm(x, y, 10, seed + 1) * 0.28 - keep;
    if (gap > 0) return gap < 0.016 ? R.touch(x, y, { sink: 1, tone: -0.16 }) : undefined;
    const damp = smooth(0.52, 0.7, fbm(x * 1.5, y * 0.16, 22, seed + 4));
    const lip = smooth(-0.03, 0, gap);
    R.set(x, y, 3 + (fbm(x, y, 20, seed + 5) - 0.5) * 1.8 + (noise(x, y, 2, seed) - 0.5) * 0.4 + lip * 0.7, 'cal', lip * 0.05 - damp * 0.14);
  });
  // Trincas compridas, uma ou outra
  for (let cy = Math.floor(y0 / CRACKS); cy * CRACKS < y1; cy++)
    for (let cx = Math.floor(x0 / CRACKS); cx * CRACKS < x1; cx++) {
      if (hash(cx, cy, seed + 6) > 0.6) continue;
      const [x, y] = [(cx + hash(cx, cy, seed + 7)) * CRACKS, (cy + hash(cx, cy, seed + 8)) * CRACKS];
      if (x > x0 + 20 && x < x1 - 20 && y > y0 && y < y1 - 60 && where(x, y))
        crack(R, x, y, 30 + hash(cx, cy, seed + 9) * 60, seed + cx * 7 + cy, 1.3, cx % 2 ? 1 : -1);
    }
}
/** Uma trinca, no máximo, a cada quadrado deste tamanho (px) */
const CRACKS = 120;

/** Trincas do vidro: riscos que saem de um ponto; quanto falta (px) até o mais perto */
function shards(dx, dy, seed, n = 7) {
  let near = 99;
  const d = Math.hypot(dx, dy);
  for (let i = 0; i < n; i++) {
    const a = ((i + hash(i, 1, seed) * 0.8) / n) * Math.PI * 2 + (fbm(d, i * 9, 12, seed) - 0.5) * 0.7;
    const off = Math.abs(dy * Math.cos(a) - dx * Math.sin(a));
    if (dx * Math.cos(a) + dy * Math.sin(a) > 0 && d < 6 + hash(i, 2, seed) * 60) near = Math.min(near, off);
  }
  return near;
}
/** Vigia redonda: aro de latão com parafusos e vidro grosso; `broken` = trincada, por onde a água entra */
export function porthole(R, cx, cy, r, { seed = cx, h0 = 4, broken = false } = {}) {
  const skin = brass(seed);
  R.area(cx - r - 15, cy - r - 15, cx + r + 16, cy + r + 16, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const d = Math.hypot(dx, dy);
    if (d > r + 14) return;
    if (d > r + 10) return R.touch(x, y, { sink: 1.2, tone: -0.12 });
    if (d > r) {
      const a = (Math.atan2(dy, dx) / (Math.PI * 2)) * 10 + 10.5;
      const bolt = Math.hypot((a - Math.round(a)) * 0.628 * (r + 5.5), d - r - 5.5);
      const t = (d - r) / 10;
      const h = h0 + 3 + Math.sin(t * Math.PI) * 2.4 + (bolt < 2.6 ? 2.6 - bolt * 0.6 : 0);
      return R.set(x, y, h, bolt < 2.6 ? 'latao' : skin(x, y), bolt < 2.6 ? 0.06 : bolt < 3.6 ? -0.12 : 0);
    }
    if (d > r - 3) return R.set(x, y, h0 + 1.4, 'breu', 0.16);
    if (broken && shards(dx - r * 0.24, dy + r * 0.16, seed) < 0.8) return R.set(x, y, 0.5, 'vidroClaro', -0.1);
    const glint = Math.abs(dx + dy + r * 0.62) < 1.4 || Math.abs(dx + dy + r * 0.38) < 0.8;
    if (glint && d < r - 6) return R.set(x, y, 0.4, 'vidroClaro', -0.24);
    R.clear(x, y);
  });
}

/**
 * Janela funda da torre: vão em arco na parede grossa (as faces de dentro aparecem), moldura de pedra, caixilho de ferro e
 * peitoril; `half` = meia largura do vidro, `splay` = quanto o vão abre para dentro.
 */
export function embrasure(R, cx, half, spring, bottom, { seed = cx, splay = 13, step = 24, murky = 0.12 } = {}) {
  const wide = half + splay;
  if (!R.touches(cx - wide - 22, spring - wide - 22, cx + wide + 22, bottom + 12)) return;
  arch(R, cx, spring, wide, wide, bottom, { band: 13, seed, h0: 3.4 });
  const [outer, inner] = [ogive(cx, spring, wide, wide), ogive(cx, spring + 3, half, half)];
  const sill = bottom - 11;
  R.area(cx - wide - 1, spring - wide - 2, cx + wide + 2, bottom, (x, y) => {
    const q = outer(x + 0.5, y + 0.5);
    if (q <= 0) return;
    const g = y < sill ? inner(x + 0.5, y + 0.5) : -(y - sill + 1);
    if (g <= 0) {
      // Faces do vão: a de baixo pega a luz; a da esquerda e a de cima ficam na sombra
      const low = y >= sill;
      const side = low ? 0.1 : x < cx ? -0.12 : -0.02;
      return R.set(
        x,
        y,
        -0.6 - Math.min(5, q * 0.4),
        low ? 'pedraClara' : 'cal',
        side - (y < spring ? 0.1 * smooth(spring, spring - wide, y) : 0) + (fbm(x, y, 9, seed) - 0.5) * 0.12,
      );
    }
    const [u, v] = [x + 0.5 - cx, sill - y];
    const bar = g < 3.4 || Math.abs(u) < 1.6 || v % step < 1.6;
    if (bar) return R.set(x, y, -1 + (g < 3.4 ? 1.4 : 0.6), fbm(x, y, 9, seed + 3) > 0.6 ? 'ferrugem' : 'ferroPintado', u < 0 ? 0 : -0.06);
    const id = (u < 0 ? 0 : 1) + Math.floor(v / step) * 2;
    if (hash(id, 1, seed) < murky) return R.set(x, y, -2, 'vidroEscuro', (fbm(x, y, 12, seed) - 0.5) * 0.2);
    if (Math.abs((u - v * 0.8 + 400) % 57) < 1.6) return R.set(x, y, -2, 'vidroClaro', -0.24);
    R.clear(x, y);
  });
  cornice(R, cx - wide - 9, cx + wide + 10, bottom, 8, { seed, h0: 4 });
}

/**
 * Tanque de óleo no lugar de um bloco sólido (x0, y0)–(x1, y1): tambor de cobre com cintas, tampa plana (é onde se pisa),
 * o vidro do nível, um manômetro e o registro.
 */
export function oilTank(R, x0, y0, x1, y1, { seed = x0, h0 = 5, level = 0.5 } = {}) {
  const [cx, half] = [(x0 + x1) / 2, (x1 - x0) / 2];
  if (!R.touches(x0 - 6, y0, x1 + 6, y1)) return;
  const [skin, band] = [copper(seed), brass(seed + 4)];
  const HOOP = 40;
  R.area(x0 - 3, y0, x1 + 3, y1, (x, y) => {
    const [u, v, up] = [(x + 0.5 - cx) / half, y - y0, y1 - 1 - y];
    const bend = round(Math.abs(u) / 1.04);
    if (v < 9) {
      const rivet = v > 3 && v < 6 && (x - x0 + 60) % 12 < 2.4 ? 1.4 : 0;
      return R.set(
        x,
        y,
        h0 + 4 + bend * 14 + (v < 2 ? 1 : v > 7 ? -1.6 : 0) + rivet,
        band(x, y),
        (v < 1 ? 0.18 : v < 3 ? 0.06 : -0.04) + (rivet ? 0.08 : 0),
      );
    }
    if (Math.abs(u) >= 1) return;
    const hoop = (v - 9) % HOOP > HOOP - 7 || up < 8;
    // Chapas: emendas na vertical, que se juntam nas bordas
    const turn = (Math.asin(u) / Math.PI) * 9 + 20;
    const seam = Math.abs(turn - Math.round(turn)) < 0.045;
    const run = fbm(x * 1.6, y * 0.12, 9, seed + 2) > 0.56 && (v - 9) % HOOP < 26; // azinhavre que escorre das cintas
    const h =
      h0 +
      bend * 15 +
      (hoop ? 1.8 : 0) -
      (seam ? 1.2 : 0) +
      (fbm(x, y, 12, seed) - 0.5) * 1.2 +
      (hoop && x % 14 < 2 && ((v - 9) % HOOP) % 4 < 2 ? 1 : 0);
    R.set(
      x,
      y,
      h,
      hoop ? band(x, y) : run ? 'azinhavre' : skin(x, y),
      hoop ? 0.02 : (hash(Math.round(turn), Math.floor((v - 9) / HOOP), seed) - 0.5) * 0.1,
    );
  });
  const tall = y1 - y0;
  if (tall < 90) return;
  // Vidro do nível
  const gx = Math.round(cx - half * 0.42);
  const [ga, gb] = [y0 + 22, y1 - 24];
  R.area(gx - 5, ga - 4, gx + 6, gb + 5, (x, y) => {
    const a = Math.abs(x + 0.5 - gx - 0.5);
    if (y < ga || y > gb) return a < 5 && R.max(x, y, h0 + 21, 'latao', 0.04);
    if (a > 3) return;
    const full = y > gb - (gb - ga) * level;
    R.max(x, y, h0 + 19 + round(a / 3.4) * 3, full ? 'oleo' : 'vidroClaro', a < 1 ? 0.12 : -0.06);
  });
  gauge(R, Math.round(cx + half * 0.2), y0 + 34, 9, { h0: h0 + 17, seed });
  valve(R, Math.round(cx + half * 0.28), y1 - 30, 11, { h0: h0 + 18, seed });
}

/** Caldeira da sirene no lugar de um bloco sólido: passarela em cima, o tambor, as portas de fogo e a chaminé até `top` */
export function steamPlant(R, x0, y0, x1, y1, { top, seed = 1 } = {}) {
  if (!R.touches(x0 - 12, top, x1 + 12, y1)) return;
  boiler(R, x0 + 6, x1 - 6, y1, { h: y1 - y0 - 32, top, seed });
  // Alvenaria da base e a passarela
  R.area(x0, y1 - 16, x1, y1, (x, y) => {
    const row = Math.floor((y1 - 1 - y) / 8);
    const s = x + row * 11;
    const joint = (y1 - 1 - y) % 8 === 7 || s % 23 < 1;
    R.max(
      x,
      y,
      9 - (joint ? 2 : 0) + (fbm(x, y, 6, seed) - 0.5) * 1.6,
      joint ? 'junta' : 'pedra',
      (hash(Math.floor(s / 23), row, seed) - 0.5) * 0.14 - 0.04,
    );
  });
  for (const x of [x0 + 7, x1 - 8])
    R.area(x - 5, y0 + 8, x + 6, y1, (px, y) => {
      const u = Math.abs(px + 0.5 - x) / 5.5;
      const collar = (y - y0) % 46 < 5;
      if (u < (collar ? 1 : 0.66)) R.max(px, y, 13 + round(u) * 3 + (collar ? 1.4 : 0), 'ferroPintado', px < x ? 0.03 : -0.05);
    });
  ironBeam(R, x0 - 2, x1 + 2, y0, { h0: 16, seed, tall: 13 });
}

/** O peso que girava a lente: a corrente que desce de `y0` e o cilindro cintado de latão, pendurado até `y1` */
export function driveWeight(R, cx, y0, y1, { chain, seed = 1, half = 15, tall = 74, h0 = 9 } = {}) {
  chain(R, cx, y0, y1 - tall - 9, h0 - 3);
  R.area(cx - half - 3, y1 - tall - 12, cx + half + 4, y1, (x, y) => {
    const [a, v] = [Math.abs(x + 0.5 - cx), y - (y1 - tall)];
    if (v < 0) {
      const ring = Math.abs(Math.hypot(x + 0.5 - cx, v + 6) - 5);
      return ring < 1.8 ? R.max(x, y, h0 + 6 - ring, 'ferro') : undefined;
    }
    const band = v < 7 || v > tall - 8 || Math.abs(v - tall / 2) < 4;
    const wide = half + (band ? 2 : 0);
    if (a > wide) return;
    R.max(
      x,
      y,
      h0 + round(a / (wide + 0.5)) * 12 + (band ? 1.4 : 0) + (fbm(x, y, 7, seed) - 0.5),
      band ? brass(seed)(x, y) : fbm(x, y, 11, seed + 3) > 0.56 ? 'ferrugem' : 'ferro',
      v < 1 ? 0.1 : 0,
    );
  });
}
/** Engrenagem de latão */
export const brassGear = (R, cx, cy, r, teeth, opts = {}) => gear(R, cx, cy, r, teeth, { skin: brass((opts.seed ?? 1) * 10 + 3, 0.6), ...opts });
/** Eixo deitado de latão com mancais, entre x0 e x1 */
export function shaft(R, x0, x1, y, r = 5, { h0 = 6, seed = 1 } = {}) {
  const skin = brass(seed);
  R.area(x0, y - r - 3, x1, y + r + 4, (x, yy) => {
    const collar = (x - x0 + 6) % 66 < 10;
    const v = (yy + 0.5 - y) / (collar ? r + 3 : r);
    if (Math.abs(v) < 1) R.max(x, yy, h0 + round(v) * r * 0.9 + (collar ? 1 : 0), skin(x, yy), -v * 0.06);
  });
}

/**
 * A lente: colmeia de cristal com anéis de prismas em volta do olho (o miolo), faixas curvas em cima e embaixo e as
 * nervuras de latão; meia largura `half`, de `y0` a `y1`.
 */
export function fresnel(R, cx, half, y0, y1, { seed = 1, h0 = 4 } = {}) {
  const [cy, tall] = [(y0 + y1) / 2, (y1 - y0) / 2];
  const skin = brass(seed, 0.68);
  R.area(cx - half - 3, y0, cx + half + 4, y1, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const v = Math.abs(dy) / tall;
    const wide = half * (1 - 0.4 * v ** 2.6);
    const u = dx / wide;
    if (Math.abs(u) > 1) return;
    const bend = round(Math.abs(u) / 1.02);
    const body = h0 + bend * 16;
    const edge = wide - Math.abs(dx);
    if (v > 0.93 || edge < 3.4) return R.set(x, y, body + 4, skin(x, y), v > 0.93 && dy < 0 ? 0.1 : 0);
    const eye = Math.hypot(dx, dy * 0.96);
    const panel = half * 0.7;
    // Cintas que seguram os prismas: um aro em volta do olho e as nervuras inclinadas para a borda
    const rib = Math.abs(eye - panel) < 2.4 || (eye > panel && [-0.5, 0, 0.5].some((k) => Math.abs(u - k) * wide < 1.8));
    if (rib) return R.set(x, y, body + 4.4, skin(x, y), 0.02);
    const [d, step] = eye < panel ? [eye, 8] : [Math.abs(dy) + u * u * 16, 9];
    const p = (d % step) / step;
    // Cada prisma: face clara que escurece até a quina do próximo
    const up = eye < panel ? (dy < 0 ? 1 : -1) * Math.min(1, Math.abs(dy) / (eye + 0.1)) : dy < 0 ? 1 : -1;
    const chip = eye > 24 && hash(Math.floor(d / step), Math.floor(u * 5) + (dy < 0 ? 9 : 0), seed) < 0.06;
    R.set(
      x,
      y,
      body + 1 + p * 2.6 - (chip ? 2 : 0),
      chip ? 'vidroEscuro' : 'cristal',
      0.16 * up * (1 - p) + (p > 0.82 ? -0.2 : 0) + (p < 0.16 ? 0.16 : 0) - 0.12 * Math.abs(u) + (d < 9 && eye < panel ? -0.2 : 0),
    );
  });
}
/** Pedestal da lente: prato de latão com dentes, seguro por mãos-francesas que nascem da parede, em `y` */
export function lensTable(R, cx, half, y, { seed = 1, h0 = 6 } = {}) {
  const skin = brass(seed);
  R.area(cx - half - 4, y, cx + half + 5, y + 20, (x, yy) => {
    const [a, v] = [Math.abs(x + 0.5 - cx), yy - y];
    const wide = half + (v < 9 ? 3 : -4 - (v - 9) * 1.4);
    if (a > wide) return;
    const tooth = v < 9 && ((x - cx + 700) % 8 < 1.6 ? 1.8 : 0);
    R.set(x, yy, h0 + round(a / (wide + 1)) * 12 - tooth + (v < 9 ? 2 : 0), skin(x, yy), v < 1 ? 0.14 : v === 9 ? -0.16 : 0);
  });
  R.area(cx - 13, y + 20, cx + 14, y + 128, (x, yy) => {
    const [a, v] = [Math.abs(x + 0.5 - cx), yy - y - 20];
    const collar = v < 7 || v > 98 || Math.abs(v - 52) < 5;
    const r = collar ? 12 : 7.5 + Math.max(0, v - 80) * 0.2;
    if (a < r) R.max(x, yy, h0 + round(a / (r + 0.4)) * r * 0.9 + (collar ? 1.4 : 0), skin(x, yy), 0);
  });
}

/**
 * Vidraça da lanterna, entre (x0, y0) e (x1, y1): losangos de ferro pintado; por trás passa a paisagem. Uns vidros
 * refletem, outros estão trincados e alguns já caíram.
 */
export function diamondGlass(R, x0, y0, x1, y1, { seed = 1, step = 66, h0 = 2, broken = 0.22 } = {}) {
  const lean = 0.86;
  R.area(x0, y0, x1, y1, (x, y) => {
    const [a, b] = [(x - x0 + (y - y0) * lean) / step + 40, (x - x0 - (y - y0) * lean) / step + 40];
    const [u, v] = [a - Math.floor(a), b - Math.floor(b)];
    const off = Math.min(u, 1 - u, v, 1 - v) * step * 0.76;
    if (off < 2.3) {
      const cross = Math.min(u, 1 - u) * step < 5 && Math.min(v, 1 - v) * step < 5;
      return R.set(
        x,
        y,
        h0 + 2.4 - off * 0.5 + (cross ? 1.8 : 0),
        cross ? 'latao' : fbm(x, y, 11, seed) > 0.62 ? 'ferrugem' : 'ferroPintado',
        cross ? 0.06 : 0,
      );
    }
    const id = hash(Math.floor(a), Math.floor(b), seed);
    if (id < broken * 0.5)
      return off < 3 + hash(Math.floor(x / 4), Math.floor(y / 4), seed) * 9 - 4 ? R.set(x, y, h0, 'vidroClaro', -0.16) : undefined;
    const [dx, dy] = [(u - 0.5 + v - 0.5) * step * 0.5, ((u - v) * step * 0.5) / lean];
    if (id < broken && shards(dx - 6, dy + 4, Math.floor(id * 999), 6) < 0.7) return R.set(x, y, h0, 'vidroClaro', -0.08);
    const glint = (dx - dy + 300 + id * 60) % 60;
    if (id > 0.6 && glint < 3 && off > 7) R.set(x, y, h0, 'vidroClaro', -0.26 + glint * 0.02);
  });
}

/** Guarda-corpo de ferro com balaústres torneados, entre x0 e x1, de pé na linha `y` */
export function railing(R, x0, x1, y, { tall = 34, seed = 1, h0 = 4, every = 60 } = {}) {
  R.area(x0, y - tall - 5, x1, y, (x, yy) => {
    const [up, u] = [y - yy, (x - x0) % every];
    const post = Math.min(u, every - 1 - u);
    const skin = fbm(x, yy, 12, seed) > 0.62 ? 'ferrugem' : 'ferroPintado';
    const knob = Math.hypot(post - 0.5, up - tall - 2);
    if (knob < 3.6) return R.max(x, yy, h0 + 4 - knob * 0.4, 'latao', 0.05);
    if (up > tall) return;
    if (post < 2.4) return R.max(x, yy, h0 + 2.6 - post * 0.6, skin, 0.02);
    if (up > tall - 3 || Math.abs(up - tall * 0.52) < 1.2 || (up < 6 && up > 3)) return R.max(x, yy, h0 + 1.4, skin, up === tall ? 0.14 : 0);
    if (u % 10 === 0 && up < tall * 0.52) R.max(x, yy, h0, skin, -0.05);
  });
}
/** Cano de cobre que segue os pontos, com braçadeiras */
export const copperPipe = (R, points, r = 5, opts = {}) => pipe(R, points, r, { skin: copper((opts.seed ?? 1) + 20, 0.62), ...opts });

/**
 * Escada em caracol de ferro em volta de um mastro, de `y0` (em cima) a `y1`; `gaps` = trechos sem degraus ([de, até], px).
 */
export function spiralStair(R, cx, r, y0, y1, { seed = 1, pitch = 148, step = 10, gaps = [], h0 = 2, phase = 0 } = {}) {
  if (!R.touches(cx - r - 6, y0 - 34, cx + r + 6, y1)) return;
  const skin = (x, y) => (fbm(x, y, 12, seed) > 0.6 ? 'ferrugem' : 'ferroPintado');
  const TAU = Math.PI * 2;
  const turn = (y) => ((y1 - y) / pitch) * TAU + phase;
  const missing = (y) => gaps.some(([a, b]) => y > a && y < b);
  R.area(cx - 7, y0, cx + 8, y1, (x, y) => {
    const collar = (y - y0) % 74 < 8;
    const u = Math.abs(x + 0.5 - cx) / (collar ? 6.4 : 4.4);
    if (u < 1) R.max(x, y, h0 + 3 + round(u) * 4, skin(x, y), collar ? 0.04 : 0);
  });
  for (let y = y1 - step, k = 0; y > y0; y -= step, k++) {
    if (missing(y)) continue;
    const [a, b] = [turn(y), turn(y - step)];
    const depth = Math.cos((a + b) / 2); // 1 = na frente do mastro, -1 = atrás
    const [xa, xb] = [cx + r * Math.sin(a), cx + r * Math.sin(b)];
    const [from, to] = [Math.min(cx, xa, xb), Math.max(cx, xa, xb)];
    const h = h0 + 3 + depth * 5;
    R.area(from, y, to + 1, y + 5, (x, yy) =>
      R.max(
        x,
        yy,
        h + (yy === y ? 1 : 0) - (yy - y) * 0.3 + ((x - cx + 200) % 5 < 1 && yy === y ? -0.8 : 0),
        skin(x, yy),
        depth * 0.07 - (yy > y + 2 ? 0.14 : 0.02),
      ),
    );
    // Balaústre na ponta do degrau
    const px = Math.round((xa + xb) / 2);
    R.area(px, y - 26, px + 1, y, (x, yy) => R.max(x, yy, h + 0.6, skin(x, yy), depth * 0.08 - 0.04));
  }
  // Corrimão
  for (let y = y1 - step; y > y0; y -= 0.4) {
    if (missing(y)) continue;
    const a = turn(y);
    const [x, depth] = [cx + r * Math.sin(a), Math.cos(a)];
    for (const [ox, oy] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ])
      R.max(Math.round(x) + ox, Math.round(y - 27) + oy, h0 + 5 + depth * 5, skin(x, y), depth * 0.08 + (oy ? -0.06 : 0.06));
  }
}

/** Parapeito de pedra caiada com almofadas e peitoril, entre x0 e x1, das linhas y0 a y1 */
export function parapet(R, x0, x1, y0, y1, { seed = 1, panel = 92, h0 = 4 } = {}) {
  R.area(x0, y0 + 9, x1, y1, (x, y) => {
    const u = (x - x0) % panel;
    const d = Math.min(u - 11, panel - 12 - u, y - y0 - 18, y1 - 11 - y);
    const inset = d >= 0 ? -2.4 + smooth(3, 0, d) * 2 : 0;
    const bare = fbm(x, y, 26, seed) > 0.62;
    const joint = u < 1;
    R.set(
      x,
      y,
      h0 + inset - (joint ? 1.4 : 0) - (bare ? 0.9 : 0) + (fbm(x, y, 9, seed) - 0.5) * 1.2,
      joint ? 'junta' : bare ? 'pedraClara' : 'cal',
      (d === 0 ? -0.14 : 0) + (y > y1 - 9 ? -0.08 : 0),
    );
  });
  cornice(R, x0, x1, y0, 9, { seed, h0: h0 + 2 });
}

/** Barra pintada no pé da parede caiada, com o filete em cima; descasca junto com a cal */
export function dado(R, x0, x1, floor, height, { seed = 1, where = () => true } = {}) {
  R.area(x0, floor - height, x1, floor, (x, y) => {
    if (!where(x, y)) return;
    const up = floor - 1 - y;
    if (fbm(x, y * 0.8, 38, seed) * 0.75 + fbm(x, y, 9, seed + 1) * 0.25 > 0.6 + 0.12 * smooth(0, height, up)) return;
    const line = up > height - 4 ? 1 : up > height - 9 ? -1 : 0;
    if (line < 0) return;
    R.touch(x, y, { mat: line ? 'latao' : 'barra', tone: line ? 0 : (fbm(x * 1.4, y * 0.2, 16, seed + 2) - 0.5) * 0.16 });
  });
}

/** Carretel do mecanismo: tambor de latão deitado, com a corrente enrolada; centro (cx, cy) */
export function winch(R, cx, cy, half, r, { seed = 1, h0 = 8 } = {}) {
  const skin = brass(seed);
  R.area(cx - half - 5, cy - r - 5, cx + half + 6, cy + r + 6, (x, y) => {
    const [a, v] = [Math.abs(x + 0.5 - cx), y + 0.5 - cy];
    const cheek = a > half - 1;
    const wide = cheek ? r + 4 : r;
    if (a > half + 4 || Math.abs(v) > wide) return;
    const wound = !cheek && (x - cx + 300) % 7 < 5;
    R.max(
      x,
      y,
      h0 + round(v / wide) * wide * 0.8 + (wound ? 1.8 : 0),
      cheek ? skin(x, y) : wound ? 'ferro' : 'breu',
      wound && (y + x) % 6 < 1 ? -0.12 : 0,
    );
  });
}
/** Regulador de esferas em cima de um eixo: gira e freia a lente; de pé em (cx, y) */
export function governor(R, cx, y, { h0 = 9, open = 17 } = {}) {
  const rod = (xa, ya, xb, yb, r, mat) => {
    const long = Math.hypot(xb - xa, yb - ya);
    for (let i = 0; i <= long; i++) {
      const [px, py] = [xa + ((xb - xa) * i) / long, ya + ((yb - ya) * i) / long];
      for (let q = -Math.ceil(r); q <= r; q++) R.max(Math.round(px + q), Math.round(py), h0 + 2 - Math.abs(q) * 0.5, mat);
    }
  };
  rod(cx, y, cx, y - 46, 1.6, 'latao');
  for (const s of [-1, 1]) {
    rod(cx, y - 44, cx + s * open, y - 25, 1, 'ferro');
    rod(cx + s * open, y - 25, cx, y - 9, 1, 'ferro');
    R.area(cx + s * open - 7, y - 32, cx + s * open + 8, y - 17, (x, yy) => {
      const d = Math.hypot(x + 0.5 - cx - s * open, yy + 0.5 - y + 25) / 6.4;
      if (d < 1) R.max(x, yy, h0 + 3 + round(d) * 5, 'latao', 0.04);
    });
  }
}
