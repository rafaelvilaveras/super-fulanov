// Carne viva que engole a pedra (Covil e, no Ato 2, a Fenda): a parede, a rocha e o piso tomados; garganta, dentes,
// costelas em arco, tripas, bolsas com vítimas, olhos e o coração.
import { boulders } from './cavern.mjs';
import { clamp, fbm, hash, noise, smooth } from './noise.mjs';
import { bezier, curve, spine, taper } from './organic.mjs';
import { TILE as T } from './plan.mjs';

/**
 * Trechos tomados: (x, y) => px para dentro da carne (negativo = ainda é pedra). `areas` = [coluna, linha, até a coluna, até
 * a linha] em tiles; a beirada sai torta, em línguas que avançam sobre a pedra.
 */
export function infection(areas, seed = 1) {
  const boxes = areas.map((a) => a.map((v) => v * T));
  return (x, y) => {
    let d = -Infinity;
    for (const [x0, y0, x1, y1] of boxes) d = Math.max(d, Math.min(x - x0, x1 - x, y - y0, y1 - y));
    if (Math.abs(d) > 110) return d;
    return d + (fbm(x, y, 96, seed + 1) - 0.5) * 150 + (fbm(x, y, 26, seed + 2) - 0.5) * 44;
  };
}

/**
 * Superfície de carne: gomos em uns lugares, feixes de músculo em outros, com gordura e veias. Devolve (x, y) => { h, mat,
 * tone } (reaproveitado: ler antes da próxima consulta).
 */
export function skin(seed = 1) {
  const organ = boulders(seed + 50, { w: 82, h: 58, crack: 0.2, warp: 1.8 });
  const out = { h: 0, mat: 'carne', tone: 0 };
  return (x, y) => {
    const wx = x + (fbm(x, y, 62, seed + 1) - 0.5) * 74;
    const wy = y + (fbm(x, y, 62, seed + 2) - 0.5) * 74;
    const b = organ(x, y);
    const bulge = Math.sqrt(clamp(b.d / 20)) * 7.5;
    // Feixes: as curvas de nível de um ruído lento, cada faixa cheia no meio
    const band = fbm(wx, wy * 0.4, 66, seed + 3, 2) * 8;
    const fiber = 1 - Math.abs((band % 1) * 2 - 1);
    const muscle = Math.sin(fiber * Math.PI * 0.5) * 5.4;
    const mix = smooth(0.44, 0.56, fbm(x, y, 150, seed + 4, 2));
    const seam = mix < 0.5 ? b.d < 1.4 : fiber < 0.07;
    out.h = bulge * (1 - mix) + muscle * mix + (fbm(x, y, 9, seed + 6) - 0.5) * 1.7;
    out.tone = (hash(mix < 0.5 ? b.id : Math.floor(band), 3, seed) - 0.5) * 0.12;
    out.mat = 'carne';
    if (seam) out.mat = 'carneEscura';
    else if (mix > 0.5 && fiber > 0.74 && fbm(wx, wy, 34, seed + 7) > 0.56) out.mat = 'tendao';
    else if (fbm(wx, wy, 30, seed + 8) > 0.73) out.mat = 'gordura';
    // Veias por cima de tudo
    const vein = Math.abs(fbm(wx + 90, wy, 52, seed + 5, 2) - 0.5) / 0.017;
    if (vein < 1 && fbm(x, y, 70, seed + 9) > 0.44) {
      out.h += 2.4 * Math.sqrt(1 - vein * vein);
      out.mat = 'veia';
    }
    return out;
  };
}

/** Beirada da carne: um lábio mais claro e grosso onde ela encontra a pedra */
const LIP = 9;
/** Espessura da carne a `d` px da beirada */
const thick = (d, most) => most * Math.sqrt(clamp(d / 46)) + (d < LIP ? Math.sin((d / LIP) * Math.PI) * 1.6 : 0);

/** Parede do fundo tomada: a carne fica por cima das pedras */
export function fleshWall(R, taken, { seed = 1, relief = 0.85, where } = {}) {
  const { win } = R;
  const surface = skin(seed);
  R.area(win.x, win.y, win.x + win.w, win.y + win.h, (x, y) => {
    if (where && !where(x, y)) return;
    const d = taken(x, y);
    if (d <= 0) return;
    const s = surface(x, y);
    const deep = (fbm(x, y, 190, seed + 12, 2) - 0.5) * 0.2;
    R.set(x, y, thick(d, 5) + s.h * relief * smooth(-4, 30, d), d < LIP * 0.7 ? 'tendao' : s.mat, s.tone + deep - (d < LIP ? 0.04 : 0));
  });
}

