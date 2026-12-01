import Phaser from 'phaser';
import { POWERS } from '../data/items';
import type { WeaponId } from '../data/weapons';

/** Cor do orbe de cada power-up (e da Mega Vida) */
const POWER_COLORS: Record<string, number> = {
  ...Object.fromEntries(Object.entries(POWERS).map(([id, p]) => [id, p.color])),
  mega: 0x3b5dc9,
};

// Pixel art própria, desenhada em grades de caracteres (um caractere = um pixel).
// Cada folha vira uma textura com frames numerados, usados nas animações.

const PALETTE: Record<string, string> = {
  k: '#1a1c2c', // contorno
  B: '#3b5dc9', // traje escuro
  b: '#41a6f6', // traje
  y: '#ffcd75', // visor
  w: '#f4f4f4', // brilho
  g: '#94b0c2', // metal claro
  G: '#566c86', // metal escuro
  o: '#ef7d57', // botas
  R: '#5d275d', // Crawler escuro
  r: '#b13e53', // Crawler
  c: '#73eff7', // ciano
  l: '#a7f070', // verde-limão
  e: '#38b764', // verde
};

type Frame = string[];

/** Fulanov olhando para a direita, 16×24 (o corpo de física fica no centro, 10×22). */
const FULANOV_W = 16;
const FULANOV_H = 24;

// Cabeça e tronco (linhas 0-15). A arma é um sprite à parte, presa no ombro (~14 px dos pés) e girando com a mira.
const UPPER: Frame = [
  '................',
  '................',
  '.....kkkkkk.....',
  '....kBBBBBBk....',
  '...kBbbbbbbBk...',
  '...kBbbkkkkkkk..',
  '...kBbkyyyyywk..',
  '...kBbkyyyyyyk..',
  '...kBbbkkkkkkk..',
  '....kBBBBBBk....',
  '...kkBbbbbBk....',
  '..kBBbbbbbBk....',
  '..kBbbbbbbBk....',
  '..kBbbbbbbBk....',
  '...kBbbbbBk.....',
  '...kkBBBBkk.....',
];

// Pernas (linhas 16-23)
const LEGS_STAND: Frame = [
  '...kBBkkBBk.....',
  '...kBbk.kBbk....',
  '...kBbk.kBbk....',
  '...kBbk.kBbk....',
  '...kBbk.kBbk....',
  '..kBBBk.kBBBk...',
  '..koook.koook...',
  '..kkkkk.kkkkk...',
];
const LEGS_STRIDE: Frame = [
  '...kBBkkBBk.....',
  '..kBbk..kBbk....',
  '..kBbk...kBbk...',
  '.kBbk....kBbk...',
  '.kBbk.....kBbk..',
  'kBBBk.....kBBBk.',
  'koook.....koook.',
  'kkkkk.....kkkkk.',
];
const LEGS_PASS: Frame = [
  '...kBBkkBBk.....',
  '...kBbkkBbk.....',
  '...kBbkBbk......',
  '...kBbkkoook....',
  '...kBbk.kkkkk...',
  '..kBBBk.........',
  '..koook.........',
  '..kkkkk.........',
];
const LEGS_TUCK: Frame = [
  '...kBBkkBBk.....',
  '...kBbkkBbk.....',
  '..kBbk.kBbk.....',
  '..kBbk.kBbk.....',
  '..koook.koook...',
  '..kkkkk.kkkkk...',
  '................',
  '................',
];
const LEGS_FALL: Frame = [
  '...kBBkkBBk.....',
  '..kBbk..kBbk....',
  '..kBbk..kBbk....',
  '..kBbk..kBbk....',
  '..kBbk..kBbk....',
  '..kBbk..kBbk....',
  '.koook..koook...',
  '.kkkkk..kkkkk...',
];

const EMPTY = '.'.repeat(FULANOV_W);
const bobDown = [EMPTY, ...UPPER.slice(0, -1)];
const bobUp = [...UPPER.slice(1), UPPER[UPPER.length - 1]];
const CROUCH: Frame = [
  ...Array(10).fill(EMPTY),
  ...UPPER.slice(2, 14),
  '..kBBBBkBBBBk...',
  '..kkkkkkkkkkk...',
];

/** Frames do Fulanov, na ordem do índice usado em FULANOV_FRAMES. */
const FULANOV: Frame[] = [
  [...UPPER, ...LEGS_STAND], // 0 parado
  [...bobDown, ...LEGS_STAND], // 1 parado (respira)
  [...UPPER, ...LEGS_STRIDE], // 2 correndo
  [...bobUp, ...LEGS_PASS], // 3
  [...UPPER, ...LEGS_STRIDE], // 4
  [...bobUp, ...LEGS_PASS], // 5
  [...UPPER, ...LEGS_TUCK], // 6 subindo
  [...UPPER, ...LEGS_FALL], // 7 caindo
  CROUCH, // 8 agachado
];

