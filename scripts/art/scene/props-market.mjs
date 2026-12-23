// Objetos do Mercado Submerso (Ato 2), no mesmo formato de props.mjs: a feira, a fonte do largo e o salão dos arpoadores.
import { model, noise3, rotM } from '../sculpt.mjs';
import { hash as H } from './noise.mjs';

const TAU = Math.PI * 2;
const planks = (seed = 0) => ({ bump: [0.4, 0.3], paint: (p) => (noise3(p[0] * 0.12 + seed, p[1] * 0.5, p[2] * 0.2) > 0.62 ? 'madeira2' : null) });
const rust = (seed = 0, limit = 0.58) => ({
  bump: [0.35, 0.4],
  paint: (p) => (noise3(p[0] * 0.24 + seed, p[1] * 0.2, p[2] * 0.2) > limit ? 'ferrugem' : null),
});
/** Listras de `step` px ao longo de x, na cor do pano e em cru */
const striped = (cx, step, seed) => ({
  bump: [0.35, 0.35],
  paint: (p) => (Math.floor((p[0] - cx + 400) / step) % 2 ? 'vela' : noise3(p[0] * 0.1 + seed, p[1] * 0.2, 2) > 0.7 ? 'saco' : null),
});

/** Peixe deitado de lado: corpo, rabo e olho; `a` = giro em graus */
function fish(m, [x, y, z], long, a, mat = 'peixe') {
  m.push(rotM(0, 0, a), [x, y, z]);
  m.part(mat, { k: 1.4, bump: [0.2, 1.1] }, (g) =>
    g.ball([0, 0, 0], [long * 0.5, long * 0.17, long * 0.12]).cone([long * 0.38, 0, 0], [long * 0.6, 0, 0], long * 0.08, long * 0.05),
  );
  m.part(mat, {}, (g) => g.box([long * 0.68, 0, 0], [long * 0.09, long * 0.15, 0.5], 0.3));
  m.spot([-long * 0.34, -long * 0.04, long * 0.13], 0x14161c);
  m.pop();
}

