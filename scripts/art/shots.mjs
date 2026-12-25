// Projéteis do Ato 1 e dos monstros, desenhados já apontados (nada gira na tela). Cada um é
// { size, turns, frames, fps, draw(giro, quadro) } e sai num quadro quadrado com o centro no ponto que voa.
//  turns: 'aim' = um desenho por ângulo de mira (ANGLES); 'spin' = gira sozinho (os quadros já são o giro);
//  'still' = igual em qualquer direção (só espelha).
import { mat } from './develop.mjs';
import { ANGLES } from './figures.mjs';
import { beam, burn, disc, energy, glass, HEAT, hoop, over, plot, solid, TAU, wobble } from './glow.mjs';
import { rotM } from './sculpt.mjs';

const MATS = {
  aco: mat(0x868e98, { spec: 0.55, gloss: 12, hard: true }),
  preto: mat(0x343842, { spec: 0.5, gloss: 9, hard: true, bias: 0.04 }),
  branco: mat(0xd2d8de, { spec: 0.35, gloss: 14, hard: true }),
  azul: mat(0x3a5a78, { spec: 0.5, gloss: 10, hard: true, bias: 0.04 }),
  laranja: mat(0xd8762a, { spec: 0.3, gloss: 10 }),
  latao: mat(0xb88c42, { spec: 0.7, gloss: 12, hard: true }),
  ferro: mat(0x5a4c42, { spec: 0.4, gloss: 8, hard: true }),
  osso: mat(0xd2c3a0, { spec: 0.15, gloss: 10, bias: 0.06 }),
  oco: mat(0x1a1214),
  brasa: mat(0xffb03a, { glow: true }),
  luz: mat(0x5ae8ff, { glow: true }),
  pedra: mat(0x8d8272, { spec: 0.1, gloss: 6, gain: 1.15 }),
  laje: mat(0x807871, { shadow: 0x241a34, cool: 0.4, spec: 0.12, gloss: 8 }),
  racha: mat(0x595250, { shadow: 0x1a1228 }),
  coral: mat(0xd8644c, { spec: 0.4, gloss: 10, bias: 0.05 }),
};
const { cos, sin, abs, max, min, hypot, PI } = Math;
const range = (n) => Array.from({ length: n }, (_, i) => i);
const clamp = (v) => max(0, min(1, v));

// ---------- peças comuns ----------
/** Chama do escape: sai de `from` para trás, com `len` px */
const exhaust = (size, ang, heat, from, len, wide, f) =>
  energy(size, ang, heat, (u, v) => {
    const t = (from - u) / len;
    const sway = sin(f * 1.7 + t * 5) * 0.9 * t;
    const tongue = len * (0.82 + 0.18 * sin(f * 2.4));
    return max(
      beam(u, v - sway, [from + 1, 0], [from - tongue, 0], wide, 0.9) * 1.05,
      beam(u, v - sway * 0.5, [from + 1, 0], [from - tongue * 0.45, 0], wide * 0.6, 0.5) * 1.5,
    );
  });
/** Aletas em cruz: `pts` = perfil de uma, na traseira */
const fins = (m, mat, pts, roll = 45, h = 0.45) => {
  for (const k of range(4)) {
    m.push(rotM(roll + k * 90, 0, 0));
    m.part(mat, {}, (g) => g.pol(pts, h, 0.2));
    m.pop();
  }
};

