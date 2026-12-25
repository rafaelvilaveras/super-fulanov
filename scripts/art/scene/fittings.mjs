// Peças que se mexem ou somem no jogo (src/entities/LevelProps.ts): portão levadiço, fechadura, alavanca, olho rúnico,
// carga de pólvora, chave, plataforma de salto e o altar de salvar (para os mapas sem cenário desenhado). Um atlas só, para todas as fases.
import { toFrame } from '../atlas.mjs';
import { develop, mat } from '../develop.mjs';
import { PLANE } from '../normals.mjs';
import { model, noise3, render } from '../sculpt.mjs';
import { LIMESTONE } from './looks.mjs';
import { fbm, hash } from './noise.mjs';
import { prop } from './props.mjs';
import { Relief, reveal } from './relief.mjs';

const MATS = {
  ...LIMESTONE.mats.props,
  ferro: mat(0x565963, { spec: 0.5, gloss: 14, warm: 0.1 }),
  // Metal neutro: a cor da chave entra no jogo, por cima
  prata: mat(0xb4b4b4, { spec: 0.5, gloss: 10, cool: 0, warm: 0, shadow: 0x202020, light: 0xffffff }),
  apagado: mat(0xd83038, { glow: true, shadow: 0x5a0a14, light: 0xffc0b0 }),
  marfim: mat(0xe6dabc, { spec: 0.5, gloss: 16, light: 0xffffff, shadow: 0x6a2a20 }),
  aceso: mat(0x5ae0ea, { glow: true, shadow: 0x104a5a, light: 0xeaffff }),
  zarcao: mat(0xa02a20, { spec: 0.2, shadow: 0x2a0a14, light: 0xffb08a }),
};

/** Relevo → quadro com o apoio no meio da base */
function cast(w, h, paint) {
  const R = new Relief({ x: 0, y: 0, w, h });
  paint(R);
  const p = reveal(R, MATS);
  const rows = (cell) =>
    Array.from({ length: p.h }, (_, y) => Array.from({ length: p.w }, (_, x) => (p.color[y * p.w + x] ? cell(y * p.w + x) : null)));
  return toFrame(
    {
      w: p.w,
      h: p.h,
      ox: w / 2 - p.x,
      oy: h - p.y,
      color: rows((i) => p.color[i] & 0xffffff),
      normal: rows((i) => [p.nx[i], p.ny[i]]),
      glow: rows((i) => p.glow[i] || null),
    },
    PLANE.ground,
  );
}
/** Escultura → quadro */
const carve = ({ m, w, h, ox, oy }) =>
  toFrame(
    { ...develop(render(m, w, h, { ss: 3, aoDist: 4 }), MATS, { rim: null, outline: 'parcial', amb: 0.44, key: 0.46 }), w, h, ox, oy },
    PLANE.ground,
  );

/** Portão levadiço: barras com travessas rebitadas e pontas embaixo. Mais alto que qualquer vão: o jogo mostra só o pé */
const GATE = { w: 32, h: 192 };
function gate(R) {
  const { w, h } = GATE;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const f = (x % 8) - 3.5;
      const up = h - 1 - y;
      const strap = up > 10 && (up - 14 + 240) % 24 < 5;
      const bar = Math.abs(f) < 2.4;
      if (!bar && !strap) continue;
      if (up < 9 && Math.abs(f) > up * 0.27 + 0.6) continue; // ponta
      const round = bar ? Math.sqrt(1 - (f / 2.8) ** 2) * 2.6 : 0;
      const rivet = strap && bar && Math.abs(f) < 1.2 && [1, 2].includes(((up - 14 + 240) % 24) - 1) ? 1.5 : 0;
      const rust = fbm(x, y, 9, 5) > 0.6;
      R.set(x, y, 3 + round + (strap ? 2.2 : 0) + rivet + (fbm(x, y, 4, 9) - 0.5), rust ? 'ferrugem' : 'ferro', bar && !strap ? 0 : 0.03);
    }
}
/** Fechadura do portão de chave: chapa rebitada com o buraco */
function lock(R) {
  R.area(0, 0, 20, 24, (x, y) => {
    const [dx, dy] = [Math.abs(x - 9.5), Math.abs(y - 11.5)];
    if (dx + dy > 19.5 || dx > 9 || dy > 11) return;
    const hole = Math.hypot(x - 9.5, y - 9.5) < 2.6 || (Math.abs(x - 9.5) < (y - 9) * 0.22 + 0.6 && y > 9 && y < 17);
    if (hole) return R.set(x, y, -3, 'breu');
    const rivet = Math.hypot(dx - 6.5, dy - 7.5) < 1.3 ? 1.6 : 0;
    const rim = dx > 7.6 || dy > 9.6 || dx + dy > 17.6 ? 1.2 : 0;
    R.set(x, y, 6 + rivet + rim + (fbm(x, y, 5, 3) - 0.5) * 0.8, 'prata');
  });
}

