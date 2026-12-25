// Peças da Praia da Ressaca: a falésia de giz (camadas deitadas, sílex e fósseis), a areia em corte com o que o mar enterrou,
// a ossada da baleia e os navios que acabaram ali.
import { skull } from './architecture.mjs';
import { floorAt, looseBones } from './burial.mjs';
import { caveRock } from './cavern.mjs';
import { fbm, hash, noise, smooth } from './noise.mjs';
import { bezier, curve, spine, taper } from './organic.mjs';
import { TILE as T } from './plan.mjs';

/** Camadas da falésia, de cima para baixo, e o que cada uma é: grossura (px), quanto sobressai, material */
const BEDS = [
  [15, 1, 'giz'],
  [6, 0.1, 'marga'],
  [21, 0.75, 'giz'],
  [4, 0.45, 'silex'],
  [12, 0.9, 'giz'],
  [9, 0.2, 'marga'],
];
const PERIOD = BEDS.reduce((sum, [thick]) => sum + thick, 0);
/** Amonite: a altura da espiral no ponto (dx, dy), com raio `r`; null fora dela */
function ammonite(dx, dy, r, turn) {
  const d = Math.hypot(dx, dy);
  if (d > r) return null;
  const a = Math.atan2(dy, dx) + turn;
  const f = (Math.log(d / r + 0.02) / 0.42 - a / (Math.PI * 2) + 40) % 1; // cada volta da espiral
  const rib = Math.sin(a * 17) * 0.5;
  return Math.sin(f * Math.PI) * 2.6 + rib - 0.6;
}
/** Giz em camadas: (x, y) => { h, mat, tone } (reaproveitado: ler antes da próxima consulta) */
export function chalk(seed) {
  const out = { h: 0, mat: 'giz', tone: 0 };
  return (x, y) => {
    const yy = y + (fbm(x, 3, 190, seed) - 0.5) * 34 + (fbm(x, y, 26, seed + 1) - 0.5) * 6 + 6000;
    const lap = Math.floor(yy / PERIOD);
    let [v, k] = [yy - lap * PERIOD, 0];
    while (v >= BEDS[k][0]) v -= BEDS[k++][0];
    const [thick, hard, kind] = BEDS[k];
    const bed = lap * 7 + k;
    // Blocos: fendas em pé, desencontradas de camada para camada
    const wide = 22 + hash(bed, 1, seed) * 34;
    const s = x + hash(bed, 2, seed) * 60 + (fbm(x, y, 12, seed + 2) - 0.5) * 9 + 900;
    const [col, u] = [Math.floor(s / wide), s % wide];
    const id = hash(col, bed, seed + 3);
    const edge = Math.min(v, thick - 1 - v, u, wide - 1 - u);
    const crack = (u < 1.2 && hard > 0.5 && id < 0.7) || (v < 1 && id > 0.3);
    out.mat = kind;
    if (kind === 'silex' && fbm(x, bed * 9, 11, seed + 4) < 0.5)
      out.mat = 'marga'; // o sílex vem em nódulos
    else if (kind === 'giz' && fbm(x, y * 0.4, 46, seed + 5) > 0.6) out.mat = 'gizEscuro';
    out.h = 2.5 + hard * 3.4 + (id - 0.5) * 2.2 * hard + (fbm(x, y, 9, seed + 6) - 0.5) * 2.6 - (edge < 2 ? 1 : 0) - (crack ? 2.4 : 0);
    out.tone = (id - 0.5) * 0.12 + (fbm(x, y, 80, seed + 7) - 0.5) * 0.1 - (hard < 0.3 ? 0.06 : 0);
    if (crack) out.mat = 'junta';
    const [gx, gy] = [Math.floor(x / 74), Math.floor(y / 58)];
    if (hash(gx, gy, seed + 8) < 0.16) {
      const r = 6 + hash(gx, gy, seed + 9) * 6;
      const f = ammonite(
        x - (gx + 0.3 + 0.4 * hash(gx, gy, seed + 10)) * 74,
        y - (gy + 0.35 + 0.3 * hash(gx, gy, seed + 11)) * 58,
        r,
        hash(gx, gy, seed + 12) * 6,
      );
      if (f !== null) [out.h, out.mat, out.tone] = [7 + f, 'fossil', 0];
    }
    return out;
  };
}
/** Falésia: o contorno das cavernas (com estalactites no teto), feita de giz */
export const bluff = (R, look, fields) => caveRock(R, { ...look, seed: look.seed + 11 }, fields, chalk(look.seed + 1301));

