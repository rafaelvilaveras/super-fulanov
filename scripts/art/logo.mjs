// O nome do jogo: FULANOV em capitulares de metal quente, cinzeladas em cunha (a crista no meio de cada haste), com SUPER em
// cima e uma espada deitada embaixo.
import { develop, mat, mixLab } from './develop.mjs';
import { model, move, render } from './sculpt.mjs';
import { capitals } from './type/capitals.mjs';

const { min, max, hypot, round, floor } = Math;
const hash = (x, y, s = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - floor(v);
};
const noise = (x, y, s) => {
  const [i, j] = [floor(x), floor(y)];
  const ease = (t) => t * t * (3 - 2 * t);
  const [u, v] = [ease(x - i), ease(y - j)];
  const row = (k) => hash(i, k, s) + (hash(i + 1, k, s) - hash(i, k, s)) * u;
  return row(j) + (row(j + 1) - row(j)) * v;
};

/** Rampas do metal, da sombra ao brilho: em cima, ouro claro; no pé, ainda em brasa */
const GOLD = [0x3a1812, 0x6a3018, 0x9a5422, 0xcc8636, 0xf0be62, 0xffe6a4, 0xfffbe0];
const EMBER = [0x2c0a10, 0x56141a, 0x8a241c, 0xbe4420, 0xe8742c, 0xffa850, 0xffe0a0];
const STEEL = [0x1c1a26, 0x363644, 0x5a5c6c, 0x868a98, 0xb4b8c2, 0xdcdcdc, 0xffffff];
const INK = 0x08050a;

/** Junta as letras de `word` numa máscara só; `gap` = folga entre elas, `pairs` = ajustes por par */
function setWord(word, cap, gap, pairs = {}) {
  const caps = capitals(cap, word);
  const spots = [];
  let x = 0;
  [...word].forEach((char, i) => {
    const g = caps.get(char);
    if (i) x += gap + round((pairs[word[i - 1] + char] ?? 0) * cap);
    spots.push([g, x - g.x]);
    x += g.w;
  });
  const y0 = min(...spots.map(([g]) => g.y));
  const h = max(...spots.map(([g]) => g.y + g.h)) - y0;
  const on = new Uint8Array(x * h);
  for (const [g, gx] of spots)
    for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) if (g.on[j * g.w + i]) on[(j + g.y - y0) * x + gx + g.x + i] = 1;
  return { w: x, h, on, top: -y0 };
}

/** Distância até a borda (px), por dentro da máscara, até `reach` */
function depthOf({ w, h, on }, reach) {
  const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && on[y * w + x];
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!at(x, y)) continue;
      let best = reach;
      for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) if (!at(x + i, y + j)) best = min(best, hypot(i, j));
      out[y * w + x] = best;
    }
  return out;
}

/** Cor de cada pixel da palavra: duas faces em cunha, a crista acesa, quinas que pegam luz e o metal batido */
function chisel(word, cap, reach, rampAt) {
  const { w, h, on, top } = word;
  const depth = depthOf(word, reach);
  const read = (from) => (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? from[y * w + x] : 0);
  const d = read(depth);
  // Suaviza a distância: sem isso as faces e a crista saem riscadas nas diagonais
  let blur = depth;
  for (let pass = 0; pass < 2; pass++) {
    const b = read(blur);
    blur = Float32Array.from(blur, (v, i) => {
      const [x, y] = [i % w, floor(i / w)];
      return (
        (v * 4 +
          (b(x - 1, y) + b(x + 1, y) + b(x, y - 1) + b(x, y + 1)) * 2 +
          b(x - 1, y - 1) +
          b(x + 1, y - 1) +
          b(x - 1, y + 1) +
          b(x + 1, y + 1)) /
        16
      );
    });
  }
  const soft = read(blur);
  return (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h || !on[y * w + x]) return null;
    const gx = soft(x + 1, y) - soft(x - 1, y);
    const gy = soft(x, y + 1) - soft(x, y - 1);
    const slope = hypot(gx, gy);
    const k = (y - top) / cap;
    let v;
    if (slope < 0.74 && d(x, y) > 2)
      v = 0.82; // crista
    else {
      const facing = (gx * 0.62 + gy * 0.78) / (slope || 1);
      v = 0.5 + facing * 0.36;
    }
    // Quina de fora: clara de quem olha a luz, escura do outro lado
    if (d(x, y) < 1.3) v += !d(x, y - 1) || !d(x - 1, y) ? 0.2 : -0.12;
    v += (noise(x / 7, y / 3, 3) - 0.5) * 0.2 - max(0, k) * 0.1;
    // Mossas
    if (hash(floor(x / 2), floor(y / 2), 9) > 0.975) v -= 0.22;
    const ramp = rampAt(k + (noise(x / 16, y / 9, 5) - 0.5) * 0.3);
    return ramp[max(0, min(ramp.length - 1, round(v * (ramp.length - 1))))];
  };
}
const ramps = Array.from({ length: 7 }, (_, i) => GOLD.map((c, k) => mixLab(c, EMBER[k], i / 6)));
const hot = (k) => ramps[max(0, min(6, round((k - 0.25) * 8.4)))];

