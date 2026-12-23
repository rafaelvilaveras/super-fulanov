// Peças da galeria do mercado, em relevo: ferro fundido pintado de verde, telhado de vidro, lojas de madeira com vitrine,
// tabuletas, lanternas de papel, azulejos, o mostrador do relógio visto por dentro e o salão dos arpoadores.
import { Ink } from './ink.mjs';
import { clamp, fbm, hash, noise, smooth } from './noise.mjs';
import { cornice } from './architecture.mjs';
import { bezier, taper } from './organic.mjs';
import { planking } from './skins.mjs';
import { rope } from './marine.mjs';
import { brickArch } from './waterworks.mjs';

/** Ferro pintado, com a ferrugem que aparece onde a tinta caiu */
export const enamel =
  (seed, limit = 0.63) =>
  (x, y) =>
    fbm(x, y, 13, seed) > limit ? 'ferrugem' : 'ferroPintado';
/** Meia-cana: altura de um cilindro de raio `r` a `u` px do eixo */
const round = (u, r) => Math.sqrt(Math.max(0, 1 - (u / (r + 0.3)) ** 2)) * r;

// ---------- ferro fundido ----------
/** Coluna esguia: pedestal oitavado, fuste canelado com anéis dourados e capitel de folhas; `r` = raio do fuste */
export function ironColumn(R, cx, y0, y1, r = 6, { seed = cx, h0 = 5, plinth = 26, capital = true, ring = 118 } = {}) {
  const skin = enamel(seed);
  const crown = capital ? 5 + Math.round(r * 2.6) : 0;
  R.area(cx - r * 2.6 - 2, y0, cx + r * 2.6 + 3, y1, (x, y) => {
    const u = x + 0.5 - cx;
    const a = Math.abs(u);
    const [t, b] = [y - y0, y1 - 1 - y];
    if (t < 5 && capital) {
      if (a < r * 2.4) R.max(x, y, h0 + 9 - (t === 0 || t === 4 ? 1.4 : 0) - a * 0.05, t === 2 ? 'dourado' : skin(x, y), t ? 0 : 0.12);
      return;
    }
    if (t < crown) {
      // Folhas que se abrem para cima
      const k = (t - 5) / (crown - 5);
      const half = r * (2.2 - 1.15 * smooth(0, 0.9, k));
      if (a >= half) return;
      const leaf = Math.abs((((u / half) * 2.5 + 10.5) % 1) - 0.5);
      const curl = k < 0.22 ? 1.8 : 0;
      R.max(x, y, h0 + 4 + round(u, half) * 0.5 + (0.5 - leaf) * 3.2 + curl, leaf < 0.1 && k > 0.2 ? 'dourado' : skin(x, y), -k * 0.05);
      return;
    }
    if (b < plinth) {
      const half = b < 5 ? r * 2.3 : b < plinth - 7 ? r * 1.8 : b < plinth - 4 ? r * 2.1 : r * 1.5;
      if (a >= half) return;
      const face = a < half * 0.52 ? 1.4 : 0;
      const panel = b > 8 && b < plinth - 10 && a < half * 0.36 ? -1.2 : 0;
      R.max(x, y, h0 + 5 + face + panel - (b === 5 ? 1.2 : 0), skin(x, y), b < 5 ? -0.04 : 0);
      return;
    }
    const v = (t + 34) % ring;
    const band = v < 9;
    const half = band ? r * (v > 2 && v < 6 ? 1.5 : 1.25) : r;
    if (a >= half) return;
    const turn = (Math.asin(clamp(u / half, -1, 1)) / Math.PI + 0.5) * 6;
    const flute = !band && turn - Math.floor(turn) < 0.3 ? 1.1 : 0;
    R.max(x, y, h0 + round(u, half) * 0.95 - flute + (band ? 1.4 : 0), band && v > 2 && v < 6 ? 'dourado' : skin(x, y));
  });
}

/** Viga em I com rosetas, entre x0 e x1; `y` = a face de cima */
export function ironBeam(R, x0, x1, y, { h0 = 6, seed = 1, tall = 13 } = {}) {
  const skin = enamel(seed + 3);
  R.area(x0, y, x1, y + tall, (x, yy) => {
    const v = yy - y;
    const lip = v < 3 || v > tall - 4;
    const u = (((x - x0) % 26) + 26) % 26;
    const d = Math.hypot(u - 13, v - (tall - 1) / 2);
    const rose = !lip && d < 3.4;
    R.max(
      x,
      yy,
      h0 + (lip ? 3 - (v === 2 || v === tall - 3 ? 0.8 : 0) : rose ? 2.6 - d * 0.4 : 0),
      rose ? 'dourado' : skin(x, yy),
      v === 0 ? 0.12 : lip ? 0 : -0.08,
    );
  });
}
/** Arco rendado debaixo de uma viga: o arco abatido e, nos cantos, argolas que diminuem; `drop` = altura nos apoios */
export function ironArch(R, xa, xb, y, drop, { h0 = 4, seed = 1 } = {}) {
  const [cx, half] = [(xa + xb) / 2, (xb - xa) / 2];
  const skin = enamel(seed + 9);
  const curve = (x) => y + drop * (1 - Math.sqrt(Math.max(0, 1 - ((x - cx) / half) ** 2)));
  R.area(xa, y, xb, y + drop + 6, (x, yy) => {
    const d = yy + 0.5 - curve(x + 0.5) - 3;
    // A espessura medida na perpendicular: nos apoios o arco fica quase de pé
    const slope = (curve(x + 1.5) - curve(x - 0.5)) / 2;
    if (Math.abs(d) < 3 * Math.min(4, Math.hypot(1, slope))) R.max(x, yy, h0 + 3.4 - (d > 0 ? 0.8 : 0), skin(x, yy), d < -1.6 ? 0.06 : -0.02);
  });
  // Argolas: cada uma tão grande quanto cabe entre a viga, a anterior e o arco
  const rim = Array.from({ length: 80 }, (_, i) => [xa + ((i + 0.5) / 80) * half, curve(xa + ((i + 0.5) / 80) * half)]);
  const rings = [];
  for (let at = xa + 3; at < cx - 6;) {
    let r = drop * 0.4;
    while (r > 2.4 && rim.some(([ax, ay]) => Math.hypot(ax - at - r, ay - y - r) < r + 0.6)) r -= 0.4;
    if (r <= 2.4) break;
    rings.push([at + r, r]);
    at += r * 2 - 1;
  }
  for (const s of [-1, 1])
    for (const [from, rr] of rings) {
      const [ox, oy] = [s < 0 ? from : xa + xb - from, y + rr];
      R.area(ox - rr - 1, oy - rr - 1, ox + rr + 2, oy + rr + 2, (x, yy) => {
        const d = Math.hypot(x + 0.5 - ox, yy + 0.5 - oy);
        if (Math.abs(d - rr + 1.2) < 1.3) R.max(x, yy, h0 + 2, skin(x, yy), -0.02);
        else if (rr > 6 && d < 2.2) R.max(x, yy, h0 + 2.6, 'dourado');
        else if (rr > 6 && d < rr - 1 && Math.abs(Math.abs(x + 0.5 - ox) - Math.abs(yy + 0.5 - oy)) < 0.9) R.max(x, yy, h0 + 1, skin(x, yy), -0.08);
      });
    }
}
/** Mão-francesa de volutas que segura uma sacada; `side` = para que lado ela sai da coluna */
export function bracket(R, x, y, side, reach = 34, { h0 = 5, seed = 1 } = {}) {
  const skin = enamel(seed + 5);
  const arm = (points, r, end) => taper(R, points, r, end, { h0, mat: (t, u) => skin(t * 60 + x, u * 4 + y), grain: 0.6, seed });
  arm(
    bezier(
      [x, y + reach * 1.15],
      [x + side * reach * 0.12, y + reach * 0.42],
      [x + side * reach * 0.42, y + reach * 0.12],
      [x + side * reach, y + 2],
    ),
    2.6,
    1.8,
  );
  arm(
    bezier(
      [x + side * reach * 0.3, y + reach * 0.34],
      [x + side * reach * 0.62, y + reach * 0.5],
      [x + side * reach * 0.66, y + reach * 0.12],
      [x + side * reach * 0.38, y + reach * 0.16],
    ),
    1.6,
    1,
  );
  R.area(x + side * reach * 0.44 - 3, y + reach * 0.2 - 3, x + side * reach * 0.44 + 4, y + reach * 0.2 + 4, (px, py) => {
    const d = Math.hypot(px + 0.5 - x - side * reach * 0.44, py + 0.5 - y - reach * 0.2);
    if (d < 2.8) R.max(px, py, h0 + 4 - d * 0.5, 'dourado');
  });
}

