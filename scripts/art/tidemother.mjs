// A Mãe das Marés em volume, nas três formas, na ordem da luta: a Carapaça, caranguejo ermitão que mora num sino de igreja
// (forma 1); a rainha afogada sobre tentáculos, que nasce de dentro do sino (forma 2); e o Lamento, noiva que o mar não
// devolveu (forma 3). As passagens de uma para a outra ficam em molt.mjs.
// Cada função devolve { w, h, ox, oy, m } de UM quadro: modelo, tamanho e ponto de apoio (pés).
import { V, model, mv, rotM } from './sculpt.mjs';
import { mat } from './develop.mjs';
import { cols, ik } from './limbs.mjs';
import { face, facing, fang, H, hand, K, limb, n3, onBall, ordem, preso, S, su, TAU, veia, volta } from './anatomy.mjs';
import { afogada, AFOGADO, casco, CASCO, craca, fio, galho, manchada, pinca, sino } from './sea.mjs';

// ---------- forma 2: a rainha afogada ----------
export const MARE = {
  ...AFOGADO,
  ...CASCO, // o alto do sino que ficou nas costas dela
  ova: mat(0x2c9a98, { shadow: 0x0a2e50, light: 0xc8fff2, spec: 0.9, gloss: 10 }),
  ova2: mat(0x124a5a, { shadow: 0x081c38, light: 0x6fe0d8, spec: 0.5 }),
  ova3: mat(0x6fe8d8, { glow: true, shadow: 0x147a80, light: 0xf0fffb }),
  tenta: mat(0x2c5a60, { shadow: 0x0a1030, spec: 0.45, gloss: 9, light: 0xbdf0e4 }),
  tenta2: mat(0x1c3c4c, { shadow: 0x080a26, spec: 0.35 }),
  tenta3: mat(0x4a8078, { shadow: 0x0a1030, spec: 0.4 }),
  ventosa: mat(0xc0a294, { shadow: 0x2c1836, spec: 0.3 }),
  alga: mat(0x4e6a2c, { shadow: 0x0c1c28, spec: 0.3, gloss: 9 }),
  alga2: mat(0x334c28, { shadow: 0x081224, spec: 0.25 }),
  alga3: mat(0x6c7c34, { shadow: 0x0c1c28, spec: 0.3 }),
  veste: mat(0x3c4c5c, { shadow: 0x0c0e2a, cool: 0.5 }),
  veste2: mat(0x28343f, { shadow: 0x080a20 }),
  corda: mat(0x8e8264, { shadow: 0x221a30 }),
  concha: mat(0xc49a80, { shadow: 0x34183a, spec: 0.35 }),
  concha2: mat(0x8c5c5c, { shadow: 0x28103a }),
};
export const QUEEN = { w: 192, h: 150, ox: 96, oy: 140 };
export const YAW = -30;

/**
 * Tentáculo que sai da cintura no rumo `a` (radianos), arrasta no chão e enrola a ponta. `alt` = altura da raiz;
 * `lift` = quanto o meio sai do chão; `dx` = passo; `up` = quanto a ponta sobe (0 a 1).
 */
export function tentaculo(m, tela, { a, r0 = 13, alt = 30, len = 44, raio = 8.6, onda = 0, curl = 1, lift = 0, dx = 0, up = 0, achata = 0.8 }) {
  const [c, s] = [K(a), S(a)];
  const N = 24;
  const r = (t) => raio * (1 - t) ** 0.85 + 0.8;
  const no = [];
  const lado = [];
  let antes = null;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    let d, y;
    if (t < 0.7) {
      const q = t / 0.7;
      d = r0 + len * q;
      y = -alt * (1 - su(0, 0.72, q)) - r(t) - lift * S(q * Math.PI) - up * 26 * q * q;
    } else {
      const q = (t - 0.7) / 0.3,
        f = q * 4.8 * curl,
        ro = 8.4 * (1 - q * 0.6);
      d = r0 + len + S(f) * ro;
      y = -r(0.7) - 8.4 + K(f) * ro - up * 26;
    }
    const w = S(onda + t * 5.5) * 5 * t;
    no.push([c * d - s * w + dx * su(0.25, 0.9, t), Math.min(-r(t) * 0.8, y), (s * d + c * w) * achata]);
    const [td, ty] = antes ? [d - antes[0], y - antes[1]] : [1, 0];
    const l = Math.hypot(td, ty) || 1;
    lado.push([(c * -ty) / l, td / l, (s * -ty) / l]); // por baixo do braço
    antes = [d, y];
  }
  m.part(
    'tenta',
    {
      k: 0.6,
      bump: [0.4, 0.3],
      paint: preso(m, no[8], (p) =>
        veia(p, 0.16, a) < 0.02 ? 'tenta2' : n3(p, 0.17, a * 5) > 0.6 ? 'tenta3' : n3(p, 0.2, a * 3 + 9) > 0.66 ? 'tenta2' : null,
      ),
    },
    (g) => fio(g, no, r),
  );
  const olha = tela([0, 0, 1]);
  m.part('ventosa', {}, (g) => {
    for (let i = 5; i < N; i++) {
      const q = r(i / N);
      const dir = V.norm(V.add(V.mul(lado[i], 0.66), V.mul(olha, 0.76)));
      g.ball(V.add(no[i], V.mul(dir, q * 0.86)), Math.max(0.55, q * 0.36));
    }
  });
  return no;
}

/**
 * `an` = fase do balanço; `spin` = giro dos tentáculos; `step` = passada (0 a 1); `mouth` = boca; `eyes` = 1 abertos;
 * `nod` = cabeça para baixo (graus); `blow` = cabelo jogado para trás (0 a 1); `handN`/`handF` = mãos no chão do modelo;
 * `arms` = tamanho da roda de tentáculos; `frame` = quadro em que ela é posta (o dela, ou o das passagens).
 */
