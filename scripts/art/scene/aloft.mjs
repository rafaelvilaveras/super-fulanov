// Peças das Ruínas Suspensas (rooms/ruinas.mjs): a catedral que se partiu e ficou pendurada no céu. O embasamento, que é o
// sólido do jogo, com a cripta desfeita embaixo dele (a pele `adrift` de skins.mjs), a rosácea gigante, a travessa de pedra
// que serve de plataforma e a árvore de folhas vermelhas.
import { arch, crack } from './architecture.mjs';
import { clamp, fbm, hash, noise, smooth } from './noise.mjs';
import { curve, taper } from './organic.mjs';
import { chain, root } from './ornaments.mjs';
import { TILE as T } from './plan.mjs';
import { masonry, stoneFace } from './relief.mjs';

const TAU = Math.PI * 2;

// ---------- o embasamento ----------
/** Altura do que é sólido no jogo */
const SLAB = 2 * T;
/** Faixa de quadrifólios entre duas molduras, da linha `y0` para baixo; aqui e ali um painel caiu e mostra as pedras */
function plinth(R, x0, x1, y0, stones, seed) {
  const step = (x1 - x0) / Math.round((x1 - x0) / 47);
  R.area(x0, y0, x1, y0 + SLAB, (x, y) => {
    const v = y - y0;
    const edge = Math.min(x - x0, x1 - 1 - x);
    // Quinas gastas; em cima fica reto, porque é onde se pisa
    if (v > 12 && edge < (fbm(x, y, 9, seed) - 0.34) * 11) return;
    const grain = (fbm(x, y, 8, seed + 1) - 0.5) * 1.3;
    const damp = fbm(x, y * 0.35, 46, seed + 2) > 0.62;
    const skin = damp ? 'pedraUmida' : 'pedraClara';
    if (v < 13) return R.set(x, y, 5, 'pedraClara', -0.1);
    const joint = (x + 2000 + Math.floor(hash(seed, 3) * 40)) % 58 < 1 ? 1.5 : 0;
    if (v < 22) return R.set(x, y, 7.6 - (v - 13) * 0.42 - joint + grain, skin, -0.05 - (v - 13) * 0.008);
    if (v < 25) return R.set(x, y, 4.8 + (v === 23 ? 0.9 : 0) - joint + grain * 0.6, skin, 0);
    if (v > 53) {
      const round = Math.sqrt(Math.max(0, 1 - ((v - 58) / 5) ** 2)) * 3.4;
      return R.set(x, y, 3 + round - joint + grain, skin, -0.04);
    }
    const u = ((x + 0.5 - x0) % step) - step / 2;
    const k = Math.floor((x + 0.5 - x0) / step);
    const w = v - 39.5;
    if (hash(k, 4, seed) < 0.17) {
      const b = stones(x, y);
      return R.set(x, y, 0.5 + stoneFace(b, x, y, seed, 1.1), b.d <= 0 ? 'junta' : 'pedra', (hash(b.id, 10, seed) - 0.5) * 0.12 - 0.1);
    }
    if (Math.abs(u) > step / 2 - 2.6) return R.set(x, y, 4.6 - Math.abs(Math.abs(u) - step / 2) * 0.6 + grain * 0.5, skin, 0.02);
    // Quatro lóbulos furados, com um botão no meio
    const lobe = Math.min(...[[6.2, 0], [-6.2, 0], [0, 6.2], [0, -6.2]].map(([a, b]) => Math.hypot(u - a, w - b))) - 6.6;
    if (lobe < -1.4) return R.set(x, y, Math.hypot(u, w) < 2.6 ? 1.6 : -3.4 + grain * 0.6, 'pedraUmida', Math.hypot(u, w) < 2.6 ? 0 : -0.2);
    if (lobe < 1.7) return R.set(x, y, 4.2 + grain * 0.4, skin, 0.05);
    // Os cantos do painel, com uma folhinha
    const corner = Math.hypot(Math.abs(u) - 15.5, Math.abs(w) - 9.4) - 2.8;
    R.set(x, y, corner < 0 ? 3.4 : 1.6 + grain, skin, corner < 0 ? 0.02 : -0.08);
  });
}