/** Onde o relevo da rocha tomada acaba e onde ela vira só sombra (px para dentro) */
const FLAT = 50;
const DEEP = 96;
/** Fios de muco que pendem do teto: distância entre eles e o maior comprimento */
const DROOL = { step: 23, max: 58 };

/**
 * Rocha tomada: gomos que incham além do contorno do jogo (até ~11 px no teto e nos lados) e somem no escuro. O chão
 * continua exato: quem o desenha é `fleshFloor`.
 */
export function fleshRock(R, taken, { w, inside, outside, top, above, under }, seed = 1) {
  const surface = skin(seed + 40);
  const { win } = R;
  const paint = (x, y, d, edge, grown) => {
    if (d > DEEP) return R.set(x, y, 0, 'carneEscura', -0.67);
    const s = surface(x, y);
    const h = 5 + thick(grown, 4) + s.h * 1.2 * (1 - 0.7 * smooth(16, 80, d)) - 7 * (1 - Math.sqrt(clamp(edge / 11)));
    const dark = -0.15 * smooth(12, 36, d) - 0.52 * smooth(22, DEEP, d);
    R.set(x, y, h * (1 - smooth(FLAT - 16, FLAT, d)), edge < 5 && s.mat === 'carne' ? 'gengiva' : s.mat, dark + s.tone);
  };
  R.area(win.x, win.y, win.x + win.w, win.y + win.h, (x, y) => {
    const i = y * w + x;
    const d = inside[i];
    const o = outside[i];
    if (!d && o > 64) return;
    const grown = taken(x, y);
    if (grown <= 0) return;
    const wide = smooth(0, 40, grown);
    if (d) return paint(x, y, d, top[i] < 40 ? 20 : d + swell(x, y, seed) * wide, grown);
    const [up, down] = [above[i], under[i]];
    if (down <= o + 2 || down < 12) return; // perto do chão: o piso fica exato
    const reach = (up <= o + 3 ? swell(x, y, seed) * clamp((up + down) / 130, 0.25) : swell(x, y, seed) * 0.6) * wide;
    if (o < reach) return paint(x, y, 1, reach - o, grown);
    if (grown > 24) drool(R, x, y, w, above, up + down, seed);
  });
}
/** Quanto a carne incha além do contorno (px) */
const swell = (x, y, seed) => 2 + Math.max(0, fbm(x, y, 34, seed + 9) * 26 - 8);

/** Fio de muco do trecho de teto em que (x, y) está, com uma gota na ponta */
function drool(R, x, y, w, above, free, seed) {
  const up = above[y * w + x];
  if (up > DROOL.max + 6) return;
  for (let k = Math.floor(x / DROOL.step) - 1; k <= Math.floor(x / DROOL.step) + 1; k++) {
    const row = y - up;
    if (hash(k, row, seed + 15) < 0.42) continue;
    const cx = Math.round((k + 0.15 + 0.7 * hash(k, row, seed + 16)) * DROOL.step);
    if (above[y * w + cx] !== up) continue;
    const long = (12 + hash(k, row, seed + 17) ** 2 * DROOL.max) * clamp(free / 260, 0.25);
    if (up > long) continue;
    const root = 5.5 * Math.max(0, 1 - up / 16) ** 1.6;
    const drop = 2.1 * Math.sqrt(Math.max(0, 1 - ((up - long + 3) / 3.4) ** 2));
    const r = Math.max(0.6 + root, drop);
    const u = (x + 0.5 - cx) / r;
    if (Math.abs(u) < 1) R.max(x, y, 6 + Math.sqrt(1 - u * u) * r, root > 1 ? 'gengiva' : 'muco');
  }
}