export function queen({
  an = 0,
  lean = 4,
  rise = 0,
  breath = 0,
  spin = 0,
  step = 0,
  mouth = 0.1,
  eyes = 1,
  nod = 0,
  blow = 0,
  up = 0,
  curl = 0.3,
  glow = 1,
  arms = 1,
  handN,
  handF,
  frame = QUEEN,
}) {
  const m = model();
  m.push(rotM(0, YAW, 0), [frame.ox, frame.oy, 0]);
  const tela = (v) => mv(rotM(0, -YAW, 0), v);
  const P = [0, -36 - rise, 0];
  const R = rotM(0, 0, lean);
  const at = (p) => V.add(mv(R, p), P);

  // ---- tentáculos em roda (o jeito de cada um depende do rumo: girar um passo da roda dá a volta sem salto) ----
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.36 + spin;
    const passo = step * Math.max(0, S(an + a * 2));
    tentaculo(m, tela, {
      a,
      alt: 27 + rise,
      len: (40 + S(a * 2 + 1) * 7) * arms,
      raio: 8.6 + S(a * 3) * 0.8,
      onda: an + a * 3,
      curl: 0.92 + S(a * 2 + an) * 0.14,
      lift: passo * 8,
      dx: step * K(an + a * 2) * 9,
      up: up * (0.6 + S(a * 3 + 2) * 0.4),
    });
  }

  m.push(R, P);
  // ---- cintura: o corpo se abre em tentáculos e ovas acesas ----
  m.part(
    'tenta',
    { k: 3, bump: [0.6, 0.25], paint: preso(m, [0, 0, 0], (p) => (n3(p, 0.17, 4) > 0.6 ? 'tenta3' : veia(p, 0.15, 8) < 0.02 ? 'tenta2' : null)) },
    (g) => g.ball([0, 4, 0], [19, 12, 19]).ball([-2, -6, 0], [13, 9, 14]),
  );
  // bolsa de ovas: gelatina com embriões acesos e um rosto que empurra por dentro
  const bolsa = { c: [6, -4, 3], r: [15, 11.5 + breath * 0.4, 14.6] };
  m.part('ova2', { k: 2, bump: [0.3, 0.3] }, (g) => g.ball(bolsa.c, bolsa.r));
  face(m, V.add(bolsa.c, [9.6, -3, 8.4]), [0.72, 0, 0.7], [0.1, 1, 0], 5.6, 0.7 + breath * 0.1, { skin: 'pele2', dark: 'tinta', tooth: 'dente' });
  for (let i = 0; i < 46; i++) {
    const v = 1 - (2 * (i + 0.5)) / 46,
      a = i * 2.39996;
    const h = Math.sqrt(1 - v * v);
    const d = [K(a) * h, v, S(a) * h];
    if (d[0] * 0.6 + d[2] * 0.8 < -0.25 || Math.hypot(d[0] - 0.64, d[1] + 0.26, d[2] - 0.62) < 0.46) continue;
    const [p, n] = onBall(bolsa.c, bolsa.r, d);
    const r = 1.8 + H(i, 2) * 1.7;
    m.part(i % 4 === 1 ? 'ova3' : 'ova', {}, (g) => g.ball(V.add(p, V.mul(n, r * (0.3 + breath * 0.06))), r));
    if (i % 3 !== 1) m.part('tinta', {}, (g) => g.ball(V.add(p, V.mul(n, r * 1.02)), r * 0.4)); // o embrião
    if (glow && i % 2) m.spot(V.add(p, V.add(V.mul(n, r), [-r * 0.4, -r * 0.55, r * 0.4])), 0xe8fffa);
  }

  // ---- o alto do sino da Carapaça, ainda agarrado nas costas ----
  m.push(rotM(30, 0, -48), [-20, -19, 0]);
  sino(m, 1.06, 0, { parte: 'cima', trave: false });
  m.pop();

  // recife que cresce nas costas dela
  for (const [x, y, z, len, seed] of [
    [-13, -7, 6, 13, 201],
    [-17, -1, 10, 10, 205],
    [-15, -4, -8, 12, 209],
    [-19, 4, 1, 9, 213],
  ])
    galho(m, [x, y, z], [-1, -0.8 - H(seed, 1) * 0.7, z * 0.03], len, 1.7, seed, 2, seed % 8 === 1 ? ['coral', 'coral2'] : ['coral2', 'coral']);
  for (let i = 0; i < 12; i++) {
    const [p, n] = onBall([0, 4, 0], [20, 13, 20], [H(i, 51) * 2 - 1.3, -0.5 - H(i, 52) * 0.5, H(i, 53) + 0.1]);
    craca(m, p, n, 1.6 + H(i, 54) * 1.4);
  }

  // ---- tronco vestido: trapos do vestido, rede de pesca e cracas ----
  const pregas = preso(m, [0, 0, 0], (p) => {
    const a = Math.atan2(p[2], p[0] + 1);
    return S(a * 9 + n3(p, 0.12, 5) * 3 + p[1] * 0.06) > 0.45 ? 'veste2' : null;
  });
  m.part('veste', { k: 3, bump: [0.4, 0.3], paint: pregas }, (g) =>
    g
      .ball([-1, -10, 0], [11.4, 12, 12.6])
      .ball([-1, -24, 0], [12.4, 11 + breath * 0.6, 14.4])
      .ball([2.4, -23, 0], [10.4, 8.6, 12]),
  );
  m.part('veste2', { k: 1, bump: [0.4, 0.4] }, (g) => {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      g.cone([K(a) * 12 - 1, -4, S(a) * 13], [K(a) * 15.5 - 1, 3 + H(i, 5) * 6, S(a) * 16.4], 3, 0.8); // barra rasgada
    }
  });
  const rede = preso(m, [0, 0, 0], (p) => {
    const u = Math.atan2(p[2], p[0]) * 5.4,
      v = p[1] * 0.42;
    return Math.abs(S(u + v)) < 0.2 || Math.abs(S(u - v)) < 0.2 ? 'corda' : S(u * 2) > 0.5 ? 'veste2' : null;
  });
  m.part('veste', { k: 2, bump: [0.3, 0.3], paint: rede }, (g) => g.ball([-1.4, -29, 0], [13.6, 7.6, 17.4]).ball([4, -25, 0], [9.4, 7.4, 13]));
  for (let i = 0; i < 9; i++) {
    const a = -1.3 + i * 0.33; // colar: caveirinhas e conchas
    const p = [1 + K(a) * 13.4, -20.5 + K(a) * 5 - Math.abs(S(a)) * 6, S(a) * 14.6];
    if (i % 2 === 0) {
      m.part('osso', { k: 0.6 }, (g) => g.ball(p, [2.3, 2.5, 2.3]).ball(V.add(p, [0.4, 2, 0]), [1.5, 1.3, 1.5]));
      m.part('breu', {}, (g) => g.ball(V.add(p, [1.7, -0.2, 1]), 0.75).ball(V.add(p, [1.9, -0.2, -0.9]), 0.75));
    } else m.part('concha', { paint: () => null }, (g) => g.ball(p, [1.6, 2, 2]));
  }
  for (let i = 0; i < 15; i++) {
    const o = i % 3 ? { c: [-1, -11, 0], r: [11.8, 12.4, 13] } : { c: [-1.4, -29, 0], r: [13.8, 7.8, 17.6] };
    const [p, n] = onBall(o.c, o.r, [H(i, 61) * 2 - 0.9, H(i, 62) * 1.6 - 0.8, H(i, 63) * 1.2 + 0.1]);
    craca(m, p, n, 1.3 + H(i, 64) * 1.3);
  }

  // ---- pescoço com guelras ----
  m.part('pele', { k: 1.6, bump: [0.2, 0.5], paint: preso(m, [0, 0, 0], manchada) }, (g) => g.cone([-1, -32, 0], [4, -43, 0], 5.4, 4.2));
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++)
      m.part('coral2', {}, (g) =>
        limb(
          g,
          [
            [-1 + i * 0.7, -35 - i * 2, s * 4.4],
            [2.6 + i * 0.6, -35.4 - i * 2, s * 5.6],
            [5 + i * 0.6, -37 - i * 2, s * 3.6],
          ],
          [0.6, 0.35],
          4,
        ),
      );

  // ---- cabeça (virada para quem olha) ----
  const E = 1.24; // tamanho
  const e = (x, y, z) => [x * E, y * E, z * E];
  const giro = rotM(0, -27, nod - lean * 0.7),
    nuca = [5, -48, 0];
  m.push(giro, nuca);
  afogada(m, { E, mouth, eyes });
  // coroa: galhos de coral vermelho abertos em leque, pérolas acesas nas pontas
  m.part('coral2', { k: 1, bump: [0.4, 0.6] }, (g) => {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      g.ball(e(K(a) * 8.6 - 0.4, -10.6 - K(a) * 1.8, S(a) * 8), 2 + H(i, 73) * 0.9);
    }
  });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2;
    const alto = i % 2 ? 7 : 11.5 + H(i, 71) * 2.5;
    const p = galho(m, e(K(a) * 8 - 0.4, -11.4 - K(a) * 1.8, S(a) * 7.4), [K(a) * 0.72 - 0.16, -1, S(a) * 0.74], alto, 1.65, 80 + i, i % 2 ? 1 : 2);
    if (i % 2 === 0) {
      m.part('luz', {}, (g) => g.ball(V.add(p, [0, -1, 0]), 1.9));
      m.spot(V.add(p, [-0.6, -1.8, 1.8]), 0xffffff);
    }
  }
  m.pop();

  // ---- cabelo: cascata de algas pelas costas e duas mechas finas emoldurando o rosto ----
  const cabeca = (p) => V.add(mv(giro, p), nuca);
  const mecha = (a, l, r, fora, i, mat) => {
    const raiz = cabeca(e(K(a) * 8.2 - 0.6, -9.4 + H(i, 81) * 2, S(a) * 7.8));
    const [dx, , dz] = mv(giro, [K(a), 0, S(a)]);
    const f = an + i * 1.3;
    const tras = blow * (24 + H(i, 84) * 16);
    const meio = [raiz[0] + dx * fora - tras * 0.5 + S(f) * 1.6, raiz[1] + l * 0.4 * (1 - blow * 0.7), raiz[2] + dz * fora];
    const fim = [raiz[0] + dx * fora * 1.3 - tras * 1.5 + S(f + 1) * 4, raiz[1] + l * (1 - blow * 0.75), raiz[2] + dz * fora * 1.6 + K(f) * 2];
    const c = [raiz, meio, [fim[0] + 3 + S(f + 2) * 5, fim[1] - l * 0.26, fim[2]], fim];
    m.part(
      mat,
      { k: 0.7, bump: [0.4, 0.45], paint: preso(m, raiz, (p) => (n3(p, 0.3, i) > 0.62 ? (mat === 'alga' ? 'alga2' : 'alga3') : null)) },
      (g) => {
        limb(g, c, (t) => r * (1 - 0.78 * t * t) + S(t * 19 + i) * 0.25, 10);
        if (i % 3 === 0) for (const t of [0.5, 0.72]) g.ball(V.mix(V.mix(c[0], c[1], t), V.mix(c[2], c[3], t), t), r * 0.95); // bexigas da alga
      },
    );
  };
  for (let i = 0; i < 17; i++) mecha(1.75 + (i / 16) * 2.9, 44 + H(i, 82) * 26, 2.6, 3 + H(i, 83) * 8, i, i % 3 === 1 ? 'alga2' : 'alga');
  for (let i = 0; i < 4; i++) {
    mecha(1.28 + i * 0.14, 26 + i * 7, 1.6, 2.4 + i * 1.4, 20 + i, i % 2 ? 'alga' : 'alga2');
    mecha(-1.05 - i * 0.16, 24 + i * 7, 1.6, 2.4 + i * 1.4, 30 + i, i % 2 ? 'alga2' : 'alga');
  }

  // ---- ombros: concha de leque de um lado, cracas do outro ----
  for (const s of [-1, 1]) {
    const o = [-2, -31, s * 15.4];
    m.part('pele', { k: 1.6, bump: [0.25, 0.4], paint: preso(m, o, manchada) }, (g) => g.ball(o, [6.6, 6, 5.6]));
    const eixo = V.norm([0.1, -0.7, s * 0.8]);
    m.push(facing(eixo, [1, 0.3, 0]), V.add(o, V.mul(eixo, 2)));
    const C = m.local();
    m.part(
      'concha',
      {
        bump: [0.15, 0.6],
        paint: (p) => {
          const q = C(p);
          return S(Math.atan2(q[0], q[1] + 9) * 19) > 0.35 ? 'concha2' : null;
        },
      },
      (g) => g.ball([0, 0, 1], [9.6, 9, 4.4]),
    );
    m.pop();
    for (let i = 0; i < 4; i++)
      craca(m, V.add(o, [-6 + i * 3.6, -5 + (i % 2) * 2.4, s * (4 + (i % 2) * 2)]), [H(i, 91) - 0.5, -0.8, s * 0.7], 1.5 + H(i, 92));
  }
  m.pop();

  // ---- braços compridos demais, barbatanas de espinho, mãos de garras ----
  const braco = (s, alvo, polo) => {
    const ombro = at([-1, -31, s * 16]);
    const { elbow, hand: pulso } = ik(ombro, alvo, 29, 30, polo);
    const pinta = preso(m, elbow, manchada);
    m.part('pele', { k: 1.6, bump: [0.3, 0.4], paint: pinta }, (g) =>
      g
        .cone(ombro, V.mix(ombro, elbow, 0.45), 5.2, 4.6)
        .cone(V.mix(ombro, elbow, 0.45), elbow, 4.6, 3.3)
        .ball(elbow, 3.9)
        .cone(elbow, V.mix(elbow, pulso, 0.35), 3.6, 4.4)
        .cone(V.mix(elbow, pulso, 0.35), pulso, 4.4, 2.5),
    );
    const u = V.norm(V.sub(pulso, elbow));
    const fora = V.norm(V.sub(elbow, V.mix(ombro, pulso, 0.5)));
    for (let i = 0; i < 5; i++) {
      const p = V.mix(elbow, pulso, 0.06 + i * 0.18);
      const q = V.add(p, V.add(V.mul(fora, 10 - i * 1.4), V.mul(u, -5)));
      m.part('coral2', {}, (g) => g.cone(p, q, 0.9, 0.35));
      if (i)
        m.part('tenta3', { bump: [0.15, 0.6] }, (g) =>
          g.cone(V.add(p, V.mul(fora, 1)), V.add(p, V.add(V.mul(fora, 5.4 - i * 0.5), V.mul(u, -4.6))), 1.5, 0.7),
        ); // membrana
    }
    for (let i = 0; i < 5; i++) {
      const p = V.mix(elbow, pulso, 0.16 + i * 0.14);
      const n = V.norm([H(i, 94) - 0.5, -0.3 + H(i, 95) * 0.6, s * 0.9 + 0.3]);
      craca(m, V.add(p, V.mul(n, 3.6)), n, 1 + H(i, 96) * 0.8);
    }
    // farrapo da manga
    m.part('veste', { k: 1, bump: [0.4, 0.4], paint: preso(m, ombro, (p) => (S(p[0] * 1.3 + p[2]) > 0.4 ? 'veste2' : null)) }, (g) => {
      g.cone(V.mix(ombro, elbow, 0.06), V.mix(ombro, elbow, 0.5), 6.2, 5.4);
      for (let i = 0; i < 4; i++)
        g.cone(
          V.mix(ombro, elbow, 0.34 + i * 0.06),
          V.add(V.mix(ombro, elbow, 0.44 + i * 0.05), [(i - 1.5) * 2.4 - blow * 5, 9 + H(i, 97) * 6, s * 2]),
          2.4,
          0.6,
        );
    });
    hand(m, 'pele', pulso, V.add(u, [0, 0.1, 0]), [0.2, 0.1, s], {
      size: 2.7,
      curl,
      nail: 'garra',
      claw: 1.3,
      fingers: 5,
      spread: 0.62,
      opts: { bump: [0.25, 0.6], paint: pinta },
    });
  };
  braco(-1, handF, [-0.6, 0.5, -0.8]);
  braco(1, handN, [-0.8, 0.5, 0.8]);
  m.pop();
  return { ...frame, m };
}
export const RAINHA = {
  idle(f) {
    const a = f * TAU;
    return {
      an: a,
      breath: S(a),
      rise: S(a) * 1.2,
      lean: 4 + S(a) * 1.2,
      handN: [27 + S(a + 1) * 2, -44 + S(a) * 2.4, 34],
      handF: [43 + S(a) * 2, -52 + S(a + 1) * 2.4, -20],
      mouth: 0.1 + S(a) * 0.05,
      curl: 0.4,
    };
  },
  walk(f) {
    const a = f * TAU;
    return {
      an: a,
      step: 1,
      rise: Math.abs(S(a)) * 3,
      lean: 10 + S(a * 2) * 1.6,
      blow: 0.12,
      handN: [34 + K(a) * 7, -40 + S(a) * 4, 32],
      handF: [48 - K(a) * 7, -50 - S(a) * 4, -18],
      curl: 0.55,
    };
  },
  /** Dormindo antes da luta: curvada sobre as ovas, abraçando os tentáculos */
  sleep(f) {
    const r = S(f * TAU);
    return {
      an: r * 0.35,
      breath: r * 1.4,
      rise: -6 + r * 0.8,
      lean: 23 - r,
      nod: 22,
      mouth: 0,
      eyes: 0,
      glow: 0,
      handN: [40, -17 + r * 0.6, 26],
      handF: [46, -18 + r * 0.6, -12],
      curl: 0.6,
    };
  },
  scream(i) {
    if (!i) return { an: 0, lean: 14, rise: -5, nod: 14, mouth: 0.05, eyes: 1, handN: [24, -42, 30], handF: [36, -46, -18], curl: 0.9 };
    return {
      an: i * 2.2,
      lean: -9 + i,
      rise: 4,
      nod: -10,
      mouth: 1,
      blow: 0.72 + i * 0.08,
      breath: 1.5,
      handN: [-6 - i, -76 - i * 2, 58],
      handF: [44 + i, -92 + i * 2, -46],
      curl: 0.05,
      up: 0.35,
    };
  },
  raise(i) {
    if (!i) return { an: 0.4, lean: -3, rise: 3, nod: -4, mouth: 0.35, handN: [14, -84, 36], handF: [38, -88, -24], curl: 0.2 };
    return {
      an: 1.2,
      lean: -12,
      rise: 7,
      nod: -12,
      mouth: 0.7,
      breath: 1.4,
      blow: 0.15,
      handN: [2, -121, 26],
      handF: [30, -124, -20],
      curl: 0.1,
      up: 0.2,
    };
  },
  slam(i) {
    return {
      an: 2.4 + i,
      lean: 33 - i * 6,
      rise: -7 + i * 2,
      nod: -14,
      mouth: 0.9 - i * 0.4,
      blow: 0.45 - i * 0.3,
      handN: [54 - i * 3, -12, 30],
      handF: [62 - i * 3, -12, -14],
      curl: 0.15,
      up: 0.5 - i * 0.4,
    };
  },
  /** Redemoinho: os tentáculos giram em volta dela, braços abertos para o alto */
  whirl(f) {
    const a = f * TAU;
    return {
      an: a,
      spin: (f * TAU) / 9,
      up: 0.75,
      lean: S(a) * 3,
      rise: 5,
      nod: -14,
      mouth: 0.8 + S(a) * 0.15,
      blow: 0.4 + S(a) * 0.1,
      breath: 1,
      handN: [-4 + S(a) * 4, -100 + K(a) * 4, 48],
      handF: [40 + S(a + 2) * 4, -104 + K(a + 2) * 4, -40],
      curl: 0.12,
    };
  },
};

