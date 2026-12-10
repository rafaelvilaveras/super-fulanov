// Projéteis das magias do Ato 2, versão V2 "Água viva" (escolha do usuário entre 3, 2026-12-09).
// Mk I: água translúcida clara. Mk II: água acesa (turquesa forte, plâncton) e uma forma a mais
// (agulha dupla, lasca acompanhada, anel no granizo, tridente, bolha dupla, lula listrada, pétalas, anel de gotas).
// Mk III: forma máxima do tema de cada magia, com cor própria (MK3, no fim). Desenhados apontando para a direita.
// Agulha, lasca, granizo e arpão são das magias instantâneas: voam do cano ao alvo (src/combat/visuals.ts).
export const SIZES = { needle: [16, 8], shard: [16, 10], hail: [12, 12], harpoon: [30, 12], bubble: [16, 16], ink: [26, 12], orb: [18, 18], vortex: [28, 28] };

const WHITE = 0xffffff, TIDE = 0x7ff0e0, PLANK = 0xc8ff8a;
const J = [
  { fill: 0x5ad8c8, fa: 0.35, edge: 0xe8fffa, dot: WHITE },
  { fill: 0x2ab0a0, fa: 0.6, edge: 0xffffff, dot: PLANK },
  { fill: 0x0a1a24, fa: 0.8, edge: TIDE, dot: WHITE },
];
const plankton = (im, pts, lv) => pts.forEach(([x, y]) => im.put(x, y, J[lv].dot, 0.95));
const sparks = (im, n, f, col = TIDE) => {
  for (let i = 0; i < n; i++) {
    const h = (Math.sin((i + 1) * 91.7 + f * 13.1) + 1) / 2, k = (Math.sin((i + 1) * 47.3 + f * 7.7) + 1) / 2;
    im.put(1 + h * (im.w - 2), 1 + k * (im.h - 2), col, 0.9);
  }
};
/** Agulha de água de (x0,y) a (x1,y) */
const needleShape = (im, x0, x1, y, j, al = 1) => {
  im.poly([[x0, y], [x0 + 3, y - 1.2], [x1, y], [x0 + 3, y + 1.2]], j.fill, (j.fa + 0.2) * al);
  im.line(x0 + 3, y - 1.2, x1, y, j.edge, al);
  im.line(x0 + 3, y + 1.2, x1 - 0.5, y + 0.1, j.edge, 0.6 * al);
};

