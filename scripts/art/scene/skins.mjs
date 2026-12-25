// Rocha que não é pedra: trechos sólidos da planta desenhados como outra coisa (`look.regions`: [{ skin, x0, y0, x1, y1 }]
// em tiles), com o piso que combina. O contorno do jogo não muda.
import { adrift } from './aloft.mjs';
import { basaltRock, causeway } from './basalt.mjs';
import { loam } from './burial.mjs';
import { caveRock, earthFloor } from './cavern.mjs';
import { veined } from './manueline.mjs';
import { fbm, hash, noise, smooth } from './noise.mjs';
import { TILE as T } from './plan.mjs';
import { beach, bluff, strand } from './shoreline.mjs';

/** Escurece para dentro, como a pedra (layers.mjs) */
const DEEP = 92;
const depthTone = (d, k = 1) => (-0.17 * smooth(9, 34, d) - 0.5 * smooth(20, DEEP, d)) * k;
/** Borda gasta nos lados e embaixo; o topo fica reto, porque é onde se pisa */
const worn = (x, y, d, under) => under > d + 0.5 && under > 11 && d < (fbm(x, y, 7, 5) - 0.42) * 7;

/** Tábuas deitadas em fiadas de `row` px: { h, mat, tone } no ponto; `seam` = junta calafetada */
export function planking(x, y, seed, { row = 9, long = 96, mats = ['tabua', 'tabuaEscura'] } = {}) {
  const r = Math.floor(y / row);
  const v = (y - r * row) / row;
  const shift = Math.floor(hash(r, 1, seed) * long);
  const c = Math.floor((x + shift) / long);
  const u = x + shift - c * long;
  const id = r * 131 + c;
  if (v < 1 / row) return { h: -1.6, mat: 'breu', tone: 0.06 };
  if (u < 1) return { h: -1, mat: 'breu', tone: 0.1 };
  const nail = (u > 3 && u < 6) || (u > long - 5 && u < long - 2);
  const head = nail && Math.abs(v * row - row * 0.5) < 1;
  const grain = (noise(x * 0.11, y * 1.3 + id * 5, 2, seed) - 0.5) * 1.7;
  const warp = (hash(id, 2, seed) - 0.5) * 1.6;
  return {
    h: Math.sin(v * Math.PI) * 1.7 + grain + warp + (head ? 1.2 : 0),
    mat: head ? 'ferrugem' : mats[fbm(x + id * 37, y * 2.4, 22, seed) > 0.6 || hash(id, 3, seed) < 0.16 ? 1 : 0],
    tone: (hash(id, 4, seed) - 0.5) * 0.16,
  };
}

/** Casco de navio: tábuas arqueadas com cintas grossas, piche e furos */
function hull(R, look, { w, inside, top }, [x0, y0, x1, y1]) {
  const seed = look.seed + 301;
  R.area(x0, y0, x1, y1, (x, y) => {
    const d = inside[y * w + x];
    if (!d || worn(x, y, d, top[y * w + x])) return;
    if (d > DEEP) return R.set(x, y, 0, 'tabuaEscura', -0.6);
    const sheer = y + Math.round(((x - (x0 + x1) / 2) / (x1 - x0)) ** 2 * -34) + 4000;
    const p = planking(x, sheer, seed, { row: 10, long: 118 });
    const wale = sheer % 60 < 9 ? 3 : 0;
    const tar = fbm(x, y, 40, seed + 5) > 0.6;
    R.set(
      x,
      y,
      (4 + p.h * 1.2 + wale) * (1 - smooth(34, 48, d)),
      tar && p.mat !== 'breu' ? 'piche' : p.mat,
      p.tone + depthTone(d) - 3.2 * 0.02 * (1 - smooth(0, 5, d)),
    );
  });
}

