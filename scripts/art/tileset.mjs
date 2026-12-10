// Tileset da dungeon "Fortaleza enferrujada", tiles de 32 px no estilo B (volume "realista sujo"):
// pedra lavrada em blocos grandes com cinta de ferro forjado (versão 3 da comparação) e o desgaste
// da versão 2 (ferrugem escorrendo, fuligem, cantos lascados, madeira podre). Escolha do usuário, 2026-12-04.
// Cada pixel tem altura + material; a cor vem da normal (gradiente da altura) em 5 tons por material.
// A ordem de TILES define o índice no Tiled (gid = posição + 1) e precisa bater com src/data/tiles.ts.
import { png } from '../lib/png.mjs';
import { mix, ramp } from './volume.mjs';

export const T = 32;

// ---------- utilidades ----------
const hash = (x, y, s = 0) => {
  let n = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const mod = (n, m) => ((n % m) + m) % m;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (t) => t * t * (3 - 2 * t);
/** Ruído suave que repete a cada 32 px (células de `cell` px) */
function vnoise(x, y, cell, seed) {
  const n = T / cell;
  const gx = x / cell;
  const gy = y / cell;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = smooth(gx - x0);
  const fy = smooth(gy - y0);
  const v = (i, j) => hash(mod(i, n), mod(j, n), seed);
  const a = v(x0, y0) * (1 - fx) + v(x0 + 1, y0) * fx;
  const b = v(x0, y0 + 1) * (1 - fx) + v(x0 + 1, y0 + 1) * fx;
  return a * (1 - fy) + b * fy;
}
/** Tijolos bw×bh com meia peça de deslocamento por linha; d = distância até a argamassa */
function bricks(x, y, bw, bh, shift = 0) {
  const yy = mod(y, T);
  const row = Math.floor(yy / bh);
  const xx = mod(x + (row % 2 ? bw / 2 : 0) + shift, T);
  const ix = xx % bw;
  const iy = yy % bh;
  return { bx: Math.floor(xx / bw), by: row, ix, iy, d: Math.min(ix, bw - ix, iy, bh - iy) };
}
/** Domo (rebite, gota): altura extra no raio r em volta de (cx, cy) */
const dome = (x, y, cx, cy, r) => {
  const q = ((x - cx) ** 2 + (y - cy) ** 2) / (r * r);
  return q < 1 ? Math.sqrt(1 - q) * r : 0;
};
/** Cilindro deitado: perfil de altura entre y0 e y1 */
const cylH = (y, y0, y1, hmax) => {
  const t = ((y - y0) / (y1 - y0)) * 2 - 1;
  return Math.abs(t) > 1 ? -1 : Math.sqrt(1 - t * t) * hmax;
};

const LIGHT = (() => {
  const v = [-0.5, -0.75, 0.45];
  const n = Math.hypot(...v);
  return v.map((x) => x / n);
})();
const FLAT = LIGHT[2];

/**
 * Tile sombreado. `fn(x, y)` → null (transparente) | { h, m, tint?, c? } e pode ser chamado fora de 0..31
 * (tiles que repetem usam `mod` por dentro). `open`: fora do tile = vazio (objetos soltos).
 */
function shadeTile(fn, mats, { open = false, grit = 0.13, slope = 0.55 } = {}) {
  const at = (x, y) => (open && (x < 0 || y < 0 || x >= T || y >= T) ? null : fn(x, y));
  const out = [];
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const p = at(x, y);
      if (!p) {
        out.push(null);
        continue;
      }
      if (p.c !== undefined) {
        out.push(p.c);
        continue;
      }
      const hh = (q) => (q && q.c === undefined ? q.h : p.h - 3);
      const dx = hh(at(x + 1, y)) - hh(at(x - 1, y));
      const dy = hh(at(x, y + 1)) - hh(at(x, y - 1));
      const nx = -dx * slope;
      const ny = -dy * slope;
      const len = Math.hypot(nx, ny, 1);
      const i = (nx * LIGHT[0] + ny * LIGHT[1] + LIGHT[2]) / len;
      // Plano = tom 2; inclinado para a luz clareia; fundo (h baixo) escurece um pouco (oclusão)
      let v = 0.5 + (i - FLAT) * 1.5 + Math.min(0, p.h - 1) * 0.06 + (p.lift ?? 0);
      const r = hash(x, y, 991);
      if (r < grit) v -= 0.2;
      else if (r > 1 - grit * 0.35) v += 0.2;
      const tones = mats[p.m];
      if (!tones) throw new Error(`material ${p.m}`);
      let col = tones[clamp(Math.floor(v * 5), 0, 4)];
      if (p.tint) col = mix(col, p.tint[0], p.tint[1]);
      out.push(col);
    }
  return out;
}

