// As seis lâminas do Ato 2: ferro escuro de carrasco, couro, osso e fio limpo. Nada de mar nem de magia.
// Níveis: Mk I = ferro de ofício; Mk II = fio de sangue (canaletas vermelhas, farpas, peças maiores); Mk III = ferro negro
// rachado de brasa, com osso cravado.
// Medidas em px com a origem na mão: x ao longo da lâmina, y para baixo, z para quem olha.
import { mat } from './develop.mjs';
import { noise3, rotM } from './sculpt.mjs';

const { sin, cos, atan2, hypot, abs, max, min, PI } = Math;
const INK = 0x0b0d14;
const BLOOD = 0xff4a3a;
const EMBER = 0xffb45a;
const LIGHTS = new Set([BLOOD, EMBER]);

const n2 = (x, y, e, s = 0) => noise3(x * e + s, y * e + s * 0.7, 3.1);
const polar = (cx, cy, a, r) => [cx + cos(a) * r, cy + sin(a) * r];
/** Curva suave pelos pontos (Catmull-Rom), `n` trechos por vão */
function smooth(pts, n = 5) {
  const at = (i) => [...pts[max(0, min(pts.length - 1, i))], 0].slice(0, 3);
  const out = [];
  for (let i = 0; i < pts.length - 1; i++)
    for (let k = 0; k < n; k++) {
      const u = k / n;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      out.push([0, 1, 2].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * u + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * u * u + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * u ** 3)));
    }
  out.push(at(pts.length - 1));
  return out;
}

/** Forja: as peças de que as lâminas são feitas. `t` = nível (0 a 2) */
function forge(m, t) {
  let count = 0;
  const lift = () => count++ * 0.02; // cada chapa fica um tico na frente da anterior
  const local = m.local();
  const paint = (f) => (f ? { paint: (p, n) => f(...local(p), n) } : {});
  const k = {
    t,
    /** Pintura do aço: gasto nos dois primeiros níveis, rachado de brasa no terceiro */
    worn: (x, y) => (t === 2 ? (abs(n2(x, y, 0.34, 11) - 0.5) < 0.035 ? 'brasa' : n2(x, y, 0.7, 9) > 0.7 ? 'ferro2' : null) : n2(x, y, 0.8, 4) > 0.72 ? 'ferro2' : null),
    plate: (mt, pts, h = 1, r = 0.3, z = 0, f) => m.part(mt, paint(f), (g) => g.pol(pts, h, r, z + lift())),
    /** Bloco de quinas chanfradas */
    block(mt, x0, x1, y0, y1, h = 1.6, cut = 0.6, z = 0, f) {
      const c = min(cut, (x1 - x0) / 2.2, (y1 - y0) / 2.2);
      k.plate(mt, [[x0 + c, y0], [x1 - c, y0], [x1, y0 + c], [x1, y1 - c], [x1 - c, y1], [x0 + c, y1], [x0, y1 - c], [x0, y0 + c]], h, 0.3, z, f);
    },
    tube: (mt, x0, x1, y, r, f) => m.part(mt, paint(f), (g) => g.cyl([x0, y, 0], [x1, y, 0], r, 0.3)),
    ball: (mt, x, y, r, z = 0) => m.part(mt, {}, (g) => g.ball([x, y, z], r)),
    hoop: (mt, x, y, r, e = 0.5, z = 0, axis = [1, 0, 0]) => m.part(mt, {}, (g) => g.ring([x, y, z], axis, r, e)),
    /** Corda por pontos, com a grossura em cada um */
    rope(mt, pts, radii) {
      const p = smooth(pts);
      const at = (u) => {
        const i = min(radii.length - 2, Math.floor(u * (radii.length - 1)));
        return radii[i] + (radii[i + 1] - radii[i]) * (u * (radii.length - 1) - i);
      };
      m.part(mt, { k: 0.5 }, (g) => p.slice(1).forEach((q, i) => g.cone(p[i], q, at(i / (p.length - 1)), at((i + 1) / (p.length - 1)))));
    },
    spike: (mt, [x0, y0, z0 = 0], [x1, y1, z1 = 0], r = 0.9, end = 0.25) => m.part(mt, {}, (g) => g.cone([x0, y0, z0], [x1, y1, z1], r, end)),
    dot: (x, y, c, w = 1, h = 1) => m.spot([x, y, 9], c, { w, h, bias: 9, glow: LIGHTS.has(c) }),
    /** Punho de tiras de couro cruzadas */
    grip: (x0, x1, r, y = 0) => k.tube('couro', x0, x1, y, r, (x, v) => ((x + v * 0.6 + 40) % 2.2 < 0.7 ? 'couro2' : null)),
    /** Lâmina: o fio claro por fora, o aço por dentro e a canaleta no meio (de sangue no Mk II, de brasa no Mk III) */
    edge(rim, flat, groove, h = 0.85) {
      k.plate(t === 2 ? 'fio2' : 'fio', rim, h * 0.6, 0.15);
      k.plate(t === 2 ? 'negro' : 'aco', flat, h, 0.3, 0, k.worn);
      if (groove) k.plate(['ferro', 'sangue', 'brasa'][t], groove, h + 0.14, 0.15);
    },
    /** Caveira pequena, de olhos acesos no Mk III */
    skull(x, y, r, z) {
      k.ball('osso', x, y, [r, r * 1.06, r * 0.7], z);
      for (const s of [-1, 1]) k.dot(x + s * r * 0.45 - 0.5, y - r * 0.3, t === 2 ? EMBER : INK);
      if (r > 2) k.dot(x - 0.5, y + r * 0.62, INK, 1, 1);
    },
    /** Argolas de corrente ao longo de uma curva */
    chain: (pts) => smooth(pts, 3).forEach(([x, y], i) => (i % 2 ? k.hoop('corrente', x, y, 1.15, 0.5, 0.8, [0, 0, 1]) : k.ball('corrente', x, y, 0.85, 0.8))),
  };
  return k;
}