/**
 * Telhado de vidro visto de dentro, entre as linhas y0 (cumeeira) e y1 (calha): nervuras, terças que se juntam no alto,
 * vidros com reflexo e vidros quebrados. `ribs` = colunas (px) das nervuras grossas.
 */
export function glassRoof(R, x0, x1, y0, y1, ribs, { seed = 1, step = 30, broken = 0.3, h0 = 1 } = {}) {
  const skin = enamel(seed + 7);
  const rows = Array.from({ length: 7 }, (_, k) => y1 - (y1 - y0) * Math.sin((k / 6) * (Math.PI / 2)));
  R.area(x0, y0, x1, y1, (x, y) => {
    let k = 0;
    while (k < 6 && rows[k + 1] > y) k++;
    const v = rows[k] - y; // px acima da terça
    const [i, u] = [Math.floor((x - x0) / step), (x - x0) % step];
    const wide = rows[k] - rows[Math.min(6, k + 1)];
    if (v < 2.4 || wide < 5) return R.set(x, y, h0 + 2.4, skin(x, y), v < 1 ? -0.1 : 0.05);
    if (u < 2) return R.set(x, y, h0 + 1.6, skin(x, y), u ? -0.06 : 0.06);
    const gone = fbm(i * 3 + k, k * 5, 4, seed) + (hash(i, k, seed) - 0.5) * 0.5 < broken;
    if (gone) {
      // Cacos presos no caixilho
      const edge = Math.min(u - 2, step - 1 - u, v - 2.4, wide - v);
      if (edge < 1 + hash(Math.floor((x + y) / 5), i + k * 9, seed) * 7 - 3) R.set(x, y, h0, 'vidroClaro', -0.2);
      return;
    }
    const glint = (u - v * 0.8 + 90 + hash(i, k, seed + 2) * 40) % 46;
    if (hash(i, k, seed + 1) < 0.5 && glint < 2.4) R.set(x, y, h0, 'vidroClaro', -0.12 - glint * 0.05);
  });
  for (const cx of ribs)
    R.area(cx - 5, y0, cx + 6, y1, (x, y) => {
      const u = Math.abs(x + 0.5 - cx);
      const rivet = u < 1.4 && (y1 - y) % 17 < 2 ? 1.4 : 0;
      if (u < 4.6) R.max(x, y, h0 + 5 - (u > 2.6 ? 1.6 : 0) + rivet, rivet ? 'dourado' : skin(x, y), x < cx ? 0.04 : -0.05);
    });
}

// ---------- lojas ----------
/** Desenhos das tabuletas, em volta de (0, 0): há tinta em (u, v)? */
const ICONS = {
  peixe: (u, v) => (u / 8) ** 2 + (v / 3.6) ** 2 < 1 || (u > 6 && u < 12 && Math.abs(v) < (u - 5) * 0.62),
  enguia: (u, v) => (u > -10 && u < 12 && Math.abs(v - Math.sin(u * 0.5) * 2.8) < 1.9 - Math.max(0, u) * 0.1) || Math.hypot(u + 10, v - 2.4) < 2.4,
  concha: (u, v) => v < 4 && Math.hypot(u, v - 4) < 8 && (Math.floor((Math.atan2(u, 4.5 - v) + 9) * 4.4) % 2 === 0 || v > 1),
  ancora: (u, v) =>
    (Math.abs(u) < 1 && v > -5) ||
    (Math.abs(v + 3) < 0.9 && Math.abs(u) < 4) ||
    (Math.abs(Math.hypot(u, v) - 5) < 1.1 && v > 0) ||
    Math.hypot(u, v + 6) < 1.7,
  chave: (u, v) =>
    Math.abs(Math.hypot(u + 7, v) - 3) < 1.1 || (Math.abs(v) < 1 && u > -4 && u < 9) || (u > 4 && u < 9 && v > 0 && v < 4 && Math.floor(u) % 3 !== 0),
  bota: (u, v) => (u > -4 && u < 1 && v > -6 && v < 5) || (u >= 1 && u < 7 && v > 1 && v < 5),
  balanca: (u, v) =>
    (Math.abs(u) < 0.9 && v > -5) ||
    (Math.abs(v + 4) < 0.9 && Math.abs(u) < 8) ||
    (Math.abs(Math.abs(u) - 7) < 3 - (v + 2) * 0.1 && v > 1 && v < 3.4) ||
    (Math.abs(u) < 4 && v > 4),
  lua: (u, v) => Math.hypot(u, v) < 5.6 && Math.hypot(u - 2.8, v + 0.6) > 4.4,
};
/** O que aparece contra a luz na vitrine: (u, v) = px a partir do canto de baixo da vitrine (v para cima) */
const GOODS = {
  peixe: (u, v, w, h) => {
    const [k, x] = [Math.floor(u / 11), (u % 11) - 5.5];
    const long = 15 + (k % 3) * 4;
    const y = h - 6 - v;
    return (
      (y > 0 && y < 4 && Math.abs(x) < 0.7) ||
      (y >= 3 && y < 3 + long && Math.abs(x) < 3 * Math.sin(Math.min(1, (y - 3) / long) * Math.PI) ** 0.7 + 0.4) ||
      (y >= 1 + long && y < 7 + long && Math.abs(x) < (y - long) * 0.5)
    );
  },
  vidros: (u, v) => {
    const shelf = Math.floor(v / 21);
    const y = v - shelf * 21;
    if (y < 2) return true;
    const k = Math.floor(u / 9) + shelf * 7;
    const x = Math.abs((u % 9) - 4.5);
    const tall = 8 + (Math.imul(k, 7) % 5) * 1.6;
    return y < tall ? x < 3 : y < tall + 5 ? x < 1 : false;
  },
  tecidos: (u, v) => {
    const row = Math.floor(v / 9);
    if (row > 3) return false;
    const x = (u + row * 5.5) % 11;
    return Math.hypot(x - 5.5, v - row * 9 - 4.5) < 4.4 - (row === 3 && u > 40 ? 9 : 0);
  },
  relogios: (u, v, w, h) => {
    const [k, x] = [Math.floor(u / 17), (u % 17) - 8.5];
    const y = v - h * 0.5 - ((k % 2) - 0.5) * 18;
    return Math.abs(Math.hypot(x, y) - 6) < 1.3 || (Math.abs(x) < 0.7 && y > 0 && y < 5) || (Math.abs(y) < 0.7 && x > 0 && x < 4);
  },
};