/** Trave de madeira lavrada: altura e material no ponto a `q` px do eixo (até `half`), `s` px ao longo dela */
const timber = (q, half, s, id) => ({
  h: 3 + Math.sqrt(Math.max(0, 1 - (q / (half + 1)) ** 2)) * 2 + (noise(s * 0.13, q * 1.2 + id * 7, 2, id) - 0.5) * 1.4,
  mat: fbm(s, q * 3 + id * 11, 20, id) > 0.6 ? 'madeira2' : 'madeira',
});
/** Janela de caixilho com folhas: dentro de um quadro de w×h com o canto em (0, 0); devolve { h, mat, tone } ou null */
export function casement(u, v, w, h, { lit, seed, shutters = 7 }) {
  if (u < -shutters || u >= w + shutters || v < -3 || v >= h + 4) return null;
  if (v >= h) return { h: 5, mat: 'madeira', tone: 0.06 }; // peitoril
  if (v < 0) return u >= -2 && u < w + 2 ? { h: 4, mat: 'madeira', tone: 0 } : null;
  if (u < 0 || u >= w) {
    // Folhas abertas
    const s = u < 0 ? -1 - u : u - w;
    const slat = v % 4 < 1;
    return { h: 3.6 - s * 0.2 - (slat ? 1 : 0), mat: s === 0 || s === shutters - 1 ? 'madeira2' : 'pano', tone: slat ? -0.12 : 0 };
  }
  const bar = Math.abs(u - w / 2 + 0.5) < 0.9 || u < 1 || u >= w - 1 || Math.abs(v - h * 0.45) < 0.8 || v < 1 || v >= h - 1;
  if (bar) return { h: 1.6, mat: 'madeira2', tone: -0.05 };
  if (!lit) return { h: -1, mat: 'breu', tone: hash(Math.floor((u * 2) / w), Math.floor(v / (h * 0.45)), seed) < 0.4 ? 0.16 : 0.02 };
  return { h: 0, mat: 'janela', tone: -0.02 - 0.24 * Math.hypot((u - w / 2) / w, (v - h * 0.62) / h) + (hash(u >> 2, v >> 2, seed) - 0.5) * 0.06 };
}

/** Medidas da fachada (px): andares, vãos entre os montantes e grossura das traves */
const HOUSE = { floor: 96, bay: 64, post: 4, rail: 4.5 };
/**
 * Casa em enxaimel: traves de madeira, reboco descascado e janelas (algumas acesas); embaixo do balanço, as pontas das
 * vigas; em cima, se der para o céu, o beiral de telhas.
 */
function house(R, look, fields, [x0, y0, x1, y1]) {
  const { w, h, inside, top, bottom, stone } = fields;
  const seed = look.seed + 401;
  const free = (x, y) => x >= 0 && y >= 0 && x < w && y < h && !stone[y * w + x];
  const n = Math.max(1, Math.round((x1 - x0) / HOUSE.bay));
  const bay = (x1 - x0) / n;
  R.area(x0, y0, x1, y1, (x, y) => {
    const i = y * w + x;
    const d = inside[i];
    if (!d) return;
    const dark = depthTone(Math.min(d, 60), 0.36) - 0.1 * (1 - smooth(0, 6, d));
    const base = bottom[i];
    const [u, k] = [(x - x0) % bay, Math.floor((x - x0) / bay)];
    if (top[i] < 12 && y - top[i] > 0) {
      // Beiral de telhas
      const row = Math.floor(top[i] / 6);
      const tile = (x + (row % 2) * 5) % 10;
      return R.set(
        x,
        y,
        6 + (top[i] % 6) * 0.5 - Math.abs(tile - 5) * 0.32,
        'telha',
        (hash(Math.floor((x + (row % 2) * 5) / 10), row, seed) - 0.5) * 0.24 + (top[i] < 1 ? 0.12 : 0),
      );
    }
    if (base < 10 && free(x, y + base)) {
      // Pontas das vigas do assoalho, debaixo do balanço
      const e = (x - x0 + 6) % 16;
      if (base < 4 || (e < 9 && base < 9)) {
        const t = timber(base < 4 ? base - 2 : e - 4.5, base < 4 ? 2 : 4.5, x, k + 3);
        return R.set(x, y, t.h + (base < 4 ? 3 : 1), t.mat, dark + (base < 4 ? 0.02 : -0.04));
      }
      return R.set(x, y, -2, 'breu');
    }
    const level = (y1 - y) % HOUSE.floor;
    const story = Math.floor((y1 - y) / HOUSE.floor);
    // Montantes, travessas e escoras em diagonal
    const post = Math.min(u, bay - u);
    const rail = Math.min(level, HOUSE.floor - level);
    const slope = (k + story) % 2 ? u : bay - u;
    const brace = Math.abs((level - 8) * (bay - 8) - (slope - 4) * (HOUSE.floor * 0.42)) / Math.hypot(bay - 8, HOUSE.floor * 0.42);
    const side = Math.min(x - x0, x1 - 1 - x);
    if (side < 6 || post < HOUSE.post) {
      const t = timber(side < 6 ? side - 2.5 : u < bay / 2 ? u : bay - u, 5, y, k + 11);
      return R.set(x, y, t.h + 1.4, t.mat, dark);
    }
    if (rail < HOUSE.rail || Math.abs(level - HOUSE.floor * 0.46) < 2.6) {
      const t = timber(rail < HOUSE.rail ? rail : level - HOUSE.floor * 0.46, 4, x, story + 23);
      return R.set(x, y, t.h + 0.8, t.mat, dark);
    }
    const lit = hash(k, story, seed) < 0.5;
    const [ww, wh] = [22, 28];
    const pane =
      hash(k, story, seed + 1) < 0.74
        ? casement(Math.floor(u - (bay - ww) / 2), Math.floor(HOUSE.floor - 13 - level), ww, wh, { lit, seed: k * 7 + story, shutters: 8 })
        : null;
    if (pane) return R.set(x, y, pane.h, pane.mat, pane.mat === 'janela' ? pane.tone : pane.tone + dark);
    if (level < HOUSE.floor * 0.46 && hash(k, story, seed + 2) < 0.6 && brace < 2.8) {
      const t = timber(brace, 3, u + level, k + 31);
      return R.set(x, y, t.h, t.mat, dark);
    }
    // Reboco: falhas que mostram a taipa, manchas de chuva
    const bare = fbm(x, y, 26, seed + 3) > 0.62;
    if (bare)
      return R.set(x, y, 0.4 + ((x + Math.floor(y / 5) * 3) % 9 < 1 || y % 5 === 0 ? -1.2 : 0) + noise(x, y, 3, seed) * 0.8, 'barro', dark - 0.08);
    const streak = fbm(x * 1.4, y * 0.12, 14, seed + 4) > 0.6 ? -0.1 : 0;
    R.set(x, y, 1.6 + (fbm(x, y, 9, seed + 5) - 0.5) * 1.6, 'reboco', dark + streak + (fbm(x, y, 40, seed + 6) - 0.5) * 0.14);
  });
}

