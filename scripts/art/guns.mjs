// Armas do Ato 1 desenhadas de novo para a técnica nova: perfil de arma de verdade (coronha, carregador, punho, guarda-mato, trilho, janela de
// ejeção) em chapas com quina, canos torneados e materiais distintos. Mantém a identidade aprovada (operações noturnas; Mk III = cerâmica azul e ciano).
import { mat } from './develop.mjs';
import { rotM } from './sculpt.mjs';
const DK = 0x0c0d11,
  CI = 0x5ae8ff,
  CH = 0xd8fbff,
  VD = 0x74ff62,
  LAT = 0xc0963f,
  VM = 0x9c2f2a,
  BR = 0xc4ccd4,
  AMB = 0xe0a030;
const LUZES = new Set([CI, CH, VD, 0xfff6d0, 0xffffff]);
const M = (c, o) => mat(c, { hard: true, bias: -0.35, gain: 1.4, span: 1.2, warm: 0.06, ...o });
export const GUN_MATS = (t) => ({
  poly: M(0x2d3138, { spec: 0.22, gloss: 9 }),
  corpo: M(t >= 2 ? 0x34587a : 0x404852, { spec: 0.3, gloss: 12 }),
  metal: M(0x59626e, { spec: 0.5, gloss: 14, bias: -0.34 }),
  aco: M(0x7d8894, { spec: 0.55, gloss: 16, warm: 0.1, bias: -0.36 }),
  borr: mat(0x26272d, { spec: 0.1, span: 1.2, bias: -0.16, gain: 1.2 }),
  acc: M(t >= 2 ? 0x3596b6 : 0x657986, { spec: 0.35, gloss: 14 }),
  cobre: M(0xb0683a, { spec: 0.5, gloss: 14, warm: 0.25, bias: -0.24 }),
  oliva: M(t >= 2 ? 0x34587a : 0x5c6348, { spec: 0.18, gloss: 10 }),
  supp: M(0x2e3239, { spec: 0.35, gloss: 12 }),
  lente: mat(0x4fc8a8, { glow: true }),
  energia: mat(0x4ad4f2, { glow: true }),
  cer: M(0xb0b3b6, { spec: 0.3 }),
  verm: M(VM, { spec: 0.25, bias: -0.12 }),
});
const kit = (m, t) => {
  let i = 0;
  const z = () => i++ * 0.02;
  const k = {
    pol: (mt, pts, h = 1.4, r = 0.35, dz = 0) => m.part(mt, {}, (g) => g.pol(pts, h, r, dz + z())),
    cx: (mt, x0, x1, y0, y1, h = 1.4, r = 0.3) =>
      m.part(mt, {}, (g) =>
        g.pol(
          [
            [x0, y0],
            [x1, y0],
            [x1, y1],
            [x0, y1],
          ],
          h,
          r,
          z(),
        ),
      ),
    cano: (mt, x0, x1, y, r, e = 0.25) => m.part(mt, {}, (g) => g.cyl([x0, y, 0], [x1, y, 0], r, e)),
    cone: (mt, x0, x1, y, r0, r1) => m.part(mt, {}, (g) => g.cone([x0, y, 0], [x1, y, 0], r0, r1)),
    vara: (mt, a, b, r) => m.part(mt, {}, (g) => g.cone([a[0], a[1], 0], [b[0], b[1], 0], r)),
    aro: (mt, x, y, r, e) => m.part(mt, {}, (g) => g.ring([x, y, 0], [1, 0, 0], r, e)),
    guarda: (x, y, r = 1.5) => m.part('poly', {}, (g) => g.ring([x, y, 0], [0, 0, 1], r, 0.42)),
    nucleo: (x0, x1, y, r) => m.part('energia', {}, (g) => g.cyl([x0, y, 1.7], [x1, y, 1.7], r, 0.3)),
    bola: (mt, x, y, r) => m.part(mt, {}, (g) => g.ball([x, y, 0], r)),
    pt: (x, y, c, w = 1, h = 1) => m.spot([x, y, 4], c, { glow: LUZES.has(c), bias: 5, w, h }),
    frestas: (x0, n, passo, y, w = 1, h = 1, c = DK) => {
      for (let j = 0; j < n; j++) k.pt(x0 + j * passo, y, c, w, h);
    },
    fio: (x0, x1, y, c = CI) => {
      for (let x = x0; x <= x1; x++) k.pt(x, y, c);
    },
    trilho: (x0, x1, y) => {
      k.cx('metal', x0, x1, y, y + 0.9, 1, 0.15);
      for (let x = x0 + 1; x < x1 - 0.5; x += 2) k.pt(x, y, DK);
    },
    punho: (x = 0, inc = 2, alt = 5) =>
      k.pol(
        'borr',
        [
          [x - 1.3, -0.4],
          [x + 1.6, -0.4],
          [x + 1.6 - inc * 0.45, alt],
          [x - 1.4 - inc * 0.55, alt - 0.3],
          [x - 1.7, 1.4],
        ],
        1.15,
        0.45,
      ),
    holo: (x, y) => {
      k.pol(
        'poly',
        [
          [x, y],
          [x + 4.4, y],
          [x + 4.4, y - 1.2],
          [x, y - 1.2],
        ],
        1.2,
        0.2,
      );
      k.pol(
        'metal',
        [
          [x + 0.4, y - 1],
          [x + 0.4, y - 3.6],
          [x + 1.4, y - 4],
          [x + 3.8, y - 4],
          [x + 4, y - 3],
          [x + 4, y - 1],
        ],
        1.1,
        0.3,
      );
      k.pt(x + 1.4, y - 3, 0x1c4a44, 2, 2);
      k.pt(x + 2, y - 2.4, VD);
    },
    luneta: (x0, x1, y) => {
      k.cano('poly', x0 + 1.4, x1 - 2, y, 1.15);
      k.cone('metal', x1 - 3, x1 - 1.2, y, 1.15, 1.75);
      k.cano('metal', x1 - 1.4, x1, y, 1.8, 0.2);
      k.cano('metal', x0, x0 + 1.8, y, 1.45, 0.3);
      k.cx('poly', (x0 + x1) / 2 - 1.6, (x0 + x1) / 2 + 0.2, y - 2.2, y - 0.6, 0.8, 0.3);
      k.pt(x1, y - 0.5, 0x7affd0, 1, 2);
      for (const x of [x0 + 2.6, x1 - 3.4]) k.cx('metal', x, x + 1, y + 0.8, y + 2.2, 0.8, 0.1);
    },
    lanterna: (x, y) => {
      k.cano('metal', x, x + 3, y, 0.85);
      k.cano('poly', x + 2.6, x + 4, y, 1.1);
      k.pt(x + 4.1, y, 0xfff6d0);
    },
    supr: (x, y, c = 8, r = 1.45) => {
      k.cano('supp', x, x + c, y, r, 0.3);
      k.pt(x + 1, y - r + 0.2, DK, 1, 2);
      k.pt(x + c - 2, y - r + 0.2, DK, 1, 2);
    },
    freio: (x, y, r = 1.2) => {
      k.cano('metal', x, x + 2.6, y, r, 0.2);
      k.pt(x + 0.8, y - 0.6, DK);
      k.pt(x + 1.9, y - 0.6, DK);
    },
    t,
  };
  return k;
};
const A = {
  pistol: {
    forend: [1.6, 2.4],
    d: (k, t) => {
      k.punho(-0.4, 2.2, 5.8);
      k.pol(
        'poly',
        [
          [-2.4, -2.2],
          [8, -2.2],
          [8, -0.8],
          [3, -0.6],
          [1.6, 0.4],
          [-1.8, 0.4],
        ],
        1.1,
        0.25,
      );
      k.guarda(3, 0.6, 1.5);
      k.pt(2.6, 0.4, DK);
      k.pol(
        'corpo',
        [
          [-3.2, -4.8],
          [8.4, -4.8],
          [9, -4.2],
          [9, -2.1],
          [-3, -2.1],
          [-3.6, -3],
        ],
        1.25,
        0.3,
      );
      k.cano('aco', 8.6, 10, -3.4, 0.75);
      k.frestas(-2.6, 3, 1.4, -4, 0.6, 2);
      k.pt(3, -4, DK, 3, 1);
      k.pt(3, -4, LAT);
      if (!t) {
        k.pt(-2.6, -5.6, DK);
        k.pt(8, -5.6, BR);
      }
      if (t >= 1) {
        k.holo(-1, -4.6);
        k.lanterna(4, 0.2);
      }
      if (t >= 2) {
        k.supr(9.6, -3.4, 7.4);
        k.fio(-1, 7, -2.8);
      }
    },
  },
  mg: {
    forend: [10.4, -0.4],
    d: (k, t) => {
      // bullpup: carregador curvo atrás do punho
      k.punho(1.6, 2.4, 5.6);
      k.guarda(4.6, 0.6, 1.6);
      k.pol(
        'metal',
        [
          [-7.4, 0.6],
          [-4, 0.6],
          [-3.5, 3.6],
          [-4.4, 6.6 + (t >= 2 ? 2 : 0)],
          [-7.8, 6 + (t >= 2 ? 2 : 0)],
          [-7, 3.4],
        ],
        1.05,
        0.25,
      );
      k.frestas(-6.6, 2, 1.6, 2.4, 0.6, 3, 0x2a2e36);
      k.pol(
        'corpo',
        [
          [-11.2, -4.6],
          [-3, -5],
          [6, -5],
          [6.8, -4],
          [6.4, -0.8],
          [3.4, -0.4],
          [2.6, 0.6],
          [-2.6, 0.8],
          [-3.6, 1.8],
          [-8.4, 1.8],
          [-9.4, 3],
          [-11.4, 3],
        ],
        1.6,
        0.4,
      );
      k.pol(
        'borr',
        [
          [-12.4, -4.4],
          [-11.2, -4.6],
          [-11.2, 3.2],
          [-12.4, 3],
        ],
        1.4,
        0.3,
      );
      k.pol(
        'poly',
        [
          [6.4, -4.8],
          [14.8, -4.6],
          [15.6, -3.8],
          [15.4, -1.4],
          [13, -0.4],
          [6.2, -0.6],
        ],
        1.6,
        0.35,
      );
      k.frestas(8, 3, 2.4, -3, 2, 1);
      k.pt(-7, -3.4, DK, 4, 1);
      k.pt(-6, -3.4, LAT);
      k.pt(-1.6, -2.4, 0x343a44, 1, 2);
      k.pt(1.2, -1.2, BR);
      k.trilho(-6, 14, -5.9);
      k.cano('aco', 15, 20.4, -2.9, 0.8);
      if (t < 2) k.freio(19.6, -2.9, 1.15);
      if (t < 1) {
        k.cx('metal', 11.6, 12.8, -8, -5.6, 0.5, 0.1);
        k.cx('metal', -3, -1.6, -7.6, -5.6, 0.6, 0.1);
      }
      if (t === 1) k.holo(-2.4, -5.7);
      if (t >= 1) k.lanterna(9.4, 0.8);
      if (t >= 2) {
        k.luneta(-4.6, 7.4, -8.1);
        k.supr(18.4, -2.9, 8.4);
        k.fio(-9, 4, -3.4 + 1);
      }
    },
  },
  shotgun: {
    forend: [11.4, -0.4],
    d: (k, t) => {
      // bomba: cano + tubo de cartuchos, cartuchos presos na lateral
      k.pol(
        t >= 2 ? 'corpo' : 'poly',
        [
          [-12.4, -3],
          [-5, -4],
          [-3, -3.6],
          [-3, -0.4],
          [-6, 0.4],
          [-11.8, 3.2],
          [-12.6, 3],
        ],
        1.35,
        0.5,
      );
      k.pol(
        'borr',
        [
          [-13.6, -3],
          [-12.4, -3.2],
          [-12.4, 3.4],
          [-13.6, 3.2],
        ],
        1.3,
        0.3,
      );
      k.punho(-1.2, 2.4, 5);
      k.guarda(2, 0.8, 1.5);
      k.cano('metal', 5, 18.4, -1.7, 1.05);
      k.cano('aco', 5, 22.4, -3.9, 1.0);
      k.cano('metal', 17.4, 18.6, -1.7, 1.35, 0.2);
      k.cx('metal', 16.8, 18, -4.6, -1.4, 0.8, 0.2);
      k.pol(
        'metal',
        [
          [-3.6, -4.8],
          [5.4, -5],
          [6.2, -4.2],
          [6, -0.4],
          [-2.4, 0],
          [-3.6, -1.2],
        ],
        1.6,
        0.4,
      );
      k.pol(
        t >= 2 ? 'corpo' : 'poly',
        [
          [8, -2.9],
          [14.6, -2.9],
          [15, -2.2],
          [14.6, 0.4],
          [8.4, 0.6],
          [7.8, -0.4],
        ],
        1.7,
        0.45,
      );
      k.frestas(9.2, 4, 1.5, -2, 0.6, 3);
      k.pt(1.6, -4, DK, 3, 1);
      for (let j = 0; j < 3; j++) {
        k.pt(-2.4 + j * 1.6, -2.9, VM, 1, 2);
        k.pt(-2.4 + j * 1.6, -1.2, LAT);
      }
      if (!t) k.pt(21.6, -5.4, BR);
      if (t >= 1) {
        k.holo(-0.6, -4.8);
        k.lanterna(14.6, 0.7);
      }
      if (t >= 2) {
        k.cano('supp', 21, 26, -3.9, 1.6);
        k.frestas(22.4, 2, 1.8, -4.4, 1, 1);
        k.fio(-2, 5, -4 + 0.4);
        k.cx('borr', 10.4, 12.4, 0.4, 4, 0.9, 0.4);
      }
    },
  },
  dshotgun: {
    forend: [9, 0.4],
    d: (k, t) => {
      // dupla sobreposta, canos grossos, coronha vazada
      k.vara('metal', [-12.4, -3.4], [-3, -3.4], 0.75);
      k.vara('metal', [-12, 2], [-2.6, -0.8], 0.75);
      k.pol(
        'borr',
        [
          [-13.8, -4.2],
          [-12.2, -4.2],
          [-11.8, 3],
          [-13.4, 3],
        ],
        1.3,
        0.4,
      );
      k.punho(-0.8, 2.6, 5.2);
      k.guarda(2.4, 1, 1.6);
      k.cano('aco', 4.4, 18.6, -4.4, 1.35);
      k.cano('aco', 4.4, 18.6, -1.7, 1.35);
      for (const x of [8, 13.4, 17.2]) k.cx('metal', x, x + 1.4, -6, -0.2, 1.5, 0.35);
      k.pol(
        t >= 2 ? 'corpo' : 'poly',
        [
          [5.6, -1.2],
          [13.4, -1.2],
          [13, 0.8],
          [7, 1.4],
          [5.6, 0.8],
        ],
        1.65,
        0.45,
      );
      k.frestas(7, 4, 1.5, 0, 0.7, 1);
      k.pol(
        'corpo',
        [
          [-3.8, -4.4],
          [-2, -5.8],
          [4.2, -6],
          [5.2, -5],
          [5.2, 0],
          [-1.6, 0.4],
          [-3.8, -1.4],
        ],
        1.95,
        0.45,
      );
      k.pt(-1, -3.8, 0x8d97a3, 4, 1);
      k.pt(3.4, -3.8, BR);
      k.pt(0, -2, 0x2a2e36, 3, 1);
      k.vara('aco', [-3, -5.6], [-4.2, -7], 0.5);
      k.pt(18.8, -4.6, DK);
      k.pt(18.8, -1.9, DK);
      if (t >= 1) {
        k.holo(-1, -5.8);
        k.lanterna(12.6, 1.6);
      }
      if (t >= 2) {
        k.cx('supp', 18, 22, -6.2, 0, 1.9, 0.5);
        k.frestas(19.2, 2, 1.6, -5, 1, 4);
        k.fio(-2, 4, -3);
      }
    },
  },
  grenade: {
    forend: [12.6, 1.6],
    d: (k, t) => {
      // tambor de 6 tiros
      k.pol(
        'poly',
        [
          [-12, -3],
          [-4.6, -3.4],
          [-3, -2.6],
          [-3, -0.6],
          [-7, 0.2],
          [-11.4, 2.8],
          [-12.4, 2.6],
        ],
        1.3,
        0.5,
      );
      k.pol(
        'borr',
        [
          [-13.4, -3],
          [-12, -3.2],
          [-12, 3],
          [-13.4, 2.8],
        ],
        1.2,
        0.3,
      );
      k.punho(-1.4, 2.4, 5);
      k.guarda(1.6, 0.9, 1.5);
      k.cx('metal', -3.6, 1, -5.4, -0.4, 1.6, 0.4);
      k.cano('corpo', 1, 9, -2.2, 4.2, 0.7);
      for (const y of [-4.6, -2.4, -0.2]) k.pt(2.6, y, DK, 5, 1);
      k.pt(7.4, -5.2, LAT, 1, 1);
      k.pt(7.4, -3, LAT);
      k.pt(7.4, -0.8, LAT);
      k.cx('metal', 0.4, 1.6, -7, 2.2, 1.6, 0.4);
      k.cx('metal', 8.6, 10, -7, 2.2, 1.6, 0.4);
      k.cx('metal', 0.6, 9.8, -7.4, -6.3, 0.9, 0.2);
      k.cano('aco', 9.6, 19.4, -3.4, 1.9, 0.3);
      k.cano('metal', 18, 20.4, -3.4, 2.25, 0.3);
      k.pt(20.4, -3.8, DK, 1, 2);
      k.cx('poly', 10.2, 16.8, -1.8, -0.8, 1.2, 0.3);
      k.cx('borr', 12, 14.4, -1, 4, 1, 0.5);
      if (!t) k.cx('metal', 16.6, 17.6, -7.4, -5.2, 0.4, 0.1);
      if (t >= 1) k.holo(2.6, -7.2);
      if (t >= 2) {
        k.fio(10, 17, -3.8 + 0.6);
        k.lanterna(14.6, 0.2);
        for (const y of [-4.6, -2.4, -0.2]) k.pt(2.6, y, CI, 5, 1);
      }
    },
  },
  rocket: {
    forend: [9.4, 1.2],
    d: (k, t) => {
      // tubo no ombro, ogiva à mostra
      k.cone('metal', -15.4, -12.6, -3.6, 3.3, 2.5);
      k.cano('oliva', -13.4, 14, -3.6, 2.7, 0.4);
      k.cano('metal', 13.2, 15.4, -3.6, 3.15, 0.4);
      k.cano('metal', -13.4, -11.6, -3.6, 3, 0.3);
      k.cone('verm', 15.4, 17.6, -3.6, 1.9, 1.5);
      k.cone('aco', 17.4, 20.4, -3.6, 1.5, 0.45);
      k.pt(-7.6, -5.8, AMB, 1, 5);
      k.pt(-6, -5.8, DK, 1, 5);
      k.pt(4.4, -5.8, AMB, 1, 5);
      k.pt(5.8, -5.8, DK, 1, 5);
      k.pt(-3, -3.6, BR, 4, 1);
      k.pt(-3, -2, 0x2c3026, 3, 1);
      k.cx('metal', -2.4, 7, -1.4, -0.2, 1.2, 0.3);
      k.punho(0, 2.2, 5);
      k.guarda(3.4, 1, 1.5);
      k.cx('borr', 8.4, 10.8, -0.8, 4.4, 1, 0.5);
      k.pol(
        'borr',
        [
          [-10.4, -1],
          [-4.6, -1],
          [-5, 0.8],
          [-9.6, 1.4],
        ],
        1.6,
        0.5,
      );
      if (t < 2) {
        k.cx('poly', 1, 5.4, -9, -6, 1.1, 0.4);
        k.pt(5, -8, t ? 0x7affd0 : 0x4a6a64, 1, 2);
      }
      if (t >= 1) k.lanterna(10.8, 0.2);
      if (t >= 2) {
        k.luneta(-2.4, 8.4, -8.8);
        k.fio(-11, 12, -2.4);
      }
    },
  },
  lightning: {
    forend: [8.6, 1.4],
    d: (k, t) => {
      // bobinas de cobre em volta do emissor
      k.pol(
        'poly',
        [
          [-11.6, -3.4],
          [-4, -4.2],
          [-3, -3.4],
          [-3, -0.6],
          [-6, 0],
          [-11, 2.4],
          [-11.8, 2.2],
        ],
        1.4,
        0.5,
      );
      k.pol(
        'borr',
        [
          [-12.8, -3.4],
          [-11.6, -3.6],
          [-11.6, 2.8],
          [-12.8, 2.6],
        ],
        1.2,
        0.3,
      );
      k.punho(-0.8, 2.4, 5.2);
      k.guarda(2.2, 0.9, 1.5);
      k.pol(
        'corpo',
        [
          [-3.8, -5.4],
          [6.4, -5.4],
          [7.4, -4.4],
          [7.4, -0.8],
          [6, 0],
          [-2.4, 0.2],
          [-3.8, -1.2],
        ],
        1.8,
        0.45,
      );
      k.cano('acc', 3.6, 10.2, 1.2, 1.3);
      k.pt(4.6, 1, t ? CI : 0x35424c, 4, 1);
      k.pt(-1.6, -4, DK, 1, 3);
      k.pt(0, -4, DK, 1, 3);
      k.pt(3.4, -3.6, t >= 1 ? CI : 0x2a5a68, 3, 1);
      k.vara('cobre', [4, -5.6], [9.4, -6], 0.45);
      k.cano('cer', 7, 19, -2.8, 0.95);
      const n = t + 1;
      for (let j = 0; j < 3; j++) {
        const x = 9.4 + j * 3.6;
        if (j < n) {
          k.aro('cobre', x, -2.8, 2.6, 0.95);
          k.pt(x, -6, CI);
        } else k.cano('metal', x - 0.6, x + 0.6, -2.8, 1.5, 0.2);
      }
      k.bola('aco', 20, -2.8, 1.5);
      k.pt(20.6, -3.4, CH);
      if (t >= 1) {
        k.pt(17.4, -6.6, CI);
        k.pt(18.4, -5.6, CI);
        k.pt(19.4, -5, CH);
      }
      if (t >= 2) {
        k.pt(11, -7, CI);
        k.pt(12, -7.6, CH);
        k.pt(14.6, -7.4, CI);
        k.pt(18, 0.6, CI);
        k.pt(19, -0.4, CI);
        k.holo(-2, -5.2);
      }
    },
  },
  rail: {
    forend: [9, 0.6],
    d: (k, t) => {
      // dois trilhos longos com o campo aceso no meio
      k.pol(
        'poly',
        [
          [-13, -3.6],
          [-5, -4.6],
          [-3, -4],
          [-3, -0.6],
          [-6, 0],
          [-8, 1.8],
          [-12.4, 3],
          [-13.2, 2.6],
        ],
        1.4,
        0.5,
      );
      k.pol(
        'borr',
        [
          [-14.2, -3.6],
          [-13, -3.8],
          [-13, 3.2],
          [-14.2, 3],
        ],
        1.2,
        0.3,
      );
      k.punho(-0.8, 2.4, 5.2);
      k.guarda(2.2, 0.9, 1.5);
      k.pol(
        'corpo',
        [
          [-3.8, -5.6],
          [7, -5.6],
          [8.6, -4.6],
          [8.6, -0.6],
          [7, 0.2],
          [-2.4, 0.2],
          [-3.8, -1.2],
        ],
        1.8,
        0.45,
      );
      for (const x of [4.4, 7]) k.cano('acc', x, x + 2, 1.2, 1.15);
      k.pt(4.6, 1, CI);
      k.pt(7.2, 1, CI);
      k.pt(-1.4, -3.8, DK, 4, 1);
      k.pt(4.6, -3.8, t >= 1 ? CI : 0x2a5a68, 2, 1);
      k.cx('energia', 8.4, 25.6, -3.3, -2.3, 0.6, 0.1);
      k.cx('aco', 8, 27.6, -5.2, -3.6, 1.2, 0.25);
      k.cx('aco', 8, 27.6, -2, -0.4, 1.2, 0.25);
      for (const x of [11.4, 17, 22.6]) k.cx('metal', x, x + 1.6, -5.8, 0.2, 1.5, 0.3);
      if (!t) k.trilho(-2, 6, -6.4);
      if (t >= 1) k.luneta(-3.4, 7.6, -8.2);
      if (t >= 2) {
        k.fio(9, 26, -4.4);
        k.fio(9, 26, -1.2);
        k.cx('metal', 20, 21.2, 0, 4.6, 0.5, 0.2);
      }
    },
  },
  plasma: {
    forend: [9.4, 0.6],
    d: (k, t) => {
      // célula de plasma de vidro atrás, aletas de resfriamento na frente
      k.punho(1.4, 2.4, 5.4);
      k.guarda(4.4, 0.8, 1.5);
      k.pol(
        'corpo',
        [
          [-11, -5],
          [5, -5.4],
          [6.6, -4.4],
          [6.4, -0.6],
          [2.8, 0.2],
          [-1.6, 0.4],
          [-2.4, -0.8],
          [-7.6, -0.8],
          [-8.4, 2.4],
          [-11.2, 2.4],
        ],
        1.7,
        0.45,
      );
      k.pol(
        'borr',
        [
          [-12.4, -4.8],
          [-11, -5],
          [-11, 2.8],
          [-12.4, 2.6],
        ],
        1.4,
        0.3,
      );
      k.bola('energia', -5, 1.2, t >= 2 ? 2.9 : 2.5);
      k.cx('metal', -8, -2, -1.6, -0.6, 1.7, 0.2);
      k.cx('metal', -5.6, -4.4, 3, 4.4, 0.9, 0.2);
      k.pt(-6, 0, 0xffffff, 1, 1);
      k.pt(-2, -3.6, DK, 1, 2);
      k.pt(-0.4, -3.6, DK, 1, 2);
      k.pt(1.2, -3.6, DK, 1, 2);
      k.cano('metal', 6, 15, -3, 1.05);
      for (let x = 7.2; x < 14.4; x += 1.9) k.cx('aco', x, x + 0.9, -5.6, -0.4, 1.5, 0.25);
      k.cano('metal', 14.6, 17, -3, 1.5, 0.3);
      k.cano('energia', 16.8, 18, -3, 1.25, 0.2);
      k.pt(17.6, -3.4, 0xffffff);
      if (!t) k.trilho(-4, 4, -6.1);
      if (t >= 1) {
        k.holo(-3, -5.2);
        k.fio(-9, 3, -2.8);
      }
      if (t >= 2) {
        k.cano('acc', 17, 20.4, -3, 1.8, 0.4);
        k.cano('energia', 20.2, 21.6, -3, 1.5, 0.2);
        for (let x = 8; x < 14.4; x += 1.9) k.pt(x + 0.4, -3, CI);
      }
    },
  },
  disintegrator: {
    forend: [9, 2.2],
    d: (k, t) => {
      // reator exposto e duas garras emissoras
      k.punho(0, 2.2, 6);
      k.guarda(3, 1.6, 1.5);
      k.pol(
        'corpo',
        [
          [-7.6, -5.4],
          [-5, -7.2],
          [7.4, -7.2],
          [9.4, -5.6],
          [9.4, -0.4],
          [7, 1],
          [-4.6, 1],
          [-7.6, -1],
        ],
        2.4,
        0.6,
      );
      k.pol(
        'borr',
        [
          [-10, -4.6],
          [-7.4, -5],
          [-7.4, -0.6],
          [-9.6, 1],
        ],
        1.6,
        0.5,
      );
      k.cx('metal', -3, 5.4, -5.4, -0.8, 2.6, 0.5);
      k.nucleo(-2.2, 4.8, -3.1, 1.75);
      for (const x of [0, 2.6]) k.pt(x, -4.6, 0x2a3038, 1, 4);
      k.pt(-1.4, -3.9, 0xffffff);
      for (let x = -4.6; x < 7; x += 2) k.pt(x, -6.6, DK, 1, 1);
      k.vara('poly', [-3.6, -7.4], [-2.8, -9.4], 0.7);
      k.vara('poly', [-2.8, -9.4], [4.2, -9.4], 0.7);
      k.vara('poly', [4.2, -9.4], [5, -7.4], 0.7);
      k.pol(
        'aco',
        [
          [9, -6.4],
          [16, -7],
          [21, -5.6],
          [21, -4.6],
          [15.4, -5.2],
          [9, -4.6],
        ],
        1.2,
        0.35,
      );
      k.pol(
        'aco',
        [
          [9, -1.4],
          [15.4, -0.8],
          [21, -1.6],
          [21, -0.4],
          [16, 1],
          [9, 0.4],
        ],
        1.2,
        0.35,
      );
      k.cone('metal', 9, 14, -3, 1.4, 0.8);
      k.bola('energia', 15.4, -3, 1);
      k.pt(20.6, -5.2, CH);
      k.pt(20.6, -1.2, CH);
      if (t >= 1) {
        k.cx('acc', 11, 13.2, -7.2, 1, 1.5, 0.3);
        k.fio(14, 19, -6);
      }
      if (t >= 2) {
        k.fio(14, 19, -0.6);
        k.fio(-5, 7, 0);
        k.bola('energia', 17.4, -3, 1.5);
        k.pt(17, -3.6, 0xffffff);
        k.pt(19.4, -4, CI);
        k.pt(19.4, -2, CI);
      }
    },
  },
};
/** Armas com desenho próprio (tudo menos o chicote do Ato 2) */
export const GUN_IDS = Object.keys(A);
/** Telha (mão de apoio) de cada arma, a partir do cabo */
export const GUN_FOREND = Object.fromEntries(Object.entries(A).map(([id, g]) => [id, g.forend]));
/** Põe a arma no modelo com o cabo em `pivot`, girada `ang` graus (roll = quanto o topo vira para quem olha) */
export function gun(m, id, t, pivot, ang = 0, roll = 12) {
  m.push(rotM(0, 0, ang), [pivot[0], pivot[1], pivot[2] ?? 0]);
  m.push(rotM(roll, 0, 0));
  A[id].d(kit(m, t), t);
  m.pop();
  m.pop();
}
