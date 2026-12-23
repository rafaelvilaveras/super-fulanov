// Camadas que saem direto da planta: a rocha com o piso de lajes; e o acabamento da parede do fundo (sombra de contato,
// água escorrida).
import { caveRock, earthFloor } from './cavern.mjs';
import { fleshFloor, fleshRock } from './flesh.mjs';
import { fbm, hash, noise, smooth } from './noise.mjs';
import { masonry, stoneFace } from './relief.mjs';
import { TILE as T } from './plan.mjs';
import { FLOORS, regionAt, regionBox, SKINS } from './skins.mjs';
import { lookAt, zonesOf } from './zones.mjs';

/** A parede do fundo só é pintada onde aparece: no espaço livre e um pouco atrás da borda gasta da rocha */
const BEHIND = 10;
export const wallVisible =
  ({ w, inside, outside }) =>
  (x, y) =>
    outside[y * w + x] > 0 || inside[y * w + x] < BEHIND;

/**
 * Acabamento da parede do fundo: escurece perto da rocha (a luz vem de cima e da esquerda), mancha, escorre água e
 * recebe a sombra dos objetos (`shadow(x, y)`, 0 a 1).
 */
export function weather(R, { w, outside }, shadow) {
  const { win } = R;
  R.area(win.x, win.y, win.x + win.w, win.y + win.h, (x, y) => {
    const near = Math.min(outside[y * w + x], outside[Math.max(0, y - 9) * w + Math.max(0, x - 6)] + 4);
    let tone = -0.24 * (1 - smooth(0, 30, near)) - 0.07 * (1 - smooth(20, 110, near));
    tone -= 0.16 * smooth(0.56, 0.74, fbm(x, y * 0.14, 26, 301));
    tone += (fbm(x, y, 120, 303, 2) - 0.5) * 0.16;
    R.touch(x, y, { tone: tone - 0.3 * shadow(x, y) });
  });
}

/** Espessura das lajes do piso */
const SLAB = 11;
/** Onde o relevo da rocha acaba (daqui para dentro as normais são lisas: arquivo menor) e onde ela vira só sombra */
const FLAT = 46;
const DEEP = 92;

/**
 * Rocha: alvenaria grossa que some no breu, com um piso de lajes onde se pisa (ou pedra bruta, nas cavernas); os trechos
 * com outra pele (`look.regions`, de skins.mjs); por cima, a carne que já tomou conta (`look.flesh`, de flesh.mjs)
 */
export function rock(R, look, fields) {
  for (const { look: own, y0, y1 } of zonesOf(look)) R.within([-Infinity, y0, Infinity, y1], () => (own.natural ? caveRock : stoneRock)(R, own, fields));
  for (const region of look.regions ?? []) {
    const box = regionBox(region);
    if (!R.touches(...box)) continue;
    R.within(box, () => {
      R.area(...box, (x, y) => R.clear(x, y));
      SKINS[region.skin].rock(R, look, fields, box, region);
    });
  }
  if (look.flesh) fleshRock(R, look.flesh, fields, look.seed);
}
function stoneRock(R, look, fields) {
  const { w, inside, top, bottom, pool } = fields;
  const { moss = 0, seed } = look;
  const stones = masonry(101 + seed, look.rockStones);
  const { win } = R;
  R.area(win.x, win.y, win.x + win.w, win.y + win.h, (x, y) => {
    const d = inside[y * w + x];
    if (!d) return;
    const under = top[y * w + x];
    // Borda gasta nos lados e no teto; o topo fica reto, porque é onde se pisa
    if (under > d + 0.5 && under > SLAB && d < (fbm(x, y, 7, 5) - 0.42) * 7) return;
    const paved = under < SLAB + 8 && !pool(x, y - under - 1);
    if (paved && under < SLAB) return R.set(x, y, 0, 'pedraClara');
    if (d > DEEP) return R.set(x, y, 0, 'pedra', -0.67);
    const b = stones(x, y, y + bottom[y * w + x]);
    let h = 3 + stoneFace(b, x, y, 101, 1.3 * (1 - 0.75 * smooth(14, 80, d))) * 1.15 - 3.2 * (1 - smooth(0, 5, d));
    let mat = b.d <= 0 ? 'junta' : hash(b.id, 8, 101) < 0.24 ? 'pedraClara' : 'pedra';
    if (b.d > 0 && fbm(x, y * 0.6, 54, 107) > 0.6) mat = 'pedraUmida';
    if (moss && d < 46 && fbm(x, y, 30, 113) + moss * (b.v < 0.3 ? 1 : 0.4) - d * 0.003 > 0.9) {
      mat = 'musgo';
      h += 0.8;
    }
    const dark = -0.17 * smooth(9, 34, d) - 0.5 * smooth(20, DEEP, d);
    const underSlab = paved ? -0.22 * (1 - (under - SLAB) / 8) : 0;
    R.set(x, y, h * (1 - smooth(FLAT - 14, FLAT, d)), mat, dark + (hash(b.id, 10, 101) - 0.5) * 0.12 + underSlab);
  });
}

/**
 * Piso onde se pisa: lajes de larguras diferentes ou, com `paving.iron`, chapas de ferro. Nas cavernas e nos trechos
 * `look.earth` ([coluna, linha, até a coluna, até a linha]) é terra com capim; nos de outra pele, o piso dela (null = já
 * vem com ela). Passa 3 px da quina.
 */