/** Tijolo aparente com faixas e cunhais de pedra clara, e cornija onde a parede acaba em cima de um vão */
const BRICK = { h: 8, w: 17, band: 88 };
function brick(R, look, { w, inside, top, bottom }, [x0, y0, x1, y1]) {
  const seed = look.seed + 501;
  R.area(x0, y0, x1, y1, (x, y) => {
    const i = y * w + x;
    const d = inside[i];
    if (!d || worn(x, y, d, top[i])) return;
    if (d > DEEP) return R.set(x, y, 0, 'tijoloEscuro', -0.6);
    const [floor, gap] = [top[i], bottom[i]];
    const flat = 1 - smooth(40, 60, d);
    const edge = -2.6 * (1 - smooth(0, 4, d));
    // Cornija na beirada de baixo
    if (gap <= 11 && gap === Math.round(d)) {
      const step = gap < 5 ? 2.4 : gap < 9 ? 4.4 : 3;
      return R.set(x, y, 3 + step - ((x + 900) % 46 < 1 ? 1.4 : 0) + (fbm(x, y, 8, seed) - 0.5) * 1.2, 'pedraClara', gap < 3 ? -0.14 : -0.02);
    }
    const row = Math.floor(y / BRICK.h);
    const side = floor > d + 1.5 && gap > d + 1.5; // a borda mais próxima fica de lado
    const course = Math.floor(y / (BRICK.h * 3));
    const quoin = side && d < (course % 2 ? 21 : 13);
    const belt = y % BRICK.band < BRICK.h + 3;
    if (quoin || (belt && d < 64)) {
      const joint = quoin ? y % (BRICK.h * 3) < 1 : y % BRICK.band < 1 || (x + 700) % 41 < 1;
      const id = quoin ? course : Math.floor((x + 700) / 41);
      return R.set(
        x,
        y,
        (4.6 + (hash(id, 6, seed) - 0.5) - (joint ? 2.2 : 0) + (fbm(x, y, 7, seed) - 0.5) * 1.6 + edge) * flat,
        fbm(x, y * 0.6, 30, seed + 1) > 0.63 ? 'pedraUmida' : 'pedraClara',
        depthTone(d) + (hash(id, 7, seed) - 0.5) * 0.1 - 0.02,
      );
    }
    const s = x + (row % 2) * (BRICK.w / 2) + 900;
    const k = Math.floor(s / BRICK.w);
    const joint = y % BRICK.h < 1 || s % BRICK.w < 1;
    const id = row * 97 + k;
    const salt = fbm(x, y, 34, seed + 2) > 0.67;
    R.set(
      x,
      y,
      (3 + (hash(id, 1, seed) - 0.5) * 1.5 + (noise(x, y, 3, seed) - 0.5) * 0.9 - (joint ? 1.8 : 0) + edge) * flat,
      joint ? 'junta' : hash(id, 2, seed) < 0.22 ? 'tijoloEscuro' : 'tijolo',
      depthTone(d) + (hash(id, 3, seed) - 0.5) * 0.16 + (salt ? 0.1 : 0),
    );
  });
}

/** Pedra bruta no meio da alvenaria (recife, fundo do mar) */
const cave = (R, look, fields) => caveRock(R, { ...look, seed: look.seed + 7 }, fields);