/**
 * Fachada de loja entre x0 e x1, com o piso em `floor`: pilastras, tabuleta com o desenho do ofício, bandeira de vidrinhos,
 * vitrine e porta. `state`: 'lit' (acesa), 'dark' (apagada, com vidros quebrados), 'shut' (porta de enrolar) ou 'open' (só o
 * vão escuro da vitrine); `paint` = tinta da madeira; `door` = lado da porta (-1, 1 ou 0 = sem porta).
 */
export function shopfront(
  R,
  x0,
  x1,
  floor,
  { tall = 122, seed = 1, paint = 'lojaVinho', sign = 'peixe', goods = 'peixe', state = 'lit', door = 1, h0 = 1.5 } = {},
) {
  if (!R.touches(x0 - 8, floor - tall - 12, x1 + 8, floor)) return;
  const [w, top] = [x1 - x0, floor - tall];
  const wood = (x, y, tone = 0, h = 0, mat = paint) => {
    const bare = fbm(x * 1.4, y * 0.6, 13, seed + 3) > 0.68;
    R.set(x, y, h0 + h + (noise(x * 1.2, y * 0.15, 2, seed) - 0.5) * 1.1 - (bare ? 0.6 : 0), bare ? 'madeira' : mat, bare ? tone - 0.06 : tone);
  };
  const SIGN = 21; // altura da tabuleta com as molduras
  const DOOR = 34;
  const RISER = 27;
  const icon = ICONS[sign];
  const mid = (x0 + x1) / 2;
  const doorAt = door ? (door > 0 ? x1 - 8 - DOOR : x0 + 8) : null;
  const [wa, wb] = [door < 0 ? x0 + DOOR + 13 : x0 + 8, door > 0 ? x1 - DOOR - 13 : x1 - 8]; // vitrine
  const inner = [top + SIGN + 7, floor - RISER];
  R.area(x0 - 5, top - 7, x1 + 5, floor, (x, y) => {
    const v = y - top;
    if (v < 0) {
      // Cornija
      const out = v < -4 ? 5 : 3;
      if (x < x0 - out + 2 || x >= x1 + out - 2) return;
      return wood(x, y, v === -7 ? 0.14 : v < -4 ? 0.02 : -0.08, v < -4 ? 7 : 4);
    }
    if (x < x0 || x >= x1) return;
    if (v < SIGN) {
      const rim = v < 2 || v > SIGN - 3 || x - x0 < 3 || x1 - x < 4;
      if (rim) return wood(x, y, v < 1 ? 0.08 : 0, 4.4);
      const [u, q] = [x + 0.5 - mid, v + 0.5 - SIGN / 2];
      const line = Math.abs(Math.abs(u) - 26 - (w / 2 - 34) * 0.5) < (w / 2 - 34) * 0.5 && Math.abs(q) < 0.9; // filete dos dois lados do desenho
      const dot = Math.abs(Math.abs(u) - 20) < 1.8 && Math.abs(q) < 1.8;
      const ink = icon(u, q) || line || dot;
      return ink ? R.set(x, y, h0 + 4, 'dourado', 0.04) : wood(x, y, -0.1, 2);
    }
    const side = Math.min(x - x0, x1 - 1 - x);
    if (side < 8) {
      // Pilastra com almofada
      const panel = side > 1 && side < 6 && v > SIGN + 8 && floor - y > 14;
      return wood(x, y, panel ? -0.06 : 0.02, panel ? 3 : 4.6);
    }
    if (v < SIGN + 4) return wood(x, y, -0.06, 3 - (v - SIGN) * 0.4);
    if (doorAt !== null && ((x >= doorAt - 5 && x < doorAt) || (x >= doorAt + DOOR && x < doorAt + DOOR + 5))) return wood(x, y, 0, 3.6);
    const lit = state === 'lit';
    const pane = (u, vv, pw, ph, bars, seed2) => {
      // Vidro com caixilhos: devolve true se pintou o vidro
      const bw = pw / Math.max(1, Math.round(pw / bars));
      if (u % bw < 1.4 || vv < 1.4 || vv > ph - 1.4 || u > pw - 1.4 || (vv % (ph / Math.max(1, Math.round(ph / (bars * 1.5)))) < 1.3 && vv > 2)) {
        wood(x, y, -0.02, 1.8);
        return false;
      }
      const cell = Math.floor(u / bw) * 7 + Math.floor(vv / (bars * 1.5));
      if (!lit) {
        const shard = hash(cell, 3, seed2) < 0.45;
        R.set(x, y, shard ? -2.5 : -1, shard ? 'breu' : 'vidroEscuro', shard ? 0 : -0.06 + ((u - vv + 200) % 23 < 3 ? 0.14 : 0));
        return false;
      }
      R.set(x, y, -0.5, 'janela', -0.02 - 0.2 * Math.hypot((u - pw / 2) / pw, (vv - ph * 0.7) / ph) + (hash(cell, 4, seed2) - 0.5) * 0.06);
      return true;
    };
    if (doorAt !== null && x >= doorAt && x < doorAt + DOOR) {
      const [u, up] = [x - doorAt, floor - 1 - y];
      if (y < inner[0] + 12) return void pane(u, y - inner[0] + 4, DOOR, 16, 11, seed + 5);
      if (y < inner[0] + 16) return wood(x, y, 0.04, 3.6);
      const edge = Math.min(u, DOOR - 1 - u);
      if (edge < 4 || up < 6 || (up > 30 && up < 36)) return wood(x, y, 0, 1.8);
      if (up >= 36) {
        const t = tall - SIGN - 7 - 16 - 36 - 4;
        return void pane(u - 4, y - inner[0] - 16, DOOR - 8, t + 6, 13, seed + 6);
      }
      const lock = u > DOOR - 9 && u < DOOR - 5 && up > 26 && up < 30;
      if (lock) return R.set(x, y, h0 + 3, 'dourado', 0.1);
      return wood(x, y, -0.1, edge < 7 || up < 9 || up > 27 ? 0.8 : 1.8);
    }
    if (y >= inner[1]) {
      // Embasamento com almofadas
      const up = floor - 1 - y;
      const n = Math.max(1, Math.round((wb - wa) / 40));
      const u = ((x - wa) / (wb - wa)) * n;
      const f = Math.abs(u - Math.floor(u) - 0.5);
      if (y < inner[1] + 4) return wood(x, y, 0.1, 5.4);
      return wood(x, y, f < 0.38 && up > 5 && up < RISER - 9 ? -0.08 : 0, f < 0.38 && up > 5 && up < RISER - 9 ? 0.6 : 2);
    }
    const [u, vv, pw, ph] = [x - wa, y - inner[0], wb - wa, inner[1] - inner[0]];
    if (state === 'shut') {
      const wave = (vv % 6) / 6;
      const dent = fbm(x, y, 22, seed + 8);
      return R.set(
        x,
        y,
        0.5 + Math.sin(wave * Math.PI) * 2.2 - (dent > 0.64 ? 1.6 : 0),
        dent > 0.55 || vv > ph - 8 ? 'ferrugem' : 'ferro',
        -0.04 + (vv < 4 ? -0.14 : 0),
      );
    }
    if (state === 'open') {
      const shelf = vv > 6 && vv % 26 < 3;
      return R.set(x, y, shelf ? 0 : -6, shelf ? 'madeira2' : 'breu', shelf ? -0.12 : 0.03 * smooth(ph, 0, vv));
    }
    if (pane(u, vv, pw, ph, 19, seed + 7) && vv > 8 && GOODS[goods](u - 2, ph - vv, pw, ph)) R.set(x, y, 0, 'breu', 0.05);
  });
}