/** Piso tomado, entre x0 e x1 (px), na linha y0: uma beirada lisa e clara de gengiva que escorre pela frente da rocha */
export function fleshFloor(R, x0, x1, y0, taken, seed = 1) {
  R.area(x0, y0 - 3, x1, y0 + 34, (x, y) => {
    const d = taken(x, y0 + 6);
    if (d <= 0) return;
    const grown = smooth(0, 46, d);
    const v = y - y0;
    // Verrugas que passam da linha do piso, só no desenho
    const wart = hash(Math.floor(x / 9), y0, seed) < 0.24 ? Math.sin((((x % 9) + 0.5) / 9) * Math.PI) * 3 * grown : 0;
    if (v < -wart) return;
    const hang = (9 + (fbm(x, 1, 26, seed + y0) - 0.3) * 26 + (noise(x, 2, 7, seed + y0) - 0.5) * 5) * grown;
    if (v > hang || v > 30) return;
    const round = Math.sqrt(clamp((v + 1.5) / 4)) * 6;
    const curl = hang - v < 5 ? 1.2 * Math.sin(((hang - v) / 5) * Math.PI) - (1 - (hang - v) / 5) * 2 : 0;
    const fold = Math.sin(x * 0.5 + fbm(x, v, 20, seed) * 14) * 0.7 * smooth(4, 12, v);
    const mat = v < 3 ? 'gengiva' : fbm(x, y * 1.4, 18, seed + 3) > 0.62 ? 'tendao' : 'gengiva';
    R.set(x, y, 5 + round + curl + fold, mat, v < 2 ? 0.13 : 0.02 - 0.12 * smooth(6, 24, v));
  });
}

// ---------- dentes, garganta e costelas ----------
/** Dente curvo, com a gengiva em volta da raiz; `angle` = para onde aponta (rad) */
export function tooth(R, x, y, angle, long, r, { seed = 1, h0 = 8, bend = 0.34, gum = true } = {}) {
  const side = hash(seed, 1, 5) < 0.5 ? -1 : 1;
  const at = (k, off) => [x + Math.cos(angle) * long * k - Math.sin(angle) * off, y + Math.sin(angle) * long * k + Math.cos(angle) * off];
  const path = bezier(at(-0.12, 0), at(0.35, side * long * bend * 0.5), at(0.7, side * long * bend * 0.4), at(1, 0));
  const skinOf = (t, u) => (t < 0.2 + noise(u * 3, seed, 1, 4) * 0.12 ? 'dentina' : 'osso');
  taper(R, path, 0, 0, { h0, mat: skinOf, seed, grain: 0.7, radius: (t) => r * (1 - t ** 1.7) + 0.4 });
  // Colarinho redondo, que se perde na parede
  if (gum)
    taper(R, bezier(at(-0.34, 0), at(-0.16, 0), at(0, 0), at(0.17, 0)), 0, 0, {
      h0: h0 - 1,
      mat: 'gengiva',
      seed: seed + 3,
      radius: (t) => r * 1.7 * Math.sqrt(Math.sin(Math.PI * clamp(0.12 + t * 0.8))),
    });
}

/** Fileira de dentes de (xa, ya) a (xb, yb), virados para `angle`; `size` = [comprimento, raio na base] */
export function jaw(R, [xa, ya], [xb, yb], angle, { n = 6, size = [26, 6], seed = 1, h0 = 8 } = {}) {
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const k = 0.62 + 0.5 * hash(i, 1, seed);
    if (hash(i, 2, seed) < 0.1) continue; // caiu
    tooth(R, xa + (xb - xa) * t, ya + (yb - ya) * t, angle + (hash(i, 3, seed) - 0.5) * 0.4, size[0] * k, size[1] * (0.7 + 0.4 * k), {
      seed: seed * 7 + i,
      h0,
    });
  }
}

/** Goela vista de frente, entre x0 e x1 e de y0 a y1: anéis de músculo que se afundam no meio */
export function gullet(R, x0, x1, y0, y1, seed = 1) {
  const [cx, half] = [(x0 + x1) / 2, (x1 - x0) / 2];
  R.area(x0, y0, x1, y1, (x, y) => {
    const u = clamp((x + 0.5 - cx) / half, -1, 1);
    const s = (y - (1 - u * u) * 26 + (fbm(x, y, 40, seed) - 0.5) * 22) / 25;
    const [k, f] = [Math.floor(s), s - Math.floor(s)];
    const ring = Math.sin(Math.min(1, f * 1.2) * Math.PI) ** 0.7 * 6;
    const vein = Math.abs(fbm(x * 1.6, y, 30, seed + 5, 2) - 0.5) < 0.014;
    const mat = f > 0.86 ? 'carneEscura' : vein ? 'veia' : fbm(x, y, 20, seed + 7) > 0.66 ? 'tendao' : 'carne';
    R.set(
      x,
      y,
      6 - 8 * (1 - u * u) + ring + (vein ? 1.6 : 0) + (fbm(x, y, 8, seed + 3) - 0.5) * 1.5,
      mat,
      -0.2 * (1 - u * u) + (hash(k, 2, seed) - 0.5) * 0.1,
    );
  });
}