// ---------- forma 3: o Lamento "Noiva afogada" ----------
export const LAMENTO = {
  ...AFOGADO,
  pele: mat(0xa3b5a6, { shadow: 0x182448, cool: 0.55, spec: 0.16, light: 0xe8fff0 }),
  pele2: mat(0x71908e, { shadow: 0x141e40, cool: 0.55 }),
  cetim: mat(0x6c8698, { shadow: 0x121840, cool: 0.6, spec: 0.2, gloss: 7, light: 0xbcd6de }),
  cetim2: mat(0x4a6280, { shadow: 0x0e1236, cool: 0.6 }),
  renda: mat(0x9db0ae, { shadow: 0x222c56, cool: 0.6, light: 0xe2f2ea }),
  renda2: mat(0x688290, { shadow: 0x182044, cool: 0.6 }),
  mofo: mat(0x5a7668, { shadow: 0x101c36 }),
  veu: mat(0x7f9aa8, { shadow: 0x1a2450, cool: 0.6, light: 0xd0e8ee }),
  veu2: mat(0x567292, { shadow: 0x141c44, cool: 0.6 }),
  cabelo: mat(0x35606a, { shadow: 0x0a1230, spec: 0.35, gloss: 8, light: 0xa8ecdf }),
  cabelo2: mat(0x203c50, { shadow: 0x080c26, spec: 0.3 }),
  gelatina: mat(0x4fb8b4, { glow: true, shadow: 0x145070, light: 0xe0fffa }),
  ourico: mat(0x42305e, { shadow: 0x0e0826, spec: 0.3 }),
  espinho: mat(0x8c5c8c, { shadow: 0x200c34, light: 0xffd8f0 }),
  alga: mat(0x4a6638, { shadow: 0x0c1c28 }),
  perola: mat(0xd6e4dc, { spec: 1, gloss: 12, shadow: 0x34406c }),
};
export const BRIDE = { w: 164, h: 170, ox: 82, oy: 152 };
/** Buquê de ouriços: `p` = mão, `dir` = para onde abre, `viva` = espinhos acesos (0 a 1) */
function buque(m, p, dir, viva, an) {
  const d = V.norm(dir);
  const lado = V.norm(V.cross(d, [0.2, 0.3, 1]));
  const frente = V.cross(lado, d);
  for (let i = 0; i < 5; i++)
    m.part('alga', {}, (g) =>
      g.cone(
        V.add(V.sub(p, V.mul(d, 7 + (i % 2) * 2)), V.mul(lado, (i - 2) * 1.2)),
        V.add(p, V.add(V.mul(d, 5), V.mul(lado, (i - 2) * 1.4))),
        0.9,
        0.8,
      ),
    );
  m.part('renda', { k: 0.4 }, (g) =>
    g
      .ring(V.sub(p, V.mul(d, 3)), d, 2.6, 1)
      .cone(V.sub(p, V.mul(d, 3)), V.add(p, [-4 + S(an) * 1.5, 14, 2]), 1.2, 0.6)
      .cone(V.sub(p, V.mul(d, 3)), V.add(p, [1 + S(an + 1) * 1.5, 17, 3]), 1.2, 0.5),
  );
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4,
      h = i === 0 ? 0 : 4.6;
    const c = V.add(p, V.add(V.mul(d, 10 - (i ? 2.4 : 0)), V.add(V.mul(lado, K(a) * h), V.mul(frente, S(a) * h))));
    const fora = V.norm(V.sub(c, p));
    if (i % 3 === 2) {
      m.part('perola', { k: 0.6 }, (g) => {
        for (let j = 0; j < 5; j++) g.ball(V.add(c, [K(j * 1.26) * 1.6, S(j * 1.26) * 1.6, 0.8]), 1.3);
      });
      m.part('gelatina', {}, (g) => g.ball(V.add(c, [0, 0, 1.6]), 1.1));
      continue;
    }
    m.part('ourico', {}, (g) => g.ball(c, 2.7));
    for (let j = 0; j < 12; j++) {
      const v = V.norm(V.add(V.mul(fora, 0.7), [H(i * 13 + j, 1) * 2 - 1, H(i * 13 + j, 2) * 2 - 1, H(i * 13 + j, 3) * 2 - 1]));
      m.part(viva > 0.4 && j % 2 ? 'gelatina' : 'espinho', {}, (g) =>
        g.cone(V.add(c, V.mul(v, 2)), V.add(c, V.mul(v, 5.6 + viva * 3 + H(i + j, 4) * 2)), 0.6, 0.18),
      );
    }
  }
}
/**
 * `an` = fase do balanço; `lean` = graus para a frente; `trail` = quanto a saia e o véu ficam para trás (mergulho);
 * `cast` = buquê aceso (0 a 1); `handN` (buquê) e `handF` = mãos a partir da cintura; `aim` = rumo do buquê.
 */