// ---------- armas do Ato 1 (t = 0, 1, 2: Mk I a III) ----------
/** Foguete (munição inteligente): Mk II com ponta de sensor e aletas de guia; Mk III preto, núcleo e escape ciano */
function rocket(ang, f, t) {
  const size = 50;
  const flame = exhaust(size, ang, t === 2 ? HEAT.arc : HEAT.fire, -10, 9.5 + t, 4.2, f);
  const hull = t === 2 ? 'preto' : 'aco';
  const body = solid(size, ang, MATS, (m) => {
    m.part(hull, {}, (g) => g.cyl([-9, 0, 0], [4, 0, 0], 2.7, 0.4));
    m.part(t ? 'branco' : 'preto', {}, (g) => g.cone([4, 0, 0], [9.6, 0, 0], 2.7, 0.9));
    m.part(t ? 'preto' : 'laranja', {}, (g) => g.cyl([2.4, 0, 0], [4, 0, 0], 3, 0.3));
    m.part('preto', {}, (g) => g.cone([-10.6, 0, 0], [-9, 0, 0], 2.3, 1.8));
    fins(m, t === 2 ? 'aco' : t ? 'azul' : 'preto', [[-9.6, 1], [-5, 1], [-8, 6], [-10.8, 6]], 30);
    if (t) {
      fins(m, 'preto', [[4, 1], [6, 1], [4.6, 4.6], [3.4, 4.6]], 30, 0.35);
      m.spot([10, -0.5, 3], 0x5ae8ff, { w: 1, h: 1 });
    }
    if (t === 2) {
      m.part('luz', {}, (g) => g.box([-2.6, -1.1, 2.4], [4.4, 0.55, 0.6], 0.2));
      m.part('luz', {}, (g) => g.cyl([-6.6, 0, 0], [-5.8, 0, 0], 2.95, 0.1));
    }
  });
  return over(flame, body);
}

/** Granada tática: casca facetada com cinta e pino; Mk II azul com LEDs; Mk III com campo hexagonal em volta */
function grenade(turn, f, t) {
  const size = 22;
  const ang = turn * 30;
  const ball = solid(size, ang, MATS, (m) => {
    m.part(t ? 'azul' : 'preto', { k: 0.4 }, (g) => {
      g.ball([0, 0, 0], 4.3);
      for (const k of range(4)) {
        const a = (k * PI) / 2 + PI / 4;
        g.box([cos(a) * 2.9, sin(a) * 2.9, 1.6], [1.1, 1.1, 1.1], 0.3, [0, 0, (a * 180) / PI]);
      }
    });
    m.part('aco', {}, (g) => g.cyl([-0.7, 0, 0], [0.7, 0, 0], 4.75, 0.3));
    m.part(t ? 'branco' : 'latao', {}, (g) => g.cyl([-0.5, -5.6, 0], [-0.5, -4, 0], 1.3, 0.2).box([1.3, -5, 0], [1.7, 0.4, 0.7], 0.2));
    if (t) for (const [x, y] of [[-2.6, -1.6], [2.6, 1.6]]) m.spot([x, y, 5], turn % 3 ? 0x5ae8ff : 0xd8fbff);
    else m.spot([2.4, 1.8, 5], turn % 4 ? 0xe0561f : 0xffcd75);
  });
  if (t < 2) return ball;
  const field = energy(size, turn * -10, HEAT.arc, (u, v) => {
    // distância até a borda do hexágono
    const a = Math.atan2(v, u);
    const k = cos(((a + TAU) % (PI / 3)) - PI / 6);
    return max(0, 1 - abs(hypot(u, v) * k - 7.4) / 0.95) * (0.42 + 0.3 * sin(a * 3 + turn));
  });
  return over(field, ball);
}

