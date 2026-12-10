// Itens e power-ups no estilo B, versão 1 "Relíquias de ferro" (escolha do usuário, 2026-12-06):
// frascos de sangue em relicários de ferro, greva com asas de osso, couraças rebitadas, orbes em gaiola de ferro.
// Cada item é um quadro só; a chave do objeto é a chave da textura no jogo (src/art/sprites.ts).
import { canvas, ramp } from './volume.mjs';

const MATS = {
  iron: ramp(0x4e535c, { spread: 1.1 }),
  steel: ramp(0x8a909a, { spread: 1.1 }),
  brass: ramp(0xa8884a, { sat: 0.7 }),
  gold: ramp(0xc09a40, { sat: 0.8 }),
  wood: ramp(0x6a4a30, { sat: 0.7 }),
  leather: ramp(0x5c3a26, { sat: 0.7 }),
  glass: ramp(0x9ab4bc, { sat: 0.45 }),
  blood: ramp(0x9a1420, { sat: 0.95 }),
  cloth: ramp(0x7a1a24, { sat: 0.8 }),
  bone: ramp(0xc4b494, { sat: 0.5 }),
  pale: ramp(0xb4b4b0, { sat: 0.2 }),
  // Orbes dos poderes do PvP (cores de POWERS em src/data/items.ts)
  quad: ramp(0x3a86e0, { sat: 0.9 }),
  haste: ramp(0xe0b050, { sat: 0.9 }),
  regen: ramp(0xc02838, { sat: 1 }),
  invis: ramp(0x9ab0c0, { sat: 0.4 }),
  shield: ramp(0x3aa868, { sat: 0.9 }),
  mega: ramp(0xb01828, { sat: 1 }),
};

const glyph = (c, pts, color) => pts.forEach(([x, y]) => c.dot(x, y, color));

/** Desenha num canvas w×h; `ox/oy` deslocam todas as coordenadas (para compor peças) */
function draw(w, h, paint) {
  const c = canvas(w, h);
  paint(c);
  return c.finish(MATS);
}
function shifted(c, ox, oy) {
  const p = ([x, y]) => [x + ox, y + oy];
  return {
    limb: (a, b, r, m) => c.limb(p(a), p(b), r, m),
    tube: (a, b, radii, m) => c.tube(p(a), p(b), radii, m),
    blob: (x, y, rx, ry, m) => c.blob(x + ox, y + oy, rx, ry, m),
    dot: (x, y, col) => c.dot(x + ox, y + oy, col),
    line: (a, b, col) => c.line(p(a), p(b), col),
  };
}

// ---------------------------------------------------------------- peças
const SHINE = 0xf0f4f4;

/** Frasco de +5 (rolha de madeira) */
function vial(c) {
  c.tube([12, 9], [12, 20], [2.2, 3.4, 3.6, 3.2], 'glass');
  c.tube([12, 13.5], [12, 20], [3, 3.2, 2.9], 'blood');
  c.blob(12, 7.6, 1.8, 1.4, 'wood');
  glyph(c, [[11, 11], [11, 12]], SHINE);
}

/** Frasco redondo de +25, cintado de ferro */
function flask(c, band = 'iron') {
  c.blob(12, 15, 7, 6.5, 'glass');
  c.blob(12, 16.5, 6, 5, 'blood');
  c.tube([12, 3], [12, 10], [2.1, 2.4], 'glass');
  c.blob(12, 2.6, 2.4, 1.6, 'wood');
  c.limb([5.5, 15], [18.5, 15], 0.7, band);
  c.limb([12, 8.5], [12, 21], 0.7, band);
  glyph(c, [[9, 11], [8, 12], [8, 13]], SHINE);
}

/** Orbe numa gaiola de ferro (poderes do PvP e mega vida) */
function orb(mat, cage = 'iron', shine = 0xe8f4ff) {
  return (c) => {
    c.blob(12, 12, 6.2, 6.2, mat);
    c.limb([12, 4.5], [12, 19.5], 0.8, cage);
    c.limb([5, 12], [19, 12], 0.8, cage);
    c.limb([7, 6.5], [17, 6.5], 0.8, cage);
    c.limb([7, 17.5], [17, 17.5], 0.8, cage);
    c.limb([12, 1.5], [12, 4], 1, cage);
    c.blob(12, 21, 3.5, 1.5, cage);
    glyph(c, [[9, 9], [10, 9], [9, 10]], shine);
  };
}