export function bride({ an = 0, lean = 5, rise = 0, mouth = 0.25, nod = 0, trail = 0, cast = 0, handN, handF, aim = [0.7, -0.7, 0.3] }) {
  const m = model();
  m.push(rotM(0, YAW, 0), [BRIDE.ox, BRIDE.oy, 0]);
  const P = [0, -62 - rise + S(an) * 1.6, 0];
  const R = rotM(0, 0, lean);
  const at = (p) => V.add(mv(R, p), P);
  /** Ponto da saia: rumo `a`, descida `q` (0 cintura, 1 barra) e raio; no mergulho ela se deita para trás */
  const saia = (a, q, raio, l) => {
    const cai = [K(a) * raio + S(an + a * 2 + q * 2) * 2.6 * q, l * q, S(a) * raio];
    const deita = [-l * q * 0.95 + K(a) * raio * 0.25, K(a) * raio * -0.6 + 4 * q + S(an + a + q * 4) * 3 * q, S(a) * raio * 0.8];
    return V.add(P, V.mix(cai, deita, trail));
  };

  // ---- por baixo da barra: braços de água-viva, com contas acesas ----
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + 0.2,
      f = an + i * 1.4,
      l = 54 + H(i, 1) * 10;
    const c = [0.62, 0.8, 0.98, 1.13].map((q, j) => V.add(saia(a, q, 12 + j * 1.5, l), [S(f + j * 1.7) * (1 + j * 1.6), 0, 0]));
    m.part(i % 2 ? 'cabelo' : 'gelatina', { k: 0.3 }, (g) => limb(g, c, (t) => 1.5 - 1.1 * t, 10));
    if (i % 2) for (const t of [0.4, 0.7, 1]) m.spot(V.mix(c[1], c[3], t), 0x8ff6e8);
  }
  // ---- saia: panos que caem da cintura, abrem e acabam em farrapos ----
  const pano = (claro, escuro, sujo, s0) =>
    preso(m, P, (p) =>
      n3(p, 0.12, s0) * 0.7 + n3(p, 0.5, 3) * 0.3 > 0.62
        ? sujo
        : S(Math.atan2(p[2], p[0] + trail * 30) * 13 + n3(p, 0.1, 2) * 3) > 0.5
          ? escuro
          : null,
    );
  m.part('cetim', { k: 1.8, bump: [0.4, 0.25], paint: pano('cetim', 'cetim2', 'mofo', 4) }, (g) => {
    for (let i = 0; i < 21; i++) {
      const a = (i / 21) * TAU,
        l = 44 + H(i, 11) ** 1.4 * 22;
      const c = [saia(a, 0, 7.6, l), saia(a, 0.4, 13, l), saia(a, 0.75, 19.4, l), saia(a, 1, 22, l)];
      limb(g, c, (t) => (t < 0.62 ? 2.4 + t * 3.7 : 4.7 * (1 - (t - 0.62) / 0.38) ** 0.8 + 0.3), 11);
    }
  });
  m.part(
    'renda',
    { k: 1.2, bump: [0.3, 0.4], paint: preso(m, P, (p) => (S(p[0] * 1.9 + p[2]) * S(p[1] * 1.7) > 0.42 || n3(p, 0.2, 9) > 0.66 ? 'renda2' : null)) },
    (g) => {
      for (let i = 0; i < 17; i++) {
        const a = (i / 17) * TAU + 0.1,
          l = 21 + H(i, 12) * 9;
        limb(
          g,
          [saia(a, 0, 8.6, l), saia(a, 0.5, 13.4, l), saia(a, 1, 18, l)],
          (t) => (t < 0.76 ? 2.4 + t * 2 : 4 * (1 - (t - 0.76) / 0.24) + 0.4),
          6,
        ); // sobressaia de renda
      }
    },
  );

  m.push(R, P);
  // ---- corpete de espinhas de peixe, gola alta de renda, mangas bufantes ----
  m.part('cetim2', { k: 2, bump: [0.3, 0.4], paint: preso(m, [0, 0, 0], (p) => (n3(p, 0.2, 14) > 0.62 ? 'mofo' : null)) }, (g) =>
    g.ball([0, -3, 0], [8.2, 6, 9]).ball([0, -12, 0], [8.4, 9, 9.8]).ball([0, -22, 0], [9, 8, 11]),
  );
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++)
      m.part('osso', { bump: [0.1, 0.8] }, (g) =>
        limb(
          g,
          [
            [-7, -3 - i * 3.6, s * 7],
            [3, -4.4 - i * 3.8, s * 13],
            [10.6, -5 - i * 3.7, s * 3],
          ],
          [1, 0.45],
          6,
        ),
      );
  m.part('osso', { k: 0.5 }, (g) => {
    for (let i = 0; i < 7; i++) g.ball([9.4 - i * 0.12, -1 - i * 3.5, 0], [1.3, 1.6, 1.3]);
  });
  m.part(
    'renda',
    { k: 1, bump: [0.3, 0.6], paint: preso(m, [0, 0, 0], (p) => (S(p[0] * 2 + p[2] * 2) * S(p[1] * 2) > 0.4 ? 'renda2' : null)) },
    (g) => {
      g.ball([0, -26, 0], [8.4, 5.4, 11.6]).cone([0, -28, 0], [2, -36, 0], 4.6, 3.9);
      for (let i = 0; i < 12; i++) g.ball([2 + K(i * 0.524) * 4.6, -36.4, S(i * 0.524) * 4.6], 1.7); // babado
    },
  );
  for (let i = 0; i < 9; i++)
    m.part('perola', {}, (g) => g.ball([1 + K(-1.3 + i * 0.33) * 9, -23 + K(-1.3 + i * 0.33) * 4.6, S(-1.3 + i * 0.33) * 10.6], 1.25));
  for (const s of [-1, 1])
    m.part(
      'cetim',
      { k: 1.4, bump: [0.4, 0.4], paint: preso(m, [0, -26, s * 12], (p) => (S(Math.atan2(p[0], p[1]) * 6) > 0.4 ? 'cetim2' : null)) },
      (g) => g.ball([-0.6, -26, s * 12.6], [6, 5.6, 5]),
    );

  // ---- cabeça, véu e o cabelo que flutua como debaixo d'água ----
  const giro = rotM(0, -26, nod - lean * 0.7),
    nuca = [3.4, -38, 0];
  m.push(giro, nuca);
  afogada(m, { E: 1.12, mouth });
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + 0.1;
    const p = [K(a) * 9 - 0.6, -12 - K(a) * 1.8, S(a) * 8.6];
    if (i % 3 === 0) galho(m, p, [K(a) * 0.7, -1, S(a) * 0.7], 5.6 + H(i, 5) * 2, 1.1, 300 + i, 1, ['renda', 'veu2']);
    else {
      m.part(i % 3 === 1 ? 'renda' : 'veu', { k: 0.7 }, (g) => {
        for (let j = 0; j < 5; j++) g.ball(V.add(p, [K(j * 1.26 + a) * 1.5, S(j * 1.26 + a) * 1.5, S(a) * 0.8]), 1.2);
      }); // flores da grinalda
      m.part('perola', {}, (g) => g.ball(V.add(p, [K(a) * 1.2, -0.4, S(a) * 1.2 + 0.4]), 0.9));
    }
  }
  m.pop();
  const cabeca = (p) => V.add(mv(giro, p), nuca);
  const mundo = (v) => mv(rotM(0, 0, -lean), v); // direção do chão do modelo → tronco inclinado
  for (let i = 0; i < 26; i++) {
    const a = 1.5 + (i / 25) * 3.5;
    const raiz = cabeca([K(a) * 8.2 - 0.6, -8 + (i % 4) * 3, S(a) * 7.8]);
    const [dx, , dz] = mv(giro, [K(a), 0, S(a)]);
    const f = an + i * 1.1;
    const l = 18 + H(i, 21) * 17;
    const v = trail;
    const solto = (x, y, z) => V.add(raiz, V.mix([x, y, z], mundo([-Math.hypot(x, y) * 1.3 + S(f + x) * 2, y * 0.35, z]), v));
    const c = [
      raiz,
      solto(dx * 10 - 2, 6 - l * 0.1, dz * 9),
      solto(dx * 20 - 6 + S(f) * 4, 1 - l * 0.42, dz * 13),
      solto(dx * 6 - 12 + S(f + 1.2) * 6, -l * 0.8, dz * 9),
      solto(dx * 18 - 13 + S(f + 2.4) * 8, -l * 1.18, dz * 11),
    ];
    m.part(i % 3 ? 'cabelo' : 'cabelo2', { k: 0.4, bump: [0.2, 0.5] }, (g) => limb(g, c, (t) => 1.55 - 1.2 * t * t, 12));
  }
  m.part('veu', { k: 1.6, bump: [0.4, 0.25], paint: preso(m, nuca, (p) => (S(p[2] * 1.1 + n3(p, 0.1, 6) * 3) > 0.5 ? 'veu2' : null)) }, (g) => {
    for (let i = 0; i < 11; i++) {
      const a = 1.9 + (i / 10) * 2.5;
      const raiz = cabeca([K(a) * 7.6 - 0.8, -9.6, S(a) * 7.4]);
      const f = an + i * 0.9,
        l = 58 + H(i, 31) * 16;
      const z = (i - 5) * -2.4;
      const cai = (x, y, w) =>
        V.add(raiz, mundo([x * (1 - trail) - y * trail * 1.04, y * (1 - trail) + (x * -0.5 + S(f + x) * 3) * trail, w - raiz[2]]));
      limb(
        g,
        [raiz, cai(-10, l * 0.3, z * 1.1), cai(-17 + S(f) * 3, l * 0.68, z * 1.5), cai(-21 + S(f + 1) * 5, l, z * 1.8)],
        (t) => (t < 0.7 ? 2 + t * 1.8 : 3.3 * (1 - (t - 0.7) / 0.3) + 0.3),
        10,
      );
    }
  });

  // ---- braços: mangas de renda rasgadas, mãos compridas ----
  const braco = (s, alvo) => {
    const ombro = [-0.6, -26, s * 12.6];
    const { elbow, hand: pulso } = ik(ombro, alvo, 21, 22, [-0.6, 0.8, s * 0.6]);
    m.part(
      'renda',
      {
        k: 1,
        bump: [0.25, 0.5],
        paint: preso(m, elbow, (p) => (S(p[0] * 2 + p[2]) * S(p[1] * 2) > 0.45 ? 'renda2' : n3(p, 0.3, 7) > 0.68 ? 'mofo' : null)),
      },
      (g) =>
        g
          .cone(ombro, elbow, 3.6, 2.6)
          .ball(elbow, 2.8)
          .cone(elbow, V.mix(elbow, pulso, 0.74), 2.7, 2.6),
    );
    m.part('pele', { k: 0.8, paint: preso(m, pulso, manchada) }, (g) => g.cone(V.mix(elbow, pulso, 0.66), pulso, 2, 1.7));
    for (let i = 0; i < 5; i++) {
      const p = V.mix(elbow, pulso, 0.5 + i * 0.06);
      m.part(i % 2 ? 'renda' : 'veu2', { k: 0.4 }, (g) =>
        limb(
          g,
          [
            p,
            V.add(p, [-2 - trail * 6, 5, (i - 2) * 0.8]),
            V.add(p, [-3 - trail * 12 + S(an + i) * 2, (12 + H(i, s + 40) * 7) * (1 - trail * 0.5), (i - 2) * 1.4]),
          ],
          [2, 0.5],
          5,
        ),
      ); // punho desfiado
    }
    const u = V.norm(V.sub(pulso, elbow));
    hand(m, 'pele', pulso, V.add(u, [0, 0.1, 0]), [0.2, 0.2, s], {
      size: 1.75,
      curl: s > 0 ? 0.95 : 0.25,
      nail: 'garra',
      claw: 1.7,
      fingers: 5,
      spread: 0.6,
    });
    return pulso;
  };
  braco(-1, handF);
  const mao = braco(1, handN);
  buque(m, mao, aim, cast, an);
  if (cast > 0.05) {
    const c = V.add(mao, V.mul(V.norm(aim), 10));
    for (let i = 0; i < 12; i++) {
      const a = i * 0.52 + an * 2,
        r = 9 + cast * 5 + H(i, 44) * 4;
      m.spot(V.add(c, [K(a) * r, S(a) * r, 6]), i % 2 ? 0x4fd8cc : 0xe8fffa);
    }
  }
  m.pop();
  m.pop();
  return { ...BRIDE, m };
}
export const NOIVA = {
  float(f) {
    const a = f * TAU;
    return {
      an: a,
      lean: 5 + S(a + 1) * 1.6,
      mouth: 0.16 + S(a) * 0.08,
      nod: 5,
      handN: [15 + S(a) * 1.4, -9 + S(a + 0.6) * 2, 15],
      handF: [27 + S(a + 2) * 2, -19 + S(a + 1.4) * 3, -13],
      aim: [0.75, -0.7, 0.35],
    };
  },
  /** Ergue o buquê (0) e grita com ele apontado para a frente (1 a 3) */
  cast(i) {
    if (!i) return { an: 0.4, lean: -5, mouth: 0.4, nod: -4, cast: 0.4, handN: [10, -50, 20], handF: [-6, -40, -30], aim: [0.2, -1, 0.2] };
    return {
      an: 0.4 + i * 2.09,
      lean: 9,
      mouth: 0.95 + S(i * 2) * 0.05,
      nod: -8,
      cast: 0.85 + S(i * 2.1) * 0.15,
      handN: [34, -25, 11],
      handF: [-10, -36, -34],
      aim: [1, -0.15, 0.1],
    };
  },
  dive: (i) => ({
    an: i * 3,
    lean: 56,
    rise: -8,
    mouth: 1,
    nod: -24,
    trail: 1,
    handN: [-14, -30 + i, 28],
    handF: [22, -58 - i, -8],
    aim: [-0.8, -0.5, 0.3],
    cast: 0.3,
  }),
};