/** Plasma (carga energética): cometa → dardo com um anel → dardo de três anéis com arcos soltos atrás */
function plasma(ang, f, t) {
  const size = 40;
  const back = -9 - t * 3;
  const main = energy(size, ang, HEAT.arc, (u, v) => {
    const sway = sin(u * 0.7 + f * 1.6) * 0.8 * max(0, min(1, -u / 9));
    const tail = beam(u, v - sway, [4, 0], [back, 0], 3.2 + t * 0.3, 0.3) * 0.85;
    const head = beam(u, v, [1, 0], [5 + t * 1.6, 0], 4 + t * 0.35, 2.6 + t * 0.3) * 1.35;
    return max(tail, head);
  });
  if (!t) return main;
  // Anéis em volta do dardo, vistos de lado: a metade da frente passa por cima, mais fria que o miolo
  const rings = range(t === 2 ? 3 : 1).map((k) => (t === 2 ? 5 - k * 5.4 : -1) - (f % 4) * 0.5);
  const hoops = (front) =>
    energy(size, ang, HEAT.arc, (u, v) =>
      max(0, ...rings.map((x, k) => (front === u - x > 0 ? hoop(u - x, v, 1.5, 6.2 + t * 0.6 - k * 1.2, 0.9) * (front ? 0.62 : 0.4) : 0))),
    );
  const sparks =
    t === 2
      ? energy(size, ang, HEAT.arc, (u, v) => {
          if (u > -5 || u < -16) return 0;
          const zig = (s) => s * (2.2 + ((abs(Math.floor(u / 2) * 7 + f * 5) % 5) - 2) * 0.9);
          return max(0, 1 - min(abs(v - zig(1)), abs(v - zig(-1))) / 0.75) * 0.6 * (1 + u / 22);
        })
      : null;
  return over(hoops(false), ...(sparks ? [sparks] : []), main, hoops(true));
}

/** Desintegrador: esfera de energia viva → presa em anéis que giram → núcleo escuro com disco de acreção */
function globe(_, f, t) {
  const size = 40;
  const turn = (f / 8) * TAU;
  const r = [8, 7.6, 6][t];
  const sphere = energy(size, 0, HEAT.arc, (x, y) => {
    const d = hypot(x, y);
    if (d > r) return max(0, 0.3 - (d - r) * 0.075);
    const z = Math.sqrt(r * r - d * d);
    const [px, pz] = [x * cos(turn) - z * sin(turn), x * sin(turn) + z * cos(turn)];
    return 0.52 + 0.34 * (z / r) + 0.34 * wobble(px * 0.34, y * 0.34, pz * 0.34) - (d > r - 1 ? 0.1 : 0);
  });
  if (t < 2) {
    if (!t) return sphere;
    // Dois anéis em eixos cruzados
    const hoops = (front) =>
      energy(size, 0, HEAT.arc, (x, y) => {
        let v = 0;
        for (const [tilt, flat] of [[0.5, 0.28 + 0.16 * sin(turn)], [-0.7, 0.3 - 0.16 * sin(turn)]]) {
          const [u, w] = [x * cos(tilt) + y * sin(tilt), y * cos(tilt) - x * sin(tilt)];
          if (w > 0 === front) v = max(v, hoop(u, w, 12.4, 12.4 * flat, 1.15) * (front ? 1 : 0.6));
        }
        return v;
      });
    return over(hoops(false), sphere, hoops(true));
  }
  // Buraco negro: disco largo inclinado, luz dobrada por cima e sombra no meio
  const disk = (front) =>
    energy(size, -14, HEAT.arc, (u, v) => {
      if (v > 0 !== front) return 0;
      const q = hypot(u, v / 0.27);
      if (q < 7.4 || q > 17) return 0;
      const a = Math.atan2(v / 0.27, u);
      const streak = 0.12 * sin(a * 2 - turn * 2) + 0.16 * wobble(cos(a - turn) * 2.4, sin(a - turn) * 2.4, q * 0.4);
      return (1 - (q - 7.4) / 11) * (0.92 - 0.24 * cos(a)) + streak;
    });
  const halo = energy(size, -14, HEAT.arc, (u, v) => {
    const d = hypot(u, v);
    return max(d > 6 ? 0.34 - (d - 6) * 0.055 : 0, hoop(u, v, 6.6, 6.6, 1.3) * (v < 1 ? 1.05 : 0.7));
  });
  const hole = plot(size, size, (x, y) => (hypot(x - size / 2, y - size / 2) < 5.6 ? [0x05070c, 1] : null));
  return over(halo, disk(false), hole, disk(true));
}