/** Tabuleta pendurada num braço de ferro que sai da coluna para o lado `side` */
export function hangingSign(R, x, y, side, sign = 'peixe', { mat = 'lojaOcre', seed = 1, h0 = 8 } = {}) {
  const cx = x + side * 24;
  const skin = enamel(seed);
  R.area(Math.min(x, x + side * 42), y - 2, Math.max(x, x + side * 42) + 1, y + 2, (px, py) =>
    R.max(px, py, h0 + 2, skin(px, py), py < y ? 0.08 : 0),
  );
  taper(R, bezier([x, y + 17], [x + side * 5, y + 5], [x + side * 13, y + 10], [x + side * 18, y + 1]), 1.5, 1, {
    h0,
    mat: 'ferroPintado',
    grain: 0.4,
  });
  for (const s of [-10, 10]) R.area(cx + s - 1, y + 2, cx + s + 1, y + 9, (px, py) => R.max(px, py, h0, 'ferro', py % 3 ? 0 : -0.1));
  R.area(cx - 17, y + 8, cx + 18, y + 30, (px, py) => {
    const [u, v] = [px + 0.5 - cx, py + 0.5 - y - 19];
    const q = Math.max(Math.abs(u) / 16.5, Math.abs(v) / 10.5, (Math.abs(u) + Math.abs(v) * 1.2) / 23);
    if (q > 1) return;
    if (q > 0.84) return R.max(px, py, h0 + 4, 'dourado', 0.02);
    const ink = ICONS[sign](u * 1.05, v * 1.05);
    R.max(px, py, h0 + (ink ? 3.4 : 2.2), ink ? 'dourado' : fbm(px, py, 8, seed) > 0.64 ? 'madeira2' : mat, ink ? 0.1 : -0.04);
  });
}

// ---------- lanternas ----------
/** Lanterna de papel com o topo em (x, y): `kind` = Rubro, Ambar ou Jade; `lit` = acesa */
export function paperLantern(R, x, y, kind = 'Rubro', { r = 8, lit = true, h0 = 7 } = {}) {
  const tall = r * 1.18;
  const cy = y + 3 + tall;
  R.area(x - r - 1, y, x + r + 2, cy + tall + 10, (px, py) => {
    const [u, v] = [(px + 0.5 - x) / r, (py + 0.5 - cy) / tall];
    const cap = Math.abs(py + 0.5 - cy) > tall * 0.86;
    if (cap && Math.abs(px + 0.5 - x) < r * 0.5 && Math.abs(py + 0.5 - cy) < tall + 2)
      return R.max(px, py, h0 + 5, 'madeira2', py < cy ? 0.06 : -0.04);
    if (u * u + v * v < 1) {
      const rib = Math.floor(py - cy + 60) % 4 === 0;
      const glow = lit ? 0.3 - 0.42 * Math.hypot(u, v * 0.8 - 0.1) - (rib ? 0.1 : 0) : rib ? -0.12 : 0;
      return R.max(px, py, h0 + Math.sqrt(1 - u * u - v * v) * r * 0.8 - (rib ? 0.8 : 0), lit ? `papel${kind}` : 'papelApagado', glow);
    }
    const fall = py - cy - tall - 2;
    if (fall >= 0 && fall < 7 && Math.abs(px + 0.5 - x) < 1.2) R.max(px, py, h0 + 2, 'dourado', -fall * 0.02);
  });
}
/** Pontos de um fio de `a` a `b` com barriga `sag`: `n` lanternas repartidas por igual */
export const strung = ([xa, ya], [xb, yb], sag, n) =>
  Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n;
    return [Math.round(xa + (xb - xa) * t), Math.round(ya + (yb - ya) * t + Math.sin(t * Math.PI) * sag)];
  });
/** Fio de lanternas; `kinds` = cores, na ordem */
export function lanternString(R, a, b, sag, n, kinds, { r = 8, dead = [] } = {}) {
  rope(R, a, b, sag, { r: 0.8, h0: 6 });
  strung(a, b, sag, n).forEach(([x, y], i) =>
    paperLantern(R, x, y + 1, kinds[i % kinds.length], { r: r - (i % 3 === 1 ? 1 : 0), lit: !dead.includes(i) }),
  );
}

// ---------- azulejos ----------
const TILE = 12;
/**
 * Painel de azulejos: padrão de círculos que se fecham de quatro em quatro, com barra em volta; `picture(ink, w, h)` pinta
 * uma cena azul no meio (brilho 0 = azul forte, 1 = branco).
 */