// ---------- forma 1: a Carapaça "Ermitã do sino" ----------
export const CARAPACA = { ...AFOGADO, ...CASCO };
export const HERMIT = { w: 236, h: 146, ox: 118, oy: 136 };
/** Giro da Carapaça para quem olha */
export const HYAW = -26;
/**
 * `tilt` = inclinação do sino (graus; 0 = boca para baixo) e `bell` = centro dele; `out` = quanto o caranguejo sai do sino
 * (0 escondido, 1 todo para fora); `claw` = pulso da pinça grande, `aim` = rumo dela na tela (graus), `open` = abertura;
 * `legs` = [passo, altura] de cada uma das 6 patas; `rise` = altura do corpo; `mouth`/`eyes` = rosto do casco;
 * `tuck` = patas recolhidas (de 0,9 em diante só se vê o sino, com a pinça de porta); `racha` = rachaduras acesas no sino.
 */
export function hermit({
  an = 0,
  tilt = -44,
  bell = [-16, -52, 0],
  out = 0.5,
  rise = 0,
  lean = 0,
  claw,
  aim = -20,
  open = 0.3,
  small = [38, -34, -22],
  legs,
  mouth = 0.1,
  eyes = 1,
  stalk = 0,
  tuck = 0,
  racha = 0,
  frame = HERMIT,
}) {
  const m = model();
  m.push(rotM(0, HYAW, 0), [frame.ox, frame.oy, 0]);
  const tela = (v) => mv(rotM(0, -HYAW, 0), v);
  const C = [8 + out * 15, -31 - rise, 0]; // centro do corpo do caranguejo
  const R = rotM(0, 0, lean);
  const at = (p) => V.add(mv(R, p), C);

  const fora = tuck < 0.9; // fechada, só o sino aparece
  // ---- patas: três de cada lado, em arco, com espinhos ----
  if (fora)
    legs.forEach(([dx, lift], i) => {
      const s = i < 3 ? -1 : 1,
        j = i % 3;
      const raiz = at([8 - j * 11, 5, s * 14]);
      const pe = V.mix([C[0] + [47, 7, -31][j] + (s < 0 ? 5 : 0) + dx, -1.4 - lift, s * (38 - j * 3)], at([4 - j * 8, 10, s * 14]), tuck);
      const joelho = V.add(V.mix(raiz, pe, 0.5), [(1 - j) * 5 + (j === 1 ? 5 : 0), -21 - lift * 0.5 + tuck * 10, s * 6]);
      const canela = V.add(V.mix(joelho, pe, 0.55), [(1 - j) * 4.6 + (j === 1 ? 2.4 : 0), -3, s * 2]);
      const tinta = preso(m, joelho, casco);
      m.part('casca', { k: 0.8, bump: [0.35, 0.5], paint: tinta }, (g) => g.cone(raiz, joelho, 3.8, 4.4).ball(joelho, 4.1));
      m.part('casca', { k: 0.6, bump: [0.3, 0.5], paint: tinta }, (g) => g.cone(joelho, canela, 3.5, 2.4));
      m.part('casca2', {}, (g) =>
        g.ring(V.mix(joelho, canela, 0.96), V.sub(canela, joelho), 2.3, 0.8).ring(V.mix(raiz, joelho, 0.9), V.sub(joelho, raiz), 4.1, 0.9),
      );
      m.part('casca3', { paint: preso(m, canela, (p) => (n3(p, 0.4, 5) > 0.6 ? 'casca' : null)) }, (g) =>
        g.cone(canela, V.mix(canela, pe, 0.64), 2.3, 1.5),
      );
      m.part('ponta', {}, (g) => g.cone(V.mix(canela, pe, 0.6), pe, 1.6, 0.4));
      for (let k = 0; k < 3; k++)
        fang(
          m,
          'casca3',
          V.add(V.mix(raiz, joelho, 0.34 + k * 0.28), [0, -4, 0]),
          V.add(V.mix(raiz, joelho, 0.3 + k * 0.28), [-1, -8.4, s]),
          1,
          'casca2',
        );
    });

  // ---- corpo: casco com o rosto da Mãe ----
  if (fora) {
    m.push(R, C);
    const tinta = preso(m, [0, 0, 0], casco);
    m.part('casca', { k: 3, bump: [0.7, 0.3], paint: tinta }, (g) => {
      g.ball([-4, 0, 0], [20, 13, 19]).ball([8, -3, 0], [12, 11.4, 15.6]);
      for (let i = 0; i < 16; i++) {
        const [p] = onBall([-2, 0, 0], [20, 13, 19], [H(i, 1) * 2 - 0.8, -H(i, 2) - 0.1, H(i, 3) * 2 - 0.8]);
        g.ball(p, 1.2 + H(i, 4) * 1.6);
      }
    });
    m.part('ventre', { k: 2, bump: [0.4, 0.4], paint: preso(m, [0, 0, 0], (p) => (S(p[0] * 0.9) > 0.5 ? 'casca2' : null)) }, (g) =>
      g.ball([-2, 8, 0], [15, 7, 14]),
    );
    for (let i = 0; i < 9; i++) {
      const a = -1.3 + i * 0.325;
      fang(m, 'casca3', [K(a) * 17 - 1, -5 + Math.abs(S(a)) * 2, S(a) * 17], [K(a) * 24 - 1, -10 + Math.abs(S(a)) * 3, S(a) * 24], 1.7, 'casca2'); // serra da borda
    }
    // o rosto, preso no casco como uma máscara
    m.push(rotM(0, -24, -8), [16.4, -9, 4]);
    m.part('casca2', { k: 1.6, bump: [0.4, 0.5] }, (g) => {
      for (let i = 0; i < 14; i++) g.ball([0, K((i / 14) * TAU) * 15 - 3, S((i / 14) * TAU) * 11.6], 2.4 + H(i, 7));
    });
    afogada(m, { E: 1.16, mouth, eyes });
    // o que restou da coroa e do cabelo dela
    m.part('coral2', { k: 0.9, bump: [0.4, 0.6] }, (g) => {
      for (let i = 0; i < 13; i++)
        g.ball([K((i / 13) * TAU) * 9.6 - 0.4, -12.4 - K((i / 13) * TAU) * 2.2, S((i / 13) * TAU) * 9], 2 + H(i, 73) * 0.9);
    });
    for (const [a, l, n] of [
      [0.3, 5, 0],
      [1.5, 9, 1],
      [2.6, 7, 1],
      [-0.8, 7.6, 1],
      [-2, 9, 1],
    ])
      galho(m, [K(a) * 8.8, -13 - K(a) * 2, S(a) * 8.4], [K(a) * 0.6 - 0.1, -1, S(a) * 0.7], l, 1.5, 500 + Math.round(a * 10), n);
    for (let i = 0; i < 9; i++) {
      const a = i < 5 ? 1.25 + i * 0.2 : -1.1 - (i - 5) * 0.22;
      const raiz = [K(a) * 9.4, -10, S(a) * 9];
      m.part(i % 2 ? 'alga' : 'alga2', { k: 0.4 }, (g) =>
        limb(g, [raiz, [raiz[0] - 1, 2, S(a) * 12], [raiz[0] - 2 + S(an + i) * 1.6, 12 + H(i, 12) * 7, S(a) * 12.6]], [1.7, 0.5], 6),
      );
    }
    m.pop();
    // peças da boca: palpos que mexem embaixo do rosto
    for (let i = 0; i < 6; i++) {
      const z = (i - 2.5) * 2.8;
      m.part(i % 2 ? 'casca3' : 'casca', { k: 0.3 }, (g) =>
        limb(
          g,
          [
            [16, 8, z],
            [21, 9 + mouth * 3, z * 1.1],
            [20 + S(an * 2 + i) * 1.4, 15 + mouth * 2, z * 1.2],
          ],
          [1.5, 0.6],
          4,
        ),
      );
    }
    // olhos em hastes
    for (const s of [-1, 1]) {
      const p = [15 + S(an + s) * 1.2 + stalk * 3, -31 - stalk * 3 + S(an) * 0.8, s * 13 + 2];
      m.part('casca3', { k: 0.4 }, (g) => limb(g, [[8, -10, s * 10], [9, -22, s * 13], p], [2.1, 1.3], 6));
      m.part('casca2', {}, (g) => g.ball(p, [2.8, 2.6, 2.8]));
      m.part('luz', {}, (g) => g.ball(V.add(p, [1, -1, 0.8]), 2.7));
      m.part('tinta', {}, (g) => g.ball(V.add(p, [3.2, -1, 1.6]), [0.9, 1.9, 0.9]));
      for (let i = 0; i < 2; i++)
        m.part('casca2', {}, (g) =>
          limb(
            g,
            [
              [15, -8, s * (3 + i * 2)],
              [27, -20 - i * 4, s * (6 + i * 3)],
              [36 + S(an + i) * 3, -15 - i * 8, s * (10 + i * 4)],
            ],
            [0.8, 0.3],
            8,
          ),
        ); // antenas
    }
    m.pop();
  }

  // ---- pinças ----
  const braco = (s, alvo, T) => {
    const ombro = at([12, 2, s * 14]);
    const { elbow, hand: pulso } = ik(ombro, alvo, 21 * T, 20 * T, [0, s > 0 ? 0.7 : -1, s * 0.9]); // cotovelo de perto baixo: não tapa o rosto
    m.part('casca', { k: 1, bump: [0.4, 0.4], paint: preso(m, elbow, casco) }, (g) =>
      g
        .cone(ombro, elbow, 4.6 * T, 6.4 * T)
        .ball(elbow, 6 * T)
        .cone(elbow, pulso, 5.4 * T, 5 * T),
    );
    m.part('casca2', {}, (g) =>
      g.ring(V.mix(elbow, pulso, 0.9), V.sub(pulso, elbow), 4.8 * T, 1.2 * T).ring(V.mix(ombro, elbow, 0.88), V.sub(elbow, ombro), 6 * T, 1.2 * T),
    );
    for (let i = 0; i < 3; i++)
      fang(
        m,
        'casca3',
        V.add(V.mix(ombro, elbow, 0.4 + i * 0.26), [0, -5 * T, 0]),
        V.add(V.mix(ombro, elbow, 0.4 + i * 0.26), [-1, -10 * T, s * 2]),
        1.5 * T,
        'casca2',
      );
    return pulso;
  };
  if (fora) {
    pinca(m, tela, braco(-1, small, 0.72), [0.9, 0.1 + S(an) * 0.05, 0.3], { rolo: 10, T: 0.6, abre: 0.35 + S(an) * 0.2, sujo: 40 });
    const a = (aim * Math.PI) / 180;
    pinca(m, tela, braco(1, claw, 1.1), [K(a), S(a), 0.06], { rolo: -8, T: 1.12, abre: open });
  }

  // ---- o sino ----
  m.push(rotM(0, 0, tilt), bell);
  sino(m, 1, -58, { racha });
  if (!fora) porta(m, eyes);
  for (let i = 0; i < 10; i++) {
    const [p, n] = onBall([0, -4, 0], [20.4, 26, 20.4], [H(i, 61) * 2 - 1, H(i, 62) * 1.7 - 1, H(i, 63) * 1.4 - 0.2]);
    craca(m, p, n, 1.6 + H(i, 64) * 1.7);
  }
  for (let i = 0; i < 3; i++)
    galho(m, [-13 + i * 4, -27 + i * 1.4, 7 - i * 4], [-0.5 + i * 0.2, -1, 0.3 - i * 0.2], 8 + H(i, 65) * 4, 1.5, 400 + i * 7, 2);
  m.pop();
  // algas penduradas da beira do sino e a corrente (caem para baixo, sejam quais forem os graus)
  const beira = (a) => V.add(bell, mv(rotM(0, 0, tilt), [K(a) * 30, 24, S(a) * 30]));
  for (let i = 0; i < 9; i++) {
    const a = 0.7 + i * 0.36;
    const p = beira(a),
      l = Math.max(4, Math.min(12 + H(i, 71) * 16, -p[1] - 3));
    m.part(i % 2 ? 'alga' : 'alga2', { k: 0.4 }, (g) =>
      limb(g, [p, V.add(p, [S(an + i) * 1.4, l * 0.5, 1]), V.add(p, [-2 + S(an + i + 1) * 3, l, 1])], [1.8, 0.5], 6),
    );
  }
  const topo = V.add(bell, mv(rotM(0, 0, tilt), [-3, -41, 14]));
  for (let i = 0; i < 7; i++) {
    const p = V.add(topo, [-1 - i * 0.6 + S(an + i * 0.4) * i * 0.3, 4 + i * 4.4, 1]);
    if (p[1] < -3) m.part('ferro', {}, (g) => g.ring(p, i % 2 ? [1, 0, 0.3] : [0.2, 0, 1], 1.9, 0.75));
  }
  m.pop();
  return { ...frame, m };
}
/** Fechada, como todo ermitão: a pinça grande e as patas dobradas tapam a boca do sino */
function porta(m, eyes) {
  const tinta = preso(m, [0, 14, 0], casco);
  m.part('casca', { k: 1.6, bump: [0.5, 0.35], paint: tinta }, (g) => g.ball([5, 15, 6], [14, 7, 11]).ball([-9, 14, -6], [11, 6.4, 12]));
  for (let i = 0; i < 4; i++) {
    const z = -15 + i * 6;
    m.part(i % 2 ? 'casca3' : 'casca', { k: 0.5, bump: [0.3, 0.5], paint: tinta }, (g) =>
      limb(g, [[-17, 13, z], [-13, 21.5, z * 0.8], [-3, 21.4, z * 0.5]], [3.2, 1.6], 6),
    );
  }
  for (let i = 0; i < 4; i++) fang(m, 'dente', [-1 + i * 5, 18.6, 14 - i * 1.6], [0.6 + i * 5, 23.6, 12 - i * 1.6], 1.5, 'casca3');
  if (eyes > 0.3) m.part('luz', {}, (g) => g.ball([-1, 21.6, -3], [2.6, 2 * eyes, 2.6]).ball([9, 21, -6], [2.6, 2 * eyes, 2.6]));
}
/** Contorno do sino visto de lado: beira da boca, bojo, coroa e a travessa */
const CONTORNO = [
  [31, 26.6],
  [30.6, 21],
  [22, 6],
  [14, -34],
  [12, -46.6],
];
/** Quanto o sino, inclinado em `tilt` graus, desce abaixo do próprio centro (para encostar no chão) */
export const pousa = (tilt) => {
  const [c, s] = [K((tilt * Math.PI) / 180), S((tilt * Math.PI) / 180)];
  return Math.max(...CONTORNO.flatMap(([x, y]) => [x * s + y * c, -x * s + y * c]));
};
/** Centro do sino apoiado só na beira de um lado, balançando sem escorregar */
const balanca = (tilt) => {
  const [c, s] = [K((tilt * Math.PI) / 180), S((tilt * Math.PI) / 180)];
  const lado = tilt < 0 ? -1 : 1;
  return [lado * 31 - (lado * 31 * c - 26.6 * s), -(lado * 31 * s + 26.6 * c), 0];
};
/** Recolhida no sino: nada dela aparece fora da boca */
export const FECHADA = { tuck: 1, out: -0.42, claw: [20, -30, 16], stalk: -1 };
/** Patas: as seis no chão */
export const PATAS = [
  [0, 0],
  [0, 0],
  [0, 0],
  [0, 0],
  [0, 0],
  [0, 0],
];
export const ERMITA = {
  walk(f) {
    const a = f * TAU;
    // trípode: três patas empurram enquanto as outras três voltam pelo ar
    const legs = PATAS.map((_, i) => {
      const fase = a + ((i % 3) + (i < 3 ? 0 : 1)) * Math.PI + (i % 3) * 0.35;
      return [K(fase) * 17, Math.max(0, -S(fase)) * 10];
    });
    return {
      an: a,
      legs,
      out: 0.42,
      rise: S(a * 2) * 1.2,
      bell: [-16, -52 - S(a * 2) * 1.6, 0],
      tilt: -44 + S(a) * 2.4,
      claw: [55 + S(a) * 2, -26 + K(a * 2) * 1.6, 22],
      aim: -30 + S(a) * 3,
      open: 0.22 + S(a) * 0.1,
    };
  },
  /** Parada: recolhida, a pinça na frente do rosto */
  guard(f) {
    const r = S(f * TAU);
    return {
      an: f * TAU,
      legs: PATAS,
      out: 0.3,
      rise: r * 0.8,
      bell: [-14, -52 - r, 0],
      tilt: -42 + r,
      claw: [51, -27 + r * 1.6, 22],
      aim: -40 + r * 2,
      open: 0.16 + r * 0.08,
    };
  },
  /** Recua e arma a pinça aberta para o alto */
  windup(i) {
    return [
      {
        legs: PATAS,
        out: 0.35,
        rise: -3,
        lean: -4,
        bell: [-18, -50, 0],
        tilt: -48,
        claw: [38, -54, 20],
        aim: -70,
        open: 0.5,
        mouth: 0.3,
        stalk: 0.4,
      },
      {
        an: 1,
        legs: PATAS,
        out: 0.5,
        rise: 3,
        lean: -14,
        bell: [-22, -53, 0],
        tilt: -56,
        claw: [28, -70, 20],
        aim: -92,
        open: 0.85,
        mouth: 0.7,
        stalk: 1,
      },
      {
        an: 2,
        legs: PATAS,
        out: 0.55,
        rise: 4,
        lean: -17,
        bell: [-23, -54, 0],
        tilt: -58,
        claw: [25, -73, 20],
        aim: -98,
        open: 1,
        mouth: 0.9,
        stalk: 1,
      },
    ][i];
  },
  slash(i) {
    return [
      {
        an: 2,
        legs: [
          [14, 0],
          [10, 0],
          [6, 0],
          [14, 0],
          [10, 0],
          [6, 0],
        ],
        out: 1,
        rise: -2,
        lean: 8,
        bell: [-10, -52, 0],
        tilt: -60,
        claw: [66, -40, 14],
        aim: 4,
        open: 0.75,
        mouth: 1,
        stalk: 0.6,
      },
      {
        an: 3,
        legs: [
          [16, 0],
          [12, 0],
          [8, 0],
          [16, 0],
          [12, 0],
          [8, 0],
        ],
        out: 1,
        rise: -3,
        lean: 10,
        bell: [-8, -51, 0],
        tilt: -61,
        claw: [70, -38, 14],
        aim: 6,
        open: 0,
        mouth: 0.8,
        stalk: 0.4,
      },
      {
        an: 4,
        legs: [
          [10, 0],
          [8, 0],
          [5, 0],
          [10, 0],
          [8, 0],
          [5, 0],
        ],
        out: 0.8,
        rise: -1,
        lean: 5,
        bell: [-11, -52, 0],
        tilt: -54,
        claw: [62, -38, 15],
        aim: -4,
        open: 0.05,
        mouth: 0.4,
      },
    ][i];
  },
  /** Salto: empurra o chão (0) e se fecha inteira no sino, boca para baixo (1) */
  leap(i) {
    return [
      {
        an: 1,
        legs: PATAS.map((_, j) => [(j % 3) * -4 + 4, -2]),
        out: 0.3,
        rise: 16,
        lean: -6,
        bell: [-8, -70, 0],
        tilt: -22,
        claw: [36, -50, 18],
        aim: 40,
        open: 0.2,
        small: [28, -44, -18],
        mouth: 0.5,
      },
      { an: 2, legs: PATAS, tuck: 1, out: -0.42, rise: 14, bell: [0, -32, 0], tilt: -4, claw: [20, -40, 16], mouth: 0.2, stalk: -1 },
    ][i];
  },
  /** O sino bate no chão (0) e ela torna a sair (1) */
  land(i) {
    return [
      { ...FECHADA, an: 2, legs: PATAS, bell: [0, -27, 0], tilt: 0, eyes: 0 },
      {
        an: 3,
        legs: PATAS,
        tuck: 0.25,
        out: 0.1,
        rise: -4,
        bell: [-10, -42, 0],
        tilt: -22,
        claw: [40, -31, 18],
        aim: 14,
        open: 0.2,
        small: [30, -24, -18],
      },
    ][i];
  },
  /** Pinçada no chão: a onda sai dali */
  wave(i) {
    return [
      {
        an: 2,
        legs: [
          [12, 0],
          [8, 0],
          [4, 0],
          [12, 0],
          [8, 0],
          [4, 0],
        ],
        out: 0.9,
        rise: -5,
        lean: 16,
        bell: [-10, -52, 0],
        tilt: -64,
        claw: [60, -24, 16],
        aim: 24,
        open: 0.1,
        mouth: 1,
        stalk: 0.4,
      },
      { an: 3, legs: PATAS, out: 0.7, rise: -3, lean: 9, bell: [-13, -52, 0], tilt: -54, claw: [56, -27, 17], aim: 18, open: 0.1, mouth: 0.4 },
    ][i];
  },
  /** Dormindo antes da luta: um sino no fundo da água, a beira enterrada, só as algas se mexem */
  sleep: (f) => ({ ...FECHADA, an: f * TAU, legs: PATAS, bell: [0, -25, 0], tilt: 3, eyes: 0 }),
  /** A beira se ergue e os olhos acendem no escuro (0); as patas saem e firmam (1) */
  wake(i) {
    return [
      { ...FECHADA, an: 1, legs: PATAS, bell: V.add(balanca(-17), [0, 1, 0]), tilt: -17, eyes: 1 },
      { an: 2, legs: PATAS, tuck: 0.4, out: 0, rise: -6, bell: [-11, -41, 0], tilt: -26, claw: [42, -22, 20], aim: 20, open: 0.1, small: [30, -20, -18], stalk: -0.2, mouth: 0.3 },
    ][i];
  },
  /** Fechada, rolando para a frente (uma volta em 8 quadros) */
  roll(f) {
    const tilt = f * 360;
    return { ...FECHADA, an: f * TAU * 2, legs: PATAS, bell: [0, -pousa(tilt), 0], tilt, eyes: 1 };
  },
  /** Tonta: o sino tombado de lado, as patas frouxas, a pinça no chão */
  stun(i) {
    return {
      an: i * 2.4,
      legs: PATAS.map((_, j) => [[13, 4, -7][j % 3] + (j < 3 ? 3 : 0), 0]),
      out: 0.9,
      rise: -10 - i,
      lean: 15 + i * 2,
      bell: [-17, -39 + i, 0],
      tilt: -74 - i * 3,
      claw: [58, -17, 24],
      aim: 8,
      open: 0.35 + i * 0.15,
      small: [44, -12, -26],
      mouth: 0.5 + i * 0.2,
      eyes: 0.35,
      stalk: -0.6 - i * 0.2,
    };
  },
  /** Dobra: fechada no chão, balança de um lado (0) para o outro (1) como sino de torre */
  toll(i) {
    const tilt = i ? 24 : -24;
    return { ...FECHADA, an: 1 + i * 2.6, legs: PATAS, bell: balanca(tilt), tilt, eyes: 1 };
  },
  roar(i) {
    return {
      an: i * 2,
      legs: PATAS,
      out: 0.9,
      rise: 6,
      lean: -18 + i,
      bell: [-20, -56, 0],
      tilt: -62,
      claw: [34 + i * 2, -72, 26],
      aim: -76 - i * 4,
      open: 0.9,
      small: [40, -66, -30],
      mouth: 1,
      stalk: 1.2,
    };
  },
};

