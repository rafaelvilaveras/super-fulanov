// Paisagens do mar, à noite e com tempestade: vistas da saída do Covil e das fases do Ato 2.
import { paint } from '../distance.mjs';
import { clamp, fbm, hash, smooth } from '../noise.mjs';

/** Prédio meio afundado: altura do telhado (px acima da água) na coluna `dx` da torre `n`, ou -1 fora dele */
export function steeple(dx, n, size) {
  const u = Math.abs(dx);
  const half = (9 + hash(n, 1, 81) * 7) * size;
  const body = (34 + hash(n, 2, 81) * 40) * size;
  const kind = hash(n, 3, 81);
  if (u > half + 2) return -1;
  if (kind < 0.45) return body + Math.max(0, 1 - u / half) * (46 + hash(n, 4, 81) * 30) * size; // agulha
  if (kind < 0.7) return u > half ? body - 3 : body + ((dx + 99) % 7 < 4 ? 4 * size : 0); // ameias
  return body + Math.sqrt(Math.max(0, 1 - (u / half) ** 2)) * 15 * size + (u < 1.2 ? 14 * size : 0); // cúpula
}

/**
 * Mar de tempestade com as torres da cidade afogada; a água começa em `horizon`. `moon` = [x, y, raio] atrás das nuvens;
 * `beacon` = [x, altura] do farol aceso (ou null).
 */
export function drownedSea(w, h, colors, { horizon = 300, moon: [mx, my, mr] = [w * 0.5, horizon - 160, 26], beacon = null, size = 1 } = {}) {
  const LANES = [
    [150, 0.72, 0],
    [104, 0.5, 57],
  ]; // fileiras de torres: passo, tamanho, desvio
  return paint(w, h, colors, 0.75, (x, y) => {
    const d = Math.hypot(x + 0.5 - mx, y + 0.5 - my);
    const moonlight = Math.exp(-(((x - mx) / 120) ** 2));
    let heat = 0;
    if (y < horizon) {
      // Nuvens pesadas em camadas, rasgadas em volta da lua
      const warp = fbm(x, y, 80, 3) * 60;
      const cloud = fbm(x * 0.7 + warp, y * 2.6 + warp * 0.4, 130, 11, 4);
      const gap = Math.exp(-(((d - mr) / 60) ** 2));
      const lining = Math.exp(-((cloud - 0.5) ** 2) / 0.0016);
      let v = 0.1 + 0.2 * smooth(0, horizon, y) + (cloud - 0.5) * 0.4 + lining * (0.05 + 0.34 * Math.exp(-d / 110)) + gap * 0.16;
      // Lua: borda mais escura, mares em manchas e nuvem que passa na frente
      if (d < mr && cloud < 0.6) v = 0.95 - 0.16 * (d / mr) ** 4 - smooth(0.48, 0.62, fbm(x, y, mr * 0.62, 5)) * 0.22 - smooth(0.4, 0.6, cloud) * 0.5;
      heat = d < mr ? 1 : gap * 0.5;
      // Chuva ao longe: véus inclinados
      v += smooth(0.55, 0.75, fbm(x + y * 0.4, 7, 70, 21)) * 0.07 * smooth(horizon - 170, horizon, y);
      for (const [step, k, shift] of LANES) {
        const n = Math.floor((x + shift) / step);
        const cx = (n + 0.5) * step - shift + (hash(n, 5, 82 + shift) - 0.5) * step * 0.5;
        const up = horizon - y;
        const roof = steeple(x + 0.5 - cx - up * (hash(n, 6, 82) - 0.5) * 0.12, n + shift, k * size);
        if (roof < up) continue;
        const lit = Math.abs(x + 0.5 - cx) < 1.6 * size && up > 14 * k * size && up % 17 < 6 && hash(n, Math.floor(up / 17), 83) < 0.2;
        v = lit ? 0.72 : 0.13 + (1 - k) * 0.14 + (x + 0.5 < cx ? 0.03 : 0) + 0.1 * smooth(50, 0, up) * fbm(x, y * 2, 30, 84);
        heat = lit ? 1 : 0;
      }
      if (beacon) {
        const [bx, tall] = beacon;
        const up = horizon - y;
        const u = Math.abs(x + 0.5 - bx);
        const beam = Math.abs(y - (horizon - tall - 6) + (x - bx) * 0.16);
        const reach = Math.abs(x - bx);
        if (reach > 8 && beam < 3 + reach * 0.07) v += 0.32 * Math.exp(-reach / 260) * (1 - (beam / (3 + reach * 0.07)) ** 2);
        if (up < tall && u < 7 - (up / tall) * 2.6) v = 0.2 + (Math.floor(up / 13) % 2 ? 0.07 : 0) - (x > bx ? 0.05 : 0);
        else if (up < tall + 12 && u < 6) [v, heat] = up < tall + 2 ? [0.3, 0] : [0.96 - u * 0.05, 1];
        else if (up < tall + 18 && u < 6 - (up - tall - 12)) v = 0.16;
      }
      return [clamp(v + 0.12 * smooth(horizon - 34, horizon, y), 0.02, 0.98), heat];
    }
    // Água: cristas mais largas e separadas quanto mais perto, com o rastro da lua
    const near = (y - horizon) / Math.max(1, h - horizon);
    const scale = 5 + near * 46;
    const crest = fbm(x / (1 + near * 1.4) + fbm(x, y, 40, 31) * 14, (y - horizon) * (3.4 - near * 1.8), scale, 33, 2);
    const wave = smooth(0.54, 0.7, crest);
    const foam = crest > 0.72 - near * 0.05 && hash(x >> 1, y, 35) < 0.7;
    const glitter = moonlight * (0.4 + 0.6 * smooth(0.5, 0.66, crest)) * (1 - near * 0.7);
    return [clamp(0.13 + 0.12 * (1 - near) + wave * 0.17 + glitter * 0.38 + (foam ? 0.22 : 0), 0.02, 0.98), glitter * 0.7];
  });
}

/** Cais ao longe, a meia distância: estacas tortas com cordas e gaivotas; `floor` = linha da água */
export function pilings(w, h, colors, { floor, from = 0 }) {
  const STEP = 58;
  return paint(w, h, colors, 0.5, (x, y) => {
    if (x < from) return null;
    const n = Math.floor(x / STEP);
    let v = null;
    for (const k of [n - 1, n, n + 1]) {
      const lean = (hash(k, 1, 91) - 0.5) * 0.18;
      const cx = (k + 0.5) * STEP + (hash(k, 2, 91) - 0.5) * 24 + (floor - y) * lean;
      const top = floor - 60 - hash(k, 3, 91) * 74;
      const r = 4 + hash(k, 4, 91) * 2.4;
      const u = (x + 0.5 - cx) / r;
      if (y > top && y < floor + 40 && Math.abs(u) < 1) v = 0.26 - u * 0.12 + ((y - top) % 23 < 3 ? -0.08 : 0) + (y > floor - 12 ? -0.06 : 0);
      // Corda até a estaca seguinte
      const nx = (k + 1.5) * STEP + (hash(k + 1, 2, 91) - 0.5) * 24;
      const t = (x - cx) / (nx - cx);
      const [ya, yb] = [top + 12, floor - 60 - hash(k + 1, 3, 91) * 74 + 12];
      if (v === null && t > 0 && t < 1 && Math.abs(y - (ya + (yb - ya) * t + Math.sin(t * Math.PI) * 20)) < 1) v = 0.22;
    }
    return v;
  });
}
