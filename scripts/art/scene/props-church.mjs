// Objetos da catedral: santos de pedra, sinos, cadeiras do coro, estante, incensário, pia e confessionário.
import { model, noise3, rotM } from '../sculpt.mjs';
import { hash as H } from './noise.mjs';

const grime =
  (seed, limit = 0.6) =>
  (p) =>
    noise3(p[0] * 0.1 + seed * 5, p[1] * 0.07, p[2] * 0.1) > limit ? 'pedraUmida' : null;
const grain = (seed) => (p) => (noise3(p[0] * 0.3, p[1] * 0.08 + seed, p[2] * 0.3) > 0.57 ? 'madeira2' : null);

/** Santo de pedra, maior que uma pessoa; `kind`: 'sword', 'book' ou 'headless' (sem cabeça, com ela nas mãos) */
function saint(kind = 'sword', seed = 1) {
  const m = model();
  const [cx, y1] = [50, 206];
  const paint = grime(seed);
  const P = { bump: [0.45, 0.24], paint };
  m.part('pedraClara', P, (g) =>
    g
      .box([cx, y1 - 6, 0], [30, 6, 20], 1.2)
      .box([cx, y1 - 18, 0], [24, 7, 16], 1)
      .box([cx, y1 - 27, 0], [27, 2.4, 18], 0.8),
  );
  m.push(rotM(0, 14, 0), [cx, y1 - 29, 0]);
  // Túnica e manto em pregas compridas
  m.part('pedraClara', { k: 7, bump: [0.7, 0.15], paint }, (g) =>
    g.cone([0, -2, 0], [0, -60, 0], 17, 12).cone([0, -60, 0], [0, -104, 0], 12, 13).ball([0, -110, 0], [18, 9, 11]),
  );
  for (let i = -4; i <= 4; i++) {
    const a = Math.abs(i);
    m.part('pedraClara', { k: 2, bump: [0.35, 0.2], paint }, (g) =>
      g.cone([i * 4.1, -0.5, 13.6 - a * 1.8], [i * 2.5, -58 - H(i + 9, seed) * 22, 11.4 - a * 1.1], 2.4, 1.4),
    );
  }
  for (const s of [-1, 1])
    m.part('pedra', { k: 3, bump: [0.6, 0.2], paint }, (g) =>
      g.cone([s * 17, -106, -3], [s * 19, -40, -6], 6, 7).cone([s * 19, -40, -6], [s * 17, -6, -6], 7, 5),
    );
  const hands = kind === 'sword' ? [0, -78] : [0, -84];
  m.part('pedraClara', { k: 2.4, bump: [0.35, 0.3], paint }, (g) => {
    for (const s of [-1, 1]) g.cone([s * 17, -108, 4], [s * 18, -88, 10], 6, 5.2).cone([s * 18, -88, 10], [s * 4, hands[1], 18], 5.2, 3.6);
    g.ball([0, hands[1], 18.6], [5.4, 4.6, 4]);
  });
  const head = ([x, y, z], tilt) => {
    m.push(rotM(tilt, 8, 0), [x, y, z]);
    // Capuz (ou mitra), rosto fundo, nariz e barba comprida
    m.part('pedra', { k: 2, bump: [0.4, 0.3], paint }, (g) => {
      g.ball([0, -1, -1], [9.4, 10.4, 9]);
      if (kind === 'book') g.cone([0, -7, 0], [0, -17, 0], 8.4, 6.4).cone([0, -17, 0], [0, -27, 0], 6.4, 0.8);
      g.ball([0, 1.6, 8.4], [6.2, 8, 6.4], undefined, true);
    });
    m.part('pedraClara', { k: 1, bump: [0.3, 0.4], paint }, (g) =>
      g.ball([0, 0.6, 2.4], [5.2, 6.4, 4.6]).cone([0, -1.4, 6.6], [0, 2.4, 7.8], 0.8, 1.2).box([0, -2.6, 6.2], [4, 0.8, 1], 0.4),
    );
    m.part('pedraClara', { k: 1.6, bump: [0.8, 0.5], paint }, (g) => g.cone([0, 5, 4.6], [0, 15, 5], 4.6, 1.2).ball([0, 4.6, 5], [4.8, 2.4, 3]));
    for (const s of [-1, 1]) m.part('breu', {}, (g) => g.ball([s * 2.3, -0.6, 6.4], [1.3, 0.9, 1]));
    if (kind === 'book') m.part('ouro', {}, (g) => g.box([0, -14, 7], [1, 6, 0.8], 0.3).box([0, -15, 7], [3.2, 0.9, 0.8], 0.3));
    m.pop();
  };
  if (kind === 'headless') {
    m.part('pedraUmida', { bump: [1.2, 0.4] }, (g) => g.cone([0, -112, 0], [0.6, -121, 0], 5.6, 4.6));
    head([0, -94, 20], 10);
  } else {
    m.part('pedraClara', P, (g) => g.cone([0, -114, 0], [0, -122, 1], 5, 4.6));
    head([0, -129, 1.6], 12);
    // Resplendor, com um pedaço a menos
    m.part('ouro', { bump: [0.3, 0.3] }, (g) =>
      g.ring([0, -130, -6], [0, 0, 1], 15, 1.2).box([13, -143, -6], [6, 7, 4], 0.4, [0, 0, H(seed, 4) * 40], true),
    );
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      if (H(i, 6, seed) < 0.8 && !(a > 5.2))
        m.part('ouro', {}, (g) => g.cone([Math.cos(a) * 16, -130 + Math.sin(a) * 16, -6], [Math.cos(a) * 21, -130 + Math.sin(a) * 21, -6], 1, 0.4));
    }
  }
  if (kind === 'sword')
    m.part('pedraClara', P, (g) =>
      g
        .box([0, -38, 21], [2.6, 38, 1.2], 0.6)
        .box([0, -73, 21], [10, 1.8, 2], 0.6)
        .cone([0, -76, 21], [0, -88, 21], 1.7, 1.7)
        .ball([0, -90, 21], 2.6),
    );
  if (kind === 'book')
    m.part('pedraClara', P, (g) => g.box([-6, -88, 22], [6.6, 8, 1.6], 0.6, [16, 12, 0]).box([6, -88, 22], [6.6, 8, 1.6], 0.6, [16, -12, 0]));
  m.pop();
  return { w: 100, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/**
 * Sino de bronze pendurado num cepo de madeira; `size` = 1 (médio) a 2 (o grande). `part` separa o que se mexe (swings.mjs):
 * 'yoke' = o cepo, 'body' = o sino, 'clapper' = a bola do badalo; sem ela, tudo junto
 */
function bell(size = 1, seed = 1, part = null) {
  const m = model();
  const has = (name) => !part || part === name;
  const k = (v) => v * size;
  const w = Math.round(k(76));
  const [cx, top] = [w / 2, 6];
  const rust = (p) => (noise3(p[0] * 0.14 + seed, p[1] * 0.05, p[2] * 0.14) > 0.62 ? 'azinhavre' : null);
  const y = (v) => top + k(16 + v);
  const frame = { w, h: Math.round(k(76)) + 6, ox: Math.round(cx), oy: 2, axis: [cx, top + k(10)], m };
  if (has('yoke')) {
    m.part('madeira2', { bump: [0.4, 0.3], paint: grain(seed) }, (g) => g.box([cx, top + k(4), 0], [k(24), k(4.4), k(5)], 0.8));
    m.part('ferro', {}, (g) => {
      for (const s of [-1, 1]) g.box([cx + s * k(12), top + k(6), 0], [k(1.6), k(7), k(5.8)], 0.4);
    });
  }
  if (has('clapper'))
    m.part('ferro', {}, (g) => g.cone([cx, y(34), 0], [cx, y(46), 0], k(1.4), k(1.8)).ball([cx, y(50), 0], [k(4), k(4.6), k(4)]));
  if (!has('body')) return frame;
  m.part('ferro', {}, (g) => g.ring([cx, top + k(13), 0], [0, 0, 1], k(4), k(1.4)));
  // Perfil do sino: ombro, saia e boca aberta
  m.part('bronze', { k: k(3), bump: [0.35, 0.3], paint: rust }, (g) =>
    g
      .ball([cx, y(7), 0], [k(15), k(8), k(15)])
      .cone([cx, y(8), 0], [cx, y(30), 0], k(15), k(18))
      .cone([cx, y(30), 0], [cx, y(44), 0], k(18), k(27))
      .box([cx, y(66), 0], [k(40), k(21), k(40)], 0, undefined, true),
  );
  for (const [v, r, e] of [
    [44.5, 27.4, 2],
    [36, 21.4, 0.9],
    [13, 15.6, 0.9],
    [16, 15.9, 0.6],
  ])
    m.part('bronze', { bump: [0.25, 0.4], paint: rust }, (g) => g.ring([cx, y(v), 0], [0, 1, 0], k(r), k(e)));
  // Faixa de crânios em volta
  for (let i = 0; i < 7; i++) {
    const a = ((i + 0.5) / 7) * Math.PI;
    m.part('bronze', { k: 0.6 }, (g) =>
      g
        .ball([cx + Math.cos(a) * k(17.4), y(24), Math.sin(a) * k(17.4)], [k(2.6), k(2.8), k(2)])
        .ball([cx + Math.cos(a) * k(17.6), y(27), Math.sin(a) * k(17.6)], [k(1.7), k(1.4), k(1.4)]),
    );
  }
  return frame;
}

/** Cadeiras do coro: `n` lugares de espaldar alto, com arcos e florões */
function stalls(n = 4, seed = 1) {
  const m = model();
  const y1 = 86;
  const W = 27;
  const w = n * W + 12;
  const P = { bump: [0.35, 0.3], paint: grain(seed) };
  m.part('madeira2', P, (g) => g.box([w / 2, y1 - 3, 2], [w / 2 - 3, 3, 12], 0.6));
  for (let i = 0; i < n; i++) {
    const x = 6 + (i + 0.5) * W;
    const fallen = H(i, 2, seed) < 0.16;
    m.part('madeira', P, (g) => g.box([x, y1 - 42, -8], [W / 2 - 1, 36, 1.4], 0.4));
    m.part('madeira2', P, (g) => g.box([x, y1 - 38, -6], [8, 24, 0.8], 0.3).ball([x, y1 - 62, -6], [8, 9, 0.9]));
    m.part('madeira', P, (g) => g.box([x, y1 - 22, 0], [W / 2 - 3, 1.6, 8], 0.6, fallen ? [58, 0, 4] : [0, 0, 0]));
    m.part('ouro', {}, (g) => g.ring([x, y1 - 58, -4.6], [0, 0, 1], 4.4, 0.8).cone([x, y1 - 78, -6], [x, y1 - 85, -6], 1.8, 0.5));
    m.part('madeira', { k: 1, ...P }, (g) =>
      g.cone([x - 11, y1 - 70, -6], [x, y1 - 79, -6], 1.6, 1.6).cone([x, y1 - 79, -6], [x + 11, y1 - 70, -6], 1.6, 1.6),
    );
  }
  for (let i = 0; i <= n; i++) {
    const x = 6 + i * W;
    m.part('madeira', { k: 1, ...P }, (g) =>
      g
        .box([x, y1 - 14, 0], [1.7, 12, 9], 0.6)
        .box([x, y1 - 48, -7], [2, 32, 2.4], 0.5)
        .ball([x, y1 - 27, 7], [2.4, 2.4, 3.4])
        .ball([x, y1 - 81, -7], [2.4, 3, 2.4]),
    );
  }
  return { w, h: y1 + 2, ox: Math.round(w / 2), oy: y1 + 1, m };
}

/** Estante de coro com um livro aberto */
function lectern(seed = 1) {
  const m = model();
  const [cx, y1] = [22, 66];
  m.part('ferro', { k: 0.8 }, (g) => {
    for (const [dx, z] of [
      [-9, 4],
      [9, 4],
      [0, -7],
    ])
      g.cone([cx, y1 - 10, 0], [cx + dx, y1 - 1, z], 1.3, 1.5);
    g.cone([cx, y1 - 8, 0], [cx, y1 - 44, 0], 1.5, 1.3).ball([cx, y1 - 26, 0], [2.8, 2.2, 2.8]);
  });
  m.push(rotM(-52, 12, 0), [cx, y1 - 50, 0]);
  m.part('madeira2', { bump: [0.3, 0.3], paint: grain(seed) }, (g) => g.box([0, 0, 0], [17, 12, 1.2], 0.5).box([0, 12, 2], [17, 1.2, 2], 0.4));
  m.part(
    'cera',
    { bump: [0.3, 0.3], paint: (p) => (Math.abs(p[1] % 2.6) < 0.7 && Math.abs(p[0]) > 2 && Math.abs(p[0]) < 12 ? 'junta' : null) },
    (g) => g.box([-7, -1, 2.4], [6.8, 9.4, 1.4], 0.6, [0, 7, 0]).box([7, -1, 2.4], [6.8, 9.4, 1.4], 0.6, [0, -7, 0]),
  );
  m.pop();
  return { w: 44, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Incensário de ouro numa corrente curta, com brasa dentro (pendura pelo topo) */
function censer(seed = 1) {
  const m = model();
  const cx = 16;
  for (const [dx, z] of [
    [-6, 3],
    [6, 3],
    [0, -6],
  ])
    m.part('ouro', {}, (g) => g.cone([cx, 5, 0], [cx + dx, 34, z], 0.6));
  m.part('ouro', {}, (g) => g.ring([cx, 4, 0], [0, 0, 1], 2.4, 0.8));
  m.part('ouro', { k: 1, bump: [0.3, 0.5] }, (g) =>
    g.ball([cx, 42, 0], [9, 7, 9]).cone([cx, 48, 0], [cx, 54, 0], 3, 5).box([cx, 38, 0], [14, 2.4, 14], 0, undefined, true),
  );
  m.part('ouro', { k: 0.8, bump: [0.3, 0.5] }, (g) =>
    g.ball([cx, 32, 0], [8, 5, 8]).cone([cx, 28, 0], [cx, 20, 0], 3, 0.8).box([cx, 37, 0], [12, 3, 12], 0, undefined, true),
  );
  m.part('brasa', {}, (g) => g.ball([cx, 37, 0], [6.6, 3.4, 6.6]));
  void seed;
  return { w: 32, h: 58, ox: cx, oy: 2, axis: [cx, 4], m };
}

/** Pia de pedra cheia de sangue */
function font(seed = 1) {
  const m = model();
  const [cx, y1] = [26, 50];
  const P = { bump: [0.45, 0.28], paint: grime(seed) };
  m.part('pedraClara', P, (g) =>
    g
      .box([cx, y1 - 2.4, 0], [16, 2.6, 13], 0.8)
      .cone([cx, y1 - 5, 0], [cx, y1 - 26, 0], 8, 6)
      .ring([cx, y1 - 16, 0], [0, 1, 0], 6.4, 1.6),
  );
  m.part('pedraClara', { k: 1.6, ...P }, (g) => g.ball([cx, y1 - 32, 0], [22, 11, 17]).box([cx, y1 - 46, 0], [26, 9.4, 22], 0, undefined, true));
  m.part('pedraClara', P, (g) => g.ring([cx, y1 - 36.6, 0], [0, 1, 0], 18.4, 2.4));
  m.part('sangue', { k: 1 }, (g) => {
    g.cyl([cx, y1 - 37, 0], [cx, y1 - 38.6, 0], 18, 0.3);
    for (const [x, long] of [
      [-13, 12],
      [-5, 7],
      [4, 16],
      [12, 9],
    ])
      g.cone([cx + x, y1 - 37, 17 - Math.abs(x) * 0.4], [cx + x * 0.96, y1 - 37 + long, 17.6 - Math.abs(x) * 0.5], 1.7, 0.7);
  });
  return { w: 52, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Confessionário de madeira, com três arcos, cortina no meio e cruz no alto */
function confessional(seed = 1) {
  const m = model();
  const [cx, y1] = [46, 122];
  const P = { bump: [0.35, 0.28], paint: grain(seed) };
  m.part('madeira2', P, (g) => g.box([cx, y1 - 3, 0], [42, 3, 14], 0.8).box([cx, y1 - 48, -6], [40, 44, 8], 0.6));
  for (const x of [-39, -14, 14, 39])
    m.part('madeira', P, (g) => g.box([cx + x, y1 - 48, 4], [2.8, 44, 3], 0.6).ball([cx + x, y1 - 94, 4], [3, 3.4, 3]));
  m.part('madeira', P, (g) => g.box([cx, y1 - 90, 3], [43, 3, 5], 0.8).box([cx, y1 - 24, 3], [41, 1.6, 3], 0.4));
  for (const [x, half] of [
    [-26.5, 10],
    [26.5, 10],
    [0, 11],
  ]) {
    m.part('breu', {}, (g) => g.box([cx + x, y1 - 50, 2.6], [half, 24, 0.8], 0.3).ball([cx + x, y1 - 74, 2.6], [half, 10, 0.9]));
    if (x) for (const d of [-6, -2, 2, 6]) m.part('madeira', P, (g) => g.box([cx + x + d, y1 - 52, 3.8], [0.8, 24, 0.6], 0.2));
  }
  m.part('pano', { k: 1, bump: [0.5, 0.2] }, (g) => {
    for (let i = 0; i < 6; i++) g.cone([cx - 9 + i * 3.4, y1 - 74, 4], [cx - 9.6 + i * 3.2, y1 - 28 + H(i, 1, seed) * 5, 5 + (i % 2)], 2, 2.3);
  });
  m.part('madeira', { k: 1.4, ...P }, (g) =>
    g.cone([cx - 22, y1 - 94, 2], [cx, y1 - 110, 2], 2.6, 2.6).cone([cx, y1 - 110, 2], [cx + 22, y1 - 94, 2], 2.6, 2.6),
  );
  m.part('ouro', {}, (g) =>
    g
      .box([cx, y1 - 116, 2], [0.9, 5, 0.9], 0.3)
      .box([cx, y1 - 117.4, 2], [3, 0.9, 0.9], 0.3)
      .ring([cx, y1 - 117.4, 2], [0, 0, 1], 2.2, 0.5),
  );
  return { w: 92, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Retábulo profanado: mesa de pedra, tríptico dourado com o sol negro no meio e crânios por toda parte */
function retable(seed = 1) {
  const m = model();
  const [cx, y1] = [70, 138];
  const P = { bump: [0.4, 0.28], paint: grime(seed) };
  const G = { bump: [0.35, 0.4], paint: (p) => (noise3(p[0] * 0.3 + seed, p[1] * 0.3, p[2] * 0.3) > 0.74 ? 'madeira2' : null) };
  m.part('pedraClara', P, (g) => g.box([cx, y1 - 3, 0], [66, 3.4, 17], 0.9).box([cx, y1 - 42, 0], [58, 3.4, 14], 1));
  m.part('pedra', P, (g) => g.box([cx, y1 - 22, 0], [52, 17, 11], 0.9));
  // Fileira de crânios embutida na frente da mesa
  for (let i = 0; i < 9; i++) {
    const x = cx - 44 + i * 11;
    m.part('osso', { k: 0.8 }, (g) => g.ball([x, y1 - 24, 11], [4.4, 4.6, 3.6]).ball([x, y1 - 19, 11.4], [2.8, 2.4, 2.6]));
    for (const s of [-1, 1]) m.part('breu', {}, (g) => g.ball([x + s * 1.8, y1 - 23.4, 14.2], [1.2, 1.4, 1]));
  }
  // Tríptico: painel do meio mais alto, asas viradas para dentro
  m.part('ouro', G, (g) =>
    g
      .box([cx, y1 - 78, -4], [22, 33, 2.4], 0.6)
      .cone([cx - 21, y1 - 110, -4], [cx, y1 - 128, -4], 2.6, 2.6)
      .cone([cx, y1 - 128, -4], [cx + 21, y1 - 110, -4], 2.6, 2.6),
  );
  m.part('madeira2', G, (g) => g.box([cx, y1 - 78, -1.8], [18.6, 29, 1], 0.4).ball([cx, y1 - 110, -3], [17, 14, 1.6]));
  for (const s of [-1, 1]) {
    m.push(rotM(0, s * -26, 0), [cx + s * 24, y1 - 72, -3]);
    m.part('ouro', G, (g) =>
      g
        .box([s * 15, 0, 0], [15, 27, 1.8], 0.5)
        .cone([s * 1, -27, 0], [s * 15, -40, 0], 2, 2)
        .cone([s * 15, -40, 0], [s * 29, -27, 0], 2, 2),
    );
    m.part('madeira2', G, (g) => g.box([s * 15, 1, 1.6], [12, 23, 0.8], 0.3));
    // Santo sem rosto em cada asa
    m.part('pano', { k: 1.4, bump: [0.4, 0.4] }, (g) => g.cone([s * 15, 22, 2.6], [s * 15, -4, 2.6], 7, 3.6));
    m.part('ouro', {}, (g) => g.ring([s * 15, -11, 2.6], [0, 0, 1], 6, 0.8));
    m.part('breu', {}, (g) => g.ball([s * 15, -11, 3], [3.6, 4.4, 1.4]));
    m.pop();
  }
  // Sol negro com raios de ouro
  m.part('breu', {}, (g) => g.ball([cx, y1 - 86, 0], [10.4, 10.4, 2.6]));
  m.part('ouro', {}, (g) => g.ring([cx, y1 - 86, 1], [0, 0, 1], 11.4, 1.3));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const long = i % 2 ? 17 : 22;
    m.part('ouro', {}, (g) =>
      g.cone([cx + Math.cos(a) * 13, y1 - 86 + Math.sin(a) * 13, 0], [cx + Math.cos(a) * long, y1 - 86 + Math.sin(a) * long, 0], 1.4, 0.4),
    );
  }
  m.part('sangue', { k: 1 }, (g) => {
    for (const [x, long] of [
      [-30, 14],
      [-12, 22],
      [6, 11],
      [27, 18],
    ])
      g.cone([cx + x, y1 - 44, 13.6], [cx + x + 0.6, y1 - 44 + long, 12.6], 2, 0.7);
    g.box([cx - 4, y1 - 45.8, 5], [38, 0.6, 7], 0.3);
  });
  const fire = [];
  for (const [dx, tall] of [
    [-50, 12],
    [-43, 17],
    [-36, 9],
    [37, 10],
    [44, 16],
    [51, 11],
  ]) {
    const y = y1 - 46 - tall;
    m.part('cera', { k: 0.6, bump: [0.25, 0.6] }, (g) =>
      g.cyl([cx + dx, y1 - 46, 4], [cx + dx, y, 4], 1.9, 0.4).ball([cx + dx, y1 - 46, 4], [3, 1, 2.6]),
    );
    fire.push([Math.round(cx + dx), Math.round(y)]);
    m.spot([cx + dx, y - 0.6, 4], 0x3a2018, { glow: false });
    for (const [dy, c] of [
      [1.6, 0xfff0b0],
      [2.6, 0xffc860],
      [3.6, 0xf08a30],
    ])
      m.spot([cx + dx, y - dy, 4], c);
  }
  return { w: 140, h: y1 + 2, ox: cx, oy: y1 + 1, m, fire };
}

export const CHURCH_PROPS = { saint, bell, stalls, lectern, censer, font, confessional, retable };
