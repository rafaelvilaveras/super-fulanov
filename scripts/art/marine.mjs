// Skins das armas do cheat MARINE (fuzileiro com a armadura azul do Bastião): formas pesadas no estilo
// gótico-militar, com nomes e desenhos próprios. Acabamento B "Azul do capítulo" (escolha do usuário, 2026-12-10,
// entre 3). Mk II acende luzes e esquenta a boca; Mk III escurece a carcaça e carrega a energia.
// Mesma convenção de weapons.mjs: origem no cabo, x ao longo do cano; `forend` = mão de apoio.
import { mix, ramp } from './volume.mjs';
import { renderWeapon } from './weapons.mjs';

const DARK = 0x16141a;
const hash = (x, y, s = 0) => ((((x * 73856093) ^ (y * 19349663) ^ (583 + s)) >>> 0) % 1000) / 1000;
const inside = (g, x, y) => g[y]?.[x] != null && g[y - 1]?.[x] != null && g[y + 1]?.[x] != null;
const span = (g) => { let a = Infinity, b = -1; g.forEach((r) => r.forEach((v, x) => { if (v != null) { a = Math.min(a, x); b = Math.max(b, x); } })); return [a, b]; };
const all = (...fs) => (g) => fs.forEach((f) => f && f(g));

// Peças comuns
const box = (p, x0, x1, y, h, m) => p.tube([x0, y], [x1, y], [h, h], m);
const pistolGrip = (p, m = 'metal') => { p.limb([0.4, -0.4], [-0.6, 3.2], 1.3, m); p.limb([-0.6, 3.2], [0.2, 3.4], 1, m); };
/** Selo de cera com tira de pergaminho pendurada */
const seal = (p, x, y) => { p.limb([x, y], [x - 0.6, y + 4], 0.6, 'parch'); p.blob(x, y, 1.3, 1.3, 'seal'); };

const SHAPES = {
  // Pistola de projéteis: corpo quadrado grosso, cano curto com freio
  pistol: { name: 'Pistola de Projéteis', forend: [3, 1.6], paint: (p) => {
    pistolGrip(p, 'casing');
    box(p, -2, 7, -1.8, 1.8, 'casing');
    box(p, 7, 10.5, -1.8, 1.1, 'metal');
    p.limb([0, -3.9], [5, -3.9], 0.5, 'trim');
    p.dot(11, -1.8, DARK);
  } },
  // Fuzil de projéteis-foguete: caixa grossa, carregador curvo, cano curto com freio
  mg: { name: 'Fuzil de Projéteis', forend: [8, 0.6], paint: (p) => {
    pistolGrip(p, 'casing');
    box(p, -7, -1, -1.6, 1.8, 'casing');
    box(p, -1, 10, -2, 2.8, 'casing');
    p.tube([4, 1], [5.5, 5.2], [1.6, 1.4], 'metal');
    p.limb([5.5, 5.2], [3.8, 6.4], 1.2, 'metal');
    box(p, 10, 17, -2.4, 1.2, 'metal');
    box(p, 17, 19.5, -2.4, 1.8, 'metal');
    p.dot(20.2, -2.4, DARK);
    p.limb([0, -5.3], [7, -5.3], 0.7, 'trim');
    for (const x of [1, 3, 5, 7]) p.dot(x, -2.6, 0x1a1a1e);
    seal(p, 9, -1);
  } },
  // Escopeta de assalto: caixa com bomba grossa e cano protegido
  shotgun: { name: 'Escopeta de Assalto', forend: [9, 0.8], paint: (p) => {
    pistolGrip(p, 'casing');
    box(p, -7, 0, -1.4, 1.8, 'casing');
    box(p, 0, 7, -1.8, 2.3, 'casing');
    box(p, 7, 21, -2.6, 1, 'metal');
    box(p, 7, 16, -0.4, 1.4, 'metal');
    p.limb([8, 0.6], [12, 0.6], 1.4, 'trim');
    for (let x = 9; x < 20; x += 2.5) p.dot(x, -2.6, DARK);
    p.dot(21.6, -2.6, DARK);
  } },
  // Escopeta de dois canos empilhados e caixa de cartuchos ao lado
  dshotgun: { name: 'Escopeta Gêmea', forend: [8, 1], paint: (p) => {
    pistolGrip(p, 'casing');
    box(p, -8, 0, -1.2, 2, 'casing');
    box(p, 0, 6, -1.6, 2.6, 'casing');
    box(p, 6, 19, -3, 1, 'metal');
    box(p, 6, 19, -0.6, 1, 'metal');
    p.line([6, -1.8], [19, -1.8], 0x1a1a1e);
    p.blob(3, 1.8, 2.2, 1.6, 'trim');
    p.dot(19.6, -3, DARK); p.dot(19.6, -0.6, DARK);
    seal(p, -3, 0.6);
  } },
  // Lança-granadas pesado: tubo largo, carregador em caixa
  grenade: { name: 'Lança-granadas Pesado', forend: [9, 2.4], paint: (p) => {
    pistolGrip(p, 'casing');
    box(p, -6, 0, -1.6, 1.8, 'casing');
    box(p, 0, 8, -2, 3, 'casing');
    p.tube([3, 1.4], [3.4, 5], [2.2, 2], 'metal');
    box(p, 8, 17, -2.2, 2.6, 'metal');
    p.limb([16.5, -5], [16.5, 0.6], 0.9, 'trim');
    p.blob(17.6, -2.2, 0.8, 1.8, 'glass');
  } },
  // Lança-mísseis em caixa: dois tubos, mira lateral, dois cabos
  rocket: { name: 'Lança-mísseis', forend: [8.3, 2.6], paint: (p) => {
    p.limb([0, 0.3], [-0.5, 3.2], 1.2, 'casing');
    p.limb([8, 0.3], [8.5, 3.2], 1.2, 'casing');
    box(p, -9, 21, -3, 3.2, 'casing');
    for (const y of [-4.4, -1.4]) { p.blob(21.4, y, 1, 1.2, 'metal'); p.dot(21.8, y, DARK); }
    p.limb([2, -7], [7, -7], 0.8, 'metal'); p.blob(7.5, -7, 1, 1, 'glass');
    p.line([-8, -3], [20, -3], 0x1a1a1e);
    p.limb([12, -6.4], [12, 0.4], 0.8, 'trim');
    seal(p, -4, 0);
  } },
  // Fuzil de arco: caixa com bobinas expostas e forquilha elétrica na boca
  lightning: { name: 'Fuzil de Arco', forend: [6, 0.6], paint: (p) => {
    pistolGrip(p, 'casing');
    box(p, -6, 0, -1.6, 1.8, 'casing');
    box(p, 0, 7, -2, 2.6, 'casing');
    p.limb([7, -2], [15, -2], 0.9, 'metal');
    for (const x of [8, 10, 12]) p.blob(x, -2, 1, 2.6, 'trim');
    p.limb([15, -2], [19, -4.5], 0.6, 'metal'); p.limb([15, -2], [19, 0.5], 0.6, 'metal');
    p.dot(19.4, -4.5, 0x9ad8ff); p.dot(19.4, 0.5, 0x9ad8ff); p.dot(18, -2, 0xc8ecff);
  } },
  // Fuzil de precisão longo: cano comprido com aletas, luneta grande
  rail: { name: 'Fuzil de Agulha', forend: [11, 0.8], paint: (p) => {
    pistolGrip(p, 'casing');
    box(p, -8, -1, -1.6, 1.8, 'casing');
    box(p, -1, 8, -2, 2.4, 'casing');
    p.limb([8, -2], [27, -2], 0.8, 'metal');
    for (let x = 9; x < 20; x += 2) p.limb([x, -3.4], [x, -0.6], 0.45, 'metal');
    p.tube([0, -5.8], [8, -5.8], [1.2, 1.3], 'metal'); p.blob(8.4, -5.8, 0.7, 1.2, 'glass');
    p.dot(27.6, -2, 0xd4f28a);
    seal(p, 4, -0.4);
  } },
  // Arma de plasma: bobina grande com aletas de resfriamento e núcleo aceso
  plasma: { name: 'Fuzil de Plasma', forend: [8, 0.8], paint: (p) => {
    pistolGrip(p, 'casing');
    box(p, -6, 0, -1.6, 1.8, 'casing');
    box(p, 0, 5, -2, 2.4, 'casing');
    p.tube([5, -2], [13, -2], [3.2, 3.2], 'metal');
    for (let x = 6; x < 13; x += 1.6) p.limb([x, -5.6], [x, 1.6], 0.45, 'casing');
    p.blob(9.5, -2, 1.8, 1.8, 'glass');
    box(p, 13, 17, -2, 1.3, 'metal');
    p.dot(17.6, -2, 0x9ad8ff);
  } },
  // Arma térmica: dois bocais curtos e largos, tanque de combustível atrás
  disintegrator: { name: 'Fuzil Térmico', forend: [7, 1.6], paint: (p) => {
    pistolGrip(p, 'casing');
    p.tube([-7, -2.6], [-1, -2.6], [2.4, 2.4], 'trim');
    box(p, -1, 7, -2.4, 2.8, 'casing');
    p.tube([7, -4], [14, -4], [1.3, 1.8], 'metal');
    p.tube([7, -0.8], [14, -0.8], [1.3, 1.8], 'metal');
    p.blob(14.4, -4, 0.7, 1.6, 'glass'); p.blob(14.4, -0.8, 0.7, 1.6, 'glass');
    p.limb([1, -5.6], [6, -5.6], 0.7, 'metal');
  } },
};