/** Dentes ao longo de um lado da lâmina: `at(x)` = onde passa o fio; `s` = para que lado */
const teeth = (k, xs, at, s, long, mt = 'osso') => xs.forEach((x) => k.spike(mt, [x, at(x)], [x + long * 0.7, at(x) + s * long], long * 0.42, 0.25));

const DRAW = {
  // Montante: espada de duas mãos, guarda larga com ganchos e a canaleta no meio
  greatsword(k) {
    const { t } = k;
    k.grip(-9, 0.4, 1.25);
    if (t) k.skull(-11.4, 0, 2.5, 0.6);
    else k.ball('ferro', -10.6, 0, [2.1, 2.3, 2]);
    k.hoop('latao', -4.4, 0, 1.4, 0.4);
    const w = [8.4, 9.6, 11][t];
    const back = [1.4, 2.6, 5][t]; // no Mk III a guarda vira chifres voltados para a lâmina
    k.rope(t === 2 ? 'osso' : 'ferro', [[back, -w], [2.6, -w / 2], [1.6, 0], [2.6, w / 2], [back, w]], [t === 2 ? 0.4 : 0.9, 1.3, 1.6, 1.3, t === 2 ? 0.4 : 0.9]);
    if (t < 2) for (const s of [-1, 1]) k.ball('latao', back, s * (w + 0.4), 1.35);
    k.block('couro', 2.6, 8, -1.9, 1.9, 1.1, 0.4);
    const hook = [5, 6.4, 7.4][t];
    for (const s of [-1, 1]) k.spike(t === 2 ? 'negro' : 'aco', [9, s * 1.6], [11.4 + t, s * hook], 1.2, 0.35);
    const half = [2.8, 3.3, 3.7][t];
    const tip = [38, 40, 42][t];
    k.edge(
      [[8, -half], [tip - 6, -half + 0.4], [tip, 0], [tip - 6, half - 0.4], [8, half]],
      [[8, -half + 1], [tip - 6, -half + 1.3], [tip - 2.6, 0], [tip - 6, half - 1.3], [8, half - 1]],
      [[8, -0.6], [tip - 11, -0.45], [tip - 11, 0.45], [8, 0.6]],
    );
    if (t === 1) for (const s of [-1, 1]) teeth(k, [13, 16, 19], () => s * 2.8, s, 2.2, 'fio');
    if (t === 2) for (const s of [-1, 1]) teeth(k, [13, 18, 23, 28], () => s * 3.1, s, 3);
    k.skull(5, 0, 1.75, 1.2);
  },
  // Degoladora: faca curva de açougue (são duas, uma em cada mão)
  twins(k) {
    const { t } = k;
    k.grip(-4.4, 2, 1.35);
    k.hoop(t === 2 ? 'osso' : 'ferro', -5.4, 0, 1.9, 0.6, 0, [0, 0, 1]);
    k.block('ferro', 2, 3.6, -2.4, 2.4, 1.3, 0.3);
    const e = [0, 1.6, 3][t];
    k.edge(
      [[3.6, -2.4], [9, -4 - e * 0.3], [15, -4.2 - e * 0.5], [21.4 + e, -1.4 - e * 0.8], [17 + e * 0.6, 1], [11, 2.6 + e * 0.3], [3.6, 2.4]],
      [[3.6, -2], [9, -3.4 - e * 0.3], [14.6, -3.4 - e * 0.5], [18.6 + e, -1.4 - e * 0.7], [15 + e * 0.5, -0.6], [10, 0.6 + e * 0.2], [3.6, 1]],
      t ? [[5, -1.5], [15 + e * 0.6, -2.2 - e * 0.3], [15 + e * 0.6, -1.4 - e * 0.3], [5, -0.5]] : null,
    );
    if (!t) for (const x of [7, 10, 13]) k.dot(x, -2, INK);
    const barbs = [[9.4, 13.4], [8, 11.6, 15.2], [7, 10.6, 14.2, 17.8]][t];
    for (const [i, x] of barbs.entries()) k.spike(t === 2 ? 'osso' : 'aco', [x, -3.4 - e * 0.3], [x - 2, -6.2 - t * 0.9 - (i % 2) * 0.6], 1, 0.3);
    if (t === 2) k.spike('osso', [-5.6, 1.4], [-7.4, 4.6], 1, 0.3);
  },
  // Malho: cabo comprido e um bloco de ferro com cintas, cravos e uma caveira
  maul(k) {
    const { t } = k;
    k.tube('madeira', -11, 20, 0, 1.35);
    k.grip(-10, -3, 1.6);
    k.grip(1, 5, 1.6);
    k.ball(t === 2 ? 'osso' : 'ferro', -11.4, 0, 1.9 + t * 0.3);
    const [x0, x1] = [16.4 - t * 0.6, 28 + t * 0.8];
    const half = 9 + t * 0.9;
    k.block(t === 2 ? 'negro' : 'ferro', x0, x1, -half, half, 5.4, 1.6, 0, k.worn);
    for (const s of [-1, 1]) {
      const [a, b] = [s * (half - 2), s * (half + 0.8)];
      k.block('aco', x0 - 0.8, x1 + 0.8, min(a, b), max(a, b), 5.8, 1);
    }
    for (const x of [17.8, 25]) k.block(t === 2 ? 'ferro' : 'latao', x, x + 1.6, -half + 1, half - 1, 5.7, 0.3);
    // Cravos: três; no Mk II, também atrás; no Mk III, presas de osso maiores
    const long = [4, 5, 6][t];
    for (const y of [-5, 0, 5]) k.spike(t === 2 ? 'osso' : 'aco', [x1, y, 2], [x1 + long, y, 2], 1.5 + t * 0.2, 0.35);
    if (t) for (const y of [-6, 6]) k.spike(t === 2 ? 'osso' : 'aco', [x0, y, 2], [x0 - long * 0.8, y * 1.15, 2], 1.4, 0.35);
    if (t) for (const s of [-1, 1]) k.block(t === 2 ? 'brasa' : 'sangue', 20, 25, s * (half - 3.4) - 0.5, s * (half - 3.4) + 0.5, 5.9, 0.1);
    k.skull(22.2, 0, 2.9, 5.6);
  },
  // Partasana: haste longa, folha larga com asas e a fita vermelha
  partisan(k) {
    const { t } = k;
    k.tube('madeira', -20, 16, 0, 1.05);
    k.grip(-2.4, 2.4, 1.35);
    k.spike('ferro', [-20, 0], [-24, 0], 1.3, 0.35);
    k.hoop('ferro', -19.4, 0, 1.4, 0.4);
    k.tube(t === 2 ? 'osso' : 'ferro', 14, 18.4, 0, 1.7);
    k.hoop('latao', 14.4, 0, 1.8, 0.5);
    k.rope('fita', [[14, 0.6, 1], [12.4, 4.6, 1], [14, 8.4, 1], [11.6, 11, 1]], [1.2, 1.3, 1, 0.4]);
    k.rope('fita', [[14, 0.6, 1.6], [10.4, 3.6, 1.6], [9.4, 7.4, 1.6]], [1.1, 1, 0.4]);
    const w = [4.6, 5.2, 5.6][t];
    const tip = [34, 36, 39][t];
    k.edge(
      [[18, -2.2], [21, -w], [27, -w * 0.65], [tip, 0], [27, w * 0.65], [21, w], [18, 2.2]],
      [[18, -1.6], [21, -w + 1.2], [26.6, -w * 0.45], [tip - 3, 0], [26.6, w * 0.45], [21, w - 1.2], [18, 1.6]],
      [[18, -0.5], [28, -0.25], [28, 0.25], [18, 0.5]],
      0.9,
    );
    // Asas: crescem e, no Mk III, viram os dentes de um tridente
    const wing = [[[18, 1], [19.4, 5.6], [23, 7.6]], [[18, 1], [19.6, 6.8], [25.4, 9.4]], [[17.6, 1], [19.6, 7.6], [28.6, 9]]][t];
    for (const s of [-1, 1]) k.rope(t === 2 ? 'osso' : 'aco', wing.map(([x, y]) => [x, y * s]), [1.4, 1.2, 0.35]);
    if (t) for (const s of [-1, 1]) k.spike(t === 2 ? 'osso' : 'aco', [16, s], [12.6, s * 4.4], 1, 0.3);
  },
  // Ceifadeira: foice curta com a corrente que sai do cabo
  scythe(k) {
    const { t } = k;
    k.grip(-7, 6, 1.4);
    k.block('ferro', 5.6, 8.4, -2, 2, 1.4, 0.4);
    k.hoop('ferro', -8.4, 0, 1.7, 0.6, 0, [0, 0, 1]);
    const e = [0, 1.4, 3][t];
    k.edge(
      [[7, -2.4], [9.4, -8 - e], [15, -12 - e], [23 + e, -12.4 - e], [30 + e, -8 + e * 0.4], [24, -9], [18, -8], [13.4, -4.6], [11, 1.4], [7, 1.6]],
      [[7.4, -2.4], [10, -7.6 - e * 0.9], [15.4, -11 - e * 0.9], [22.6 + e * 0.8, -11.4 - e * 0.9], [26 + e, -9.8], [20, -9.6 - e * 0.3], [15, -7.6], [11.6, -3.6], [10, 0.8], [7.4, 1]],
      t ? [[10, -6.4 - e * 0.4], [15.4, -10 - e * 0.6], [22, -10.8 - e * 0.5], [22, -10 - e * 0.4], [15.8, -9.1 - e * 0.4], [10.8, -5.6]] : null,
      0.9,
    );
    // Esporões nas costas da foice
    const spurs = [[], [[12, -11.4], [18, -13.6]], [[10, -10.4], [14.4, -14], [20, -15.6]]][t];
    for (const [x, y] of spurs) k.spike(t === 2 ? 'osso' : 'aco', [x, y], [x - 2.4, y - 3 - t * 0.6], 1.1, 0.3);
    k.skull(8.6, -0.2, 1.8 + t * 0.2, 1.4);
    k.chain([[-9.6, 1], [-12, 6], [-8, 10], [-2, 9.4]]);
    k.ball('ferro', -0.4, 9.4, 2 + t * 0.3, 0.8);
    k.spike(t === 2 ? 'osso' : 'ferro', [-0.4, 9.4, 0.8], [3 + t, 10.4, 0.8], 1, 0.3);
  },
  // Rodela: escudo redondo de borda dentada, que se arremessa
  roundel(k) {
    const { t } = k;
    const [cx, cy] = [5, 0];
    const [far, near] = [14 + t * 1.2, 11.8];
    const rim = Array.from({ length: 36 }, (_, i) => polar(cx, cy, (i / 36) * PI * 2, i % 3 === 0 ? far : near));
    k.plate(t === 2 ? 'fio2' : 'fio', rim, 0.7, 0.2);
    const face = (x, y) => {
      const [a, r] = [atan2(y - cy, x - cx), hypot(x - cx, y - cy)];
      const ray = abs(sin(a * 4));
      return r < 9.4 && ray < (t === 2 ? 0.1 : 0.16) ? ['latao', 'sangue', 'brasa'][t] : k.worn(x, y);
    };
    k.dome(t === 2 ? 'negro' : 'ferro', cx, cy, 11, face);
    k.hoop('aco', cx, cy, 10, 1, 1.4, [0, 0, 1]);
    if (t) k.hoop(t === 2 ? 'brasa' : 'sangue', cx, cy, 8, 0.45, 2.4, [0, 0, 1]);
    if (t === 2) for (let i = 0; i < 12; i += 3) k.spike('osso', polar(cx, cy, (i / 12) * PI * 2, 11), polar(cx, cy, (i / 12) * PI * 2, 17.6), 1.5, 0.3);
    for (let i = 0; i < 8; i++) k.ball('latao', ...polar(cx, cy, (i * PI) / 4 + 0.4, 7.4), 0.85, 3.2);
    if (t < 2) {
      k.ball('latao', cx, cy, [3.4, 3.4, 3], 3);
      k.spike('aco', [cx, cy, 5], [cx + 0.4, cy - 0.4, 9.6], 1.6, 0.4);
    } else k.skull(cx, cy, 3.6, 3.6);
  },
};
export const BLADE_IDS = Object.keys(DRAW);

