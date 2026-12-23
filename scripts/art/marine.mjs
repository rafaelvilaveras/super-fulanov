// Armas do cheat MARINE (o fuzileiro com a armadura azul do Bastião): arsenal gótico-militar de ficção, com nomes, desenhos
// e emblemas próprios. Tudo é grande e pesado: carcaça de cerâmica azul com a tinta lascada nas quinas, freios de boca
// largos, carregadores enormes, latão envelhecido, couro, caveiras, selos de cera com pergaminho e faixas de perigo.
// Níveis: Mk I = de linha; Mk II = de veterano (mira, mais munição, selo); Mk III = relíquia (cerâmica escura, ouro e luz).
// Medidas em px com a origem no cabo: x ao longo do cano, y para baixo, z para quem olha.
import { mat, mixLab } from './develop.mjs';
import { noise3, rotM } from './sculpt.mjs';

const INK = 0x0c0b10;
const SHADE = 0x24262e;
const BRASS = 0xe2b455;
const BONE = 0xeadfbc;
const RED = 0xb02a26;
const PLASMA = 0x7fdcff;
const WHITE = 0xeafaff;
const EMBER = 0xff9a3a;
const FLAME = 0xffe08a;
const LENS = 0xff5a44;
const TOXIC = 0xa8f05a;
const LIGHTS = new Set([PLASMA, WHITE, EMBER, FLAME, LENS, TOXIC]);

