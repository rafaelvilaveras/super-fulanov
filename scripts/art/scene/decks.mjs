// O que se vê no lugar das vigas do jogo (plataformas que se atravessam por baixo): o piso delas (`planks`, na frente) e o
// que as segura (`frame`, atrás): pés com travessas até o chão (ou a viga de baixo) ou, quando ele está longe, algo que
// desce do teto. Cada direção de arte escolhe o seu tipo em `look.deck` (o nome, ou a própria plataforma).
import { table, trunk } from './abyssal.mjs';
import { transom } from './aloft.mjs';
import { enamel, ironBeam } from './arcade.mjs';
import { column } from './architecture.mjs';
import { bundle } from './basalt.mjs';
import { balusters, cord, scallop, twisted } from './manueline.mjs';
import { fbm, hash, noise, smooth } from './noise.mjs';
import { bezier, taper } from './organic.mjs';
import { chain } from './ornaments.mjs';
import { TILE as T } from './plan.mjs';

/** Altura até a qual a plataforma tem pés (cada tipo pode ter a sua: `legs`) */
const LEGS_UP_TO = 7.5 * T;

/** Barra redonda de (xa, ya) até (xb, yb), com raio r */
function rod(R, xa, ya, xb, yb, r, { h0 = 1.4, mat = 'madeira2', id = 1, tone = 0, grain = 1.3 } = {}) {
  const length = Math.hypot(xb - xa, yb - ya);
  const [ux, uy] = [(xb - xa) / length, (yb - ya) / length];
  R.area(Math.min(xa, xb) - r - 2, Math.min(ya, yb) - r - 2, Math.max(xa, xb) + r + 3, Math.max(ya, yb) + r + 3, (x, y) => {
    const p = (x - xa) * ux + (y - ya) * uy;
    const q = (y - ya) * ux - (x - xa) * uy;
    if (p < 0 || p > length || Math.abs(q) > r) return;
    const h = h0 + Math.sqrt(Math.max(0, 1 - (q / (r + 0.4)) ** 2)) * r + (noise(p * 0.14, q * 1.4 + id, 2, id) - 0.5) * grain;
    R.max(x, y, h, typeof mat === 'function' ? mat(x, y) : mat, tone);
  });
}

/** Tábuas de madeira gastas */
const wood = {
  top(R, x0, x1, y, id) {
    const board = (bx, by, length, thick, seed, h0, tone) =>
      R.area(bx, by, bx + length, by + thick, (X, Y) => {
        const [u, v] = [X - bx, Y - by];
        if (Math.min(u, length - 1 - u) < 2 && hash(u + seed * 7, v, seed) < 0.45) return; // ponta lascada
        const nail = (u === 4 || u === length - 5) && v === Math.floor(thick / 2);
        const grain = (noise(u * 0.16, v * 1.5 + seed * 9, 2, seed) - 0.5) * 1.5;
        const mat = nail ? 'ferro' : fbm(u + seed * 40, v * 3, 18, seed) > 0.62 ? 'madeira2' : 'madeira';
        const h = h0 + Math.sin(((v + 0.5) / thick) * Math.PI) * 1.5 + grain + (nail ? 2 : 0);
        R.max(X, Y, h, mat, tone + (hash(seed, 3) - 0.5) * 0.14 + (v ? 0 : 0.1));
      });
    /** Fileira de tábuas entre from e to */
    const boards = (from, to, min, by, thick, vary, h0, tone) => {
      for (let x = from, i = 0; x < to; i++) {
        const length = Math.min(to - x, Math.round(min + hash(id, i, vary) * (min + 4)));
        board(x, by, length, thick, id * 10 + (vary - 1) * 100 + i, h0, tone);
        x += length + 1;
      }
    };
    boards(x0 - 3, x1 + 3, 40, y, 6, 1, 6, 0.05);
    boards(x0 + 2, x1 - 2, 50, y + 6, 5, 2, 3.4, -0.14);
  },
  post: (R, cx, y0, y1, id) => rod(R, cx, y0, cx, y1, 3, { h0: 1, id, tone: -0.05, grain: 1.4 }),
  brace: (R, xa, ya, xb, yb, id, tone) => rod(R, xa, ya, xb, yb, 1.8, { id, tone }),
  hang: (R, cx, y0, y1) => chain(R, cx, y0, y1),
};

