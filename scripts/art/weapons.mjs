// Armas no estilo volumétrico (volume.mjs), na escala do corpo (~55% do desenho antigo).
// Cada arma é desenhada em coordenadas locais com origem no CABO (onde fica a mão de perto),
// x ao longo do cano e y para baixo. `forend` é onde a mão de apoio segura (telha, cabo da frente).
// O gerador recorta cada desenho e grava o PNG + a posição do cabo e da telha (weapons.json).
import { canvas, mix, ramp } from './volume.mjs';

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

const DARK = 0x16141a;
const C = 24; // origem dentro da tela de trabalho (recortada depois)

/** Desenho de uma arma: `forend` em coordenadas locais; `paint` desenha com o pincel */
const weapon = (forend, paint) => ({ forend, paint });

/**
 * Desenha numa tela grande com a origem em (C, C). `mats` troca os materiais (níveis de upgrade);
 * `post(grid, C)` retoca a grade de cores já pronta (antes do recorte).
 */
export function renderWeapon({ forend, paint }, mats = MATS, post) {
  const c = canvas(64, 48);
  const p = {
    limb: (a, b, r, m) => c.limb([a[0] + C, a[1] + C], [b[0] + C, b[1] + C], r, m),
    blob: (x, y, rx, ry, m) => c.blob(x + C, y + C, rx, ry, m),
    tube: (a, b, radii, m) => c.tube([a[0] + C, a[1] + C], [b[0] + C, b[1] + C], radii, m),
    dot: (x, y, col) => c.dot(x + C, y + C, col),
    line: (a, b, col) => c.line([a[0] + C, a[1] + C], [b[0] + C, b[1] + C], col),
  };
  paint(p);
  const grid = c.finish(mats);
  post?.(grid, C);
  return crop({ grid, forend });
}

/** Cabo inclinado (mão de perto) */
const grip = (p, m = 'wood') => p.limb([0.3, -0.6], [-0.5, 2.8], 1.15, m);

