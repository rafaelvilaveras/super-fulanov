// Rendas e ruínas góticas: caixilhos de pedra dos vãos abertos, rosáceas, afrescos e paredes que desabaram.
import { ogive } from './architecture.mjs';
import { clamp, fbm, hash, smooth } from './noise.mjs';

/**
 * Rendilhado num vão já aberto (ornaments.opening): colunelos, lancetas e um olho de quatro folhas no alto; `gone` = parte
 * que já caiu; `bar` = meia grossura da pedra.
 */
export function tracery(R, cx, half, spring, rise, bottom, { lights = 2, seed = 1, h0 = 0.5, gone = 0.1, bar = 2.1 } = {}) {
  const gap = ogive(cx, spring, half, rise);
  const step = (2 * half) / lights;
  const foot = spring + half * 0.3;
  const lancet = ogive(0, foot, step / 2 - 2, step * 0.62);
  const [ey, er] = [spring - rise * 0.36, half * 0.36];
  R.area(cx - half, spring - rise, cx + half + 1, bottom, (x, y) => {
    if (gap(x + 0.5, y + 0.5) <= 0) return;
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - ey];
    const eye = Math.hypot(dx, dy) - er;
    /** Distância até o meio da moldura mais próxima (até 2 px = pedra) */
    let d = Math.abs(eye);
    if (eye < -er * 0.8) return; // o miolo, onde os lóbulos se cruzam
    if (eye < 0) {
      const lobe =
        Math.min(
          ...[
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].map(([a, b]) => Math.hypot(dx - a * er * 0.42, dy - b * er * 0.42)),
        ) -
        er * 0.46;
      d = Math.min(d, lobe > 0 ? 0 : -lobe);
    } else d = Math.min(d, Math.abs(lancet(((dx + half) % step) - step / 2, y + 0.5) + 1.7));
    if (d > bar || fbm(x, y, 30, seed + 7) > 0.86 - gone) return;
    R.set(x, y, h0 + 0.7 + bar * 0.9 - d * 0.9 + (fbm(x, y, 6, seed) - 0.5), 'pedraClara', -0.02);
  });
}

/** Rosácea: anéis, raios e pétalas de pedra; os vãos ficam abertos ou, com `colors`, têm vidro aceso. `gone` = parte caída */
export function rose(R, cx, cy, r, { petals = 12, seed = 1, colors, gone = 0.12, h0 = 1.5 } = {}) {
  if (!R.touches(cx - r - 16, cy - r - 16, cx + r + 16, cy + r + 16)) return;
  const [hub, mid, lobe] = [r * 0.2, r * 0.52, r * 0.15];
  R.area(cx - r - 14, cy - r - 14, cx + r + 15, cy + r + 15, (x, y) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const p = Math.hypot(dx, dy);
    if (p > r + 13) return;
    const turn = Math.atan2(dy, dx) / (2 * Math.PI) + 1;
    if (p > r) {
      // Moldura de aduelas
      const f = (turn * petals * 2) % 1;
      const n = Math.floor(turn * petals * 2);
      const roll = p < r + 4 ? Math.sqrt(Math.max(0, 4 - (p - r - 2) ** 2)) * 1.4 : 0;
      return R.max(
        x,
        y,
        h0 + 3 + roll + (hash(n, 2, seed) - 0.5) * 1.2 - (f * p < 5 ? 1.6 : 0) + (fbm(x, y, 7, seed) - 0.5) * 1.5,
        'pedraClara',
        0.02,
      );
    }
    /** Distância até o centro do círculo mais próximo, de uma roda de `count` círculos a `ring` px do meio */
    const circle = (count, ring) => {
      const a = (Math.round(turn * count) / count) * 2 * Math.PI;
      return Math.hypot(dx - Math.cos(a) * ring, dy - Math.sin(a) * ring);
    };
    // Um raio entre cada duas pétalas; cada pétala acaba num círculo
    const spoke = (Math.abs(((turn * petals) % 1) - 0.5) / petals) * 2 * Math.PI * p;
    const outer = circle(petals, r - lobe - 3) - lobe;
    const inner = circle(petals / 2, (hub + mid) / 2 + 1) - (mid - hub) * 0.36;
    let d = Math.min(Math.abs(p - hub), Math.abs(p - mid), r - p);
    if (p > mid) d = Math.min(d, Math.abs(outer), outer > 0 ? spoke : 9);
    else if (p > hub) d = Math.min(d, Math.abs(inner));
    const sector = Math.floor(turn * petals);
    const fallen = !colors && fbm(x, y, 34, seed + 3) > 0.84 - gone;
    if (d < 1.9) {
      if (!fallen) R.set(x, y, h0 + 2.4 - d * 0.9 + (fbm(x, y, 6, seed) - 0.5), colors ? 'pedraUmida' : 'pedraClara', colors ? -0.22 : -0.02);
      else R.clear(x, y);
      return;
    }
    if (!colors) return R.clear(x, y);
    const color = p < hub ? colors[2] : p < mid ? colors[inner < 0 ? 1 : 0] : colors[outer < 0 ? (sector % 2 ? 2 : 1) : 0];
    const lead = Math.abs(((p + sector * 3) % 13) - 6) < 0.6 || (p > mid && outer < -lobe * 0.45 && outer > -lobe * 0.45 - 1);
    if (lead) return R.set(x, y, 0, 'breu');
    R.set(x, y, 0.4, color, 0.12 - 0.28 * (p / r) ** 2 + (hash(Math.floor(p / 13), sector, seed) - 0.5) * 0.22);
  });
}