/** Passarela de ferro: chapa xadrez com cantoneira rebitada e escoras finas */
const ironSkin = (seed) => (x, y) => (fbm(x, y, 11, seed) > 0.56 ? 'ferrugem' : 'ferro');
const iron = {
  top(R, x0, x1, y, id) {
    const skin = ironSkin(id);
    R.area(x0 - 2, y, x1 + 2, y + 11, (x, yy) => {
      const v = yy - y;
      const u = x - x0 + 200;
      const seam = u % 58 < 1;
      if (v < 4) {
        const stud = v === 1 && u % 6 < 2 ? 0.9 : 0;
        return R.max(x, yy, 6.4 + stud - (seam ? 2 : 0) - (v === 3 ? 1 : 0), skin(x, yy), v ? 0.05 : 0.16);
      }
      const rivet = (v === 7 || v === 6) && u % 12 < 2 ? 1.4 : 0;
      R.max(x, yy, 4 + rivet - (v === 10 ? 1 : 0) - (seam ? 1 : 0) + (fbm(x, yy, 9, id) - 0.5) * 0.8, skin(x, yy * 1.4), v === 4 ? -0.16 : -0.06);
    });
  },
  post(R, cx, y0, y1, id) {
    const skin = ironSkin(id + 3);
    R.area(cx - 3, y0, cx + 4, y1, (x, y) => {
      const u = Math.abs(x - cx);
      const foot = y > y1 - 5;
      if (u > (foot ? 3 : 2)) return;
      R.max(x, y, 1.6 + (u > 1 ? 1.8 : 0.6) + (foot ? 1.4 : 0) + ((y - y0) % 30 < 3 ? 1 : 0), skin(x * 2, y), -0.03);
    });
  },
  brace: (R, xa, ya, xb, yb, id, tone) => rod(R, xa, ya, xb, yb, 1.2, { mat: ironSkin(id), id, tone, grain: 0.4 }),
  hang(R, cx, y0, y1, id) {
    rod(R, cx, y0, cx, y1, 1.4, { mat: ironSkin(id), id, tone: 0, grain: 0.4 });
    R.area(cx - 4, y1 - 9, cx + 5, y1, (x, y) => R.max(x, y, 4 - Math.abs(x - cx) * 0.3, ironSkin(id)(x, y), 0.03));
  },
};

/**
 * Passadiço de obra: chapa de ferro sobre uma treliça baixa e colunas rebitadas até o chão (ou o fundo da água), com
 * travessas; quando uma ponta encosta na rocha, ela se apoia ali.
 */
const gantry = {
  legs: Infinity,
  top(R, x0, x1, y, id) {
    iron.top(R, x0, x1, y, id);
    const skin = ironSkin(id + 5);
    R.area(x0 + 2, y + 11, x1 - 2, y + 25, (x, yy) => {
      const v = yy - y - 11;
      const u = (x - x0 + 200) % 22;
      const bar = Math.min(Math.abs(u - v * 0.8), Math.abs(22 - u - v * 0.8));
      if (v > 10) R.max(x, yy, 4 + (v === 11 ? 0.8 : 0) + (u > 9 && u < 12 && v === 12 ? 1.2 : 0), skin(x, yy), -0.04);
      else if (bar < 1.3) R.max(x, yy, 2.6, skin(x, yy), -0.08);
    });
  },
  post(R, cx, y0, y1, id) {
    const skin = ironSkin(id + 3);
    R.area(cx - 6, y0, cx + 7, y1, (x, y) => {
      const u = Math.abs(x - cx);
      const up = y1 - y;
      const collar = (y - y0) % 62 < 6 || up < 7;
      if (u > (up < 7 ? 6 : collar ? 5 : 3)) return;
      const round = Math.sqrt(Math.max(0, 1 - (u / 5.4) ** 2)) * 3.4;
      const rivet = collar && (y - y0) % 62 === 3 && u % 3 === 0 ? 1 : 0;
      R.max(x, y, 1.4 + round + (collar ? 1.6 : 0) + rivet, skin(x * 2, y), collar ? 0.03 : -0.03);
    });
  },
  /** Só do lado que não encosta na rocha */
  posts: (x0, x1, { left, right }) => [...(left ? [] : [x0 + 12]), ...(right ? [] : [x1 - 13])],
  brace: (R, xa, ya, xb, yb, id, tone) => rod(R, xa, ya, xb, yb, 1.1, { h0: 0.8, mat: ironSkin(id), id, tone: tone - 0.04, grain: 0.4 }),
  hang: iron.hang,
};

