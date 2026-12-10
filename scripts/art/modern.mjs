// Armas modernas do Ato 1 (versão C "Operações noturnas", escolha do usuário): polímero preto e cinza-chumbo,
// trilhos, miras e supressores; protótipos com energia ciano. Upgrades por acessórios (como armas de verdade):
// Mk II = mira (holográfica) + lanterna/laser ou munição extra; Mk III = kit completo (luneta, supressor,
// carregador estendido) + acabamento de elite em cerâmica azul-aço com filetes ciano.
// Cada desenho recebe o pincel (`p`) e o nível `t` (0 = Mk I, 1 = Mk II, 2 = Mk III). Origem no cabo, cano em y ≈ -2.
import { ramp } from './volume.mjs';

const DARK = 0x141216;
const DOT = 0x6aff5a; // ponto da mira holográfica e laser
const LENS = 0x7affd0;
const CYAN = 0x5ae8ff;
const CYAN_HI = 0xd8fbff;

export const MODERN_MATS = {
  poly: ramp(0x2a2c30, { spread: 1.1 }), furn: ramp(0x3a3e44, { spread: 1.1 }), metal: ramp(0x404448, { spread: 1.1 }), steel: ramp(0x7a808a, { spread: 1.1 }),
  supp: ramp(0x34363a), acc: ramp(0x4a5a66, { sat: 0.8 }), energy: ramp(0x5ae8ff, { sat: 0.95 }), orange: ramp(0x3a3e44, { spread: 1.1 }),
};
/** Mk III: cerâmica azul-aço com detalhes ciano */
export const MODERN_MK3 = { ...MODERN_MATS, furn: ramp(0x2a3a4a, { sat: 0.9 }), acc: ramp(0x3aa8c8, { sat: 0.9 }), poly: ramp(0x1e2024, { spread: 1.1 }) };

/** Peças comuns sobre o pincel */
const kit = (p) => {
  const box = (x0, x1, y, r, m) => p.tube([x0, y], [x1, y], [r, r], m);
  return {
    ...p,
    box,
    taper: (x0, x1, y, r0, r1, m) => p.tube([x0, y], [x1, y], [r0, r1], m),
    holes: (x0, x1, y, step = 2, col = DARK) => { for (let x = x0; x <= x1; x += step) p.dot(x, y, col); },
    rail: (x0, x1, y) => { box(x0, x1, y, 0.5, 'metal'); for (let x = x0; x <= x1; x += 1.5) p.dot(x, y - 0.6, DARK); },
    grip: (m = 'poly', x = 0) => { p.limb([x + 0.4, -0.5], [x - 0.7, 3.3], 1.25, m); p.line([x + 1, 0.4], [x + 2.6, 1.4], DARK); },
    holo: (x, y) => { box(x, x + 3.6, y + 0.4, 0.8, 'poly'); p.limb([x + 0.6, y - 1.4], [x + 3, y - 1.4], 0.4, 'poly'); p.dot(x + 1.6, y - 0.6, DOT); },
    scope: (x0, x1, y) => {
      p.tube([x0, y], [x1, y], [1.5, 1, 1, 1.6], 'poly');
      p.dot(x1 + 0.4, y, LENS); p.dot(x0 - 0.4, y, LENS);
      p.limb([(x0 + x1) / 2, y - 1.6], [(x0 + x1) / 2, y - 1.1], 0.5, 'poly');
      for (const x of [x0 + 1.5, x1 - 1.5]) p.dot(x, y + 1.6, DARK);
    },
    laser: (x, y) => { box(x, x + 3, y, 0.8, 'poly'); p.dot(x + 3.6, y, DOT); },
    light: (x, y) => { p.tube([x, y], [x + 3.2, y], [0.7, 1], 'metal'); p.dot(x + 3.8, y, 0xfff6d0); },
    supp: (x, y, len, r = 1.2) => { box(x, x + len, y, r, 'supp'); p.line([x + 0.6, y - r + 0.3], [x + 0.6, y + r - 0.3], DARK); p.dot(x + len + 0.6, y, DARK); },
    brake: (x, y, r = 0.9) => { box(x, x + 2, y, r, 'metal'); p.dot(x + 0.6, y - r, DARK); p.dot(x + 1.4, y - r, DARK); },
    fgrip: (x, y) => p.limb([x, y], [x + 0.3, y + 3], 0.9, 'poly'),
    glowLine: (a, b) => p.line(a, b, CYAN),
  };
};
/** Arco em zigue-zague (projetor de arco) */
const zig = (k, x0, x1, y, amp, seed) => {
  let px = x0;
  let py = y;
  for (let x = x0 + 1.5; x <= x1; x += 1.5) {
    const ny = y + (((Math.sin(x * 12.9898 + seed) * 43758.5453) % 1) * 2 - 1) * amp;
    k.line([px, py], [x, ny], CYAN);
    px = x;
    py = ny;
  }
};