/**
 * Derruba, pedra por pedra, a parede acima da linha `line(x)`: o céu aparece. `stones` = a alvenaria dela; `chip` = quanto
 * as pedras da beirada perdem das quinas (px)
 */
export function crumble(R, x0, y0, x1, y1, stones, line, chip = 0) {
  R.area(x0, y0, x1, y1, (x, y) => {
    const b = stones(x, y);
    const past = y + (0.5 - b.v) * b.h - line(x + (0.5 - b.u) * b.w);
    if (past < 0) return R.clear(x, y);
    if (!chip || past > b.h * 1.6) return;
    const corner = Math.min(b.u, 1 - b.u) * b.w + b.v * b.h;
    if (corner < chip * (0.35 + 1.3 * hash(b.id, 17, 3)) + (fbm(x, y, 5, 19) - 0.5) * chip * 1.2) R.clear(x, y);
  });
}

/** Figura de uma dança macabra: monge (hábito, auréola) ou esqueleto de capa. Cor no ponto (dx, dy a partir do chão) */
function dancer(dx, dy, dead, sway) {
  const x = dx - Math.sin(dy * 0.05) * sway;
  const head = Math.hypot(x, dy + 47);
  if (head < 5) {
    if (dead) return Math.abs(Math.abs(x) - 2) < 1.2 && Math.abs(dy + 47) < 1.4 ? 'breu' : 'osso';
    return head < 3.4 ? 'osso' : 'tintaOcre';
  }
  if (!dead && Math.abs(head - 8.2) < 0.9) return 'tintaOcre';
  if (dy > -42 && dy < 0) {
    const w = dead ? 3 + Math.abs(Math.sin(dy * 0.35)) * 2.4 : 5 + ((dy + 42) / 42) * 7;
    if (Math.abs(x) < w) {
      if (dead) return dy > -22 && Math.abs(x) < 1.4 ? null : 'osso';
      return Math.abs(x + Math.sin(dy * 0.2)) < 0.8 ? 'breu' : 'pano';
    }
  }
  // De mãos dadas com os vizinhos
  if (Math.abs(dy + 32 + Math.cos(dx * 0.18) * 4) < 1.6 && Math.abs(dx) < 19) return dead ? 'osso' : 'pano';
  return null;
}
/** Afresco gasto da dança macabra: um painel de reboco com falhas que mostram as pedras */
export function fresco(R, x0, y0, x1, y1, seed = 1) {
  const step = 38;
  R.area(x0, y0, x1, y1, (x, y) => {
    const edge = Math.min(x - x0, x1 - 1 - x, y - y0, y1 - 1 - y);
    const left = fbm(x, y, 40, seed + 3) + smooth(0, 9, edge) * 0.1 - 0.42;
    if (left < 0) return left > -0.02 ? R.touch(x, y, { tone: -0.14 }) : undefined;
    const rim = left < 0.014 ? 1 : 0;
    const border = [4, 7].some((d) => Math.abs(edge - d) < 1);
    const k = Math.floor((x - x0) / step);
    const cx = x0 + (k + 0.5) * step;
    const faded = fbm(x, y, 16, seed + 9);
    const paint = faded > 0.62 ? null : border ? 'tintaOcre' : dancer(x + 0.5 - cx, y - y1 + 18, k % 2 === 1, hash(k, 1, seed) * 6 - 3);
    const ground = y > y1 - 18 && edge > 7 ? 'tintaOcre' : null;
    const color = paint === 'pano' ? (hash(k, 3, seed) < 0.5 ? 'tintaVermelha' : 'tintaAzul') : (paint ?? ground);
    const crackle = Math.abs(fbm(x, y, 20, seed + 5) - 0.5) < 0.008 ? 1.4 : 0;
    R.set(
      x,
      y,
      3.4 - rim * 1.6 - crackle + (fbm(x, y, 9, seed) - 0.5) * 1.1,
      color ?? 'reboco',
      clamp((faded - 0.4) * 0.4, -0.08, 0.14) - (color === 'osso' ? 0.1 : 0),
    );
  });
}