/** Parede do fundo de uma gruta aberta no giz */
export function chalkWall(R, x0, y0, x1, y1, { seed = 1, relief = 0.7, where } = {}) {
  const at = chalk(seed + 31);
  R.area(x0, y0, x1, y1, (x, y) => {
    if (where && !where(x, y)) return;
    const s = at(x, y);
    const damp = fbm(x, y * 0.3, 40, seed + 40) > 0.6;
    R.set(
      x,
      y,
      s.h * relief + (fbm(x, y, 110, seed + 5, 2) - 0.5) * 9,
      damp && s.mat === 'giz' ? 'gizEscuro' : s.mat,
      s.tone + (fbm(x, y, 170, seed + 6, 2) - 0.5) * 0.16,
    );
  });
}

// ---------- areia ----------
/** Onde o relevo da areia acaba e onde ela vira só sombra (px para dentro) */
const [FLAT, DEEP] = [84, 118];
/** Garrafa deitada na areia */
function bottle(R, x, y, h0, tone) {
  taper(
    R,
    [
      [x - 9, y + 1],
      [x + 3, y - 1],
    ],
    0,
    0,
    { h0, mat: 'vidroGarrafa', tone, grain: 0.3, radius: (t) => (t < 0.94 ? 3.4 : 2.6) },
  );
  taper(
    R,
    [
      [x + 3, y - 1],
      [x + 9, y - 2],
    ],
    1.6,
    1.4,
    { h0, mat: 'vidroGarrafa', tone, grain: 0.3 },
  );
  taper(
    R,
    [
      [x + 9, y - 2],
      [x + 11, y - 2.4],
    ],
    1.3,
    1.3,
    { h0: h0 + 0.4, mat: 'madeira', tone, grain: 0.2 },
  );
}
/** Âncora enterrada: haste, cepo e braços, meio de lado */
function sunkAnchor(R, x, y, s, turn, h0, tone) {
  const at = (u, v) => [x + (u * Math.cos(turn) - v * Math.sin(turn)) * s, y + (u * Math.sin(turn) + v * Math.cos(turn)) * s];
  const iron = { h0, tone, mat: (t, u) => (fbm(t * 60, u * 4, 9, 5) > 0.5 ? 'ferrugem' : 'ferro') };
  taper(R, [at(0, -22), at(0, 20)], 2.6, 3.2, iron);
  taper(R, [at(-12, -16), at(12, -16)], 2.4, 2.4, { ...iron, mat: 'tabuaEscura' });
  taper(R, curve([at(-19, 6), at(-12, 17), at(0, 21), at(12, 17), at(19, 6)]), 0, 0, { ...iron, radius: (t) => 1.6 + 2 * Math.sin(t * Math.PI) });
  for (let a = 0; a < 20; a++)
    taper(
      R,
      [at(Math.cos(a / 3.2) * 4, -26 + Math.sin(a / 3.2) * 4), at(Math.cos((a + 1) / 3.2) * 4, -26 + Math.sin((a + 1) / 3.2) * 4)],
      1.1,
      1.1,
      iron,
    );
}
/** Cavernas de um barco enterrado: costelas em arco que somem na areia */
function buriedHull(R, x, y, h0, tone, seed) {
  for (let i = 0; i < 6; i++) {
    const cx = x + i * 15;
    const tall = 24 - Math.abs(i - 2.5) * 3 - (hash(i, 1, seed) < 0.3 ? 9 : 0);
    taper(
      R,
      curve([
        [cx - 4, y],
        [cx - 6, y - tall * 0.5],
        [cx - 2, y - tall],
      ]),
      3,
      2,
      { h0, tone, seed: seed + i, mat: 'tabua', grain: 2 },
    );
  }
  taper(
    R,
    curve([
      [x - 14, y - 4],
      [x + 20, y + 3],
      [x + 62, y + 3],
      [x + 94, y - 6],
    ]),
    3.6,
    3,
    { h0: h0 + 0.6, tone, seed, mat: 'tabuaEscura', grain: 2 },
  );
}

