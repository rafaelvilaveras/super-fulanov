// Fulanov do Ato 2: "Mergulhador autônomo", em volume. Patentes:
//   fulanov-b0 = neoprene azul-petróleo, máscara de vidro, regulador, cilindro amarelo, nadadeiras presas nas costas
//   fulanov-b1 = I: colete equilibrador laranja, ombreira laranja, joelheiras amarelas e faixa no capuz
//   fulanov-b2 = II: neoprene escuro, dois cilindros, ombreiras amarelas e lanterna na cabeça
//   fulanov-b3 = III: placas brancas de fundo do mar, capuz rígido e luzes âmbar
// Roupa no formato de figures.mjs; t = 0 (início) a 3 (patente III).
import { mat } from './develop.mjs';
import { cols } from './limbs.mjs';
import { V, noise3 } from './sculpt.mjs';
import { COMMON, sleeve } from './sleeve.mjs';

const n3 = (p, e, s = 0) => noise3(p[0] * e + s, p[1] * e + s * 0.7, p[2] * e);
const MATS = (t) => ({
  ...COMMON,
  neo: mat([0x2c6f78, 0x2c6f78, 0x31465c, 0x2e4a60][t], { spec: 0.22, gloss: 9, warm: 0.1 }),
  neo2: mat([0x1f4e58, 0x1f4e58, 0x233244, 0x223648][t], { spec: 0.2, gloss: 9 }),
  colete: mat(0xc04a26, { spec: 0.16, gloss: 9 }),
  colete2: mat(0x8c3420),
  tanque: mat(0xd8952a, { spec: 0.6, gloss: 14, warm: 0.3 }),
  tanque2: mat(0x3a4048, { spec: 0.6, gloss: 14 }),
  fita: mat(0xe0a828),
  borracha: mat(0x26282e, { spec: 0.35, gloss: 10 }),
  nadad: mat(0x3a3c42, { spec: 0.3, gloss: 10 }),
  vidro: mat(0x5ac8e8, { spec: 0.8, gloss: 10, bias: 0.1 }),
  placa: mat(0xc8ccd0, { spec: 0.3, gloss: 14, hard: true, warm: 0.08 }),
  placa2: mat(0x8c939c, { spec: 0.3, hard: true }),
  luz: mat(0xffd070, { glow: true }),
});

const NEO = { k: 1.6, bump: [0.14, 0.4], paint: (p) => (n3(p, 0.2, 3) > 0.68 ? 'neo2' : null) };