export const ART = {
  // Motosserra (~25 px): mão de perto no cabo de trás, de apoio na alça de cima
  saw: weapon([3, -4.6], (p) => {
    p.limb([0, 0], [-0.6, 3], 1.1, 'metal');
    p.limb([-1, -4.6], [6, -4.6], 0.8, 'metal');
    p.blob(2.5, -1.2, 4.2, 3.2, 'red');
    p.limb([6, -1], [21, -1], 1.6, 'steel');
    p.blob(21, -1, 1.6, 1.6, 'steel');
    for (let x = 7; x < 21; x += 2) {
      p.dot(x, -2.8, 0xcfd4da);
      p.dot(x + 1, 0.8, 0xcfd4da);
    }
  }),
  // Metralhadora (~29 px): coronha, carregador, camisa ventilada, freio de boca
  mg: weapon([9, -0.6], (p) => {
    grip(p);
    p.limb([-8, -1.5], [-2, -1.5], 1.8, 'wood');
    p.limb([3, -0.5], [3.6, 3.8], 1.3, 'metal');
    p.tube([-2, -2], [6, -2], [2, 2], 'metal');
    p.limb([0, -4.8], [5, -4.8], 0.7, 'metal');
    p.limb([6, -2], [14, -2], 1.3, 'metal');
    for (let x = 7; x < 14; x += 2) p.dot(x, -2.2, DARK);
    p.limb([14, -2], [19.5, -2], 0.8, 'steel');
    p.blob(20.3, -2, 1.1, 1.4, 'metal');
  }),
  // Escopeta de cano único, de bomba (~29 px; versão 1 "Caça antiga", escolha do usuário)
  shotgun: weapon([9, 0.8], (p) => {
    p.limb([-7, -1], [-1, -0.8], 1.6, 'wood');
    p.limb([-1, -1], [5, -1], 1.4, 'metal');
    p.limb([4, -1.6], [21, -1.6], 0.8, 'steel');
    p.limb([5, 0.2], [17, 0.2], 0.6, 'metal');
    p.limb([7, 0.5], [11.5, 0.5], 1.1, 'wood');
    p.limb([0.3, -0.3], [-0.4, 2.4], 1, 'wood');
    p.dot(21.5, -1.6, DARK);
  }),
  // Escopeta Dupla: dois canos de abrir, fita de latão, coronha grossa (~26 px)
  dshotgun: weapon([7, 1], (p) => {
    p.limb([-8, -0.4], [-1, -1], 2, 'wood');
    p.limb([-1, -1.2], [3, -1.2], 1.7, 'metal');
    p.limb([3, -2.3], [17, -2.3], 0.85, 'steel');
    p.limb([3, -0.5], [17, -0.5], 0.85, 'steel');
    p.line([3, -1.4], [17, -1.4], DARK);
    p.line([4, -3.3], [16, -3.3], 0xc8a050);
    p.limb([4, 0.8], [10, 0.8], 1.1, 'wood');
    p.limb([0.3, -0.3], [-0.4, 2.4], 1, 'wood');
    p.dot(17.6, -2.3, DARK);
    p.dot(17.6, -0.5, DARK);
  }),
  // Lança-granadas de tambor (~23 px)
  grenade: weapon([9.5, 2.6], (p) => {
    grip(p);
    p.limb([-6, -1.5], [-2, -1.5], 1.6, 'wood');
    p.limb([9, 0.5], [10, 3], 1, 'wood');
    p.tube([5, -2], [15, -2], [2.4, 2.4], 'metal');
    p.dot(15.6, -2, DARK);
    p.blob(2, -1.6, 3.4, 3.4, 'metal');
    for (const [x, y] of [[1, -3], [3, -3], [2, -0.5]]) p.dot(x, y, DARK);
    p.line([7, -4.2], [7, 0.2], 0xc8a050);
  }),
  // Lança-foguetes (~33 px): tubo no ombro, dois cabos
  rocket: weapon([8.3, 2.6], (p) => {
    p.limb([0, 0.3], [-0.5, 3], 1.1, 'metal');
    p.limb([8, 0.3], [8.5, 3], 1.1, 'metal');
    p.limb([-10, -2.5], [-8, -2.5], 3.2, 'metal');
    p.limb([-8, -2.5], [20, -2.5], 2.8, 'olive');
    p.limb([20, -2.5], [22, -2.5], 3.1, 'metal');
    p.line([14, -5.2], [14, 0.2], 0xc8a838);
    p.blob(4, -6, 1.6, 1.2, 'metal');
    p.dot(22.6, -2.5, 0xc0402f);
  }),
  // Raio (~23 px): corpo de aço, bobinas de cobre, bulbo de vidro aceso
  lightning: weapon([6, 0.4], (p) => {
    grip(p);
    p.tube([-3, -2], [5, -2], [2.3, 2.6], 'metal');
    p.limb([5, -2], [16, -2], 0.8, 'steel');
    for (const x of [7, 9.5, 12]) p.blob(x, -2, 0.9, 2.6, 'copper');
    p.blob(17.5, -2, 2.4, 2.4, 'glass');
    p.dot(16.8, -2.8, 0xf4f4f4);
  }),
  // Trilho (~33 px): dois trilhos com energia verde entre eles e luneta
  rail: weapon([11, 0.8], (p) => {
    grip(p);
    p.limb([-7, -1.8], [-2, -1.8], 1.6, 'metal');
    p.tube([-2, -2], [5, -2], [2.2, 2.2], 'metal');
    p.limb([4, -3.6], [24, -3.6], 0.8, 'metal');
    p.limb([4, -0.4], [24, -0.4], 0.8, 'metal');
    p.line([5, -2], [23, -2], 0x8ad13a);
    for (let x = 6; x < 23; x += 3) p.dot(x, -2, 0xd4f28a);
    p.limb([0, -5.6], [5, -5.6], 0.9, 'metal');
    p.dot(5.5, -5.6, 0x73eff7);
  }),
  // Plasma (~21 px): corpo atarracado, célula azul, emissor anelado
  plasma: weapon([7, 0.8], (p) => {
    grip(p);
    p.blob(3, -2, 6.5, 3, 'metal');
    for (const x of [-1, 1, 3]) p.line([x, -3.5], [x, -0.6], DARK);
    p.limb([3, -5], [8, -5], 1.2, 'blue');
    p.limb([9, -2], [14, -2], 1.6, 'steel');
    p.blob(11.5, -2, 0.8, 2, 'blue');
    p.dot(14.6, -2, 0x9ad8ff);
  }),
  // Desintegrador (~26 px): casco escuro, núcleo verde, duas garras com pontas acesas
  disintegrator: weapon([6, 1.6], (p) => {
    p.limb([0, 1], [-0.6, 4], 1.1, 'metal');
    p.limb([-3, -5], [-4, 0], 1, 'metal');
    p.limb([8, -5], [18, -4.5], 1, 'steel');
    p.limb([8, 0], [18, -0.5], 1, 'steel');
    p.dot(18.8, -4.5, 0xd4f28a);
    p.dot(18.8, -0.5, 0xd4f28a);
    p.blob(3, -2.5, 6, 4.2, 'metal');
    p.blob(3, -2.5, 2.5, 2.5, 'green');
    p.dot(2.4, -3.2, 0xd4f28a);
    for (const x of [11, 14]) p.dot(x, -2.5, 0x8ad13a);
  }),
};