/** Assoalho entre dois andares: as tábuas (o piso), as pontas das vigas e, embaixo, o forro */
const JOIST = { step: 30, wide: 17 };
function storey(R, look, { w, inside, top, bottom }, [x0, y0, x1, y1]) {
  const seed = look.seed + 601;
  R.area(x0, y0, x1, y1, (x, y) => {
    const i = y * w + x;
    if (!inside[i]) return;
    const [v, up] = [top[i], bottom[i]];
    if (up <= 5) return R.set(x, y, 5.4 - (up === 5 ? 1 : 0) - (up === 1 ? 1.4 : 0) + (noise(x * 0.14, y * 1.3, 2, seed) - 0.5), 'madeira2', up === 5 ? 0.08 : -0.04);
    const s = x - x0 + 8;
    const [k, u] = [Math.floor(s / JOIST.step), s % JOIST.step];
    if (u >= JOIST.wide || up <= 7) return R.set(x, y, -2.4, 'breu', 0.06);
    // Topo da viga: anéis da madeira e a racha do meio
    const [dx, dy] = [u - JOIST.wide / 2 + 0.5 + (hash(k, 1, seed) - 0.5) * 6, v - 19 + (hash(k, 2, seed) - 0.5) * 5];
    const ring = Math.sin(Math.hypot(dx, dy * 1.1) * 2.1 + fbm(x, y, 5, seed + k) * 4);
    const split = Math.abs(dx - dy * (hash(k, 3, seed) - 0.5) * 2) < 0.6 && hash(k, 4, seed) < 0.6;
    const edge = Math.min(u, JOIST.wide - 1 - u);
    R.set(x, y, 3.4 + ring * 0.5 - (edge < 1 ? 1.4 : 0) - (split ? 1.8 : 0), split ? 'breu' : ring > 0.3 ? 'madeira2' : 'madeira', (edge < 1 ? -0.08 : 0) - (v < 14 ? 0.14 : 0) + (hash(k, 5, seed) - 0.5) * 0.1);
  });
}

/**
 * Cúpula de cobre (o trecho inteiro é ela; a base fica embaixo): chapas entre nervuras que se juntam no alto, com
 * azinhavre escorrido; fora do contorno dela, o céu. Perto de um vão aparece a grossura do forro.
 */
function dome(R, look, { w, inside, bottom }, [x0, y0, x1, y1]) {
  const seed = look.seed + 701;
  const [cx, half, rise] = [(x0 + x1) / 2, (x1 - x0) / 2, (y1 - y0) * 1.1];
  R.area(x0, y0, x1, y1, (x, y) => {
    const i = y * w + x;
    const d = inside[i];
    if (!d) return;
    const up = y1 - 1 - y;
    // Beiral: calha de latão com rebites e a sombra debaixo dela
    if (up < 15) {
      const rivet = up > 5 && up < 9 && (x - x0 + 5) % 16 < 3 ? 1.6 : 0;
      return R.set(x, y, 8 + (up > 11 ? 1.4 : 0) - (up < 3 ? 2.4 : 0) + rivet, up < 3 ? 'ferroPintado' : fbm(x, y, 16, seed) > 0.6 ? 'azinhavre' : 'latao', (up === 14 ? 0.14 : 0) + (up < 3 ? -0.1 : 0));
    }
    const wide = half * 0.985 * Math.sqrt(Math.max(0, 1 - ((up - 15) / rise) ** 2));
    const u = (x + 0.5 - cx) / wide;
    if (Math.abs(u) > 1) return;
    // Em volta de uma câmara: chapas de dentro, rebitadas
    if (d < 11 && !(bottom[i] > 0 && bottom[i] === d && up - d < 15)) {
      const rivet = d > 4 && d < 7 && (x + y) % 14 < 2 ? 1.4 : 0;
      return R.set(x, y, 5 + rivet - (d < 2 ? 1.6 : 0), 'ferroPintado', d > 9 ? -0.16 : -0.02);
    }
    const bend = Math.sqrt(1 - u * u);
    const turn = (Math.asin(u) / Math.PI) * 20 + 50; // nervuras
    const rib = Math.abs(turn - Math.round(turn)) * (Math.PI / 20) * wide * Math.max(0.35, bend);
    const row = Math.floor((up - 15) / 38 + (Math.floor(turn + 0.5) % 2) * 0.5);
    const seam = ((up - 15 + (Math.floor(turn + 0.5) % 2) * 19) % 38) < 1.4;
    const run = fbm(x * 1.7, y * 0.16, 14, seed + 2); // escorrido
    const bare = run > 0.62 || fbm(x, y, 24, seed + 3) > 0.66;
    const id = hash(Math.floor(turn + 0.5), row, seed);
    if (rib < 3.6) return R.set(x, y, 5 + bend * 6 + (3.6 - rib) * 0.9, bare ? 'cobre' : 'azinhavre', 0.05 - u * 0.12);
    R.set(x, y, 2 + bend * 6 - (seam ? 1.6 : 0) + (id - 0.5) * 1.2 + (fbm(x, y, 9, seed) - 0.5) * 1.3, bare ? 'cobre' : 'azinhavre', -0.04 - u * 0.16 + (id - 0.5) * 0.14 - (rib < 6 ? 0.08 : 0));
  });
}
/** Montante de ferro da vidraça, visto de lado: duas cantoneiras e a alma rebitada */
function mullion(R, look, { w, inside }, [x0, y0, x1, y1]) {
  const seed = look.seed + 801;
  R.area(x0, y0, x1, y1, (x, y) => {
    if (!inside[y * w + x]) return;
    const edge = Math.min(x - x0, x1 - 1 - x);
    const plate = (y - y0) % 74 < 9;
    const rivet = plate && (y - y0) % 74 > 2 && (y - y0) % 74 < 6 && (x - x0) % 8 > 2 && (x - x0) % 8 < 5 ? 1.6 : 0;
    const h = edge < 8 ? 7 - Math.abs(edge - 3.5) * 0.4 : plate ? 6 + rivet : 1.4;
    R.set(x, y, h + (fbm(x, y, 9, seed) - 0.5) * 0.8, fbm(x, y * 0.6, 14, seed + 1) > 0.63 ? 'ferrugem' : 'ferroPintado', edge < 8 || plate ? 0 : -0.1);
  });
}