/** Bancada de armeiro: as peças de que as armas são feitas. `t` = nível (0 a 2) */
function smith(m, t) {
  let count = 0;
  /** Cada chapa fica um tico na frente da anterior */
  const lift = () => count++ * 0.02;
  const local = m.local();
  /** Tinta lascada: o aço aparece nas quinas e em arranhões */
  const chipped = (p, n) => {
    const [x, y] = local(p);
    const q = noise3(x * 0.6 + 40, y * 0.8 + 40, 7);
    return (n[2] < 0.7 && q > 0.5) || q > 0.84 ? 'lascado' : null;
  };
  /** Faixas de perigo, na diagonal */
  const hazard = (p) => {
    const [x, y] = local(p);
    return (((x + y) % 4) + 4) % 4 < 2 ? 'preto' : null;
  };
  /** Aço queimado pelo calor: azul, roxo e palha perto da boca (`x1`) */
  const scorched = (x1) => (p) => {
    const d = x1 - local(p)[0];
    return d < 1.4 ? 'cinza' : d < 3 ? 'palha' : d < 4.6 ? 'roxo' : null;
  };
  const skin = (mt) => (mt === 'casco' ? { paint: chipped } : mt === 'perigo' ? { paint: hazard } : {});
  const k = {
    t,
    scorched,
    plate: (mt, pts, h = 1.7, r = 0.4, z = 0) => m.part(mt, skin(mt), (g) => g.pol(pts, h, r, z + lift())),
    /** Bloco de quinas chanfradas */
    block(mt, x0, x1, y0, y1, h = 1.7, cut = 0.7, z = 0) {
      const c = Math.min(cut, (x1 - x0) / 2.2, (y1 - y0) / 2.2);
      k.plate(mt, [[x0 + c, y0], [x1 - c, y0], [x1, y0 + c], [x1, y1 - c], [x1 - c, y1], [x0 + c, y1], [x0, y1 - c], [x0, y0 + c]], h, 0.3, z);
    },
    tube: (mt, x0, x1, y, r, { e = 0.3, z = 0, paint } = {}) => m.part(mt, paint ? { paint } : skin(mt), (g) => g.cyl([x0, y, z], [x1, y, z], r, e)),
    cone: (mt, x0, x1, y, r0, r1, z = 0) => m.part(mt, {}, (g) => g.cone([x0, y, z], [x1, y, z], r0, r1)),
    /** Vareta por uma lista de pontos: cabos, mangueiras, bandoleiras */
    hose: (mt, pts, r, z = 0) => m.part(mt, { k: 0.4 }, (g) => pts.slice(1).forEach((p, i) => g.cone([...pts[i], z], [...p, z], r))),
    ball: (mt, x, y, r, z = 0) => m.part(mt, {}, (g) => g.ball([x, y, z], r)),
    /** Anel em volta do cano */
    hoop: (mt, x, y, r, e = 0.5, z = 0) => m.part(mt, {}, (g) => g.ring([x, y, z], [1, 0, 0], r, e)),
    dot: (x, y, c, w = 1, h = 1) => m.spot([x, y, 6], c, { w, h, bias: 7, glow: LIGHTS.has(c) }),
    dots(x, y, n, step, c, w = 1, h = 1) {
      for (let i = 0; i < n; i++) k.dot(x + i * step, y, c, w, h);
    },
    /** Punho de couro com o guarda-mato largo, para a manopla */
    grip(x = 0, tall = 5.8) {
      k.plate('couro', [[x - 1.7, -0.8], [x + 1.9, -0.8], [x + 1.1, tall], [x - 2.7, tall - 0.3], [x - 2.2, 1.6]], 1.3, 0.5);
      k.block('latao', x - 2.9, x + 1.3, tall - 0.6, tall + 0.5, 1.4, 0.3);
      k.hose('ferro', [[x + 1.4, 3], [x + 4.6, 2.8], [x + 5, 0]], 0.5);
      k.dot(x + 2.7, 1.1, INK, 1, 2);
    },
    /** Freio de boca: tambor de aço com aberturas dos lados e aro na frente */
    brake(x, y, r, long = 4, ring = 'latao') {
      k.tube('aco', x, x + long, y, r);
      k.hoop(ring, x + 0.2, y, r, 0.45);
      for (let q = x + 1.4; q < x + long - 0.8; q += 1.7) k.dot(q, y - r * 0.45, INK, 1, Math.max(2, Math.round(r)));
      k.dot(x + long - 0.3, y - 1, INK, 1, 2);
    },
    /** Caveira de osso (ou de ouro) pregada na carcaça, de 5 x 5 px; `wings` = asas abertas dos lados */
    skull(x, y, z, mt = 'osso', wings = false) {
      if (wings)
        for (const s of [-1, 1]) k.plate(mt === 'ouro' ? 'ouro' : 'latao', [[2.4, -2], [7.4, -2.2], [6.4, -0.9], [5.6, -0.7], [4.8, 0.4], [3.8, 0.5], [2.4, 1.2]].map(([a, b]) => [x + s * a, y + b]), 0.5, 0.15, z);
      const eyes = (p) => {
        const [u, v] = local(p);
        const [a, b] = [Math.abs(u - x), v - y];
        return a > 0.45 && a < 1.55 && b > -0.6 && b < 0.55 ? 'preto' : null;
      };
      const bone = [[-1.5, -2.5], [1.5, -2.5], [2.5, -1.5], [2.5, 0.6], [1.5, 1.4], [1.5, 2.5], [-1.5, 2.5], [-1.5, 1.4], [-2.5, 0.6], [-2.5, -1.5]];
      m.part(mt, { paint: eyes }, (g) => g.pol(bone.map(([a, b]) => [x + a, y + b]), 0.6, 0.35, z + 0.3 + lift()));
    },
    /** Selo de cera com a tira de pergaminho escrita */
    seal(x, y, long = 5) {
      k.plate('pergaminho', [[x - 1, y], [x + 1, y], [x + 0.8, y + long], [x - 1.4, y + long - 0.6]], 0.4, 0.1, 2.6);
      for (let q = 2; q < long - 0.5; q += 1.6) k.dot(x - 0.6, y + q, 0x6a5638);
      k.ball('cera', x, y, [1.5, 1.4, 0.9], 2.8);
    },
    /** Janela de ejeção com o cartucho à vista */
    port(x, y, w = 4) {
      k.dot(x, y, INK, w, 2);
      k.dot(x + 1, y + 1, BRASS, 2, 1);
    },
    /** Mira de caixa com a lente acesa */
    sight(x, y, c = LENS) {
      k.block('ferro', x + 0.8, x + 4.2, y - 1.2, y + 0.4, 0.9, 0.2);
      k.block('ferro', x, x + 5.4, y - 4, y - 1, 1.5, 0.6);
      k.dot(x + 4.8, y - 3.2, c, 1, 2);
      k.dot(x + 1.4, y - 3, SHADE, 2, 1);
    },
    /** Luneta comprida, com a objetiva larga */
    scope(x0, x1, y, c = LENS) {
      for (const x of [x0 + 2.4, x1 - 3.6]) k.block('ferro', x, x + 1.4, y + 0.6, y + 2.8, 0.9, 0.2);
      k.tube('ferro', x0 + 1, x1 - 2, y, 1.35);
      k.tube('aco', x1 - 2.6, x1, y, 2.05);
      k.tube('latao', x0, x0 + 1.6, y, 1.7);
      k.dot(x1 - 0.4, y - 1, c, 1, 2);
    },
    /** Carregador em foice, com as nervuras e a base de latão */
    sickle(x, y, long) {
      const at = (q) => [x + (q / long) ** 1.7 * long * 0.44, y + q];
      const side = (dx) => [0, 0.33, 0.66, 1].map((q) => [at(q * long)[0] + dx, at(q * long)[1]]);
      k.plate('chumbo', [...side(-2.5), ...side(2.5).reverse()], 1.6, 0.5);
      const [bx, by] = at(long);
      k.block('latao', bx - 3, bx + 3, by - 0.8, by + 0.8, 1.8, 0.3);
      for (const q of [0.34, 0.6]) k.dot(at(q * long)[0] - 1.6, at(q * long)[1], SHADE, 4, 1);
    },
    /** Tambor de munição visto de lado */
    drum(x, y, r) {
      m.part('chumbo', {}, (g) => g.cyl([x, y, -1.6], [x, y, 2], r, 0.6));
      m.part('latao', {}, (g) => g.ring([x, y, 2], [0, 0, 1], r * 0.72, 0.4));
      k.ball('aco', x, y, [1, 1, 0.8], 2.1);
      for (let a = 0; a < 6; a++) k.dot(x - 0.5 + Math.cos(a * 1.05) * r * 0.45, y - 0.5 + Math.sin(a * 1.05) * r * 0.45, INK);
    },
    /** Filete de ouro na carcaça (o arabesco das relíquias) */
    filigree(x0, x1, y) {
      for (let x = x0, i = 0; x <= x1; x++, i++) k.dot(x, y + (i % 4 === 1 ? -1 : 0), BRASS);
    },
    /** Fendas acesas */
    vents(x, y, n, step, c = PLASMA, h = 2) {
      for (let i = 0; i < n; i++) {
        k.dot(x + i * step, y, c, 1, h);
        k.dot(x + i * step, y, WHITE);
      }
    },
  };
  return k;
}