/** Osso com restos de carne grudados */
const remains =
  (seed, bone = 'ossada') =>
  (t, u) => {
    const left = noise(t * 26, u * 1.6 + seed, 1, seed + 3) + (t < 0.1 || t > 0.93 ? 0.35 : 0);
    return left > 0.86 ? 'carne' : left > 0.8 ? 'tendao' : bone;
  };
/**
 * Arco de duas costelas, como o de uma abóbada: sobem do piso em x0 e x1 e se encontram embaixo de uma vértebra, no teto.
 * `r` = grossura junto à vértebra.
 */
export function ribArch(R, x0, x1, top, floor, r = 10, { seed = 1, h0 = 6, tone = 0, foot = [floor, floor] } = {}) {
  const cx = (x0 + x1) / 2;
  if (!R.touches(x0 - 40, top - 20, x1 + 40, Math.max(...foot) + 10)) return;
  for (const [k, side] of [-1, 1].entries()) {
    const [fx, fy] = [k ? x1 : x0, foot[k] + 3];
    const [half, tall] = [Math.abs(fx - cx), fy - top];
    const path = bezier(
      [fx, fy],
      [fx + side * half * 0.16, fy - tall * 0.62],
      [fx - side * half * 0.04, top + tall * 0.02],
      [cx + side * r * 0.6, top + r * 0.9],
    );
    taper(R, path, 0, 0, {
      h0,
      tone,
      seed: seed + k,
      mat: remains(seed + k),
      grain: 2,
      radius: (t) => r * (0.62 + 0.38 * t + 0.4 * Math.exp(-((t / 0.03) ** 2)) + 0.05 * Math.sin(t * 40 + seed)),
    });
  }
}
/** Espinha deitada no teto, de x0 a x1, na linha y, com a carne aparecendo entre as vértebras de tamanho `s` */
export function backbone(R, x0, x1, y, s = 22, seed = 1) {
  if (!R.touches(x0 - s, y - s * 2, x1 + s, y + s * 2)) return;
  const path = curve([0, 0.2, 0.4, 0.6, 0.8, 1].map((t, i) => [x0 + (x1 - x0) * t, y + (hash(i, 1, seed) - 0.5) * 12]));
  taper(R, path, 0, 0, {
    h0: 4,
    seed,
    grain: 2,
    mat: (t, u) => (Math.abs(u) > 0.7 ? 'carneEscura' : Math.sin(t * path.length * 0.5) > 0.5 ? 'tendao' : 'gengiva'),
    radius: () => s * 0.5,
  });
  spine(R, path, s, { h0: 9, seed, mat: 'ossada' });
}

/** Tripa enrolada em curvas dentro da caixa (x0, y0)-(x1, y1); `r` = grossura */
export function gut(R, x0, y0, x1, y1, r = 9, seed = 1) {
  if (!R.touches(x0 - r, y0 - r, x1 + r, y1 + r)) return;
  const rows = Math.max(2, Math.floor((y1 - y0) / (r * 1.75)));
  const points = [];
  for (let k = 0; k <= rows; k++) {
    const y = y0 + ((y1 - y0) * k) / rows;
    const [a, b] = [x0 + hash(k, 1, seed) * (x1 - x0) * 0.24, x1 - hash(k, 2, seed) * (x1 - x0) * 0.24];
    points.push(
      ...(k % 2
        ? [
            [b, y],
            [(a + b) / 2, y + (hash(k, 3, seed) - 0.5) * r],
            [a, y],
          ]
        : [
            [a, y],
            [(a + b) / 2, y + (hash(k, 3, seed) - 0.5) * r],
            [b, y],
          ]),
    );
  }
  const path = curve(points);
  const beads = path.length / (r * 2.6);
  const mat = (t, u) => (Math.abs(u) > 0.93 ? 'carneEscura' : Math.abs(u - 0.4 + 0.2 * Math.sin(t * beads * 2.3)) < 0.08 ? 'veia' : 'gengiva');
  taper(R, path, 0, 0, {
    h0: 5,
    mat,
    seed,
    grain: 1,
    tone: -0.05,
    radius: (t) => r * (0.74 + 0.36 * Math.abs(Math.sin(t * beads * Math.PI)) ** 0.6),
  });
}

