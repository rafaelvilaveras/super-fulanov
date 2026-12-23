// Obras d'água, em relevo: arcos de tijolo, comportas, bocas de esgoto, adufas, réguas de maré, escadas de ferro e
// passeios com guarda-corpo. Servem às galerias e à grande eclusa (Canais) e às Cisternas. `h0` = quanto a peça avança.
import { alongOgive, ogive } from './architecture.mjs';
import { bars } from './ironwork.mjs';
import { fbm, hash, noise, smooth } from './noise.mjs';
import { planking } from './skins.mjs';

/** Volta de tijolos de um arco: altura de cada uma e largura do tijolo */
const RING = 10;
const BRICK = 7;
const rusty = (seed) => (x, y) => (fbm(x, y, 11, seed) > 0.54 ? 'ferrugem' : 'ferro');

/**
 * Arco de tijolo com `rings` voltas, chave e impostas de pedra e, dali para baixo, cunhais até `bottom`. Devolve a função
 * do vão (positiva dentro).
 */
export function brickArch(R, cx, half, spring, rise, bottom, { rings = 2, h0 = 1, seed = 1, key = true, quoin = 21 } = {}) {
  const gap = ogive(cx, spring, half, rise);
  const band = rings * RING;
  R.area(cx - half - Math.max(band, quoin) - 8, spring - rise - band - 9, cx + half + Math.max(band, quoin) + 9, bottom, (x, y) => {
    const q = -gap(x + 0.5, y + 0.5);
    if (q < 0) return;
    const side = x < cx ? 1 : 2;
    // Imposta: a laje em que o arco se apoia
    if (Math.abs(y - spring) < 6 && q < band + 6) {
      const v = y - spring + 6;
      return R.max(
        x,
        y,
        h0 + 6.5 - (v < 1 || v > 9 ? 1.6 : 0) - (q > band + 4 ? 1.4 : 0) + (fbm(x, y, 7, seed) - 0.5) * 1.4,
        'pedraClara',
        v < 3 ? 0.1 : -0.02,
      );
    }
    if (y >= spring) {
      const v = (y - spring) % 15;
      const row = Math.floor((y - spring) / 15);
      const long = (row + side) % 2 ? quoin * 0.62 : quoin;
      if (q > long) return;
      const chip = fbm(x, y, 6, seed + row) > 0.74 ? 1.6 : 0;
      const h =
        h0 +
        4.4 +
        (hash(row, side, seed) - 0.5) * 1.3 +
        (fbm(x, y, 8, seed) - 0.5) * 1.5 -
        chip -
        (v < 1 ? 2.2 : v < 2 || v > 13 ? 0.7 : 0) -
        (long - q < 1 ? 1.6 : 0);
      return R.max(x, y, h, fbm(x, y * 0.5, 34, seed + 9) > 0.62 ? 'pedraUmida' : 'pedraClara', (hash(row, side, seed + 1) - 0.5) * 0.12);
    }
    const top = Math.abs(x + 0.5 - cx);
    if (key && top < 8 + q * 0.14 && q < band + 6)
      return R.max(x, y, h0 + 7.4 - (top > 6.6 + q * 0.14 ? 1.6 : 0) + (fbm(x, y, 7, seed + 3) - 0.5) * 1.4, 'pedraClara', 0.05 - q * 0.003);
    if (q > band) return;
    const ring = Math.floor(q / RING);
    const s = alongOgive(x + 0.5, y + 0.5, cx, spring, half, rise) * (1 + (ring * RING) / half) + 7000 + (ring % 2) * 3.5;
    const n = Math.floor(s / BRICK);
    const joint = s % BRICK < 1 || q % RING < 1;
    const id = n * 31 + ring * 7 + side;
    const h = h0 + 3 + ring * 0.5 + (hash(id, 1, seed) - 0.5) * 1.4 + (noise(x, y, 3, seed) - 0.5) - (joint ? 1.8 : 0);
    R.max(x, y, h, joint ? 'junta' : hash(id, 2, seed) < 0.24 ? 'tijoloEscuro' : 'tijolo', (hash(id, 3, seed) - 0.5) * 0.18);
  });
  return gap;
}
/** Vão em arco de tijolo aberto para a paisagem; `depth` = grossura do muro que aparece à esquerda e em cima; `barred` = com grade */
export function culvert(R, cx, half, spring, rise, bottom, { depth = 9, barred = false, broken = 0.3, sill = 0, seed = 1, ...opts } = {}) {
  if (!R.touches(cx - half - 40, spring - rise - 40, cx + half + 40, bottom)) return;
  const gap = brickArch(R, cx, half, spring, rise, bottom, { seed, ...opts });
  R.area(cx - half - 1, spring - rise - 2, cx + half + 2, bottom, (x, y) => {
    if (gap(x + 0.5, y + 0.5) <= 0) return;
    if (gap(x + 0.5 - depth, y + 0.5 - depth * 0.42) > 0) return R.clear(x, y);
    const joint = y % 9 === 0 || (x + (Math.floor(y / 9) % 2) * 6) % 13 === 0;
    R.set(x, y, -4 + (fbm(x, y, 8, seed) - 0.5) * 1.5 - (joint ? 1.4 : 0), 'tijoloEscuro', -0.16);
  });
  if (sill)
    R.area(cx - half, bottom - sill, cx + half + 1, bottom, (x, y) => {
      const v = y - (bottom - sill);
      R.set(
        x,
        y,
        1.2 + (v < 6 ? 3 : 0) - ((x + 8) % 34 < 1 ? 1.6 : 0) + (fbm(x, y, 8, seed + 4) - 0.5) * 1.6,
        v < 6 ? 'pedraClara' : 'pedra',
        v < 1 ? 0.08 : 0,
      );
    });
  if (barred) bars(R, [cx - half, spring - rise, cx + half + 1, bottom - sill], gap, { step: 15, broken, cross: [0.3, 0.74], seed });
}