/** A mesma passarela, segura por mãos-francesas às colunas do cenário que ficam rente às pontas dela */
export const strutted = ({ left = false, right = false }) => ({
  ...gantry,
  /** Com um filete de latão gasto na beirada, para o piso se destacar da parede escura */
  top(R, x0, x1, y, id) {
    gantry.top(R, x0, x1, y, id);
    R.area(x0 - 2, y, x1 + 2, y + 3, (x, yy) => R.touch(x, yy, { mat: fbm(x, 0, 9, id) > 0.64 ? 'ferro' : 'latao', tone: yy === y ? 0.14 : 0.02 }));
  },
  posts: () => [],
  brace: null,
  corbel(R, x0, x1, y, _walls, id) {
    const reach = Math.min(74, (x1 - x0) * 0.66);
    for (const [at, dir, on] of [
      [x0, 1, left],
      [x1, -1, right],
    ]) {
      if (!on) continue;
      const foot = y + 24 + reach * 0.9;
      rod(R, at + dir * 2, foot, at + dir * reach, y + 22, 2.4, { h0: 1.6, mat: ironSkin(id), id, grain: 0.4 });
      rod(R, at + dir * 2, y + 24 + reach * 0.45, at + dir * reach * 0.5, y + 22, 1.6, { h0: 1.2, mat: ironSkin(id + 4), id: id + 1, grain: 0.4, tone: -0.05 });
      const skin = ironSkin(id + 7);
      R.area(at - 4, y + 20, at + 5, Math.round(foot) + 9, (x, yy) => {
        const bolt = (yy - y - 25) % 26 < 3 && Math.abs(x - at) < 2;
        R.max(x, yy, 3.4 + (bolt ? 1.6 : 0), skin(x, yy), bolt ? 0.05 : -0.04);
      });
    }
  },
});

/** Tribuna de pedra: laje com moldura sobre colunetas */
const stone = {
  top(R, x0, x1, y, id) {
    R.area(x0 - 4, y, x1 + 4, y + 12, (x, yy) => {
      const v = yy - y;
      const inset = v < 5 ? 0 : v < 9 ? 3 : 6;
      const edge = Math.min(x - x0 + 4, x1 + 3 - x) - inset;
      if (edge < 0) return;
      const joint = (x - x0 + 200) % 44 < 1 ? 1.6 : 0;
      const roll = v < 5 ? 6.6 - (v === 0 ? 1.2 : 0) : v < 9 ? 4.4 + Math.sin(((v - 5) / 4) * Math.PI) * 1.4 : 2.6;
      R.max(x, yy, roll - joint + (fbm(x, yy, 8, id) - 0.5) * 1.3, 'pedraClara', v < 1 ? 0.1 : v < 5 ? 0.03 : -0.1);
    });
  },
  post: (R, cx, y0, y1, id) => column(R, cx, y0 + 2, y1, 4, { h0: 1, seed: id + cx, drum: 60 }),
  brace: null,
  hang: (R, cx, y0, y1) => chain(R, cx, y0, y1),
};

/** Tábuas velhas amarradas com corda, penduradas por cordas em vez de correntes */
const rope = {
  ...wood,
  top(R, x0, x1, y, id) {
    wood.top(R, x0, x1, y, id);
    for (let x = x0 + 9; x < x1; x += 30 + Math.floor(hash(x, id) * 14))
      R.area(x - 3, y - 1, x + 4, y + 12, (px, py) =>
        R.max(px, py, 9 - Math.abs(px - x) * 0.7 - (py % 3 === 0 ? 0.8 : 0), 'corda', py < y + 1 ? 0.06 : -0.03),
      );
  },
  /** Corrimão das pontes compridas: dois postes e cordas que fazem barriga */
  rail(R, x0, x1, y, id) {
    if (x1 - x0 < 6 * T) return;
    for (const cx of [x0 - 6, x1 + 5]) rod(R, cx, y - 32, cx, y + 4, 2.4, { h0: 3, id, grain: 1.2 });
    const line = (x, high, low) => Math.round(y - high + Math.sin(((x - x0 + 6) / (x1 - x0 + 11)) * Math.PI) * low);
    R.area(x0 - 6, y, x1 + 6, y + 1, (x) => {
      for (const [high, low] of [
        [29, 11],
        [16, 5],
      ])
        for (let k = 0; k < 2; k++) R.max(x, line(x, high, low) + k, 4 - ((x + k * 2 + 900) % 4 < 1 ? 1 : 0), 'corda', -0.04);
      if ((x - x0 + 600) % 30 < 1) for (let yy = line(x, 29, 11); yy < y; yy++) R.max(x, yy, 3, 'corda', -0.1);
    });
  },
  hang(R, cx, y0, y1) {
    R.area(cx - 2, y0, cx + 3, y1, (x, y) => {
      const twist = (x - cx + y * 0.7 + 900) % 4;
      if (Math.abs(x - cx) < 2) R.max(x, y, 3.4 - Math.abs(x - cx) * 0.8 - (twist < 1 ? 0.9 : 0), 'corda');
    });
  },
};