/** Folhas: materiais e quadros na ordem das animações (src/art/anims.ts) */
export const TIDE_MOTHER = {
  tidemother: {
    mats: MARE,
    frames: [
      ...volta(queen, RAINHA.idle, 6),
      ...volta(queen, RAINHA.walk, 8),
      ...volta(queen, RAINHA.sleep, 4),
      ...ordem(queen, RAINHA.scream, 3),
      ...ordem(queen, RAINHA.raise, 2),
      ...ordem(queen, RAINHA.slam, 2),
      ...volta(queen, RAINHA.whirl, 6),
    ],
  },
  tidelament: { mats: LAMENTO, frames: [...volta(bride, NOIVA.float, 8), ...ordem(bride, NOIVA.cast, 4), ...ordem(bride, NOIVA.dive, 2)] },
  tidecarapace: {
    mats: CARAPACA,
    frames: [
      ...volta(hermit, ERMITA.walk, 8),
      ...volta(hermit, ERMITA.guard, 4),
      ...ordem(hermit, ERMITA.windup, 3),
      ...ordem(hermit, ERMITA.slash, 3),
      ...ordem(hermit, ERMITA.leap, 2),
      ...ordem(hermit, ERMITA.land, 2),
      ...ordem(hermit, ERMITA.wave, 2),
      ...ordem(hermit, ERMITA.roar, 2),
      ...volta(hermit, ERMITA.sleep, 4),
      ...ordem(hermit, ERMITA.wake, 2),
      ...volta(hermit, ERMITA.roll, 8),
      ...ordem(hermit, ERMITA.stun, 2),
      ...ordem(hermit, ERMITA.toll, 2),
    ],
  },
};