const FINISH = { name: 'B — Azul do capítulo', desc: 'Carcaça no azul da armadura do Bastião, frisos dourados, metal escuro; energia azul-clara. Combina com o corpo.', glow: 0x9ad8ff,
    mats: { casing: ramp(0x2e4f94, { sat: 0.85 }), metal: ramp(0x2c2e32, { spread: 1.1 }), trim: ramp(0xc89a3a, { sat: 0.9 }), seal: ramp(0x8a2020, { sat: 0.9 }), parch: ramp(0xd8c8a0, { sat: 0.4 }), glass: ramp(0x9ad8ff, { sat: 0.9 }) } };
const lights = (color, density) => (g) => g.forEach((r, y) => r.forEach((v, x) => { if (inside(g, x, y) && hash(x, y, 7) < density) r[x] = color; }));
const charge = (color, amount) => (g) => { const [x0, x1] = span(g); const f = x0 + (x1 - x0) * 0.5; g.forEach((r) => r.forEach((v, x) => { if (v != null && x >= f) r[x] = mix(v, color, ((x - f) / (x1 - f)) * amount); })); };
const tiers = (fin) => [
  { mats: fin.mats },
  { mats: fin.mats, post: all(lights(fin.glow, 0.04), charge(fin.glow, 0.3)) },
  { mats: { ...fin.mats, casing: fin.mats.casing.map((c) => mix(c, 0x101014, 0.45)) }, post: all(lights(fin.glow, 0.07), charge(fin.glow, 0.65)) },
];

/** id → [Mk I, Mk II, Mk III], cada um { grid, pivot, forend }; nomes em src/data/weapons.ts (MARINE_NAMES) */
export const MARINE_ART = Object.fromEntries(
  Object.entries(SHAPES).map(([id, sh]) => [id, tiers(FINISH).map((t) => renderWeapon(sh, t.mats, t.post))]),
);
