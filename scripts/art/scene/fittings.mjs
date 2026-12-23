// Peças que se mexem ou somem no jogo (src/entities/LevelProps.ts): portão levadiço, fechadura, alavanca, olho rúnico,
// chave, plataforma de salto e o altar de salvar (para os mapas sem cenário desenhado). Um atlas só, para todas as fases.
import { toFrame } from '../atlas.mjs';
import { develop, mat } from '../develop.mjs';
import { PLANE } from '../normals.mjs';
import { model, render } from '../sculpt.mjs';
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
      key: key(),
      jumppad: cast(32, 14, jumppad),
      altar: toFrame(altar, PLANE.ground),
    },
    candles: altar.fire.map(([x, y]) => [x - altar.ox, y - altar.oy]),
  };
}
