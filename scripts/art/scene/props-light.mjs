// Objetos do Farol Afundado (Ato 2), no mesmo formato de props.mjs: a casa dos faroleiros e os instrumentos da torre.
import { model, noise3, rotM } from '../sculpt.mjs';
import { hash as H } from './noise.mjs';

const TAU = Math.PI * 2;
const planks = (seed = 0) => ({ bump: [0.4, 0.3], paint: (p) => (noise3(p[0] * 0.12 + seed, p[1] * 0.5, p[2] * 0.2) > 0.62 ? 'madeira2' : null) });
const rust = (seed = 0, limit = 0.6) => ({
  bump: [0.35, 0.4],
  paint: (p) => (noise3(p[0] * 0.24 + seed, p[1] * 0.2, p[2] * 0.2) > limit ? 'ferrugem' : null),
});
const verdigris = (seed = 0, limit = 0.6) => ({
  bump: [0.25, 0.4],
  paint: (p) => (noise3(p[0] * 0.18 + seed, p[1] * 0.12, p[2] * 0.18) > limit ? 'azinhavre' : null),
});

/** Beliche de faroleiro: duas camas de tábuas com colchão, manta e travesseiro, escadinha e uma arca embaixo */
function bunk(seed = 1) {
  const m = model();
  const [cx, y1] = [48, 86];
  const W = planks(seed);
  m.part('madeira', W, (g) => {
    for (const x of [-42, 42]) for (const z of [-12, 14]) g.box([cx + x, y1 - 41, z], [2.4, 41, 2.2], 0.6);
    for (const x of [-42, 42]) g.ball([cx + x, y1 - 84, 14], [3, 3, 3]);
  });
  for (const [y, blanket] of [
    [22, 'la'],
    [60, 'pano'],
  ]) {
    m.part('madeira', W, (g) => g.box([cx, y1 - y + 5, 15], [41, 3.4, 1.4], 0.5));
    m.part('madeira2', W, (g) => g.box([cx, y1 - y + 6, 1], [40, 1.4, 13], 0.3));
    // Colchão, travesseiro amassado e manta que cai na beirada
    m.part('linho', { k: 2, bump: [0.8, 0.22] }, (g) => g.box([cx, y1 - y - 1, 1], [39, 4, 13], 2.4));
    m.part('linho', { k: 2, bump: [0.7, 0.3] }, (g) => g.ball([cx - 29, y1 - y - 6.4, 2], [9, 3.8, 10]));
    m.part(blanket, { k: 2.4, bump: [1.2, 0.2], paint: (p) => (Math.abs(((p[0] + 300) % 13) - 6) < 1.3 ? 'linho' : null) }, (g) => {
      g.box([cx + 10, y1 - y - 4, 2], [28, 2.6, 13.6], 2).box([cx + 15 + H(seed, y, 3) * 6, y1 - y + 1, 15.6], [16, 6 + H(seed, y, 1) * 4, 1.2], 1);
      g.ball([cx + 2, y1 - y - 7, 0], [12, 3, 9]).ball([cx + 25, y1 - y - 6.6, 2], [8, 2.4, 8]);
    });
  }
  // Escadinha e arca
  m.part('madeira', W, (g) => {
    for (const x of [26, 37]) g.box([cx + x, y1 - 32, 18.4], [1.3, 32, 1], 0.4);
    for (let i = 0; i < 5; i++) g.box([cx + 31.5, y1 - 8 - i * 12, 18.6], [5, 1.2, 0.9], 0.4);
  });
  m.part('madeira2', planks(seed + 4), (g) => g.box([cx - 14, y1 - 7, 8], [17, 7, 6], 0.8));
  m.part('ferro', rust(seed), (g) => {
    for (const x of [-26, -2]) g.box([cx + x, y1 - 7, 8.4], [1.2, 7.4, 6.2], 0.3);
    g.box([cx - 14, y1 - 9, 14.6], [2, 2.4, 0.6], 0.3);
  });
  return { w: 96, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Fogão de ferro, com a porta gradeada acesa, chaleira e o cano que sobe (`flue` px acima do tampo) */
function stove(flue = 90, seed = 1) {
  const m = model();
  const [cx, y1] = [24, flue + 44];
  const I = rust(seed, 0.66);
  m.part('ferro', I, (g) => {
    for (const s of [-1, 1]) g.cone([cx + s * 12, y1 - 7, 6], [cx + s * 15, y1 - 1, 9], 1.8, 1.4);
    g.box([cx, y1 - 20, 0], [16, 13, 11], 3);
  });
  m.part('ferro', { bump: [0.2, 0.4] }, (g) => g.box([cx, y1 - 33.4, 0], [19, 1.6, 13], 0.8).box([cx, y1 - 8, 1], [18, 1.6, 12], 0.8));
  m.part('ferro', I, (g) => g.box([cx, y1 - 20, 11.4], [10.6, 8.4, 0.9], 0.8));
  m.part('brasa', { bump: [0.6, 0.5] }, (g) => {
    for (let i = 0; i < 4; i++) g.box([cx, y1 - 25 + i * 3.4, 12], [7.4, 0.9, 0.8], 0.2);
  });
  m.part('latao', {}, (g) => g.ball([cx + 9, y1 - 20, 13], [1.6, 1.6, 1.6]).cone([cx - 18, y1 - 30, 14], [cx + 18, y1 - 30, 14], 0.8));
  // Cano com colares
  m.part('ferro', I, (g) => {
    g.cone([cx + 5, y1 - 34, -4], [cx + 5, 2, -4], 4);
    for (let y = y1 - 38; y > 8; y -= 32) g.cyl([cx + 5, y, -4], [cx + 5, y - 3, -4], 5.4, 0.6);
  });
  // Chaleira
  m.part('cobre', verdigris(seed, 0.7), (g) =>
    g.ball([cx - 9, y1 - 39, 4], [6.4, 5, 6]).cone([cx - 14, y1 - 39, 5], [cx - 18.5, y1 - 43.6, 6], 1.6, 0.9),
  );
  m.part('latao', {}, (g) => g.ball([cx - 9, y1 - 44.4, 4], [1.4, 1.2, 1.4]).ring([cx - 9, y1 - 44, 4], [0, 0, 1], 5.6, 0.7));
  return { w: 48, h: y1 + 2, ox: cx, oy: y1 + 1, m, light: [cx, y1 - 20] };
}

const SPINES = ['livroVinho', 'livroAzul', 'livroOcre', 'livroVerde', 'couro'];
/** Estante cheia: livros em pé e deitados, garrafas com barquinho, ampulheta e mapas enrolados */
function shelf(seed = 1, rows = 4) {
  const m = model();
  const [cx, step] = [33, 21];
  const y1 = rows * step + 18;
  const tall = (rows * step) / 2 + 2;
  const bottle = Math.floor(H(1, 2, seed) * rows); // a prateleira do barquinho na garrafa
  const W = planks(seed);
  m.part('madeira2', W, (g) => g.box([cx, y1 - tall, -7], [28, tall, 0.8], 0.3));
  m.part('madeira', W, (g) => {
    for (const s of [-1, 1]) g.box([cx + s * 28, y1 - tall, 0], [1.8, tall, 8], 0.4);
    for (let r = 0; r <= rows; r++) g.box([cx, y1 - 3 - r * step, 0], [28, 1.4, 8], 0.3);
    g.box([cx, y1 - 4 - rows * step, 1], [32, 1.6, 9.6], 0.8);
  });
  for (let r = 0; r < rows; r++) {
    const floor = y1 - 4.4 - r * step;
    let x = cx - 25;
    for (let i = 0; x < cx + 21; i++) {
      const pick = H(i, r, seed);
      if (pick < 0.1) {
        // Livros deitados
        for (let k = 0; k < 3; k++)
          m.part(SPINES[(i + k + r) % 5], { bump: [0.2, 0.4] }, (g) =>
            g.box([x + 6.4, floor - 1.6 - k * 3.1, 1 + H(k, i, seed)], [6 - k * 0.6, 1.4, 5], 0.5),
          );
        x += 14;
      } else if (r === bottle && i === 2) {
        // Garrafa deitada com um barquinho dentro
        m.part('vidroClaro', {}, (g) =>
          g.cone([x + 4, floor - 4, 2], [x + 11, floor - 4, 2], 3.6).cone([x + 12, floor - 4, 2], [x + 16, floor - 4, 2], 1.4),
        );
        m.part('madeira2', {}, (g) => g.box([x + 7.6, floor - 2.8, 5.4], [3.4, 0.9, 0.6], 0.3));
        m.part('vela', {}, (g) => g.box([x + 7.6, floor - 5.4, 5.4], [2, 1.7, 0.4], 0.2));
        x += 18;
      } else if (pick < 0.18) x += 4 + H(i, 9, seed) * 6;
      else {
        const [wide, tall] = [1.5 + H(i, r + 5, seed) * 1.3, 5.6 + H(i, r + 9, seed) * 2.8];
        const lean = H(i, r + 13, seed) < 0.12 ? 10 : 0;
        m.push(rotM(0, 0, lean), [x + wide, floor, 1.4]);
        const band = H(i, r + 17, seed) < 0.5;
        m.part(
          SPINES[Math.floor(H(i, r + 21, seed) * 5)],
          { bump: [0.2, 0.5], paint: (p) => (band && Math.abs(floor - p[1] - tall * 1.5) < 0.8 ? 'latao' : null) },
          (g) => g.box([0, -tall, 0], [wide, tall, 5], 0.7),
        );
        m.pop();
        x += wide * 2 + 0.3 + (lean ? 2 : 0);
      }
    }
  }
  // Em cima: mapas enrolados
  m.part('papel', { bump: [0.3, 0.3] }, (g) =>
    g
      .cone([cx - 18, y1 - 8 - rows * step, 3], [cx + 12, y1 - 8.4 - rows * step, 4], 2.2)
      .cone([cx - 8, y1 - 11.4 - rows * step, 2], [cx + 20, y1 - 8.4 - rows * step, 0], 1.9),
  );
  return { w: 66, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Luneta de latão no tripé, apontada para cima e para a direita */
function telescope(seed = 1) {
  const m = model();
  const [cx, y1] = [36, 74];
  m.part('madeira', planks(seed), (g) => {
    for (const [x, z] of [
      [-15, 8],
      [13, 10],
      [2, -12],
    ])
      g.cone([cx, y1 - 41, 0], [cx + x, y1 - 1, z], 1.7, 1.3);
  });
  m.part('latao', verdigris(seed), (g) =>
    g
      .cyl([cx, y1 - 40, 0], [cx, y1 - 47, 0], 3.4, 0.8)
      .ball([cx, y1 - 48, 0], [3.4, 3.4, 3.4])
      .cone([cx - 8, y1 - 22, 4], [cx + 7, y1 - 22, 5], 0.8),
  );
  m.push(rotM(0, -16, -24), [cx, y1 - 52, 1]);
  m.part('couro', { bump: [0.3, 0.5] }, (g) => g.cyl([-8, 0, 0], [14, 0, 0], 4.6, 0.4));
  m.part('latao', verdigris(seed + 2, 0.66), (g) =>
    g
      .cyl([-22, 0, 0], [-8, 0, 0], 3, 0.4)
      .cyl([-27, 0, 0], [-22, 0, 0], 3.8, 0.8)
      .cyl([-9.5, 0, 0], [-7, 0, 0], 5.2, 0.5)
      .cyl([13, 0, 0], [27, 0, 0], 5.6, 0.4)
      .cyl([26, 0, 0], [30, 0, 0], 6.6, 0.8),
  );
  m.part('cristal', {}, (g) => g.cyl([30, 0, 0], [30.6, 0, 0], 5.2, 0.3));
  m.pop();
  return { w: 72, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Buzina de neblina: corneta de latão num cavalete, com o fole e a manivela */
function foghorn(seed = 1) {
  const m = model();
  const [cx, y1] = [44, 62];
  const W = planks(seed);
  m.part('madeira2', W, (g) => g.box([cx - 12, y1 - 12, 0], [20, 11, 10], 0.8));
  m.part('madeira', W, (g) => g.box([cx - 12, y1 - 24, 0], [22, 1.8, 11.4], 0.6).box([cx - 12, y1 - 2, 0], [22, 1.8, 11.4], 0.6));
  m.part('ferro', rust(seed), (g) => {
    for (const x of [-26, 2]) g.box([cx + x, y1 - 12, 10.4], [1.4, 10, 0.6], 0.3);
    g.ring([cx - 12, y1 - 13, 11.6], [0, 0, 1], 7, 1.1)
      .cone([cx - 12, y1 - 13, 11], [cx - 5, y1 - 13, 13], 0.9)
      .cone([cx - 5, y1 - 13, 13], [cx - 5, y1 - 13, 17], 1.4);
  });
  // Corneta: cano que sobe do caixote, dobra e se abre
  m.push(rotM(0, 26, 0), [cx - 14, y1 - 26, 0]);
  m.part('latao', { k: 1.6, ...verdigris(seed, 0.64) }, (g) => {
    g.cone([0, 0, 0], [0, -14, 0], 3)
      .cone([0, -14, 0], [6, -21, 0], 3.2, 3.6)
      .cone([6, -21, 0], [22, -21, 0], 3.6, 5.4)
      .cone([22, -21, 0], [36, -21, 0], 5.4, 9);
  });
  m.part('latao', {}, (g) => g.ring([40, -21, 0], [1, 0, 0], 12.4, 1.6).cone([36, -21, 0], [40, -21, 0], 9, 11.6));
  m.part('breu', {}, (g) => g.cyl([40, -21, 0], [42.6, -21, 0], 10.8, 0.4));
  m.pop();
  return { w: 88, h: y1 + 2, ox: cx, oy: y1 + 1, m };
}

/** Lata de óleo com bico comprido e alça; `n` latas enfileiradas, com alturas diferentes */
function oilCans(n = 2, seed = 1) {
  const m = model();
  const y1 = 38;
  for (let i = 0; i < n; i++) {
    const [x, k] = [14 + i * 19, 0.8 + H(i, 1, seed) * 0.4];
    const metal = H(i, 2, seed) < 0.5 ? 'cobre' : 'ferroPintado';
    const S = metal === 'cobre' ? verdigris(seed + i, 0.62) : rust(seed + i, 0.64);
    m.part(metal, { k: 1, ...S }, (g) => g.cyl([x, y1 - 1, 0], [x, y1 - 14 * k, 0], 7, 0.8).cone([x, y1 - 14 * k, 0], [x, y1 - 21 * k, 0], 6.6, 2));
    m.part('latao', {}, (g) => g.cyl([x, y1 - 1.6, 0], [x, y1 - 3.4, 0], 7.6, 0.5).cyl([x, y1 - 12.4 * k, 0], [x, y1 - 14.4 * k, 0], 7.5, 0.5));
    const s = i % 2 ? -1 : 1;
    m.part(metal, S, (g) => g.cone([x + s * 5, y1 - 12 * k, 2], [x + s * 11, y1 - 26 * k, 3], 1.5, 0.8));
    m.part('ferro', {}, (g) => g.ring([x - s * 6.6, y1 - 11 * k, 0], [0, 0, 1], 4.4, 0.9));
  }
  return { w: 10 + n * 19, h: y1 + 2, ox: 5 + n * 9.5, oy: y1 + 1, m };
}

/** Boia salva-vidas pendurada: faixas e o cabo em volta; o apoio é o gancho, em cima */
function lifebuoy(seed = 1) {
  const m = model();
  const [cx, cy, R] = [19, 24, 12.6];
  const wedge = (p) => ((Math.atan2(p[1] - cy, p[0] - cx) / TAU) * 8 + 8.5) % 2;
  m.part(
    'linho',
    { bump: [0.5, 0.3], paint: (p) => (wedge(p) < 0.62 ? 'ferroPintado' : noise3(p[0] * 0.2 + seed, p[1] * 0.2, 1) > 0.68 ? 'saco' : null) },
    (g) => g.ring([cx, cy, 0], [0, 0, 1], R, 4.6),
  );
  m.part('corda', {}, (g) => {
    for (let i = 0; i < 4; i++) {
      const [a, b] = [(i / 4) * TAU + 0.4, ((i + 1) / 4) * TAU + 0.4];
      const mid = (a + b) / 2;
      const at = (t, r) => [cx + Math.cos(t) * r, cy + Math.sin(t) * r, 3.4];
      g.cone(at(a, R + 3.6), at(mid, R + 6), 0.8).cone(at(mid, R + 6), at(b, R + 3.6), 0.8);
    }
    g.cone([cx, 4, 2], [cx, cy - R - 3, 3], 0.9);
  });
  m.part('ferro', {}, (g) => g.ball([cx, 3.4, 1], [1.8, 1.8, 2]));
  return { w: 38, h: 46, ox: cx, oy: 3, m };
}

/** Oleado e chapéu de faroleiro no cabide; o apoio é o gancho, em cima */
function oilskins(seed = 1) {
  const m = model();
  const cx = 20;
  m.part('madeira', planks(seed), (g) => g.box([cx, 4, -2], [17, 2.4, 1], 0.6));
  m.part('ferro', {}, (g) => {
    for (const x of [-10, 10]) g.cone([cx + x, 5, -1], [cx + x, 7, 3], 0.9);
  });
  // Casaco: ombros caídos, mangas soltas, bainha irregular
  const cloth = { k: 2.4, bump: [0.8, 0.24], paint: (p) => (noise3(p[0] * 0.2 + seed, p[1] * 0.14, 4) > 0.74 ? 'saco' : null) };
  m.part('lonaOcre', cloth, (g) => g.cone([cx - 9, 11, 0], [cx - 9, 40, 0], 4.6, 7.4).box([cx - 9, 45, 0], [9.4, 5, 5], 2));
  for (const s of [-1, 1]) m.part('lonaOcre', cloth, (g) => g.cone([cx - 9 + s * 6, 12, 2], [cx - 9 + s * 11.4, 36, 5], 3, 3.3));
  m.part('saco', {}, (g) => g.box([cx - 9, 29, 7.4], [0.7, 18, 0.6], 0.2).box([cx - 9, 9.6, 3], [5, 1.8, 3], 0.8));
  m.part('latao', {}, (g) => {
    for (let i = 0; i < 4; i++) g.ball([cx - 6.4, 17 + i * 7, 7 + i * 0.6], [1, 1, 0.8]);
  });
  // Chapéu de aba larga
  m.part('lonaOcre', { k: 1.6, bump: [0.4, 0.3] }, (g) => g.ball([cx + 14, 12, 3], [5.6, 5.6, 5]).ball([cx + 15, 17, 3], [9, 2.4, 7], [0, 0, 14]));
  return { w: 46, h: 54, ox: cx, oy: 4, m };
}

export const LIGHT_PROPS = { bunk, stove, shelf, telescope, foghorn, oilCans, lifebuoy, oilskins };