export function azulejos(R, x0, y0, cols, rows, { seed = 1, picture, gone = 0.06, h0 = 1 } = {}) {
  const [w, h] = [cols * TILE, rows * TILE];
  if (!R.touches(x0, y0, x0 + w, y0 + h)) return;
  let scene = null;
  if (picture) {
    scene = new Ink(w - TILE * 2, h - TILE * 2);
    picture(scene, scene.w, scene.h);
  }
  R.area(x0 - 3, y0 - 3, x0 + w + 3, y0 + h + 3, (x, y) => {
    const [px, py] = [x - x0, y - y0];
    if (px < 0 || py < 0 || px >= w || py >= h) return R.set(x, y, h0 + 3, 'pedraClara', py < 0 ? 0.08 : -0.02);
    const [i, j, u, v] = [Math.floor(px / TILE), Math.floor(py / TILE), px % TILE, py % TILE];
    if (hash(i, j, seed) < gone * (fbm(i, j, 4, seed + 1) > 0.5 ? 2 : 0.5)) return R.set(x, y, h0 - 2 + noise(x, y, 3, seed), 'barro', -0.1);
    const lift = (hash(i, j, seed + 2) - 0.5) * 0.5;
    if (u === 0 || v === 0) return R.set(x, y, h0 - 0.7, 'azulejo', -0.16);
    const border = i === 0 || j === 0 || i === cols - 1 || j === rows - 1;
    let mat = 'azulejo';
    let tone = (hash(i, j, seed + 3) - 0.5) * 0.1;
    if (border) {
      const along = i === 0 || i === cols - 1 ? v : u;
      const across = i === 0 ? u : i === cols - 1 ? TILE - u : j === 0 ? v : TILE - v;
      if (across < 3 || Math.abs(across - 7 - Math.sin((along / TILE) * Math.PI * 2) * 2) < 1.2) mat = 'azulejoAzul';
    } else if (scene) {
      const hit = scene.read(px - TILE, py - TILE);
      if (hit) {
        mat = hit[0] < 0.62 ? 'azulejoAzul' : 'azulejo';
        tone += hit[0] < 0.62 ? hit[0] * 0.5 - 0.12 : (hit[0] - 0.9) * 0.4;
      }
    } else {
      const corner = Math.hypot(Math.min(u, TILE - u), Math.min(v, TILE - v));
      const heart = Math.abs(u - TILE / 2) + Math.abs(v - TILE / 2);
      if (Math.abs(corner - 4.4) < 1) mat = 'azulejoAzul';
      else if (heart < 2) mat = 'azulejoOcre';
    }
    R.set(x, y, h0 + lift, mat, tone);
  });
}
/** Cena para o painel: caravela em cima do mar, com nuvens */
export function caravel(ink, w, h) {
  const sea = h * 0.68;
  ink.rect(0, 0, w, h, (x, y) =>
    y > sea + Math.sin(x * 0.16) * 2 ? (Math.floor(y - Math.sin(x * 0.3 + y) * 1.6) % 5 < 2 ? 0.3 : 0.55) : fbm(x, y * 2, 22, 4) > 0.6 ? 0.7 : 0.95,
  );
  const cx = w * 0.5;
  const s = Math.min(w / 110, h / 70);
  const at = (u, v) => [cx + u * s, sea + v * s];
  ink.poly([at(-30, -8), at(-34, -17), at(-22, -14), at(18, -10), at(32, -17), at(24, 3), at(-22, 3)], 0.12);
  for (const [x, tall, wide] of [
    [-16, 36, 17],
    [6, 44, 22],
    [22, 30, 13],
  ]) {
    ink.line(...at(x, -8), ...at(x, -tall), 0.8, 0.14);
    ink.poly(
      [at(x - wide * 0.45, -tall + 4), at(x + wide * 0.55, -tall + 4), at(x + wide * 0.72, -tall * 0.42), at(x - wide * 0.3, -tall * 0.42)],
      (px) => (px % 6 < 1 ? 0.42 : 0.24),
    );
    ink.line(...at(x, -tall), ...at(x + 8, -tall + 2), 1, 0.2);
  }
  ink.line(...at(28, -14), ...at(44, -22), 0.8, 0.14);
}
/** Cena para o painel: peixes entre ondas */
export function shoalPicture(ink, w, h) {
  ink.rect(0, 0, w, h, (x, y) => (Math.abs(((y + Math.sin(x * 0.2) * 2.4) % 13) - 6) < 0.8 ? 0.45 : 0.94));
  for (let k = 0; k < Math.max(2, (w * h) / 1500); k++) {
    const [x, y, dir] = [
      8 + hash(k, 1, 5) * (w - 24),
      9 + ((k + hash(k, 2, 5) * 0.4) / Math.max(2, (w * h) / 1500)) * (h - 18),
      hash(k, 3, 5) < 0.5 ? -1 : 1,
    ];
    ink.oval(x, y, 9, 3.8, (px, py) => ((px + py) % 4 < 1 ? 0.3 : 0.16));
    ink.poly(
      [
        [x - dir * 7, y],
        [x - dir * 14, y - 4],
        [x - dir * 14, y + 4],
      ],
      0.2,
    );
    ink.dot(x + dir * 5, y - 1, 0.95);
  }
}