/** Pilastra de tijolo com cunhais, base e capitel de pedra; `half` = meia largura */
export function pilaster(R, cx, y0, y1, half, { seed = cx, h0 = 3.5 } = {}) {
  R.area(cx - half - 7, y0, cx + half + 8, y1, (x, y) => {
    const u = Math.abs(x + 0.5 - cx);
    const [t, b] = [y - y0, y1 - 1 - y];
    const rough = (fbm(x, y, 7, seed) - 0.5) * 1.5;
    if (t < 14) {
      const out = t < 5 ? 6 : t < 9 ? 3.6 : 1.4;
      if (u < half + out)
        R.max(x, y, h0 + 3 + out * 0.55 + rough - (t === 0 || t === 5 || t === 9 ? 1.2 : 0), 'pedraClara', t < 2 ? 0.1 : 0.02 - t * 0.008);
      return;
    }
    if (b < 22) {
      const out = b < 14 ? 5 : 2.4;
      if (u < half + out)
        R.max(
          x,
          y,
          h0 + 3 + out * 0.5 + rough - (b === 14 || b === 21 ? 1.2 : 0),
          fbm(x, y, 20, seed + 4) > 0.56 ? 'pedraUmida' : 'pedraClara',
          b < 14 ? -0.02 : 0.05,
        );
      return;
    }
    if (u > half) return;
    const course = Math.floor((t - 14) / 17);
    const v = (t - 14) % 17;
    const long = course % 2 ? half * 0.34 : half * 0.62;
    if (half - u < long) {
      const id = course * 2 + (x < cx ? 0 : 1);
      const h = h0 + 3.6 + (hash(id, 1, seed) - 0.5) * 1.2 + rough - (v < 1 ? 2 : 0) - (half - u > long - 1 ? 1.4 : 0) - (half - u < 1.6 ? 1.2 : 0);
      return R.max(x, y, h, fbm(x, y * 0.5, 40, seed + 5) > 0.64 ? 'pedraUmida' : 'pedraClara', (hash(id, 2, seed) - 0.5) * 0.12);
    }
    const row = Math.floor(y / 8.5);
    const s = x + (row % 2) * 7 + 700;
    const joint = y - row * 8.5 < 1 || s % 14 < 1;
    const id = row * 53 + Math.floor(s / 14);
    R.max(
      x,
      y,
      h0 + 1.6 + (hash(id, 3, seed) - 0.5) * 1.3 + (noise(x, y, 3, seed) - 0.5) - (joint ? 1.7 : 0),
      joint ? 'junta' : hash(id, 4, seed) < 0.2 ? 'tijoloEscuro' : 'tijolo',
      (hash(id, 5, seed) - 0.5) * 0.16,
    );
  });
}

