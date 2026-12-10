// Armas no estilo volumétrico (volume.mjs). Desenhos atuais: armas modernas da versão C (modern.mjs).
// Cada arma é desenhada em coordenadas locais com origem no CABO (onde fica a mão de perto),
// x ao longo do cano e y para baixo. `forend` é onde a mão de apoio segura (telha, cabo da frente).
// O gerador recorta cada desenho e grava o PNG + a posição do cabo e da telha (weapons.json).
import { canvas, ramp } from './volume.mjs';
import { MODERN_ART, MODERN_MATS, MODERN_MK3 } from './modern.mjs';

export const MATS = {
  metal: ramp(0x5a5f68, { spread: 1.1 }),
  steel: ramp(0x8a909a, { spread: 1.1 }),
  wood: ramp(0x6a4a30, { sat: 0.7 }),
  brass: ramp(0xa8884a, { sat: 0.7 }),
  copper: ramp(0xa0603a, { sat: 0.8 }),
  olive: ramp(0x5a6438, { sat: 0.7 }),
  red: ramp(0x8a3030, { sat: 0.8 }),
  glass: ramp(0x5ad8e8, { sat: 0.8 }),
  blue: ramp(0x3a78d0, { sat: 0.9 }),
  green: ramp(0x5a9a2a, { sat: 0.9 }),
};

const C = 24; // origem dentro da tela de trabalho (recortada depois)

/**
 * Desenha numa tela grande com a origem em (C, C). `mats` troca os materiais; `t` é o nível (0-2) passado ao
 * desenho; `post(grid, C)` retoca a grade já pronta. `box` recorta numa caixa fixa (mesmo cabo nos 3 níveis).
 */
export function renderWeapon(w, mats = MATS, post, t = 0, box) {
  const grid = paintWeapon(w, mats, post, t);
  return crop({ grid, forend: w.forend }, box);
}
function paintWeapon({ paint }, mats, post, t) {
  const c = canvas(64, 48);
  const p = {
    limb: (a, b, r, m) => c.limb([a[0] + C, a[1] + C], [b[0] + C, b[1] + C], r, m),
    blob: (x, y, rx, ry, m) => c.blob(x + C, y + C, rx, ry, m),
    tube: (a, b, radii, m) => c.tube([a[0] + C, a[1] + C], [b[0] + C, b[1] + C], radii, m),
    dot: (x, y, col) => c.dot(x + C, y + C, col),
    line: (a, b, col) => c.line([a[0] + C, a[1] + C], [b[0] + C, b[1] + C], col),
  };
  paint(p, t);
  const grid = c.finish(mats);
  post?.(grid, C);
  return grid;
}
/** Caixa [x0, y0, x1, y1] que cobre o desenho de todas as grades */
function bounds(grids) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -1;
  let y1 = -1;
  for (const g of grids)
    g.forEach((row, y) => row.forEach((c, x) => {
      if (c === null) return;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }));
  return [x0, y0, x1, y1];
}

/** Recorta o desenho; devolve a grade e, em coordenadas da textura, o cabo (pivot) e a telha (forend) */
function crop({ grid, forend }, box = bounds([grid])) {
  const [x0, y0, x1, y1] = box;
  return {
    grid: grid.slice(y0, y1 + 1).map((r) => r.slice(x0, x1 + 1)),
    pivot: [C - x0, C - y0],
    forend: [Math.round((forend[0] + C - x0) * 10) / 10, Math.round((forend[1] + C - y0) * 10) / 10],
  };
}

// ---------- Armas do Ato 1: modernas (versão C), com upgrades por acessórios ----------
// Os 3 níveis são recortados na mesma caixa: o cabo e a telha ficam no mesmo lugar em todas as texturas.
const TIER_MATS = [MODERN_MATS, MODERN_MATS, MODERN_MK3];
const RENDERED = Object.fromEntries(
  Object.entries(MODERN_ART).map(([id, w]) => {
    const grids = TIER_MATS.map((m, t) => paintWeapon(w, m, undefined, t));
    const box = bounds(grids);
    return [id, grids.map((grid) => crop({ grid, forend: w.forend }, box))];
  }),
);
/** id → { grid, pivot, forend } (Mk I) */
export const WEAPON_ART = Object.fromEntries(Object.entries(RENDERED).map(([id, r]) => [id, r[0]]));
/** id → [Mk II, Mk III] (grades com a mesma caixa do Mk I) */
export const WEAPON_TIERS = Object.fromEntries(Object.entries(RENDERED).map(([id, r]) => [id, [r[1].grid, r[2].grid]]));