/** Alavanca: base de pedra com braçadeira de ferro; o punho pende para um lado e o pomo muda de cor */
function lever(on) {
  const m = model();
  const [cx, y1] = [17, 31];
  const side = on ? 1 : -1;
  m.part('pedraClara', { bump: [0.3, 0.3] }, (g) => g.box([cx, y1 - 3, 0], [11, 3, 7], 0.8).box([cx, y1 - 7, 0], [8, 1.6, 6], 0.7));
  m.part('ferro', {}, (g) =>
    g
      .box([cx - 3.4, y1 - 10, 3], [1, 3.4, 2.4], 0.4)
      .box([cx + 3.4, y1 - 10, 3], [1, 3.4, 2.4], 0.4)
      .cyl([cx - 5, y1 - 11, 3], [cx + 5, y1 - 11, 3], 1.1),
  );
  const tip = [cx + side * 9, y1 - 24, 3];
  m.part('ferro', { k: 0.6 }, (g) => g.cone([cx, y1 - 10, 3], tip, 1.5, 1.2));
  m.part('ouro', {}, (g) => g.ball([cx + side * 7.4, y1 - 21.7, 3], [1.9, 1.9, 1.9]));
  m.part(on ? 'aceso' : 'apagado', {}, (g) => g.ball(tip, 2.9));
  return carve({ m, w: 34, h: 33, ox: cx, oy: y1 });
}

/**
 * Olho rúnico: disco de pedra num aro de ferro, com o olho entre pálpebras de pedra e runas em volta. `look` = para onde
 * olha (-1, 0 ou 1); `open` = abertura das pálpebras (0 a 1); `on` = já acertado: fechado, com as runas acesas.
 */
function rune({ look = 0, open = 1, on = false }) {
  const m = model();
  const c = 18;
  const lamp = on ? 'aceso' : 'apagado';
  const around = (n, turn, fn) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + turn) / n) * Math.PI * 2;
      fn(c + Math.cos(a), c + Math.sin(a), Math.cos(a), Math.sin(a), (a * 180) / Math.PI);
    }
  };
  m.part('pedra', { bump: [0.35, 0.35] }, (g) => g.cyl([c, c, -5], [c, c, 0], 14.4, 0.8));
  m.part('ferro', { bump: [0.2, 0.5] }, (g) => g.ring([c, c, 0.4], [0, 0, 1], 14.2, 1.6));
  m.part('ouro', {}, (g) => around(8, 0.5, (_x, _y, u, v) => g.ball([c + u * 14.2, c + v * 14.2, 1.8], 1)));
  // Runas: um traço para fora e um acento, um sim e um não
  m.part(lamp, {}, (g) =>
    around(8, 0, (_x, _y, u, v, deg) => {
      g.box([c + u * 10.7, c + v * 10.7, 0.5], [1.5, 0.55, 0.7], 0.2, [0, 0, deg]);
      if (Math.abs(u * v) > 0.1) g.box([c + u * 9.6 - v * 1.4, c + v * 9.6 + u * 1.4, 0.5], [0.6, 0.55, 0.7], 0.2, [0, 0, deg]);
    }),
  );
  m.part('breu', {}, (g) => g.ball([c, c, -1], [8, 6.6, 3]));
  if (open > 0) {
    m.part('marfim', {}, (g) => g.ball([c, c, 0], [7.4, 5.8, 5.6]));
    m.part('apagado', {}, (g) => g.ball([c + look * 3, c, 3.2 - Math.abs(look) * 0.7], [4, 4.2, 3.4]));
    m.part('breu', {}, (g) => g.box([c + look * 3.4, c, 6.4], [0.5, 2.6, 1.4], 0.2));
  } else if (on) m.part('aceso', {}, (g) => g.box([c, c, 4.6], [6.6, 0.6, 1.2], 0.3));
  // Pálpebras: uma casca de pedra com a fresta aberta no meio
  m.part('pedraUmida', { k: 0.6, bump: [0.3, 0.35] }, (g) =>
    g.ball([c, c, -0.6], [9.4, 7.8, 7]).ball([c, c, 6], [8, 0.9 + open * 4.4, 7], undefined, true),
  );
  return carve({ m, w: c * 2, h: c * 2, ox: c, oy: c });
}

