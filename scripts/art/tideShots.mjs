// Projéteis das magias do Ato 2, na linha "Água viva" escolhida pelo usuário: Mk I água clara e translúcida; Mk II água
// acesa, com plâncton e uma forma a mais; Mk III a forma máxima do tema de cada magia, com cor própria.
// Mesmo formato de shots.mjs. Agulha, lasca, granizo e arpão são das magias instantâneas: voam do cano ao alvo.
import { mat, mixLab } from './develop.mjs';
import { beam, disc, energy, glass, HEAT, hoop, over, plot, solid, TAU, wobble } from './glow.mjs';
import { rotM } from './sculpt.mjs';

const { cos, sin, abs, max, min, hypot, atan2, PI } = Math;
const range = (n) => Array.from({ length: n }, (_, i) => i);

const WATER = { core: 0x46b8c4, edge: 0xdcfffa, fill: 0.62 };
const LIT = { core: 0x16c0ae, edge: 0xf0fffb, fill: 0.78 };
const ICE = { core: 0x5cacec, edge: 0xf0fbff, fill: 0.78 };
const ICE_LIT = { core: 0x3cb4ff, edge: 0xffffff, fill: 0.9 };
const PLANKTON = 0xd2ff9a;
const MATS = {
  coral: mat(0xe0705a, { spec: 0.5, gloss: 10, bias: 0.08 }),
  brasa: mat(0xffd0a0, { glow: true }),
  tinta: mat(0x7a58b8, { spec: 0.6, gloss: 12, bias: 0.05 }),
  lula: mat(0x9a62e8, { spec: 0.7, gloss: 12, bias: 0.06 }),
  ventosa: mat(0xd8b8ff, { spec: 0.4, bias: 0.05 }),
  faixa: mat(0x7ff0e0, { glow: true }),
  rosa: mat(0xff8ae0, { glow: true }),
  lua: mat(0x3ac4b4, { spec: 0.6, gloss: 10, bias: 0.06 }),
};
/** Pontos soltos de 1 px: [x, y, cor] a partir do centro */
const dots = (size, list) =>
  plot(size, size, (x, y) => {
    for (const [dx, dy, c, r = 0.6] of list) if (max(abs(x - size / 2 - dx), abs(y - size / 2 - dy)) < r) return [c, 1];
    return null;
  });
/** (u, v) do tiro → (x, y) da tela */
const turned = (ang, [u, v]) => {
  const a = (ang * PI) / 180;
  return [u * cos(a) - v * sin(a), u * sin(a) + v * cos(a)];
};

// ---------- instantâneas ----------
/** Agulhas: uma de água → duas acesas → cardume de coral em brasa */
function needle(ang, f, t) {
  if (t < 2) {
    const size = 26;
    const one = (x, y, k) => (m) => m.part('a', { k: 0.6 }, (g) => g.cone([x - 7 * k, y, 0], [x + 1, y, 0], 0.4, 1.5 * k).cone([x + 1, y, 0], [x + 8.5 * k, y, 0], 1.5 * k, 0.2));
    if (!t) return glass(size, ang, WATER, one(0, 0, 1));
    const pair = over(glass(size, ang, LIT, one(1.6, -1.8, 1)), glass(size, ang, LIT, one(-1.6, 2.2, 0.8)));
    return over(pair, dots(size, [[2, -1.8], [-2, 2.2]].map((p) => [...turned(ang, p), PLANKTON])));
  }
  const size = 38;
  const heat = energy(size, ang, HEAT.coral, (u, v) =>
    max(...[[-5, 0], [5, 0], [0, 5]].map(([y, x]) => beam(u, v, [x + 4, y], [x - 9 - sin(f * 2 + y) * 2, y * 0.5], 2.6, 0.4) * 0.72)),
  );
  const shoal = solid(size, ang, MATS, (m) => {
    for (const [y, x] of [[-5, 0], [5, 0], [0, 5]]) {
      m.part('coral', { k: 0.4 }, (g) => g.cone([x - 5, y * 0.8, 0], [x + 4, y, 0], 0.6, 1.6).cone([x - 1, y, 0], [x - 3, y - 2.2, 0.4], 0.6, 0.3));
      m.part('brasa', {}, (g) => g.cone([x + 4, y, 0], [x + 9, y, 0], 1.5, 0.3));
    }
  });
  return over(heat, shoal);
}