// ---------- monstros do Ato 1 ----------
/** Foguete do Arauto: ferro batido com cintas de latão e uma caveira na ponta */
function skullRocket(ang, f) {
  const size = 44;
  const flame = exhaust(size, ang, HEAT.fire, -9, 10, 4.2, f);
  const body = solid(size, ang, MATS, (m) => {
    m.part('ferro', { bump: [0.2, 0.7] }, (g) => g.cyl([-8, 0, 0], [3.4, 0, 0], 2.7, 0.5));
    for (const x of [-6.4, -1.6]) m.part('latao', {}, (g) => g.cyl([x, 0, 0], [x + 1.3, 0, 0], 3.05, 0.2));
    m.part('ferro', {}, (g) => g.cone([-9.6, 0, 0], [-8, 0, 0], 2.4, 1.8));
    fins(m, 'ferro', [[-8.6, 1], [-4.6, 1], [-7.4, 5.6], [-9.8, 6.2]], 40);
    m.part('osso', { k: 0.8 }, (g) => g.ball([5.6, -0.5, 0], [3.4, 3.3, 3.2]).box([7.2, 2, 0], [1.6, 1.1, 1.7], 0.6));
    m.part('oco', {}, (g) => g.ball([7, -0.8, 2.6], [1.25, 1.2, 1]));
    m.spot([7, -1, 4], 0xffb03a);
  });
  return over(flame, body);
}

/** Orbe do Espectro: fogo-fátuo violeta com uma caveira dentro */
function wisp(ang, f) {
  const size = 40;
  const flame = energy(size, ang, HEAT.hex, (u, v) => {
    const back = max(0, -u / 13);
    const lick = wobble(u * 0.24 + f * 0.9, v * 0.4, f * 0.35) * 2.6 * back;
    return max(beam(u, v - lick, [1, 0], [-13, 0], 6.4, 0.6) * 0.8, disc(u - 1, v, 7.4) * 0.95);
  });
  const face = energy(size, ang, HEAT.hex, (u, v) => {
    const skull = max(disc((u - 1.6) * 0.92, v * 0.96, 4.9), disc(u - 1.6, (v - 2.6) * 1.05, 3.4));
    if (skull < 0.12) return 0;
    const eye = hypot((u - 3.4) * 1.05, v + 0.7) < 1.45 || hypot((u - 0.2) * 1.2, v + 0.7) < 1.2;
    const teeth = v > 2.6 && v < 4.6 && abs(((u + 9 + (f % 2) * 0) % 1.8) - 0.9) < 0.42 && u > -0.4 && u < 4.4;
    return eye ? 0.13 : teeth ? 0.3 : 0.72 + skull * 0.24 - max(0, v) * 0.02;
  });
  return over(flame, face);
}

/** Ácido do Cuspidor: bolha viscosa que balança e solta um fio atrás */
function acid(ang, f) {
  const size = 32;
  const s = sin((f / 4) * TAU);
  const look = { core: 0x56941c, edge: 0xd6f474, shine: 0xfbffe0, fill: 0.88, line: 1 };
  const drop = glass(size, ang, look, (m) =>
    m.part('gosma', { k: 2.6, bump: [0.35, 0.45] }, (g) =>
      g
        .ball([1.4, 0, 0], [5.4 + s * 0.6, 5 - s * 0.6, 5])
        .cone([-1, 0.4 * s, 0], [-7.6 - s, -0.8 * s, 0], 3, 0.8)
        .ball([-10.2 - s * 0.6, -1.2 * s, 0], 1.2),
    ),
  );
  const pits = plot(size, size, (x, y) => {
    const [dx, dy] = [x - size / 2, y - size / 2];
    for (const [k, r] of [[0, 1.1], [1, 0.8]]) {
      const a = k * 2.4 + f * 0.6;
      if (hypot(dx - cos(a) * 2, dy - 1 - sin(a) * 1.8) < r) return [0x2c5a14, 0.8];
    }
    return null;
  });
  return over(drop, pits);
}

/** Pedra que despenca do teto, girando */
function rock(turn) {
  return solid(26, turn * 30, MATS, (m) =>
    m.part('pedra', { k: 1.6, bump: [0.7, 0.42] }, (g) =>
      g
        .box([0.4, 0.4, 0], [5.4, 4.4, 4.2], 1.4, [14, 20, 24])
        .box([-2.6, -2.4, 0.6], [3.2, 3, 3.2], 1, [0, 30, -18])
        .box([3, 2.6, 0.4], [3, 2.8, 3], 0.9, [30, 0, 40]),
    ),
  );
}