/** Folha com camadas pintadas por funções (x, y) => cor ou null */
function board(w, h) {
  const px = new Uint32Array(w * h);
  return {
    w,
    h,
    px,
    nor: new Uint32Array(w * h),
    dot(x, y, c) {
      if (c !== null && x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = (0xff000000 | c) >>> 0;
    },
  };
}
/** Põe uma palavra: grossura para baixo, contorno escuro e a face */
function stamp(to, word, ox, oy, face, { thick, rim, edge }) {
  const { w, h, on } = word;
  const has = (x, y) => x >= 0 && y >= 0 && x < w && y < h && on[y * w + x];
  const near = (x, y, r) => {
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + 1 && has(x + i, y + j)) return true;
    return false;
  };
  const side = (x, y) => {
    for (let k = 1; k <= thick; k++) if (has(x, y - k)) return k;
    return 0;
  };
  const out = rim + 1;
  // Contorno em volta da face e da grossura
  for (let y = -out; y < h + thick + out; y++)
    for (let x = -out; x < w + out; x++) {
      let dark = false;
      for (let k = 0; k <= thick && !dark; k++) dark = near(x, y - k, rim);
      if (dark) to.dot(ox + x, oy + y, INK);
    }
  for (let y = 0; y < h + thick; y++)
    for (let x = 0; x < w; x++) {
      const own = face(x, y);
      if (own !== null) to.dot(ox + x, oy + y, own);
      else {
        const k = side(x, y);
        if (k) to.dot(ox + x, oy + y, k === 1 ? edge[0] : k < thick ? edge[1] : edge[2]);
      }
    }
}