/** Leque de Gelo: lasca → lasca acompanhada → floco de neve girando */
function shard(ang, f, t) {
  if (t < 2) {
    const size = 28;
    const kite = (x, y, k) => (m) =>
      m.part('a', {}, (g) => g.pol([[x - 6 * k, y], [x - 0.5 * k, y - 3.1 * k], [x + 8.5 * k, y], [x - 0.5 * k, y + 3.1 * k]], 1.5 * k, 0.2, 0, false, 1.4));
    const main = glass(size, ang, t ? ICE_LIT : ICE, kite(t ? 1.6 : 0, 0, t ? 1.1 : 1));
    const ridge = energy(size, ang, [[0.4, 0xffffff, 0.9]], (u, v) => (u > -4 && u < 8 ? 1 - abs(v + 0.3) / 0.8 : 0) * 0.8);
    if (!t) return over(main, ridge);
    return over(glass(size, ang, ICE_LIT, kite(-7, f % 2 ? 4.4 : -4.4, 0.5)), main, ridge);
  }
  const size = 34;
  const spin = (f / 6) * (PI / 3);
  return plot(size, size, (x, y) => {
    const [dx, dy] = [x - size / 2, y - size / 2];
    const d = hypot(dx, dy);
    if (d > 13.5) return null;
    // Um sexto da volta, dobrado ao meio
    let a = (((atan2(dy, dx) - spin) % (PI / 3)) + PI / 3) % (PI / 3);
    if (a > PI / 6) a = PI / 3 - a;
    const [u, v] = [d * cos(a), d * sin(a)];
    let q = abs(v) / 1.05;
    for (const at of [5, 8.6]) {
      const [bu, bv] = [u - at, v];
      const along = bu * 0.5 + bv * 0.866;
      if (along > 0 && along < 4.4 - (at - 5) * 0.5) q = min(q, abs(bv * 0.5 - bu * 0.866) / 0.85);
    }
    if (d < 3.4) return [d < 1.6 ? 0xffffff : 0x9adcff, 1];
    if (q < 1 && u < 12.6) return [d > 10.5 ? 0xffffff : q < 0.62 ? 0xe4f8ff : 0x8ad0f8, 1];
    return q < 1.9 && u < 11 ? [0x3a86d8, 0.75] : null;
  });
}

/** Granizo: pedra de gelo → com anel de água → estrela de espinhos */
function hail(ang, f, t) {
  const size = [18, 24, 36][t];
  const turn = f * 22.5;
  const look = t === 2 ? ICE_LIT : ICE;
  const stone = glass(size, turn, look, (m) => {
    m.part('a', { bump: [0.3, 0.6] }, (g) => g.ball([0, 0, 0], t === 2 ? 5 : 4.3));
    if (t < 2) return;
    for (const k of range(8)) {
      const a = (k * PI) / 4;
      m.part('a', {}, (g) => g.cone([cos(a) * 4, sin(a) * 4, 1], [cos(a) * (k % 2 ? 9.6 : 12), sin(a) * (k % 2 ? 9.6 : 12), k % 2 ? 3 : 0], 1.9, 0.2));
    }
    for (const [x, y] of [[-1.6, 1.2], [2, -1]]) m.part('a', {}, (g) => g.cone([x, y, 3.6], [x * 2, y * 2, 8], 1.5, 0.2));
  });
  const crack = energy(size, turn, [[0.4, 0xffffff, 0.85]], (u, v) => (hypot(u, v) < 3.6 ? 1 - min(abs(v - u * 0.5 + 0.6), abs(u + v * 0.4 - 1) + (v > 0 ? 9 : 0)) / 0.7 : 0));
  if (t !== 1) return over(stone, crack);
  const ring = (front) => energy(size, -20, HEAT.tide, (u, v) => (v > 0 === front ? hoop(u, v, 8.6, 2.2 + sin((f / 4) * PI) * 0.8, 1) * (front ? 0.9 : 0.5) : 0));
  return over(ring(false), stone, crack, ring(true));
}

