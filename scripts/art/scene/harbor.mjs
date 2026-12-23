// Peças do cais, em relevo: armazéns e sobrados, guindaste, mastros e cordame, o navio naufragado e a torre da barra.
import { arch, cornice, ogive, wall as stoneWall } from './architecture.mjs';
import { fbm, hash, noise, smooth } from './noise.mjs';
import { bezier, taper } from './organic.mjs';
import { chain } from './ornaments.mjs';
import { net, rope, sail } from './marine.mjs';
import { casement, planking } from './skins.mjs';

/** Trave roliça ou lavrada de (xa, ya) a (xb, yb), com meia grossura r */
export function spar(R, xa, ya, xb, yb, r, { h0 = 4, mat = 'madeira', dark = 'madeira2', seed = 1, tone = 0, end = r } = {}) {
  const long = Math.hypot(xb - xa, yb - ya);
  taper(
    R,
    [
      [xa, ya],
      [(xa + xb) / 2, (ya + yb) / 2],
      [xb, yb],
    ],
    r,
    end,
    { h0, mat: (t, u) => (fbm(t * long * 0.1, u * r * 1.2 + seed * 7, 4, seed) > 0.58 ? dark : mat), seed, grain: 1.7, tone },
  );
}

/**
 * Fachada de armazém entre x0 e x1, do chão (`floor`) até `top`: embasamento de pedra, andares de madeira ou reboco com
 * janelas, e telhado de duas águas ou de uma só. `stories` = quantos andares; `doors` = portões no térreo (centros em px).
 */
export function warehouse(
  R,
  x0,
  x1,
  floor,
  top,
  { seed = 1, stones, doors = [], lit = 0.4, ground = 84, roof = 'gable', where = () => true, hoist = false, plank = 0.5 } = {},
) {
  if (!R.touches(x0 - 24, top - 90, x1 + 24, floor)) return;
  const [w, mid] = [x1 - x0, (x0 + x1) / 2];
  const pitch = roof === 'gable' ? w * 0.36 : 26;
  /** Linha do telhado */
  const eave = (x) => top - (roof === 'gable' ? Math.max(0, pitch * (1 - Math.abs(x - mid) / (w / 2))) : pitch * ((x - x0) / w));
  const line = floor - ground; // onde acaba a pedra
  const tall = (line - top) / Math.max(1, Math.round((line - top) / 74));
  const n = Math.max(1, Math.round(w / 58));
  const bay = w / n;
  /** Há janela no vão `k` do andar `story`? Só onde ela cabe inteira debaixo do telhado */
  const windowed = (k, story) => {
    const cx = x0 + (k + 0.5) * bay;
    const head = line - story * tall - tall + 12;
    return tall > 50 && head > Math.max(eave(cx - 22), eave(cx + 22)) + 14 && hash(k, story, seed + 1) < 0.78;
  };
  // Pedra do térreo
  stoneWall(R, x0, line, x1, floor, stones, { seed: seed + 3, h0: 0.6, moss: 0.16, where });
  cornice(R, x0 - 4, x1 + 4, line - 4, 8, { seed, h0: 2, mat: 'madeira' });
  R.area(x0 - 14, eave(mid) - 16, x1 + 14, line - 3, (x, y) => {
    if (!where(x, y)) return;
    const up = y - eave(x);
    if (up < -9) return;
    if (up < 3) {
      // Telhas na beirada, vistas de frente
      const k = Math.floor((x + 400) / 9);
      return R.set(
        x,
        y,
        8 + Math.sin((((x + 400) % 9) / 9) * Math.PI) * 2 - (up > -1 ? 2 : 0),
        'telha',
        (hash(k, 1, seed) - 0.5) * 0.24 + (up < -7 ? 0.1 : 0) - (up > 0 ? 0.2 : 0),
      );
    }
    if (x < x0 || x >= x1) return;
    const u = (x - x0) % bay;
    const k = Math.floor((x - x0) / bay);
    const level = (line - y) % tall;
    const story = Math.floor((line - y) / tall);
    const shade = -0.26 * smooth(16, 0, up - 3);
    const post = Math.min(u, bay - u);
    if (post < 2.6 || x - x0 < 5 || x1 - x < 6)
      return R.set(x, y, 4 + (noise(x, y * 0.13, 2, seed + k) - 0.5) * 1.6, fbm(x * 2, y * 0.3, 14, seed) > 0.6 ? 'madeira2' : 'madeira', shade);
    if (level < 5) return R.set(x, y, 4.4 - Math.abs(level - 2.5) * 0.5 + (noise(x * 0.13, y, 2, seed) - 0.5) * 1.4, 'madeira', shade + 0.02);
    const pane = windowed(k, story)
      ? casement(Math.floor(u - (bay - 20) / 2), Math.floor(tall - 12 - level), 20, 26, {
          lit: hash(k, story, seed + 2) < lit,
          seed: k * 5 + story,
          shutters: 7,
        })
      : null;
    if (pane) return R.set(x, y, pane.h, pane.mat, pane.mat === 'janela' ? pane.tone : pane.tone + shade);
    if (hash(k, story, seed + 3) < plank) {
      const p = planking(x, y, seed + story, { row: 8, long: 70 });
      return R.set(x, y, 1 + p.h, p.mat, p.tone + shade - 0.03);
    }
    const bare = fbm(x, y, 24, seed + 4) > 0.64;
    R.set(
      x,
      y,
      bare ? 0.2 + noise(x, y, 3, seed) : 1.6 + (fbm(x, y, 9, seed + 5) - 0.5) * 1.6,
      bare ? 'barro' : 'reboco',
      shade + (fbm(x * 1.4, y * 0.12, 14, seed + 6) > 0.6 ? -0.1 : 0) + (bare ? -0.06 : 0),
    );
  });
  for (const cx of doors) gateway(R, Math.round(cx), 27, floor, { seed: seed + cx });
  if (hoist) {
    // Viga de içar na ponta do telhado, com roldana e carga
    const y = eave(mid) + 22;
    spar(R, mid - 3, y, mid + 34, y - 2, 3.4, { h0: 9, seed });
    chain(R, Math.round(mid + 28), Math.round(y), Math.round(y + 46), 9);
  }
}
/** Portão de armazém: verga de pedra, duas folhas de tábuas com cintas de ferro; `open` = uma folha encostada, breu dentro */
export function gateway(R, cx, half, floor, { tall = 70, open = false, seed = 1 } = {}) {
  const gap = arch(R, cx, floor - tall + half * 0.4, half, half * 0.42, floor, { h0: 1.4, band: 9, seed });
  R.area(cx - half, floor - tall - 12, cx + half + 1, floor, (x, y) => {
    if (gap(x + 0.5, y + 0.5) <= 0) return;
    const u = Math.abs(x + 0.5 - cx);
    if (open && x > cx) return R.set(x, y, -6, 'breu', 0.04 * smooth(floor - 30, floor, y));
    if (u < 0.9) return R.set(x, y, -2, 'breu');
    const strap = Math.abs(y - floor + tall * 0.74) < 2.4 || Math.abs(y - floor + tall * 0.2) < 2.4;
    const board = (u + 1) % 8;
    const nail = strap && board > 3 && board < 5;
    R.set(
      x,
      y,
      0.4 + (strap ? 2 : (noise(x * 1.3, y * 0.14, 2, seed) - 0.5) * 1.4) + (nail ? 1 : 0) - (board < 1 && !strap ? 1.6 : 0),
      strap ? 'ferro' : fbm(x, y * 0.3, 15, seed) > 0.58 ? 'tabuaEscura' : 'tabua',
      -0.04,
    );
  });
}

