// Camadas que saem direto da planta: a rocha com o piso de lajes, os andaimes no lugar das vigas e os espinhos; e o
// acabamento da parede do fundo (sombra de contato, água escorrida).
import { fbm, hash, noise, smooth } from './noise.mjs';
import { chain } from './ornaments.mjs';
import { masonry, stoneFace } from './relief.mjs';
import { TILE as T } from './plan.mjs';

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

/** Rocha: alvenaria grossa que some no breu, com um piso de lajes onde se pisa */
export function rock(R, look, { w, inside, top, bottom }) {
  const { moss = 0, seed } = look;
  const stones = masonry(101 + seed, look.rockStones);
  const { win } = R;
  R.area(win.x, win.y, win.x + win.w, win.y + win.h, (x, y) => {
    const d = inside[y * w + x];
    if (!d) return;
    const under = top[y * w + x];
    // Borda gasta nos lados e no teto; o topo fica reto, porque é onde se pisa
    if (under > d + 0.5 && under > SLAB && d < (fbm(x, y, 7, 5) - 0.42) * 7) return;
    if (under < SLAB) return R.set(x, y, 0, 'pedraClara');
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
    const underSlab = under < SLAB + 8 ? -0.22 * (1 - (under - SLAB) / 8) : 0;
    R.set(x, y, h * (1 - smooth(FLAT - 14, FLAT, d)), mat, dark + (hash(b.id, 10, 101) - 0.5) * 0.12 + underSlab);
  });
}

