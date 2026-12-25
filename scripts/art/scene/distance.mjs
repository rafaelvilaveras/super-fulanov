// Paisagens atrás do cenário, em duas distâncias: um campo de brilho (0 a 1) vira uma rampa curta com pontilhado.
// `far` anda a 0,25 da câmera e `mid` a 0,5 (src/systems/Backdrop.ts). Cada uma recebe o tamanho e as cores: [escuro,
// claro] ou duas rampas [[escuro, claro], [escuro, claro]] = pedra e fogo (ou outra cor de destaque). A rampa pode ter mais
// cores no meio.
import { mat, mixLab } from '../develop.mjs';
import { ogive } from './architecture.mjs';
import { clamp, fbm, hash, smooth } from './noise.mjs';
import { prop } from './props.mjs';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
const TONES = 11;
/** Rampa de `TONES` cores que passa por `stops` (do escuro ao claro) */
const gradient = (stops) =>
  Array.from({ length: TONES }, (_, i) => {
    const at = (i / (TONES - 1)) * (stops.length - 1);
    const k = Math.min(stops.length - 2, Math.floor(at));
    return mixLab(stops[k], stops[k + 1], at - k);
  });
/** Degraus entre a rampa fria e a quente */
const HEATS = 4;
/**
 * Pinta w×h px com value(x, y) => brilho, ou [brilho, calor] (0 = primeira rampa, 1 = segunda), ou null = vazio;
 * `grain` = força do pontilhado
 */
export function paint(w, h, colors, grain, value) {
  const [cold, hot] = Array.isArray(colors[0]) ? colors.map(gradient) : [gradient(colors)];
  const ramps = hot ? Array.from({ length: HEATS + 1 }, (_, k) => cold.map((c, i) => mixLab(c, hot[i], k / HEATS))) : [cold];
  const px = new Uint32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const out = value(x, y);
      if (out === null) continue;
      const [v, heat] = typeof out === 'number' ? [out, 0] : out;
      const dither = BAYER[(y & 3) * 4 + (x & 3)] * grain;
      const ramp = ramps[hot ? clamp(Math.floor(clamp(heat) * HEATS + dither + 0.5), 0, HEATS) : 0];
      px[y * w + x] = (0xff000000 | ramp[clamp(Math.floor(clamp(v, 0.02, 0.98) * TONES + dither + 0.5), 0, TONES - 1)]) >>> 0;
    }
  return { w, h, px };
}
/** Duas paisagens do mesmo tamanho numa só: `left` até perto da coluna `at` e `right` dali em diante, trocando em `blend` px */
export function joined(left, right, at, blend = 120) {
  const px = left.px.map((c, i) => {
    const x = i % left.w;
    const dither = BAYER[(Math.floor(i / left.w) & 3) * 4 + (x & 3)];
    return (x - at) / blend + dither > 0 ? right.px[i] : c;
  });
  return { ...left, px };
}
/** Uma paisagem embaixo da outra (mesma largura): `below` começa na linha `at` */
export function stacked(above, below, at) {
  const { w } = above;
  const h = at + below.h;
  const px = new Uint32Array(w * h);
  px.set(above.px.subarray(0, at * w));
  px.set(below.px, at * w);
  return { w, h, px };
}
/** Objeto esculpido como silhueta ao longe: (dx, dy) a partir do apoio => brilho de 0 a 1, ou -1 fora dele */
export function distant(name, args, scale = 1) {
  const stone = mat(0x808080, { cool: 0, warm: 0 });
  const mats = new Proxy({ breu: mat(0x202020) }, { get: (own, id) => own[id] ?? stone });
  const { ox, oy, color } = prop(name, args, mats);
  return (dx, dy) => {
    const c = color[Math.floor(dy / scale + oy)]?.[Math.floor(dx / scale + ox)];
    return c == null ? -1 : (c & 255) / 255;
  };
}
/** Sombreado de coluna cilíndrica vista de longe (null fora dela) */
export const cylinder = (dx, r) => {
  const u = dx / r;
  return Math.abs(u) > 1 ? null : -u * 0.55 + Math.sqrt(1 - u * u) * 0.5 - 0.35;
};

