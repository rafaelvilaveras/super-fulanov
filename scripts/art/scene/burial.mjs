// Peças do cemitério (Campo Santo): a terra cortada, com raízes, ossos e caixões enterrados; o fundo das covas; e a fachada
// dos jazigos de família.
import { column, cornice, skull, wall as stoneWall } from './architecture.mjs';
import { ledge } from './bulwarks.mjs';
import { fbm, hash, noise, smooth } from './noise.mjs';
import { curve, taper } from './organic.mjs';
import { doorway, shutDoor } from './ornaments.mjs';
import { TILE as T } from './plan.mjs';

/** Terra de cova: torrões, seixos e camadas tortas. (x, y, depth) => { h, mat, tone }, com `depth` = px abaixo do chão */
function soil(seed) {
  const CELL = 17;
  const out = { h: 0, mat: 'terra', tone: 0 }; // reaproveitado: ler antes da próxima consulta
  return (x, y, depth) => {
    const wave = depth + (fbm(x, 3, 120, seed) - 0.5) * 34;
    const layer = wave < 24 ? 0 : 1 + (Math.floor((wave - 24) / 31) % 2);
    const damp = fbm(x, y, 30, seed + 1);
    out.mat = layer === 0 || damp > 0.64 ? 'terraEscura' : 'terra';
    out.h = 3 + (fbm(x, y, 13, seed + 2) - 0.5) * 6 + (noise(x, y, 3, seed + 3) - 0.5) * 1.1;
    out.tone = (layer === 2 ? -0.07 : 0) + (fbm(x, y, 70, seed + 4) - 0.5) * 0.12;
    const [gx, gy] = [Math.floor(x / CELL), Math.floor(y / CELL)];
    if (hash(gx, gy, seed + 5) < 0.34) {
      const [rx, ry] = [2 + hash(gx, gy, seed + 6) * 4.4, 1.7 + hash(gx, gy, seed + 7) * 2.6];
      const [cx, cy] = [gx * CELL + rx + hash(gx, gy, seed + 8) * (CELL - 2 * rx), gy * CELL + ry + hash(gx, gy, seed + 9) * (CELL - 2 * ry)];
      const q = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
      if (q < 1) {
        out.mat = hash(gx, gy, seed + 10) < 0.5 ? 'pedraClara' : 'pedraUmida';
        out.h += 1.6 + Math.sqrt(1 - q) * 2.6;
      }
    }
    return out;
  };
}

/** Raiz fina que desce torta */
function rootlet(R, x, y, long, seed, h0) {
  const points = [[x, y]];
  for (let i = 1; i <= 5; i++)
    points.push([x + (hash(seed, i, 3) - 0.5) * long * 0.5 * (i / 5) + (hash(seed, 9) - 0.5) * long * 0.7 * (i / 5), y + (long * i) / 5]);
  taper(R, curve(points), 1 + hash(seed, 8) * 1.1, 0.5, { h0, mat: 'casca', seed, grain: 1, tone: -0.05 });
}

/**
 * Caixão enterrado, visto de lado; o alto da tampa em (x0, y). `state`: 'shut' (fechado), 'rotten' (as tábuas cederam e se vê
 * quem está dentro) ou 'risen' (tampa arrombada, e o buraco por onde o morto subiu até `roof`)
 */