const ARSENAL = {
  // Pistola de cano grosso e carregador na frente do gatilho; a relíquia tem dois canos
  pistol: {
    forend: [2, 2],
    build(k, t) {
      k.grip(0, 5.6);
      k.plate('ferro', [[5.2, -1], [8.6, -1], [9.4, 4.4 + t], [6, 5 + t]], 1.2, 0.3);
      k.block('latao', 5.6, 9.8, 4 + t, 5.2 + t, 1.4, 0.3);
      k.tube('ferro', 9, 14, -4.4, 1.7);
      k.brake(12, -4.4, 2.3, 4);
      if (t >= 2) {
        k.tube('ferro', 9, 13, -1.4, 1.2);
        k.brake(12, -1.2, 1.5, 3.4);
      }
      k.plate('casco', [[-4.6, -7], [8.6, -7], [10, -5.8], [10, -1.4], [8.4, -0.4], [-3, -0.4], [-5, -2.4]], 2.2, 0.5);
      k.block('ferro', -3.6, 8.6, -8, -6.8, 1.2, 0.3);
      k.block('latao', -2.6, 8.8, -1.6, -0.6, 2.25, 0.2);
      k.port(3.6, -5.6);
      k.skull(-0.5, -3.7, 2.2, t >= 2 ? 'ouro' : 'osso');
      if (t >= 1) k.sight(-2, -7.6);
      if (t === 1) k.seal(7.6, -3.2, 4);
      if (t >= 2) k.vents(4, -3.2, 3, 2, PLASMA, 1);
    },
  },
  // O fuzil de projéteis: carcaça de tijolo, alça em cima, carregador em foice e freio de boca de três aberturas
  mg: {
    forend: [11, -0.3],
    build(k, t) {
      k.grip(-0.8, 5.8);
      if (t < 1) k.sickle(7.2, -0.4, 9);
      else k.drum(7.6, 3.8, t >= 2 ? 5.4 : 4.6);
      // Coronha curta, com a soleira de ferro
      k.plate('ferro', [[-10.6, -7], [-9, -7.6], [-9, 1.8], [-10.6, 1.4]], 2, 0.4);
      k.plate('casco', [[-9.2, -7.4], [-3, -8], [-3, 0], [-6, 0.6], [-7.6, 1.6], [-9.2, 1.6]], 2, 0.5);
      k.tube('ferro', 10, 19, -5, 1.8);
      k.brake(17.2, -5, 2.9, 5.4);
      k.block('ferro', 10, 15.6, -2.4, 0.8, 1.8, 0.7);
      k.block('casco', 10, 16.6, -8.4, -1.6, 2.2, 0.9);
      k.plate('casco', [[-3.8, -9.6], [9.4, -9.6], [10.8, -8.2], [10.8, -0.8], [9.4, 0.4], [-2.8, 0.4], [-4.2, -1.2]], 2.7, 0.6);
      // Massa e alça de mira num trilho grosso
      k.block('ferro', -3, 9.6, -10.6, -9.2, 1.6, 0.3);
      if (t < 1) for (const x of [-2.6, 7.6]) k.block('ferro', x, x + 2, -12.4, -10.2, 1.1, 0.3);
      k.block('latao', -3, 9.8, -1.1, 0.2, 2.75, 0.2);
      k.port(4.8, -8, 5);
      k.dots(11.8, -6.6, 2, 2.2, INK, 1, 3);
      k.skull(2.5, -4.6, 2.7, t >= 2 ? 'ouro' : 'osso', true);
      k.dots(-7.6, -5, 1, 1, SHADE, 3, 1);
      k.dots(-7.6, -3, 1, 1, SHADE, 3, 1);
      if (t >= 1) {
        k.scope(-3.6, 10, -13);
        k.seal(14.2, -3.4, 5.6);
      }
      if (t >= 2) {
        // Baioneta e fendas acesas
        k.plate('aco', [[15.4, 0.4], [24.4, 1], [15.8, 2.8]], 0.7, 0.2);
        k.block('ferro', 14, 16.4, -0.4, 3, 1.3, 0.3);
        k.vents(11.8, -6.6, 2, 2.2, PLASMA, 3);
        k.filigree(-8, -4, -6.2);
      }
    },
  },
  // Escopeta de combate: cano sob uma chapa furada, bomba de couro e munição em caixa ou tambor
  shotgun: {
    forend: [12.6, 1.6],
    build(k, t) {
      k.grip(-0.6, 5.6);
      k.plate('casco', [[-12.6, -3.8], [-4, -6.4], [-3, -0.6], [-7, 0.6], [-11.6, 3.4], [-12.6, 3.2]], 1.6, 0.6);
      k.plate('couro', [[-13.8, -4], [-12.4, -4.2], [-12.4, 3.6], [-13.8, 3.4]], 1.7, 0.4);
      if (t < 1) {
        k.plate('ferro', [[4, -0.6], [8, -0.6], [8.6, 5], [4.6, 5.4]], 1.4, 0.3);
        k.block('latao', 4.2, 9, 4.6, 5.8, 1.6, 0.3);
      } else k.drum(6.4, 3.4, 4.2);
      k.tube('aco', 6, 23, -2.6, 1.6);
      k.tube('latao', 22, 23.6, -2.6, 1.95);
      k.block('ferro', 7, 21, -7.4, -4, 1.7, 0.7);
      k.dots(8.6, -6.4, 6, 2, INK, 1, 2);
      k.block('couro', 10.4, 16.4, -2.4, 1.6, 2, 0.8);
      k.dots(11.4, -1.6, 3, 1.6, 0x2a1712, 1, 3);
      k.plate('casco', [[-4, -7.6], [6.8, -7.6], [8, -6.4], [8, -1], [6.6, -0.2], [-3, -0.2], [-4.4, -1.6]], 2.4, 0.6);
      k.block('ferro', -2.6, 6.4, -8.6, -7.4, 1.1, 0.3);
      k.port(2.6, -6, 5);
      k.skull(-0.5, -4, 2.4, t >= 2 ? 'ouro' : 'osso');
      k.block('perigo', 2.6, 7.4, -2.6, -0.8, 2.5, 0.2);
      if (t >= 1) k.sight(-1.4, -8.2);
      if (t === 1) k.seal(-8, -2.6, 5);
      if (t >= 2) {
        // Sopro de dragão: brasa por trás dos furos e a boca alargada
        k.dots(8.6, -6.4, 6, 2, EMBER, 1, 2);
        k.cone('aco', 21, 25.4, -2.6, 1.6, 2.6);
        k.dot(26.4, -3.6, FLAME, 1, 2);
        k.filigree(-10, -5, -3.4);
      }
    },
  },
  // Dois canos de boca larga e a cartucheira na lateral; a relíquia termina numa cabeça de leão
  dshotgun: {
    forend: [9, 2.3],
    build(k, t) {
      k.grip(-0.8, 5.8);
      k.plate('couro', [[-12.4, -3], [-5, -5.4], [-3.4, -4.6], [-3.4, -0.4], [-7, 0.8], [-11.6, 4], [-12.4, 3.8]], 1.6, 0.7);
      k.plate('latao', [[-13.8, -3.2], [-12.2, -3.6], [-12.2, 4.2], [-13.8, 4]], 1.8, 0.4);
      k.tube('aco', 4, 20, -6, 2.2);
      k.tube('aco', 4, 20, -1.6, 2.2);
      for (const x of t >= 1 ? [9.4, 14, 18.6] : [9.4, 18.6]) k.block('latao', x, x + 1.6, -8.6, 1, 2.5, 0.5);
      k.block('couro', 6.8, 13.6, -0.4, 2.4, 2.1, 0.8);
      k.plate('casco', [[-4.4, -5.6], [-2.4, -8.4], [5.6, -8.6], [7.2, -7.2], [7.2, -0.6], [5.6, 0.6], [-2, 0.6], [-4.4, -1.4]], 2.7, 0.6);
      // Cães armados e cartuchos vermelhos presos na lateral
      k.hose('aco', [[-3.2, -7.6], [-4.8, -9.8]], 0.7);
      for (let i = 0; i < (t >= 1 ? 5 : 4); i++) {
        k.dot(-1.6 + i * 1.8, -5.6, RED, 1, 3);
        k.dot(-1.6 + i * 1.8, -2.6, BRASS);
      }
      k.block('ferro', -2.6, 6.4, -7.4, -6.4, 2.75, 0.2);
      if (t < 2) for (const y of [-6.6, -2.2]) k.dot(20, y, INK, 1, 2);
      if (t >= 1) k.seal(-8.4, -2.2, 6);
      if (t >= 2) {
        // Cabeça de leão mordendo os canos: a juba, o focinho e a boca aberta com as presas
        k.plate('juba', [[20, -11], [16.4, -11.4], [17, -9.2], [13.8, -9], [15.4, -6.6], [12.8, -5], [15.2, -3.4], [13.4, -1], [16, -0.6], [15.4, 2], [18, 1.6], [20, 3], [21, 1]], 2.8, 0.5);
        k.plate('ouro', [[18, -9.8], [21.4, -10], [23, -8.4], [25.6, -7.4], [26, -5.4], [21.6, -5], [21, -2.6], [25, -1.6], [24, 1], [20, 1.6], [18, -0.6], [17, -4.6]], 3.2, 0.6);
        k.dot(21, -8.2, LENS);
        k.dot(20, -9.2, 0x6a4614, 3, 1);
        k.dot(25, -7.4, 0x6a4614);
        k.dot(22, -5, INK, 3, 3);
        k.dot(24, -5, BONE);
        k.dot(23, -2.6, BONE);
        k.filigree(-1, 5, -1.4);
      }
    },
  },
  // Lança-granadas de tambor: as ogivas de latão aparecem na frente do cilindro
  grenade: {
    forend: [12.6, 1.6],
    build(k, t) {
      k.grip(-1.6, 5.6);
      k.plate('casco', [[-12.6, -4.8], [-5, -6.8], [-4, -0.6], [-7.6, 0.6], [-11.8, 3.4], [-12.6, 3.2]], 1.7, 0.6);
      k.plate('couro', [[-13.9, -5], [-12.4, -5.2], [-12.4, 3.6], [-13.9, 3.4]], 1.8, 0.4);
      k.plate('perigo', [[-7.4, -6.3], [-4, -7], [-4, 0.4], [-7.4, 0.6]], 1.9, 0.3);
      // Tambor de aço com as câmaras cavadas e as ogivas aparecendo na frente
      const r = t >= 1 ? 5.6 : 5;
      const warhead = t >= 2 ? 'brilho' : 'cera';
      for (const [y, z] of [[-2.6 - r * 0.66, 2.6], [-2.6, r - 1], [-2.6 + r * 0.66, 2.6]]) k.cone(warhead, 9, 11.6, y, 1.5, 0.7, z);
      k.tube('tambor', 1.4, 9.4, -2.6, r, { e: 0.8 });
      k.hoop('latao', 2, -2.6, r, 0.5);
      k.hoop('latao', 8.8, -2.6, r, 0.5);
      for (const y of [-5.2, -2.2, 0.6]) k.dot(3.4, y, INK, 4, 1);
      k.tube('chumbo', 10, 19, -5.6, 2.7);
      k.dots(12.8, -7, 3, 1.8, INK, 1, 2);
      k.tube('aco', 17.4, 20.8, -5.6, 3.6);
      k.hoop('latao', 17.6, -5.6, 3.5, 0.45);
      k.dot(20.6, -7.4, INK, 1, 4);
      k.block('ferro', 9.4, 15, -2.4, -0.6, 1.4, 0.4);
      k.block('couro', 11, 14.4, -0.8, 4.2, 1.4, 0.7);
      k.plate('casco', [[-4.6, -9.4], [9.8, -10], [11.4, -8.8], [11.4, -7.4], [1.8, -7.2], [1.2, 0.6], [-3.4, 0.6], [-5, -1.6]], 2.4, 0.5);
      k.skull(-1.5, -4, 2.4, t >= 2 ? 'ouro' : 'osso');
      k.dots(3, -9, 3, 2.4, SHADE);
      if (t >= 1) k.sight(1, -9.8, TOXIC);
      if (t === 1) k.seal(-9.4, -3, 5);
      if (t >= 2) {
        k.dots(12.8, -7, 3, 1.8, PLASMA, 1, 2);
        for (const y of [-5.2, -2.2, 0.6]) k.dot(3.4, y, PLASMA, 4, 1);
        k.filigree(-11, -8, -3.8);
        k.hoop('ouro', 19.6, -5.6, 3.6, 0.6);
      }
    },
  },
  // Lança-mísseis de ombro: o míssil aparece na boca, com a exaustão alargada atrás e o visor do lado
  rocket: {
    forend: [9, 2.3],
    build(k, t) {
      k.grip(0, 5.8);
      k.plate('couro', [[7, -2], [10.4, -2], [10, 4.4], [7.4, 4.4]], 1.3, 0.5);
      k.tube('ferro', -18.6, -14.6, -7, 3.3);
      k.tube('ferro', -20.4, -18, -7, 4.4, { e: 0.8 });
      k.dot(-20.4, -8.6, INK, 1, 4);
      const twin = t >= 2;
      if (twin) {
        k.tube('casco', -12, 16, -13, 2.6);
        k.tube('ferro', 14.6, 18, -13, 3);
        k.cone('brilho', 18, 21.6, -13, 2, 0.6);
      }
      k.tube('casco', -15, 18, -7, 3.6);
      k.tube('perigo', -14, -10.4, -7, 3.75);
      k.tube('ferro', 17, 21, -7, 4.3);
      k.hoop('latao', 17.2, -7, 4.2, 0.5);
      k.cone(twin ? 'brilho' : 'cera', 20.6, 25, -7, 2.8, 0.7);
      k.hoop('latao', 21, -7, 2.7, 0.45);
      for (const x of [-6.4, 11]) k.block('ferro', x, x + 1.8, -10.9, -3.1, 3.8, 0.4);
      k.block('ferro', -5, 11.4, -4, -2.4, 1.6, 0.4);
      k.skull(1.5, -7, 3.4, twin ? 'ouro' : 'osso', true);
      k.dots(13.4, -8.6, 2, 1.8, INK, 1, 3);
      // Visor
      if (!twin) {
        k.block('ferro', 3.4, 5, -12.4, -10.2, 1, 0.2);
        k.block('ferro', 1.4, 8.6, -15, -12, 1.8, 0.6);
        k.dot(8, -14.4, t ? TOXIC : LENS, 1, 2);
        k.dot(2.6, -14, SHADE, 3, 1);
      }
      if (t === 1) {
        // Pente de mísseis em cima do tubo, apontados para a frente
        for (const y of [-14, -11.6]) k.cone('cera', -3.4, -0.4, y, 1.2, 0.5, 1);
        k.block('casco', -13, -3.4, -15.4, -10.4, 2.4, 0.6);
        k.block('latao', -4.4, -3, -15.6, -10.4, 2.5, 0.2);
        k.dots(-11.4, -13.6, 3, 2, INK, 1, 2);
        k.seal(13.6, -5.4, 6);
      }
      if (twin) {
        k.filigree(-9, 13, -13.4);
        k.block('latao', 0, 2, -11.6, -9.8, 2.6, 0.3);
        k.block('latao', 10, 12, -11.6, -9.8, 2.6, 0.3);
      }
    },
  },
  // Fuzil de arco: válvulas de vidro em cima, bobinas de cobre no cano e garras na boca
  lightning: {
    forend: [5, -0.8],
    build(k, t) {
      k.grip(-0.8, 5.8);
      k.plate('casco', [[-11, -5.4], [-4, -6.6], [-3, -0.6], [-7, 0.4], [-10.4, 2.6], [-11, 2.4]], 1.7, 0.6);
      k.plate('ferro', [[-12.2, -5.6], [-10.8, -5.8], [-10.8, 2.8], [-12.2, 2.6]], 1.8, 0.4);
      k.tube('brilho', 5, 16, -4, 1.3);
      for (let x = 7; x < 15.4; x += 2.1) k.hoop('cobre', x, -4, 2.5, 0.72);
      k.block('ferro', 5, 15.6, -1.4, 0.2, 1.2, 0.4);
      k.tube('ferro', 14.8, 17, -4, 2.6);
      const claw = 3.4 + t * 0.5;
      for (const s of t >= 2 ? [-1, 0, 1] : [-1, 1]) k.hose('aco', [[16.4, -4 + s * 2], [19.4, -4 + s * claw], [22.6 + t, -4 + s * (claw - 1.7)]], 0.75, s ? 0 : -1.6);
      k.ball('brilho', 18.6, -4, 1.3 + t * 0.25);
      k.plate('casco', [[-3.8, -7.8], [4.8, -7.8], [6.4, -6.4], [6.4, -1], [5, -0.2], [-2.6, -0.2], [-4.2, -1.6]], 2.4, 0.6);
      // Válvulas acesas com base de latão
      for (let i = 0; i <= Math.min(2, t + 1); i++) {
        const x = -2 + i * 3;
        k.block('latao', x - 1.2, x + 1.2, -9, -7.6, 1.3, 0.3);
        k.plate('brilho', [[x - 0.9, -9], [x + 0.9, -9], [x + 0.9, -11.4], [x, -12.4], [x - 0.9, -11.4]], 0.9, 0.4);
      }
      k.hose('cobre', [[-9, -5.6], [-6, -8.6], [-3.4, -8]], 0.6);
      k.hose('cobre', [[-6, 0], [2, 1.4], [6.4, 0]], 0.6);
      k.block('latao', -2.8, 5.6, -1.5, -0.5, 2.5, 0.2);
      k.skull(1.5, -3.8, 2.4, t >= 2 ? 'ouro' : 'osso');
      k.dots(-9, -3.6, 3, 1.8, SHADE, 1, 3);
      if (t === 1) k.seal(-7, -2.4, 5);
      if (t >= 1) k.dots(20, -4 - claw + 1.4, 2, 2, PLASMA);
      if (t >= 2) {
        k.dots(20, -4 + claw - 1.6, 2, 2, PLASMA);
        k.dot(21.6, -4.6, WHITE, 2, 1);
        k.filigree(-9, -4, -5);
      }
    },
  },
  // Fuzil de agulha: cano sem fim, luneta de três lentes, apoio de rosto e o frasco do veneno
  rail: {
    forend: [11, -0.3],
    build(k, t) {
      k.grip(-1, 5.8);
      k.plate('casco', [[-13, -4.6], [-4, -5.8], [-3.4, -0.8], [-7, 0], [-12.4, 3.4], [-13, 3.2]], 1.5, 0.6);
      k.plate('couro', [[-12.4, -6.2], [-6, -6.8], [-5.4, -5], [-12.4, -4.2]], 1.5, 0.5);
      k.plate('ferro', [[-14.2, -5], [-12.8, -5.2], [-12.8, 3.6], [-14.2, 3.4]], 1.6, 0.4);
      k.tube('ferro', 8, 29, -3.8, 1.15);
      k.tube(t >= 2 ? 'casco' : 'ferro', 8, 18, -3.8, 1.9);
      k.dots(9.6, -4.6, 5, 1.8, INK, 1, 2);
      k.brake(26.8, -3.8, 1.8, 4.2);
      k.block('casco', 8, 15.4, -3, 0.2, 1.6, 0.6);
      k.plate('casco', [[-4, -6.6], [7.6, -6.6], [9, -5.4], [9, -0.8], [7.6, -0.2], [-3, -0.2], [-4.4, -1.6]], 2.1, 0.5);
      k.plate('ferro', [[3.4, -0.4], [6.4, -0.4], [6.8, 3.4], [4, 3.6]], 1.1, 0.3);
      k.block('latao', -2.6, 8, -1.4, -0.5, 2.2, 0.2);
      // Frasco do veneno
      k.tube('latao', -1.6, 5, -4.4, 1.3, { z: 1.6 });
      k.tube('veneno', -0.4, 3.8, -4.4, 1.1, { z: 2 });
      k.scope(-4, t >= 1 ? 11 : 8.4, -9.4);
      if (t >= 1) {
        k.tube('aco', 2.4, 4.4, -9.4, 1.9);
        k.block('ferro', 2.6, 4.2, -12.2, -10.6, 1, 0.3);
        k.dot(3.4, -11.2, TOXIC);
        // Bipé recolhido
        k.hose('aco', [[17.4, -1.6], [24.6, 0.6]], 0.55);
        k.hose('ferro', [[17, -1], [23.6, 2]], 0.55);
        k.block('ferro', 16, 18.4, -2.6, -0.4, 1.4, 0.3);
      }
      if (t === 1) k.seal(12, -1.8, 5.4);
      if (t >= 2) {
        for (let x = 19.6; x < 26; x += 2.2) k.hoop('ouro', x, -3.8, 1.5, 0.45);
        k.vents(9.6, -4.6, 5, 1.8, TOXIC);
        k.filigree(-11, -6, -3.4);
      }
    },
  },
  // Fuzil de plasma: bobinas acesas no alto da carcaça, aletas e a boca com capuz
  plasma: {
    forend: [8.8, 0.8],
    build(k, t) {
      k.grip(-0.8, 5.8);
      // Garrafas de hidrogênio atrás, no lugar da coronha
      for (const y of [-6.2, -2]) k.tube('chumbo', -11.4, -3, y, 2);
      k.block('casco', -9.4, -5, -8.6, 0.4, 2.3, 0.6);
      // Câmara de contenção e a boca com capuz
      k.cone('ferro', 8, 14, -4, 3.6, 2.6);
      for (let x = 9; x < 14; x += 1.9) k.hoop('aco', x, -4, 3.5 - (x - 9) * 0.16, 0.5);
      k.tube('ferro', 13.6, 19, -4, 2.6);
      k.dots(14.4, -5.4, 2, 1.6, PLASMA, 1, 3);
      k.tube('aco', 17.4, 21.4, -4, 3.7);
      k.hoop('latao', 17.6, -4, 3.6, 0.45);
      k.dot(21.2, -6, PLASMA, 1, 4);
      k.dot(21.2, -5, WHITE, 1, 2);
      k.block('ferro', 6, 13, -0.8, 1, 1.5, 0.5);
      k.plate('casco', [[-4.4, -6.2], [-3, -8], [7.6, -8], [9, -6.6], [9, -1], [7.4, 0.2], [-2.8, 0.2], [-4.4, -1.4]], 2.7, 0.6);
      // Serpentina: um tubo de luz abraçado por anéis de ferro, entre dois mancais
      const [x0, x1, r] = [-3.6 - t * 0.6, 8 + t, 2.2 + t * 0.35];
      const y = -8.4 - r;
      k.block('ferro', x0 - 0.4, x1 + 0.4, -9, -7.6, 2.1, 0.3);
      k.tube('plasma', x0, x1, y, r);
      for (let x = x0 + 2.2; x < x1 - 1; x += 2.2) k.hoop('ferro', x, y, r + 0.1, 0.55);
      for (const x of [x0, x1]) k.block('chumbo', x - 0.9, x + 0.9, y - r - 0.6, -7.6, 2.4, 0.4);
      k.hose('cobre', [[-8, 0.2], [-3, 2.2], [2, 1.8], [6, 0.6]], 0.6);
      k.block('latao', -3, 8, -1.2, -0.1, 2.75, 0.2);
      k.skull(1.5, -3.7, 2.7, t >= 2 ? 'ouro' : 'osso');
      k.dot(5.4, -5.6, PLASMA, 2, 1);
      if (t === 1) k.seal(6.6, -3.4, 5);
      if (t >= 2) {
        k.hoop('ouro', 20, -4, 3.7, 0.6);
        k.filigree(-3, 6, -6.8);
        k.vents(-10.8, -7, 1, 1, PLASMA, 2);
        k.vents(-10.8, -2.8, 1, 1, PLASMA, 2);
      }
    },
  },
  // Fuzil térmico: curto e gordo, com a manga perfurada em brasa, a boca queimada e o tanque de combustível embaixo
  disintegrator: {
    forend: [9, 2.3],
    build(k, t) {
      k.grip(-1, 5.8);
      const r = t >= 1 ? 2.5 : 2.2;
      k.tube('cera', 3.6, 13, 2, r);
      k.tube('latao', 4.8, 6, 2, r + 0.25);
      k.tube('latao', 10.6, 11.8, 2, r + 0.25);
      k.ball('latao', 13.2, 2, 1.2);
      const barrel = (y, rad, x1) => {
        k.tube('ferro', 7, x1, y, rad, { paint: k.scorched(x1) });
        for (let x = 9.4; x < x1 - 4; x += 2) for (const s of [-1, 1]) k.dot(x + (s > 0 ? 1 : 0), y + s * rad * 0.42 - 0.5, EMBER);
        k.hoop('ferro', x1 - 0.4, y, rad, 0.6);
        k.dot(x1 - 0.2, y - rad * 0.55, EMBER, 1, Math.max(3, Math.round(rad * 1.2)));
        k.dot(x1 - 0.2, y - 0.5, FLAME, 1, 2);
      };
      if (t >= 2) {
        barrel(-7.4, 2.6, 19.4);
        barrel(-2.4, 2.6, 19.4);
      } else barrel(-4.2, 3.4, 18.4);
      k.plate('casco', [[-9.4, -6.4], [-3, -8.8], [6.6, -8.8], [8.4, -7.2], [8.4, -0.6], [6.8, 0.6], [-3, 0.6], [-6, 0], [-9.4, 0.4]], 2.8, 0.6);
      k.plate('couro', [[-10.8, -6.6], [-9.2, -6.8], [-9.2, 0.8], [-10.8, 0.6]], 1.9, 0.4);
      k.block('perigo', 4, 7.6, -8, -0.2, 2.9, 0.4);
      k.block('ferro', -3, 5, -10.2, -8.6, 1.4, 0.4);
      k.dots(-1.8, -9.8, 3, 2, INK);
      k.hose('ferro', [[-3, 0.4], [0, 2], [3.6, 2]], 0.65);
      k.hose('cobre', [[13, 1], [15, -0.4], [14, -2]], 0.55);
      k.skull(0.5, -4, 2.8, t >= 2 ? 'ouro' : 'osso');
      // Manômetro
      k.ball('latao', -6.4, -3.6, [1.8, 1.8, 1], 2);
      k.dot(-7, -4.2, BONE, 2, 2);
      k.dot(-6, -4.2, RED);
      if (t >= 1) k.tube('cera', 3.6, 12, 5.4, 1.6);
      if (t === 1) k.seal(1.8, -2.4, 6);
      if (t >= 2) {
        k.filigree(-8, 2, -7);
        k.block('ouro', 12.4, 14, -10.4, 0.6, 2.9, 0.5);
      }
    },
  },
};