/** Arquinhos salientes que seguram uma cornija (modilhões de tijolo) */
export function corbels(R, x0, x1, y, { step = 18, wide = 10, tall = 11, h0 = 2, seed = 1 } = {}) {
  R.area(x0, y, x1, y + tall, (x, yy) => {
    const [u, v] = [(x - x0 + 4000) % step, yy - y];
    if (u >= wide - v * 0.36) return;
    const k = Math.floor((x - x0) / step);
    R.max(
      x,
      yy,
      h0 + 5.4 - v * 0.42 - (v % 6 === 5 ? 1.2 : 0) + (hash(k, 1, seed) - 0.5),
      hash(k, 2, seed) < 0.3 ? 'tijoloEscuro' : 'tijolo',
      (hash(k, 3, seed) - 0.5) * 0.14 - v * 0.01,
    );
  });
}

/** Passeio ao longe: laje com modilhões e guarda-corpo de ferro fundido, entre x0 e x1; `y` = linha do piso */
export function promenade(R, x0, x1, y, { rail = 27, seed = 1, h0 = 4 } = {}) {
  R.area(x0, y, x1, y + 11, (x, yy) => {
    const v = yy - y;
    R.max(
      x,
      yy,
      h0 + (v < 5 ? 5 : 2.4) - ((x + 9) % 42 < 1 ? 1.6 : 0) + (fbm(x, yy, 8, seed) - 0.5) * 1.4,
      'pedraClara',
      v < 1 ? 0.12 : v < 5 ? 0.02 : -0.1,
    );
  });
  corbels(R, x0, x1, y + 11, { seed, h0: h0 - 3 });
  if (!rail) return;
  const skin = rusty(seed);
  R.area(x0, y - rail, x1, y, (x, yy) => {
    const up = y - yy;
    const u = (x - x0 + 6) % 64;
    const post = Math.abs(u - 6);
    if (post < (up > rail - 4 || up < 4 ? 3.4 : 2.2)) return R.max(x, yy, h0 + 5 - post * 0.5, skin(x, yy), 0.02);
    if (up > rail - 3 || (up > 3 && up < 6)) return R.max(x, yy, h0 + 3.6, skin(x, yy), up > rail - 2 ? 0.1 : -0.04);
    // Balaústres finos com uma argola no meio
    const w = (x - x0) % 9;
    const ring = Math.abs(Math.hypot(w - 4, up - rail * 0.62) - 3.2) < 0.8;
    if (w === 4 || ring) R.max(x, yy, h0 + 2.4, skin(x, yy), -0.05);
  });
}

/**
 * Folha de comporta encostada na parede: montantes e travessas de carvalho, tábuas, cintas de ferro, tirante em diagonal e
 * a adufa embaixo. `hinge` = lado do eixo (-1 esquerda, 1 direita).
 */