/**
 * A cripta que ficou presa embaixo: pilares grossos com meio arco de cada lado, tudo se desfazendo pedra por pedra.
 * `piers` = [x do meio (px), meia largura, até onde desce (px)][]; `spring` = quanto abaixo da laje os arcos nascem
 */
function undercroft(R, x0, x1, y0, piers, stones, seed, { spring = 92, dark = 0 } = {}) {
  const deep = Math.max(...piers.map(([, , d]) => d)) + 60;
  const top = y0 - 3;
  /** Até onde a pedra desce na coluna `x`: pontas nos pilares, nada entre eles */
  const line = (x) =>
    y0 +
    piers.reduce((most, [cx, half, d]) => {
      const u = Math.abs(x - cx) / (half * 1.28);
      return Math.max(most, u > 1 ? -99 : d * (1 - u ** 2.4 * 0.62));
    }, 16);
  const arcs = [];
  const ends = [[x0 - piers[0][0] + piers[0][0] - 2, 0, 0], ...piers, [x1 + 2, 0, 0]];
  ends.slice(1).forEach(([bx, bh], i) => {
    const [ax, ah] = ends[i];
    const [l, r] = [ax + ah, bx - bh];
    // Nas duas pontas só há metade do arco: o resto caiu
    if (!ah) arcs.push([r - 78, 78]);
    else if (!bh) arcs.push([l + 78, 78]);
    else arcs.push([(l + r) / 2, (r - l) / 2]);
  });
  R.area(x0 + 3, top, x1 - 3, y0 + deep, (x, y) => {
    const v = y - y0;
    const b = stones(x, y);
    const [cx, cy] = [x + (0.5 - b.u) * b.w, y + (0.5 - b.v) * b.h];
    const pier = piers.some(([px, half]) => Math.abs(cx - px) < half * 1.28);
    const limit = pier ? line(cx) : y0 + spring + 6;
    const loose = limit - cy;
    if (loose < 0 || (pier && loose < 34 && hash(b.id, 13, seed) < 0.3)) return;
    if (!pier && hash(b.id, 14, seed) < 0.1 && v > 20) return;
    const mat = b.d <= 0 ? 'junta' : hash(b.id, 8, seed) < 0.2 ? 'pedraClara' : fbm(x, y * 0.5, 50, seed + 3) > 0.6 ? 'pedraUmida' : 'pedra';
    // A luz vem de cima: embaixo da laje e nas pontas é mais escuro
    const tone = -0.26 * smooth(30, 0, v) - 0.2 * smooth(40, deep, v) - dark + (hash(b.id, 10, seed) - 0.5) * 0.14;
    R.set(x, y, 2.4 + stoneFace(b, x, y, seed, 1), mat, tone);
  });
  for (const [cx, half] of arcs) {
    const rise = Math.min(spring - 16, half * 0.92);
    const gap = arch(R, Math.round(cx), y0 + spring, Math.round(half), Math.round(rise), y0 + spring + 30, { seed: seed + Math.round(cx), h0: 3, band: 15, tone: -0.06 - dark });
    R.area(cx - half - 1, y0, cx + half + 2, y0 + deep, (x, y) => gap(x + 0.5, y + 0.5) > 0 && R.clear(x, y));
  }
  // Os arcos das pontas acabam no ar, e as aduelas de alguns já se foram
  R.area(x0 - 200, y0, x1 + 200, y0 + deep, (x, y) => {
    const b = stones(x, y);
    const [cx, cy] = [x + (0.5 - b.u) * b.w, y + (0.5 - b.v) * b.h];
    const side = Math.min(cx - x0, x1 - cx);
    const ragged = side < 8 + (cy - y0) * 0.62 + hash(b.id, 15, seed) * 16 && !piers.some(([px, half]) => Math.abs(cx - px) < half);
    if (x < x0 + 2 || x >= x1 - 2 || ragged || cy > line(cx) + spring) R.clear(x, y);
  });
}