/** Crawler olhando para a esquerda, 16×12 (corpo de física 14×10 encostado embaixo). */
const CRAWLER_W = 16;
const CRAWLER_H = 12;
const CRAWLER_BODY: Frame = [
  '................',
  '................',
  '....kkkkkkkk....',
  '...kRrrrrrrRk...',
  '..kRrrrrrrrrRk..',
  '.krwwkrrrrrrrRk.',
  '.krwkkrrrrrrrRk.',
  '.krrrrrrrrrrrRk.',
  '.kRRRRRRRRRRRRk.',
  '..kkkkkkkkkkkk..',
];
const CRAWLER: Frame[] = [
  [...CRAWLER_BODY, '..k.k.k..k.k.k..', '..k...k..k...k..'],
  [...CRAWLER_BODY, '...k.k.kk.k.k...', '...k...kk...k...'],
];

/**
 * Armas olhando para a direita, 7 px de altura. O ponto de apoio (empunhadura) fica em
 * WEAPON_PIVOT; o sprite gira em volta dele conforme a mira.
 */
export const WEAPON_PIVOT = { x: 3, y: 3 };
const WEAPON_ART: Record<WeaponId, Frame> = {
  blaster: [
    '..........',
    '.kkkkkkk..',
    'kGyyyyyyk.',
    'kGGyyyyyyk',
    'kkGkkkkkk.',
    '.kGk......',
    '.kk.......',
  ],
  saw: [
    '.......kkk...',
    '......kwgwk..',
    'kkkkkkkgwgwk.',
    'kGGGGGkwgwgk.',
    'kkkkkkkgwgwk.',
    '......kwgwk..',
    '.......kkk...',
  ],
  mg: [
    '............',
    'kkkkkkkkkkkk',
    'kGggggggGGGk',
    'kGGyGGGkkkkk',
    'kkGGkk......',
    '.kGk........',
    '.kk.........',
  ],
  shotgun: [
    '..............',
    'kkkkkkkkkkkkk.',
    'kooGgggggggggk',
    'kooGGGGGGGGGGk',
    'kokkkkGkkkkkk.',
    'kk...kGk......',
    '.....kk.......',
  ],
  grenade: [
    '.............',
    '..kkkkkkkkk..',
    'kkeeeeeGGGGk.',
    'kGewwweGkkkkk',
    'kkeeeeeGk....',
    '..kkkkGGk....',
    '......kk.....',
  ],
  rocket: [
    '...............',
    'kkkkkkkkkkkkkkk',
    'kGGGGGGGGGGGGrk',
    'kgggggggggggggk',
    'kkkkkGkkkkkkkkk',
    '....kGk........',
    '....kk.........',
  ],
  lightning: [
    '.............',
    '..kkkkkkkk...',
    'kkGcGcGcGkkk.',
    'kGcwcwcwcGcck',
    'kkGcGcGcGkkk.',
    '..kGkkkkkk...',
    '..kk.........',
  ],
  rail: [
    '................',
    'kkkkkkkkkkkkkkkk',
    'kGlllllllllllllw',
    'kGGGGGGGGGGGGGGk',
    'kkkGkkkkkkkkkkkk',
    '..kGk...........',
    '..kk............',
  ],
  plasma: [
    '............',
    '..kkkkkkk...',
    'kkBbbbbbBkkk',
    'kGbwwbbbBbbk',
    'kkBbbbbbBkkk',
    '..kGkkkkk...',
    '..kk........',
  ],
  disintegrator: [
    '..kkkkkkkkk...',
    '.kGGGGGGGGGk..',
    'kGelllllleGkkk',
    'kGlwwwwwwlGllk',
    'kGelllllleGkkk',
    '.kGGkGGGGGk...',
    '..kk.kkkkk....',
  ],
};

export const weaponTexture = (id: WeaponId) => `weapon-${id}`;

// Itens da arena. x/X são cores trocadas por variante (armadura, orbe dos power-ups).
const ITEM_ART: Record<string, Frame> = {
  // Cápsula de +5
  'item-vial': ['.kkk.', '.kgk.', 'kkkkk', 'krwrk', 'krrrk', 'krrrk', '.kkk.'],
  // Maleta de +25 / +50
  'item-health': [
    '...kkk...',
    '..kk.kk..',
    'kkkkkkkkk',
    'kwwwrwwwk',
    'kwwrrrwwk',
    'kwwwrwwwk',
    'kgggggggk',
    'kkkkkkkkk',
  ],
  'item-shard': ['..k..', '.kck.', 'kcwck', 'kcggk', '.kgk.', '..k..'],
  'item-armor': [
    '.kk.....kk.',
    'kxxk...kxxk',
    'kxxxkkkxxxk',
    'kxxxxxxxxxk',
    'kXxxxwxxxXk',
    '.kxxxwxxxk.',
    '.kxxxxxxxk.',
    '.kXxxxxxXk.',
    '..kkkkkkk..',
  ],
  // Caixa de munição: clara, pintada com a cor da arma (tint)
  'item-ammo': ['.kkkkkkk.', 'kgggggggk', 'kwwwwwwwk', 'kgggggggk', 'kgwgwgwgk', 'kkkkkkkkk'],
};