export function lockGate(R, x0, x1, y0, y1, { hinge = -1, seed = 1, h0 = 4 } = {}) {
  const [w, PANEL] = [x1 - x0, 88];
  const wood = (x, y, k) => (fbm(x, y, 16, seed + k) > 0.57 ? 'madeira2' : 'madeira');
  R.area(x0, y0, x1, y1, (x, y) => {
    const u = hinge < 0 ? x - x0 : x1 - 1 - x;
    const v = (y - y0) % PANEL;
    const k = Math.floor((y - y0) / PANEL);
    const post = u < 16 ? [8, 8] : u >= w - 13 ? [w - 6.5, 6.5] : null;
    if (post) {
      const q = Math.abs(u + 0.5 - post[0]) / (post[1] + 0.4);
      const grain = (noise(x * 1.4, y * 0.09, 2, seed) - 0.5) * 2;
      return R.set(x, y, h0 + 4 + Math.sqrt(Math.max(0, 1 - q * q)) * 5 + grain, wood(x * 2, y * 0.2, 1), -0.02);
    }
    if (v < 15 || y > y1 - 14) {
      const q = Math.abs((y > y1 - 14 ? y1 - y - 7 : v - 7.5) / 8);
      return R.set(
        x,
        y,
        h0 + 3 + Math.sqrt(Math.max(0, 1 - q * q)) * 4 + (noise(x * 0.09, y * 1.4, 2, seed + k) - 0.5) * 2,
        wood(x * 0.2, y * 2, 2),
        0.02,
      );
    }
    // Tábuas em pé, calafetadas
    const b = (u - 16) % 11;
    const id = Math.floor((u - 16) / 11) + k * 17;
    if (b < 1) return R.set(x, y, h0 - 2, 'breu', 0.05);
    R.set(
      x,
      y,
      h0 + Math.sin((b / 11) * Math.PI) * 1.4 + (noise(x * 1.5, y * 0.11, 2, seed + id) - 0.5) * 1.8,
      wood(x * 2 + id * 9, y * 0.3, 3),
      (hash(id, 1, seed) - 0.5) * 0.18 - 0.06,
    );
  });
  const skin = rusty(seed + 5);
  const plate = (xa, xb, ya, yb, h, bolt) =>
    R.area(Math.min(xa, xb), ya, Math.max(xa, xb), yb, (x, y) => {
      const at = Math.abs(x - xa);
      const stud = Math.abs(y - (ya + yb - 1) / 2) < 1.4 && at % bolt > bolt / 2 - 2 && at % bolt < bolt / 2 + 1;
      R.max(x, y, h + (stud ? 1.8 : 0) - (y === ya || y === yb - 1 ? 1 : 0), skin(x, y), stud ? 0.12 : -0.02);
    });
  const [near, dir] = hinge < 0 ? [x0, 1] : [x1, -1];
  for (let y = y0, k = 0; y < y1 - 20; y += PANEL, k++) {
    plate(near, near + dir * 42, y + 4, y + 12, h0 + 9.6, 12); // cinta do eixo
    plate(near + dir * (w - 24), near + dir * w, y + 5, y + 11, h0 + 8.6, 10);
    // Tirante: sobe do pé da folha até o eixo, de painel em painel
    if (k % 2 === 0 && y + PANEL * 2 < y1)
      for (let i = 0; i < PANEL * 2 - 14; i++) {
        const t = i / (PANEL * 2 - 14);
        const cx = near + dir * (14 + t * (w - 24));
        for (let q = -2; q <= 1; q++) R.max(Math.round(cx) + q, y + 10 + i, h0 + 6.6 - Math.abs(q + 0.5) * 0.8, skin(cx, y + i), -0.03);
      }
  }
  // Adufa: chapa que corre em trilhos, com a haste até em cima
  const [cx, foot] = [Math.round(near + dir * w * 0.56), y1 - 26];
  for (let y = y0 + 6; y < foot - 50; y++)
    for (let q = -2; q <= 2; q++) R.max(cx + q, y, h0 + 7.4 - Math.abs(q) * 0.7 + (y % 5 === 0 ? 0.9 : 0), skin(cx + q, y), 0.02);
  R.area(cx - 22, foot - 54, cx + 23, foot, (x, y) => {
    const [u, v] = [Math.abs(x - cx), y - foot + 54];
    if (u > 18) return R.max(x, y, h0 + 7, skin(x, y), 0.02);
    const rib = v % 17 < 3 || u < 2;
    const stud = v % 17 === 1 && u % 6 === 4 ? 1.2 : 0;
    R.max(x, y, h0 + 4.6 + (rib ? 1.8 : 0) + stud, skin(x, y), rib ? 0.03 : -0.06);
  });
}