/** Tendões esticados do teto ao chão (ou entre dois pontos quaisquer): `lines` = [xa, ya, xb, yb, grossura] */
export function sinews(R, lines, seed = 1) {
  lines.forEach(([xa, ya, xb, yb, r], i) => {
    const bow = (hash(i, 1, seed) - 0.5) * 24;
    const path = bezier([xa, ya], [xa + bow, ya + (yb - ya) * 0.35], [xb + bow, ya + (yb - ya) * 0.65], [xb, yb]);
    taper(R, path, 0, 0, {
      h0: 10,
      mat: (t, u) => (Math.abs(u) > 0.5 ? 'carne' : 'tendao'),
      seed: seed + i,
      radius: (t) => r * (0.34 + 0.9 * Math.abs(t - 0.5) ** 1.3 * 2),
    });
  });
}

/**
 * Bolsa na parede com uma vítima dentro: um oval aceso por trás, o vulto encolhido contra a luz e a borda de carne.
 * `r` = meia largura; `kind` = 'knight' (elmo e espada) ou 'monk' (capuz)
 */
export function pod(R, cx, cy, r, { kind = 'knight', seed = 1 } = {}) {
  const tall = r * 1.5;
  if (!R.touches(cx - r - 14, cy - tall - 14, cx + r + 14, cy + tall + 14)) return;
  R.area(cx - r - 13, cy - tall - 13, cx + r + 14, cy + tall + 14, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const wob = (fbm(x, y, 22, seed) - 0.5) * 0.24;
    const d = Math.hypot(dx / r, dy / tall) + wob;
    const out = (d - 1) * r;
    if (out > 12) return;
    if (d > 1) {
      // Lábio de carne, com pregas em volta
      const a = Math.atan2(dy / tall, dx / r);
      const pleat = Math.sin(a * 17 + seed) * 1.1;
      return R.max(x, y, 9 + Math.sin(((out + 1) / 13) * Math.PI) * 4 + pleat, pleat > 0.8 ? 'tendao' : 'gengiva', -0.02);
    }
    // Vulto: cabeça baixa, ombros, braços cruzados, joelhos dobrados
    const s = r / 30;
    const [u, v] = [dx / s, dy / s];
    // Cabeça caída para a frente, corpo curvado, braços pendentes e joelhos dobrados
    const nod = u - 3;
    const helm = Math.hypot(nod / 5.6, (v + 21) / 6.6) < 1 || (Math.abs(nod) < 1.1 && v > -31 && v < -24);
    const head = kind === 'knight' ? helm : Math.hypot(nod, (v + 19) * 0.8) < 7 || (Math.abs(nod) < 3.6 + (v + 28) * 0.35 && v > -29 && v < -16);
    const lean = u + (v + 2) * (v + 2) * 0.012 - 1;
    const body = v >= -17 && v < 13 && Math.abs(lean) < 8.6 + Math.sin((v + 17) * 0.13) * 3;
    const arm = v > -13 && v < 15 && Math.abs(Math.abs(lean + 1) - 11.5 - Math.sin((v + 13) * 0.11) * 1.4) < 2.1;
    const legs = v >= 9 && v < 32 && Math.abs(Math.abs(u - 4 * Math.sin((v - 9) * 0.14)) - 4.2) < 3.3 - (v - 9) * 0.05;
    const blade = kind === 'knight' && Math.abs(u + 16.5 - v * 0.1) < 1.2 && v > 6 && v < 36;
    const veil = Math.abs(fbm(x, y, 24, seed + 5, 2) - 0.5) < 0.02; // veias da pele esticada
    const shade = head || body || arm || legs || blade;
    R.set(
      x,
      y,
      2 + Math.sqrt(Math.max(0, 1 - d * d)) * 5,
      shade ? 'carneEscura' : veil ? 'veia' : 'membrana',
      shade ? -0.26 : 0.34 - d * d * 0.62 + (fbm(x, y, 14, seed + 2) - 0.5) * 0.24,
    );
  });
}