// ---------- relógio ----------
/** Mostrador de vidro visto por dentro: aro, horas, ponteiros e a luz de fora; `at` = [hora, minuto] */
export function clockFace(R, cx, cy, r, { at = [10, 8], seed = 1, h0 = 2 } = {}) {
  const skin = enamel(seed);
  const hand = (turn, long, wide) => [Math.sin(turn * Math.PI * 2), -Math.cos(turn * Math.PI * 2), long, wide];
  const hands = [hand((at[0] + at[1] / 60) / 12, r * 0.52, 3), hand(at[1] / 60, r * 0.8, 2)];
  R.area(cx - r - 12, cy - r - 12, cx + r + 13, cy + r + 13, (x, y) => {
    const [u, v] = [x + 0.5 - cx, y + 0.5 - cy];
    const d = Math.hypot(u, v);
    if (d > r + 11) return;
    if (d > r) {
      const k = d - r;
      const stud = Math.abs((((Math.atan2(v, u) / Math.PI) * 12 + 48.5) % 1) - 0.5) < 0.09 && k > 3 && k < 8;
      return R.set(x, y, h0 + 4 + Math.sin((k / 11) * Math.PI) * 3 + (stud ? 1.4 : 0), stud ? 'dourado' : skin(x, y), k > 9 ? -0.08 : 0);
    }
    // Ponteiros e contrapesos, escuros contra a luz
    for (const [sx, sy, long, wide] of hands) {
      const p = u * sx + v * sy;
      const q = Math.abs(u * sy - v * sx);
      if (p > -r * 0.2 && p < long && q < wide * (p < 0 ? 1.5 : 1 - (p / long) * 0.6) + 0.6) return R.set(x, y, h0 + 5, 'ferro', -0.1);
    }
    if (d < 5) return R.set(x, y, h0 + 6, 'dourado', 0);
    const turn = (Math.atan2(u, -v) / (Math.PI * 2) + 1) % 1;
    const hour = Math.abs(((turn * 12 + 0.5) % 1) - 0.5) * d * (Math.PI / 6);
    const minute = Math.abs(((turn * 60 + 0.5) % 1) - 0.5) * d * (Math.PI / 30);
    if ((d > r * 0.72 && d < r * 0.9 && hour < (Math.round(turn * 12) % 3 ? 1.2 : 2.2)) || (d > r * 0.93 && d < r * 0.97 && minute < 0.8))
      return R.set(x, y, h0 + 1, 'ferro', -0.12);
    // Caixilhos em volta do miolo e raios entre os vidros
    if (Math.abs(d - r * 0.66) < 1 || Math.abs(d - r * 0.34) < 1 || (d > r * 0.34 && hour > d * (Math.PI / 12) - 0.9))
      return R.set(x, y, h0 + 2, skin(x, y), -0.06);
    const pane = Math.floor(turn * 12 + 0.5) + (d > r * 0.66 ? 20 : 40);
    if (hash(pane, 1, seed) < 0.12) return R.clear(x, y); // vidro caído: vê-se a noite
    R.set(x, y, h0 - 1, 'mostrador', 0.1 - (d / r) * 0.16 + (hash(pane, 2, seed) - 0.5) * 0.12 + (fbm(x, y, 18, seed) - 0.5) * 0.12);
  });
}
/** Pêndulo parado, da linha `y0` até o disco em `y1` */
export function pendulum(R, cx, y0, y1, r = 11, { lean = 4, h0 = 6 } = {}) {
  taper(
    R,
    [
      [cx, y0],
      [cx + lean / 2, (y0 + y1) / 2],
      [cx + lean, y1],
    ],
    1.4,
    1.4,
    { h0, mat: 'latao', grain: 0.3 },
  );
  R.area(cx + lean - r, y1 - r, cx + lean + r + 1, y1 + r + 1, (x, y) => {
    const d = Math.hypot(x + 0.5 - cx - lean, y + 0.5 - y1);
    if (d < r) R.max(x, y, h0 + 3 + Math.sqrt(1 - (d / r) ** 2) * 4 - (Math.abs(d - r * 0.6) < 0.8 ? 1.2 : 0), 'latao', -0.02);
  });
}

// ---------- salão dos arpoadores ----------
/**
 * Esqueleto de baleia pendurado, do focinho (x, y) até a cauda, `long` px para o lado `dir`: crânio comprido, queixada
 * arqueada, vértebras com espinhos, costelas e as nadadeiras de cinco dedos. Devolve os pontos de onde saem as correntes.
 */
export function whaleBones(R, x, y, long, { dir = 1, seed = 1, h0 = 6 } = {}) {
  const at = (u, v) => [x + dir * u * long, y + v * long];
  const bone = (points, r0, r1, opts = {}) =>
    taper(R, points, r0, r1, {
      h0,
      mat: (t, u) => (fbm(t * 90, u * 3 + (opts.seed ?? 0) * 5, 9, seed) > 0.62 ? 'dentina' : 'osso'),
      seed,
      grain: 1.2,
      ...opts,
    });
  const s = long / 400; // tudo foi medido para 400 px
  const backbone = (u) => -0.035 - 0.05 * Math.sin(clamp((u - 0.28) / 0.72) * Math.PI) + 0.03 * clamp((u - 0.7) / 0.3);
  // Costelas de trás, mais escuras
  const rib = (k, back) => {
    const u = 0.335 + k * 0.026;
    const size = (0.135 + 0.05 * Math.sin((k / 11) * Math.PI)) * (back ? 0.94 : 1);
    const shift = back ? 0.012 : 0;
    const v = backbone(u);
    bone(
      bezier(at(u + shift, v), at(u + 0.03 + shift, v + size * 0.3), at(u + 0.045 + shift, v + size * 0.75), at(u + 0.012 + shift, v + size)),
      2.8 * s,
      1.7 * s,
      { h0: back ? h0 - 4 : h0 + 3, tone: back ? -0.2 : 0, seed: k + 3 },
    );
  };
  for (let k = 0; k < 12; k++) rib(k, true);
  // Vértebras com o espinho em cima e as apófises embaixo
  const n = 40;
  for (let k = 0; k < n; k++) {
    const u = 0.285 + (0.705 * k) / (n - 1);
    const size = (1 - 0.72 * smooth(0.35, 1, u)) * 6.4 * s;
    const [vx, vy] = at(u, backbone(u));
    const tall = (0.052 - 0.036 * smooth(0.55, 1, u)) * smooth(0.27, 0.36, u) * long;
    if (tall > 3)
      bone(
        [
          [vx, vy],
          [vx + dir * tall * 0.16, vy - tall * 0.55],
          [vx + dir * tall * 0.36, vy - tall],
        ],
        size * 0.36,
        size * 0.24,
        { h0: h0 + 1, seed: k },
      );
    if (u > 0.62)
      bone(
        [
          [vx, vy],
          [vx + dir * 1.5, vy + tall * 0.4],
          [vx + dir * 3, vy + tall * 0.75],
        ],
        size * 0.3,
        size * 0.2,
        { h0: h0 + 1, seed: k + 60 },
      );
    R.area(vx - size, vy - size, vx + size + 1, vy + size + 1, (px, py) => {
      const q = Math.hypot((px + 0.5 - vx) / (size * 0.62), (py + 0.5 - vy) / (size * 0.86));
      if (q < 1) R.max(px, py, h0 + 4 + Math.sqrt(1 - q * q) * size * 0.8, q > 0.78 ? 'dentina' : 'osso', (hash(k, 7, seed) - 0.5) * 0.08);
    });
  }
  // Crânio: o focinho sobe até a testa; a queixada arqueia embaixo, com as barbas entre os dois
  const brow = bezier(at(0, 0.012), at(0.1, -0.055), at(0.2, -0.07), at(0.27, -0.05));
  const keel = bezier(at(0.0, 0.016), at(0.09, -0.012), at(0.19, 0.0), at(0.275, 0.004));
  const steps = 70;
  for (let i = 0; i <= steps; i++) {
    const pick = (pts) => pts[Math.min(pts.length - 1, Math.round((i / steps) * (pts.length - 1)))];
    const [[ax, ay], [, by]] = [pick(brow), pick(keel)];
    R.area(Math.round(ax) - 2, ay, Math.round(ax) + 4, by + 1, (px, py) => {
      const q = (py - ay) / Math.max(1, by - ay);
      R.max(
        px,
        py,
        h0 + 4 + Math.sin(q * Math.PI) * 5 * s + (fbm(px, py * 2, 9, seed) - 0.5) * 2,
        fbm(px, py, 12, seed + 2) > 0.6 ? 'dentina' : 'osso',
        q < 0.15 ? 0.06 : -0.06 * q,
      );
    });
  }
  const [ex, ey] = at(0.232, -0.012);
  R.area(ex - 8 * s, ey - 6 * s, ex + 8 * s, ey + 6 * s, (px, py) => {
    const q = Math.hypot((px + 0.5 - ex) / (7 * s), (py + 0.5 - ey) / (5 * s));
    if (q < 1) R.set(px, py, h0 - 4, 'breu');
    else if (q < 1.3) R.max(px, py, h0 + 12, 'osso', 0.04);
  });
  bone(bezier(at(0.27, -0.045), at(0.3, -0.05), at(0.31, -0.02), at(0.285, 0.012)), 7 * s, 5 * s, { h0: h0 + 4, seed: 8 });
  // Barbas: lâminas finas lado a lado
  const [ba, bb] = [at(0.035, 0.008), at(0.222, 0.008)];
  R.area(Math.min(ba[0], bb[0]), ba[1], Math.max(ba[0], bb[0]), ba[1] + 0.07 * long, (px, py) => {
    const t = Math.abs(px + 0.5 - ba[0]) / Math.abs(bb[0] - ba[0]);
    const drop = (0.022 + 0.042 * Math.sin(t * Math.PI)) * long + (hash(px, 1, seed) - 0.5) * 7;
    if (py - ba[1] < drop && px % 4) R.max(px, py, h0 + 1 - (px % 4 === 1 ? 1 : 0), 'dentina', -0.1 - ((py - ba[1]) / drop) * 0.12);
  });
  bone(bezier(at(0.012, 0.03), at(0.09, 0.125), at(0.2, 0.115), at(0.282, 0.018)), 3.2 * s, 4.6 * s, { h0: h0 + 6, seed: 4 });
  for (let k = 0; k < 12; k++) rib(k, false);
  // Nadadeira: omoplata, úmero, antebraço e dedos
  const [fx, fy] = at(0.36, 0.07);
  R.area(fx - 16 * s, fy - 22 * s, fx + 18 * s, fy + 4 * s, (px, py) => {
    const [u, v] = [(px + 0.5 - fx) / (15 * s), (fy + 2 - py) / (22 * s)];
    // Leque com a crista no meio e a borda de cima arredondada
    if (v > 0 && Math.hypot(u, v) < 1 && Math.abs(u) < 0.22 + v * 0.72)
      R.max(
        px,
        py,
        h0 + 9 - Math.abs(u) * 2.4 + (Math.abs(u + 0.1 - v * 0.2) < 0.07 ? 1.8 : 0) + (fbm(px, py, 6, seed) - 0.5) * 1.6,
        fbm(px, py, 9, seed + 4) > 0.6 ? 'dentina' : 'osso',
        -0.02 - 0.08 * v,
      );
  });
  const joints = [at(0.36, 0.075), at(0.385, 0.115), at(0.425, 0.155)];
  bone([joints[0], at(0.372, 0.095), joints[1]], 4.6 * s, 4 * s, { h0: h0 + 9, seed: 21 });
  for (const e of [-1, 1])
    bone([[joints[1][0], joints[1][1] + e * 2 * s], at(0.405, 0.135 + e * 0.004), joints[2]], 2.4 * s, 2.4 * s, { h0: h0 + 9, seed: 22 + e });
  for (let k = 0; k < 5; k++) {
    const a = 0.32 + k * 0.17;
    const reach = [0.07, 0.115, 0.125, 0.1, 0.06][k] * long;
    let [px, py] = joints[2];
    for (let j = 0; j < 4; j++) {
      const step = (reach / 4) * (1.2 - j * 0.12);
      const [qx, qy] = [px + dir * Math.cos(a + j * 0.05) * step, py + Math.sin(a + j * 0.05) * step];
      bone(
        [
          [px, py],
          [(px + qx) / 2, (py + qy) / 2],
          [qx - dir * 1.2, qy - 0.8],
        ],
        1.9 * s,
        1.5 * s,
        { h0: h0 + 9, seed: k * 5 + j },
      );
      [px, py] = [qx, qy];
    }
  }
  return [0.13, 0.42, 0.74].map((u) => at(u, u < 0.27 ? -0.05 : backbone(u) - 0.01));
}