/** Boca de esgoto redonda, com aro de pedra, breu dentro e o limo do que escorre; `grate` = grade partida */
export function outfall(R, cx, cy, r, { grate = true, spout = true, seed = 1, h0 = 2 } = {}) {
  const rim = Math.round(r * 0.5) + 4;
  R.area(cx - r - rim - 2, cy - r - rim - 2, cx + r + rim + 3, cy + r + rim + 26, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const d = Math.hypot(dx, dy);
    if (d < r) {
      const inner = Math.hypot(dx - 3, dy - 2) / r; // a parede do cano aparece em cima e à esquerda
      const wet = dy > r * 0.42;
      if (wet) return R.set(x, y, -3 + (noise(x * 0.4, y, 3, seed) - 0.5) * 2, 'limo', -0.2 + 0.5 * smooth(r * 0.4, r, dy));
      return R.set(x, y, -8 + smooth(0.8, 1.05, inner) * 5, inner > 0.84 ? 'pedraUmida' : 'breu', inner > 0.84 ? -0.2 : 0);
    }
    if (d < r + rim) {
      const turn = ((Math.atan2(dy, dx) / (Math.PI * 2) + 1) * 14 + 0.5) % 14;
      const f = Math.abs((turn % 1) - 0.5) * 2;
      const q = d - r;
      const h =
        h0 +
        4.6 -
        (q < 1.4 || q > rim - 1.6 ? 1.6 : 0) -
        (f > 0.9 ? 1.8 : 0) +
        (hash(Math.floor(turn), 1, seed) - 0.5) * 1.3 +
        (fbm(x, y, 7, seed) - 0.5) * 1.4;
      return R.max(
        x,
        y,
        h,
        dy > r * 0.5 && Math.abs(dx) < r * 0.8 ? 'limo' : hash(Math.floor(turn), 2, seed) < 0.3 ? 'pedra' : 'pedraClara',
        (hash(Math.floor(turn), 3, seed) - 0.5) * 0.12,
      );
    }
    // Limo que escorre embaixo
    const v = dy - r - rim;
    const long = 34 * fbm(x, 2, 5, seed) * (1 - (dx / r) ** 2);
    if (v > -4 && v < long) R.max(x, y, h0 - 0.8 + noise(x, y * 0.3, 3, seed), 'limo', -0.06 - 0.1 * (v / long));
  });
  if (grate)
    for (let k = -1; k <= 1; k++) {
      const x = Math.round(cx + k * r * 0.5);
      const half = Math.sqrt(r * r - (x - cx) ** 2);
      const cut = hash(k, 5, seed) < 0.45 ? half * (0.2 + hash(k, 6, seed) * 0.7) : -half; // a barra partida só tem o pedaço de cima
      for (let y = Math.round(cy - half); y < cy - cut; y++)
        for (let q = 0; q < 3; q++) R.max(x + q - 1, y, h0 + 2 - Math.abs(q - 1) * 0.9, rusty(seed + k)(x, y));
    }
  if (!spout) return;
  // Bica: a laje por onde a água salta
  R.area(cx - r * 0.72, cy + r - 5, cx + r * 0.72 + 1, cy + r + 5, (x, y) => {
    const v = y - cy - r + 5;
    R.max(x, y, h0 + 8.4 - v * 0.28 + (fbm(x, y, 6, seed + 2) - 0.5) * 1.6, v < 3 ? 'limo' : 'pedraClara', v < 2 ? 0.1 : -0.06);
  });
}

/** Régua de maré: tábua esmaltada, branca e preta, com um traço a cada 8 px e uma casa cheia a cada 32 */
export function tideGauge(R, cx, y0, y1, { seed = 1, h0 = 5 } = {}) {
  R.area(cx - 9, y0, cx + 10, y1, (x, y) => {
    const [u, v] = [x - cx, y - y0];
    const edge = Math.min(u + 9, 9 - u, v, y1 - 1 - y);
    const chip = fbm(x, y, 7, seed) > 0.7;
    const bolt = Math.abs(u) < 2 && v % 96 > 44 && v % 96 < 48;
    if (bolt) return R.max(x, y, h0 + 3.4, 'ferrugem');
    if (edge < 2) return R.max(x, y, h0 + 2.2 - (edge < 1 ? 1 : 0), rusty(seed)(x, y));
    const half = Math.floor(v / 32) % 2;
    const mark = (half ? u < -1 : u > 0 && u < 8) || (v % 8 < 2 && (half ? u >= -1 && u < 4 : u <= 0 && u > -5));
    R.max(x, y, h0 + 1.2 - (chip ? 0.9 : 0), chip ? 'ferrugem' : mark ? 'piche' : 'esmalte', 0);
  });
}