const shape = (forend, draw) => ({ forend, paint: (p, t = 0) => draw(kit(p), t) });

export const MODERN_ART = {
  // Pistola: ferrolho cinza, cano com compensador, trilho embaixo
  pistol: shape([3, 1.6], (k, t) => {
    k.grip('poly');
    k.limb([-0.7, 3.3], [-1, t >= 1 ? 5.6 : 4.4], 1.15, 'poly');
    k.box(-1, 7, -0.2, 0.9, 'poly');
    k.box(-2, 8, -1.9, 1.3, 'furn');
    k.box(8, 10.2, -1.8, 1.1, 'metal');
    k.dot(8.6, -3, DARK);
    k.dot(10.8, -1.8, DARK);
    k.rail(2, 6.5, 0.9);
    if (t >= 1) { k.holo(1.2, -3.8); k.laser(4.5, 1.6); }
    if (t >= 2) { k.supp(10.6, -1.8, 6, 1.2); k.glowLine([0, -1.9], [7, -1.9]); }
  }),
  // Fuzil bullpup (carregador atrás do cabo)
  mg: shape([9, -0.6], (k, t) => {
    k.grip('poly', 1);
    k.box(-10, 4, -1.4, 2, 'furn');
    k.taper(-10.5, -8, -1.4, 2.3, 2, 'poly');
    k.tube([-4.5, 0.6], [-5, 4.4 + (t >= 2 ? 1.8 : 0)], [1.3, 1.2], 'poly');
    k.box(4, 12, -1.8, 1.5, 'poly');
    k.holes(5, 11, -1.4, 1.5);
    k.rail(-6, 11, -4);
    k.box(12, 16, -2.2, 0.6, 'metal');
    if (t < 2) k.brake(16, -2.2);
    if (t >= 1) { k.holo(-3, -5.4); k.light(8, 0.4); }
    if (t >= 2) { k.supp(16, -2.2, 7, 1.3); k.scope(2, 7.5, -5.8); k.glowLine([-9, -2.2], [3, -2.2]); }
  }),
  // Escopeta com carregador em caixa
  shotgun: shape([9.5, 0.6], (k, t) => {
    k.grip('poly');
    k.taper(-9, -2, -1, 1.8, 1.4, 'furn');
    k.limb([-9.4, -2.4], [-9.4, 0.6], 0.7, 'poly');
    k.box(-2, 6, -1.7, 1.8, 'poly');
    k.box(2, 5, 1.2, 1.3, 'poly');
    k.box(6, 13, -1.4, 1.6, 'furn');
    k.holes(7, 12.5, -0.6, 1.4);
    k.box(13, 18, -2.2, 0.9, 'metal');
    k.rail(-1.5, 12, -3.8);
    if (t < 2) k.brake(18, -2.2, 1);
    if (t >= 1) { k.holo(0, -5.2); k.light(13.5, 0.5); }
    if (t >= 2) { k.supp(18, -2.2, 5, 1.5); k.fgrip(9.5, 0.3); k.glowLine([-1, -2], [5, -2]); }
  }),
  // Escopeta dupla sobreposta, coronha esqueleto
  dshotgun: shape([8, 0.4], (k, t) => {
    k.limb([-10, -2.4], [-2, -1.8], 0.7, 'poly');
    k.limb([-10, 1], [-1.5, -0.2], 0.7, 'poly');
    k.limb([-10.2, -2.4], [-10.2, 1], 0.8, 'poly');
    k.grip('poly');
    k.box(-1.5, 4, -1.8, 1.9, 'furn');
    k.box(4, 16, -3, 0.95, 'poly');
    k.box(4, 16, -1.1, 0.95, 'poly');
    k.box(4.5, 11, -0.1, 1.3, 'furn');
    k.holes(5.5, 10.5, -3.6, 1.3);
    k.dot(16.6, -3, DARK); k.dot(16.6, -1.1, DARK);
    if (t >= 1) { k.holo(0, -5.4); k.light(11, 0.9); }
    if (t >= 2) { k.box(16, 19, -2, 2, 'supp'); k.dot(19.6, -3, DARK); k.dot(19.6, -1.1, DARK); k.glowLine([-1, -2], [3.5, -2]); }
  }),
  // Lança-granadas de bomba (3 tiros), tubo grosso
  grenade: shape([9.4, 1.4], (k, t) => {
    k.grip('poly');
    k.taper(-9, -2, -1.2, 1.8, 1.3, 'furn');
    k.box(-2, 6, -1.8, 1.9, 'poly');
    k.box(6, 18, -2.4, 1.8, 'furn');
    k.box(6, 15, 0.6, 1.1, 'poly');
    k.box(7.5, 11.5, 0.8, 1.6, 'poly');
    for (let x = 8; x < 11.5; x += 1) k.dot(x, 2.2, DARK);
    k.holes(7, 17, -2.4, 2.4, 0x101012);
    k.dot(18.6, -2.4, DARK);
    k.rail(-1, 5, -4);
    if (t >= 1) { k.holo(0, -5.4); k.limb([14, -4.4], [14, -6.4], 0.5, 'metal'); k.limb([14, -6.4], [16, -6.4], 0.4, 'metal'); }
    if (t >= 2) { k.scope(0, 5, -6); k.glowLine([-1.5, -2], [5.5, -2]); k.box(18, 20, -2.4, 2, 'supp'); }
  }),
  // Lança-foguetes descartável compacto com mira
  rocket: shape([8.4, 1.6], (k, t) => {
    k.tube([-11, -2], [17, -2], [2.3, 2.3], 'furn');
    k.box(-11, -9, -2, 2.6, 'poly');
    k.box(15, 17, -2, 2.6, 'poly');
    for (const x of [-6, 4, 10]) k.line([x, -4.2], [x, 0.2], 0x1e2024);
    k.dot(17.6, -2, DARK);
    k.grip('poly');
    k.limb([8.2, 0], [8.6, 3.2], 1, 'poly');
    k.rail(-2, 6, -4.6);
    if (t === 1) k.holo(0, -6);
    if (t >= 2) { k.scope(-1, 6, -6.4); k.laser(10, 0.4); k.glowLine([-10, -1.5], [16, -1.5]); }
  }),
  // Projetor de arco (Arco 1 "Bobinas toroidais"): anéis de bobina na boca e cilindro de carga embaixo
  lightning: shape([9, 1.2], (k, t) => {
    k.grip('poly');
    k.taper(-8, -2, -1.2, 1.7, 1.3, 'furn');
    k.box(-2, 7, -1.8, 2, 'poly');
    k.box(-1, 6, 1.7, 1.3, 'acc');
    for (let x = 0; x < 6; x += 1.5) k.dot(x, 1.7, DARK);
    if (t >= 1) k.glowLine([-0.5, 1.7], [5.5, 1.7]);
    k.box(7, 17, -1.8, 0.8, 'metal');
    const rings = t >= 2 ? [9.5, 12.5, 15.5] : t >= 1 ? [11, 15] : [14];
    for (const x of rings) { k.blob(x, -1.8, 1.1, 3.4, 'steel'); k.blob(x, -1.8, 0.5, 2.2, 'poly'); k.dot(x, -5, CYAN); k.dot(x, 1.4, CYAN); }
    k.box(17, 18.5, -1.8, 1.4, 'acc');
    k.dot(19.2, -1.8, CYAN_HI);
    if (t >= 1) zig(k, rings[0], 18, -4.6, 0.7, 1);
    if (t >= 2) { zig(k, rings[0], 18, 1, 0.7, 4); k.holo(0, -5.2); }
  }),
  // Canhão de trilhos
  rail: shape([8, 0.8], (k, t) => {
    k.grip('poly');
    k.taper(-10, -2, -1.2, 2, 1.4, 'furn');
    k.box(-2, 8, -1.8, 2, 'poly');
    k.box(1, 6, 1.4, 1.1, 'acc');
    k.box(8, 24, -3.4, 0.6, 'metal');
    k.box(8, 24, -0.4, 0.6, 'metal');
    for (let x = 10; x <= 22; x += 3) k.limb([x, -3.4], [x, -0.4], 0.45, 'steel');
    k.glowLine([8.5, -1.9], [23, -1.9]);
    k.dot(24.6, -3.4, DARK); k.dot(24.6, -0.4, DARK);
    if (t >= 1) k.scope(-1, 6, -5.2);
    if (t >= 2) { k.glowLine([8.5, -2.6], [23, -2.6]); k.glowLine([-1, -1.8], [7, -1.8]); k.box(-9, -6, 1.2, 0.8, 'poly'); }
  }),
  // Fuzil de plasma bullpup com câmara de plasma atrás do cabo
  plasma: shape([8, 0.6], (k, t) => {
    k.grip('poly', 1);
    k.box(-9, 5, -1.4, 2.3, 'furn');
    k.blob(-5, 0.6, 2, 2.2, 'energy');
    k.blob(-5, 0.6, 1, 1.1, 'energy');
    k.dot(-5.4, 0, 0xffffff);
    for (const x of [-2, -0.5, 1, 2.5]) k.line([x, -3.4], [x, -2.4], DARK);
    k.box(5, 13, -1.8, 1.8, 'poly');
    for (let x = 6; x < 13; x += 1.5) k.limb([x, -4], [x, 0.4], 0.35, 'acc');
    k.box(13, 16, -1.8, 1.2, 'metal');
    k.blob(16.4, -1.8, 0.8, 1.6, 'energy');
    if (t >= 1) { k.holo(-3, -5.2); k.glowLine([-8, -2.6], [4, -2.6]); }
    if (t >= 2) { k.box(16, 19, -1.8, 1.4, 'acc'); k.blob(19.4, -1.8, 0.8, 1.8, 'energy'); k.blob(-5, 0.6, 2.4, 2.6, 'energy'); k.dot(-5.4, 0, 0xffffff); }
  }),
  // Desintegrador: casco pesado, núcleo à mostra, duas garras emissoras
  disintegrator: shape([8, 1.6], (k, t) => {
    k.limb([0, 1], [-0.6, 4], 1.15, 'poly');
    k.limb([-3, -5.5], [-4, 0], 1, 'poly');
    k.box(-5, 9, -2.2, 3.2, 'furn');
    for (let x = -3; x < 8; x += 1.6) k.line([x, -5.6], [x, -4.6], DARK);
    k.box(-1, 5, -2.2, 1.4, 'energy');
    k.dot(1, -2.6, 0xffffff);
    k.limb([9, -5], [19, -4.6], 1, 'steel');
    k.limb([9, 0.6], [19, 0.2], 1, 'steel');
    k.limb([9, -2.2], [16, -2.2], 0.6, 'metal');
    k.dot(19.8, -4.6, 0xffffff); k.dot(19.8, 0.2, 0xffffff);
    k.dot(16.6, -2.2, 0xffffff);
    if (t >= 1) { k.box(10, 13, -2.2, 2.6, 'acc'); k.glowLine([11, -4.6], [18, -4.4]); }
    if (t >= 2) { k.glowLine([11, 0.3], [18, 0.1]); k.scope(-2, 4, -7); k.blob(2, -2.2, 2.6, 2, 'energy'); k.dot(1.6, -2.6, 0xffffff); }
  }),
};
