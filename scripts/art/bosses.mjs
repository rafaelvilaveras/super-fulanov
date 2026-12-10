// Formas 2 e 3 dos chefes (escolha do usuário, 2026-12-10, entre 3 de cada): Abominação → Espectro "Carne espectral"
// e Cavaleiro "Armadura de carne"; Mãe das Marés → Lamento "Noiva afogada" e Carapaça "Ermitã do sino".
// Mesmo estilo de monsters.mjs (olhando para a direita). Quadros e tamanhos batem com BOSS_FORM_FRAMES (src/art/sprites.ts).
import { canvas, ramp, up, down } from './volume.mjs';

const MATS = {
  flesh: ramp(0x8a5a52, { sat: 0.7 }),
  pale: ramp(0xb8a482, { sat: 0.6 }),
  bone: ramp(0xc8bea0, { sat: 0.5 }),
  maw: ramp(0x3a1014, { sat: 0.8 }),
  eye: ramp(0xd8cfb4, { sat: 0.4 }),
  acid: ramp(0x7ab83a, { sat: 0.9 }),
  metal: ramp(0x4a4e58, { spread: 1.1 }),
  steel: ramp(0x8a909a, { spread: 1.1 }),
  gold: ramp(0xa8884a, { sat: 0.7 }),
  cloth: ramp(0x6a1a1c, { sat: 0.8 }),
  robe: ramp(0x2e2438, { sat: 0.6 }),
  ghost: ramp(0x6a5a8a, { sat: 0.6 }),
  ghostflesh: ramp(0x9a7a9a, { sat: 0.5 }),
  arcane: ramp(0x9a6aff),
  leather: ramp(0x4e3a2c, { sat: 0.6 }),
  // Ato 2
  sea: ramp(0x5e8a8a, { sat: 0.6 }),
  drown: ramp(0x8a9a84, { sat: 0.5 }),
  hair: ramp(0x2a3a3e, { sat: 0.6 }),
  veil: ramp(0x7a9098, { sat: 0.4 }),
  shell: ramp(0x5e8070, { sat: 0.6 }),
  shellhi: ramp(0xa8a090, { sat: 0.4 }),
  coral: ramp(0xc8604e, { sat: 0.9 }),
  tide: ramp(0x7ff0e0, { sat: 0.9, spread: 0.7 }),
  kelp: ramp(0x3a5a3a, { sat: 0.7 }),
  jelly: ramp(0x7a6ab8, { sat: 0.7 }),
  bronze: ramp(0x6a7a5a, { sat: 0.6 }),
};
const DARK = 0x150c0e;
const ARC = 0xd8b8ff;
const TID = 0xc8fff4;
const fr = (w, h, paint) => { const c = canvas(w, h); paint(c); return c.finish(MATS); };
const polar = (cx, cy, a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
const wave = (c, from, len, ang, amp, r0, r1, mat, ph = 0) => {
  let prev = from;
  for (let k = 1; k <= 8; k++) {
    const t = k / 8;
    const base = polar(from[0], from[1], ang, len * t);
    const off = Math.sin(t * 5 + ph) * amp * t;
    const pt = [base[0] - Math.sin(ang) * off, base[1] + Math.cos(ang) * off];
    c.limb(prev, pt, r0 + (r1 - r0) * t, mat);
    prev = pt;
  }
  return prev;
};

// ---------- guerreiro grande (forma 3): 0-1 andando, 2 preparo (arma erguida), 3 golpe; 112×112 ----------
function bigWarrior(i, o) {
  return fr(112, 112, (c) => {
    const hip = [46, 64];
    const lean = i === 3 ? 16 : i === 2 ? -4 : 6;
    const neck = up(hip, 28, lean);
    const legs = i === 0 ? [{ t: -18, k: 12 }, { t: 16, k: 22 }] : i === 1 ? [{ t: 14, k: 24 }, { t: -14, k: 8 }] : i === 2 ? [{ t: -16, k: 6 }, { t: 14, k: 18 }] : [{ t: -24, k: 8 }, { t: 30, k: 30 }];
    const leg = ({ t, k }) => { const knee = down(hip, 23, t); return [knee, down(knee, 22, t - k)]; };
    o.back?.(c, hip, neck, i);
    const [bk, ba] = leg(legs[0]);
    c.limb(hip, bk, 5, o.leg); c.limb(bk, ba, 4.4, o.leg); c.blob(ba[0] + 2, ba[1] - 1, 6, 3, o.boot ?? o.leg);
    c.tube(hip, neck, [9, 12, 15, 12], o.torso);
    o.belt?.(c, hip, lean);
    const [fk, fa] = leg(legs[1]);
    c.limb(hip, fk, 5.4, o.leg); c.limb(fk, fa, 4.8, o.leg); c.blob(fa[0] + 2, fa[1] - 1, 6.5, 3.2, o.boot ?? o.leg);
    c.blob(fk[0], fk[1], 4, 4, o.knee ?? o.leg);
    const head = up(neck, 10, lean);
    o.chest?.(c, hip, neck, lean, i);
    // Braço da arma
    const sh = up(hip, 20, lean + 8);
    c.blob(sh[0] - 4, sh[1] - 1, 7, 6, o.pauldron ?? o.torso); // ombreira de trás
    o.head(c, head, i);
    const hand = i === 2 ? [sh[0] - 6, sh[1] - 16] : i === 3 ? [sh[0] + 22, sh[1] + 10] : [sh[0] + 10, sh[1] + 16];
    const elbow = i === 2 ? [sh[0] - 10, sh[1] - 2] : i === 3 ? [sh[0] + 12, sh[1] + 2] : [sh[0] + 2, sh[1] + 12];
    o.weapon(c, hand, i);
    c.limb(sh, elbow, 5, o.arm); c.limb(elbow, hand, 4.4, o.arm);
    c.blob(hand[0], hand[1], 3.6, 3.6, o.hand ?? o.arm);
    c.blob(sh[0], sh[1], 7.5, 6.5, o.pauldron ?? o.torso);
    o.pauldronDeco?.(c, sh, i);
    o.front?.(c, sh, hip, i);
  });
}

// ---------- figura que flutua (forma 2): 0-1 flutuando, 2 ataque; 96×112 ----------
function floater(i, o) {
  return fr(96, 112, (c) => {
    const bob = i === 1 ? 2 : 0;
    const cast = i === 2;
    o.paint(c, bob, cast, i);
  });
}

// ---------- caranguejo (forma 3 da Mãe das Marés): 0-1 andando, 2 pinça aberta, 3 golpe; 128×96 ----------
function crabBody(i, o) {
  return fr(128, 96, (c) => {
    const step = i === 1 ? 3 : i === 0 ? -3 : 0;
    const cx = 60, cy = 58;
    // pernas de trás
    for (let k = 0; k < 4; k++) { const x = cx - 26 + k * 12; const kn = [x - 6 + (k % 2 ? step : -step), cy + 6]; c.limb([x, cy + 10], kn, 3, o.leg); c.limb(kn, [kn[0] - 6, 94], 2.4, o.leg); }
    o.body(c, cx, cy, i);
    // garra grande: 2 = aberta e erguida, 3 = fechada à frente
    const sh = [cx + 30, cy + 2];
    const el = i === 2 ? [cx + 40, cy - 22] : i === 3 ? [cx + 46, cy - 2] : [cx + 40, cy + 8];
    const tip = i === 2 ? [cx + 50, cy - 40] : i === 3 ? [cx + 64, cy - 6] : [cx + 54, cy - 2];
    c.limb(sh, el, 5, o.claw); c.limb(el, tip, 5.5, o.claw);
    const a = Math.atan2(tip[1] - el[1], tip[0] - el[0]);
    const open = i === 2 ? 0.7 : i === 3 ? 0.08 : 0.3;
    c.blob(tip[0], tip[1], 9, 7, o.claw);
    c.tube(tip, polar(tip[0], tip[1], a - open, 18), [5, 3, 0.8], o.claw);
    c.tube(tip, polar(tip[0], tip[1], a + open, 15), [4, 2.4, 0.8], o.clawhi ?? o.claw);
    // garra pequena
    c.limb([cx - 22, cy + 4], [cx - 32, cy - 6], 3, o.claw); c.blob(cx - 33, cy - 8, 5, 4, o.claw);
    // pernas da frente
    for (let k = 0; k < 3; k++) { const x = cx - 14 + k * 14; const kn = [x + 6 + (k % 2 ? -step : step), cy + 12]; c.limb([x, cy + 12], kn, 3.2, o.leg); c.limb(kn, [kn[0] + 4, 95], 2.6, o.leg); }
    o.face(c, cx, cy, i);
  });
}
const ABOM_SPECTER = { name: 'A — Carne espectral', desc: 'A carcaça da Abominação vira um fantasma: massa translúcida cheia de olhos, a bocarra no meio e tentáculos que se arrastam no ar.',
    frames: (i) => floater(i, { paint: (c, bob, cast) => {
      for (let k = 0; k < 5; k++) wave(c, [34 + k * 7, 82 + bob], 26, Math.PI / 2 + (k - 2) * 0.12, 3, 3, 0.8, 'ghost', k + bob);
      c.tube([48, 90 + bob], [48, 36 + bob], [6, 22, 24, 18], 'ghost');
      c.blob(50, 34 + bob, 20, 17, 'ghostflesh');
      for (const [x, y, r] of [[40, 28, 4.5], [58, 26, 5.5], [50, 44, 3.5], [66, 40, 3], [34, 42, 3]]) {
        c.blob(x, y + bob, r, r, 'eye'); c.blob(x + 1, y + bob, r * 0.55, r * 0.55, 'arcane'); c.dot(x + 1, y + bob, DARK);
      }
      const open = cast ? 11 : 6;
      c.blob(52, 64 + bob, 14, open, 'maw');
      for (let t = 0; t < 6; t++) { c.limb([42 + t * 4, 64 - open + bob + 1], [43 + t * 4, 64 - open + bob + 4], 0.8, 'bone'); c.limb([43 + t * 4, 64 + open + bob - 1], [42 + t * 4, 64 + open + bob - 4], 0.8, 'bone'); }
      const tip = cast ? [88, 46 + bob] : [80, 78 + bob];
      wave(c, [66, 50 + bob], Math.hypot(tip[0] - 66, tip[1] - 50 - bob), Math.atan2(tip[1] - 50 - bob, tip[0] - 66), 3, 4, 1.4, 'ghostflesh', 1);
      wave(c, [30, 50 + bob], 24, Math.PI * 0.75, 3, 3.5, 1.2, 'ghostflesh', 2);
      if (cast) { c.blob(89, 45 + bob, 5, 5, 'arcane'); for (const [dx, dy] of [[6, -4], [4, 6], [-2, -6], [7, 2]]) c.dot(89 + dx, 45 + bob + dy, ARC); c.blob(52, 64 + bob, 6, 4, 'arcane'); }
    } }) };
const ABOM_KNIGHT = { name: 'A — Armadura de carne', desc: 'A carne da Abominação estoura entre as placas de uma armadura: olhos na ombreira, bocarra no elmo, e a lâmina é um osso enorme afiado.',
    frames: (i) => bigWarrior(i, { leg: 'metal', torso: 'flesh', arm: 'flesh', pauldron: 'metal', boot: 'metal', hand: 'flesh',
      head: (c, h) => { c.blob(h[0], h[1], 9, 10, 'metal'); c.blob(h[0] + 4, h[1] + 4, 5, 3.5, 'maw'); for (let t = 0; t < 4; t++) c.dot(h[0] + 2 + t * 2, h[1] + 2, 0xe8dcc0); c.dot(h[0] + 5, h[1] - 2, 0x8ad13a); for (const [dx, a] of [[-5, -1.9], [-1, -1.7], [3, -1.4]]) c.tube([h[0] + dx, h[1] - 7], polar(h[0] + dx, h[1] - 7, a, 8), [1.6, 0.3], 'bone'); },
      chest: (c, hip, neck, lean) => { const m = up(hip, 14, lean); c.blob(m[0] + 4, m[1], 8, 6, 'metal'); c.blob(m[0] - 4, m[1] + 8, 5, 4, 'metal'); c.blob(m[0] + 7, m[1] + 9, 2.6, 2.6, 'eye'); c.dot(m[0] + 8, m[1] + 9, DARK); c.line([m[0] - 6, m[1] - 4], [m[0] - 2, m[1] + 6], 0x4a2440); },
      front: (c, sh, hip) => { for (const [x, y, r] of [[hip[0] - 4, hip[1] + 10, 3.2], [hip[0] + 6, hip[1] + 16, 2.6]]) c.blob(x, y, r, r * 0.8, 'flesh'); },
      pauldronDeco: (c, s) => { c.blob(s[0] + 2, s[1] - 1, 3, 3, 'eye'); c.blob(s[0] + 3, s[1] - 1, 1.6, 1.6, 'acid'); c.dot(s[0] + 3, s[1] - 1, DARK); },
      weapon: (c, h, i) => { const dir = i === 2 ? [-0.25, -1] : i === 3 ? [1, 0.35] : [0.35, 1]; const n = Math.hypot(...dir); const end = [h[0] + (dir[0] / n) * 40, h[1] + (dir[1] / n) * 40]; c.tube(h, end, [3.4, 4.6, 3, 0.8], 'bone'); c.line(h, end, 0xe8dcc0); for (const t of [0.3, 0.5, 0.7]) { const p = [h[0] + (end[0] - h[0]) * t, h[1] + (end[1] - h[1]) * t]; c.tube(p, [p[0] - (dir[1] / n) * 6, p[1] + (dir[0] / n) * 6], [1.2, 0.2], 'bone'); } } }) };
const TIDE_LAMENT = { name: 'A — Noiva afogada', desc: 'Uma noiva gigante que o mar levou: véu rasgado, cabelo negro boiando para cima, vestido que se desfaz em algas. O grito sai em ondas turquesa.',
    frames: (i) => floater(i, { paint: (c, bob, cast, f) => {
      for (let k = 0; k < 6; k++) wave(c, [30 + k * 7, 86 + bob], 22, Math.PI / 2 + (k - 2.5) * 0.1, 3, 3, 0.8, 'kelp', k + f);
      c.tube([48, 96 + bob], [48, 34 + bob], [6, 20, 16, 10], 'hair');
      c.tube([48, 90 + bob], [48, 40 + bob], [3, 13, 10, 7], 'veil');
      c.tube([48, 62 + bob], [48, 40 + bob], [8, 8, 7], 'drown');
      for (let k = 0; k < 6; k++) wave(c, [40 + k * 3, 16 + bob], 22, -Math.PI / 2 - 0.5 + k * 0.2, 3, 2.2, 0.7, 'hair', k * 0.8 + f);
      c.blob(50, 22 + bob, 8, 9, 'drown');
      c.blob(52, 24 + bob, 7, 8, 'hair');
      c.blob(54, 24 + bob, 5, 6.5, 'drown');
      c.dot(53, 22 + bob, TID); c.dot(57, 22 + bob, TID);
      c.blob(56, 28 + bob, 1.6, cast ? 3 : 1.4, 'maw');
      for (let k = 0; k < 4; k++) c.limb([36 + k * 2, 18 + bob], [24 - k * 3, 50 + bob + k * 4], 2, 'veil');
      const hand = cast ? [84, 30 + bob] : [70, 60 + bob];
      c.limb([56, 40 + bob], [64, cast ? 36 + bob : 52 + bob], 2.4, 'drown'); c.limb([64, cast ? 36 + bob : 52 + bob], hand, 2, 'drown');
      if (cast) for (const r of [6, 11, 16]) for (let k = -3; k <= 3; k++) c.dot(...polar(68, 28 + bob, k * 0.18, r + 12), TID);
    } }) };
const TIDE_CARAPACE = { name: 'C — Ermitã do sino', desc: 'Um ermitão colossal que fez do sino de bronze da catedral afogada a sua concha: o sino coberto de algas nas costas, olhos de luz e pinças cravadas de coral.',
    frames: (i) => crabBody(i, { leg: 'coral', claw: 'coral', clawhi: 'shellhi',
      body: (c, cx, cy) => { c.tube([cx - 6, cy + 14], [cx - 14, cy - 40], [26, 24, 18, 10], 'bronze'); c.blob(cx - 14, cy - 40, 11, 7, 'bronze'); c.limb([cx - 14, cy - 46], [cx - 14, cy - 52], 3, 'bronze'); for (const y of [-30, -6]) c.line([cx - 36, cy + y], [cx + 12, cy + y + 2], 0x3a4a30); for (let k = 0; k < 6; k++) wave(c, [cx - 30 + k * 8, cy - 20 + (k % 2) * 6], 16, Math.PI / 2, 2, 1.6, 0.6, 'kelp', k); c.blob(cx + 14, cy + 4, 18, 14, 'flesh'); },
      face: (c, cx, cy, i) => { for (const dx of [18, 26]) { c.limb([cx + dx, cy - 4], [cx + dx + 1, cy - 14], 1.4, 'coral'); c.blob(cx + dx + 1, cy - 15, 2.6, 2.6, 'tide'); } c.blob(cx + 30, cy + 8, 5, i === 3 ? 4 : 2, 'maw'); } }) };

const frames = (fn, n) => Array.from({ length: n }, (_, i) => fn(i));
/** Folhas: chave → { size, frames } (textura monster-<chave>) */
export const BOSS_SHEETS = {
  abomspecter: { size: [96, 112], frames: frames(ABOM_SPECTER.frames, 3) },
  abomknight: { size: [112, 112], frames: frames(ABOM_KNIGHT.frames, 4) },
  tidelament: { size: [96, 112], frames: frames(TIDE_LAMENT.frames, 3) },
  tidecarapace: { size: [128, 96], frames: frames(TIDE_CARAPACE.frames, 4) },
};