const metal = (c, o) => mat(c, { hard: true, bias: -0.24, gain: 1.25, span: 1.15, warm: 0.06, spec: 0.55, gloss: 14, ...o });
export const BLADE_MATS = (t) => ({
  aco: metal([0x8c96a4, 0x98a0ac, 0x6a6670][t], { spec: 0.7, bias: -0.3 }),
  fio: metal(0xdce6ee, { spec: 0.8, bias: 0 }),
  fio2: metal(0xf0c8a0, { spec: 0.8, bias: 0, warm: 0.3 }),
  negro: metal(0x34303c, { spec: 0.6, bias: -0.1 }),
  ferro: metal([0x474b56, 0x423e4a, 0x2c2834][t]),
  ferro2: metal([0x5e4a42, 0x5a3c3a, 0x241e28][t], { spec: 0.2 }),
  latao: metal([0xa87a36, 0xb98a3a, 0xc89a48][t], { warm: 0.22 }),
  corrente: metal(0x7a8490),
  couro: mat([0x5a3424, 0x6a2424, 0x2e2028][t], { spec: 0.15, shadow: 0x180c0c }),
  couro2: mat([0x341d16, 0x3c1216, 0x181018][t]),
  madeira: mat([0x5c3c28, 0x4a2c22, 0x2a1e22][t], { spec: 0.15, shadow: 0x180c10 }),
  osso: mat(0xe8dcc0, { spec: 0.2, shadow: 0x3a2234 }),
  fita: mat(0xa02430, { spec: 0.15 }),
  sangue: mat(0xc01e28, { glow: true, shadow: 0x5a0c18, light: 0xff6a5a }),
  brasa: mat(0xff9a3a, { glow: true, shadow: 0xb83a14, light: 0xffe08a }),
});

/** Desenha a lâmina `id` no nível `t`, com a mão em `pivot`, girada `ang` graus */
export function blade(m, id, t, pivot, ang = 0) {
  m.push(rotM(0, 0, ang), [pivot[0], pivot[1], pivot[2] ?? 0]);
  const k = forge(m, t);
  const local = m.local();
  k.dome = (mt, x, y, r, f) => m.part(mt, { paint: (p) => f(...local(p)) }, (g) => g.ball([x, y, 0], [r, r, 3.6]));
  DRAW[id](k);
  m.pop();
}