/**
 * Mármore do palácio: em volta dos vãos, um cabo torcido de pedra e um filete de ouro; dali para dentro, blocos polidos com
 * veios, que somem no breu
 */
const BLOCK = { w: 92, h: 46 };
/** Miolo da parede onde o mármore caiu: tijolo assentado de qualquer jeito, com argamassa e uma ou outra pedra */
function rubbleCore(x, y, seed) {
  const row = Math.floor((y + (fbm(x, 3, 40, seed) - 0.5) * 7) / 9);
  const s = x + (row % 2) * 8.5 + (fbm(row, y, 20, seed + 1) - 0.5) * 6 + 900;
  const [k, u, v] = [Math.floor(s / 17), s % 17, (y + (fbm(x, 3, 40, seed) - 0.5) * 7) % 9];
  const id = hash(row, k, seed);
  if (u < 1.6 || v < 1.6 || id < 0.08) return { h: -1.4 + (noise(x, y, 3, seed) - 0.5) * 1.4, mat: 'junta', tone: 0.1 };
  return { h: 0.6 + id * 1.6 + (noise(x, y, 3, seed) - 0.5) * 1.3, mat: id < 0.3 ? 'tijoloEscuro' : id > 0.86 ? 'pedra' : 'tijolo', tone: (id - 0.5) * 0.24 };
}
/** `fallen(x, y)` = até que distância do vão (px) o revestimento caiu ali (0 = inteiro) */
function marble(R, look, { w, inside, top, bottom }, [x0, y0, x1, y1], fallen = null) {
  const seed = look.seed + 901;
  const skins = [veined(seed), veined(seed + 9), veined(seed + 17, 'marmoreRosa')];
  R.area(x0, y0, x1, y1, (x, y) => {
    const i = y * w + x;
    const d = inside[i];
    if (!d) return;
    if (d > DEEP) return R.set(x, y, 0, 'veio', -0.62);
    const dark = depthTone(d);
    const gone = fallen?.(x, y) ?? 0;
    if (d < gone) {
      // Beirada roída (nunca em cima, onde se pisa); depois o tijolo, na sombra da quina do mármore
      if (top[i] > d + 0.5 && d < (fbm(x, y, 9, seed + 31) - 0.4) * 13) return;
      const core = rubbleCore(x, y, seed + 33);
      return R.set(x, y, core.h - 1.6 * (1 - smooth(0, 5, d)), core.mat, core.tone + dark - 0.16 * smooth(gone - 6, gone, d));
    }
    const lip = gone > 1 && d < gone + 2.4;
    if (lip) return R.set(x, y, 4.6, 'marmore', 0.12 + dark);
    if (d <= 3) return R.set(x, y, 3.4 + (d - 1) * 0.9 + (fbm(x, y, 8, seed) - 0.5) * 0.8, 'pedraClara', -0.02);
    if (d <= 13) {
      // A torção anda ao longo da borda mais próxima
      const flat = bottom[i] <= d + 1.5 || top[i] <= d + 1.5;
      const k = (d - 3) / 10;
      const f = ((flat ? x : y) + 4000) / 17 + k * 0.62;
      const lay = f - Math.floor(f);
      const groove = lay < 0.13;
      return R.set(x, y, 3 + Math.sqrt(Math.max(0, 1 - (k * 2 - 1) ** 2)) * 5 + Math.sin(lay * Math.PI) * 1.4 - (groove ? 1.6 : 0), 'pedraClara', groove ? -0.16 : -0.02);
    }
    if (d <= 16) return R.set(x, y, 3.6, 'dourado', dark);
    const row = Math.floor(y / BLOCK.h);
    const s = x + (row % 2) * (BLOCK.w / 2) + 920;
    const col = Math.floor(s / BLOCK.w);
    const [u, v] = [s - col * BLOCK.w, y - row * BLOCK.h];
    const joint = Math.min(u, v, BLOCK.w - 1 - u, BLOCK.h - 1 - v);
    const id = row * 71 + col;
    const skin = skins[Math.floor(hash(id, 1, seed) * 2.5)](x, y);
    R.set(x, y, (3 + (hash(id, 2, seed) - 0.5) - (joint < 1 ? 1.8 : 0)) * (1 - smooth(34, 50, d)), joint < 1 ? 'junta' : skin, dark + (hash(id, 3, seed) - 0.5) * 0.12);
  });
}