/** Arpão: de água → tridente aceso → arpão de luz com a maré em hélice */
function harpoon(ang, f, t) {
  const size = t === 2 ? 64 : 52;
  const head = (m, x, y, k) => m.part('a', { k: 0.5 }, (g) => g.pol([[x - 3 * k, y - 4.6 * k], [x + 9 * k, y], [x - 3 * k, y + 4.6 * k], [x, y]], 1.4 * k, 0.25, 0, false, 1.2));
  if (t < 2) {
    const look = t ? LIT : WATER;
    const spear = glass(size, ang, look, (m) => {
      m.part('a', { k: 0.6 }, (g) => g.cone([-18, 0, 0], [10, 0, 0], 0.9, 1.5));
      if (t) for (const s of [-1, 1]) m.part('a', { k: 0.6 }, (g) => g.cone([6, 0, 0], [9, s * 5.2, 0], 1.1, 1.1).cone([9, s * 5.2, 0], [18, s * 5.8, 0], 1.3, 0.2));
      head(m, 12, 0, t ? 0.9 : 1);
    });
    const beads = range(5).map((k) => [-14 + k * 5, sin(k * 1.9 + f * 1.4) * 0.8]);
    return over(spear, dots(size, beads.map((p, k) => [...turned(ang, p), t && k % 2 ? PLANKTON : 0xffffff])));
  }
  const light = energy(size, ang, HEAT.tide, (u, v) => max(beam(u, v, [-22, 0], [16, 0], 2.6, 3) * 1.15, u > 10 ? disc(u - 16, v, 9) * 0.35 : 0));
  const helix = (front) =>
    energy(size, ang, HEAT.tide, (u, v) => {
      if (u < -22 || u > 13) return 0;
      let q = 0;
      for (const ph of [0, PI]) {
        const a = u * 0.42 - f * (PI / 2) * 1 + ph;
        if (cos(a) > 0 === front) q = max(q, 1 - abs(v - sin(a) * 5.2) / 1.15);
      }
      return q * (front ? 0.85 : 0.42) * min(1, (u + 23) / 8);
    });
  const point = glass(size, ang, { ...LIT, core: 0x7ff0e0, fill: 0.95 }, (m) => {
    head(m, 16, 0, 1.35);
    for (const s of [-1, 1]) m.part('a', {}, (g) => g.cone([13, s * 5, 0], [7, s * 8.6, 0], 1.2, 0.2));
  });
  return over(helix(false), light, helix(true), point);
}

