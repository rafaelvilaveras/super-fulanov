// Revelação: buffer da escultura → pixel art de poucos tons, com linhas internas onde uma peça passa na frente
// da outra, brilho de quina, luz de borda e contorno. Também devolve normais e pontos que brilham.
import { V } from './sculpt.mjs';

// ---------- cor (OKLab) ----------
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
export function toLab(hex) {
  const r = lin(((hex >> 16) & 255) / 255),
    g = lin(((hex >> 8) & 255) / 255),
    b = lin((hex & 255) / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
export function fromLab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const ch = (v) => Math.max(0, Math.min(255, Math.round(gam(Math.max(0, v)) * 255)));
  return (
    (ch(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) << 16) |
    (ch(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) << 8) |
    ch(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
  );
}
export const mixLab = (c1, c2, t) => {
  const p = toLab(c1),
    q = toLab(c2);
  return fromLab([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]);
};
/**
 * Rampa de n tons (0 = sombra profunda, n-1 = brilho). base = tom do meio. cool/warm = quanto a sombra puxa para
 * o azul-violeta e a luz para o amarelo; span = abertura (contraste).
 */
export function rampa(base, { n = 7, cool = 0.35, warm = 0.18, span = 1, sat = 1, shadow = 0x1a1630, light = 0xffe2b0 } = {}) {
  const [L, a, b] = toLab(base);
  const S = toLab(shadow),
    W = toLab(light);
  return Array.from({ length: n }, (_, i) => {
    const t = (i / (n - 1)) * 2 - 1; // -1..1
    const LL = t < 0 ? L * (1 + t * 0.7 * span) : Math.min(0.96, L + t * (0.24 * L + 0.09) * span);
    const k = t < 0 ? -t * cool : t * warm;
    const T = t < 0 ? S : W;
    const ch = sat * (1 - Math.abs(t) * 0.18);
    return fromLab([Math.max(0.03, LL), a * ch * (1 - k) + T[1] * k, b * ch * (1 - k) + T[2] * k]);
  });
}

// ---------- materiais e revelação ----------

/** Material: base + brilho (spec 0-1, gloss = expoente), ajuste de claridade (bias) e contraste */
export const mat = (base, { spec = 0, gloss = 12, bias = 0, gain = 1, glow = false, hard = false, ...r } = {}) => ({
  base,
  ramp: rampa(base, r),
  spec,
  gloss,
  bias,
  gain,
  glow,
  hard,
});

/** Clareia os materiais (k = quanto) sem mudar o matiz: os tons escuros sobem mais que os claros */
export const clarear = (mats, k) =>
  Object.fromEntries(
    Object.entries(mats).map(([id, m]) => {
      if (m.glow) return [id, m];
      const ramp = m.ramp.map((c) => {
        const lab = toLab(c);
        const g = 1 + k * (1 - lab[0]);
        return fromLab([Math.min(0.97, lab[0] * g), lab[1] * g, lab[2] * g]);
      });
      return [id, { ...m, ramp }];
    }),
  );

const HALF = (key) => V.norm([key[0], key[1], key[2] + 1]);
/**
 * style: { outline: 'cheio' | 'parcial' | 'nenhum', ink, rim: { dir: [x, y], k, color, mix }, inner (px de profundidade
 * que viram linha), key (peso da luz direta), amb (peso do ambiente) }
 */
export function develop(buf, mats, style = {}) {
  const {
    outline = 'cheio',
    ink = 0x0a0810,
    rim = { dir: [-0.8, -0.5], k: 0.35 },
    inner = 1.7,
    key = 0.6,
    amb = 0.42,
    base = 0.1,
    clean = true,
  } = style;
  const { w, h, px } = buf;
  const H = HALF(buf.key);
  const tone = Array.from({ length: h }, () => Array(w).fill(null));
  const at = (x, y) => px[y]?.[x] ?? null;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = px[y][x];
      if (!p) continue;
      const M = mats[p.mat];
      if (!M) throw new Error(`material sem cor: ${p.mat}`);
      const [nx, ny, nz] = p.n;
      const n = M.ramp.length;
      if (M.glow) {
        tone[y][x] = Math.min(n - 1, Math.round((0.45 + 0.55 * nz) * (n - 1)));
        continue;
      }
      const diff = Math.max(0, V.dot(p.n, buf.key)) * p.sh;
      let v = base + amb * (0.55 - 0.45 * ny) * p.ao + key * diff;
      v = (v - 0.45) * M.gain + 0.45 + M.bias;
      if (M.spec) v += M.spec * Math.pow(Math.max(0, V.dot(p.n, H)), M.gloss) * (0.35 + 0.65 * p.sh);
      // luz de borda (atrás do personagem)
      const f = 1 - nz;
      if (rim) v += rim.k * f * f * Math.max(0, nx * rim.dir[0] + ny * rim.dir[1]) * (0.4 + 0.6 * p.ao);
      // linha interna: alguém passa na frente deste pixel
      let gap = 0;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const q = at(x + dx, y + dy);
        if (q) gap = Math.max(gap, q.z - p.z);
      }
      if (gap > inner) v -= Math.min(0.3, 0.12 + (gap - inner) * 0.05);
      // quina de peça dura voltada para cima pega luz
      if (M.hard) {
        const u = at(x, y - 1);
        if (!u || p.z - u.z > 1.1) v += 0.13;
      }
      tone[y][x] = Math.max(0, Math.min(n - 1, Math.floor(v * n)));
    }
  // Limpeza: pixel sozinho, diferente de todos os vizinhos do mesmo material, vira o tom mais próximo deles
  if (clean)
    for (let pass = 0; pass < 2; pass++)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const p = px[y][x];
          if (!p || mats[p.mat].glow) continue;
          const near = [];
          for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const q = at(x + dx, y + dy);
            if (q && q.mat === p.mat) near.push(tone[y + dy][x + dx]);
          }
          if (near.length < 3 || near.includes(tone[y][x])) continue;
          near.sort((a, b) => Math.abs(a - tone[y][x]) - Math.abs(b - tone[y][x]));
          tone[y][x] = near[0];
        }
  const color = Array.from({ length: h }, () => Array(w).fill(null));
  const normal = Array.from({ length: h }, () => Array(w).fill(null));
  const glow = Array.from({ length: h }, () => Array(w).fill(null));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = px[y][x];
      if (!p) continue;
      const M = mats[p.mat];
      color[y][x] = M.ramp[tone[y][x]];
      normal[y][x] = p.n;
      if (M.glow) glow[y][x] = color[y][x];
      if (rim?.color && !M.glow) {
        const f = Math.max(0, p.n[0] * rim.dir[0] + p.n[1] * rim.dir[1]) * (1 - p.n[2]);
        if (f > 0.42 && !at(x + Math.sign(rim.dir[0]), y)) color[y][x] = mixLab(color[y][x], rim.color, rim.mix ?? 0.4);
      }
    }
  for (const s of buf.spots) {
    const X = Math.floor(s.p[0]),
      Y = Math.floor(s.p[1]);
    for (let j = 0; j < s.h; j++)
      for (let i = 0; i < s.w; i++) {
        const p = at(X + i, Y + j);
        if (Y + j < 0 || Y + j >= h || X + i < 0 || X + i >= w || (p && p.z > s.p[2] + s.bias)) continue;
        color[Y + j][X + i] = s.color;
        if (s.glow) glow[Y + j][X + i] = s.color;
        normal[Y + j][X + i] ??= [0, 0, 1];
      }
  }
  if (outline !== 'nenhum') {
    const add = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (color[y][x] !== null) continue;
        for (const [dx, dy] of [
          [0, 1],
          [-1, 0],
          [1, 0],
          [0, -1],
        ]) {
          const p = at(x + dx, y + dy);
          if (!p) continue;
          if (outline === 'parcial' && (dy === 1 || (dx === 1 && p.n[1] < 0.2))) continue; // lado da luz fica aberto
          add.push([x, y, mixLab(mats[p.mat].ramp[0], ink, 0.55), p.n]);
          break;
        }
      }
    for (const [x, y, c, n] of add) {
      color[y][x] = c;
      normal[y][x] = n;
    }
  }
  return { color, normal, glow };
}