/**
 * Areia em corte, por cima do giz: seca em cima, molhada embaixo, com fiadas de conchas. `region.buried` = o que há nela:
 * ['skull' | 'bones' | 'bottle' | 'anchor' | 'hull', coluna (tiles), px abaixo do chão, semente]; `deep` = grossura (px)
 */
export function strand(R, look, fields, [x0, y0, x1, y1], { buried = [], deep = 62 } = {}) {
  const { w, inside, top } = fields;
  const seed = look.seed + 1401;
  const rock = chalk(look.seed + 1301);
  const shade = (d) => -0.08 * smooth(10, 44, d) - 0.54 * smooth(38, DEEP, d);
  R.area(x0, y0, x1, y1, (x, y) => {
    const i = y * w + x;
    const d = inside[i];
    if (!d) return;
    const under = top[i];
    const lateral = under > d + 0.5;
    const layer = deep * (0.62 + 0.76 * fbm(x, 3, 90, seed)) + (fbm(x, y, 11, seed + 1) - 0.5) * 7;
    const sandy = under < layer && !(lateral && d < 9 + (fbm(x, y, 10, seed + 2) - 0.5) * 9 && under > 9);
    if (lateral && under > 12 && d < (fbm(x, y, 9, seed + 3) - 0.42) * 10) return; // beirada roída
    if (d > DEEP) return R.set(x, y, 0, 'marga', -0.62);
    const flat = 1 - smooth(FLAT - 30, FLAT, d);
    if (!sandy) {
      const s = rock(x, y);
      return R.set(x, y, (s.h - 2.6 * (1 - smooth(0, 5, d)) - (under < layer + 4 ? 1.6 : 0)) * flat, s.mat, s.tone + shade(d) - 0.06);
    }
    // Camadas finas e tortas, mais escuras para baixo; seixos e lascas de concha
    const wave = under + (fbm(x, 5, 70, seed + 4) - 0.5) * 22;
    const lamina = Math.sin(wave * 0.62) * 0.55 + (noise(x, y, 2, seed + 5) - 0.5) * 0.9;
    const wet = smooth(9, 24, wave);
    const [gx, gy] = [Math.floor(x / 11), Math.floor(wave / 9)];
    const bank = fbm(gx * 11, gy * 40, 60, seed + 6) > 0.55; // conchas vêm em fiadas
    const r = 1.2 + hash(gx, gy, seed + 7) * 2;
    const q = ((x % 11) - 2 - hash(gx, gy, seed + 8) * 6) ** 2 + (((((wave % 9) + 9) % 9) - 4.5) * 1.3) ** 2;
    if (bank && hash(gx, gy, seed + 9) < 0.5 && q < r * r)
      return R.set(x, y, (4.6 + Math.sqrt(r * r - q)) * flat, hash(gx, gy, seed + 10) < 0.5 ? 'concha' : 'gizEscuro', shade(d));
    R.set(
      x,
      y,
      (3.4 + lamina + (fbm(x, y, 14, seed + 11) - 0.5) * 2.2) * flat,
      wet > 0.5 ? 'areiaMolhada' : 'areia',
      shade(d) + (0.5 - Math.abs(wet - 0.5)) * -0.06,
    );
  });
  for (const [kind, tx, down, id] of buried) {
    const x = Math.round(tx * T);
    const from = floorAt(top, w, x, y0, y1);
    if (from === null) throw new Error(`nada enterrado: não há areia em ${tx}`);
    const y = from + down;
    const tone = shade(down + 6) - 0.02;
    if (kind === 'skull') skull(R, x, y, 5 + hash(id, 1) * 1.4, 4, hash(id, 2) < 0.5 ? 1 : -1, tone);
    else if (kind === 'bones') looseBones(R, x, y, id, tone);
    else if (kind === 'bottle') bottle(R, x, y, 4, tone);
    else if (kind === 'anchor') sunkAnchor(R, x, y, 1 + hash(id, 3) * 0.3, (hash(id, 4) - 0.5) * 2.2, 4, tone);
    else buriedHull(R, x, y, 4, tone, id);
  }
}
/** Piso de areia seca: beirada mole com ondinhas do vento, conchas, seixos e fios de alga; os montinhos passam da linha só no desenho */
export function beach(R, x0, x1, y0, seed) {
  R.area(x0, y0 - 5, x1, y0 + 20, (x, y) => {
    const corner = Math.min(x - x0, x1 - 1 - x);
    const crest = Math.max(0, fbm(x, 1, 34, seed) - 0.5) * 9 * smooth(2, 14, corner);
    const v = y - y0 + crest;
    if (v < 0 || (corner < 4 && v < 3 - corner)) return;
    const thick = 9 + fbm(x, 2, 30, seed + 1) * 9;
    if (v > thick) return;
    const ripple = Math.sin(x * 0.42 + fbm(x, y, 34, seed + 2) * 9) * 0.6 * smooth(6, 1, v);
    const bit = hash(Math.floor(x / 7), Math.floor(y / 5), seed + 3);
    const shell = bit < 0.07 && Math.hypot((x % 7) - 3, (y % 5) - 2) < 1.6;
    const weed = !shell && fbm(x, y0 + v * 0.5, 22, seed + 4) > 0.7 && v < 6;
    R.max(
      x,
      y,
      5.4 + Math.min(v, 4) * 0.5 + ripple + (noise(x, y, 2, seed + 5) - 0.5) + (shell ? 1.6 : 0),
      shell ? (bit < 0.03 ? 'fossil' : 'concha') : weed ? 'algaEscura' : 'areia',
      (v < 2 ? 0.16 : 0.03) - v * 0.007,
    );
  });
}