// ---------- as que voam ----------
/** Bolha: simples → bolha dentro da bolha com gotas em órbita → olho do abismo preso dentro, que pisca */
function bubble(_, f, t) {
  const size = [20, 24, 32][t];
  const s = sin((f / 4) * TAU) * 0.45;
  const r = [6.6, 7, 11][t];
  const shell = (rx, ry, look) => glass(size, 0, look, (m) => m.part('a', {}, (g) => g.ball([0, 0, 0], [rx + s, ry - s, rx])));
  if (!t) {
    const small = dots(size, [[2, 2.4, 0xe8fffa, 1.1], [-2, 1.4, 0xc8fff4], [1.2, -1.6 - s, 0xc8fff4]]);
    return over(shell(r, r, { ...WATER, fill: 0.2 }), small);
  }
  if (t === 1) {
    const a = (f / 4) * (TAU / 3);
    const orbit = dots(size, range(3).map((k) => [cos(a + (k * TAU) / 3) * 10, sin(a + (k * TAU) / 3) * 10, k ? 0x7ff0e0 : PLANKTON]));
    const inner = glass(size, 0, { core: 0xa8f070, edge: 0xffffff, fill: 0.55 }, (m) => m.part('a', {}, (g) => g.ball([0.6 + s, 0.8, 0], 3)));
    return over(shell(r, r, { ...LIT, fill: 0.3 }), inner, orbit);
  }
  const open = f % 12 === 10 ? 0.08 : f % 12 === 9 || f % 12 === 11 ? 0.55 : 1;
  const look = [sin((f / 12) * TAU) * 1.3, 0];
  const eye = plot(size, size, (x, y) => {
    const [dx, dy] = [x - size / 2, y - size / 2];
    const lid = hypot(dx / 8, dy / (5 * open + 0.6));
    if (lid > 1) return null;
    if (open < 0.2) return [0x16341c, 1];
    const [ix, iy] = [dx - look[0], dy - look[1]];
    const d = hypot(ix, iy);
    if (abs(ix) < 0.8 + max(0, 1.4 - abs(iy) * 0.5) * 0.3 && abs(iy) < 3.4) return [0x06100a, 1];
    if (d < 4) return [hypot(ix + 1.6, iy + 1.7) < 1 ? 0xffffff : d > 3.2 ? 0x1e6a26 : (atan2(iy, ix) * 4 + 9) % 1.6 < 0.7 ? 0xb8ff7a : 0x5ad84a, 1];
    return [lid > 0.86 ? 0x8aa890 : dy < -1.4 ? 0xb8ccb4 : 0xf2fff0, 1];
  });
  const spores = dots(size, [[-7.5, -6, 0x8aff6a], [7, 5.6, 0x8aff6a], [-5.4, 7.4, 0xc8ffa8], [6.4, -7.2, 0xc8ffa8]].map(([x, y, c], k) => [x + sin(f * 0.6 + k * 2), y + cos(f * 0.5 + k), c]));
  return over(shell(r + 1, r + 1, { core: 0x0a3a2a, edge: 0xc8ffb0, fill: 0.62 }), eye, spores);
}

/** Torpedo de Tinta: siba → lula listrada → lula violeta de olhos acesos, na nuvem de tinta */
function ink(ang, f, t) {
  const size = [40, 44, 56][t];
  const k = [0.9, 1, 1.35][t];
  const skin = t === 2 ? 'lula' : 'tinta';
  const cloud = energy(size, ang, [[0.3, 0x3a2464, 0.75], [0.12, 0x24153f, 0.6]], (u, v) => {
    const near = max(disc(u + 11 * k, v, 9 * k), disc(u + 5 * k, v, 6 * k));
    return near ? near * 0.75 + 0.36 * wobble(u * 0.3 + f * 0.9, v * 0.34, f * 0.3) : 0;
  });
  const squid = solid(size, ang, MATS, (m) => {
    m.part(skin, { k: 1.4 }, (g) => g.cone([-1 * k, 0, 0], [9 * k, 0, 0], 3.5 * k, 1.5 * k).ball([-3 * k, 0, 0], [2.8 * k, 2.9 * k, 2.8 * k]));
    // barbatana em seta na ponta
    m.part(skin, {}, (g) => g.pol([[4 * k, 0], [6.6 * k, -5.2 * k], [12.4 * k, 0], [6.6 * k, 5.2 * k]], 0.8, 0.3));
    const arms = t ? 6 : 4;
    for (const i of range(arms)) {
      const y0 = (i / (arms - 1) - 0.5) * 4.4 * k;
      const pts = range(5).map((n) => [(-4.6 - n * 2.6) * k, y0 * (1 + n * 0.12) + sin(f * (PI / 2) + n * 1.1 + i * 0.9) * n * 0.55 * k, i % 2 ? 1 : -1]);
      m.part(i % 2 ? 'ventosa' : skin, { k: 0.5 }, (g) => pts.slice(1).forEach((p, n) => g.cone(pts[n], p, (1.15 - n * 0.2) * k, (0.95 - n * 0.2) * k)));
    }
    if (t) for (const x of [0.4, 3.4, 6]) m.part(t === 2 ? 'rosa' : 'faixa', {}, (g) => g.ring([x * k, 0, 0], [1, 0, 0], (3.45 - x * 0.24) * k, 0.42));
    const eye = t === 2 ? 0xffb0f0 : t ? 0xd2ff9a : 0xe8d8ff;
    m.spot([-3 * k, -0.4 * k, 5 * k], eye, { w: t === 2 ? 2 : 1, h: t === 2 ? 2 : 1 });
    if (t < 2) m.spot([-3 * k - 1, -0.4 * k, 5 * k], 0x120a1e, { glow: false });
  });
  return over(cloud, squid);
}