/** Ossos compridos deitados lado a lado, presos por tendões; seguram-se em costelas ou em cordões de carne */
const bone = {
  top(R, x0, x1, y, id) {
    const [a, b] = [x0 - 5, x1 + 5];
    const n = Math.max(1, Math.round((b - a) / 92));
    const long = (b - a) / n;
    R.area(a, y, b, y + 15, (x, yy) => {
      const k = Math.min(n - 1, Math.floor((x - a) / long));
      const end = Math.min(x + 0.5 - a - k * long, a + (k + 1) * long - x - 0.5);
      // Pontas em dois nós, com um rego entre eles; o topo fica reto
      const knob = smooth(17, 5, end);
      const half = (4.4 + 2.8 * knob) * (end < 4 ? Math.sqrt(1 - ((4 - end) / 4.4) ** 2) : 1);
      const mid = 4.4 + 1.6 * knob;
      const q = (yy - y + 0.5 - mid) / half;
      if (Math.abs(q) >= 1 && yy - y >= 1) return;
      if (yy === y && end < 2) return;
      const cleft = knob * (Math.abs(q - 0.1) < 0.2 ? 1.6 : 0);
      const pit = fbm(x, yy, 6, id + 3) > 0.7 ? 0.9 : 0;
      const grain = (noise(x * 0.12, yy * 1.3, 2, id + k) - 0.5) * 1.5;
      R.max(
        x,
        yy,
        4 + Math.sqrt(Math.max(0, 1 - q * q)) * half - cleft - pit + grain,
        fbm(x, yy * 2, 16, id + k * 7) > 0.66 ? 'dentina' : 'osso',
        yy === y ? 0.06 : -0.05 - 0.1 * Math.max(0, q),
      );
    });
    for (let x = a + 20; x < b - 10; x += 34 + Math.floor(hash(x, id) * 16)) {
      const drip = hash(x, id + 1) < 0.45 ? 4 + hash(x, id + 2) * 9 : 0;
      R.area(x - 4, y - 1, x + 5, y + 12 + drip, (px, py) => {
        const u = Math.abs(px - x);
        const v = py - y - 11;
        if (v > 0 && u > 2.4 * (1 - v / (drip + 1))) return;
        R.max(px, py, 10.5 - u * 0.75 - (py % 4 === 0 ? 0.9 : 0), v > 0 || u > 3 ? 'gengiva' : 'tendao', py < y + 1 ? 0.05 : -0.04);
      });
    }
  },
  post(R, cx, y0, y1, id) {
    const out = (id % 2 ? 1 : -1) * Math.min(12, (y1 - y0) * 0.14);
    taper(R, bezier([cx, y0 - 2], [cx + out, y0 + (y1 - y0) * 0.35], [cx + out * 1.2, y0 + (y1 - y0) * 0.75], [cx + out * 0.4, y1 + 2]), 3.8, 2.8, {
      h0: 1.4,
      mat: 'ossada',
      seed: id,
      tone: 0.02,
    });
  },
  brace: null,
  hang(R, cx, y0, y1, id) {
    const bow = (hash(cx, id) - 0.5) * 12;
    taper(R, bezier([cx, y0 - 3], [cx + bow, y0 + (y1 - y0) * 0.4], [cx + bow, y0 + (y1 - y0) * 0.7], [cx, y1 + 5]), 0, 0, {
      h0: 2,
      seed: cx,
      mat: (t, u) => (Math.abs(u) > 0.55 ? 'gengiva' : 'tendao'),
      radius: (t) => 1.7 + 4.5 * Math.abs(t - 0.5) ** 3 * 8 * 0.6,
    });
  },
};