// ---------- ossada e cascos ----------
/** Baleia que encalhou: a espinha em arco, as costelas e, à esquerda, a cabeça com as duas queixadas; de x0 (focinho) a x1 */
export function strandedWhale(R, x0, x1, floor, seed = 1) {
  const long = x1 - x0;
  if (!R.touches(x0 - 30, floor - long * 0.5, x1 + 60, floor + 4)) return;
  const at = (u, up) => [x0 + u * long, floor - up * long];
  const bone = { mat: 'ossada', seed, grain: 2 };
  // Costelas: as de longe mais escuras
  const back = (u) => 0.3 + 0.075 * Math.sin((u - 0.3) * 4.2) - 0.16 * Math.max(0, u - 0.62);
  for (const near of [false, true])
    for (let i = 0; i < 9; i++) {
      const u = 0.36 + i * 0.045;
      const [sx, sy] = at(u, back(u));
      const drop = floor - sy;
      const lean = (near ? 1 : -0.6) * (30 + 16 * Math.sin((i / 8) * Math.PI));
      const cut = hash(i, near ? 1 : 2, seed) < 0.24 ? 0.4 + hash(i, 3, seed) * 0.3 : 1;
      const path = bezier([sx, sy], [sx - lean * 1.2, sy + drop * 0.08], [sx - lean * 1.5, sy + drop * 0.7], [sx - lean * 0.3 + 10, floor - 2]);
      taper(R, path.slice(0, Math.ceil(path.length * cut)), near ? 6.4 : 5, cut < 1 ? 4.6 : 3, {
        ...bone,
        h0: near ? 9 : 2,
        tone: near ? 0 : -0.16,
        seed: seed + i,
      });
    }
  spine(R, curve(Array.from({ length: 13 }, (_, i) => at(0.27 + i * 0.061, back(0.27 + i * 0.061)))), 15, { ...bone, h0: 11 });
  // Crânio: a caixa atrás e o focinho comprido, que afina e desce até a areia
  const [cx, cy] = at(0.24, 0.27);
  taper(R, curve([at(0.31, 0.3), [cx, cy - 6], at(0.15, 0.17), at(0.02, 0.05)]), 0, 0, {
    ...bone,
    h0: 12,
    radius: (t) => 23 * (1 - t) ** 0.6 * (1 - 0.35 * smooth(0.12, 0.34, t)) + 5,
  });
  R.area(cx - 14, cy - 8, cx + 10, cy + 12, (x, y) => {
    const q = Math.hypot((x + 0.5 - cx + 1) / 9, (y + 0.5 - cy - 1) / 7);
    if (q < 1) R.set(x, y, 16 - 7 * Math.sqrt(1 - q * q), 'breu', 0.05);
  });
  // Queixadas: deitadas na areia, fecham um pouco adiante da ponta do focinho
  taper(R, curve([at(0.28, 0.2), at(0.23, 0.08), at(0.13, 0.012), at(0.03, 0.004), at(-0.055, 0.026)]), 7, 4.4, { ...bone, h0: 15, tone: 0.02 });
  taper(R, curve([at(0.27, 0.21), at(0.19, 0.1), at(0.09, 0.05), at(0, 0.03), at(-0.05, 0.036)]), 5, 3.4, { ...bone, h0: 7, tone: -0.12 });
}