/**
 * Pele do pedaço de catedral que ficou no ar. `slab` = o sólido do mapa, em tiles [x0, y0, x1, y1]; `piers` = os pilares
 * da cripta desfeita embaixo dele: [coluna, meia largura (px), até onde desce (px)]
 */
export function adrift(R, look, { slab: [x0, y0, x1], piers }) {
  const seed = look.seed + x0;
  const stones = masonry(look.seed + 7, look.rockStones);
  const [a, b, y] = [x0 * T, x1 * T, y0 * T];
  const feet = piers.map(([c, half, deep]) => [Math.round(c * T), half, deep]);
  undercroft(R, a, b, y + SLAB, feet, stones, seed);
  for (const [cx, half, deep] of feet) {
    for (let i = 0; i < 5; i++) {
      const x = Math.round(cx + (hash(cx, i, seed) - 0.5) * half * 1.9);
      root(R, x, y + SLAB + Math.round(deep * (0.5 + hash(cx, i + 9, seed) * 0.34)), 26 + hash(cx, i + 19, seed) * 62, 1.4 + hash(cx, i + 29, seed) * 1.8, cx + i);
    }
    const x = Math.round(cx + (hash(cx, 41, seed) - 0.5) * half);
    chain(R, x, y + SLAB + Math.round(deep * 0.72), y + SLAB + deep + 26 + Math.round(hash(cx, 43, seed) * 44), 4);
  }
  plinth(R, a, b, y, stones, seed);
  for (let i = 0; i < (b - a) / 150; i++) crack(R, a + 40 + hash(i, 1, seed) * (b - a - 80), y + 13, 34 + hash(i, 2, seed) * 30, seed + i, 2, hash(i, 3, seed) < 0.5 ? 1 : -1);
}

/** Os mesmos pilares, mais atrás (na parede do fundo): dão espessura ao pedaço */
export function hindcroft(R, look, { slab: [x0, y0, x1], piers }, dx, dy) {
  const stones = masonry(look.seed + 9, look.wallStones);
  const feet = piers.map(([c, half, deep]) => [Math.round(c * T) + dx, half * 0.8, deep * 0.72]);
  undercroft(R, x0 * T + 10, x1 * T - 10, (y0 + 2) * T + dy, feet, stones, look.seed + x0 + 5, { spring: 78, dark: 0.12 });
}

/** Toco de coluna que serve de cobertura: ocupa de y0 a y1 inteiro, com o capitel onde se pode subir */
export function stump(R, cx, y0, y1, half, seed) {
  R.area(cx - half - 2, y0, cx + half + 2, y1, (x, y) => {
    const u = x + 0.5 - cx;
    const [v, up] = [y - y0, y1 - 1 - y];
    let [r, extra, tone] = [half - 5, 0, 0];
    if (v < 7) [r, extra, tone] = [half + 1, 2 - (v ? 0 : 0.6), v < 2 ? 0.12 : 0.02];
    else if (v < 20) r = half - 5 + 5 * (1 - (v - 7) / 13) ** 1.6;
    else if (v < 23) [r, extra] = [half - 3.4, 1];
    else if (up < 8) [r, extra] = [half + 1, 1.4 + (up === 7 ? -1 : 0)];
    else if (up < 14) [r, extra] = [half - 2 - Math.abs(up - 11) * 0.4, 1];
    if (Math.abs(u) > r) return;
    const square = v < 7 || up < 8;
    const flute = square || v < 23 || up < 14 ? 0 : Math.cos(Math.asin(clamp(u / r, -1, 1)) * 6) * 1.1;
    const leaf = v >= 7 && v < 20 ? Math.cos((u / r) * 7 + (v > 13 ? 1.6 : 0)) * 1.3 : 0;
    const chip = fbm(x, y, 11, seed) > 0.7 && !square ? 2 : 0;
    const h = 4 + (square ? half * 0.55 : Math.sqrt(1 - (u / (r + 0.3)) ** 2) * half * 0.8) + extra + flute + leaf - chip + (fbm(x, y, 7, seed + 1) - 0.5) * 1.3;
    R.max(x, y, h, fbm(x, y * 0.5, 30, seed + 2) > 0.62 ? 'pedraUmida' : 'pedraClara', tone);
  });
}