/** Recorta o desenho; devolve a grade e, em coordenadas da textura, o cabo (pivot) e a telha (forend) */
function crop({ grid, forend }) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -1;
  let y1 = -1;
  grid.forEach((row, y) =>
    row.forEach((c, x) => {
      if (c === null) return;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }),
  );
  return {
    grid: grid.slice(y0, y1 + 1).map((r) => r.slice(x0, x1 + 1)),
    pivot: [C - x0, C - y0],
    forend: [Math.round((forend[0] + C - x0) * 10) / 10, Math.round((forend[1] + C - y0) * 10) / 10],
  };
}

/** id → { grid, pivot, forend } */
export const WEAPON_ART = Object.fromEntries(Object.entries(ART).map(([id, w]) => [id, renderWeapon(w)]));

// ---------- Upgrades (estilo "Brasa", escolha do usuário entre 3) ----------
// Mk II: o cano esquenta em direção à boca. Mk III: casco carbonizado com rachaduras em brasa e o cano em chamas.
const EMBER = 0xff6a20;
const pixelHash = (x, y) => ((((x * 73856093) ^ (y * 19349663) ^ 583) >>> 0) % 1000) / 1000;
/** Pixel de dentro do desenho (não é contorno) */
const inside = (g, x, y) => g[y]?.[x] != null && g[y - 1]?.[x] != null && g[y + 1]?.[x] != null;
const span = (g) => {
  let x0 = Infinity;
  let x1 = -1;
  g.forEach((r) => r.forEach((v, x) => { if (v != null) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } }));
  return [x0, x1];
};
/** Mistura para laranja da metade do desenho até a boca do cano */
const heat = (amount) => (g) => {
  const [x0, x1] = span(g);
  const from = x0 + (x1 - x0) * 0.55;
  g.forEach((r) => r.forEach((v, x) => {
    if (v == null || x < from) return;
    r[x] = mix(v, EMBER, ((x - from) / (x1 - from)) * amount);
  }));
};
const embers = (g) =>
  g.forEach((r, y) => r.forEach((v, x) => {
    if (!inside(g, x, y)) return;
    const h = pixelHash(x, y);
    if (h < 0.07) r[x] = 0xff8a30;
    else if (h < 0.1) r[x] = 0xffd060;
  }));

const TIERS = [
  { mats: MATS, post: heat(0.55) },
  {
    mats: { ...MATS, metal: ramp(0x2e2a26, { spread: 1.1 }), steel: ramp(0x4a4440, { spread: 1.1 }), wood: ramp(0x2a1a14, { sat: 0.7 }) },
    post: (g) => { embers(g); heat(0.8)(g); },
  },
];

/** id → [Mk II, Mk III] (mesma geometria da arma normal: o cabo e a telha não mudam) */
export const WEAPON_TIERS = Object.fromEntries(
  Object.entries(ART).map(([id, w]) => [id, TIERS.map((t) => renderWeapon(w, t.mats, t.post).grid)]),
);