function casket(R, x0, y, { long = 78, tall = 24, seed = 1, state = 'shut', tone = -0.18, roof = y - 40 }) {
  const cx = x0 + long * 0.62;
  if (state === 'risen')
    R.area(cx - 26, roof, cx + 26, y + 8, (x, yy) => {
      const t = (yy - roof) / (y + 6 - roof);
      const mid = cx + Math.sin(t * 4 + seed) * 5 + (1 - t) * 9;
      const half = 7 + t * 6 + (fbm(x * 0.2, yy, 9, seed) - 0.5) * 7;
      const u = Math.abs(x + 0.5 - mid) / half;
      if (u < 1) R.set(x, yy, -1 - 3 * (1 - u * u), 'breu', tone + 0.1);
      else if (u < 1.35) R.touch(x, yy, { tone: -0.14, sink: 1.4 });
    });
  R.area(x0 - 3, y - 2, x0 + long + 3, y + tall, (x, yy) => {
    const [u, v] = [x - x0, yy - y];
    const rim = Math.min(u + 2, long + 1 - u);
    const lid = v < 6;
    if (v < (rim < 7 ? 1 : -1)) return; // a tampa sobe um degrau no meio
    if (!lid && (u < 1 + (v - 6) * 0.14 || u > long - 2 - (v - 6) * 0.14)) return;
    const gone =
      state === 'rotten'
        ? fbm(x, yy, 17, seed + 3) * 1.2 - Math.abs(u / long - 0.5) * 0.9 - Math.abs(v / tall - 0.5) * 0.5 > 0.3
        : state === 'risen' && Math.abs(u - long * 0.62) < 15 + (hash(x >> 1, 4, seed) - 0.5) * 9 && v < 9 + (hash(x >> 2, 5, seed) - 0.5) * 6;
    if (gone) return R.set(x, yy, -2, 'breu', tone + 0.08);
    const strap = Math.abs(u - long * 0.14) < 2 || Math.abs(u - long * 0.86) < 2;
    const grain = (noise(x * 0.13, yy * 1.3 + seed * 5, 2, seed) - 0.5) * 1.6;
    if (strap) return R.set(x, yy, (lid ? 11 : 9.4) + ((yy + seed) % 7 < 2 ? 0.9 : 0), fbm(x, yy, 9, seed) > 0.5 ? 'ferrugem' : 'ferro', tone + 0.04);
    if (lid) return R.set(x, yy, 9.4 - (v < 1 ? 1.2 : 0) - (v > 4 ? 1.8 : 0) + grain, 'madeira', tone + (v < 2 ? 0.14 : 0.03));
    const seam = v === 12 || v === 18;
    R.set(x, yy, 7.6 + grain - (seam ? 2 : 0) - (v > tall - 3 ? 1.6 : 0), seam ? 'breu' : 'madeira2', tone + (v < 8 ? -0.12 : 0));
  });
  // Argolas
  for (const at of [0.33, 0.67]) {
    if (state !== 'shut') continue;
    R.area(x0 + long * at - 6, y + 9, x0 + long * at + 7, y + 20, (x, yy) => {
      const d = Math.hypot(x + 0.5 - x0 - long * at, (yy + 0.5 - y - 13.5) * 1.2);
      if (Math.abs(d - 3.8) < 1) R.max(x, yy, 10.6, 'ferro', tone + 0.12);
    });
  }
  if (state === 'rotten') {
    skull(R, x0 + long * 0.33, y + tall * 0.52, 5.4, 2, 1, tone + 0.12);
    for (let i = 0; i < 5; i++)
      taper(
        R,
        curve([
          [x0 + long * 0.46 + i * 5, y + 8],
          [x0 + long * 0.49 + i * 5, y + 13],
          [x0 + long * 0.45 + i * 5, y + 18],
        ]),
        1,
        0.8,
        { h0: 2, seed: seed + i, tone: tone + 0.06 },
      );
    taper(
      R,
      [
        [x0 + long * 0.72, y + 17],
        [x0 + long * 0.86, y + 16],
      ],
      1.3,
      1.1,
      { h0: 2, seed: seed + 9, tone: tone + 0.06 },
    );
  }
}

/** Escurece devagar: o que está enterrado tem de aparecer */
const DEEP = 138;
/** Até onde o relevo da terra vai; daqui para dentro ela vira só sombra */
const FLAT = 104;
/**
 * Terra do cemitério vista em corte. `region.buried` = o que está enterrado: ['shut' | 'rotten' | 'risen', x (tiles), px
 * abaixo do chão, semente] ou ['skull' | 'bones', ...]
 */