/** Nave imensa na névoa, com o luar entrando pela abóbada rompida */
export function moonlitNave(w, h, colors) {
  const moonbeams = [];
  for (let x = 250, i = 0; x < w; x += 385, i++) moonbeams.push([x, [40, -20, 30][i % 3]]);
  return paint(w, h, colors, 0.75, (x, y) => {
    let v = 0.16 + 0.42 * Math.exp(-(((y - 285) / 120) ** 2)) + (fbm(x, y * 2.4, 90, 5) - 0.5) * 0.18;
    // Três fileiras de colunas, da mais distante para a mais perto
    for (let near = 1; near <= 3; near++) {
      const step = 46 + 40 * near;
      const r = 3 + 3.4 * near;
      const off = (4 - near) * 37;
      const top = 164 - near * 26;
      const dx = x + 0.5 - off - Math.round((x - off) / step) * step;
      const c = cylinder(dx, r * (y < top + 34 && y > top + 20 ? 1.35 : 1));
      const bay = off + (Math.floor((x - off) / step) + 0.5) * step;
      const gap = ogive(bay, top + 34, step / 2 - r, step * 0.55)(x + 0.5, y + 0.5);
      const shaft = c !== null && y > top;
      if (y >= 330 + near * 34 || !(shaft || (y <= top + 34 && gap < 0))) continue;
      v = v * (1 - 0.18 * near) - 0.0546 * near + (shaft ? c * 0.072 * near : 0) + (gap > -3 && gap < 0 ? 0.05 : 0);
    }
    for (const [bx, by] of moonbeams) {
      const half = 20 + (y - by) * 0.16;
      const q = Math.abs(x - bx - (y - by) * 0.42) / half;
      if (y > by && q < 1) v += 0.24 * (1 - q * q) * smooth(430, 120, y);
    }
    return v + 0.22 * smooth(300, 450, y) * (0.6 + 0.4 * fbm(x, y * 3, 60, 9));
  });
}

/** Arcada em ruínas a meia distância: colunas, arcos (alguns desabados) e estátuas */
export function ruinedArcade(w, h, colors) {
  const statue = distant('statue', [4], 1.36);
  const STEP = 164;
  const R = 15;
  const TOP = 122;
  const FLOOR = 470;
  const RISE = STEP * 0.52;
  const spring = TOP + RISE;
  return paint(w, h, colors, 0.5, (x, y) => {
    const n = Math.round((x - 30) / STEP);
    const bay = Math.floor((x - 30) / STEP);
    const cx = 30 + (bay + 0.5) * STEP;
    const gap = ogive(cx, spring, STEP / 2 - R, RISE)(x + 0.5, y + 0.5);
    const capital = y > spring - 14 && y < spring + 4;
    const c = cylinder(x + 0.5 - 30 - n * STEP, R + (capital ? 6 : 0));
    let v = null;
    if (y > spring - 14 && c !== null) v = 0.3 + c * 0.3 - (y % 26 === 0 && !capital ? 0.06 : 0) + (fbm(x, y, 12, n) - 0.5) * 0.12;
    else if (y <= spring && gap < 0) {
      const row = Math.floor(y / 13);
      const shift = (row % 2) * 11;
      const col = Math.floor((x + shift) / 24);
      const joint = y % 13 === 0 || (x + shift) % 24 === 0;
      // Arco desabado: some pedra por pedra em volta de um ponto
      const [sx, sy] = [(col + 0.5) * 24 - shift, (row + 0.5) * 13];
      const fallen = hash(bay, 4) < 0.35 && Math.hypot(sx - cx - 10, (sy - TOP + 6) * 0.8) + hash(col, row, 8) * 26 < 62;
      if (!fallen)
        v = 0.24 + (hash(col, row) - 0.5) * 0.08 - (joint ? 0.08 : 0) + (gap > -8 ? 0.1 + (gap > -1.4 ? 0.06 : 0) : 0) - 0.1 * smooth(TOP, 0, y);
    }
    if (v === null && hash(bay, 11) < 0.45) {
      const s = statue(x - cx, y - FLOOR);
      if (s >= 0) v = 0.1 + s * 0.42;
    }
    if (y > FLOOR) v = 0.2 + (y - FLOOR < 5 ? 0.1 : 0) - (y - FLOOR) * 0.001;
    return v === null ? null : v + 0.2 * smooth(330, 480, y);
  });
}