/** Píer: tábuas gastas pelo sal sobre estacas grossas cravadas no fundo do mar, amarradas com corda */
const PILE_GAP = 104;
const pier = {
  legs: Infinity,
  top(R, x0, x1, y, id) {
    for (let x = x0 - 3, k = 0; x < x1 + 3; k++) {
      const wide = Math.min(x1 + 3 - x, 11 + Math.floor(hash(k, id, 1) * 6));
      const from = x;
      const sunk = hash(k, id, 2) < 0.18 ? 1 : 0;
      const short = hash(k, id, 3) < 0.2 ? 2 : 0; // tábua mais curta na frente
      R.area(from, y, from + wide, y + 7 - short, (X, Y) => {
        const [u, v] = [X - from, Y - y - sunk];
        if (v < 0) return;
        const nail = u === Math.floor(wide / 2) && v === 2;
        const h = 7 + v * 0.3 - (u ? 0 : 2.4) + (nail ? 1 : 0) + (noise(X * 1.3, Y * 0.3 + k, 2, id) - 0.5) * 1.3;
        R.max(X, Y, h, u ? (nail ? 'ferrugem' : 'tabua') : 'breu', (hash(k, id, 4) - 0.5) * 0.2 + (v < 2 ? 0.16 : -0.02));
      });
      x += wide;
    }
    // Longarina, com as pontas para fora
    rod(R, x0 - 6, y + 9, x1 + 5, y + 9, 3.4, { h0: 2.6, mat: 'tabuaEscura', id, grain: 1.6 });
  },
  posts(x0, x1) {
    const n = Math.max(1, Math.round((x1 - x0 - 24) / PILE_GAP));
    return Array.from({ length: n + 1 }, (_, i) => Math.round(x0 + 11 + ((x1 - x0 - 23) * i) / n));
  },
  post(R, cx, y0, y1, id) {
    const seed = id + cx;
    const lean = (hash(seed, 1) - 0.5) * 7;
    rod(R, cx, y0 - 2, cx + lean, y1 + 2, 4.6, { h0: 1.4, mat: (x, y) => (fbm(x * 2, y * 0.3, 16, seed) > 0.58 ? 'tabuaEscura' : 'tabua'), id: seed, tone: -0.04, grain: 2.2 });
    for (let k = 0; k < 4; k++) rod(R, cx - 6, y0 + 7 + k * 3, cx + 6, y0 + 8 + k * 3, 1.5, { h0: 6, mat: 'corda', id: k, tone: -0.02 * k, grain: 0.8 });
  },
  brace: null,
  hang: rope.hang,
};

/** Sacada do mercado: tábuas sobre uma viga de ferro com rosetas e renda pendente; quem a segura são as colunas da fase */
const gallery = {
  legs: Infinity,
  top(R, x0, x1, y, id) {
    const skin = enamel(id);
    for (let x = x0 - 3, k = 0; x < x1 + 3; k++) {
      const wide = Math.min(x1 + 3 - x, 12 + Math.floor(hash(k, id, 1) * 6));
      const from = x;
      R.area(from, y, from + wide, y + 5, (X, Y) => {
        const [u, v] = [X - from, Y - y];
        R.max(X, Y, 9 + (u ? 0 : -2.4) + (noise(X * 1.2, Y * 0.4 + k, 2, id) - 0.5) * 1.1, u ? 'madeira' : 'breu', (hash(k, id, 4) - 0.5) * 0.18 + (v < 1 ? 0.2 : v < 3 ? 0.06 : -0.1));
      });
      x += wide;
    }
    ironBeam(R, x0 - 1, x1 + 1, y + 5, { h0: 4, seed: id, tall: 12 });
    R.area(x0, y + 17, x1, y + 25, (x, yy) => {
      const [u, v] = [Math.abs(((x - x0) % 12) - 5.5), yy - y - 17];
      if (v < 1 || Math.abs(Math.hypot(u, v - 1) - 4) < 1 || (u < 1 && v > 3)) R.max(x, yy, 5, skin(x, yy), -0.06);
    });
  },
  /** Guarda-corpo atrás de quem anda: balaústres com argolas e corrimão de madeira */
  rail(R, x0, x1, y, id) {
    const skin = enamel(id + 2);
    R.area(x0, y - 31, x1, y, (x, yy) => {
      const up = y - yy;
      const u = (x - x0) % 48;
      const post = Math.min(u, 47 - u);
      if (up > 27) return R.max(x, yy, 7 - Math.abs(up - 29.5) * 0.6, 'madeira', up > 30 ? 0.12 : 0);
      if (post < 2) return R.max(x, yy, 5.6 - post * 0.5, skin(x, yy), 0.02);
      if (up < 5 && up > 2) return R.max(x, yy, 4.4, skin(x, yy), -0.03);
      const w = ((x - x0) % 12) - 5.5;
      const ring = Math.abs(Math.hypot(w, up - 21) - 4) < 0.9 || Math.abs(Math.hypot(w, up - 10) - 4) < 0.9;
      if (Math.abs(w) < 0.8 || ring) R.max(x, yy, ring ? 3.6 : 3, skin(x, yy), -0.05);
    });
  },
  posts: () => [],
  brace: null,
};

