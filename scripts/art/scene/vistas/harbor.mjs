// Vistas do porto a meia distância: navios fundeados, o cais do outro lado e as estacas.
import { paint } from '../distance.mjs';
import { Ink } from '../ink.mjs';
import { fbm, hash, smooth } from '../noise.mjs';

/**
 * Navio de três mastros visto de lado, com o casco de `long` px boiando na linha `sea`: castelo na popa, gurupés na proa,
 * velas ferradas nas vergas e o cordame. `dir` = 1 com a proa para a direita; `lean` = inclinação dos mastros; `lit` = janelas acesas.
 */
export function ship(ink, x, sea, long, { dir = 1, lean = 0, tone = 0.16, seed = 1, lit = true, sunk = 0, torn = 0 } = {}) {
  const at = (u, up) => [x + dir * u * long, sea - up * long + sunk];
  const deck = (u) => 0.1 + 0.16 * (u - 0.42) ** 2 * 2;
  const wood = (px, py) => tone + (Math.floor((py - sea) / 5) % 2 ? 0.015 : 0) + (fbm(px, py * 3, 22, seed) - 0.5) * 0.04;
  // Casco: a borda sobe para as pontas
  const rim = Array.from({ length: 21 }, (_, i) => at(i / 20, deck(i / 20)));
  ink.poly([...rim, at(1.02, 0.04), at(0.95, -0.03), at(0.08, -0.03), at(0.02, 0.02)], wood);
  ink.poly([at(0, deck(0)), at(0.2, deck(0.2)), at(0.2, 0.2), at(-0.02, 0.235)], wood); // castelo de popa
  ink.line(...at(-0.02, 0.24), ...at(0.2, 0.205), 1, tone + 0.09);
  for (let i = 0; i < 20; i++) ink.line(...rim[i], ...rim[i + 1], 0.9, tone + 0.09);
  ink.line(...at(0.99, deck(1) - 0.01), ...at(1.24, deck(1) + 0.1), 1.8, tone + 0.02, { end: 0.7 }); // gurupés
  if (lit)
    for (let i = 0; i < 4; i++)
      ink.rect(
        ...at(0.03 + i * 0.045 + (dir < 0 ? 0.02 : 0), 0.18),
        at(0.03 + i * 0.045 + (dir < 0 ? 0 : 0.02), 0.18)[0],
        at(0, 0.145)[1],
        0.74 - hash(i, seed) * 0.2,
        1,
      );
  for (let i = 0; i < 6; i++)
    ink.rect(at(0.3 + i * 0.1, 0)[0] - 2, at(0, 0.055)[1] - 2, at(0.3 + i * 0.1, 0)[0] + 2, at(0, 0.055)[1] + 2, tone - 0.06);
  const masts = [
    [0.2, 0.62, 0.7],
    [0.48, 0.82, 1],
    [0.77, 0.7, 0.86],
  ];
  const heads = [];
  for (const [u, tall, wide] of masts) {
    const top = (k) => {
      const [mx, my] = at(u, deck(u) + tall * k);
      return [mx + lean * tall * long * k, my];
    };
    const broken = hash(seed, u * 100) < torn;
    const end = broken ? 0.52 : 1;
    ink.line(...top(0), ...top(end), 2.3, tone - 0.01, { end: 0.8 });
    heads.push(top(end));
    // Ovéns: leque de cabos do mastro à borda, com enfrechates
    for (const s of [-1, 0, 1]) ink.line(...at(u + s * 0.045 + 0.01, deck(u)), ...top(0.56), 0.5, tone + 0.05);
    for (const k of broken ? [0.42] : [0.46, 0.72]) {
      const [yx, yy] = top(k);
      const half = wide * 0.15 * long * (1.25 - k * 0.5);
      const tilt = (hash(seed, k * 10 + u) - 0.5) * 9 * (torn ? 2.4 : 1);
      // Vela ferrada: um rolo frouxo embaixo da verga; ou solta em farrapos
      if (hash(seed, u * 50 + k) < torn)
        for (let q = -half * 0.8; q < half * 0.8; q++) {
          const drop = (18 + 22 * fbm(q + u * 900, 1, 14, seed)) * (hash(Math.floor(q / 9), seed) < 0.2 ? 0.3 : 1);
          for (let v = 0; v < drop; v++) ink.dot(yx + q, yy + (q / half) * tilt + v, tone + 0.1 + Math.sin(q * 0.3) * 0.03 - v * 0.002);
        }
      else
        for (let q = -half * 0.86; q < half * 0.86; q++)
          for (let v = 0; v < 3.4 + Math.sin(q * 0.5 + k * 9) * 1.3; v++) ink.dot(yx + q, yy + (q / half) * tilt + v + 1, tone + 0.1 - v * 0.018);
      ink.line(yx - half, yy - tilt, yx + half, yy + tilt, 1.1, tone, { end: 1.1 });
    }
  }
  // Estais: da proa ao topo dos mastros e entre eles
  const bow = at(1.23, deck(1) + 0.095);
  ink
    .sag(...heads[2], ...bow, 3, tone + 0.05)
    .sag(...heads[1], ...heads[2], 6, tone + 0.05)
    .sag(...heads[0], ...heads[1], 6, tone + 0.05)
    .sag(...heads[0], ...at(0, 0.23), 2, tone + 0.05);
}