/** Arpões em pé num cavalete de parede: hastes de madeira, farpas de ferro e o cabo enrolado em cada uma */
export function harpoonRack(R, x0, x1, floor, { tall = 118, seed = 1, every = 13, h0 = 4 } = {}) {
  for (const up of [28, tall * 0.62])
    R.area(x0 - 5, floor - up - 4, x1 + 5, floor - up + 4, (x, y) => {
      const p = planking(x, y + 3, seed, { row: 9, long: 90 });
      R.max(x, y, h0 + 2 + p.h * 0.6, p.mat === 'breu' ? 'tabuaEscura' : p.mat, p.tone + (y < floor - up - 2 ? 0.1 : 0));
    });
  for (let x = x0 + 4, k = 0; x < x1; x += every, k++) {
    if (hash(k, 1, seed) < 0.14) continue;
    const long = tall * (0.88 + hash(k, 2, seed) * 0.2);
    const top = [x + (hash(k, 3, seed) - 0.5) * 7, floor - long];
    taper(R, [[x, floor - 2], [(x + top[0]) / 2, floor - long / 2], top], 1.7, 1.5, { h0: h0 + 6, mat: 'madeira', seed: k, grain: 0.8 });
    // Ponta: haste fina e farpa
    taper(R, [top, [top[0], top[1] - 9], [top[0], top[1] - 18]], 1.1, 0.9, { h0: h0 + 6, mat: 'ferro', grain: 0.2 });
    R.area(top[0] - 5, top[1] - 28, top[0] + 6, top[1] - 13, (px, py) => {
      const v = py - top[1] + 28;
      const half = v < 11 ? v * 0.42 : 0;
      const u = px + 0.5 - top[0];
      if (Math.abs(u) < half && !(v > 7 && Math.abs(u) < half - 2.2))
        R.max(px, py, h0 + 8 - Math.abs(u) * 0.5, hash(k, 4, seed) < 0.3 ? 'ferrugem' : 'estanho', u < 0 ? 0.08 : -0.06);
    });
    const at = floor - long * 0.5 - hash(k, 5, seed) * 14;
    R.area(x - 4, at - 7, x + 5, at + 7, (px, py) => R.max(px, py, h0 + 9 - Math.abs(px - x) * 0.4 - (py % 3 === 0 ? 0.9 : 0), 'corda', -0.02));
  }
}

// ---------- aquário ----------
/**
 * Coluna de vidro cheia de água acesa, com enguias subindo em volta umas das outras: base e tampa de ferro, cintas a cada
 * `hoop` px; `half` = meia largura do vidro.
 */