// ---------- materiais ----------
function materials(over = {}) {
  const base = {
    brick: 0x7a3e2a, mortar: 0x2a1812, iron: 0x5a4234, rivet: 0xa07a50, copper: 0xa06a36, steel: 0x5a5e68,
    panel: 0x2e201a, panelDark: 0x1c130f, wood: 0x5e3c22, bone: 0xc8bea2, blood: 0x8a1420, voidc: 0x0d0808,
    stone: 0x5e3a2c, rust: 0x7a3a1a, spike: 0x7e7468, ...over,
  };
  return Object.fromEntries(Object.entries(base).map(([k, c]) => [k, ramp(c, { spread: k === 'voidc' ? 0.3 : 1 })]));
}

// ---------- peças comuns (decoração e mecânicas) ----------
function common(V) {
  const M = V.mats;
  const bg = V.bg;
  const grate = shadeTile((x, y) => {
    const fy = y <= 3 ? cylH(y, -0.5, 3.5, 2.5) : y >= 27 && y <= 30 ? cylH(y, 26.5, 30.5, 2.5) : -1;
    if (fy >= 0) {
      const rv = dome(x, y, mod(x, 8) === 0 ? x : -9, y <= 3 ? 1.5 : 28.5, 1.4);
      return rv > 0 ? { h: 3 + rv, m: 'rivet' } : { h: 2 + fy, m: 'iron', tint: V.rustTint };
    }
    const b = mod(x, 8);
    if (b >= 2 && b <= 5) return { h: 1 + cylH(b, 1.5, 5.5, 2.5), m: 'iron', tint: V.rustTint };
    return null;
  }, M, { open: true });

  const spikes = shadeTile((x, y) => {
    if (y >= 26) return { h: 1 + cylH(y, 25.5, 31.5, 2.5), m: 'iron', tint: V.rustTint };
    const k = mod(x, 8);
    const tipY = 6 + ((x >> 3) % 2) * 3;
    const half = ((y - tipY) / (26 - tipY)) * 3.6;
    const off = Math.abs(k + 0.5 - 4);
    if (y < tipY || off > half) return null;
    const bloody = y < tipY + 5 && hash(x >> 3, y, 4) < 0.85;
    return { h: (1 - off / (half + 0.01)) * 3, m: bloody ? 'blood' : 'spike' };
  }, M, { open: true, slope: 0.9 });

  const skullFn = (ox, oy) => (x, y) => {
    const cx = 16 + ox;
    const cy = oy;
    const q = ((x - cx) / 6.5) ** 2 + ((y - cy) / 5.5) ** 2;
    const jaw = ((x - cx) / 4.2) ** 2 + ((y - cy - 5.5) / 2.6) ** 2;
    if (q > 1 && jaw > 1) return null;
    // órbitas e nariz
    const eye = Math.min(((x - cx + 2.6) ** 2 + (y - cy - 0.6) ** 2) / 3.2, ((x - cx - 2.6) ** 2 + (y - cy - 0.6) ** 2) / 3.2);
    if (eye < 1) return { h: 0, m: 'voidc' };
    if (Math.abs(x - cx) < 0.8 && y - cy >= 2.5 && y - cy <= 3.6) return { h: 0, m: 'voidc' };
    if (q > 1 && jaw <= 1 && (y - cy) >= 5 && mod(x, 2) === 0) return { h: 1, m: 'bone', tint: [0x000000, 0.45] };
    return { h: q <= 1 ? Math.sqrt(1 - q) * 4 + 1 : Math.sqrt(1 - jaw) * 2 + 1, m: 'bone' };
  };
  const skull = shadeTile(skullFn(0, 22), M, { open: true });

  const alcove = shadeTile((x, y) => {
    const arch = (r) => x >= 15.5 - r && x <= 15.5 + r && y >= 4 && (y >= 14 || (x - 15.5) ** 2 + (y - 14) ** 2 <= r * r);
    if (arch(9.5)) {
      const s = skullFn(0, 23)(x, y);
      if (s) return s;
      return { h: -3 + (y > 28 ? 1 : 0), m: 'voidc' };
    }
    if (arch(11.5)) {
      const st = bricks(Math.round(Math.atan2(y - 14, x - 15.5) * 9), y, 6, 32);
      return { h: 3 - (st.ix === 0 ? 1.5 : 0), m: 'stone', tint: [0x0a0604, 0.15] };
    }
    return bg(x, y);
  }, M);

  const chain = shadeTile((x, y) => {
    const ly = mod(y, 12);
    // elo de frente (anel) e elo de lado (barra)
    if (ly < 9) {
      const dx = (x - 15.5) / 4.2;
      const dy = (ly - 4) / 5;
      const dist = Math.hypot(dx, dy);
      const t = (dist - 0.72) / 0.28;
      if (Math.abs(t) > 1) return null;
      return { h: 1 + Math.sqrt(1 - t * t) * 2, m: 'iron', tint: V.rustTint };
    }
    if (Math.abs(x - 15.5) <= 1.5) return { h: 1 + cylH(x, 13.5, 17.5, 1.8), m: 'iron', tint: V.rustTint };
    return null;
  }, M, { open: true });

  const blood = shadeTile((x, y) => {
    if (y < 25) return (x === 20 || x === 21) && y > 14 + hash(x, 0, 4) * 6 ? { h: 1 + cylH(x, 19.5, 21.5, 1), m: 'blood' } : null;
    const w = 13 + 3 * Math.sin(y * 1.7) + hash(y, 0, 9) * 2;
    const ox = Math.abs(x - 16);
    if (ox > w - (31 - y) * 0.25) return null;
    return { h: 0.6 + Math.max(0, 1 - ox / w) * 0.8, m: 'blood', lift: hash(x, y, 8) < 0.06 ? 0.3 : 0 };
  }, M, { open: true, grit: 0.04, slope: 1.2 });

  const torch = (f) => {
    const t = shadeTile((x, y) => {
      if (y >= 18 && y <= 30 && x >= 14 && x <= 17) return { h: 1 + cylH(x, 13.5, 17.5, 2), m: 'iron', tint: V.rustTint };
      if (y >= 23 && y <= 25 && x >= 10 && x <= 21) return { h: 1 + cylH(y, 22.5, 25.5, 1.5), m: 'iron', tint: V.rustTint };
      if (y >= 12 && y <= 17 && x >= 12 && x <= 19) {
        const hb = cylH(x, 11.5, 19.5, 3);
        return { h: 1 + hb, m: y <= 13 ? 'iron' : 'wood' };
      }
      return null;
    }, M, { open: true });
    // chama (cor pura, sem sombreamento)
    for (let y = 0; y < 13; y++)
      for (let x = 0; x < T; x++) {
        const cx = 15.5 + (f ? 0.8 : -0.6) + Math.sin(y * 0.9 + f * 2) * 0.5;
        const dy = 13 - y;
        const w = (12 - dy) * 0.42 + (f ? 0.4 : 0);
        const d = Math.abs(x - cx);
        if (dy > 12 || d > w) continue;
        t[y * T + x] = d < w * 0.35 && dy < 8 ? 0xfff1a8 : d < w * 0.7 ? 0xffb13b : 0xe0561f;
      }
    return t;
  };

  return { grate, spikes, alcove, chain, skull, blood, torch0: torch(0), torch1: torch(1) };
}