// ---------- Fortaleza enferrujada ----------
/** Brilho e calor de uma boca de fogo redonda em (cx, cy): soma em volta e o desenho dentro do vão (null fora dele) */
function hearth(x, y, cx, cy, r) {
  const d = Math.hypot(x - cx, (y - cy) * 1.15) / (r * 2.4);
  const halo = Math.exp(-d * d);
  const mouth = ogive(cx, cy, r, r)(x + 0.5, y + 0.5);
  if (y >= cy + 30 || mouth <= -7) return { halo, inside: null };
  if (mouth <= 0) return { halo, inside: [0.26 + mouth * 0.012, 0.5] };
  if ((x - cx + 600) % 12 < 2) return { halo, inside: [0.2, 0.5] }; // grelha
  return { halo, inside: [0.72 + 0.26 * smooth(-r, 30, y - cy) + (fbm(x, y, 9, 7) - 0.5) * 0.2, 1] };
}

/** Fundição enterrada: chaminés, passarelas, bocas de forno e corredeiras de metal derretido */
export function foundryHall(w, h, colors) {
  const deep = h - 70;
  const hearths = Array.from({ length: Math.ceil(w / 340) }, (_, i) => [180 + i * 340, deep - 92 + hash(i, 1, 41) * 22, 34 + hash(i, 2, 41) * 9]);
  const falls = Array.from({ length: Math.ceil(w / 380) }, (_, i) => [350 + i * 380 + hash(i, 3, 41) * 60, deep - 6 + hash(i, 4, 41) * 10]);
  return paint(w, h, colors, 0.75, (x, y) => {
    let v = 0.12 + 0.3 * smooth(deep - 310, deep + 30, y) + (fbm(x, y * 1.8, 80, 5) - 0.5) * 0.22;
    let heat = 0.15 + 0.55 * smooth(deep - 210, deep + 40, y);
    // Chaminés em duas distâncias
    for (let near = 1; near <= 2; near++) {
      const step = 120 + 70 * near;
      const off = 40 * (3 - near);
      const n = Math.round((x - off) / step);
      const top = 40 + hash(n, 3 - near) * 110;
      const c = cylinder(x + 0.5 - off - n * step, (9 + 7 * near) * (1 + smooth(top, deep + 30, y) * 0.35));
      if (y <= top || c === null) continue;
      v = v * 0.42 - 0.02 + c * 0.1 + ((y - top) % 38 < 4 ? 0.05 : 0);
      heat *= 0.8;
    }
    // Passarelas com escoras
    const tier = y % 88;
    if (y < deep - 90) {
      if (tier < 9) v = v * 0.55 + ((x + Math.floor(y / 88) * 7) % 22 < 2 ? 0.03 : 0);
      else if (tier < 44 && Math.abs(Math.abs(((x + Math.floor(y / 88) * 40) % 96) - 48) - (tier - 26) * 1.35) < 2) v *= 0.6;
    }
    const ground = deep + 12;
    for (const [cx, cy, r] of hearths) {
      if (Math.abs(x - cx) > r * 7) continue;
      const { halo, inside } = hearth(x, y, cx, cy, r);
      // Corpo do forno, com beiral, até o piso
      const body = Math.abs(x + 0.5 - cx) - r * 1.62;
      const eave = y - (cy - r * 1.7);
      if (y < ground && eave > 0 && body < (eave < 9 ? 6 : 0)) {
        v = 0.17 + (eave < 2 ? 0.12 : eave < 9 ? 0.05 : 0) - (y % 8 === 0 || (x + (((y / 8) | 0) % 2) * 9) % 18 === 0 ? 0.035 : 0) + (body > -3 ? 0.05 : 0);
        heat = 0.4;
      }
      v += 0.6 * halo;
      heat += 0.9 * halo;
      if (inside) [v, heat] = inside;
    }
    for (const [fx, end] of falls) {
      const d = Math.abs(x + 0.5 - fx - Math.sin(y * 0.05) * 1.2);
      if (y < end) {
        const glow = Math.exp(-((d / 16) ** 2));
        v += 0.34 * glow;
        heat += 0.8 * glow;
        if (d < 3) [v, heat] = [0.86 + (hash(x, y >> 2) - 0.5) * 0.16, 1];
      }
      const splash = Math.exp(-((Math.hypot((x - fx) / 3.4, y - end) / 14) ** 2));
      v += 0.62 * splash;
      heat += splash;
    }
    if (y >= ground) {
      // Piso de fundição: escuro, com as poças de metal e o clarão dos fornos por cima
      v = 0.2 + (y - ground < 3 ? 0.16 : 0) + (v - 0.4) * 0.45;
      heat = Math.min(heat, 0.8);
    }
    return [clamp(v + 0.16 * smooth(deep - 50, deep + 60, y), 0.02, 0.99), heat];
  });
}