/** A pedra que o Brutamontes arranca do chão e atira: a mesma que ele ergue (beasts.mjs) */
function boulder(turn) {
  const crack = (p) => (wobble(p[0] * 0.34 + p[2] * 0.2, p[1] * 0.34, 5) > 0.52 ? 'racha' : null);
  return solid(40, turn * 30, MATS, (m) =>
    m.part('laje', { k: 1.3, bump: [1, 0.24], paint: crack }, (g) =>
      g
        .ball([0, 0, 0], [12, 9.2, 9.6])
        .box([-3.4, -1.1, 1.1], [7.6, 6.9, 6.4], 1.5, [14, 20, 12])
        .box([5.6, 1.6, -1.1], [5.8, 5.4, 6.4], 1.3, [-10, 34, -16]),
    ),
  );
}

/** Onda de choque da pancada: labareda que avança rente ao chão, atirando lascas de pedra. Pé em y = centro + 13 */
function shockwave(_, f) {
  const size = 48;
  const foot = size / 2 + 13;
  const chips = range(7).map((k) => {
    const a = (k * 0.618) % 1;
    const life = (f / 6 + a) % 1;
    return [size / 2 - 15 + a * 30 + life * 4, foot - 8 - sin(life * PI) * (13 + (k % 3) * 5), 1 + (k % 2) * 0.7];
  });
  return plot(size, size, (x, y) => {
    if (y > foot) return null;
    for (const [cx, cy, r] of chips) if (abs(x - cx) + abs(y - cy) < r + 0.6) return [y < cy ? 0x9a8c78 : 0x5a4c40, 1];
    const u = (x - size / 2) / 17;
    if (abs(u) > 1) return null;
    const h = (foot - y) / 27;
    // A crista inclina para a frente
    const lean = u - 0.32 + h * 0.5;
    const tongues = 0.16 * sin(x * 0.62 + f * 1.05) + 0.12 * wobble(x * 0.16 - f * 0.7, y * 0.15 + f * 0.5, 1);
    const crest = ((1 - lean * lean * 1.15) * 0.95 + tongues) * min(1, (1 - abs(u)) * 3.4);
    const v = (crest - h) * 1.35;
    return burn(v > 0 ? min(1, 0.1 + v + (u > 0.3 ? 0.08 : 0)) : 0, HEAT.fire);
  });
}

/** Meia-lua de fogo que a espada do Cavaleiro lança: fio aceso na frente, línguas que ficam para trás */
const crescent = (ang, f) =>
  energy(60, ang, HEAT.fire, (u, v) => {
    // Sobra entre dois círculos: `cut` = px para dentro da borda da frente; `back` = px até a borda de trás
    if (u < -17) return 0;
    const cut = 25 - hypot(u + 3, v * 0.96) + 0.5 * sin(v * 0.8 + f * 1.6);
    const back = hypot(u + 14, v * 0.96) - 26;
    if (cut < 0) return u > -6 ? max(0, 0.2 + cut * 0.07) : 0;
    if (back > 0) return 0.42 + 0.72 * (back / (cut + back)) * min(1, (cut + back) / 5);
    // Línguas que ficam para trás, cada uma com o seu comprimento
    const lane = Math.round(v / 5);
    const long = 7 + 11 * abs(sin(lane * 2.4 + f * 1.9)) * (1 - (v / 26) ** 2);
    return max(0, 1 + back / long) * max(0, 1 - abs(v - lane * 5) / 3.2) * 0.66;
  });