export function eelColumn(R, cx, half, y0, y1, { seed = 1, h0 = 3, hoop = 92, eels = 4 } = {}) {
  const skin = enamel(seed);
  R.area(cx - half - 9, y0, cx + half + 10, y1, (x, y) => {
    const u = (x + 0.5 - cx) / half;
    const a = Math.abs(x + 0.5 - cx);
    const [t, b] = [y - y0, y1 - 1 - y];
    if (t < 16 || b < 20) {
      const out = t < 16 ? [4, 8, 8, 3][Math.floor(t / 4)] : [8, 8, 3, 6, 2][Math.floor(b / 4)];
      if (a > half + out) return;
      const stud = (t > 4 && t < 11) || (b > 1 && b < 7) ? Math.abs(((((x - cx) % 14) + 21) % 14) - 7) < 1.6 : false;
      return R.set(
        x,
        y,
        h0 + 6 + out * 0.4 + Math.sqrt(1 - Math.min(1, a / (half + out + 1)) ** 2) * 6 + (stud ? 1.4 : 0),
        stud ? 'dourado' : skin(x, y),
        t === 0 ? 0.1 : 0,
      );
    }
    if (a > half + 2) return;
    const band = (t + 20) % hoop;
    if (band < 7) {
      if (a <= half + 2)
        R.set(x, y, h0 + 6 + Math.sqrt(1 - (a / (half + 3)) ** 2) * 5 + (band === 3 ? 0.8 : 0), band === 3 ? 'dourado' : skin(x, y), band ? 0 : 0.08);
      return;
    }
    if (a > half) return;
    // Água acesa: mais clara no meio; o vidro reflete dos dois lados
    const rim = smooth(0.8, 1, Math.abs(u));
    const swirl = (fbm(x * 0.8, y * 0.5, 26, seed + 2) - 0.5) * 0.3;
    const shine = Math.abs(u + 0.62) < 0.05 || Math.abs(u - 0.8) < 0.025 ? 0.26 : 0;
    R.set(x, y, h0, 'tanque', 0.12 - 0.34 * u * u - rim * 0.14 + swirl + shine);
  });
  // Enguias: fitas grossas que serpenteiam, umas na frente das outras
  const tall = y1 - y0 - 44;
  R.within([Math.round(cx - half), y0 + 16, Math.round(cx + half) + 1, y1 - 20], () => {
    for (let k = 0; k < eels; k++) {
      // Voltas largas: uma para cada quatro meias larguras do vidro
      const long = Math.min(tall * 0.62, half * (4 + hash(k, 3, seed) * 2.4));
      const [phase, turns] = [hash(k, 1, seed) * 6.3, (long / half / 4.4) * (0.85 + hash(k, 2, seed) * 0.4)];
      const from = y0 + 24 + (tall - long) * ((k + 0.5 * hash(k, 4, seed)) / Math.max(1, eels - 0.5));
      const up = hash(k, 5, seed) < 0.6;
      const points = Array.from({ length: 46 }, (_, i) => {
        const p = i / 45;
        return [cx + Math.sin(phase + p * turns * Math.PI * 2) * half * (0.44 + 0.14 * p), up ? from + p * long : from + long - p * long];
      });
      const girth = 5.4 - (k % 2) * 1.2;
      taper(R, points, 0, 0, {
        h0: h0 + 1 + (k % 3) * 2,
        seed: k + seed,
        grain: 0.5,
        radius: (p) => girth * Math.min(1, 0.62 + p * 5) * (1 - 0.8 * p ** 1.6),
        mat: (p, q) => (q > 0.52 ? 'peixe' : 'enguia'),
      });
      const [ex, ey] = points[2];
      R.area(ex - 1, ey - 1, ex + 1, ey + 1, (x, y) => R.max(x, y, h0 + 20, 'polipo', 0.2));
    }
    for (let k = 0; k < tall / 16; k++) {
      const [bx, by, r] = [cx + (hash(k, 6, seed) - 0.5) * half * 1.7, y0 + 20 + hash(k, 7, seed) * tall, 1 + hash(k, 8, seed) * 1.8];
      R.area(bx - r - 1, by - r - 1, bx + r + 2, by + r + 2, (x, y) => {
        const d = Math.hypot(x + 0.5 - bx, y + 0.5 - by);
        if (d < r + 0.5 && d > r - 0.7) R.touch(x, y, { tone: 0.2 });
      });
    }
  });
}

/**
 * Janelão de ferro em arco pleno: moldura de tijolo, peitoril de pedra, caixilhos em leque no alto e quadrados embaixo;
 * `murky` = parte dos vidros que ficou embaçada (os outros são a paisagem).
 */
export function millWindow(R, cx, half, spring, bottom, { seed = 1, step = 21, murky = 0.26, broken = 0.12 } = {}) {
  if (!R.touches(cx - half - 40, spring - half - 40, cx + half + 40, bottom + 14)) return;
  const gap = brickArch(R, cx, half, spring, half * 0.98, bottom, { seed, rings: 2, h0: 1.4 });
  const skin = enamel(seed + 2);
  const cols = Math.max(2, Math.round((half * 2) / step));
  const wide = (half * 2) / cols;
  R.area(cx - half - 1, spring - half - 2, cx + half + 2, bottom, (x, y) => {
    const q = gap(x + 0.5, y + 0.5);
    if (q <= 0) return;
    const [u, up] = [x + 0.5 - cx, spring - y - 0.5];
    let [bar, id] = [q < 3.4 || Math.abs(up) < 2.2, 0];
    if (up > 0) {
      // Leque: raios que saem do meio e um arco na metade
      const r = Math.hypot(u, up);
      const a = Math.atan2(up, u) / (Math.PI / 6);
      const off = Math.abs(a - Math.round(a)) * (Math.PI / 6) * r;
      bar ||= off < 1.1 || Math.abs(r - half * 0.5) < 1.2 || r < 6;
      id = 40 + Math.floor(a) + (r > half * 0.5 ? 10 : 0);
    } else {
      const [c, v] = [(u + half) / wide, (bottom - y) / (step * 1.15)];
      const thick = Math.abs(u) < 2;
      bar ||= thick || (c - Math.floor(c)) * wide < 1.5 || (v - Math.floor(v)) * step < 1.6;
      id = Math.floor(c) + Math.floor(v) * 11;
    }
    if (bar) return R.set(x, y, 2.4 + (q < 3.4 ? 1.4 : 0), skin(x, y), u < 0 ? 0.02 : -0.04);
    const luck = hash(id, 5, seed);
    if (luck < murky) return R.set(x, y, -1, 'vidroEscuro', -0.05 + (fbm(x, y, 12, seed) - 0.5) * 0.2 + ((x - y + 900) % 27 < 2 ? 0.16 : 0));
    if (luck < murky + broken && fbm(x, y, 5, seed + id) > 0.52) return R.set(x, y, -0.6, 'vidroClaro', -0.16);
    R.clear(x, y);
  });
  cornice(R, cx - half - 13, cx + half + 14, bottom, 9, { seed, h0: 3 });
}