/** Guindaste de cais: mastro com escoras, lança para o lado `side` e cabo com gancho; devolve a ponta do cabo */
export function crane(R, x, floor, { tall = 190, reach = 96, side = 1, drop = 80, seed = 1 } = {}) {
  const tip = [x + side * reach, floor - tall - 24];
  spar(R, x, floor, x, floor - tall, 6, { h0: 5, seed, end: 5 });
  spar(R, x - side * 26, floor, x, floor - tall * 0.42, 3.6, { h0: 3, seed: seed + 1 });
  spar(R, x + side * 24, floor, x, floor - tall * 0.36, 3.6, { h0: 3, seed: seed + 2 });
  spar(R, x - side * 18, floor - tall + 14, ...tip, 4.6, { h0: 8, seed: seed + 3, end: 3 });
  spar(R, x, floor - tall * 0.56, x + side * reach * 0.52, floor - tall - 6, 3, { h0: 6, seed: seed + 4 });
  // Tambor com o cabo enrolado
  R.area(x - 10, floor - 52, x + 11, floor - 32, (px, py) => {
    const u = (py + 0.5 - floor + 42) / 9;
    if (Math.abs(u) < 1) R.max(px, py, 9 + Math.sqrt(1 - u * u) * 7 - (px % 3 ? 0 : 1.2), 'corda', ((px + py) >> 2) % 5 ? 0 : -0.08);
  });
  for (const s of [-1, 1])
    R.area(x + s * 11 - 2, floor - 56, x + s * 11 + 3, floor - 28, (px, py) => {
      const q = Math.abs(py + 0.5 - floor + 42) / 13;
      if (q < 1) R.max(px, py, 14 + Math.sqrt(1 - q * q) * 3, 'madeira2', Math.abs(q - 0.8) < 0.1 ? 0.1 : 0);
    });
  rope(R, [x, floor - 48], [x - side * 12, floor - tall + 12], 0, { r: 1, h0: 9 });
  rope(R, [x - side * 14, floor - tall + 11], tip, 3, { r: 1, h0: 12 });
  const [hx, hy] = [Math.round(tip[0] - side * 3), Math.round(tip[1] + drop)];
  R.area(hx - 6, tip[1] - 5, hx + 7, tip[1] + 8, (px, py) => {
    const d = Math.hypot(px + 0.5 - hx, py + 0.5 - tip[1] - 2);
    if (d < 5.4) R.max(px, py, 13 - Math.abs(d - 3) * 0.8, d < 1.4 ? 'breu' : 'ferro');
  });
  rope(R, [hx, tip[1] + 2], [hx, hy], 0, { r: 1, h0: 8 });
  return [hx, hy];
}