export function slabs(R, look, plan) {
  const kindAt = (tx, ty) => {
    const region = regionAt(look, tx, ty);
    if (region) return SKINS[region.skin].floor;
    return lookAt(look, ty * T).natural || look.earth?.some(([x0, y0, x1, y1]) => tx >= x0 && tx < x1 && ty >= y0 && ty < y1) ? 'earth' : 'paved';
  };
  for (const { x0, x1, y0, tx, ty, kind } of plan.floors(3, kindAt)) {
    if (!kind || !R.touches(x0, y0 - 9, x1, y0 + 30)) continue;
    const seed = tx * 977 + ty * 31;
    const own = lookAt(look, y0);
    if (kind === 'earth') earthFloor(R, x0, x1, y0, own);
    else if (kind === 'paved') (own.paving?.iron ? plateRow : slabRow)(R, x0, x1, y0, seed, own);
    else FLOORS[kind](R, x0, x1, y0, seed);
    if (look.flesh) fleshFloor(R, x0, x1, y0, look.flesh, look.seed);
  }
}
/** Chapas xadrez aparafusadas: o topo tem relevo contra escorregão; a face, cantoneira e parafusos */
function plateRow(R, x0, x1, y0, seed, { paving: { min = 56, vary = 24 } }) {
  let [x, k] = [x0, 0];
  while (x < x1) {
    let w = Math.round(min + hash(seed, k, 3) * vary);
    if (x1 - x - w < min * 0.6) w = x1 - x;
    const id = seed + k * 7;
    const from = x;
    const loose = hash(id, 1) < 0.16 ? 1 : 0; // solta, um pouco afundada
    const worn = 0.6 - hash(id, 2) * 0.12;
    R.area(from, y0, from + w, y0 + SLAB + 3, (xx, yy) => {
      const [u, v] = [xx - from, yy - y0 - loose];
      const edge = Math.min(u, w - 1 - u);
      if (v < 0) return;
      const mat = fbm(xx, yy * 1.5, 13, id) > worn || (edge < 4 && fbm(xx, yy, 5, id + 1) > 0.5) ? 'ferrugem' : 'ferro';
      if (v < 4) {
        const tread = v > 0 && v < 3 && (u + (v - 1) * 3) % 6 < 2 ? 0.9 : 0;
        return R.set(xx, yy, 5.8 + v * 0.3 + tread - (edge < 1 ? 2.6 : 0), mat, 0.2 - v * 0.05);
      }
      const bolt = v > 5 && v < 9 && Math.abs(edge - 5) < 1.6 ? 1.7 : 0;
      const flange = v > 10 ? 1.6 : 0;
      R.set(xx, yy, 4.2 + bolt + flange - (edge < 1 ? 2.4 : 0) - (v === SLAB + 2 ? 1.4 : 0) + (fbm(xx, yy, 8, id) - 0.5), mat, (v === 4 ? -0.18 : -0.05) + (hash(id, 4) - 0.5) * 0.1);
    });
    x += w;
    k++;
  }
}
function slabRow(R, x0, x1, y0, seed, { moss = 0, paving: { min = 26, vary = 40, strap = 0 } = {} }) {
  let [x, k] = [x0, 0];
  while (x < x1) {
    let w = Math.round(min + hash(seed, k, 3) * vary);
    if (x1 - x - w < 18) w = x1 - x;
    const id = seed + k * 7;
    const sunk = hash(id, 1) < 0.2 ? 1 : 0;
    const tone = (hash(id, 2) - 0.5) * 0.14;
    const tilt = (hash(id, 3) - 0.5) * 0.05;
    const thick = SLAB - 1 + Math.round(hash(id, 4) * 3);
    const crackAt = hash(id, 6) < 0.25 ? 4 + hash(id, 7) * 12 : 0;
    const from = x;
    R.area(x, y0, x + w, y0 + thick + 1, (xx, yy) => {
      const y = yy - y0;
      const v = y - sunk;
      const edge = Math.min(xx - from, from + w - 1 - xx);
      if (v < 0 || (v === 0 && edge < 1)) return;
      if (crackAt && Math.abs(xx - from - crackAt - y * 0.6 + (noise(xx, y, 3, id) - 0.5) * 4) < 0.7) return R.set(xx, yy, 1, 'junta', -0.1);
      let h = v < 3 ? 2 + v * 1.15 : 5.6 - smooth(thick - 3, thick, v) * 3 + (fbm(xx, y, 6, id) - 0.5) * 1.6;
      if (v === 3) h += 0.6;
      if (edge < 1) h -= 2.4;
      else if (edge < 2) h -= 0.8;
      const mossy = moss && fbm(xx, y, 24, 77) + moss * 0.9 > 0.78 && v >= (hash(xx, 3) < 0.4 ? 0 : 1);
      R.set(xx, yy, h + (xx - from) * tilt, mossy ? 'musgo' : 'pedraClara', tone + (v < 3 ? 0.13 : 0.02) - (v >= thick - 1 ? 0.16 : 0));
    });
    if (strap && k % strap === 1)
      R.area(from, y0 + 1, from + 7, y0 + thick, (xx, yy) => {
        const [u, y] = [xx - from, yy - y0];
        const rivet = Math.abs(u - 3) < 1 && (y === 3 || y === thick - 3) ? 1.5 : 0;
        R.set(xx, yy, 7.4 + rivet - (u === 0 || u === 6 ? 1 : 0), fbm(xx, y, 6, id) > 0.52 ? 'ferrugem' : 'ferro', y < 3 ? 0.12 : 0);
      });
    x += w;
    k++;
  }
  // Fios de musgo pendurados na beira da laje
  if (moss)
    R.area(x0, y0, x1, y0 + 1, (xx) => {
      if (fbm(xx, y0 / T, 20, 78, 2) < 0.56) return;
      const n = Math.floor(hash(xx, y0 / T, 79) ** 2 * 13);
      for (let j = 0; j < n; j++) R.max(xx, y0 + 9 + j, 9 - (j % 3) * 0.3, 'musgo', -j * 0.02);
    });
}