// ---------- a rosácea ----------
/** Distância até o meio do traço → altura de uma vara redonda de meia grossura `half` (null = fora dela) */
const bar = (d, half) => (d >= half ? null : Math.sqrt(1 - (d / half) ** 2) * half * 0.9);
/**
 * Rosácea gigante partida: aro de aduelas, uma roda de `n` círculos com cinco lóbulos, pétalas entre colunelos e o cubo.
 * `lost` = [de, até] em voltas (0 = direita, no sentido do relógio): o trecho que caiu; `glass` = cores dos cacos de vitral
 */
export function wheel(R, cx, cy, r, { n = 12, seed = 1, lost = [0.8, 0.93], glass = ['vidroAmbar', 'vidroVermelho', 'vidroAzul'] } = {}) {
  if (!R.touches(cx - r - 2, cy - r - 2, cx + r + 2, cy + r + 2)) return;
  const rim = r * 0.893;
  const [hub, core] = [r * 0.25, r * 0.17];
  const lobe = r * 0.168; // raio dos círculos
  const orbit = rim - lobe - 5;
  const neck = orbit - lobe; // onde os colunelos encontram os círculos
  const blocks = Math.round((TAU * r) / 27);
  /** Quanto falta para o trecho caído (em voltas; negativo = dentro dele) */
  const past = (turn) => {
    const mid = (lost[0] + lost[1]) / 2;
    const off = Math.abs(((turn - mid + 1.5) % 1) - 0.5);
    return off - (lost[1] - lost[0]) / 2;
  };
  R.area(cx - r - 1, cy - r - 1, cx + r + 2, cy + r + 2, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const p = Math.hypot(dx, dy);
    if (p > r) return;
    const turn = (Math.atan2(dy, dx) / TAU + 1) % 1;
    const grain = (fbm(x, y, 7, seed) - 0.5) * 1.6;
    const damp = fbm(x, y * 0.6, 60, seed + 1) > 0.62;
    const skin = damp ? 'pedraUmida' : 'pedraClara';
    if (p >= rim - 2) {
      const f = (turn * blocks) % 1;
      const k = Math.floor(turn * blocks);
      if (past((k + 0.5) / blocks) < (hash(k, 1, seed) - 0.5) * 0.016) return;
      const v = p - rim;
      const joint = f * ((TAU * p) / blocks) < 1.2 ? 1.8 : 0;
      const w = r - rim;
      // Do vão para fora: filete, toro e a face das aduelas com a moldura de fora
      const h = v < 3 ? 3 : v < w * 0.42 ? 3.4 + (bar(Math.abs(v - 3 - w * 0.18), w * 0.19) ?? 0) * 1.1 : v > w - 6 ? 7 : 4.4 + (hash(k, 2, seed) - 0.5) * 1.6;
      const chip = hash(k, 3, seed) < 0.2 && fbm(x, y, 9, seed + 5) > 0.6 ? 2.4 : 0;
      return R.set(x, y, h - joint - chip + grain, hash(k, 4, seed) < 0.24 ? 'pedra' : skin, (hash(k, 5, seed) - 0.5) * 0.12);
    }
    // O que a queda do aro levou junto: some aos poucos a partir do trecho caído, e aqui e ali no resto
    const worn = fbm(x, y, 44, seed + 7) + 0.5 * smooth(0.06, -0.03, past(turn)) * smooth(hub, rim, p);
    if (worn > 0.8) return;
    const cell = 1 / n;
    /** Ângulo até o eixo da pétala mais próxima (cada círculo fica no eixo de uma) */
    const axis = (Math.round(turn / cell) * cell - turn) * TAU;
    const [along, across] = [p * Math.cos(axis), Math.abs(p * Math.sin(axis))];
    const id = Math.round(turn / cell) % n;
    const ring = Math.hypot(along - orbit, across) - lobe;
    const tan = Math.tan((cell * TAU) / 2);
    const spoke = (along * tan - across) * Math.cos((cell * TAU) / 2);
    let h = null;
    const raise = (d, half, h0) => {
      const v = bar(d, half);
      if (v !== null && (h === null || h0 + v > h)) h = h0 + v;
    };
    if (p < hub + 9) {
      raise(Math.abs(p - hub), 8, 2.5);
      raise(Math.abs(p - core), 3.4, 1.5);
      if (p < core) {
        // Estrela de seis lóbulos em volta do botão do meio
        const a = ((turn * 6) % 1) / 6 - 1 / 12;
        raise(Math.abs(Math.hypot(p * Math.cos(a * TAU) - core * 0.56, p * Math.sin(a * TAU)) - core * 0.33), 2.4, 1);
        if (p < core * 0.24) h = 5 + Math.sqrt(1 - (p / (core * 0.24)) ** 2) * 4;
      } else if (p < hub) {
        const a = ((turn * n) % 1) / n - 0.5 / n;
        raise(Math.abs(p * Math.sin(a * TAU)) , 2.4, 1);
      }
    } else {
      // Colunelos: base junto ao cubo, capitel onde encontram os círculos
      const cap = p > neck - 13 && p < neck - 2 ? 2.4 + (p - neck + 13) * 0.18 : p < hub + 20 ? 2 : 0;
      raise(spoke, (p > neck ? 3.6 : 4.8) + cap, 2 + cap * 0.4);
      raise(Math.abs(ring), 5.2, 3);
      if (ring < 0) {
        // Cinco lóbulos, com as pontas viradas para dentro
        const [a, b] = [Math.atan2(across, along - orbit), Math.hypot(along - orbit, across)];
        const five = ((a / TAU) * 5 + 5.5) % 1 - 0.5;
        const foil = Math.hypot(b * Math.cos((five * TAU) / 5) - lobe * 0.46, b * Math.sin((five * TAU) / 5)) - lobe * 0.4;
        if (foil > 0 && ring < -4 && b > lobe * 0.3) h = Math.max(h ?? -9, 1.6 - Math.min(2, foil * 0.3));
        raise(Math.abs(foil), 2.6, 1.6);
      } else if (p < neck + 4) {
        // Arco no alto de cada pétala, com a ponta para fora
        const [from, wide] = [neck - lobe * 0.95, along * tan - 5];
        const v = clamp((along - from) / (lobe * 0.86), 0, 1);
        if (along > from) raise(Math.abs(across - wide * Math.sqrt(1 - v ** 1.8)), 3, 1);
      }
    }
    if (h !== null) {
      // Emendas das peças: no anel do cubo e em cada círculo
      const around = p < hub + 9 ? ((turn * 18) % 1) * (p / 18) * TAU : ring > -6 && ring < 6 ? (((Math.atan2(across, along - orbit) / TAU + 1) * 9) % 1) * (lobe / 9) * TAU : 9;
      return R.set(x, y, h + grain * 0.9 - (around < 1.1 ? 1.5 : 0), skin, p < hub + 9 ? 0 : (hash(id, 6, seed) - 0.5) * 0.06);
    }
    // Cacos de vitral agarrados à pedra: anéis e gomos em volta do meio de cada vão, com chumbo entre eles
    const inFoil = ring < 0 || p < hub;
    const left = fbm(x, y, 24, seed + 11) + (inFoil ? 0.09 : -0.08) + (hash(id, 8, seed) - 0.5) * 0.3;
    if (left < 0.57) return;
    const signed = p * Math.sin(axis);
    const [q, round, gores] = ring < 0 ? [Math.hypot(along - orbit, across), Math.atan2(signed, along - orbit) / TAU + 1, 15] : [p, turn, p < hub ? 24 : n * 4];
    const hoop = Math.floor(q / 11);
    const gore = Math.floor(round * gores + (hoop % 2) * 0.5);
    const lead = q % 11 < 1.1 || (((round * gores + (hoop % 2) * 0.5) % 1) / gores) * TAU * q < 1.1;
    if (lead) return R.set(x, y, 0, 'breu');
    const color = ring < 0 ? glass[hoop < 1 ? 0 : hoop % 2 ? 1 : 2] : p < hub ? glass[hoop % 3] : glass[gore % 4 === 0 || gore % 4 === 3 ? 2 : 1];
    R.set(x, y, 0.4, color, (hash(gore, hoop + id * 7, seed + 14) - 0.5) * 0.26 - 0.2);
  });
}