export function loam(R, look, { w, inside, top }, [x0, y0, x1, y1], { buried = [] }) {
  const seed = look.seed + 1101;
  const at = soil(seed);
  const shade = (d) => -0.1 * smooth(12, 50, d) - 0.52 * smooth(48, DEEP, d);
  R.area(x0, y0, x1, y1, (x, y) => {
    const i = y * w + x;
    const d = inside[i];
    if (!d) return;
    const under = top[i];
    if (under > d + 0.5 && under > 12 && d < (fbm(x, y, 9, seed) - 0.4) * 11) return; // beirada esfarelada
    if (d > DEEP) return R.set(x, y, 0, 'terraEscura', -0.6);
    const s = at(x, y, Math.min(under, 400));
    R.set(x, y, (s.h - 2.6 * (1 - smooth(0, 5, d))) * (1 - smooth(FLAT - 30, FLAT, d)), s.mat, s.tone + shade(d));
  });
  // Raízes debaixo do capim
  for (let k = Math.floor(x0 / 38); k * 38 < x1; k++) {
    if (hash(k, 21, seed) < 0.4) continue;
    const x = Math.round((k + hash(k, 22, seed)) * 38);
    const from = floorAt(top, w, x, y0, y1);
    if (from !== null) rootlet(R, x, from + 8, 14 + hash(k, 23, seed) * 34, seed + k, 6.5);
  }
  for (const [kind, tx, down, id] of buried) {
    const x = Math.round(tx * T);
    const from = floorAt(top, w, x, y0, y1);
    if (from === null) throw new Error(`nada enterrado: não há terra em ${tx}`);
    const y = from + down;
    const tone = shade(down + 8) - 0.02;
    if (kind === 'skull') skull(R, x, y, 5 + hash(id, 1) * 1.4, 4, hash(id, 2) < 0.5 ? 1 : -1, tone);
    else if (kind === 'bones') looseBones(R, x, y, id, tone);
    else casket(R, x, y, { state: kind, seed: id, tone, roof: from + 9 });
  }
}
/** Ossos soltos em volta de (x, y) */
export function looseBones(R, x, y, id, tone) {
  for (let i = 0; i < 4; i++) {
    const [a, bx, by] = [(hash(id, i, 5) - 0.5) * 1.6, x + (hash(id, i, 6) - 0.5) * 34, y + (hash(id, i, 7) - 0.5) * 14];
    const half = 5 + hash(id, i, 8) * 5;
    taper(
      R,
      [
        [bx - Math.cos(a) * half, by - Math.sin(a) * half],
        [bx + Math.cos(a) * half, by + Math.sin(a) * half],
      ],
      0,
      0,
      { h0: 5, seed: id + i, tone, radius: (t) => (t < 0.12 || t > 0.88 ? 2 : 1.2) },
    );
  }
}
/** Linha do chão (px) na coluna `x`, entre y0 e y1: onde a rocha começa por baixo de um vão; null se não houver */
export function floorAt(top, w, x, y0, y1) {
  for (let y = y0; y < y1; y++) if (top[y * w + x] === 0 && y > 0 && top[(y + 1) * w + x] === 1) return y;
  return null;
}

/** Fundo de uma cova: a mesma terra, com os sulcos da pá e as raízes cortadas */
export function graveWall(R, x0, y0, x1, y1, { seed = 1, where } = {}) {
  const at = soil(seed + 77);
  R.area(x0, y0, x1, y1, (x, y) => {
    if (where && !where(x, y)) return;
    const s = at(x, y, y - y0);
    const lean = x + (y - y0) * 0.22 + (fbm(x, y, 40, seed + 5) - 0.5) * 16;
    const groove = Math.abs((((lean % 19) + 19) % 19) / 19 - 0.5) * 2; // cada golpe da pá deixa uma canoa comprida
    const kept = smooth(0.44, 0.62, fbm(x, y * 0.6, 34, seed + 6)); // e em alguns lugares a terra já desmoronou
    R.set(x, y, s.h * 0.8 - (1 - groove * groove) * 2.4 * kept, s.mat, s.tone - 0.04 - 0.08 * smooth(0, y1 - y0, y - y0));
  });
  for (let k = 0; k < (x1 - x0) / 26; k++)
    rootlet(R, x0 + 8 + hash(k, 1, seed) * (x1 - x0 - 16), y0 - 2, 14 + hash(k, 2, seed) * 30, seed * 7 + k, 3);
}