/**
 * Esqueleto de navio de pé na areia, visto de lado: quilha, cavernas curvas nas duas bordas, cintas do costado e a roda de
 * proa; `dir` = 1 com a proa para a direita
 */
export function wreckFrames(R, x0, x1, floor, { tall = 120, dir = 1, seed = 1 } = {}) {
  const long = x1 - x0;
  if (!R.touches(x0 - 60, floor - tall * 1.6, x1 + 60, floor + 4)) return;
  const at = (u) => (dir > 0 ? x0 + u * long : x1 - u * long);
  const sheer = (u) => tall * (0.62 + 1.3 * (u - 0.44) ** 2);
  const rib = (u, t, side) => [at(u) + side * (18 * Math.sin(t * 2.3) + 4), floor - t * sheer(u) - (side < 0 ? 12 * t : 0)];
  const wood = (k) => (t, u) => (fbm(t * 90, u + k * 9, 14, seed) > 0.58 ? 'tabuaEscura' : 'tabua');
  const n = Math.round(long / 40);
  for (const side of [-1, 1])
    for (let i = 0; i <= n; i++) {
      const u = 0.05 + (0.88 * i) / n;
      const cut = hash(i, side + 3, seed) < 0.3 ? 0.35 + 0.35 * hash(i, 2, seed) : 1;
      const path = curve(Array.from({ length: 6 }, (_, k) => rib(u, (k / 5) * cut, side)));
      taper(R, path, 6, 4.4, { h0: side > 0 ? 8 : 1, tone: side > 0 ? 0 : -0.2, seed: seed + i, mat: wood(i), grain: 2.4 });
    }
  for (const [t, from, to] of [
    [0.16, 0.03, 0.95],
    [0.46, 0.03, 0.34 + 0.2 * hash(seed, 4)],
    [0.84, 0.56, 0.95],
  ]) {
    const path = Array.from({ length: 12 }, (_, k) => rib(from + ((to - from) * k) / 11, t, 1));
    taper(R, curve(path), 5.4, 5, { h0: 12, seed: seed + t * 50, mat: wood(3), grain: 2 });
  }
  const stem = Array.from({ length: 7 }, (_, k) => [at(0.95 + 0.13 * (k / 6) ** 2), floor - (k / 6) * tall * 1.22]);
  taper(R, curve(stem), 8, 5, { h0: 10, seed: seed + 40, mat: wood(5), grain: 2 });
  taper(
    R,
    [
      [at(0.02), floor],
      [at(-0.03), floor - tall * 0.9],
    ],
    7,
    5,
    { h0: 9, seed: seed + 41, mat: wood(6), grain: 2 },
  );
  taper(
    R,
    [
      [at(-0.02), floor - 3],
      [at(0.97), floor - 3],
    ],
    7,
    7,
    { h0: 11, seed: seed + 42, mat: wood(7), grain: 2 },
  );
}