/** Toldo listrado esticado na vara em que se pisa, com a barra recortada; a cor muda de um para outro */
const CLOTH = ['lona', 'lonaOcre', 'lonaAzul'];
const awning = {
  legs: 6.5 * T,
  top(R, x0, x1, y, id) {
    const cloth = CLOTH[id % 3];
    const [drop, step] = [25, 13];
    R.area(x0 - 2, y + 1, x1 + 2, y + drop + 9, (x, yy) => {
      const u = x - x0 + 2;
      const v = yy - y - 1;
      const k = Math.floor(u / step);
      const q = (u % step) / step;
      // Barriga entre as varas, e a barra em meias-luas
      const sag = Math.sin(((u % 66) / 66) * Math.PI) * 2.6;
      const hem = drop + 1 + Math.sqrt(Math.max(0, 1 - (q * 2 - 1) ** 2)) * 6;
      if (v > hem) return;
      const seam = Math.abs(v - drop + 1) < 1;
      const torn = fbm(x, yy, 9, id) > 0.76 && v > 12;
      if (torn) return;
      const fold = Math.cos(((u % 66) / 66) * Math.PI * 2) * 1.2 + (noise(x * 0.4, yy * 0.14, 3, id) - 0.5) * 1.8;
      const slope = v < drop ? 8 - v * 0.12 + sag : 5.4;
      R.max(x, yy, slope + fold + (seam ? 0.8 : 0), k % 2 ? 'vela' : cloth, (v < drop ? 0.12 - v * 0.007 : -0.12) - (seam ? 0.1 : 0) + (fbm(x, yy, 16, id + 3) > 0.62 ? -0.07 : 0));
    });
    rod(R, x0 - 5, y + 1.6, x1 + 4, y + 1.6, 2, { h0: 9, mat: 'madeira', id, tone: 0.1, grain: 1 });
    // O topo é reto, porque é onde se pisa
    R.area(x0 - 5, y, x1 + 5, y + 1, (x) => R.max(x, y, 11, 'madeira', 0.16));
  },
  post: (R, cx, y0, y1, id) => rod(R, cx, y0 - 6, cx, y1, 2.2, { h0: 1.4, id, tone: -0.02, grain: 1.2 }),
  posts: (x0, x1) => [x0 + 5, x1 - 6],
  brace: null,
  hang: rope.hang,
};
/** Só o pano, para o que já tem armação própria (o quiosque) */
const canopy = { ...awning, legs: Infinity, posts: () => [] };

/**
 * Sacada do palácio: laje de mármore com filete de ouro e dentículos, balaustrada atrás (se couber) e colunas torsas; do
 * lado que encosta na rocha, uma mísula
 */