/** Barrilete de pólvora em pé, com a base em (cx, y1): vermelho gasto, aros de ferro e uma caveira pintada */
function keg(m, cx, y1, z, seed) {
  const worn = (p) => (noise3(p[0] * 0.3 + seed * 7, p[1] * 0.16, p[2] * 0.3) > 0.66 ? 'madeira' : null);
  m.part('zarcao', { bump: [0.3, 0.3], paint: worn }, (g) =>
    g
      .cone([cx, y1 - 13, z], [cx, y1 - 2, z], 11, 9)
      .cone([cx, y1 - 13, z], [cx, y1 - 24, z], 11, 9)
      .box([cx, y1 - 35, z], [14, 9, 14], 0, undefined, true)
      .box([cx, y1 + 9, z], [14, 9, 14], 0, undefined, true),
  );
  for (const [up, r] of [
    [2.5, 9.7],
    [7.6, 10.9],
    [18.4, 10.9],
    [23.6, 9.6],
  ])
    m.part('ferro', { bump: [0.2, 0.5] }, (g) => g.ring([cx, y1 - up, z], [0, 1, 0], r, 0.95));
  m.part('madeira2', {}, (g) => g.cyl([cx, y1 - 25, z], [cx, y1 - 26.4, z], 8, 0.4));
  m.part('marfim', { k: 0.8 }, (g) => g.ball([cx, y1 - 14.2, z + 10.6], [3.7, 3.3, 1.3]).box([cx, y1 - 11, z + 10.6], [2.1, 1.3, 1], 0.4));
  m.part('breu', {}, (g) => g.ball([cx - 1.6, y1 - 13.8, z + 11.9], [1, 1.1, 0.8]).ball([cx + 1.6, y1 - 13.8, z + 11.9], [1, 1.1, 0.8]));
}
/** Pavio que sai da tampa de um barrilete com a base em (cx, y1) */
const fuse = (m, cx, y1, z) =>
  m.part('corda', {}, (g) =>
    g.cone([cx + 2, y1 - 26, z + 1], [cx + 7, y1 - 28.6, z + 7], 0.8).cone([cx + 7, y1 - 28.6, z + 7], [cx + 12.4, y1 - 21, z + 11], 0.8),
  );