/** Fileira de casas do outro lado da água, de x0 a x1, sobre um muro de cais que acaba na linha `sea` */
function waterfront(ink, x0, x1, sea, { tone = 0.2, seed = 1, tall = 70 } = {}) {
  const base = sea - 16;
  for (let x = x0, k = 0; x < x1; k++) {
    const w = 34 + hash(k, 1, seed) * 46;
    const h = tall * (0.55 + hash(k, 2, seed) * 0.8);
    const shade = tone + (hash(k, 3, seed) - 0.5) * 0.05;
    const gable = hash(k, 4, seed);
    const roof = gable < 0.6 ? w * 0.42 : 12;
    const top = base - h;
    ink.rect(x, top, x + w, base, (px, py) => shade + (py > base - 10 ? 0.03 : 0) + (Math.abs(px - x - w / 2) < w / 2 - 2 ? 0 : 0.02));
    ink.poly(
      gable < 0.6
        ? [
            [x - 3, top + 1],
            [x + w / 2, top - roof],
            [x + w + 3, top + 1],
          ]
        : [
            [x - 3, top + 1],
            [x - 1, top - roof],
            [x + w + 3, top - 2],
            [x + w + 3, top + 1],
          ],
      shade - 0.045,
    );
    if (hash(k, 5, seed) < 0.5) ink.rect(x + w * 0.7, top - roof * 0.8 - 8, x + w * 0.7 + 6, top - roof * 0.2, shade - 0.03);
    for (let wy = top + 9; wy < base - 14; wy += 19)
      for (let wx = x + 7; wx < x + w - 8; wx += 14) {
        const lit = hash(wx, wy, seed + 6) < 0.2;
        ink.rect(wx, wy, wx + 5, wy + 8, lit ? 0.66 + hash(wx, wy, 7) * 0.2 : shade - 0.07, lit ? 1 : 0);
      }
    x += w + (hash(k, 7, seed) < 0.25 ? 10 + hash(k, 8, seed) * 16 : 0);
  }
  ink.rect(
    x0 - 6,
    base,
    x1 + 6,
    sea + 30,
    (px, py) =>
      tone + 0.03 + (py - base < 3 ? 0.07 : 0) - ((py - base) % 9 === 0 || (px + (Math.floor((py - base) / 9) % 2) * 11) % 23 === 0 ? 0.03 : 0),
  );
}

/** Estacas soltas com cordas: `from` a `to` */
function piles(ink, from, to, sea, { step = 58, tone = 0.13, seed = 91 } = {}) {
  let last = null;
  for (let k = 0, x = from; x < to; k++, x += step * (0.7 + hash(k, 1, seed) * 0.7)) {
    const [tall, lean, r] = [46 + hash(k, 2, seed) * 74, (hash(k, 3, seed) - 0.5) * 18, 3.4 + hash(k, 4, seed) * 2.6];
    const head = [x + lean, sea - tall];
    ink.line(x, sea + 60, ...head, r, (px, py) => tone + (px < x + (lean * (sea - py)) / tall ? 0.05 : 0) + ((py - head[1]) % 24 < 3 ? -0.05 : 0), {
      end: r * 0.9,
    });
    if (last) ink.sag(last[0], last[1] + 9, head[0], head[1] + 9, 16 + hash(k, 5, seed) * 14, tone + 0.06);
    last = head;
  }
}

/**
 * Baía a meia distância: casario com janelas acesas nas pontas, navios fundeados no meio e estacas perto; a água começa
 * em `sea`. O reflexo de cada coisa treme embaixo dela.
 */
export function anchorage(w, h, colors, { sea }) {
  const back = new Ink(w, h);
  waterfront(back, -10, w * 0.17, sea - 8, { tone: 0.24, seed: 5 });
  waterfront(back, w * 0.5, w * 0.74, sea - 8, { tone: 0.24, seed: 11, tall: 92 });
  const front = new Ink(w, h);
  ship(front, w * 0.215, sea, 250, { seed: 3, lean: 0.04, tone: 0.17 });
  ship(front, w * 0.56, sea + 4, 300, { seed: 7, dir: -1, lean: -0.05, tone: 0.15, torn: 0.5 });
  ship(front, w * 0.66, sea + 16, 250, { seed: 12, lean: 0.34, tone: 0.14, torn: 0.8, lit: false, sunk: 22 });
  waterfront(front, w * 0.86, w + 10, sea + 2, { tone: 0.17, seed: 19, tall: 120 });
  piles(front, w * 0.02, w * 0.2, sea + 2);
  piles(front, w * 0.4, w * 0.5, sea + 2, { seed: 95 });
  piles(front, w * 0.7, w * 0.86, sea + 2, { seed: 97 });
  return paint(w, h, colors, 0.5, (x, y) => {
    const near = front.read(x, y);
    const far = back.read(x, y);
    if (y < sea) return near ?? far;
    // Reflexo: a imagem de cima, espichada e quebrada pelas ondas
    const deep = y - sea;
    const wave = Math.round((fbm(x * 0.6, y * 3.4, 12, 41) - 0.5) * (4 + deep * 0.3));
    const up = sea - 1 - Math.round(deep * 1.25) + wave;
    const seen = up >= 0 && x + wave >= 0 && x + wave < w ? (front.read(x + wave, up) ?? back.read(x + wave, up)) : null;
    if (near && deep < 26) return near;
    if (!seen || fbm(x, y * 4, 9, 43) > 0.62) return null;
    return deep < 120 ? [seen[0] * (0.95 - 0.2 * smooth(0, 120, deep)), seen[1] * 0.8] : null;
  });
}