/** Orbe Bioluminescente: gota acesa → flor de água → sol do abismo, com anel e duas luas */
function orb(_, f, t) {
  const size = [24, 28, 40][t];
  const turn = (f / 8) * TAU;
  if (t < 2) {
    const petals = t
      ? glass(size, (f / 8) * 90, { ...LIT, fill: 0.5 }, (m) => {
          for (const k of range(4)) {
            m.push(rotM(0, 0, k * 90 + 45));
            m.part('a', {}, (g) => g.pol([[3, 0], [6.4, -2.7], [11.6, 0], [6.4, 2.7]], 0.9, 0.2));
            m.pop();
          }
        })
      : null;
    const drop = glass(size, 0, t ? LIT : WATER, (m) => m.part('a', { bump: [0.4, 0.3 + 0.02 * f] }, (g) => g.ball([0, 0, 0], 5.6)));
    const core = energy(size, 0, HEAT.tide, (x, y) => disc(x - cos(turn) * 0.7, y - sin(turn) * 0.7, 4.2 + 0.4 * sin(turn * 2)) * 1.3);
    const halo = energy(size, 0, HEAT.tide, (x, y) => max(0, 0.26 - (hypot(x, y) - 5) * 0.045));
    return over(halo, ...(petals ? [petals] : []), drop, core, dots(size, [[-2.6, -3, 0xffffff]]));
  }
  const corona = energy(size, 0, HEAT.tide, (x, y) => {
    const d = hypot(x, y);
    const a = atan2(y, x);
    return 0.74 - (d - 6) * (0.13 + 0.05 * sin(a * 7 + turn)) + 0.1 * wobble(x * 0.4 + f * 0.4, y * 0.4, f * 0.3);
  });
  const sun = energy(size, 0, HEAT.gold, (x, y) => {
    const d = hypot(x, y);
    if (d > 6.6) return 0;
    const z = Math.sqrt(6.6 * 6.6 - d * d);
    return 0.5 + 0.34 * (z / 6.6) + 0.3 * wobble((x * cos(turn) - z * sin(turn)) * 0.36, y * 0.36, (x * sin(turn) + z * cos(turn)) * 0.36);
  });
  const ring = (front) => energy(size, -16, HEAT.gold, (u, v) => (v > 0 === front ? hoop(u, v, 15.4, 4.2, 1.05) * (front ? 0.8 : 0.5) : 0));
  const moons = (front) => {
    const list = [turn, turn + PI].filter((a) => sin(a) > 0 === front);
    if (!list.length) return null;
    return solid(size, 0, MATS, (m) => {
      for (const a of list) {
        const [x, y] = turned(-16, [cos(a) * 15.4, sin(a) * 4.2]);
        m.part('lua', {}, (g) => g.ball([x, y, 0], 2.1));
      }
    });
  };
  return over(...[corona, ring(false), moons(false), sun, ring(true), moons(true)].filter(Boolean));
}