// ---------- olhos ----------
/** Pálpebras de carne em volta de um olho de raio `r` (o olho em si é animado: `eyeball`) */
export function socket(R, cx, cy, r, seed = 1) {
  const reach = r * 0.9 + 9;
  if (!R.touches(cx - r - reach, cy - r - reach, cx + r + reach, cy + r + reach)) return;
  R.area(cx - r - reach, cy - r - reach, cx + r + reach + 1, cy + r + reach + 1, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const d = Math.hypot(dx, dy * 1.22) + (fbm(x, y, 20, seed) - 0.5) * 7;
    const out = d - r * 0.92;
    if (out > reach) return;
    const fade = 1 - smooth(reach * 0.55, reach, out);
    if (fade <= 0) return;
    // Pregas em anéis, mais fundas perto do olho
    const fold = Math.sin(out * (0.62 - 0.002 * r)) * 2.2 * Math.exp(-Math.max(0, out) / (r + 8));
    const brow = dy < 0 ? 1.8 * Math.exp(-(((out - 5) / 6) ** 2)) : 0;
    R.touch(x, y, {
      sink: out < 0 ? 5 : -(3 + fold * 1.6 + brow) * fade,
      mat: out < 0 ? 'breu' : fold < -0.7 ? 'carneEscura' : out < 4 ? 'gengiva' : 'carne',
      tone: -0.08 * fade,
    });
  });
}

/**
 * Um olho aberto: globo amarelado com veias, íris acesa e pupila em fenda. `look` = [x, y] de -1 a 1; `open` = abertura das
 * pálpebras (0 a 1)
 */
export function eyeball(R, cx, cy, r, { look: [lx, ly] = [0, 0], open = 1, seed = 1 } = {}) {
  const flat = 1.22; // mais largo que alto
  const [ix, iy, ir] = [cx + lx * r * 0.4, cy + ly * r * 0.26, r * 0.47];
  R.area(cx - r - 2, cy - r - 2, cx + r + 3, cy + r + 3, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const d = Math.hypot(dx, dy * flat) / r;
    if (d >= 1) return;
    const u = dx / r;
    // As pálpebras fecham de cima (mais) e de baixo
    const lid = (r / flat) * Math.sqrt(Math.max(0, 1 - u * u));
    const [upper, lower] = [-lid * (open * 1.86 - 0.86), lid * (0.4 + 0.6 * open)];
    const h = 4 + Math.sqrt(1 - d * d) * r * 0.62;
    if (dy < upper || dy > lower) {
      const rim = Math.min(Math.abs(dy - upper), Math.abs(dy - lower));
      return R.set(x, y, h + 2.2, rim < 1.5 ? 'gengiva' : 'carne', (rim < 1.5 ? 0.06 : -0.03) + (fbm(x, y, 7, seed) - 0.5) * 0.1);
    }
    const [px, py] = [x + 0.5 - ix, y + 0.5 - iy];
    const p = Math.hypot(px, py);
    const slit = Math.hypot(px / (ir * 0.24 + 0.4), py / (ir * 0.86)) < 1;
    if (slit) return R.set(x, y, h, 'breu', -0.1);
    if (p < ir) {
      const ray = noise((Math.atan2(py, px) * 14) / Math.PI + 40, 1, 1, seed);
      return R.set(x, y, h + 0.6, 'iris', p > ir - 1.2 ? -0.42 : 0.3 - (p / ir) * 0.42 + (ray - 0.5) * 0.3);
    }
    const a = Math.atan2(dy * flat, dx);
    const vein = r > 13 && Math.abs(noise(a * 5 + 30, d * 3, 1, seed + 2) - 0.5) < 0.07 && d > 0.52;
    const glint = r > 8 && Math.hypot(dx + r * 0.42, dy + r * 0.36) < r * 0.1 + 0.4;
    R.set(x, y, h, vein ? 'sangue' : 'globo', glint ? 0.4 : -d * d * 0.2 + (dy < upper + 2.5 ? -0.16 : 0.04));
  });
}
/** Quadros de cada olho: as 9 direções (linha por linha), meio fechado e fechado */
export const EYE_FRAMES = [...[-1, 0, 1].flatMap((ly) => [-1, 0, 1].map((lx) => ({ look: [lx, ly] }))), { open: 0.42 }, { open: 0 }];

// ---------- coração ----------
/** Ponto do coração (medidas em raios a partir do centro) → px */
const heartAt =
  (cx, cy, r) =>
  ([u, v]) => [cx + u * r, cy + v * r];