/** Pedestal de um monumento: soco, corpo de blocos com a lápide de letras gastas e a cornija em que se pisa */
export function plinthBlock(R, x0, y0, x1, y1, seed = 1) {
  const [CAP, SOLE] = [11, 10];
  const [cx, half] = [(x0 + x1) / 2, (x1 - x0) * 0.31];
  const [top, foot] = [y0 + CAP + 6, y1 - SOLE - 6];
  R.area(x0 + 5, y0 + CAP - 1, x1 - 5, y1 - SOLE + 1, (x, y) => {
    const edge = Math.min(x - x0 - 5, x1 - 6 - x);
    const wear = (fbm(x, y, 9, seed) - 0.5) * 1.8;
    const u = Math.abs(x + 0.5 - cx);
    if (u < half && y > top && y < foot) {
      const rim = Math.min(half - u, y - top, foot - y);
      if (rim < 3) return R.set(x, y, 8.4 - rim * 0.5 + wear, 'pedraClara', rim < 1 ? 0.06 : -0.06);
      const line = Math.floor((y - top - 4) / 6);
      const word = (y - top - 4) % 6 < 2 && u < half - 9 - (line % 2) * 7 && hash(Math.floor(x / 3), line, seed) < 0.66;
      return R.set(x, y, 5 + wear * 0.6 - (word ? 1.7 : 0), word ? 'junta' : 'pedraClara', -0.05);
    }
    const row = Math.floor((y - y0) / 15);
    const joint = (y - y0) % 15 < 1 || (x - x0 + (row % 2) * 17) % 35 < 1;
    R.set(
      x,
      y,
      7 + wear - (joint ? 1.8 : 0) - (edge < 2 ? 1.6 : 0),
      joint ? 'junta' : fbm(x, y * 0.6, 26, seed + 1) > 0.6 ? 'pedraUmida' : 'pedra',
      (hash(row, Math.floor((x + (row % 2) * 17) / 35), seed) - 0.5) * 0.12,
    );
  });
  ledge(R, x0, x1, y0, CAP, seed + 5);
  ledge(R, x0, x1, y1 - SOLE, SOLE, seed + 9, -0.06);
}

/**
 * Jazigo de família: paredes de pedra, frontão com um crânio de asas, duas colunas e a porta ('shut' ou 'open'). `half` =
 * meia largura, `tall` = do chão à cornija
 */
export function vault(R, cx, floor, { half = 78, tall = 122, seed = 1, door = 'shut', stones, where, moss = 0.2 }) {
  const top = floor - tall;
  const rise = Math.round(half * 0.56);
  if (!R.touches(cx - half - 16, top - rise - 24, cx + half + 16, floor)) return;
  stoneWall(R, cx - half, top, cx + half, floor, stones, { seed, moss, where, h0: 1.5 });
  // Frontão: a moldura, o fundo liso e o crânio com asas
  R.area(cx - half - 9, top - rise - 12, cx + half + 9, top + 2, (x, y) => {
    const u = Math.abs(x + 0.5 - cx) / (half + 9);
    const line = top - (rise + 8) * (1 - u);
    if (y < line) return;
    const rim = y - line;
    const wear = (fbm(x, y, 9, seed) - 0.5) * 1.8;
    if (rim < 9)
      return R.set(x, y, 7 + (rim > 3 && rim < 6 ? 1.6 : 0) - (rim < 1 ? 1.5 : 0) + wear, 'pedraClara', rim < 2 ? 0.14 : rim > 7 ? -0.14 : 0.02);
    R.set(x, y, 2.4 + wear, fbm(x, y, 30, seed + 2) > 0.58 ? 'pedraUmida' : 'pedra', -0.08);
  });
  const face = [cx, top - Math.round(rise * 0.34)];
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++)
      taper(
        R,
        curve([
          [face[0] + s * 8, face[1] - 1],
          [face[0] + s * (20 + i * 3), face[1] - 7 + i * 3],
          [face[0] + s * (35 - i * 4), face[1] - 4 + i * 4.4],
        ]),
        2.6,
        1,
        { h0: 4, mat: 'pedraClara', seed: seed + i },
      );
  skull(R, face[0], face[1], 7.4, 6, seed % 2 ? 1 : -1, -0.02);
  cornice(R, cx - half - 7, cx + half + 7, top - 2, 12, { seed, h0: 5 });
  // Cruz no alto
  const peak = top - rise - 8;
  R.area(cx - 9, peak - 24, cx + 9, peak + 4, (x, y) => {
    const [u, v] = [Math.abs(x + 0.5 - cx), y - peak + 24];
    if (u < 2.6 || (Math.abs(v - 8) < 2.6 && u < 8)) R.set(x, y, 7 - u * 0.2, 'pedraClara', 0.02);
  });
  for (const s of [-1, 1]) column(R, Math.round(cx + s * (half - 13)), top + 10, floor, 9, { flutes: 5, h0: 4, seed: seed + s });
  const args = [R, cx, Math.min(30, half * 0.4), floor - 58, 30, floor, { seed }];
  if (door === 'open') doorway(...args);
  else shutDoor(...args);
  // Degrau
  R.area(cx - half * 0.62, floor - 7, cx + half * 0.62, floor, (x, y) =>
    R.max(x, y, 9 + (y === floor - 7 ? -1 : 0) + (fbm(x, y, 8, seed) - 0.5) * 1.4, 'pedraClara', y < floor - 5 ? 0.12 : -0.06),
  );
}