/** Rachaduras (caminhos tortos de cima a baixo) */
function lineSet(seed, starts, branch) {
  const set = new Set();
  starts.forEach((x0, r) => {
    let cx = x0;
    for (let y = 0; y < T; y++) {
      set.add(`${cx},${y}`);
      if (branch) set.add(`${cx + 1},${y}`);
      cx += hash(cx, y, seed + r) < 0.4 ? -1 : hash(y, cx, seed + r + 9) < 0.5 ? 1 : 0;
      if (branch && hash(cx, y, seed + 55) < 0.08) for (let k = 0; k < 6; k++) set.add(`${cx - k},${y + (k >> 1)}`);
    }
  });
  return set;
}
const crackBg = lineSet(3, [6], false);
const crackWall = lineSet(20, [8, 16, 24], true);
const near = (set, x, y) => set.has(`${x - 1},${y}`) || set.has(`${x + 1},${y}`) || set.has(`${x},${y - 1}`) || set.has(`${x},${y + 1}`);

function makeTiles(V) {
  const M = V.mats;
  const solidT = shadeTile(V.solid, M);
  const top = shadeTile((x, y) => {
    if (y < 0) return null;
    if (y <= V.ledgeH) return V.top(x, y);
    const s = V.solid(x, y);
    // sombra da beirada sobre a parede
    const sh = y - V.ledgeH;
    return sh <= 3 ? { ...s, tint: [0x000000, 0.5 - sh * 0.13] } : s;
  }, M);
  const bgT = shadeTile(V.bg, M, { grit: 0.05 });
  const bgCrack = shadeTile((x, y) => {
    const p = V.bg(x, y);
    const k = `${mod(x, T)},${mod(y, T)}`;
    if (crackBg.has(k)) return { h: p.h - 2.5, m: 'voidc' };
    return p;
  }, M, { grit: 0.05 });
  const beam = shadeTile(V.beam, M, { open: true });
  const cracked = shadeTile((x, y) => {
    const p = V.solid(x, y);
    const xx = mod(x, T);
    const yy = mod(y, T);
    if (crackWall.has(`${xx},${yy}`)) return { h: -2, m: 'voidc' };
    if (near(crackWall, xx, yy)) return { ...p, h: p.h - 0.8 - hash(xx, yy, 5) };
    return { ...p, h: p.h + (vnoise(x, y, 4, 77) - 0.5) * 1.5 };
  }, M);
  const c = common(V);
  return [solidT, top, bgT, bgCrack, beam, c.grate, cracked, c.spikes, c.alcove, c.chain, c.skull, c.blood, c.torch0, c.torch1];
}