/** Por onde correm as artérias que brilham: do sulco do meio para os lados */
const CORONARIES = [
  [
    [-0.04, -0.4],
    [-0.12, -0.06],
    [0.0, 0.4],
    [0.2, 0.84],
    [0.42, 1.12],
  ],
  [
    [-0.1, -0.14],
    [-0.4, -0.02],
    [-0.66, 0.26],
    [-0.6, 0.6],
  ],
  [
    [-0.05, 0.2],
    [-0.3, 0.36],
    [-0.34, 0.66],
    [-0.1, 0.9],
  ],
  [
    [-0.08, -0.12],
    [0.34, -0.04],
    [0.68, 0.2],
    [0.82, 0.58],
  ],
  [
    [0.08, 0.5],
    [0.4, 0.46],
    [0.6, 0.72],
    [0.6, 1.0],
  ],
  [
    [0.38, -0.02],
    [0.62, -0.14],
    [0.86, 0.0],
  ],
];
/**
 * Vasos grossos que prendem o coração (centro, raio) ao teto `top` e às paredes; ficam parados, atrás dele. `reach` = até
 * onde vão para os lados (em raios).
 */
export function vessels(R, cx, cy, r, top, { seed = 1, reach = 3.4 } = {}) {
  const at = heartAt(cx, cy, r);
  const up = (top - cy) / r;
  const vessel = (points, r0, r1, mat, tone = 0) => {
    const path = curve(points.map(at));
    // Anéis de músculo, uns fundos e outros quase apagados
    const turns = (t) => (t * path.length * 0.42 + Math.sin(t * 30) * 1.4) / (2 * Math.PI);
    const ring = (t) => Math.sin(turns(t) * 2 * Math.PI);
    const deep = (t) => ring(t) < -0.93 && hash(Math.floor(turns(t)), points.length, seed) < 0.5;
    taper(R, path, 0, 0, {
      h0: 5,
      tone,
      seed,
      grain: 1.8,
      mat: (t, u) => (Math.abs(u - 0.34 + 0.14 * Math.sin(t * 22)) < 0.06 ? 'veia' : deep(t) ? 'carneEscura' : mat),
      radius: (t) => r * (r0 + (r1 - r0) * t) * (1 + 0.05 * ring(t)),
    });
  };
  /** Trecho que sobe até o teto, serpenteando em volta de `u` */
  const climb = (u, sway) => [
    [u + sway, up * 0.42],
    [u - sway * 0.8, up * 0.72],
    [u + sway * 0.5, up],
  ];
  vessel([[-0.62, -0.3], [-0.74, -0.84], [-0.7, -1.3], ...climb(-1.2, -0.34)], 0.19, 0.25, 'veiaGrossa', -0.06);
  vessel([[-0.16, -0.3], [-0.26, -0.8], [0.02, -1.24], ...climb(-0.1, 0.4)], 0.2, 0.22, 'gengiva', -0.05);
  vessel([[0.1, -0.3], [0.16, -0.94], [0.5, -1.2], [0.86, -1.0], [1.2, -1.4], ...climb(1.5, 0.36)], 0.24, 0.27, 'gengiva');
  vessel(
    [
      [0.5, -0.46],
      [1.0, -0.66],
      [1.6, -0.36],
      [2.4, -0.7],
      [reach, -0.3],
    ],
    0.15,
    0.07,
    'gengiva',
    -0.06,
  );
  vessel(
    [
      [0.5, 0.3],
      [1.1, 0.44],
      [1.7, 0.2],
      [2.3, 0.62],
      [reach, 0.9],
    ],
    0.12,
    0.05,
    'veiaGrossa',
    -0.08,
  );
  vessel(
    [
      [-0.56, -0.42],
      [-1.1, -0.6],
      [-1.7, -0.28],
      [-2.4, -0.56],
      [-reach, -0.1],
    ],
    0.15,
    0.07,
    'veiaGrossa',
    -0.06,
  );
  vessel(
    [
      [-0.5, 0.3],
      [-1.0, 0.56],
      [-1.8, 0.4],
      [-2.4, 0.86],
      [-reach, 1.0],
    ],
    0.12,
    0.05,
    'gengiva',
    -0.08,
  );
  vessel(
    [
      [0.2, 0.9],
      [0.5, 1.4],
      [0.3, 1.8],
      [0.7, 2.3],
    ],
    0.11,
    0.04,
    'gengiva',
    -0.08,
  );
}
/**
 * O coração; `beat` = quanto está contraído (0 a 1): encolhe no meio, incha nas aurículas e as artérias acendem.
 */