const balcony = {
  top(R, x0, x1, y, id) {
    R.area(x0 - 4, y, x1 + 4, y + 17, (x, yy) => {
      const v = yy - y;
      const inset = v < 6 ? 0 : v < 11 ? 3 : 7;
      if (Math.min(x - x0 + 4, x1 + 3 - x) < inset) return;
      const grain = (fbm(x, yy, 8, id) - 0.5) * 0.9;
      if (v < 4) return R.max(x, yy, 8 - (v ? 0 : 1) + grain * 0.5 - ((x - x0 + 200) % 52 < 1 ? 1.6 : 0), 'pedraClara', v ? 0.03 : 0.14);
      if (v < 6) return R.max(x, yy, 7.4, 'dourado', v === 4 ? 0.06 : -0.06);
      if (v < 11) return R.max(x, yy, 4.6 + Math.sin(((v - 6) / 5) * Math.PI) * 1.8 + grain, 'pedraClara', -0.06);
      if ((x - x0 + 200) % 9 < 5) R.max(x, yy, 4 + grain, 'pedraClara', -0.14);
    });
  },
  rail: (R, x0, x1, y, id) => x1 - x0 > 3 * T && balusters(R, x0 + 3, x1 - 3, y, { seed: id, tall: 30, h0: 2 }),
  post: (R, cx, y0, y1, id) => twisted(R, cx, y0 + 4, y1, 5.4, { h0: 1, seed: id, belt: 0.5 }),
  /** Encostada na rocha: a mísula segura esse lado, e só as compridas têm coluna na outra ponta */
  posts: (x0, x1, { left, right }) => (!left && !right ? [x0 + 14, x1 - 15] : x1 - x0 < 3.5 * T ? [] : [left ? x1 - 15 : x0 + 14]),
  corbel(R, x0, x1, y, { left, right }, id) {
    for (const [at, dir, on] of [
      [x0, 1, left],
      [x1, -1, right],
    ]) {
      if (!on) continue;
      const [deep, long] = [50, Math.min(58, (x1 - x0) * 0.72)];
      R.area(at - 62, y + 15, at + 62, y + 18 + deep, (x, yy) => {
        const u = (x + 0.5 - at) * dir;
        const v = (yy - y - 15) / deep;
        // Perfil em S: sai cheia debaixo da laje e se recolhe num rolo junto à parede
        const reach = 9 + (long - 9) * (1 - v) ** 2.1 + Math.sin(v * Math.PI) * 5;
        if (u < 0 || u > reach || v > 1) return;
        const rim = reach - u;
        // Vazada: a voluta, a haste junto à parede e, no canto, um anel com um botão
        const ring = Math.hypot(u - 17, yy - y - 28);
        const inner = u < 7 || (ring > 5.6 && ring < 8.6) || ring < 2.6;
        if (rim > 8 && !inner) return;
        const gilt = rim < 1.6 || (rim > 4 && rim < 5.4) || ring < 2.6;
        const bulge = rim <= 8 ? Math.sin((rim / 8) * Math.PI) * 2.4 : 1.4;
        R.max(x, yy, 3 + bulge + (fbm(x, yy, 8, id) - 0.5), gilt ? 'dourado' : 'pedraClara', -0.06 - v * 0.08);
      });
      scallop(R, at + dir * 10, y + 14 + deep, 11, { h0: 4, up: -1, mat: 'pedraClara', ribs: 7, tone: -0.05 });
    }
  },
  brace: null,
  hang: (R, cx, y0, y1) => chain(R, cx, y0, y1),
};
/** Sacada presa por mísulas às colunas do cenário que ficam rente às pontas dela, sem pés */
export const bracketed = ({ left = false, right = false }) => ({
  ...balcony,
  legs: Infinity,
  posts: () => [],
  corbel: (R, x0, x1, y, _walls, id) => balcony.corbel(R, x0, x1, y, { left, right }, id),
});
/** Lustre de ouro e cristal: em cima do aro é que se pisa; uma corrente só o segura */
const luster = {
  top(R, x0, x1, y, id) {
    const wide = x1 - x0;
    R.area(x0 - 3, y, x1 + 3, y + 10, (x, yy) => {
      const v = yy - y;
      const worn = fbm(x, yy, 9, id) > 0.72;
      const boss = Math.abs(((x - x0 + 210) % 21) - 10) < 3 && v > 2 && v < 8;
      R.max(x, yy, 8 + (v < 2 ? 1.4 : Math.sin(((v - 2) / 8) * Math.PI) * 1.6) + (boss ? 1.8 : 0), boss ? 'cristal' : worn ? 'madeira2' : 'dourado', (v < 1 ? 0.14 : 0) - (v > 7 ? 0.08 : 0));
    });
    // Fios de cristal lapidado, mais compridos no meio: contas em losango e uma gota maior na ponta
    for (let x = x0 + 7, k = 0; x < x1 - 4; x += 14, k++) {
      if (hash(k, 1, id) < 0.12) continue;
      const u = 1 - Math.abs((x - x0) / wide - 0.5) * 2;
      const beads = 1 + Math.round(u * 2 + hash(k, 2, id));
      for (let j = 0; j <= beads; j++) {
        const [r, tall] = j === beads ? [4.4, 8.4] : [2.9, 3.9];
        const cy = y + 13.5 + j * 7.6 + (j === beads ? 4 : 0);
        R.area(x - 5, Math.floor(cy - tall), x + 6, Math.ceil(cy + tall) + 1, (px, py) => {
          const [du, dv] = [px + 0.5 - x, py + 0.5 - cy];
          const d = Math.abs(du) / r + Math.abs(dv) / tall;
          // Quatro faces: a de cima à esquerda pega a luz, a de baixo à direita fica na sombra
          if (d < 1) R.max(px, py, 5 + (1 - d) * 4, 'cristal', (du < 0 ? 0.1 : -0.14) + (dv < 0 ? 0.08 : -0.08));
        });
      }
    }
  },
  /** Corrente do teto até o botão, e dele três braços de contas até o aro */
  suspend(R, x0, x1, y, ceiling, id) {
    const cx = (x0 + x1) / 2;
    const knob = Math.max(ceiling + 20, y - 78);
    chain(R, Math.round(cx), ceiling, knob - 5);
    R.area(cx - 9, knob - 9, cx + 10, knob + 14, (x, yy) => {
      const v = yy - knob;
      const r = v < 6 ? 7.4 - Math.abs(v) * 0.5 : Math.max(0, 6 - (v - 6) * 0.8);
      const u = Math.abs(x + 0.5 - cx);
      if (u < r) R.max(x, yy, 4 + Math.sqrt(1 - (u / r) ** 2) * 5, 'dourado', v > 6 ? -0.06 : 0);
    });
    for (const at of [x0 + 5, x1 - 6]) {
      const path = Array.from({ length: 15 }, (_, i) => [cx + (at - cx) * (i / 14), knob + 4 + (y - knob - 3) * (i / 14) ** 0.72]);
      cord(R, path, 1.5, { h0: 3, mat: 'dourado', lay: 3.4 });
      for (let i = 3; i < 14; i += 3) R.area(path[i][0] - 3, path[i][1] - 2, path[i][0] + 4, path[i][1] + 9, (x, yy) => {
        const d = Math.abs(x + 0.5 - path[i][0]) / 2 + Math.abs(yy + 0.5 - path[i][1] - 4) / 4;
        if (d < 1) R.max(x, yy, 4 + (1 - d) * 2, 'cristal', 0);
      });
    }
    scallop(R, cx, y + 2, 15, { h0: 2, mat: 'dourado', ribs: 7, tone: -0.06 });
  },
};