/** Vórtice: redemoinho → com cinco braços, gotas e olho aceso → voragem com boca de dentes */
function vortex(_, f, t) {
  const size = [44, 48, 56][t];
  const R = [14, 15, 18.5][t];
  const arms = [3, 5, 4][t];
  const turn = (f / 8) * (TAU / arms);
  const maw = t === 2 ? 7.2 : 0;
  const disk = plot(size, size, (x, y) => {
    const [dx, dy] = [x - size / 2, y - size / 2];
    const d = hypot(dx, dy);
    const a = atan2(dy, dx);
    const edge = R + sin(a * arms + turn * arms * 2) * 1.1 + wobble(cos(a) * 2, sin(a) * 2, f * 0.4) * 0.9;
    if (d > edge) return null;
    if (d < maw) {
      // Boca: dentes em roda, girando ao contrário
      const tooth = abs((((a - turn * 0.6) / TAU) * 11 + 22) % 1 - 0.5) * 2;
      return d > maw - 3.4 * (1 - tooth) ? [tooth < 0.28 ? 0xffffff : 0xd8d0b8, 1] : [d < 3 ? 0x030506 : 0x3a1220, 1];
    }
    const q = (d - maw) / (R - maw);
    const s = (((a - turn + q * 2.7) / TAU) * arms + arms * 4) % 1; // braços em espiral
    const crest = abs(s - 0.5) * 2;
    if (crest > 0.8 - q * 0.08) return [q > 0.45 || t === 2 ? 0xf4fffc : 0xc8fff4, 1];
    if (crest > 0.56) return [t ? 0x7ff0e0 : 0x8aeee0, 0.95];
    const deep = t === 2 ? 0x0c3440 : t ? 0x127a7a : 0x2a8a98;
    return [mixLab(deep, t === 2 ? 0x1e7a80 : 0x46c4b8, Math.round((1 - q) * 3 + crest * 2) / 5), t === 2 ? 1 : 0.78];
  });
  const eye = t === 2 ? null : energy(size, 0, HEAT.tide, (x, y) => disc(x, y, t ? 5.4 : 4) * 1.2);
  const spray = dots(
    size,
    range(t ? 10 : 5).map((k) => {
      const a = (k * TAU) / (t ? 10 : 5) + turn * 1.6 + k * 0.4;
      const d = R + 1.6 + ((k * 7) % 3);
      return [cos(a) * d, sin(a) * d, t && k % 3 === 0 ? PLANKTON : 0xc8fff4, k % 2 ? 0.6 : 1.1];
    }),
  );
  return over(disk, ...(eye ? [eye] : []), spray);
}

const spec = {
  needle: [needle, [['aim', 1], ['aim', 1], ['aim', 3]], 18],
  shard: [shard, [['aim', 1], ['aim', 2], ['still', 6]], 18],
  hail: [hail, [['still', 4], ['still', 4], ['still', 4]], 20],
  harpoon: [harpoon, [['aim', 2], ['aim', 2], ['aim', 4]], 18],
  bubble: [bubble, [['still', 4], ['still', 4], ['still', 12]], 9],
  ink: [ink, [['aim', 4], ['aim', 4], ['aim', 4]], 12],
  orb: [orb, [['still', 8], ['still', 8], ['still', 8]], 14],
  vortex: [vortex, [['still', 8], ['still', 8], ['still', 8]], 16],
};
export const TIDE_SHOTS = Object.fromEntries(
  Object.entries(spec).flatMap(([key, [draw, forms, fps]]) =>
    forms.map(([turns, frames], t) => [`${key}${t ? `-mk${t + 1}` : ''}`, { turns, frames, fps, draw: (ang, f) => draw(ang, f, t) }]),
  ),
);