/** Adufa de parede: moldura com a chapa a meia altura, o fuso e o volante em cima */
export function sluice(R, cx, floor, { half = 25, tall = 66, seed = 1, h0 = 3 } = {}) {
  const skin = rusty(seed);
  const top = floor - tall;
  R.area(cx - half - 7, top - 8, cx + half + 8, floor, (x, y) => {
    const u = Math.abs(x + 0.5 - cx);
    const v = y - top;
    if (u > half || v < 0) {
      const block = Math.floor((y + (u > half ? 0 : 5)) / 13);
      const seam = u > half ? (y + 0) % 13 === 0 : (x + 7) % 17 === 0;
      return R.max(x, y, h0 + 4.6 - (seam ? 1.7 : 0) + (hash(block, 1, seed) - 0.5) + (fbm(x, y, 7, seed) - 0.5) * 1.3, 'pedraClara', 0.02);
    }
    if (v > tall * 0.62) {
      // Por baixo da chapa sai um lençol de água
      return R.set(x, y, -5, v > tall - 7 ? 'limo' : 'breu', 0.02);
    }
    const rib = v % 15 < 3 || u % 16 < 2;
    R.set(x, y, h0 - 1 + (rib ? 1.9 : 0) + (v % 15 === 1 && Math.floor(u) % 8 === 5 ? 1.2 : 0), skin(x, y), rib ? 0.03 : -0.07);
  });
  for (let y = top - 44; y < top + 6; y++)
    for (let q = -2; q <= 2; q++) R.max(cx + q, y, h0 + 5 - Math.abs(q) * 0.8 + ((y + q) % 4 === 0 ? 1.1 : 0), skin(cx, y), 0.04);
  R.area(cx - 17, top - 62, cx + 18, top - 27, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - top + 44];
    const d = Math.hypot(dx, dy);
    const a = Math.atan2(dy, dx) + 0.3;
    const spoke = Math.abs(Math.sin(a * 2.5)) * d < 1.5;
    if (Math.abs(d - 14) < 2.3) R.max(x, y, h0 + 9 - Math.abs(d - 14) * 0.9, 'ferro', 0.05);
    else if (d < 3.6 || (d < 13 && spoke)) R.max(x, y, h0 + (d < 3.6 ? 10 : 7.4), 'ferro');
  });
}

/** Escada de mão de ferro, chumbada na parede */
export function rungs(R, cx, y0, y1, { half = 9, seed = 1, h0 = 4 } = {}) {
  const skin = rusty(seed);
  for (let y = y0; y < y1; y++)
    for (const s of [-half, half])
      for (let q = -1; q <= 1; q++) R.max(cx + s + q, y, h0 + 2.4 - Math.abs(q) + ((y - y0) % 48 < 3 ? 1.2 : 0), skin(cx + s, y), 0.02);
  for (let y = y0 + 6; y < y1; y += 12) {
    if (hash(y, 1, seed) < 0.08) continue; // degrau que caiu
    for (let x = cx - half + 1; x < cx + half; x++) for (let q = 0; q < 2; q++) R.max(x, y + q, h0 + 1.6 - q * 0.6, skin(x, y), q ? -0.08 : 0.08);
  }
}

/** Meia-lua gradeada no alto da parede: o respiro da rua */
export function lunette(R, cx, half, base, { seed = 1 } = {}) {
  culvert(R, cx, half, base - 4, half * 0.96, base + 9, { rings: 1, seed, sill: 9, depth: 6, barred: true, broken: 0.12, quoin: 10 });
}

/** Tampa de alçapão ou portão de tábuas com cintas, sem moldura */
export function hatch(R, x0, y0, x1, y1, { seed = 1, h0 = 3 } = {}) {
  R.area(x0, y0, x1, y1, (x, y) => {
    const p = planking(y, x, seed, { row: 9, long: 200, mats: ['madeira', 'madeira2'] });
    const strap = Math.abs(((y - y0) % 34) - 9) < 3;
    R.set(x, y, h0 + (strap ? 2.4 : p.h), strap ? rusty(seed)(x, y) : p.mat, strap ? 0 : p.tone);
  });
}