/**
 * Travessa de pedra entre x0 e x1, com a linha `y` onde se pisa: quina clara, moldura e uma renda de arquinhos pendurada;
 * cintas de ferro a cada poucos passos
 */
export function transom(R, x0, x1, y, seed) {
  const n = Math.max(1, Math.round((x1 - x0) / 30));
  const step = (x1 - x0) / n;
  R.area(x0 - 5, y, x1 + 5, y + 34, (x, yy) => {
    const v = yy - y;
    const inset = v < 6 ? 0 : v < 13 ? 3 : 6;
    if (Math.min(x - x0 + 5, x1 + 4 - x) < inset) return;
    const grain = (fbm(x, yy, 8, seed) - 0.5) * 1.2;
    const damp = fbm(x, yy * 0.5, 40, seed + 2) > 0.62 ? 'pedraUmida' : 'pedraClara';
    const joint = (x - x0 + 400) % 74 < 1 ? 1.6 : 0;
    if (v < 6) return R.max(x, yy, 9 - (v ? 0 : 1) - joint + grain * 0.5, 'pedraClara', v < 2 ? 0.16 : 0.04);
    if (v < 13) return R.max(x, yy, 6 + Math.sin(((v - 6) / 7) * Math.PI) * 2 - joint + grain, damp, -0.06);
    // Renda: arquinhos de três lóbulos entre pontas
    const u = Math.abs(((x + 0.5 - x0 + step * 40) % step) - step / 2);
    const k = Math.floor((x + 0.5 - x0) / step);
    if (hash(k, 3, seed) < 0.1) return v < 16 ? R.max(x, yy, 4 + grain, damp, -0.14) : undefined;
    const gap = Math.max(1 - Math.hypot(u / 8, (v - 25) / 9), 1 - Math.hypot((u - 5.4) / 6, (v - 30) / 8));
    const tip = 33 - u * 0.15 - (step / 2 - u) * 1.05;
    if (gap > 0 || (v > 18 && v > 33 - (step / 2 - u) * 0.9 && u < step / 2 - 6) || (v > 20 && u < step / 2 - 6 && v > tip)) return;
    if (gap > -0.14) return R.max(x, yy, 5.4 + grain * 0.5, damp, -0.04);
    R.max(x, yy, 3.6 + grain, damp, -0.14);
  });
  for (let x = x0 + step * 1.5, i = 0; x < x1; x += step * 4, i++)
    R.area(x - 4, y + 1, x + 4, y + 15, (a, b) => {
      const [u, v] = [Math.abs(a + 0.5 - x), b - y];
      const rivet = u < 1.6 && (v === 4 || v === 11) ? 1.6 : 0;
      R.max(a, b, 9.6 + rivet - (u > 3 ? 1 : 0), fbm(a, b, 6, seed + i) > 0.52 ? 'ferrugem' : 'ferro', v < 3 ? 0.08 : -0.02);
    });
}

