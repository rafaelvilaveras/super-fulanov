// Chicote de Maré (Ato 2, tecla 1): versão A "Espinha de enguia" (escolha do usuário entre 3, 2026-12-09).
// Vértebras amarradas por tendão. Mk II: discos acesos entre os ossos e barbatana farpada.
// Mk III: espinha negra com veias elétricas e cabeça de enguia na ponta.
// Gera o desenho do cabo (a arma na mão, magic-saw*: magic.mjs enche de volume) e a folha do golpe (whip-mk1..3): 4 quadros 24×16 — 0 grosso,
// 1 médio, 2 fino (centro 12,8, ao longo de +x) e 3 a ponta (presa em 4,8). O golpe é montado em src/entities/WhipLash.ts.
import { canvas, ramp } from './volume.mjs';

const FW = 24,
  FH = 16;
const frame = (mats, paint) => {
  const c = canvas(FW, FH);
  paint(c);
  return c.finish(mats);
};
const sheet = (mats, seg, tip) => [1, 0.78, 0.58].map((k) => frame(mats, (c) => seg(c, k))).concat([frame(mats, tip)]);

const GLOW = 0x7ff0e0,
  WHITE = 0xe8fffa;

const WHIP = {
  tiers: [
    {
      bone: ramp(0xc8b896, { sat: 0.5 }),
      sinew: ramp(0x7a4a3e, { sat: 0.7 }),
      fin: ramp(0x8a9aa0, { sat: 0.5 }),
      grip: ramp(0x5a4a3e, { sat: 0.6 }),
      eye: ramp(0xc8d8e0),
    },
    {
      bone: ramp(0xd8c8a0, { sat: 0.5 }),
      sinew: ramp(0x3a6a70, { sat: 0.8 }),
      fin: ramp(0x4aa0a8, { sat: 0.9 }),
      grip: ramp(0x4a3a30, { sat: 0.6 }),
      eye: ramp(0x9af0e4, { sat: 0.8 }),
    },
    {
      bone: ramp(0x2c2832, { spread: 1.1 }),
      sinew: ramp(0x1e3a44, { spread: 1.1 }),
      fin: ramp(0x223a4a, { spread: 1.1 }),
      grip: ramp(0x1a1820, { spread: 1.1 }),
      eye: ramp(0x7ff0e0, { sat: 0.9 }),
    },
  ],
  seg: (t) => (c, k) => {
    c.limb([2, 8], [22, 8], 0.55 * k + 0.2, 'sinew');
    for (const x of [6, 17]) {
      c.blob(x, 8, 2.6 * k, 2.3 * k, 'bone');
      c.limb([x, 8 - 2 * k], [x - 1.5, 8 - 4.2 * k], 0.5, 'bone');
      c.limb([x, 8 + 2 * k], [x - 1.5, 8 + 4.2 * k], 0.5, 'bone');
    }
    if (t >= 1) c.blob(11.5, 8, 1.3 * k, 1.6 * k, 'eye');
    if (t === 2) {
      c.line([3, 8], [21, 8], GLOW);
      c.dot(11, 7, WHITE);
    }
  },
  tip: (t) => (c) => {
    if (t < 2) {
      c.limb([4, 8], [14, 8], 0.8, 'sinew');
      c.blob(8, 8, 2, 1.8, 'bone');
      // gancho de barbatana
      c.limb([13, 8], [19, 6], 1, 'fin');
      c.limb([19, 6], [21, 3], 0.8, 'fin');
      c.limb([21, 3], [18.5, 2.5], 0.6, 'fin');
      if (t === 1) {
        c.limb([15, 8.5], [18, 11], 0.6, 'fin');
        c.limb([12, 7.5], [14, 4.5], 0.5, 'fin');
        c.dot(17, 7, GLOW);
        c.dot(20, 4, GLOW);
        c.dot(17, 10, GLOW);
      }
    } else {
      // cabeça de enguia de boca aberta
      c.limb([4, 8], [10, 8], 1.2, 'sinew');
      c.blob(14, 8, 5, 3, 'fin');
      c.limb([17, 6.5], [22, 5], 1, 'fin');
      c.limb([17, 9.5], [22, 11.5], 0.9, 'fin');
      c.dot(15, 6.5, GLOW);
      c.dot(16, 6.5, WHITE);
      for (const x of [19, 21]) {
        c.dot(x, 6, WHITE);
        c.dot(x, 10.5, WHITE);
      }
      c.line([6, 8], [12, 8], GLOW);
    }
  },
  handle: (t) => (p) => {
    p.limb([-6, -1], [5, -1], 1.1, 'grip');
    for (const x of [-3, 0, 3]) p.limb([x, -2.2], [x, 0.2], 0.5, 'sinew');
    p.blob(-7, -1, 2.2, 1.9, 'bone'); // crânio no pomo
    p.dot(-7.5, -1.5, t ? GLOW : 0x141016);
    p.blob(6, -1, 1.6, 1.6, 'bone');
    // ponta enrolada pendurada
    let prev = [7, -1];
    for (let i = 1; i <= 5; i++) {
      const pt = [7 + i * 1.4, -1 + i * 1.3];
      p.limb(prev, pt, 0.45, 'sinew');
      p.blob(pt[0], pt[1], 0.9, 0.8, 'bone');
      prev = pt;
    }
    if (t === 2) p.dot(prev[0], prev[1], GLOW);
  },
};

/** Desenho do cabo no nível t (recebe o pincel) */
export const whipHandle = (t) => WHIP.handle(t);
/** Golpe por nível (Mk I, II, III): [grosso, médio, fino, ponta] */
export const WHIP_SHEETS = WHIP.tiers.map((mats, t) => sheet(mats, WHIP.seg(t), WHIP.tip(t)));