const SWORD = {
  aco: mat(0x727a8a, { spec: 0.75, gloss: 22, hard: true, warm: 0.35, light: 0xffd0a0, shadow: 0x2a1024 }),
  fio: mat(0xa9adb8, { spec: 0.8, gloss: 24, hard: true, light: 0xfff0d8, shadow: 0x4a2434 }),
  ouro: mat(0xc88a34, { spec: 0.7, gloss: 16, light: 0xffe9a8, shadow: 0x401018 }),
  couro: mat(0x54241e, { spec: 0.12, shadow: 0x18060e }),
  rubi: mat(0xc01c30, { glow: true, light: 0xff8a68, shadow: 0x58081a }),
};
/** Espada deitada, de `long` px, com a ponta para a direita e o punho em x = 0 */
function sword(m, long) {
  const guard = 40;
  m.part('couro', { k: 0.3 }, (g) => {
    for (let i = 0; i < 13; i++) g.cone([10 + i * 2.2, -0.5, 0], [11.6 + i * 2.2, 0.5, 0], 2.5 + Math.sin((i / 12) * Math.PI) * 0.8);
  });
  m.part('ouro', { k: 0.8 }, (g) => {
    g.ball([4.6, 0, 0], [4.6, 4.8, 4])
      .ball([-0.6, 0, 0], [2, 2, 2])
      .ball([9.4, 0, 0], [1.6, 3.2, 3])
      .ball([guard - 1.6, 0, 0], [2, 3.6, 3.4]);
    // Guarda: dois braços que se curvam para a lâmina
    for (const s of [-1, 1])
      g.cone([guard, s * 1, 0], [guard + 1, s * 7, 0], 2.6, 2.1)
        .cone([guard + 1, s * 7, 0], [guard + 5, s * 12, 0], 2.1, 1.5)
        .ball([guard + 6.4, s * 13, 0], 2.2);
  });
  m.part('rubi', {}, (g) => g.ball([guard + 0.4, 0, 3], [2, 2, 1.6]));
  // Lâmina: losango com o sulco no meio
  const end = long;
  m.part('aco', {}, (g) =>
    g.pol(
      [
        [guard + 1, -4.6],
        [end - 40, -3.4],
        [end, 0],
        [end - 40, 3.4],
        [guard + 1, 4.6],
      ],
      1.5,
      0.9,
      0,
    ),
  );
  m.part('fio', {}, (g) => g.cone([guard + 4, -0.2, 1.5], [end - 26, 0, 1.4], 0.95, 0.4));
}

const CAP = 54;
const PAIRS = { FU: -0.03, UL: 0, LA: -0.17, AN: -0.02, NO: 0, OV: -0.08 };

/** O nome inteiro, com o apoio no meio da largura e no topo */
export function logo() {
  const name = setWord('FULANOV', CAP, 7, PAIRS);
  const small = setWord('SUPER', 24, 13);
  const pad = 10;
  const w = name.w + pad * 2 + 24;
  const nameY = 40;
  const out = board(w, nameY + name.h + 48);
  const nameX = floor((w - name.w) / 2);

  // Espada atrás do pé das letras
  const long = name.w + 6;
  const m = model();
  sword(m, long);
  move(m, 12, 22);
  const blade = develop(render(m, long + 24, 44, { ss: 2, shadowLen: 10 }), SWORD, { ink: INK });
  const [bx, by] = [nameX - 15, nameY + name.h - 10];
  for (let y = 0; y < 44; y++) for (let x = 0; x < long + 24; x++) if (blade.color[y][x] !== null) out.dot(bx + x, by + y, blade.color[y][x]);

  stamp(out, name, nameX, nameY, chisel(name, CAP, 9, hot), { thick: 4, rim: 2, edge: [0x7a2a1a, 0x4a1418, 0x2a0a12] });
  const smallX = floor((w - small.w) / 2);
  const smallY = 8;
  stamp(
    out,
    small,
    smallX,
    smallY,
    chisel(small, 24, 5, () => STEEL),
    { thick: 2, rim: 1, edge: [0x4a4450, 0x2c2834, 0x1c1824] },
  );
  // Filetes dos dois lados do SUPER
  const line = smallY + small.top + 12;
  for (const s of [-1, 1]) {
    const from = s < 0 ? smallX - 12 : smallX + small.w + 11;
    const long2 = 74;
    for (let i = 0; i < long2; i++) {
      const c = i < long2 * 0.5 ? 0xb87a34 : i < long2 * 0.8 ? 0x84502a : 0x54301e;
      out.dot(from + s * i, line, c);
      for (const y of [-1, 1]) out.dot(from + s * i, line + y, INK);
    }
    for (const [at, r] of [
      [0, 4],
      [long2, 3],
    ])
      for (let y = -r - 1; y <= r + 1; y++)
        for (let x = -r - 1; x <= r + 1; x++) {
          const q = Math.abs(x) + Math.abs(y);
          if (q <= r + 1) out.dot(from + s * at + x, line + y, q > r ? INK : q === r ? 0x9a5c28 : y < 0 || x < 0 ? 0xffd98c : 0xd09040);
        }
  }
  const { h, px, nor } = out;
  return { w, h, px, nor, ox: floor(w / 2), oy: 0 };
}