/** Órgão de tubos: castelos de tubos de prata num móvel de madeira escura, do piso `floor` até `top`; meia largura `half` */
export function organ(R, cx, floor, half, top, seed = 1) {
  if (!R.touches(cx - half - 10, top - 30, cx + half + 10, floor)) return;
  const case0 = floor - 62; // tampo do móvel
  const towers = [
    [-0.82, 0.18, 0.78],
    [-0.43, 0.2, 0.52],
    [0, 0.24, 1],
    [0.43, 0.2, 0.52],
    [0.82, 0.18, 0.78],
  ];
  R.area(cx - half - 4, case0, cx + half + 5, floor, (x, y) => {
    const u = Math.abs(x + 0.5 - cx);
    const v = y - case0;
    const panel = u > 26 && (u - 26) % 24 > 3 && (u - 26) % 24 < 21 && v > 12 && v < 54;
    const h = 7 + (v < 5 || v > 56 ? 3 : 0) - (panel ? 2 : 0) + (fbm(x * 0.4, y * 2, 9, seed) - 0.5) * 1.4;
    // Teclado em três fileiras, no meio
    if (u < 24 && v > 8 && v < 32) {
      const row = Math.floor((v - 8) / 8);
      const key = (v - 8) % 8 > 1.5;
      return R.set(x, y, 8 + (3 - row) * 1.2 + (key ? 1 : 0), key ? ((x - cx + 200) % 5 < 3.6 ? 'osso' : 'breu') : 'madeira2', key ? -0.06 : 0);
    }
    R.max(x, y, h, fbm(x * 0.3, y * 2, 14, seed + 2) > 0.58 ? 'madeira' : 'madeira2', panel ? -0.1 : 0);
  });
  for (const [at, wide, tall] of towers) {
    const [tx, th] = [cx + at * half, wide * half];
    const n = Math.max(3, Math.round((th * 2) / 11));
    const crownY = case0 - (case0 - top) * tall;
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n - 0.5;
      const px = tx + k * th * 2;
      const r = th / n - 0.4;
      // Os tubos formam uma ponta no meio de cada castelo; alguns caíram
      const y0 = crownY + 14 + Math.abs(k) * (case0 - crownY) * 0.5;
      if (hash(i, Math.round(tx), seed) < 0.08) continue;
      const mouth = case0 - 26 - Math.abs(k) * 16;
      R.area(px - r - 1, y0, px + r + 1, case0 + 1, (x, y) => {
        const u = (x + 0.5 - px) / r;
        if (Math.abs(u) >= 1) return;
        const cone = y > mouth + 8 ? 1 - ((y - mouth - 8) / (case0 - mouth - 8)) * 0.6 : 1;
        if (Math.abs(u) > cone) return;
        const cut = y > mouth && y < mouth + 7 && Math.abs(u) < 0.62;
        const lip = Math.abs(y - mouth + 1) < 1.2 || Math.abs(y - mouth - 8) < 1;
        const dull = fbm(x, y * 0.3, 26, seed + i) > 0.6;
        R.max(x, y, cut ? 3 : 9 + Math.sqrt(1 - (u / cone) ** 2) * r * 0.95 + (lip ? 1 : 0), cut ? 'breu' : dull ? 'estanhoVelho' : 'estanho', -0.02);
      });
    }
    // Coroa de madeira entalhada em cima e montantes dos lados
    R.area(tx - th - 5, crownY - 16, tx + th + 5, case0, (x, y) => {
      const u = (x + 0.5 - tx) / (th + 3);
      const side = Math.abs(Math.abs(u) - 0.96) < 0.05 && y > crownY + 4;
      const gable = crownY + 2 - (1 - Math.abs(u)) * 15;
      const top2 = Math.abs(u) <= 1 && y > gable && y < gable + 9;
      if (side || top2)
        R.max(
          x,
          y,
          14 + (top2 ? 2 - Math.abs(y - gable - 4) * 0.4 : 0) + (fbm(x, y, 5, seed + 4) - 0.5) * 2,
          top2 && (x + y) % 9 < 2 ? 'ouro' : 'madeira2',
        );
    });
  }
}