// ---------- monstros do Ato 2 ----------
/** Espinho da Craca: agulha de osso com farpas e ponta de coral */
const spine = (ang) =>
  solid(28, ang, MATS, (m) => {
    m.part('osso', { k: 0.4 }, (g) => {
      g.cone([-9, 0, 0], [6, 0, 0], 0.7, 1.35);
      for (const [x, s] of [[-5, 1], [-2, -1], [1.4, 1]]) g.cone([x, 0, 0], [x - 2.6, s * 2.6, 0.6], 0.7, 0.25);
    });
    m.part('coral', { k: 0.3 }, (g) => g.cone([5.6, 0, 0], [10.6, 0, 0], 1.5, 0.3));
  });

/** Grito: arcos de som que abrem para a frente */
const shriek = (ang, f) =>
  plot(48, 48, (x, y) => {
    const a = (ang * PI) / 180;
    const [dx, dy] = [x - 24, y - 24];
    const [u, v] = [dx * cos(a) + dy * sin(a) + 12, dy * cos(a) - dx * sin(a)];
    const d = hypot(u, v * 0.92);
    const open = abs(Math.atan2(v, u));
    if (open > 0.92 || d > 23) return null;
    const wave = ((d - f * 1.6) % 6.4 + 6.4) % 6.4;
    const jag = 0.5 * wobble(open * 7, d * 0.2, f);
    if (wave + jag > 2.1 || d < 5) return null;
    const k = (1 - d / 30) * (1 - (open / 0.92) ** 3 * 0.7);
    return [wave + jag < 1 ? 0xf4fffc : 0x9ae8e0, 0.35 + 0.6 * k];
  });

/** Onda da Mãe das Marés: sobe pelas costas e a crista se dobra para a frente sobre o tubo. Pé em y = centro + 13 */
function wave(_, f) {
  const size = 62;
  const foot = size / 2 + 13;
  const turn = (f / 6) * TAU;
  // Dedos de espuma que caem da ponta da crista
  const drops = range(9).map((k) => {
    const life = (f / 6 + k * 0.37) % 1;
    return [15 + (k % 4) * 1.7 + life * 7, 21 - (k % 3) * 2 + sin(life * PI) * 3 - life * 13, k % 3 ? 0.9 : 1.5];
  });
  return plot(size, size, (x, y) => {
    const [u, h] = [x - size / 2, foot - y];
    if (h < 0) return null;
    for (const [cx, cy, r] of drops) if (hypot(u - cx, h - cy) < r) return [0xe8fffa, 0.95];
    // Espuma que ferve no pé, na frente e atrás
    const boil = 3.4 + 1.6 * sin(u * 0.62 + turn) + 1.2 * wobble(u * 0.35, f, 3);
    if (h < boil * clamp((25 - abs(u + 1)) / 7)) return [h > boil - 1.3 || wobble(u * 0.5, h * 0.7 - f, 7) > 0.15 ? 0xf4fffc : 0x9ae8e0, 1];
    const ripple = sin(u * 0.5 + turn) * 0.7;
    const outer = hypot((u - 2) / 16, (h - 12.5) / (15 + ripple)); // casca de fora
    const tube = hypot((u - 8.5) / 10, (h - 10.5) / 10.5); // vão por baixo da crista
    const slope = 27 * clamp((u + 27) / 25) ** 1.7 + ripple;
    const back = u > -26 && u < 2 && h < slope && tube > 1;
    const crest = outer < 1 && tube > 1 && !(u > 6 && h < 9);
    if (!back && !crest) {
      // Parede de dentro do tubo: água escura riscada, em meia-lua
      if (tube <= 1 && u < 12 && hypot((u - 14) / 10, (h - 8.5) / 11) > 1) return [sin(tube * 13 - turn) > 0.6 ? 0x1f7680 : 0x0d414c, 0.88];
      return null;
    }
    const around = Math.atan2(h - 10.5, u - 8.5); // 0 na ponta da crista, PI nas costas
    const rim = crest && u > -6 ? (1 - outer) * 15 : slope - h;
    if (rim < 1.6 + (crest ? 1.8 * clamp(1.3 - around) : 0)) return [wobble(x * 0.45, y * 0.45 - f, 2) > 0.35 ? 0xb8f4ec : 0xf4fffc, 1];
    if (tube < 1.1) return [0xa8efe6, 1]; // fio de luz na borda do tubo
    const flow = sin(tube * 9 + around * 2.2 - turn) + 0.5 * wobble(u * 0.16, h * 0.16 + f * 0.3, 5);
    return [flow > 0.8 ? 0x7ff0e0 : rim < 5 || flow > 0.1 ? 0x3cbcb2 : h > 9 ? 0x238a90 : 0x17626e, 0.95];
  });
}

