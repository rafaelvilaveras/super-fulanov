// Magias do Ato 2 (Cidade afogada): as 10 armas do Ato 1 viram magias, na mesma tecla e com o mesmo papel.
// Mesma convenção de weapons.mjs: origem no cabo, x ao longo do cano; `forend` = mão de apoio.
import { mix, ramp } from './volume.mjs';
import { renderWeapon } from './weapons.mjs';

// Formato V1 "Bestiário vivo" (escolha do usuário, 2026-12-10, entre 3): cada magia é uma criatura do abismo
// segurada pela cauda ou pela concha (peixe-leão, ouriço, peixe-agulha, baiacu, lula, enguia, narval,
// peixe-pescador, náutilo), com silhueta própria. Mk II acende as pintas; Mk III é a versão abissal (negra, veias rosa).
// Materiais: body (pele), dark (escuro), accent (espinhos/nadadeiras), core (brilho), flesh (carne), belly (barriga/osso).
const GLOW = 0x7ff0e0;
const gem = (p, x, y, r) => { p.blob(x, y, r, r, 'core'); p.dot(x - r * 0.35, y - r * 0.35, 0xffffff); };
const polar = (cx, cy, a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
const spiral = (p, cx, cy, R, turns, mat, w = 0.5) => {
  let prev = null;
  for (let i = 0; i <= turns * 14; i++) {
    const a = (i / 14) * Math.PI * 2, r = R * (1 - i / (turns * 14 + 2));
    const pt = [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.85];
    if (prev) p.limb(prev, pt, w, mat);
    prev = pt;
  }
};
// saw (Chicote de Maré): o cabo vem de whip.mjs (gen-sprites troca MAGIC_ART.saw)
const SHAPES = {
  shotgun: { forend: [5, -1], paint: (p) => { // peixe-leão: leque de espinhos
    p.tube([-6, -1], [6, -1], [0.5, 1.2], 'body');
    p.blob(10, -1, 4.5, 2.6, 'body');
    p.blob(10, 0.2, 3.5, 1.2, 'belly');
    for (const a of [-2.4, -2.0, -1.6, -1.2]) p.tube([9, -2], polar(9, -2, a, 7), [0.7, 0.2], 'accent');
    for (const a of [1.2, 1.6, 2.0]) p.tube([9, 0.5], polar(9, 0.5, a, 5), [0.6, 0.2], 'accent');
    p.tube([13, -1], [16, -1], [1.2, 0.6], 'body');
    p.dot(13, -2, 0x101010); gem(p, 15.5, -1, 0.8);
  } },
  dshotgun: { forend: [4, -1], paint: (p) => { // ouriço na ponta de um osso
    p.limb([-6, -1], [7, -1], 0.9, 'belly');
    p.blob(-6.4, -1, 1.3, 1.3, 'belly');
    for (let k = 0; k < 14; k++) p.tube([12, -1], polar(12, -1, (k / 14) * Math.PI * 2, 7.5), [0.8, 0.15], 'dark');
    p.blob(12, -1, 4, 4, 'accent');
    gem(p, 12, -1, 1.6);
  } },
  mg: { forend: [6, -1], paint: (p) => { // peixe-agulha
    p.tube([-6, -1], [2, -1], [0.4, 1], 'body');
    p.tube([-7, -3], [-5, -1], [0.3, 0.6], 'accent'); p.tube([-7, 1], [-5, -1], [0.3, 0.6], 'accent');
    p.tube([2, -1], [16, -1], [1.6, 1.4], 'body');
    p.tube([2, -0.2], [16, -0.2], [0.7, 0.6], 'belly');
    p.tube([16, -1], [27, -1], [1.0, 0.2], 'dark');
    p.dot(15, -2, 0x101010);
    for (let x = 4; x < 15; x += 2.5) p.dot(x, -2, GLOW);
  } },
  grenade: { forend: [4, -1], paint: (p) => { // baiacu inflado
    p.tube([-6, -1], [5, -1], [0.5, 1.1], 'body');
    p.tube([-7, -3], [-5.5, -1], [0.3, 0.6], 'body'); p.tube([-7, 1], [-5.5, -1], [0.3, 0.6], 'body');
    p.blob(11, -1, 6, 5.5, 'belly');
    p.blob(11, -3, 5, 3.4, 'body');
    for (let k = 0; k < 10; k++) { const [x, y] = polar(11, -1, (k / 10) * Math.PI * 2, 6); p.tube([x, y], polar(11, -1, (k / 10) * Math.PI * 2, 7.6), [0.4, 0.1], 'dark'); }
    p.dot(14, -3, 0x101010); p.dot(16.5, -0.5, 0x101010);
    gem(p, 11, 0.5, 1.1);
  } },
  rocket: { forend: [6, -1], paint: (p) => { // lula: segura pela cabeça, tentáculos atrás
    for (let k = 0; k < 5; k++) p.tube([6, -2.4 + k * 1.1], [-6, -3.5 + k * 2], [0.8, 0.25], 'flesh');
    p.tube([5, -1], [20, -1], [3.2, 2.6, 0.6], 'flesh');
    p.tube([16, -3.5], [21, -1], [0.9, 0.2], 'accent'); p.tube([16, 1.5], [21, -1], [0.9, 0.2], 'accent');
    p.blob(8.5, -2.4, 1.3, 1.3, 'belly'); p.dot(8.8, -2.5, 0x101010);
    gem(p, 13, -1, 1.2);
  } },
  lightning: { forend: [7, -1], paint: (p) => { // enguia elétrica esticada, boca aberta
    let prev = [-6, -1];
    for (let i = 1; i <= 16; i++) { const pt = [-6 + i * 1.5, -1 + Math.sin(i * 0.9) * 1.3]; p.limb(prev, pt, 0.9 + i * 0.04, 'dark'); prev = pt; }
    p.tube([18, -1], [24, -2], [1.7, 1.2], 'dark');
    p.tube([18, 0], [24, 1.5], [1.2, 0.6], 'dark');
    p.dot(21, -2.6, 0xfff0a0);
    for (let x = -3; x < 17; x += 3) p.dot(x, -1 + Math.sin(((x + 6) / 1.5) * 0.9) * 1.3, 0xfff0a0);
    gem(p, 24.5, -0.5, 0.9);
  } },
  rail: { forend: [10, -1], paint: (p) => { // chifre de narval em espiral
    p.blob(-6, -1, 3, 2.2, 'body');
    p.tube([-4, -1], [30, -1], [1.7, 1.3, 0.2], 'belly');
    for (let x = -2; x < 27; x += 2.2) p.line([x, -2.2 + (x / 30)], [x + 1.4, 0.2 - (x / 30)], 0x8a7a5a);
    p.dot(-7, -1.8, 0x101010);
    gem(p, 2, -1, 0.9);
  } },
  plasma: { forend: [5, -1], paint: (p) => { // peixe-pescador: a isca é o orbe
    p.tube([-6, -1], [4, -1], [0.5, 1.2], 'dark');
    p.blob(9, 0, 5, 4, 'dark');
    p.tube([5, 1.5], [14, 1.5], [0.9, 0.9], 'flesh');
    for (let x = 6; x < 14; x += 1.6) p.tube([x, 1.2], [x + 0.4, -0.6], [0.4, 0.1], 'belly');
    p.limb([8, -3.5], [12, -8], 0.45, 'dark'); p.limb([12, -8], [16, -6], 0.4, 'dark');
    gem(p, 16.5, -5, 2.6);
    p.dot(7, -1.5, 0xfff0a0);
  } },
  disintegrator: { forend: [5, -1], paint: (p) => { // náutilo grande com tentáculos na boca
    p.tube([-6, -1], [5, -1], [0.7, 1.1], 'flesh');
    p.blob(11, -1, 6.2, 6.2, 'belly');
    spiral(p, 11, -1, 5.6, 2, 'accent', 0.55);
    for (let k = 0; k < 4; k++) p.tube([16, -2.6 + k * 1.2], [20, -3.5 + k * 2], [0.6, 0.2], 'flesh');
    gem(p, 11, -1, 1.3);
  } },
};

// ---------- pós-processo dos Mk ----------
const span = (g) => {
  let x0 = Infinity, x1 = -1;
  g.forEach((r) => r.forEach((v, x) => { if (v != null) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } }));
  return [x0, x1];
};
const hash = (x, y, s = 0) => ((((x * 73856093) ^ (y * 19349663) ^ (583 + s)) >>> 0) % 1000) / 1000;
const inside = (g, x, y) => g[y]?.[x] != null && g[y - 1]?.[x] != null && g[y + 1]?.[x] != null && g[y]?.[x - 1] != null && g[y]?.[x + 1] != null;
const tint = (color, amount, from = 0.5) => (g) => {
  const [x0, x1] = span(g);
  const f = x0 + (x1 - x0) * from;
  g.forEach((r) => r.forEach((v, x) => { if (v != null && x >= f) r[x] = mix(v, color, ((x - f) / (x1 - f)) * amount); }));
};
const spots = (colors, density, seed = 0) => (g) =>
  g.forEach((r, y) => r.forEach((v, x) => {
    if (!inside(g, x, y)) return;
    const h = hash(x, y, seed);
    colors.forEach((c, i) => { if (h >= i * density && h < (i + 1) * density) r[x] = c; });
  }));