export const V2 = {
  needle(im, f, lv) {
    const j = J[lv];
    if (lv === 0) needleShape(im, 1, 15.5, 4, j);
    else {
      // agulha dupla (Mk II) / tripla de ponta elétrica (Mk III)
      needleShape(im, 1, 15.5, 2.5, j);
      needleShape(im, 3, 14, 5.5, j, 0.85);
      plankton(im, [[8, 2.5], [9, 5.5]], lv);
      if (lv === 2) { im.line(0, 4, 6, 4, WHITE, 0.4 + f * 0.4); im.put(15, 2.5, WHITE); }
    }
  },
  shard(im, f, lv) {
    const j = J[lv];
    const kite = (x0, x1, y, s, al = 1) => {
      im.poly([[x0, y], [x0 + 4 * s, y - 2.5 * s], [x1, y], [x0 + 4 * s, y + 2.5 * s]], j.fill, (j.fa + 0.15) * al);
      im.line(x0 + 4 * s, y - 2.5 * s, x1, y, j.edge, al);
      im.line(x0, y, x0 + 4 * s, y - 2.5 * s, j.edge, 0.7 * al);
      im.line(x0 + 4 * s, y + 2.5 * s, x1, y, j.edge, 0.5 * al);
    };
    if (lv === 0) { kite(2, 14, 5, 1); im.put(7, 4.5, WHITE, 0.7); }
    else {
      kite(4, 15.5, 5, 1.2);
      kite(0, 7, f ? 2 : 8, 0.55, 0.8); // lasquinha que acompanha
      plankton(im, [[9, 5], [7, 6]], lv);
      if (lv === 2) sparks(im, 3, f, WHITE);
    }
  },
  hail(im, f, lv) {
    const j = J[lv];
    const r = lv ? 3.4 : 4;
    im.glow(6, 6, r + 0.4, j.fill, j.fa + 0.3, { pow: 0.2, steps: 2 });
    im.ring(6, 6, r, r, j.edge, 0.95);
    im.put(4.5, 4.5, WHITE);
    if (lv) {
      // anel de água girando em volta
      im.ring(6, 6, 5.4, f ? 2.2 : 3.2, lv === 2 ? WHITE : TIDE, 0.8);
      plankton(im, [[7, 7]], lv);
    }
    if (lv === 2) sparks(im, 2, f, TIDE);
  },
  harpoon(im, f, lv) {
    const j = J[lv];
    im.rod(1, 6, 20, 6, 1, lv === 2 ? [0x0c0a10, 0x1a1820, 0x2c2832, 0x46424e] : [0x2a6a8a, 0x5aa8d0, 0xa8e0f4, 0xf4feff], 0.65);
    for (let x = 2; x < 19; x += 3) im.put(x, 6 + Math.sin(x + f * 2), lv ? J[lv].dot : WHITE, 0.7);
    const head = (y, s, al = 1) => {
      im.poly([[19, y - 3.5 * s], [29.5, y], [19, y + 3.5 * s], [22, y]], j.fill, (j.fa + 0.25) * al);
      im.line(19, y - 3.5 * s, 29.5, y, j.edge, al);
      im.line(19, y + 3.5 * s, 29.5, y, j.edge, 0.7 * al);
    };
    head(6, 1);
    if (lv) {
      // tridente: duas pontas a mais
      for (const d of [-1, 1]) { im.line(20, 6 + d * 2, 26, 6 + d * 5, j.edge); im.put(26.5, 6 + d * 5.2, lv === 2 ? WHITE : PLANK); }
      plankton(im, [[24, 6]], lv);
    }
    if (lv === 2) { im.line(2, 6, 19, 6, TIDE, 0.8); sparks(im, 3, f, WHITE); }
  },
  bubble(im, f, lv) {
    const j = J[lv], r = f ? 6.6 : 6.2;
    im.glow(8, 8, r, j.fill, j.fa + 0.1, { pow: 0.2, steps: 2 });
    im.ring(8, 8, r, f ? 6 : 6.6, j.edge, 0.95);
    im.ring(8, 8, r - 1.3, r - 1.3, WHITE, 0.5, 3.6, 4.8);
    if (lv === 0) for (const [x, y, s] of [[9, 10, 1.4], [6, 9, 0.9], [10, 6.5, 0.8]]) im.ring(x, y, s, s, j.edge, 0.7);
    else {
      // bolha dentro da bolha, com gotas em órbita
      im.glow(8.5, 8.5, 3, lv === 2 ? TIDE : PLANK, 0.5, { pow: 0.3, steps: 2 });
      im.ring(8.5, 8.5, 3, 3, WHITE, 0.9);
      for (let k = 0; k < 3; k++) { const a = k * 2.09 + f * 0.6; im.put(8 + Math.cos(a) * (r + 1.2), 8 + Math.sin(a) * (r + 1.2), lv === 2 ? WHITE : TIDE); }
    }
    if (lv === 2) sparks(im, 3, f, TIDE);
  },
  ink(im, f, lv) {
    const j = J[lv];
    const tail = lv ? 5 : 3;
    for (let k = 0; k < tail; k++) for (let x = 1; x < 11; x++) im.put(x, 6 - (tail - 1) * 0.7 + k * 1.4 + Math.sin(x * 0.9 + f * 2 + k) * 1.2, lv === 2 ? TIDE : lv ? 0xc8b0ff : 0x9a7ae0, 0.25 + (x / 11) * 0.55);
    im.glow(17, 6, 7.5, lv === 2 ? 0x0a1a24 : lv ? 0x8a5ad0 : 0x6a4aa0, 0.75, { sx: 1.5, pow: 0.3, steps: 2 });
    im.ring(17, 6, 7.5, 4.6, lv === 2 ? TIDE : lv ? WHITE : 0xc8b0ff, 0.9, -1.4, 1.4);
    im.shade(19, 6, 2, 2, lv ? [0x1e7a7a, 0x2ab0a0, 0x7ff0e0, 0xe8fffa] : [0x140e20, 0x2a1e3e, 0x4a3a6e, 0x9a7ae0]);
    if (lv) {
      // listras bioluminescentes e barbatanas
      for (const x of [12, 14.5]) im.line(x, 3, x, 9, J[lv].dot, 0.8);
      im.line(14, 1.5, 18, 2.5, j.edge, 0.8); im.line(14, 10.5, 18, 9.5, j.edge, 0.8);
    }
  },
  orb(im, f, lv) {
    const j = J[lv];
    im.glow(9, 9, f ? 9 : 8.4, TIDE, 0.3 + lv * 0.08, { pow: 1.5, steps: 3 });
    if (lv) for (let k = 0; k < 4; k++) {
      // pétalas de água
      const a = k * 1.571 + f * 0.4 + 0.785;
      im.poly([[9 + Math.cos(a - 0.35) * 4, 9 + Math.sin(a - 0.35) * 4], [9 + Math.cos(a) * 8.5, 9 + Math.sin(a) * 8.5], [9 + Math.cos(a + 0.35) * 4, 9 + Math.sin(a + 0.35) * 4]], j.fill, j.fa + 0.2);
      im.line(9 + Math.cos(a) * 5, 9 + Math.sin(a) * 5, 9 + Math.cos(a) * 8.5, 9 + Math.sin(a) * 8.5, j.edge, 0.8);
    }
    im.glow(9, 9, 5, j.fill, j.fa + 0.3, { pow: 0.2, steps: 2 });
    im.ring(9, 9, 5, 5, j.edge, 0.95);
    im.shade(9, 9, 2.2, 2.2, [0x1e7a7a, 0x2ab0a0, 0x7ff0e0, 0xe8fffa]);
    im.put(7, 6.5, WHITE, 0.8);
    if (lv === 2) sparks(im, 3, f, WHITE);
  },
  vortex(im, f, lv) {
    const j = J[lv], arms = lv ? 5 : 3;
    im.glow(14, 14, 13, j.fill, j.fa, { pow: 0.6, steps: 3 });
    for (let arm = 0; arm < arms; arm++)
      for (let t = 0; t < 1; t += 0.02) {
        const a = arm * ((Math.PI * 2) / arms) + t * 6 + f * 0.6, r = 1.5 + t * 11.5;
        im.put(14 + Math.cos(a) * r, 14 + Math.sin(a) * r, j.edge, 0.95 - t * 0.5);
      }
    if (lv === 0) for (const [x, y] of [[8, 9], [20, 17], [18, 7], [9, 19]]) im.ring(x, y, 1.2, 1.2, WHITE, 0.6);
    else {
      // anel de gotas girando por fora e olho aceso
      for (let k = 0; k < 10; k++) { const a = k * 0.628 - f * 0.3; im.put(14 + Math.cos(a) * 12.8, 14 + Math.sin(a) * 12.8, J[lv].dot, 0.9); }
      im.glow(14, 14, 3, lv === 2 ? WHITE : PLANK, 0.9, { pow: 0.3, steps: 2 });
    }
    if (lv === 2) sparks(im, 6, f, WHITE);
  },
};