// ---------- a fortaleza ----------
const RUST = 0x8a3a14;
/** Pedra lavrada em blocos 16×16 com a cinta de ferro (y 12..17) atravessando a parede */
function stoneWall(x, y) {
  const yy = mod(y, T);
  if (yy >= 12 && yy <= 17) {
    const rv = mod(x, 8) === 4 ? dome(x, yy, x, 14.5, 1.5) : 0;
    if (rv > 0) return { h: 4 + rv, m: 'rivet', tint: [RUST, 0.25] };
    return { h: 3 + cylH(yy, 11.5, 17.5, 0.8) + (vnoise(x, y, 4, 63) - 0.5), m: 'iron', tint: [RUST, 0.2 + vnoise(x, y, 4, 64) * 0.2] };
  }
  const b = bricks(x, y, 16, 16);
  // ferrugem escorrendo da cinta e fuligem no alto da parede
  const streak = yy > 17 && yy < 18 + vnoise(x, 0, 2, 41) * 12 && vnoise(x, 0, 4, 42) > 0.5;
  const soot = [0x0a0604, clamp(0.3 - yy / 60, 0, 0.3)];
  const tint = streak ? [RUST, 0.32] : soot;
  if (b.d === 0) return { h: 0, m: 'mortar', tint };
  // cantos lascados
  const chip = (b.ix < 3 || b.ix > 13) && (b.iy < 3 || b.iy > 13) && hash(b.bx * 4 + (b.ix > 8 ? 1 : 0), b.by * 4 + (b.iy > 8 ? 1 : 0), 61) < 0.45;
  if (chip) return { h: 0.4, m: 'mortar', tint };
  const face = (vnoise(x, y, 8, 82) - 0.5) * 1.4 + (vnoise(x, y, 4, 83) - 0.5) * 0.5;
  const shade = hash(b.bx, b.by, 81) * 0.18;
  return { h: 1 + 2 * smooth(Math.min(b.d, 3) / 3) + face, m: 'stone', tint: streak ? tint : [0x0a0604, Math.max(shade, soot[1])] };
}