const all = (...fs) => (g) => fs.forEach((f) => f(g));

// ---------- paleta do Bestiário vivo ----------
const TIERS = [
  { mats: { body: ramp(0x6a8a8a, { sat: 0.6 }), dark: ramp(0x3a4a4e, { sat: 0.6 }), accent: ramp(0xc8604e, { sat: 0.9 }), core: ramp(0xc8e0e0, { sat: 0.5, spread: 0.8 }), flesh: ramp(0xb07a5a, { sat: 0.6 }), belly: ramp(0xd8d0b0, { sat: 0.4 }) } },
  { mats: { body: ramp(0x4a8a9a, { sat: 0.8 }), dark: ramp(0x2a3a44, { sat: 0.7 }), accent: ramp(0xf07a50, { sat: 1 }), core: ramp(0x9af0e4, { sat: 0.9, spread: 0.7 }), flesh: ramp(0xd08a5a, { sat: 0.8 }), belly: ramp(0xe8e0c0, { sat: 0.4 }) }, post: spots([GLOW, 0xfff0a0], 0.05, 1) },
  { mats: { body: ramp(0x22283a, { spread: 1.1 }), dark: ramp(0x14141c, { spread: 1.1 }), accent: ramp(0x6a2a5a, { sat: 0.9 }), core: ramp(0xff6ad8, { sat: 0.9, spread: 0.6 }), flesh: ramp(0x2a2030, { spread: 1.1 }), belly: ramp(0x3a3448, { spread: 1.1 }) }, post: all(spots([0xff8ae0, 0x7ff0e0], 0.06, 2), tint(0xff6ad8, 0.45, 0.6)) },
];

/** id → [Mk I, Mk II, Mk III], cada um { grid, pivot, forend } (mesma geometria: cabo e telha não mudam) */
export const MAGIC_ART = Object.fromEntries(
  Object.entries(SHAPES).map(([id, sh]) => [id, TIERS.map((t) => renderWeapon(sh, t.mats, t.post))]),
);