function body(m, R, t, bal) {
  const neo = NEO;
  for (const [l, perto] of [
    [R.far, false],
    [R.near, true],
  ]) {
    const pant = V.add(V.mix(l.knee, l.ankle, 0.36), V.mul(R.Fb, -0.6));
    m.part('neo', neo, (g) =>
      g
        .cone(l.hip, V.mix(l.hip, l.knee, 0.5), 3.1, 2.75)
        .cone(V.mix(l.hip, l.knee, 0.5), l.knee, 2.75, 1.95)
        .cone(l.knee, pant, 1.95, 2.15)
        .cone(pant, l.ankle, 2.15, 1.5),
    );
    const toe = V.add(l.ankle, V.mul(l.toe, 3.9));
    m.part('borracha', { k: 1 }, (g) =>
      g.cone(V.mix(l.knee, l.ankle, 0.76), l.ankle, 1.8, 1.7).cone(V.add(l.ankle, [-0.9, 0.4, 0]), V.add(toe, [0, 0.6, 0]), 1.5, 1.25),
    );
    m.part('fita', {}, (g) => g.ring(V.mix(l.knee, l.ankle, 0.74), V.sub(l.ankle, l.knee), 1.85, 0.35));
    const kf = V.add(l.knee, V.mul(R.Fb, 1.1));
    m.part(t >= 1 ? 'fita' : 'borracha', { k: 0.6 }, (g) => g.ball(kf, [1.45, 1.8, 1.9]));
    if (t >= 3)
      m.part('placa', { k: 0.5 }, (g) =>
        g
          .cone(V.add(V.mix(l.knee, l.ankle, 0.24), V.mul(R.Fb, 0.8)), V.add(V.mix(l.knee, l.ankle, 0.82), V.mul(R.Fb, 0.6)), 1.9, 1.5)
          .cone(
            V.add(V.mix(l.hip, l.knee, 0.22), V.add(V.mul(R.Fb, 0.7), V.mul(R.Nb, perto ? 0.8 : -0.8))),
            V.add(V.mix(l.hip, l.knee, 0.76), V.add(V.mul(R.Fb, 0.7), V.mul(R.Nb, perto ? 0.6 : -0.6))),
            2.8,
            2.2,
          ),
      );
    if (perto) {
      const c = V.add(V.mix(l.knee, l.ankle, 0.34), V.mul(R.Nb, 2));
      m.part('borracha', {}, (g) => g.box(c, [0.8, 2.6, 0.6], 0.4, [0, 0, -(l.t - l.k)]));
      m.part('fita', {}, (g) => g.box(V.add(c, [0, -2.8, 0.2]), [0.7, 0.8, 0.6], 0.3));
    } // faca de mergulho
  }
  m.push(cols(R.F, V.mul(R.U, -1), R.N), R.P);
  m.part('neo', neo, (g) =>
    g
      .ball([0, 0.2, 0], [3.4, 3, 4])
      .ball([0.1, -4.6, 0], [3.1, 3.9, 3.9])
      .ball([0.3, -8.8, 0], [3.7, 4.3, 4.6])
      .cone([0, -10.9, -4.2], [0, -10.9, 4.2], 2.2),
  );
  m.part('borracha', { k: 0.4 }, (g) => g.ball([0, -1, 0], [3.7, 0.95, 4.4]));
  m.part('metal', {}, (g) => g.box([3.8, -1, 0.6], [0.5, 0.9, 0.9], 0.2));
  for (const [x, z] of [
    [1.6, 3.9],
    [-1.4, 4.2],
  ])
    m.part('borracha', {}, (g) => g.box([x, -0.8, z], [1, 1.3, 0.8], 0.4)); // cinto de lastro
  if (t === 0) {
    m.part('fita', { k: 0.3 }, (g) =>
      g
        .cone([3.1, -10.6, 2.6], [3.7, -4.6, 2.8], 0.62)
        .cone([3.1, -10.6, -2.4], [3.7, -4.6, -2.2], 0.62)
        .cone([-2.4, -11.4, 2.8], [-2.8, -5, 3], 0.62),
    );
    m.part('borracha', {}, (g) => g.ring([0.2, -5, 0], [0, 1, 0], 4.2, 0.6));
  } else {
    m.part(
      t >= 3 ? 'placa' : 'colete',
      { k: 1.2, bump: [0.3, 0.35], paint: t >= 3 ? null : (p) => (n3(p, 0.26, 8) > 0.66 ? 'colete2' : null) },
      (g) => g.ball([0.5, -7.4, 0], [4.4, 4.7, 5.2]).cone([0.4, -11.6, 3.2], [3, -10.2, 3], 1.4).cone([0.4, -11.6, -3.2], [3, -10.2, -3], 1.4),
    );
    m.part('borracha', {}, (g) => g.cone([4.8, -10.4, 0.2], [5, -4.2, 0.2], 0.55).ring([0.4, -5.4, 0], [0, 1, 0], 4.7, 0.55));
    if (t < 3) for (const z of [-2.6, 2.8]) m.part('colete2', {}, (g) => g.box([4.4, -5.8, z], [0.9, 1.5, 1.2], 0.5));
    else {
      m.part('placa2', { k: 0.4 }, (g) => g.box([4.6, -7.4, 0], [0.8, 2.2, 2.6], 0.5));
      m.spot([5.6, -8.4, 0.6], 0xffe08a, { w: 2 });
      m.spot([5.6, -6.4, 0.6], 0xffb040);
    }
  }
  const tq = (z, c) => {
    m.part(c, {}, (g) => g.cyl([-5.8, -11.4, z], [-5.8, -2.4, z], 2.35, 1.4));
    m.part('metal', {}, (g) => g.cyl([-5.8, -13.2, z], [-5.8, -11.6, z], 0.8).cyl([-6.8, -12.6, z], [-4.6, -12.6, z], 0.5));
    m.part('borracha', {}, (g) => g.ring([-5.8, -9.4, z], [0, 1, 0], 2.4, 0.42).ring([-5.8, -4.6, z], [0, 1, 0], 2.4, 0.42));
  };
  if (t >= 2) {
    tq(-2.3, 'tanque');
    tq(2.4, 'tanque');
  } else tq(0.6, 'tanque');
  m.part('nadad', { k: 0.6 }, (g) => {
    for (const z of [1.6, 3]) g.cone([-6, -1.2, z], [-7, 3, z], 0.9, 1.4).cone([-7, 3, z], [-8.4 + Math.sin(bal) * 0.4, 7.4, z], 1.4, 2.1);
  });
  m.part('fita', {}, (g) => g.cone([-6.6, 1, 3.9], [-8.2, 7, 4.6], 0.45)); // nadadeiras presas atrás
  m.pop();
  m.part('borracha', { k: 0.4 }, (g) => {
    const a = V.add(R.head, [4, 2.4, 1]),
      b = V.add(R.shN, [2.6, 2.2, 1.6]),
      c = V.add(R.shN, [-3.4, -1, 0]);
    g.cone(a, b, 0.62).cone(b, c, 0.62);
  }); // mangueira
  m.push(cols(R.Fh, V.mul(R.Uh, -1), R.N), R.head);
  m.part(t >= 3 ? 'placa' : 'neo', { k: 0.8, bump: [0.12, 0.5], paint: t >= 3 ? null : neo.paint }, (g) =>
    g.cone([-0.3, 4.4, 0], [0, 1.4, 0], 2.1, 2.3).ball([-0.3, -0.6, 0], [3.9, 3.9, 3.6]).ball([1.4, 1.6, 0], [2.1, 1.8, 2.2]),
  );
  if (t === 1) m.part('fita', {}, (g) => g.cone([-3.8, -2, 0], [2.4, -4, 0], 1.1));
  if (t >= 3) m.part('placa2', {}, (g) => g.box([-0.4, -4.2, 0], [2.8, 0.6, 0.8], 0.4).ball([-0.6, 0.6, 3.2], [1.5, 1.6, 0.9]));
  m.part('borracha', { k: 0.4 }, (g) => g.box([3, -0.3, 0], [1.2, 1.7, 3], 0.8).ring([-0.4, -0.4, 0], [0, 1, 0.05], 3.9, 0.45));
  m.part('vidro', {}, (g) => g.box([3.8, -0.4, 0], [0.8, 1.15, 2.5], 0.6));
  m.spot([4.6, -1.2, 1.6], 0xe8fbff, { glow: false, w: 1 });
  m.part('metal', {}, (g) => g.ball([4.1, 2.3, 0.3], [1.3, 1.1, 1.4]));
  m.spot([5.2, 2.2, 0.8], 0xf0a028, { glow: false }); // máscara e regulador
  if (t >= 2) {
    m.part('metal', {}, (g) => g.cyl([0.2, -4, 2.2], [3, -3.8, 2.2], 0.95));
    m.spot([3.6, -3.9, 2.8], 0xfff2c0);
    m.spot([3.6, -3.1, 2.8], 0xffd070);
  }
  if (t >= 3) for (const z of [1.6, 2.6]) m.spot([2.6, 3.4, z], 0xffb040);
  m.pop();
}

export const diver = (t) => ({
  mats: MATS(t),
  body: (m, R, sway) => body(m, R, t, sway),
  ...sleeve({
    manga: 'neo',
    op: NEO,
    luva: 'borracha',
    ombro: [null, 'colete', 'fita', 'placa'][t],
    rO: t >= 3 ? 3.5 : 2.8,
    ante: t >= 3 ? 'placa' : null,
  }),
});