export const ITEM_SHEETS = {
  // Campanha: tanque de vida (frasco de sangue num relicário) e pulo duplo (greva com asa de osso)
  'item-hptank': draw(24, 24, (c) => {
    c.limb([6, 20], [18, 20], 2, 'iron');
    c.tube([12, 6], [12, 19], [4.6, 5.2, 5.2, 4.8], 'glass');
    c.tube([12, 10.5], [12, 19], [4, 4.6, 4.2], 'blood');
    c.limb([6.5, 6], [6.5, 19], 0.9, 'iron');
    c.limb([17.5, 6], [17.5, 19], 0.9, 'iron');
    c.limb([6, 5], [18, 5], 1.7, 'iron');
    c.blob(12, 2.5, 1.6, 1.4, 'brass');
    glyph(c, [[10, 8], [10, 9], [10, 12], [10, 13]], SHINE);
    glyph(c, [[12, 13], [11, 14], [12, 14], [13, 14], [12, 15]], 0xffb0a0);
  }),
  'item-doublejump': draw(24, 24, (c) => {
    c.tube([9.5, 8], [4, 1], [1.8, 1.2, 0.4], 'bone');
    c.tube([9.5, 10], [1.5, 4.5], [1.8, 1.2, 0.4], 'bone');
    c.tube([9.5, 12], [1, 9], [1.7, 1.1, 0.4], 'bone');
    c.tube([9.5, 14], [2, 13.5], [1.5, 1, 0.4], 'bone');
    c.tube([12, 3], [12, 16], [3.2, 3.6, 3.2], 'iron');
    c.limb([10.5, 18.5], [18.5, 19], 2.4, 'iron');
    c.limb([9, 6], [15, 6], 0.7, 'brass');
    c.limb([9, 12], [15, 12], 0.7, 'brass');
    c.line([9, 21], [20, 21], 0x221e24);
  }),

  // Ato 2: investida (barbatana de nácar sobre uma onda, com riscos de velocidade)
  'item-dash': draw(24, 24, (c) => {
    c.tube([4, 18], [20, 18], [1.6, 2.4, 2.4, 1.2], 'glass');
    c.tube([8, 17], [17, 4], [3.6, 2.6, 0.5], 'bone');
    c.tube([11, 17], [19, 9], [2, 1.4, 0.4], 'bone');
    c.line([2, 8], [7, 8], 0x7ff0e0);
    c.line([1, 11], [6, 11], 0x7ff0e0);
    c.line([3, 14], [7, 14], 0x7ff0e0);
    c.line([5, 21], [19, 21], 0x221e24);
  }),

  // Vida: frasco (+5), frasco cintado (+25) e o par de frascos (+50)
  'item-vial': draw(24, 24, vial),
  'item-health': draw(24, 24, (c) => flask(c)),
  'item-health-50': draw(32, 24, (c) => {
    vial(shifted(c, 13, 0));
    flask(shifted(c, -2, 0), 'brass');
  }),

  // Armadura: placa solta (+5), couraça rebitada (+50) e couraça pesada com tabardo (+100)
  'item-shard': draw(24, 24, (c) => {
    c.tube([12, 8], [12, 18], [4.5, 5, 3.5], 'iron');
    c.limb([12, 9], [12, 17], 0.6, 'steel');
    glyph(c, [[9, 10], [15, 10]], 0xd8b45a);
  }),
  'item-armor-50': draw(24, 24, (c) => {
    c.tube([12, 5], [12, 20], [6.5, 7.5, 7, 5.5], 'iron');
    c.blob(7, 5.5, 3, 2.4, 'iron');
    c.blob(17, 5.5, 3, 2.4, 'iron');
    c.limb([12, 6], [12, 19], 0.8, 'steel');
    c.blob(12, 4, 2.6, 1.4, 'leather');
    glyph(c, [[8, 9], [16, 9], [8, 15], [16, 15]], 0xd8b45a);
  }),
  'item-armor-100': draw(28, 24, (c) => {
    c.tube([14, 5], [14, 21], [7.5, 8.5, 8, 6.5], 'steel');
    c.blob(7.5, 5.5, 4, 3, 'steel');
    c.blob(20.5, 5.5, 4, 3, 'steel');
    c.tube([14, 9], [14, 22], [2.6, 2.6, 3], 'cloth');
    c.limb([9, 9], [19, 9], 0.7, 'gold');
    c.blob(14, 4, 2.8, 1.4, 'leather');
    glyph(c, [[9, 12], [19, 12], [9, 17], [19, 17], [6, 5], [21, 5]], 0xf0d070);
  }),

  // Munição: lata clara (o jogo tinge com a cor da arma) com cartuchos de latão
  'item-ammo': draw(24, 24, (c) => {
    for (const [x, h] of [[7, 9], [10, 7], [13, 9], [16, 7]]) {
      c.limb([x, h], [x, 13], 1.3, 'brass');
      c.blob(x, h - 0.5, 1.3, 1.3, 'steel');
    }
    c.tube([4, 17], [20, 17], [4.5, 4.5], 'pale');
    c.limb([4, 14], [20, 14], 0.6, 'iron');
    c.line([5, 21], [19, 21], 0x221e24);
  }),

  // Poderes do PvP: orbe na gaiola, cor por poder; a mega vida é sangue em gaiola de ouro
  'power-quad': draw(24, 24, orb('quad')),
  'power-haste': draw(24, 24, orb('haste', 'iron', 0xfff4d0)),
  'power-regen': draw(24, 24, orb('regen', 'iron', 0xffc0c0)),
  'power-invis': draw(24, 24, orb('invis', 'iron', 0xffffff)),
  'power-shield': draw(24, 24, orb('shield', 'iron', 0xd0ffe0)),
  'power-mega': draw(24, 24, orb('mega', 'gold', 0xffc0c0)),
};