/** Buraco escuro de beira quebrada, quase quadrado, em volta de (cx, cy) */
function hole(m, cx, cy, rx, ry, seed) {
  const n = 26;
  const rim = Array.from({ length: n }, (_, i) => {
    const [u, v] = [Math.cos((i / n) * Math.PI * 2), Math.sin((i / n) * Math.PI * 2)];
    const k = (0.79 + hash(i, seed, 9) * 0.15) / Math.max(Math.abs(u), Math.abs(v)) ** 0.55;
    return [cx + u * rx * k, cy + v * ry * k];
  });
  m.part('breu', {}, (g) => g.pol(rim, 1, 0.4, -16));
}
/** Carga de pólvora no buraco que abriram para ela no meio da parede: três barriletes amarrados. O apoio é o centro */
function charge() {
  const m = model();
  const [s, c] = [72, 36];
  const floor = c + 27;
  hole(m, c, c, 32, 31, 2);
  keg(m, c, floor - 26, -5, 1);
  keg(m, c - 11.6, floor, 0, 2);
  keg(m, c + 11.6, floor, 0, 3);
  m.part('corda', { bump: [0.4, 0.9] }, (g) =>
    g.cone([c - 22.6, floor - 20, 6], [c, floor - 27.4, 11], 1).cone([c, floor - 27.4, 11], [c + 22.6, floor - 20, 6], 1),
  );
  fuse(m, c, floor - 26, -5);
  return carve({ m, w: s, h: s, ox: c, oy: c });
}
/** A da laje fina: um barrilete meio enterrado, com a tampa acima do piso. O apoio é o centro do bloco */
function chargeSmall() {
  const m = model();
  const [cx, cy] = [18, 34]; // o piso fica 16 px acima do centro
  hole(m, cx, cy - 5, 17, 10, 4);
  keg(m, cx, cy + 2, 0, 3);
  fuse(m, cx, cy + 2, 0);
  return carve({ m, w: 36, h: 46, ox: cx, oy: cy });
}

/** Chave deitada, em metal neutro */
function key() {
  const m = model();
  const y = 9;
  m.part('prata', { k: 0.5 }, (g) =>
    g
      .ring([7, y - 2.2, 0], [0, 0, 1], 2.4, 1.05)
      .ring([5, y + 1.8, 0], [0, 0, 1], 2.4, 1.05)
      .ring([9, y + 1.8, 0], [0, 0, 1], 2.4, 1.05)
      .cone([11, y, 0], [27, y, 0], 1.25, 1.1),
  );
  m.part('prata', {}, (g) =>
    g
      .box([12.6, y, 0], [0.9, 2, 1.6], 0.4)
      .box([22.4, y + 2.8, 0], [1.1, 2.6, 0.9], 0.3)
      .box([26.2, y + 2.4, 0], [1.1, 3, 0.9], 0.3),
  );
  return carve({ m, w: 32, h: 18, ox: 16, oy: 9 });
}

/** Plataforma de salto (um tile): laje com chapa de bronze e três runas acesas */
function jumppad(R) {
  R.area(0, 0, 32, 14, (x, y) => {
    const edge = Math.min(x, 31 - x);
    if (y < 2 && edge < 2) return;
    if (y < 4) return R.set(x, y, 6 + (y === 0 ? -1 : 0) + (fbm(x, y, 5, 3) - 0.5), 'ouro', edge < 1 ? -0.1 : 0);
    const u = Math.abs(((x - 1) % 10) - 4.5);
    const rune = x > 0 && x < 31 && y > 4 && y < 11 && Math.abs(y - 5 - u) < 1.1 && u < 4;
    if (rune) return R.set(x, y, 3, 'aceso', -(y - 5) * 0.05);
    R.set(
      x,
      y,
      4 + (fbm(x, y, 6, 4) - 0.5) * 1.6 - (edge < 1 ? 1.6 : 0) - (y > 11 ? 0.8 : 0),
      hash(x >> 2, y >> 1, 3) < 0.2 ? 'pedraUmida' : 'pedra',
      -0.08,
    );
  });
}

/** Todas as peças (nome → quadro de atlas.mjs) e onde ficam as velas do altar, a partir do apoio dele */
export function fittings() {
  const altar = prop('altar', [], MATS);
  return {
    pieces: {
      gate: cast(GATE.w, GATE.h, gate),
      lock: cast(20, 24, lock),
      'lever-0': lever(false),
      'lever-1': lever(true),
      'rune-left': rune({ look: -1 }),
      'rune-front': rune({}),
      'rune-right': rune({ look: 1 }),
      'rune-half': rune({ open: 0.35 }),
      'rune-shut': rune({ open: 0 }),
      'rune-on': rune({ open: 0, on: true }),
      charge: charge(),
      'charge-small': chargeSmall(),
      key: key(),
      jumppad: cast(32, 14, jumppad),
      altar: toFrame(altar, PLANE.ground),
    },
    candles: altar.fire.map(([x, y]) => [x - altar.ox, y - altar.oy]),
  };
}