const FORT = {
  mats: materials({ stone: 0x6a4030, iron: 0x4a3c36, wood: 0x5a3a20, steel: 0x5a5048 }),
  ledgeH: 5,
  rustTint: [RUST, 0.18],
  solid: stoneWall,
  top(x, y) {
    // cantoneira de ferro com rebites, gasta e amassada
    const rv = mod(x, 16) === 8 ? dome(x, y, x, 3.5, 1.4) : 0;
    if (rv > 0) return { h: 4 + rv, m: 'rivet', tint: [RUST, 0.25] };
    const dent = hash(x >> 2, 0, 66) < 0.15 ? -0.8 : 0;
    const tint = [RUST, 0.15 + vnoise(x, y, 4, 65) * 0.25];
    if (y <= 1) return { h: 5 - y * 0.3 + dent, m: 'iron', lift: 0.25, tint };
    return { h: 4 - (y - 2) * 0.1 + dent, m: 'iron', tint };
  },
  bg(x, y) {
    const xx = mod(x, 32);
    const tint = [0x050302, 0.12 + vnoise(x, y, 8, 69) * 0.2];
    if (xx <= 2) return { h: 2 + cylH(xx, -0.5, 2.5, 1), m: 'iron', tint: [RUST, 0.2 + vnoise(x, y, 4, 70) * 0.2] };
    // ferrugem escorrendo da nervura
    const drip = xx <= 5 && vnoise(0, y, 4, 67) > 0.55;
    const b = bricks(x + 3, y, 16, 16, 0);
    if (b.d === 0) return { h: -1, m: 'panelDark', tint };
    return {
      h: Math.min(b.d, 2) * 0.6 + (vnoise(x, y, 8, 84) - 0.5) * 0.6,
      m: 'panel',
      tint: drip ? [RUST, 0.3] : [0x050302, tint[1] + hash(b.bx, b.by, 85) * 0.15],
    };
  },
  beam(x, y) {
    // viga de madeira com braçadeiras de ferro; madeira podre com falhas
    if (y > 11) return null;
    const band = mod(x, 16) >= 5 && mod(x, 16) <= 7;
    if (band) {
      const rv = mod(x, 16) === 6 && (y === 3 || y === 8) ? 1 : 0;
      return { h: 4 + cylH(y, -0.5, 11.5, 1) + rv, m: rv ? 'rivet' : 'iron', tint: [RUST, 0.3] };
    }
    if ((y <= 1 || y >= 10) && hash(x >> 1, y >> 1, 70) < 0.12) return null;
    const grain = (vnoise(x * 0.25, y * 2, 4, 86) - 0.5) * 0.8;
    const rot = vnoise(x, y, 8, 88) > 0.74;
    return {
      h: 2 + cylH(y, -0.5, 11.5, 2) + grain - (rot ? 0.5 : 0),
      m: 'wood',
      tint: rot ? [0x1a1008, 0.3] : mod(y + Math.floor(hash(x >> 3, y, 87) * 3), 4) === 0 ? [0x000000, 0.25] : undefined,
    };
  },
};

// ---------- Ato 2: Cidade afogada ----------
// Versão 1 "Cais de pedra verde" (escolha do usuário, 2026-12-09): calcário esverdeado com limo e cracas,
// beirada de pedra com algas, fundo de reboco com faixa de azulejos, vigas de tábua com corda.
const ALGAE = 0x2e5a3a;

/** Algas penduradas: tons verdes escorrendo do topo de uma faixa */
const hanging = (x, y, y0, len, seed) => {
  const l = len * vnoise(x, 0, 2, seed);
  return y >= y0 && y < y0 + l && vnoise(x, 0, 4, seed + 1) > 0.45;
};


