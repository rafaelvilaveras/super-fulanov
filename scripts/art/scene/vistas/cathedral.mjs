// Paisagens carmesins: a cidade das catedrais sob o sol negro, com as rosáceas acesas, e as arcadas com estandartes.
import { ogive } from '../architecture.mjs';
import { cylinder, paint } from '../distance.mjs';
import { clamp, fbm, hash, smooth } from '../noise.mjs';

/** Rosácea acesa ao longe: [brilho, calor] no ponto, ou null fora dela */
function burningRose(dx, dy, r) {
  const d = Math.hypot(dx, dy);
  if (d > r + 4) return null;
  if (d > r) return [0.14, 0.4];
  const P = 16;
  const turn = (Math.atan2(dy, dx) / (2 * Math.PI) + 1) * P;
  const f = Math.abs((turn % 1) - 0.5) * 2; // 0 no meio da pétala, 1 entre duas
  const arc = (Math.PI * d) / P; // meia largura da pétala nesse raio
  let on;
  if (d < r * 0.2) on = d < r * 0.16;
  else if (d < r * 0.62) on = d > r * 0.25 && f * arc < arc - 1.6;
  else on = Math.hypot(d - r * 0.8, f * arc) < r * 0.135;
  return on ? [0.6 + 0.32 * (1 - d / r) + (hash(Math.floor(turn), Math.floor(d / 9), 3) - 0.5) * 0.16, 1] : [0.1, 0.4];
}

/**
 * Cidade das catedrais: fachadas colossais com a rosácea em brasa na linha `rose`; em cima, o céu de sangue com o sol
 * negro em `sun` = [x, y, raio]
 */
export function cathedralCity(w, h, colors, { rose = 392, sun: [sx, sy, sr] = [640, 150, 38], step = 360, first = 300 } = {}) {
  /** Contorno da fachada `n`: altura do telhado em cada coluna */
  const roof = (dx, n) => {
    const tall = 168 + hash(n, 1, 71) * 44;
    const u = Math.abs(dx);
    if (u > 134) return -1;
    if (u > 92) {
      // Torres dos lados, com agulha e pináculos
      const t = Math.abs(u - 113);
      const spire = 190 + hash(n, dx > 0 ? 2 : 3, 71) * 60;
      return t < 17 ? tall - 12 + Math.max(0, 1 - t / 13) * spire * 0.62 : tall - 40;
    }
    return tall - 26 - Math.abs(u - 46) * 0.2 + (u < 46 ? (46 - u) * 1.1 : 0) + ((u + 4) % 23 < 3 ? 12 : 0);
  };
  return paint(w, h, colors, 0.75, (x, y) => {
    const [dx0, dy0] = [x + 0.5 - sx, y + 0.5 - sy];
    const d = Math.hypot(dx0, dy0);
    const an = Math.atan2(dy0, dx0);
    // Céu: brasa no horizonte, nuvens rasgadas e a coroa do sol negro
    let v = 0.1 + 0.34 * smooth(30, rose - 40, y) + (fbm(x, y * 2.6, 130, 5) - 0.5) * 0.3 * smooth(-60, 160, y);
    let heat = 0.5 + 0.4 * smooth(80, rose, y);
    if (d < sr) return [0.03, 0];
    const flare = fbm(an * 5 + 40, d * 0.02, 1, 9) * 0.5 + 0.6;
    const corona = Math.exp(-(d - sr) / (15 * flare)) * 0.9 + Math.exp(-(d - sr) / 90) * 0.3;
    v += corona;
    heat += corona;
    const crows =
      hash(Math.floor(x / 23), Math.floor(y / 17), 12) < 0.012 &&
      Math.abs((x % 23) - 11) < 4 &&
      Math.abs((y % 17) - 8 - Math.abs((x % 23) - 11) * 0.5) < 0.9;
    if (crows) v = 0.05;
    // Agulhas da cidade ao longe
    for (let k = 0; k < 2; k++) {
      const cell = 74 - k * 18;
      const n = Math.floor((x + k * 31) / cell);
      const cx = (n + 0.5) * cell - k * 31 + (hash(n, 4 + k, 72) - 0.5) * 24;
      const u = Math.abs(x + 0.5 - cx);
      const top = rose - 96 + k * 44 - hash(n, 6 + k, 72) * 90;
      const half = 8 + hash(n, 8 + k, 72) * 8;
      if (y > top && u < half * Math.min(1, 0.06 + (y - top) / 74)) {
        const lit = u < 1.4 && y > top + 86 && (y - top) % 26 < 9 && hash(n, Math.floor(y / 26), 73) < 0.5;
        [v, heat] = lit ? [0.62, 1] : [0.2 - k * 0.05 + 0.1 * smooth(top, rose + 60, y) * fbm(x, y, 40, 74), 0.5];
      }
    }
    // Fachadas
    const n = Math.round((x - first) / step);
    const dx = x + 0.5 - first - n * step;
    const base = rose + 196;
    const up = base - y;
    const tall = roof(dx, n);
    const glow = Math.exp(-((Math.hypot(dx, y - rose) / 120) ** 2));
    if (up > 0 && up < tall + 60 && tall > 0) {
      const ry = tall + 60 - up;
      v = 0.13 + (Math.floor(ry / 9) % 2 ? 0.012 : 0) + ((Math.abs(dx) + 4) % 46 < 5 ? 0.045 : 0) + (ry < 2 ? 0.1 : 0) + glow * 0.1;
      heat = 0.35 + glow * 0.3;
      if (up % 62 < 4) v += 0.03;
      const window = burningRose(dx, y + 0.5 - rose, 62);
      if (window) return window;
      for (const lx of [-54, -27, 0, 27, 54]) {
        const q = ogive(lx, rose + 96, 10, 15)(dx, y + 0.5);
        if (q > 0 && y < rose + 160)
          return Math.abs(dx - lx) < 0.8 || (y - rose) % 13 < 1
            ? [0.14, 0.5]
            : [0.42 + 0.3 * smooth(rose + 170, rose + 80, y) + (hash(x >> 2, y >> 3, 6) - 0.5) * 0.16, 1];
      }
      for (const lx of [-113, 113]) if (ogive(lx, rose - 16, 5, 9)(dx, y + 0.5) > 0 && y < rose + 34) return [0.5, 1];
    } else {
      v += glow * 0.24;
      heat += glow * 0.4;
    }
    // Névoa nos pés das fachadas
    return [clamp(v + 0.26 * smooth(base - 90, base + 50, y) * (0.6 + 0.4 * fbm(x, y * 3, 60, 9)), 0.02, 0.98), clamp(heat)];
  });
}