/** Poço da prisão: galerias de celas sem fim em volta de um abismo, com a fornalha lá embaixo */
export function prisonWell(w, h, colors) {
  const TIER = 78;
  const CELL = 30;
  return paint(w, h, colors, 0.75, (x, y) => {
    let v = 0.13 + 0.36 * smooth(h * 0.2, h, y) + (fbm(x, y * 1.8, 80, 5) - 0.5) * 0.2;
    let heat = 0.08 + 0.75 * smooth(h * 0.35, h, y);
    const row = Math.floor(y / TIER);
    const ry = y % TIER;
    const bay = Math.floor(x / CELL);
    if (ry < 7) v = v * 0.6 + (ry < 1 ? 0.09 : 0) + (ry > 1 && ry < 5 && x % 10 < 1 ? 0.04 : 0);
    else if (ry > 24) {
      const gap = ogive(CELL / 2, 40, 9, 9)((x % CELL) + 0.5, ry + 0.5);
      if (gap > 0 && ry < 70) {
        const lit = hash(bay, row, 7) < 0.09;
        const bar = (x % CELL) % 5 === 2;
        [v, heat] = lit && !bar ? [0.6 + (hash(x >> 1, y >> 1, 3) - 0.5) * 0.2, 1] : [v * 0.4, heat * 0.7];
      } else if (gap > -2.4 && ry < 70) v += 0.05;
    } else if (ry < 20 && ry > 12 && x % 60 < 3) v *= 0.7;
    // Torres redondas entre as galerias
    for (let near = 1; near <= 2; near++) {
      const step = 150 + 110 * near;
      const off = near === 1 ? 90 : 210;
      const c = cylinder(x + 0.5 - off - Math.round((x - off) / step) * step, 12 + 14 * near);
      if (c === null) continue;
      const ring = (y + near * 30) % 62;
      const slit = ring > 24 && ring < 44 && Math.abs((x - off + step * 40) % step) < 2;
      v = v * 0.45 - 0.01 + c * 0.13 + (ring < 5 ? 0.05 : 0) + (slit ? 0.2 : 0);
      heat = slit ? 1 : heat * 0.85;
    }
    // Correntes compridas, com gaiolas
    const lane = Math.floor(x / 128);
    const cx = lane * 128 + 20 + hash(lane, 5) * 90;
    const end = 60 + hash(lane, 6) * (h - 160);
    if (y < end && Math.abs(x - cx) < ((y >> 2) % 2 ? 1 : 2)) v *= 0.45;
    const [gx, gy] = [Math.abs(x + 0.5 - cx), y - end];
    if (gy >= 0 && gy < 24 && gx < 8 * Math.min(1, 0.3 + gy / 8) && (gy > 21 || gy < 2 || Math.round(gx) % 4 === 0)) v *= 0.35;
    return [v, heat];
  });
}

/** Andares de arcos redondos a meia distância, com grades, colares de ferro e um guarda-corpo; \`tier\` = altura do andar */
export function ironArcade(w, h, colors, tier = 214) {
  const STEP = 176;
  const R = 13;
  const half = STEP / 2 - R;
  return paint(w, h, colors, 0.5, (x, y) => {
    const level = Math.floor(y / tier);
    const ry = y - level * tier;
    const shift = (level % 2) * 60;
    const n = Math.round((x - 30 - shift) / STEP);
    const bay = Math.floor((x - 30 - shift) / STEP);
    const cx = 30 + shift + (bay + 0.5) * STEP;
    const spring = 30 + half * 0.98;
    const gap = ogive(cx, spring, half, half * 0.98)(x + 0.5, ry + 0.5);
    const floor = tier - 18;
    let v = null;
    let heat = 0.7 * smooth(h * 0.45, h, y);
    const capital = ry > spring - 12 && ry < spring + 4;
    const c = cylinder(x + 0.5 - 30 - shift - n * STEP, R + (capital ? 6 : 0));
    if (ry >= floor) {
      // Viga da passarela, com escada de rebites
      v = 0.2 + (ry - floor < 3 ? 0.12 : 0) + (ry - floor > 5 && ry - floor < 8 && x % 12 < 2 ? 0.06 : 0) - (ry - floor > 14 ? 0.08 : 0);
    } else if (ry > spring - 12 && c !== null) {
      v = 0.28 + c * 0.3 + (fbm(x, y, 12, n) - 0.5) * 0.12;
      if (ry % 70 < 8) [v, heat] = [v + 0.06, Math.max(heat, 0.3)];
    } else if (ry <= spring && gap < 0) {
      const course = Math.floor(ry / 11);
      const off = (course % 2) * 10;
      const joint = ry % 11 === 0 || (x + off) % 20 === 0;
      v = 0.22 + (hash(Math.floor((x + off) / 20), course + level * 40) - 0.5) * 0.08 - (joint ? 0.07 : 0) + (gap > -8 ? 0.1 + (gap > -1.4 ? 0.06 : 0) : 0);
    } else if (hash(bay, level, 9) < 0.45 && gap > 0) {
      if (Math.abs(((x - cx + 400) % 18) - 9) < 0.8 || Math.abs(ry - spring - 30) < 1.4) v = 0.2; // grade
    } else if (ry > floor - 26 && (Math.abs(ry - floor + 25) < 1.2 || (x - 30) % 16 < 1.4)) v = 0.24; // guarda-corpo
    return v === null ? null : [v + 0.18 * smooth(h * 0.5, h, y), heat];
  });
}