const ORB: Frame = [
  '...kkkkk...',
  '..kxxxxxk..',
  '.kxwxxxxxk.',
  'kxxxxxxxxxk',
  'kxxxxxxxxxk',
  'kxxxxxxxxxk',
  'kxxxxxxxxxk',
  'kxxxxxxxxxk',
  '.kxxxxxxXk.',
  '..kXXXXXk..',
  '...kkkkk...',
];

/** Símbolo 5×5 no centro do orbe */
const ORB_SYMBOL: Record<string, Frame> = {
  quad: ['wwww.', '...w.', '.www.', '...w.', 'wwww.'],
  haste: ['w.w..', '.w.w.', '..w.w', '.w.w.', 'w.w..'],
  regen: ['..w..', '..w..', 'wwwww', '..w..', '..w..'],
  invis: ['.....', '.www.', 'w.k.w', '.www.', '.....'],
  shield: ['wwwww', 'w...w', 'w...w', '.w.w.', '..w..'],
  mega: ['..w..', '..w..', 'wwwww', '..w..', '..w..'],
};

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const darker = (n: number) => hex((((n >> 16) & 0xff) * 0.6) << 16 | (((n >> 8) & 0xff) * 0.6) << 8 | ((n & 0xff) * 0.6));

function withSymbol(symbol: Frame): Frame {
  return ORB.map((row, y) =>
    row
      .split('')
      .map((ch, x) => symbol[y - 3]?.[x - 3]?.replace('.', '') || ch)
      .join(''),
  );
}

export const powerTexture = (id: string) => `power-${id}`;
/** Armadura por quantidade: 50 (colete) ou 100 (pesada) */
export const armorTexture = (amount: number) => (amount <= 5 ? 'item-shard' : `item-armor-${amount >= 100 ? 100 : 50}`);

/** Cores de traje dos jogadores (troca as cores b/B da paleta). O primeiro é o Fulanov original. */
export const SKINS = [
  { key: 'fulanov', name: 'Azul', colors: {}, dot: 0x41a6f6 },
  { key: 'fulanov-r', name: 'Vermelho', colors: { b: '#ef7d57', B: '#b13e53' }, dot: 0xef7d57 },
  { key: 'fulanov-g', name: 'Verde', colors: { b: '#38b764', B: '#257179' }, dot: 0x38b764 },
  { key: 'fulanov-y', name: 'Amarelo', colors: { b: '#ffcd75', B: '#c28a3a' }, dot: 0xffcd75 },
] as const;

export const SPRITES = {
  fulanov: { key: 'fulanov', width: FULANOV_W, height: FULANOV_H },
  crawler: { key: 'crawler', width: CRAWLER_W, height: CRAWLER_H },
} as const;

function makeSheet(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  frames: Frame[],
  colors: Record<string, string> = {},
) {
  const palette = { ...PALETTE, ...colors };
  const tex = scene.textures.createCanvas(key, w * frames.length, h)!;
  const ctx = tex.getContext();
  frames.forEach((rows, i) => {
    rows.forEach((row, y) => {
      for (let x = 0; x < w; x++) {
        const color = palette[row[x] ?? '.'];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(i * w + x, y, 1, 1);
      }
    });
    tex.add(i, 0, i * w, 0, w, h);
  });
  tex.refresh();
}

/** Cria as folhas de sprites e as animações (globais, uma vez só no Boot). */
export function makeSprites(scene: Phaser.Scene) {
  for (const skin of SKINS) makeSheet(scene, skin.key, FULANOV_W, FULANOV_H, FULANOV, skin.colors);
  makeSheet(scene, 'crawler', CRAWLER_W, CRAWLER_H, CRAWLER);
  for (const [id, art] of Object.entries(WEAPON_ART)) {
    makeSheet(scene, weaponTexture(id as WeaponId), Math.max(...art.map((r) => r.length)), art.length, [art]);
  }
  const single = (key: string, art: Frame, colors?: Record<string, string>) =>
    makeSheet(scene, key, Math.max(...art.map((r) => r.length)), art.length, [art], colors);
  for (const [key, art] of Object.entries(ITEM_ART)) if (key !== 'item-armor') single(key, art);
  single('item-armor-50', ITEM_ART['item-armor'], { x: '#ffcd75', X: '#c28a3a' });
  single('item-armor-100', ITEM_ART['item-armor'], { x: '#b13e53', X: '#5d275d' });
  for (const [id, color] of Object.entries(POWER_COLORS)) {
    single(powerTexture(id), withSymbol(ORB_SYMBOL[id]), { x: hex(color), X: darker(color) });
  }

  const anim = (key: string, sheet: string, frames: number[], frameRate: number, repeat = -1) =>
    scene.anims.create({ key, frames: frames.map((frame) => ({ key: sheet, frame })), frameRate, repeat });

  // Animações por traje: <traje>-idle, <traje>-run...
  for (const { key } of SKINS) {
    anim(`${key}-idle`, key, [0, 1], 2);
    anim(`${key}-run`, key, [2, 3, 4, 5], 10);
    anim(`${key}-jump`, key, [6], 1, 0);
    anim(`${key}-fall`, key, [7], 1, 0);
    anim(`${key}-crouch`, key, [8], 1, 0);
  }
  anim('crawler-walk', 'crawler', [0, 1], 6);
}