/**
 * O mesmo mármore em volta de um rombo: perto do buraco o cabo, o filete e o revestimento caíram, e aparece o miolo de
 * tijolo; perto dos lados do trecho tudo continua inteiro, para emendar com a parede vizinha
 */
function breach(R, look, fields, box) {
  const seed = look.seed + 951;
  const [x0, , x1] = box;
  marble(R, look, fields, box, (x, y) => {
    const near = Math.min(x - x0, x1 - 1 - x) + (fbm(x, y, 13, seed) - 0.5) * 30;
    return (13 + fbm(x, y, 24, seed + 1) * 34) * smooth(30, 66, near);
  });
}

/** Monte de ouro do cofre: moedas em camadas, com uma taça, uma joia ou um prato aqui e ali */
function hoard(R, look, { w, inside, top }, [x0, y0, x1, y1]) {
  const seed = look.seed + 1001;
  const CELL = 8;
  R.area(x0, y0, x1, y1, (x, y) => {
    const i = y * w + x;
    const d = inside[i];
    if (!d) return;
    if (d > DEEP) return R.set(x, y, 0, 'madeira2', -0.6);
    if (top[i] > d + 0.5 && d < (fbm(x, y, 9, seed) - 0.36) * 9) return;
    const [gx, gy] = [Math.floor(x / CELL), Math.floor(y / (CELL * 0.62))];
    let best = null;
    for (let cy = gy - 1; cy <= gy + 1; cy++)
      for (let cx = gx - 1; cx <= gx + 1; cx++) {
        const z = hash(cx, cy, seed);
        if (best && best.z > z) continue;
        const [px, py] = [(cx + 0.2 + 0.6 * hash(cx, cy, seed + 1)) * CELL, (cy + 0.2 + 0.6 * hash(cx, cy, seed + 2)) * CELL * 0.62];
        const a = (hash(cx, cy, seed + 3) - 0.5) * 1.3;
        const [dx, dy] = [x + 0.5 - px, y + 0.5 - py];
        const [p, q] = [(dx * Math.cos(a) + dy * Math.sin(a)) / 5.6, (dy * Math.cos(a) - dx * Math.sin(a)) / (1.9 + hash(cx, cy, seed + 4) * 2.4)];
        const r = p * p + q * q;
        if (r < 1) best = { z, r, q, id: cx * 131 + cy };
      }
    const dark = depthTone(d, 0.9) - 0.04;
    if (!best) return R.set(x, y, -1, 'madeira2', dark - 0.1);
    const gem = hash(best.id, 5, seed);
    const mat = gem < 0.025 ? 'pano' : gem < 0.045 ? 'lapis' : gem < 0.06 ? 'cristal' : 'dourado';
    R.set(x, y, (3 + best.z * 3 + (best.r > 0.6 ? 0.8 : 0) - best.q * 0.5) * (1 - smooth(50, 70, d)), mat, dark + (best.z - 0.5) * 0.18 + (best.r > 0.62 ? 0.05 : 0));
  });
}

/** Basalto em colunas; na versão quente, o magma acende as juntas de alguns trechos, mais perto das chaminés (`look.embers` = [x, y, raio] em px) */
const column = (R, look, fields, box) => basaltRock(R, look, fields, box);
const ember = (R, look, fields, box) =>
  basaltRock(R, look, fields, box, {
    hot(x, y) {
      let near = 0;
      for (const [cx, cy, r] of look.embers) near = Math.max(near, 1 - Math.hypot(x - cx, (y - cy) * 1.4) / r);
      return near <= 0 ? 0 : smooth(0.12, 0.7, near + (fbm(x, y, 46, look.seed + 62) - 0.5) * 0.8 + (fbm(x, y, 13, look.seed + 63) - 0.5) * 0.9);
    },
  });
/** O mármore do palácio que acaba, bloco por bloco, na rocha da fenda (da esquerda para a direita) */
function brokenEnd(R, look, fields, box) {
  const [x0, , x1] = box;
  marble(R, look, fields, box);
  const past = (x, y) => x > x0 + (x1 - x0) * 0.42 + (hash(Math.floor(y / BLOCK.h), 7, look.seed) - 0.5) * BLOCK.w * 1.3 + (fbm(x, y, 12, look.seed + 8) - 0.5) * 16;
  R.area(...box, (x, y) => past(x, y) && R.clear(x, y));
  basaltRock(R, look, fields, box, { only: past });
}