/** Estrutura da fundição a meia distância: pilares treliçados, trilhos com panelas e altos-fornos com a boca acesa */
export function foundryWorks(w, h, colors) {
  const STEP = 248;
  const TIER = 176;
  const base = h - 70;
  const pot = distant('crucible', [], 1.1);
  /** Alto-forno no vão `bay`: [centro, topo], ou null */
  const tower = (bay) => (hash(bay, 7, 3) < 0.5 ? [40 + (bay + 0.5) * STEP, h * 0.26 + hash(bay, 8, 3) * 90] : null);
  return paint(w, h, colors, 0.5, (x, y) => {
    const bay = Math.floor((x - 40) / STEP);
    const dx = x + 0.5 - 40 - Math.round((x - 40) / STEP) * STEP;
    let v = null;
    let heat = 0.75 * smooth(h * 0.4, h, y);
    const furnace = tower(bay);
    if (furnace) {
      const [cx, top] = furnace;
      const half = 46 + 20 * smooth(top + 60, base, y);
      const c = y > top ? cylinder(x + 0.5 - cx, half) : null;
      const mouth = ogive(cx, base - 34, 22, 22)(x + 0.5, y + 0.5);
      const near = Math.exp(-((Math.hypot(x - cx, y - base + 30) / 70) ** 2));
      if (c !== null) {
        v = 0.2 + c * 0.26 + ((y - top) % 46 < 7 ? 0.07 : 0) - ((y - top) % 9 === 0 ? 0.03 : 0) + near * 0.24;
        heat = Math.max(heat, near);
        if (mouth > 0 && y < base) [v, heat] = [0.78 + 0.2 * smooth(base - 56, base, y) + (fbm(x, y, 8, 7) - 0.5) * 0.2, 1];
        else if (mouth > -5 && y < base) v += 0.12;
      }
    }
    const u = Math.abs(dx);
    if (u < 14) {
      // Pilar de treliça: duas mesas ligadas por diagonais
      const lattice = Math.min(Math.abs(((y + dx + 400) % 34) - 17), Math.abs(((y - dx + 400) % 34) - 17));
      if (u > 9.5) v = 0.3 - (dx > 0 ? 0.08 : 0);
      else if (lattice < 1.8) v = 0.22;
    }
    const ry = y % TIER;
    if (ry < 13) v = 0.24 + (ry < 2 ? 0.12 : ry > 10 ? 0.05 : 0) + (ry > 4 && ry < 7 && x % 11 < 2 ? 0.07 : 0);
    else if (hash(bay, Math.floor(y / TIER), 5) < 0.4) {
      // Panela no trilho
      const cx = Math.round(40 + (bay + 0.3 + 0.4 * hash(bay, Math.floor(y / TIER), 6)) * STEP);
      const s = pot(x - cx, ry - 104);
      if (s >= 0) v = 0.12 + s * 0.3;
      else if (ry < 62 && Math.abs(x - cx) < ((ry >> 2) % 2 ? 1 : 2)) v = 0.2;
    }
    if (y > base) v = 0.2 + (y - base < 4 ? 0.12 : 0);
    return v === null ? null : [v + 0.16 * smooth(h * 0.5, h, y), heat];
  });
}