export function heart(R, cx, cy, r, beat = 0, seed = 1) {
  const at = heartAt(cx, cy, r);
  const [pump, fill] = [1 - 0.1 * beat, 1 + 0.12 * beat];
  /** Bojos: centro, raios, inclinação (rad) e altura */
  const lobes = [
    [-0.56, -0.42, 0.42 * fill, 0.3 * fill, 0.7, 0.4],
    [-0.3, -0.52, 0.24 * fill, 0.2 * fill, 0, 0.42],
    [0.42, -0.46, 0.4 * fill, 0.24 * fill, -0.3, 0.38],
    [-0.28, 0.08, 0.66 * pump, 0.76 * pump, 0.1, 0.62],
    [0.2, 0.26, 0.7 * pump, 0.98 * pump, -0.42, 0.74],
    [0.42, 0.66, 0.4 * pump, 0.56 * pump, -0.5, 0.6],
  ];
  R.area(cx - r * 1.3, cy - r * 1.1, cx + r * 1.3, cy + r * 1.4, (x, y) => {
    const [px, py] = [(x + 0.5 - cx) / r, (y + 0.5 - cy) / r];
    let best = -1;
    let which = 0;
    lobes.forEach(([lx, ly, rx, ry, turn, tall], k) => {
      const [dx, dy] = [px - lx, py - ly];
      const [u, v] = [(dx * Math.cos(turn) + dy * Math.sin(turn)) / rx, (dy * Math.cos(turn) - dx * Math.sin(turn)) / ry];
      const q = u * u + v * v;
      if (q < 1 && Math.sqrt(1 - q) * tall > best) [best, which] = [Math.sqrt(1 - q) * tall, k];
    });
    if (best < 0) return;
    // Feixes compridos, tortos e de larguras diferentes, que descem até a ponta; gordura só no sulco de cima
    const swirl = px * 3.4 + py * 1.1 + (fbm(px * 60, py * 60, 40, seed + 3) - 0.5) * 6;
    const fiber = Math.abs((swirl - Math.floor(swirl)) * 2 - 1);
    const groove = Math.abs(py + 0.26 + px * 0.12);
    const mat = groove < 0.16 && fbm(px * r, py * r, 13, seed + 6) > 0.46 + groove ? 'gordura' : fiber > 0.93 ? 'carneEscura' : 'coracao';
    const lumps = (fbm(px * r, py * r, 26, seed + 8) - 0.5) * 7;
    R.max(
      x,
      y,
      5 + best * r * 0.62 - fiber ** 3 * 2.4 + lumps + (fbm(px * r, py * r, 8, seed) - 0.5) * 1.6,
      mat,
      -0.06 + 0.1 * beat + (which < 3 ? -0.05 : 0),
    );
  });
  for (const [k, line] of CORONARIES.entries()) {
    const pulled = line.map(([u, v]) => [0.02 + (u - 0.02) * pump, 0.1 + (v - 0.1) * pump]);
    ridge(R, curve(pulled.map(at)), k ? 2.6 : 3.8, 'lume', -0.34 + 0.62 * beat);
  }
}
/** Cordão em relevo que acompanha a superfície já pintada, afinando para a ponta */
function ridge(R, points, r, mat, tone) {
  points.forEach(([px, py], k) => {
    const here = r * (1 - (k / points.length) * 0.65);
    R.area(px - here - 1, py - here - 1, px + here + 2, py + here + 2, (x, y) => {
      const d = Math.hypot(x + 0.5 - px, y + 0.5 - py) / here;
      const i = R.at(x, y);
      if (d < 1 && R.mat[i] && R.mat[i] !== R.id(mat)) {
        R.height[i] += Math.sqrt(1 - d * d) * here * 0.7;
        R.mat[i] = R.id(mat);
        R.tone[i] = tone + 0.16 - d * 0.42;
      }
    });
  });
}
/** Quadros de uma batida: contração (0 a 1) de cada um, com o segundo toque mais fraco */
export const BEAT = [0, 0.4, 1, 0.5, 0.72, 0.36, 0.14, 0.04, 0, 0];