/** Mesa de coral que cresceu em cima de um feixe de colunas quebradas; em `shelf`, presa à parede de trás */
const coral = {
  legs: Infinity,
  top: (R, x0, x1, y, id) => table(R, x0, x1, y, { seed: id }),
  posts: (x0, x1) => [Math.round((x0 + x1) / 2)],
  post(R, cx, y0, y1, id) {
    const top = Math.min(y1 - 20, y0 + 40);
    bundle(R, cx, top, y1 + 2, 21, { seed: id, broken: 0.24, h0: 1 });
    trunk(R, cx, y0, top + 26, { seed: id, r: 6, h0: 0 });
  },
  brace: null,
};
const shelf = { ...coral, posts: () => [] };
/** Travessa de pedra encaixada numa rosácea: quem a segura já está no cenário */
const stonework = { legs: Infinity, top: transom, posts: () => [], brace: null };

const DECKS = { wood, iron, gantry, stone, rope, bone, pier, gallery, awning, canopy, balcony, luster, coral, shelf, transom: stonework };

export function scaffold(planks, frame, plan, look) {
  plan.beams.forEach(([tx, ty, n], k) => {
    const [x0, x1, y] = [tx * T, (tx + n) * T, ty * T];
    const id = k * 13 + 5;
    const kind = (typeof look.deck === 'function' ? look.deck(tx, ty) : look.deck) ?? 'wood';
    const deck = typeof kind === 'string' ? DECKS[kind] : kind;
    deck.top(planks, x0, x1, y, id);
    deck.rail?.(frame, x0, x1, y, id);
    // Guarda-corpo mais escuro (`look.railShade`), para não disputar com quem passa e com os itens
    if (look.railShade) frame.area(x0, y - 34, x1, y, (x, yy) => frame.touch(x, yy, { tone: -look.railShade }));
    const [left, right] = [plan.standBelow(x0 + 14, y + 40), plan.standBelow(x1 - 14, y + 40)];
    // Entre duas paredes (poço, vão no piso): encaixada nelas, sem pés nem correntes
    if (plan.rock(tx - 1, ty) && plan.rock(tx + n, ty)) return;
    if (deck.suspend) return deck.suspend(frame, x0, x1, y, plan.ceilingAbove((x0 + x1) / 2, y - 4), id);
    if (Math.max(left, right) - y > (deck.legs ?? LEGS_UP_TO)) {
      for (const cx of [x0 + 10, x1 - 11]) deck.hang(frame, cx, plan.ceilingAbove(cx, y - 4), y + 2, id);
      return;
    }
    const posts = deck.posts?.(x0, x1, { left: plan.rock(tx - 1, ty), right: plan.rock(tx + n, ty) }) ?? [x0 + 12, x1 - 13];
    posts.forEach((cx, i) => deck.post(frame, cx, y + 8, plan.standBelow(cx, y + 40), id + i));
    deck.corbel?.(frame, x0, x1, y, { left: plan.rock(tx - 1, ty), right: plan.rock(tx + n, ty) }, id);
    if (!deck.brace) return;
    for (let yy = y + 14; yy + 40 < Math.min(left, right); yy += 84) {
      const foot = Math.min(yy + 74, Math.min(left, right) - 6);
      deck.brace(frame, x0 + 12, yy, x1 - 13, foot, id + yy, -0.12);
      deck.brace(frame, x1 - 13, yy, x0 + 12, foot, id + yy + 3, -0.16);
    }
  });
}