const metal = (c, o) => mat(c, { hard: true, bias: -0.3, gain: 1.35, span: 1.2, warm: 0.06, ...o });
export const MARINE_MATS = (t) => {
  const blue = t >= 2 ? mixLab(0x2c4c92, 0x0e1020, 0.4) : 0x2c4c92;
  return {
    casco: metal(blue, { spec: 0.32, gloss: 11, bias: -0.46 }),
    lascado: metal(mixLab(blue, 0xc8d2e0, 0.5), { spec: 0.4, gloss: 12, bias: -0.42 }),
    ferro: metal(0x3a3d48, { spec: 0.45, gloss: 14, bias: -0.42 }),
    chumbo: metal(0x5c626f, { spec: 0.4, gloss: 12, bias: -0.42 }),
    tambor: metal(0x737b88, { spec: 0.35, gloss: 12, bias: -0.2, gain: 0.95 }),
    aco: metal(0x7b8593, { spec: 0.6, gloss: 16, bias: -0.5 }),
    latao: metal(0xb5862f, { spec: 0.5, gloss: 13, warm: 0.2, bias: -0.42 }),
    ouro: metal(0xd9a53c, { spec: 0.6, gloss: 16, warm: 0.25, bias: -0.4 }),
    juba: metal(0x96601f, { spec: 0.4, gloss: 12, warm: 0.2, bias: -0.42 }),
    cobre: metal(0xb0653a, { spec: 0.5, gloss: 14, warm: 0.25, bias: -0.32 }),
    couro: mat(0x5a3626, { spec: 0.1, bias: -0.06, gain: 1.15, shadow: 0x180c0c }),
    osso: mat(0xc8b98f, { spec: 0.1, bias: -0.14, gain: 1.15 }),
    cera: mat(0xa32823, { spec: 0.5, gloss: 10, bias: -0.06, shadow: 0x2c0812 }),
    pergaminho: mat(0xc6b384, { bias: -0.1 }),
    perigo: metal(0xd9a21e, { spec: 0.2, bias: -0.26 }),
    preto: metal(0x1d1d22, { spec: 0.25 }),
    roxo: metal(0x5a4f8a, { spec: 0.5, gloss: 14, bias: -0.36 }),
    palha: metal(0xb27a38, { spec: 0.5, gloss: 14, bias: -0.42 }),
    cinza: metal(0x2a2628, { spec: 0.2 }),
    brilho: mat(PLASMA, { glow: true }),
    plasma: mat(0x38a8f0, { glow: true }),
    veneno: mat(TOXIC, { glow: true }),
  };
};
export const MARINE_IDS = Object.keys(ARSENAL);
export const MARINE_FOREND = Object.fromEntries(Object.entries(ARSENAL).map(([id, a]) => [id, a.forend]));

/** Põe a arma no modelo com o cabo em `pivot`, girada `ang` graus; t = nível (0 a 2); roll = quanto o topo vira para quem olha */
export function marineGun(m, id, t, pivot, ang = 0, roll = 14) {
  m.push(rotM(0, 0, ang), [pivot[0], pivot[1], pivot[2] ?? 0]);
  m.push(rotM(roll, 0, 0));
  ARSENAL[id].build(smith(m, t), t);
  m.pop();
  m.pop();
}