// ---------- Mk III: cada magia vira a forma máxima do seu tema, com cor própria ----------
// Agulhas: cardume em brasa de coral · Leque: floco de gelo · Granizo: estrela-d'alva de gelo · Arpão: hélice de maré
// Bolhas: olho do abismo preso na bolha · Tinta: lula de olhos acesos · Orbe: sol abissal com anel e luas
// Vórtice: voragem com espuma e boca dentada. Desenhados do zero numa folha maior (SIZES + 2 × MK3_PAD).
/** Margem a mais de cada lado no Mk III */
export const MK3_PAD = 5;
const CORAL = [0x5a1e1a, 0xb84a3a, 0xf08a6a, 0xfff0d8];
const ICE = [0x2a5a8a, 0x6ab0e0, 0xc8ecff, 0xffffff];
const VIOLET = [0x1a0e2e, 0x4a2a7a, 0x9a6ae0, 0xe8d8ff];
const GOLD = [0x8a5a1a, 0xe0a840, 0xfff0a0, 0xffffff];
const DEEP = [0x061016, 0x0e2a34, 0x1e5a64, 0x3a8a8a];
const rot = (cx, cy, r, a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];

export const MK3 = {
  /** Cardume de agulhas de coral em brasa, abrindo em leque, com bolhas atrás */
  needle(im, f, w, h) {
    const W = im.w, H = im.h, cy = H / 2;
    for (const [dy, x0] of [[-5, 6], [5, 6], [0, 3]]) {
      const tip = [W - 1.5 - Math.abs(dy) * 0.3, cy + dy * 0.9];
      im.rod(x0, cy + dy * 0.35, tip[0] - 3, tip[1], 1, CORAL);
      im.poly([[tip[0] - 4, tip[1] - 1.6], tip, [tip[0] - 4, tip[1] + 1.6]], CORAL[3]);
      im.put(tip[0] - 1, tip[1], 0xffffff);
    }
    for (let k = 0; k < 3; k++) im.ring(1.5 + k * 2.5 + f, cy + (k % 2 ? 3 : -3), 0.9, 0.9, 0xffd0c0, 0.8);
  },
  /** Floco de gelo de 6 braços com galhos, girando */
  shard(im, f, w, h) {
    const cx = im.w / 2 + 2, cy = im.h / 2;
    im.glow(cx, cy, 6, 0xa8e0ff, 0.3, { pow: 1.5, steps: 2 });
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + f * 0.26;
      const [ex, ey] = rot(cx, cy, 8.5, a);
      im.line(cx, cy, ex, ey, ICE[2]);
      for (const s of [4, 6.5]) {
        const [bx, by] = rot(cx, cy, s, a);
        for (const d of [-0.9, 0.9]) { const [qx, qy] = rot(bx, by, 2.2, a + d); im.line(bx, by, qx, qy, ICE[3], 0.9); }
      }
      im.put(ex, ey, 0xffffff);
    }
    im.shade(cx, cy, 2.2, 2.2, ICE);
    // rastro de geada
    for (let x = 0; x < cx - 9; x += 2) im.put(x, cy + Math.sin(x + f * 2) * 2, ICE[2], 0.4 + x * 0.05);
  },
  /** Estrela-d'alva de gelo: bola com 8 espinhos e lascas em órbita */
  hail(im, f, w, h) {
    const c = im.w / 2;
    im.glow(c, c, 6, 0xc8ecff, 0.3, { pow: 1.5, steps: 2 });
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4 + f * 0.39;
      const [bx1, by1] = rot(c, c, 3.5, a - 0.32), [bx2, by2] = rot(c, c, 3.5, a + 0.32), tip = rot(c, c, k % 2 ? 8 : 10, a);
      im.poly([[bx1, by1], tip, [bx2, by2]], k % 2 ? ICE[1] : ICE[2]);
      im.line(c, c, tip[0], tip[1], ICE[3], 0.6);
    }
    im.shade(c, c, 4.2, 4.2, ICE);
    im.put(c - 1.5, c - 1.5, 0xffffff);
    for (let k = 0; k < 3; k++) { const [x, y] = rot(c, c, 10.5, k * 2.09 - f * 0.6); im.poly([[x - 1, y], [x, y - 1.5], [x + 1, y], [x, y + 1.5]], ICE[3]); }
  },
  /** Arpão de luz com a maré girando em hélice em volta e ponta larga farpada */
  harpoon(im, f, w, h) {
    const W = im.w, cy = im.h / 2;
    im.rod(2, cy, W - 11, cy, 1.1, [0x1e5a64, 0x7ff0e0, 0xc8fff4, 0xffffff]);
    for (const ph of [0, Math.PI]) {
      let prev = null;
      for (let x = 2; x <= W - 10; x += 1) {
        const pt = [x, cy + Math.sin(x * 0.5 + ph + f * 1.6) * 4];
        if (prev) im.line(prev[0], prev[1], pt[0], pt[1], ph ? 0x5ad8c8 : 0xffffff, ph ? 0.8 : 0.95);
        prev = pt;
      }
    }
    // ponta farpada larga
    im.poly([[W - 12, cy - 6], [W - 1, cy], [W - 12, cy + 6], [W - 9, cy]], 0xc8fff4);
    im.line(W - 12, cy - 6, W - 1, cy, 0xffffff); im.line(W - 12, cy + 6, W - 1, cy, 0x7ff0e0);
    im.line(W - 12, cy - 6, W - 15, cy - 8, 0xc8fff4); im.line(W - 12, cy + 6, W - 15, cy + 8, 0xc8fff4);
    im.put(W - 2, cy, 0xffffff);
  },
  /** Olho do abismo preso dentro da bolha (pisca de um quadro para o outro), com plâncton */
  bubble(im, f, w, h) {
    const c = im.w / 2, r = 10.5;
    im.glow(c, c, r, 0x0a2a24, 0.75, { pow: 0.2, steps: 2 });
    im.ring(c, c, r, r, 0xc8ffb0, 0.95);
    im.ring(c, c, r - 1.5, r - 1.5, 0xffffff, 0.5, 3.6, 4.8);
    // olho
    im.shade(c, c, 6, f ? 1.6 : 4, [0x8a9a8a, 0xc8d8c0, 0xf0fff0, 0xffffff]);
    if (!f) {
      im.shade(c, c, 3, 3, [0x1e6a1e, 0x4ac83a, 0x8aff6a, 0xe0ffc8]);
      im.line(c, c - 2.5, c, c + 2.5, 0x000000);
      im.put(c - 1.3, c - 1.3, 0xffffff);
    } else im.line(c - 6, c, c + 6, c, 0x1e3a1e);
    for (const [x, y] of [[c - 7, c - 6], [c + 7, c + 5], [c - 5, c + 7], [c + 6, c - 7]]) im.put(x, y, 0x8aff6a);
  },
  /** Lula violeta de olhos acesos, tentáculos ondulando e nuvem de tinta atrás */
  ink(im, f, w, h) {
    const W = im.w, cy = im.h / 2;
    im.glow(9, cy, 8, 0x2a1450, 0.55, { sx: 1.1, pow: 0.8, steps: 3 });
    for (let k = 0; k < 6; k++) {
      let prev = null;
      for (let x = 20; x >= 1 + (k % 2) * 3; x--) {
        const pt = [x, cy - 3.5 + k * 1.4 + Math.sin(x * 0.7 + f * 2.5 + k) * (20 - x) * 0.12];
        if (prev) im.line(prev[0], prev[1], pt[0], pt[1], k % 2 ? VIOLET[2] : VIOLET[1], 0.95);
        prev = pt;
      }
    }
    im.shade(W - 12, cy, 9, 4.5, VIOLET);
    im.poly([[W - 6, cy - 4.5], [W - 0.5, cy], [W - 6, cy + 4.5]], VIOLET[2]);
    for (const x of [W - 15, W - 11]) im.line(x, cy - 3, x, cy + 3, 0xff8ae0, 0.7);
    for (const dy of [-2.2, 2.2]) { im.glow(W - 18, cy + dy, 1.8, 0xff6ad8, 0.9, { steps: 2 }); im.put(W - 18, cy + dy, 0xffffff); }
  },
  /** Sol abissal: núcleo dourado com borda turquesa, anel inclinado e duas luas */
  orb(im, f, w, h) {
    const c = im.w / 2;
    const moon = (a) => { const x = c + Math.cos(a) * 12, y = c + Math.sin(a) * 3.5; im.shade(x, y, 1.6, 1.6, [0x1e7a7a, 0x2ab0a0, 0x7ff0e0, 0xffffff]); return Math.sin(a); };
    const ring = (front) => { for (let a = 0; a < Math.PI * 2; a += 0.04) if ((Math.sin(a) > 0) === front) im.put(c + Math.cos(a) * 12, c + Math.sin(a) * 3.5, GOLD[2], 0.95); };
    im.glow(c, c, 9, 0xfff0a0, 0.25, { pow: 1.5, steps: 2 });
    const a1 = f * 0.8 + 0.4, a2 = a1 + Math.PI;
    ring(false);
    for (const a of [a1, a2]) if (Math.sin(a) <= 0) moon(a);
    im.glow(c, c, 6.5, 0x7ff0e0, 0.9, { pow: 0.3, steps: 2 });
    im.shade(c, c, 5.5, 5.5, GOLD);
    im.put(c - 2, c - 2, 0xffffff);
    ring(true);
    for (const a of [a1, a2]) if (Math.sin(a) > 0) moon(a);
  },
  /** Voragem: disco escuro com braços de espuma e boca dentada girando no meio */
  vortex(im, f, w, h) {
    const c = im.w / 2;
    im.shade(c, c, 15, 15, DEEP);
    // 3 braços em espiral, grossos, com crista de espuma branca
    for (let arm = 0; arm < 3; arm++)
      for (let t = 0; t < 1; t += 0.015) {
        const a = arm * ((Math.PI * 2) / 3) + t * 3.6 + f * 0.5, r = 5 + t * 10;
        const [x, y] = rot(c, c, r, a);
        im.put(x, y, 0x2ab0a0);
        const [x2, y2] = rot(c, c, r + 1, a - 0.08);
        im.put(x2, y2, t > 0.45 ? 0xffffff : 0x7ff0e0, 0.95);
      }
    im.shade(c, c, 5, 5, [0x000000, 0x0a0608, 0x1a0e14, 0x2a1820]);
    for (let k = 0; k < 9; k++) {
      const a = k * 0.698 - f * 0.35, [x1, y1] = rot(c, c, 5, a - 0.2), [x2, y2] = rot(c, c, 5, a + 0.2), tip = rot(c, c, 2.2, a);
      im.poly([[x1, y1], tip, [x2, y2]], 0xf4eedc);
    }
    im.ring(c, c, 15.5, 15.5, 0x7ff0e0, 0.6);
  },
};