export const SKINS = {
  hull: { rock: hull, floor: 'planks' },
  house: { rock: house, floor: null },
  cave: { rock: cave, floor: 'sand' },
  /** Falésia de giz: com capim em cima, ou com o fundo de areia (grutas) */
  bluff: { rock: bluff, floor: 'earth' },
  seacave: { rock: bluff, floor: 'sand' },
  /** Praia, com o que o mar enterrou nela (`buried`) */
  strand: { rock: strand, floor: 'beach' },
  /** Terra de cemitério, com o que está enterrado nela (`buried`) */
  loam: { rock: loam, floor: 'earth' },
  /** A mesma, no fundo de uma cova aberta há pouco: sem capim */
  grave: { rock: loam, floor: 'dug' },
  brick: { rock: brick, floor: 'tiles' },
  /** O mesmo tijolo com assoalho de tábuas */
  loft: { rock: brick, floor: 'planks' },
  storey: { rock: storey, floor: 'planks' },
  dome: { rock: dome, floor: 'planks' },
  mullion: { rock: mullion, floor: null },
  /** Laje de tijolo com ladrilho preto e branco */
  lantern: { rock: brick, floor: 'tiles' },
  marble: { rock: (R, look, fields, box) => marble(R, look, fields, box), floor: 'inlay' },
  /** O mesmo mármore com a passadeira da sala do trono */
  dais: { rock: (R, look, fields, box) => marble(R, look, fields, box), floor: 'carpet' },
  breach: { rock: breach, floor: 'inlay' },
  hoard: { rock: hoard, floor: null },
  basalt: { rock: column, floor: 'causeway' },
  brokenEnd: { rock: brokenEnd, floor: 'causeway' },
  ember: { rock: ember, floor: 'causeway' },
  adrift: { rock: (R, look, fields, box, region) => adrift(R, look, region), floor: 'paved' },
};