const CAIS = {
  mats: materials({ stone: 0x5e6a5a, mortar: 0x1a221e, iron: 0x4a4a40, rivet: 0x8a8a70, panel: 0x22302e, panelDark: 0x141c1c, wood: 0x5a4a32, algae: ALGAE, barnacle: 0xa8a090, tile: 0x2a4a5a, rope: 0x8a7a50 }),
  ledgeH: 6,
  rustTint: [ALGAE, 0.25],
  solid(x, y) {
    const yy = mod(y, T);
    const b = bricks(x, y, 16, 10);
    const slime = [ALGAE, clamp((yy - 14) / 30, 0, 0.45) + vnoise(x, y, 8, 11) * 0.15];
    if (b.d === 0) return { h: 0, m: 'mortar', tint: slime };
    const barn = dome(mod(x, 16), b.iy, 4 + hash(b.bx, b.by, 3) * 8, 5, 1.6);
    if (barn > 0 && hash(b.bx, b.by, 5) < 0.4) return { h: 3 + barn, m: 'barnacle' };
    const face = (vnoise(x, y, 8, 12) - 0.5) * 1.6;
    return { h: 1 + 2 * smooth(Math.min(b.d, 3) / 3) + face, m: 'stone', tint: slime };
  },
  top(x, y) {
    if (y <= 1) return { h: 5 - y * 0.4 - (hash(x >> 2, 0, 9) < 0.2 ? 1 : 0), m: 'stone', lift: 0.25 };
    if (hanging(x, y, 3, 4, 14)) return { h: 4.5, m: 'algae' };
    return { h: 4 - (y - 2) * 0.15 + (vnoise(x, y, 4, 13) - 0.5), m: 'stone', tint: [ALGAE, 0.15] };
  },
  bg(x, y) {
    const tint = [0x020606, 0.12 + vnoise(x, y, 8, 21) * 0.25];
    // reboco com uma faixa de azulejos
    const yy = mod(y, T);
    if (yy >= 10 && yy <= 21) {
      const b = bricks(x, yy - 10, 6, 6);
      if (b.d === 0) return { h: -0.5, m: 'panelDark', tint };
      const lost = hash(b.bx + (x >> 5) * 7, b.by, 22) < 0.3;
      return lost ? { h: -0.8, m: 'panelDark', tint } : { h: 0.6, m: 'tile', tint: [0x020606, tint[1] + 0.15] };
    }
    const peel = vnoise(x, y, 4, 23) > 0.68;
    return { h: peel ? -0.6 : 0.3 + (vnoise(x, y, 8, 24) - 0.5) * 0.6, m: peel ? 'panelDark' : 'panel', tint };
  },
  beam(x, y) {
    if (y > 10) return null;
    if (mod(x, 16) >= 6 && mod(x, 16) <= 8 && y >= 1 && y <= 9) return { h: 4 + cylH(mod(x, 16), 5.5, 8.5, 1), m: 'rope' };
    if (mod(x, 8) === 0) return { h: 1, m: 'wood', tint: [0x000000, 0.4] };
    const grain = (vnoise(x * 0.25, y * 2, 4, 25) - 0.5) * 0.8;
    return { h: 2 + cylH(y, -0.5, 10.5, 1.6) + grain, m: 'wood', tint: y >= 8 && hanging(x, y, 8, 3, 26) ? [ALGAE, 0.5] : undefined };
  },
};


const NAMES = ['SOLID', 'TOP', 'BG', 'BG_CRACK', 'BEAM', 'GRATE', 'CRACKED', 'SPIKES', 'ALCOVE', 'CHAIN', 'SKULL', 'BLOOD', 'TORCH', 'TORCH_2'];

/** Tiles na ordem do Tiled (gid = índice + 1). Nomes iguais aos de src/data/tiles.ts. */
export const TILES = makeTiles(FORT).map((px, i) => [NAMES[i], px]);
/** Tileset do Ato 2 (mesma ordem de peças: os mapas usam os mesmos gids) */
export const TILES_ATO2 = makeTiles(CAIS).map((px, i) => [NAMES[i], px]);

/** Índice no Tiled (gid) de cada peça */
export const GID = Object.fromEntries(TILES.map(([name], i) => [name, i + 1]));

/** PNG do tileset (uma linha só) */
export function tilesetPng(tiles = TILES) {
  const W = T * tiles.length;
  const rgba = Buffer.alloc(W * T * 4);
  tiles.forEach(([, px], i) =>
    px.forEach((c, k) => {
      if (c == null) return;
      rgba.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, 255], (Math.floor(k / T) * W + (k % T) + i * T) * 4);
    }),
  );
  return png(W, T, rgba);
}

/** Bloco "tilesets" do JSON do Tiled */
export const TILESET_JSON = {
  firstgid: 1, name: 'tileset', image: '../tiles/tileset.png', imagewidth: T * TILES.length, imageheight: T,
  tilewidth: T, tileheight: T, tilecount: TILES.length, columns: TILES.length, margin: 0, spacing: 0,
};