/** Cesto de palha com o que se vende: `kind` = peixe, concha ou laranja */
function basket(kind = 'peixe', seed = 1) {
  const m = model();
  const [cx, y1] = [19, 28];
  const weave = {
    k: 0.6,
    bump: [0.9, 0.9],
    paint: (p) => ((Math.floor(p[1] / 2.4) + Math.floor(Math.atan2(p[2], p[0] - cx) * 5)) % 2 ? 'corda' : null),
  };
  m.part('palha', weave, (g) => {
    for (let i = 0; i < 6; i++) g.cyl([cx, y1 - 0.5 - i * 2.3, 0], [cx, y1 - 3.2 - i * 2.3, 0], 9.4 + i * 0.85, 0.8);
  });
  m.part('breu', {}, (g) => g.cyl([cx, y1 - 13, 0], [cx, y1 - 14.6, 0], 12, 0.3));
  m.part('palha', { bump: [0.7, 1] }, (g) => g.ring([cx, y1 - 14, 0], [0, 1, 0], 14, 1.7).ring([cx, y1 - 1.6, 0], [0, 1, 0], 9.4, 1.3));
  if (kind === 'peixe')
    for (let i = 0; i < 7; i++)
      fish(
        m,
        [cx - 9 + ((i * 5) % 19), y1 - 16 - (i % 3) * 2.6, 9 - i * 1.4],
        15 + H(i, 1, seed) * 5,
        (H(i, 2, seed) - 0.5) * 70 + (i % 2 ? 180 : 0),
        i % 4 === 1 ? 'peixeRubro' : 'peixe',
      );
  else
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * TAU * 2.6;
      const r = 11 * Math.sqrt(1 - i / 14);
      const at = [cx + Math.cos(a) * r, y1 - 16 - (i / 13) * 6, Math.sin(a) * r * 0.8];
      m.part(kind === 'concha' ? 'concha' : 'peixeRubro', { bump: [kind === 'concha' ? 1.1 : 0.2, 0.9] }, (g) =>
        g.ball(at, kind === 'concha' ? [4, 3, 3.6] : [3.6, 3.6, 3.6]),
      );
    }
  return { w: 38, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Banca de feira: balcão com o gelo inclinado, mercadoria, caixote embaixo e toldo listrado; `cloth` = cor do pano */
function stall(cloth = 'lona', kind = 'peixe', seed = 1) {
  const m = model();
  const [cx, y1] = [60, 112];
  const W = planks(seed);
  m.part('madeira', W, (g) => {
    for (const x of [-48, 48]) for (const z of [-15, 17]) g.cone([cx + x, y1, z], [cx + x, y1 - (z < 0 ? 103 : 82), z], 1.9);
  });
  // Balcão: tampo, frente de tábuas e pés
  m.part('madeira', W, (g) => g.box([cx, y1 - 33, 3], [51, 1.8, 17], 0.4));
  for (let i = 0; i < 9; i++) m.part(i % 3 === 1 ? 'madeira2' : 'madeira', W, (g) => g.box([cx - 44 + i * 11, y1 - 21, 17], [5.1, 10.4, 1], 0.3));
  m.part('madeira2', W, (g) => g.box([cx, y1 - 6, 14], [47, 1.6, 1.6], 0.4));
  // Tabuleiro inclinado
  m.push(rotM(-26, 0, 0), [cx, y1 - 37, 2]);
  m.part('madeira2', W, (g) => g.box([0, 0, 0], [46, 1.6, 14], 0.4));
  m.part(kind === 'peixe' ? 'vidroClaro' : 'saco', { bump: [0.8, 0.8] }, (g) => g.box([0, -2.4, 0], [44, 1.8, 12.6], 1));
  if (kind === 'peixe')
    for (let i = 0; i < 12; i++) {
      const [c, r] = [i % 4, Math.floor(i / 4)];
      fish(
        m,
        [-32 + c * 21 + (r % 2) * 5, -6, 8 - r * 7.6],
        17 + H(i, 3, seed) * 4,
        (r % 2 ? 180 : 0) + (H(i, 4, seed) - 0.5) * 16,
        (i * 2 + seed) % 5 === 0 ? 'peixeRubro' : 'peixe',
      );
    }
  else
    for (let i = 0; i < 26; i++) {
      const [c, r] = [i % 13, Math.floor(i / 13)];
      const mat = ['concha', 'coral', 'perola', 'coralAmarelo'][(Math.floor(c / 3) + seed) % 4];
      m.part(mat, { bump: [0.8, 0.9] }, (g) => g.ball([-40 + c * 6.7, -5.4 - H(i, 5, seed) * 1.5, 5 - r * 9], [3.2, 2.8, 3.4]));
    }
  m.pop();
  // Toldo: pano do travessão de trás até a frente, com a barra recortada
  const cloths = striped(cx, 11, seed);
  m.push(rotM(-36, 0, 0), [cx, y1 - 93, 2]);
  m.part(cloth, { ...cloths, paint: (p) => cloths.paint([p[0], p[1], p[2]]) }, (g) => g.box([0, 0, 0], [55, 1.1, 21], 0.6));
  m.pop();
  for (let i = 0; i < 10; i++)
    m.part(cloth, cloths, (g) =>
      g
        .box([cx - 49.5 + i * 11, y1 - 77, 19.4], [5.4, 4, 0.7], 0.3)
        .cyl([cx - 49.5 + i * 11, y1 - 73.4, 19], [cx - 49.5 + i * 11, y1 - 73.4, 19.8], 5.2, 0.3),
    );
  // Embaixo: caixote e cesto
  m.part('tabua', W, (g) => g.box([cx - 30, y1 - 6, 4], [11, 6, 8], 0.5));
  m.part('palha', { bump: [0.9, 0.9] }, (g) => g.cone([cx + 27, y1 - 1, 6], [cx + 27, y1 - 9, 6], 7, 10));
  // Balança de gancho pendurada no toldo
  m.part('latao', {}, (g) =>
    g.cone([cx + 33, y1 - 74, 12], [cx + 33, y1 - 60, 12], 0.6).cyl([cx + 33, y1 - 58, 12], [cx + 33, y1 - 56.6, 12], 6.4, 0.4),
  );
  return { w: 122, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Peixes secando num varal, presos pelo rabo; o apoio é a vara, em cima */
function fishRack(n = 6, seed = 1) {
  const m = model();
  const w = n * 12 + 16;
  m.part('madeira', planks(seed), (g) => g.cone([4, 4, 0], [w - 4, 4, 0], 2));
  for (let i = 0; i < n; i++) {
    const x = 14 + i * 12;
    const long = 24 + H(i, 1, seed) * 10;
    m.part('corda', {}, (g) => g.cone([x, 5, 1], [x, 11, 1], 0.8));
    fish(m, [x, 12 + long * 0.66, 1], long, -90 + (H(i, 2, seed) - 0.5) * 12, H(i, 3, seed) < 0.3 ? 'peixeRubro' : 'peixe');
  }
  return { w, h: 58, ox: w / 2, oy: 4, m };
}

/** Balança de dois pratos, de latão */
function scales(seed = 1) {
  const m = model();
  const [cx, y1] = [24, 50];
  const lean = 6;
  m.part('latao', {}, (g) =>
    g
      .cyl([cx, y1, 0], [cx, y1 - 3, 0], 9, 0.6)
      .cyl([cx, y1 - 3, 0], [cx, y1 - 6, 0], 6, 0.6)
      .cone([cx, y1 - 5, 0], [cx, y1 - 40, 0], 1.8, 1.4)
      .ball([cx, y1 - 43, 0], [2.6, 3, 2.6])
      .cone([cx - 18, y1 - 38 - lean / 2, 0], [cx + 18, y1 - 38 + lean / 2, 0], 1.2),
  );
  for (const s of [-1, 1]) {
    const [px, py] = [cx + s * 18, y1 - 38 + (s * lean) / 2];
    m.part('ferro', {}, (g) => g.cone([px, py, 0], [px - 6, py + 18, 0], 0.4).cone([px, py, 0], [px + 6, py + 18, 0], 0.4));
    m.part('latao', {}, (g) => g.ball([px, py + 18, 0], [7.4, 2.2, 6]));
    if (s > 0) m.part('estanho', {}, (g) => g.cyl([px, py + 17, 1], [px, py + 11, 1], 2.6, 0.5).ball([px, py + 9.6, 1], 1.4));
    else fish(m, [px, py + 15, 2], 13, 4 + seed);
  }
  return { w: 50, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Sacas de grão, uma aberta */
function sacks(n = 3, seed = 1) {
  const m = model();
  const w = 26 + n * 15;
  const y1 = 36;
  const cloth = { k: 3, bump: [0.7, 0.45] };
  for (let i = 0; i < n; i++) {
    const x = 18 + i * 15;
    const [r, tall] = [9 + H(i, 1, seed) * 2, 19 + H(i, 2, seed) * 6];
    const z = i % 2 ? 7 : 0;
    m.part('saco', cloth, (g) =>
      g.ball([x, y1 - 6, z], [r + 1.6, 7, r]).ball([x + (H(i, 3, seed) - 0.5) * 3, y1 - tall * 0.6, z], [r, tall * 0.44, r * 0.9]),
    );
    if (i % 2) m.part('palha', { bump: [1.4, 1.2] }, (g) => g.ball([x, y1 - tall + 2, z], [r * 0.8, 3, r * 0.7]));
    else m.part('saco', cloth, (g) => g.cone([x, y1 - tall + 1, z], [x + 1, y1 - tall - 4, z], 2.2, 3.2));
    m.part('corda', {}, (g) => (i % 2 ? g.ring([x, y1 - tall + 3, z], [0, 1, 0.1], r * 0.86, 1.2) : g.ring([x, y1 - tall, z], [0, 1, 0], 3, 1)));
  }
  return { w, h: y1 + 2, ox: w / 2, oy: y1 + 1, m };
}

/** Rolos de pano empilhados */
function rolls(seed = 1) {
  const m = model();
  const [cx, y1] = [34, 34];
  const colors = ['lona', 'lonaAzul', 'lonaOcre', 'lojaVerde', 'lojaVinho', 'vela'];
  const put = (x, y, z, mat, long) => {
    m.part(mat, { bump: [0.35, 0.5] }, (g) => g.cyl([x - long, y, z], [x + long, y, z], 5, 0.6));
    m.part('madeira', {}, (g) => g.cyl([x - long - 1.6, y, z], [x + long + 1.6, y, z], 1.4, 0.2));
    for (const s of [-0.5, 0.5]) m.part('corda', {}, (g) => g.ring([x + s * long, y, z], [1, 0, 0], 5.1, 0.7));
  };
  for (let i = 0; i < 6; i++) {
    const row = i < 3 ? 0 : i < 5 ? 1 : 2;
    const col = i < 3 ? i : i < 5 ? i - 3 : 0;
    put(cx + (H(i, 1, seed) - 0.5) * 7, y1 - 5 - row * 8.6, 11 - col * 10 - row * 5, colors[(i * 2 + seed) % 6], 24 + H(i, 2, seed) * 5);
  }
  return { w: 68, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Fonte do largo: bacia de pedra em dois pratos e o peixe de bronze em pé, de boca aberta */
function fountain(seed = 1) {
  const m = model();
  const [cx, y1] = [66, 122];
  const stone = {
    bump: [0.6, 0.3],
    paint: (p) =>
      y1 - p[1] < 26 * noise3(p[0] * 0.16, p[1] * 0.1, p[2] * 0.16) - 4 ? 'musgo' : noise3(p[0] * 0.14 + seed, p[1] * 0.07, 2) > 0.72 ? 'sal' : null,
  };
  m.part('pedraClara', stone, (g) =>
    g
      .cyl([cx, y1, 0], [cx, y1 - 5, 0], 61, 1.4)
      .cyl([cx, y1 - 5, 0], [cx, y1 - 22, 0], 54, 2)
      .ring([cx, y1 - 23, 0], [0, 1, 0], 54, 4),
  );
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI;
    m.part('azulejoAzul', {}, (g) => g.ball([cx + Math.cos(a) * 54, y1 - 13, Math.sin(a) * 54], [3.4, 3.4, 1.8]));
  }
  m.part('breu', {}, (g) => g.cyl([cx, y1 - 22, 0], [cx, y1 - 24.6, 0], 50, 0.4));
  m.part('pedraClara', { ...stone, k: 3 }, (g) =>
    g
      .cone([cx, y1 - 20, 0], [cx, y1 - 46, 0], 9, 6)
      .cyl([cx, y1 - 45, 0], [cx, y1 - 49, 0], 11, 1.6)
      .cyl([cx, y1 - 48.6, 0], [cx, y1 - 53, 0], 19, 2)
      .cyl([cx, y1 - 52, 0], [cx, y1 - 57, 0], 26, 2)
      .ring([cx, y1 - 57, 0], [0, 1, 0], 27, 2.6),
  );
  m.part('breu', {}, (g) => g.cyl([cx, y1 - 56, 0], [cx, y1 - 58.4, 0], 24, 0.4));
  // Peixe de bronze: rabo para cima, corpo em S, boca aberta para a frente
  const B = { k: 3, bump: [0.7, 0.8], paint: (p) => (noise3(p[0] * 0.18 + seed, p[1] * 0.16, p[2] * 0.2) > 0.5 ? 'azinhavre' : null) };
  m.part('bronze', B, (g) =>
    g
      .ball([cx + 6, y1 - 66, 6], [13, 10, 10])
      .cone([cx + 2, y1 - 68, 3], [cx - 9, y1 - 82, 0], 9.6, 7.4)
      .cone([cx - 9, y1 - 82, 0], [cx - 5, y1 - 97, 0], 7.4, 4.6)
      .cone([cx - 5, y1 - 97, 0], [cx + 3, y1 - 104, 0], 4.6, 2.6),
  );
  m.part('bronze', { bump: [0.4, 0.8] }, (g) => {
    // Cauda em meia-lua
    for (const s of [-1, 1])
      g.cone([cx + 3, y1 - 104, 0], [cx + 3 + s * 9, y1 - 110, 0], 3, 2.6).cone(
        [cx + 3 + s * 9, y1 - 110, 0],
        [cx + 3 + s * 14, y1 - 118, 0],
        2.6,
        0.9,
      );
    for (let i = 0; i < 5; i++) g.cone([cx - 13 - (i > 2 ? 0 : i) * 1.4, y1 - 74 - i * 5, 2], [cx - 20 + i, y1 - 78 - i * 5, 1], 1.8, 0.8);
  });
  m.part('breu', {}, (g) => g.ball([cx + 16, y1 - 64, 11], [4.4, 5, 4]));
  m.part('bronze', B, (g) => g.ring([cx + 16, y1 - 64, 11], [0.8, 0, 0.6], 5.4, 1.8).ball([cx + 7, y1 - 72, 14], 2.8));
  m.part('dourado', {}, (g) => g.ball([cx + 7.6, y1 - 72.4, 16], 1.5));
  return { w: 132, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Caldeirão de derreter gordura, num fogão de tijolo apagado, com a concha de cabo comprido */
function tryPot(seed = 1) {
  const m = model();
  const [cx, y1] = [40, 72];
  const B = {
    bump: [0.8, 0.4],
    paint: (p) =>
      Math.abs(((p[1] + 400) % 6) - 0.5) < 0.6 || Math.abs(((((p[0] + Math.floor((p[1] + 400) / 6) * 5) % 11) + 11) % 11) - 0.5) < 0.5
        ? 'junta'
        : noise3(p[0] * 0.2 + seed, p[1] * 0.2, 1) > 0.64
          ? 'tijoloEscuro'
          : null,
  };
  m.part('tijolo', B, (g) => g.box([cx, y1 - 14, 0], [33, 14, 20], 1));
  m.part('pedraClara', { bump: [0.5, 0.3] }, (g) => g.box([cx, y1 - 29, 0], [35, 2, 22], 0.8));
  m.part('breu', {}, (g) => g.box([cx, y1 - 11, 20], [11, 8, 1.6], 3));
  for (let i = -2; i < 3; i++) m.part('ferro', rust(seed), (g) => g.cone([cx + i * 4.4, y1 - 3, 21.6], [cx + i * 4.4, y1 - 19, 21.6], 0.8));
  m.part('ferro', { ...rust(seed, 0.6), k: 2 }, (g) => g.ball([cx, y1 - 38, 0], [25, 15, 20]).ring([cx, y1 - 48, 0], [0, 1, 0], 23, 2.6));
  m.part('breu', {}, (g) => g.cyl([cx, y1 - 47, 0], [cx, y1 - 50, 0], 20, 0.4));
  for (const s of [-1, 1]) m.part('ferro', rust(seed), (g) => g.ring([cx + s * 26, y1 - 40, 4], [0.3, 0.2, 1], 5, 1.3));
  m.part('madeira', planks(seed), (g) => g.cone([cx + 4, y1 - 48, 6], [cx + 30, y1 - 70, 10], 1.3));
  return { w: 80, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Arco feito com a queixada de uma baleia: dois ossos cravados no chão que se encontram no alto; `half` = meia abertura */
function jawArch(half = 58, tall = 150, seed = 1) {
  const m = model();
  const [cx, y1] = [half + 16, tall + 14];
  const B = { k: 2, bump: [0.7, 0.3], paint: (p) => (noise3(p[0] * 0.12 + seed, p[1] * 0.08, p[2] * 0.12) > 0.62 ? 'dentina' : null) };
  for (const s of [-1, 1]) {
    const at = (t) => [cx + s * half * Math.cos(t * Math.PI * 0.5) ** 0.72, y1 - tall * Math.sin(t * Math.PI * 0.5) ** 0.95, s * 2 * t];
    m.part('osso', B, (g) => {
      for (let i = 0; i < 16; i++) g.cone(at(i / 16), at((i + 1) / 16), 6.6 - (i / 16) * 3, 6.6 - ((i + 1) / 16) * 3);
    });
    m.part('pedraClara', { bump: [0.6, 0.3] }, (g) => g.box([cx + s * half, y1 - 4, 0], [10, 5, 9], 1.6));
  }
  m.part('corda', { bump: [0.5, 0.8] }, (g) => {
    for (let i = -2; i < 3; i++) g.ring([cx + i * 2.4, y1 - tall + 0.6, 0], [1, 0, 0], 4.6, 1.2);
  });
  return { w: cx * 2, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

export const MARKET_PROPS = { basket, stall, fishRack, scales, sacks, rolls, fountain, tryPot, jawArch };