/** Lajes do piso: uma por uma, de larguras diferentes; passam 3 px da quina */
export function slabs(R, look, plan) {
  const { moss = 0 } = look;
  const floor = (tx, ty) => plan.rock(tx, ty) && !plan.rock(tx, ty - 1);
  for (let ty = 1; ty < plan.th; ty++)
    for (let tx = 0; tx < plan.tw; tx++) {
      if (!floor(tx, ty) || floor(tx - 1, ty)) continue;
      let last = tx;
      while (floor(last + 1, ty)) last++;
      const x0 = tx * T - (plan.rock(tx - 1, ty) ? 0 : 3);
      const x1 = (last + 1) * T + (plan.rock(last + 1, ty) ? 0 : 3);
      if (R.touches(x0, ty * T - 1, x1, ty * T + 30)) slabRow(R, x0, x1, ty * T, tx * 977 + ty * 31, moss, hash(tx, ty));
    }
}
function slabRow(R, x0, x1, y0, seed, moss) {
  let [x, k] = [x0, 0];
  while (x < x1) {
    let w = Math.round(26 + hash(seed, k, 3) * 40);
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

/**
 * Andaimes no lugar das vigas: tábuas (`planks`, na frente) e o que as segura (`frame`, atrás): pés com travessas até o
 * chão (ou a viga de baixo) ou, quando ele está longe, correntes do teto.
 */
const LEGS_UP_TO = 7.5 * T;
export function scaffold(planks, frame, plan) {
  const board = (x0, y0, length, thick, id, h0, tone) =>
    planks.area(x0, y0, x0 + length, y0 + thick, (X, Y) => {
      const [x, y] = [X - x0, Y - y0];
      if (Math.min(x, length - 1 - x) < 2 && hash(x + id * 7, y, id) < 0.45) return; // ponta lascada
      const nail = (x === 4 || x === length - 5) && y === Math.floor(thick / 2);
      const grain = (noise(x * 0.16, y * 1.5 + id * 9, 2, id) - 0.5) * 1.5;
      const mat = nail ? 'ferro' : fbm(x + id * 40, y * 3, 18, id) > 0.62 ? 'madeira2' : 'madeira';
      planks.max(
        X,
        Y,
        h0 + Math.sin(((y + 0.5) / thick) * Math.PI) * 1.5 + grain + (nail ? 2 : 0),
        mat,
        tone + (hash(id, 3) - 0.5) * 0.14 + (y ? 0 : 0.1),
      );
    });
  /** Fileira de tábuas entre x0 e x1 */
  const boards = (x0, x1, min, y, thick, vary, id, h0, tone) => {
    for (let x = x0, i = 0; x < x1; i++) {
      const length = Math.min(x1 - x, Math.round(min + hash(id, i, vary) * (min + 4)));
      board(x, y, length, thick, id * 10 + (vary - 1) * 100 + i, h0, tone);
      x += length + 1;
    }
  };
  const post = (cx, y0, y1, id) => {
    const r = 3;
    frame.area(cx - r, y0, cx + r + 1, y1, (x, y) => {
      const u = (x - cx) / (r + 0.5);
      frame.max(x, y, 1 + Math.sqrt(1 - u * u) * r + (noise((x - cx) * 1.4 + id, y * 0.14, 2, id) - 0.5) * 1.4, 'madeira2', -0.05);
    });
  };
  const brace = (xa, ya, xb, yb, id, tone) => {
    const r = 1.8;
    const length = Math.hypot(xb - xa, yb - ya);
    const [ux, uy] = [(xb - xa) / length, (yb - ya) / length];
    frame.area(Math.min(xa, xb) - 3, Math.min(ya, yb) - 3, Math.max(xa, xb) + 4, Math.max(ya, yb) + 4, (x, y) => {
      const p = (x - xa) * ux + (y - ya) * uy;
      const q = (y - ya) * ux - (x - xa) * uy;
      if (p < 0 || p > length || Math.abs(q) > r) return;
      frame.max(
        x,
        y,
        1.4 + Math.sqrt(Math.max(0, 1 - (q / (r + 0.4)) ** 2)) * r + (noise(p * 0.14, q * 1.4 + id, 2, id) - 0.5) * 1.3,
        'madeira2',
        tone,
      );
    });
  };
  plan.beams.forEach(([tx, ty, n], k) => {
    const [x0, x1, y] = [tx * T, (tx + n) * T, ty * T];
    const id = k * 13 + 5;
    boards(x0 - 3, x1 + 3, 40, y, 6, 1, id, 6, 0.05);
    boards(x0 + 2, x1 - 2, 50, y + 6, 5, 2, id, 3.4, -0.14);
    const [left, right] = [plan.standBelow(x0 + 14, y + 40), plan.standBelow(x1 - 14, y + 40)];
    // Entre duas paredes (poço, vão no piso): encaixada nelas, sem pés nem correntes
    if (plan.rock(tx - 1, ty) && plan.rock(tx + n, ty)) return;
    if (Math.max(left, right) - y > LEGS_UP_TO) {
      for (const cx of [x0 + 10, x1 - 11]) chain(frame, cx, plan.ceilingAbove(cx, y - 4), y + 2);
      return;
    }
    post(x0 + 12, y + 8, left, id);
    post(x1 - 13, y + 8, right, id + 1);
    for (let yy = y + 14; yy + 40 < Math.min(left, right); yy += 84) {
      const foot = Math.min(yy + 74, Math.min(left, right) - 6);
      brace(x0 + 12, yy, x1 - 13, foot, id + yy, -0.12);
      brace(x1 - 13, yy, x0 + 12, foot, id + yy + 3, -0.16);
    }
  });
}

/** Espinhos de ferro, com sangue seco em algumas pontas */
export function spikes(R, plan) {
  for (const [tx, ty, n] of plan.spikes) {
    const y1 = (ty + 1) * T;
    for (let k = 0; k < n * 4; k++) {
      const cx = tx * T + 4 + k * 8 + (hash(k, tx) - 0.5) * 3;
      const height = 19 + hash(k, tx, 2) * 10;
      const lean = (hash(k, tx, 3) - 0.5) * 0.22;
      for (let y = 0; y < height; y++) {
        const half = 0.35 + (y / height) * 2.7;
        const at = cx + (height - y) * lean;
        for (let x = Math.floor(at - half); x <= at + half; x++) {
          const u = (x + 0.5 - at) / (half + 0.3);
          if (Math.abs(u) > 1) continue;
          const bloody = y < 7 + hash(k, 5) * 6 && hash(k, 6) < 0.6;
          const mat = bloody ? 'sangue' : hash(x, y, 4) < 0.14 ? 'ferrugem' : 'ferro';
          R.max(x, Math.round(y1 - height + y), 2 + Math.sqrt(1 - u * u) * half + (k % 2) * 1.5, mat, k % 2 ? 0 : -0.12);
        }
      }
    }
  }
}