/** Costelas e tábuas do porão, com rombos por onde se vê o mar */
export function hold(R, x0, y0, x1, y1, { seed = 1, holes = [], ribs = 38, where = () => true } = {}) {
  R.area(x0, y0, x1, y1, (x, y) => {
    if (!where(x, y)) return;
    const p = planking(x, y, seed, { row: 9, long: 90 });
    R.set(x, y, p.h - 1, p.mat, p.tone - 0.12);
  });
  for (const [cx, cy, rx, ry] of holes)
    R.area(cx - rx - 8, cy - ry - 8, cx + rx + 8, cy + ry + 8, (x, y) => {
      // Rasgo que segue as tábuas: cada fiada quebra num ponto
      const row = Math.floor(y / 9);
      const q = Math.hypot((x - cx + (hash(row, 1, seed + cx) - 0.5) * rx * 0.7) / rx, (y - cy) / ry);
      if (q < 1) R.clear(x, y);
      else if (q < 1.14) R.touch(x, y, { sink: -1, tone: 0.08 });
    });
  if (!ribs) return;
  for (let x = x0 + 14, k = 0; x < x1 - 6; x += ribs, k++) {
    const bow = (hash(k, 2, seed) - 0.5) * 10;
    taper(R, bezier([x, y0 - 4], [x + bow, y0 + (y1 - y0) * 0.3], [x + bow, y0 + (y1 - y0) * 0.7], [x - bow, y1 + 4]), 4.6, 5.4, {
      h0: 2,
      seed: seed + k,
      grain: 1.8,
      mat: (t, u) => (fbm(t * 80, u + k * 9, 14, seed) > 0.56 ? 'tabuaEscura' : 'tabua'),
      tone: -0.02,
    });
  }
}

/** Mastro com verga, vela rasgada e cordame; `lean` = px que o topo sai do prumo */
export function mast(R, x, y, tall, { lean = 30, yard = 110, at = 0.66, seed = 1, cloth = 90, shrouds = 46, h0 = 5 } = {}) {
  const top = (k) => [x + lean * k, y - tall * k];
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) rope(R, [x + s * (shrouds - i * 16), y], top(at + 0.16), 3 * s, { r: 0.8, h0: h0 - 2 });
  // Enfrechates: os degraus de corda
  for (let k = 0.12; k < at; k += 0.1) {
    const [ax] = top(k * 1.16);
    const half = shrouds * (1 - k / (at + 0.2));
    rope(R, [x + (ax - x) - half, y - tall * k], [ax + half, y - tall * k], 2, { r: 0.6, h0: h0 - 2.6 });
  }
  spar(R, x, y, ...top(1), tall * 0.012 + 3.6, { h0, seed, end: 2.2 });
  const [yx, yy] = top(at);
  const tilt = lean * 0.1;
  if (cloth) sail(R, Math.round(yx - yard / 2 + 8), Math.round(yy + 2), yard - 22, cloth, seed, { h0: h0 + 2 });
  spar(R, yx - yard / 2, yy - tilt, yx + yard / 2, yy + tilt, 3.2, { h0: h0 + 7, seed: seed + 5 });
  R.area(yx - 5, yy - 5, yx + 6, yy + 6, (px, py) => R.max(px, py, h0 + 11 - Math.abs(px - yx) * 0.4, 'corda', (px + py) % 3 ? 0 : -0.1));
}

/** Muro do cais visto de frente embaixo d'água: blocos grandes com argolas e uma arcada cega */
export function quayWall(R, x0, x1, y0, y1, stones, { seed = 1, arches = 0, where = () => true } = {}) {
  stoneWall(R, x0, y0, x1, y1, stones, { seed, h0: 0.5, moss: 0.1, where });
  if (!arches) return;
  const step = (x1 - x0) / arches;
  for (let i = 0; i < arches; i++) {
    const cx = Math.round(x0 + step * (i + 0.5));
    const half = Math.min(62, step / 2 - 26);
    const spring = y0 + half * 0.9 + 26;
    const gap = ogive(cx, spring, half, half * 0.9);
    R.area(cx - half - 12, y0, cx + half + 13, y1, (x, y) => {
      const q = gap(x + 0.5, y + 0.5);
      if (q > 0) return gap(x - 6, y - 4) > 0 ? R.clear(x, y) : R.set(x, y, -4 + (fbm(x, y, 8, seed) - 0.5) * 2, 'pedraUmida', -0.14);
      if (q > -11)
        R.max(
          x,
          y,
          3 + (fbm(x, y, 8, seed + 1) - 0.5) * 1.6 - (Math.floor((x + y) / 14) !== Math.floor((x + y - 1) / 14) ? 1.4 : 0),
          'pedraClara',
          0.02,
        );
    });
  }
}
export { net };