// ---------- a árvore ----------
/**
 * Árvore de folhas vermelhas que nasceu entre as pedras: tronco torto, raízes agarradas ao chão e a copa em nuvens de
 * folhas; `tall` = altura do tronco até os galhos, `lean` = para onde pende (-1 a 1)
 */
export function redTree(R, x, y, tall, seed, { lean = 0, leaves = 1 } = {}) {
  if (!R.touches(x - tall * 2.1, y - tall * 2.6, x + tall * 2.1, y + 16)) return;
  const tips = [];
  const bark = (t, u) => (fbm(t * 90, u * 5, 9, seed) > 0.6 ? 'pedraUmida' : 'casca');
  const branch = (bx, by, angle, length, r, id, depth) => {
    const points = [[bx, by]];
    let a = angle;
    for (let i = 1; i <= 4; i++) {
      a += (hash(id, i, seed) - 0.5) * 0.7;
      const [px, py] = points[i - 1];
      points.push([px + (Math.cos(a) * length) / 4, py + (Math.sin(a) * length) / 4]);
    }
    const path = curve(points);
    taper(R, path, r, r * 0.56, { h0: 5 - depth * 0.5, mat: bark, seed: seed + id, grain: 2 });
    if (depth >= 3) return tips.push(path.at(-1), path[Math.floor(path.length * 0.55)]);
    const n = depth ? 3 : 4;
    for (let k = 0; k < n; k++) {
      const at = path[Math.floor((path.length - 1) * (0.5 + (0.5 * (k + 1)) / n))];
      const side = (k + id) % 2 ? 1 : -1;
      branch(at[0], at[1], a + side * (0.42 + hash(id, k + 19, seed) * 0.62), length * (0.56 + hash(id, k + 29, seed) * 0.2), r * 0.56, id * 5 + k + 1, depth + 1);
    }
  };
  for (let i = 0; i < 6; i++) {
    const s = (i / 5) * 2 - 1;
    const r = tall * 0.085;
    taper(
      R,
      curve([
        [x + s * r * 0.4, y - r * 2.4],
        [x + s * r * 1.9, y - r * 0.7],
        [x + s * r * (3.2 + hash(i, 1, seed) * 2.4), y + 2],
      ]),
      r * 0.6,
      1,
      { h0: 4, mat: 'casca', seed: seed + i, grain: 2 },
    );
  }
  branch(x, y + 2, -Math.PI / 2 + lean * 0.42, tall, tall * 0.085, 1, 0);
  // Copa: cada ponta de galho segura uma nuvem de folhas, com a de cima clara e a de baixo na sombra
  tips.forEach(([tx, ty], i) => {
    const r = tall * (0.17 + hash(i, 51, seed) * 0.11);
    if (!R.touches(tx - r - 6, ty - r - 6, tx + r + 6, ty + r + 6)) return;
    const count = Math.round(r * r * 0.16 * leaves);
    for (let k = 0; k < count; k++) {
      const a = hash(i, k * 3 + 100, seed) * TAU;
      const q = Math.sqrt(hash(i, k * 3 + 101, seed)) * r;
      const [lx, ly] = [Math.round(tx + Math.cos(a) * q * 1.25), Math.round(ty + Math.sin(a) * q * 0.72)];
      const up = -Math.sin(a) * (q / r);
      const h = 9 + (1 - q / r) * 4 + hash(i, k * 3 + 102, seed) * 2.4;
      const tone = up * 0.14 + (hash(k, i, seed + 5) - 0.5) * 0.2;
      const mat = hash(k, i, seed + 6) < 0.2 ? 'folhaClara' : 'folha';
      const side = hash(k, i, seed + 7) < 0.5 ? 1 : -1;
      for (const [ox, oy, d] of [[0, 0, 1.4], [side, 0, 0.8], [0, 1, 0.7], [-side, 0, 0.3], [side, 1, 0.1]]) R.max(lx + ox, ly + oy, h + d, mat, tone);
    }
  });
}

/** Folhas caídas no piso `y`, de x0 a x1: montinhos que o vento juntou */
export function litter(R, x0, x1, y, seed, { thick = 5 } = {}) {
  R.area(x0, y - thick - 3, x1, y, (x, yy) => {
    const pile = thick * smooth(0.42, 0.72, fbm(x, 1, 34, seed)) * Math.min(1, Math.min(x - x0, x1 - x) / 24);
    const up = y - yy;
    if (up > pile + (hash(x >> 1, 2, seed) - 0.5) * 2 || pile < 1) return;
    R.max(x, yy, 12 + noise(x, yy, 2, seed) * 2.4, hash(x >> 1, yy >> 1, seed) < 0.24 ? 'folhaClara' : 'folha', (hash(x >> 1, yy >> 1, seed + 1) - 0.5) * 0.22);
  });
}