/** Arcadas negras a meia distância, com estandartes vermelhos; `floor` = linha do piso; mais acima, pináculos e arcobotantes */
export function crimsonArcade(w, h, colors, { floor = 752 } = {}) {
  const STEP = 212;
  const R = 15;
  const half = STEP / 2 - R;
  /** Andares: [linha onde nascem os arcos, topo, base] */
  const tiers = [
    [floor - 158, floor - 282, floor],
    [floor - 330, floor - 424, floor - 282],
  ];
  return paint(w, h, colors, 0.5, (x, y) => {
    const n = Math.round((x - 40) / STEP);
    const px = x + 0.5 - 40 - n * STEP;
    const bay = Math.floor((x - 40) / STEP);
    const mid = 40 + (bay + 0.5) * STEP;
    let v = null;
    let heat = 0;
    for (const [k, [spring, top, bottom]] of tiers.entries()) {
      if (y < top || y >= bottom) continue;
      const small = k === 1;
      const open = small ? ogive(mid + (x < mid ? -half / 2 : half / 2), spring, half / 2 - 4, half * 0.5) : ogive(mid, spring, half, half * 1.12);
      const q = open(x + 0.5, y + 0.5);
      const c = cylinder(px, R + (y > spring - 13 && y < spring + 4 ? 6 : 0));
      const joint = y % 13 === 0 || (x + (Math.floor(y / 13) % 2) * 11) % 24 === 0;
      if (y > spring - 13 && c !== null) v = 0.28 + c * 0.3 + (fbm(x, y, 12, n) - 0.5) * 0.1;
      else if (q < 0 && y <= spring) v = 0.2 - (joint ? 0.07 : 0) + (q > -7 ? 0.1 + (q > -1.4 ? 0.06 : 0) : 0);
      else if (small && Math.abs(x + 0.5 - mid) < 4) v = 0.26;
      if (small && y > bottom - 22 && (y < bottom - 18 || (x - 40) % 13 < 3)) v = 0.24; // balaustrada
      if (y < top + 9) v = 0.3 - (y - top) * 0.012; // cornija
      // Estandarte pendurado em cada coluna
      const long = small ? 0 : 96 + hash(n, 3, 5) * 46;
      if (long && Math.abs(px) < 12 && y > spring + 16 && y < spring + 16 + long - Math.abs(px) * 0.8)
        [v, heat] = [0.4 - Math.sin(px * 0.6) * 0.08 - (y - spring) * 0.0007, 1];
      if (long && Math.abs(px) < 15 && Math.abs(y - spring - 14) < 1.6) [v, heat] = [0.42, 0.2];
    }
    if (y >= floor) v = 0.22 + (y - floor < 4 ? 0.12 : 0) - Math.min(0.14, (y - floor) * 0.0012);
    // Em cima: pináculos nas colunas e arcobotantes entre eles
    const crest = tiers[1][1];
    if (y < crest) {
      const tall = 74 + hash(n, 5, 5) * 40;
      const up = crest - y;
      if (Math.abs(px) < (up < tall * 0.45 ? 12 : 12 * (1 - (up - tall * 0.45) / (tall * 0.55)))) v = 0.24 - px * 0.006 + (up % 17 < 2 ? 0.07 : 0);
      const t = (x - 40 - bay * STEP) / STEP;
      if (hash(bay, 6, 5) < 0.6) {
        const arc = 34 * Math.sin(t * Math.PI) + 6;
        if (v === null && up < arc + 7 && up > arc - 2) v = 0.2 + (up > arc + 5 ? 0.09 : 0);
      }
    }
    return v === null ? null : [v + 0.18 * smooth(floor - 150, floor + 20, y), heat];
  });
}