/** Gêiser: jato que sobe, cabeça de espuma e cauda que se desfaz */
function geyser(_, f) {
  const size = 72;
  return plot(size, size, (x, y) => {
    const [u, h] = [x - size / 2, size / 2 + 18 - y]; // h: altura a partir do meio da cauda
    const head = hypot(u / 9, (h - 30) / 7.5) + 0.22 * wobble(x * 0.3, y * 0.3 + f * 1.4, 1);
    if (head < 1) return [head > 0.72 || wobble(x * 0.35, y * 0.35 + f, 4) > 0.1 ? 0xf4fffc : 0xa8efe6, 1];
    const t = (30 - h) / 46; // 0 na cabeça, 1 no fim da cauda
    if (t < 0 || t > 1) return null;
    const r = 6.4 - t * 1.2 + sin(h * 0.5 + f * 2.1) * 0.8;
    const d = abs(u + sin(h * 0.16 + f) * 0.8) / r;
    if (d > 1 || (t > 0.55 && wobble(x * 0.28, y * 0.16 + f * 1.3, 7) < (t - 0.55) * 3.4 - 0.75)) return null;
    const v = d + 0.35 * wobble(x * 0.45, y * 0.12 + f * 0.9, 9);
    return [v < 0.3 ? 0xe8fffa : v < 0.62 ? 0x7ff0e0 : v < 0.86 ? 0x2ab0a0 : 0x1a7078, d > 0.8 ? 0.85 : 0.95];
  });
}

const tiers = (key, spec, draw) => [0, 1, 2].map((t) => [`${key}${t ? `-mk${t + 1}` : ''}`, { ...spec, draw: (turn, f) => draw(turn, f, t) }]);
export const SHOTS = Object.fromEntries([
  ...tiers('trocket', { turns: 'aim', frames: 4, fps: 18 }, rocket),
  ...tiers('tgrenade', { turns: 'spin', frames: 12, fps: 26 }, (_, f, t) => grenade(f, 0, t)),
  ...tiers('tplasma', { turns: 'aim', frames: 4, fps: 20 }, plasma),
  ...tiers('tglob', { turns: 'still', frames: 8, fps: 14 }, globe),
  ['rocket', { turns: 'aim', frames: 4, fps: 16, draw: skullRocket }],
  ['plasma', { turns: 'aim', frames: 4, fps: 12, draw: wisp }],
  ['acid', { turns: 'aim', frames: 4, fps: 12, draw: acid }],
  ['rock', { turns: 'spin', frames: 12, fps: 14, draw: (_, f) => rock(f) }],
  ['boulder', { turns: 'spin', frames: 12, fps: 10, draw: (_, f) => boulder(f) }],
  ['shock', { turns: 'still', frames: 6, fps: 16, draw: shockwave }],
  ['crescent', { turns: 'aim', frames: 4, fps: 16, draw: crescent }],
  ['spine', { turns: 'aim', frames: 1, fps: 1, draw: spine }],
  ['shriek', { turns: 'aim', frames: 4, fps: 14, draw: shriek }],
  ['wave', { turns: 'still', frames: 6, fps: 14, draw: wave }],
  ['geyser', { turns: 'still', frames: 6, fps: 18, draw: geyser }],
]);

/** Todos os quadros de um projétil: em cada giro, a animação inteira */
export function shotFrames(spec) {
  const turns = spec.turns === 'aim' ? ANGLES : [0];
  return turns.flatMap((ang) => range(spec.frames).map((f) => spec.draw(ang, f)));
}