/** Cortinado que pende de um varão, de (x0, y) até perto de `y1`; aberto no meio se `open` (px de vão) */
export function drape(R, x0, x1, y, y1, seed = 1, { open = 0 } = {}) {
  if (!R.touches(x0 - 8, y - 6, x1 + 8, y1 + 10)) return;
  const cx = (x0 + x1) / 2;
  R.area(x0 - 6, y - 4, x1 + 7, y + 1, (x, yy) => R.max(x, yy, 24 - Math.abs(yy - y + 1.5) * 1.4, 'ouro'));
  R.area(x0, y, x1, y1 + 8, (x, yy) => {
    const v = (yy - y) / (y1 - y);
    // Cada lado é puxado para fora por um cordão na altura de 60%
    const pull = open ? open * Math.sin(Math.min(1, v / 0.62) * Math.PI * 0.5) * (v > 0.62 ? 1 - (v - 0.62) * 0.5 : 1) : 0;
    const side = x < cx ? -1 : 1;
    const inner = Math.abs(x + 0.5 - cx) - pull;
    if (inner < 0) return;
    const width = (x1 - x0) / 2 - pull;
    const u = inner / width;
    if (yy > y1 - fbm(x, 2, 7, seed) * 12 - hash(Math.floor(x / 5), seed) * 6) return;
    if (v > 0.3 && fbm(x * 1.2, yy, 13, seed + 5) > 0.8) return; // furos
    const fold = Math.sin(u * (x1 - x0) * 0.21 + v * 1.2 * side + seed) * 3 + Math.sin(u * (x1 - x0) * 0.47 + seed) * 1.1;
    const cord = open && Math.abs(v - 0.62) < 0.014;
    const hem = yy > y1 - 26 && yy < y1 - 22;
    R.max(x, yy, 18 + fold + (cord ? 3 : 0), cord || hem ? 'ouro' : 'pano', -v * 0.1 - 0.04);
  });
}

/** Sacada de pedra: mísulas e arquinhos embaixo do piso `y`, e a balaustrada atrás de quem anda nele */
export function balcony(R, x0, x1, y, { rail = 26, seed = 1 } = {}) {
  if (!R.touches(x0 - 4, y - rail - 8, x1 + 4, y + 90)) return;
  // Balaústres torneados e corrimão
  for (let k = 0, x = x0 + 8; x < x1 - 4; x += 13, k++) {
    if (hash(k, 3, seed) < 0.1) continue;
    R.area(x - 5, y - rail, x + 6, y, (px, py) => {
      const v = (y - py) / rail;
      const r = 2 + 2.2 * Math.sin(Math.min(1, v * 1.5) * Math.PI) ** 2;
      const u = (px + 0.5 - x) / r;
      if (Math.abs(u) < 1) R.max(px, py, 5 + Math.sqrt(1 - u * u) * r, 'pedraClara', -0.04);
    });
  }
  R.area(x0, y - rail - 6, x1, y - rail, (x, py) =>
    R.max(x, py, 9 - Math.abs(py - y + rail + 3) * 0.7 + (fbm(x, py, 8, seed) - 0.5), 'pedraClara', 0.03),
  );
  // Mísulas em três degraus, com arcos redondos entre elas
  const n = Math.max(1, Math.round((x1 - x0) / 64));
  const w = (x1 - x0) / n;
  const r = w / 2 - 9;
  R.area(x0, y + 26, x1, y + 74, (x, py) => {
    const off = w / 2 - Math.abs(((((x + 0.5 - x0) % w) + w) % w) - w / 2); // px até a mísula mais próxima
    const down = py - y - 26;
    const step = down < 12 ? 0 : down < 25 ? 1 : down < 36 ? 2 : 3;
    const lip = [0, 12, 25].some((k) => down - k >= 0 && down - k < 3) ? 1.6 : 0;
    const worn = (fbm(x, py, 7, seed + 2) - 0.5) * 1.6;
    if (step < 3 && off < 9 - step * 2.4) return R.max(x, py, 9 - step * 2 + lip + worn, 'pedraClara', -0.02);
    const ring = Math.hypot(w / 2 - off, down - r - 6) - r;
    if (down < 6 || (down < r + 6 && ring > 0 && ring < 6)) R.max(x, py, 3.4 + (ring < 2 ? 1 : 0) + worn, 'pedraClara', -0.06);
  });
}