/** Tábuas soltas que pendem da borda de um casco virado, entre x0 e x1, a partir da linha y */
export function hangingPlanks(R, x0, x1, y, drop, seed = 1) {
  for (let x = x0, k = 0; x < x1; k++) {
    const wide = 9 + Math.floor(hash(k, 1, seed) * 6);
    const mid = Math.abs((x - x0) / (x1 - x0) - 0.5) * 2; // nas pontas do casco elas descem mais
    const long = hash(k, 2, seed) < 0.22 ? 3 : drop * (0.2 + 0.5 * hash(k, 3, seed) + 0.5 * mid * mid);
    const from = x;
    R.area(from, y - 2, from + wide, y + long, (xx, yy) => {
      const [u, v] = [xx - from, yy - y];
      if (u < 1 || v > long - hash(xx >> 1, k, seed) * 6) return;
      R.set(
        xx,
        yy,
        7 + Math.sin((u / wide) * Math.PI) * 1.4 + (noise(xx * 1.3, yy * 0.12 + k * 5, 2, seed) - 0.5) * 1.6,
        hash(k, 4, seed) < 0.4 ? 'tabuaEscura' : 'tabua',
        (hash(k, 5, seed) - 0.5) * 0.16 - 0.04,
      );
    });
    x += wide;
  }
}
/** O fundo do casco virado, visto por cima dele: a quilha, as cracas e as algas secas; de x0 a x1, com o topo na linha y */
export function upturnedKeel(R, x0, x1, y, seed = 1) {
  for (let x = x0 + 8; x < x1 - 8; x += 30)
    R.area(x, y - 9, x + 31, y + 5, (xx, yy) => {
      const v = yy - y + 9;
      const joint = xx === x ? 1.8 : 0;
      const gone = fbm(xx, 2, 40, seed) > 0.66;
      if (gone && v < 9) return;
      R.set(
        xx,
        yy,
        10 - Math.abs(v - 5) * 0.4 - joint + (noise(xx * 0.14, yy * 1.3, 2, seed) - 0.5) * 1.6,
        fbm(xx, yy, 18, seed + 1) > 0.6 ? 'tabua' : 'tabuaEscura',
        v < 2 ? 0.14 : -0.02,
      );
    });
  R.area(x0, y, x1, y + 120, (x, yy) => {
    if (!R.mat[R.at(x, yy)]) return;
    const cluster = fbm(x, yy, 34, seed + 2) + 0.1 * smooth(90, 10, yy - y);
    if (cluster < 0.6) return;
    const [gx, gy] = [Math.floor(x / 5), Math.floor(yy / 5)];
    const r = 1 + hash(gx, gy, seed + 3) * 1.5;
    const d = Math.hypot(x + 0.5 - (gx + 0.5) * 5, yy + 0.5 - (gy + 0.5) * 5);
    if (d < r) return R.touch(x, yy, { sink: d < 0.8 && r > 1.6 ? 0.6 : -2 + d / r, mat: 'craca', tone: d < 0.8 && r > 1.6 ? -0.3 : 0 });
    if (cluster > 0.68) R.touch(x, yy, { mat: 'algaEscura', tone: (noise(x, yy, 3, seed + 4) - 0.5) * 0.2, sink: -0.6 });
  });
}