// ---------- pisos ----------
const THICK = 9;
/** Convés: tábuas de ponta para quem olha, com pregos; a beirada é uma trave */
function planks(R, x0, x1, y0, seed) {
  for (let x = x0, k = 0; x < x1; k++) {
    const wide = Math.min(x1 - x, 11 + Math.floor(hash(k, 1, seed) * 5));
    const sunk = hash(k, 2, seed) < 0.16 ? 1 : 0;
    const tone = (hash(k, 3, seed) - 0.5) * 0.2;
    const from = x;
    R.area(from, y0, from + wide, y0 + THICK + 2, (xx, yy) => {
      const [u, v] = [xx - from, yy - y0 - sunk];
      if (v < 0) return;
      if (v > 5) return R.set(xx, yy, 5 - (v - 5) * 0.5 + (noise(xx * 0.12, yy * 1.4, 2, seed) - 0.5) * 1.4, 'tabuaEscura', -0.08);
      const gap = u === 0 ? 2.4 : 0;
      const nail = u === Math.floor(wide / 2) && v === 2 ? 1 : 0;
      R.set(
        xx,
        yy,
        5 + v * 0.35 - gap + nail + (noise(xx * 1.4, yy * 0.3 + k, 2, seed) - 0.5) * 1.2,
        gap ? 'breu' : nail ? 'ferrugem' : 'tabua',
        tone + (v < 2 ? 0.16 : 0.02),
      );
    });
    x += wide;
  }
}
/** Areia do fundo: beirada mole, com ondinhas, conchas e seixos */
function sand(R, x0, x1, y0, seed) {
  R.area(x0, y0 - 5, x1, y0 + 24, (x, y) => {
    const v = y - y0 + (fbm(x, 1, 26, seed) - 0.3) * 5;
    const thick = 10 + fbm(x, 2, 30, seed + 1) * 12;
    if (v < 0) return;
    if (v > thick) return R.touch(x, y, { tone: v < thick + 3 ? -0.12 : 0 });
    const ripple = Math.sin(v * 1.5 + fbm(x, y, 30, seed + 2) * 12) * 0.8;
    const shell = hash(Math.floor(x / 9), Math.floor(y / 6), seed + 3) < 0.05 && Math.hypot((x % 9) - 4, (y % 6) - 3) < 2;
    R.max(
      x,
      y,
      5 + v * 0.2 + ripple + (noise(x, y, 2, seed + 4) - 0.5) + (shell ? 2 : 0),
      shell ? 'concha' : 'areia',
      (v < 2 ? 0.12 : 0) - v * 0.006,
    );
  });
}
/** Ladrilhos em xadrez vistos de quina sobre uma soleira de pedra */
function tiles(R, x0, x1, y0, seed) {
  const step = 14;
  R.area(x0, y0, x1, y0 + 13, (x, y) => {
    const v = y - y0;
    const k = Math.floor(x / step);
    if (v < 5) {
      const joint = x % step < 1;
      const chip = hash(k, 5, seed) < 0.12 && v < 2 && x % step < 6;
      if (chip && v < 1) return;
      const dark = (k + Math.floor((v + 1) / 3)) % 2 === 0;
      return R.set(
        x,
        y,
        7 - (joint ? 1.6 : 0) - (chip ? 1 : 0) + (fbm(x, y, 5, seed) - 0.5) * 0.6,
        joint ? 'junta' : dark ? 'lojaVinho' : 'azulejo',
        (v < 1 ? 0.14 : 0) + (hash(k, 6, seed) - 0.5) * 0.12,
      );
    }
    const lip = v < 7 ? 5.4 : v < 11 ? 4.2 : 2.6;
    R.set(x, y, lip - ((x + 300) % 58 < 1 ? 1.8 : 0) + (fbm(x, y, 7, seed) - 0.5) * 1.4, 'pedraClara', v === 5 ? -0.12 : v > 10 ? -0.14 : 0);
  });
}
/** Beiral dos pisos de mármore, das linhas 5 a 14: filete de ouro, um toro e a sombra debaixo dele */
function nosing(R, x, y, v, seed) {
  if (v === 5) return R.set(x, y, 6.4, 'dourado', 0.06);
  if (v < 11) return R.set(x, y, 5 + Math.sin(((v - 5.5) / 5) * Math.PI) * 2.2 + (fbm(x, y, 7, seed) - 0.5) * 0.8 - ((x + 300) % 96 < 1 ? 1.8 : 0), 'pedraClara', v > 8 ? -0.08 : 0);
  R.set(x, y, 3 - (v - 11) * 0.3, 'pedraClara', -0.2);
}
/** Mármore com losangos de lápis-lazúli embutidos, vistos de quina */
function inlay(R, x0, x1, y0, seed) {
  const step = 32;
  R.area(x0, y0, x1, y0 + 15, (x, y) => {
    const v = y - y0;
    if (v >= 5) return nosing(R, x, y, v, seed);
    const k = Math.floor(x / step);
    const u = x - k * step;
    const lozenge = Math.abs(u - 15.5) / 12 + Math.abs(v - 2.4) / 3;
    const joint = u < 1;
    const chip = hash(k, 5, seed) < 0.1 && v < 1 && u > 20 && u < 27;
    if (chip) return;
    const mat = joint ? 'junta' : lozenge < 0.72 ? 'lapis' : lozenge < 0.98 ? 'dourado' : hash(k, 6, seed) < 0.2 ? 'marmoreRosa' : 'pedraClara';
    R.set(x, y, 7 - (joint ? 1.6 : 0) + (fbm(x, y, 9, seed) - 0.5) * 0.5, mat, (v < 1 ? 0.14 : 0.04) + (hash(k, 7, seed) - 0.5) * 0.08);
  });
}
/** Passadeira de veludo com barra de ouro e franja, por cima do mesmo mármore */
function carpet(R, x0, x1, y0, seed) {
  R.area(x0, y0, x1, y0 + 15, (x, y) => {
    const v = y - y0;
    const fringe = v >= 5 && v < 9 && (x + (v > 7 ? 1 : 0)) % 3 < 2;
    if (v >= 5 && !fringe) return nosing(R, x, y, v, seed);
    if (fringe) return R.set(x, y, 8 - (v - 5) * 0.3, 'dourado', -0.02 - (v - 5) * 0.03);
    const worn = fbm(x, y * 3, 22, seed) > 0.7;
    const motif = Math.abs(((x + 400) % 26) - 13) + Math.abs(v - 2) * 2.4 < 4;
    R.set(x, y, 7.6 + Math.sin(x * 0.4) * 0.3, v === 4 || motif ? 'dourado' : worn ? 'pedraUmida' : 'pano', v < 1 ? 0.18 : 0.06);
  });
}
/** Terra remexida */
const dug = (R, x0, x1, y0, seed) => earthFloor(R, x0, x1, y0, { seed: seed + 5, ground: 'terra' });
export const FLOORS = { planks, sand, beach, tiles, inlay, carpet, causeway, dug };

/** O trecho (look.regions) em que a coluna e a linha (tiles) caem, ou undefined; vale o último da lista */
export const regionAt = (look, tx, ty) => look.regions?.findLast((r) => tx >= r.x0 && tx < r.x1 && ty >= r.y0 && ty < r.y1);
/** Um trecho em px, cortado para uma janela */
export const regionBox = ({ x0, y0, x1, y1 }) => [x0 * T, y0 * T, x1 * T, y1 * T];
