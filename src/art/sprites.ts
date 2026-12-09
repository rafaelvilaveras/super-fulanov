import Phaser from 'phaser';
import type { MonsterKind } from '../data/monsters';
import type { WeaponId } from '../data/weapons';

/**
 * Tamanho de cada caractere da grade em pixels do jogo. Provisório (Etapa 14): a arte foi feita
 * para 320×180 e é ampliada ×2 para a resolução 640×360, até ser redesenhada em 48×48.
 */
export const PX = 2;

/** Fulanov: folhas PNG 48×48 geradas por scripts/gen-sprites.mjs (frames em scripts/art/fighters.mjs). */
const FULANOV_SIZE = 48;

/**
 * Armas: PNGs gerados por scripts/gen-sprites.mjs (desenhadas em scripts/art/weapons.mjs), olhando para a
 * direita. weapons.json diz, em coordenadas da textura, onde fica o cabo (pivot: mão de perto e ponto de
 * giro) e a telha (forend: mão de apoio).
 */
export interface WeaponHold {
  pivot: [number, number];
  forend: [number, number];
  width: number;
  height: number;
}
export const weaponHold = (scene: Phaser.Scene, id: WeaponId) =>
  (scene.cache.json.get('weapon-holds') as Record<WeaponId, WeaponHold>)[id];

/** Segmentos de braço ("<folha>-arm-upper" / "-arm-fore"): tamanho, início do segmento e comprimento */
export const ARM_SEG = { w: 14, h: 7, ox: 3, oy: 3, len: 7.5 };
/** Do ombro até o cabo da arma (x ao longo da mira, y para baixo): a coronha fica junto ao ombro */
export const SHOULDER_TO_GRIP: [number, number] = [5, 2.6];
export const WEAPON_IDS: WeaponId[] = ['saw', 'mg', 'shotgun', 'dshotgun', 'grenade', 'rocket', 'lightning', 'rail', 'plasma', 'disintegrator'];

/** Textura da arma; níveis de upgrade têm desenho próprio (weapon-<id>-mk2, -mk3) */
export const weaponTexture = (id: WeaponId, level = 0) => (level ? `weapon-${id}-mk${level + 1}` : `weapon-${id}`);

// Itens e power-ups: PNGs gerados por scripts/gen-sprites.mjs (desenhados em scripts/art/items.mjs).
export const ITEM_KEYS = [
  'item-hptank', 'item-doublejump', 'item-vial', 'item-health', 'item-health-50', 'item-shard',
  'item-armor-50', 'item-armor-100', 'item-ammo',
  'power-quad', 'power-haste', 'power-regen', 'power-invis', 'power-shield', 'power-mega',
] as const;

export const powerTexture = (id: string) => `power-${id}`;
/** Armadura por quantidade: 50 (colete) ou 100 (pesada) */
export const armorTexture = (amount: number) => (amount <= 5 ? 'item-shard' : `item-armor-${amount >= 100 ? 100 : 50}`);

/** Cores dos jogadores: o sufixo entra na chave da textura (paletas em scripts/art/fighters.mjs). */
export const SKINS = [
  { key: 'fulanov', suffix: '', name: 'Azul', dot: 0x41a6f6 },
  { key: 'fulanov-r', suffix: '-r', name: 'Vermelho', dot: 0xef7d57 },
  { key: 'fulanov-g', suffix: '-g', name: 'Verde', dot: 0x38b764 },
  { key: 'fulanov-y', suffix: '-y', name: 'Amarelo', dot: 0xffcd75 },
] as const;

/** Modelos de personagem do PvP. A campanha usa sempre o primeiro (o Fulanov, Cavaleiro). */
export const MODELS = [
  { id: 'fulanov', name: 'Cavaleiro' },
  { id: 'cacador', name: 'Caçador' },
  { id: 'templario', name: 'Templário' },
  // Cada cor é uma ordem (mesma ordem de SKINS: azul, vermelho, verde, amarelo)
  { id: 'bastiao', name: 'Bastião', orders: ['Guarda do Mar Profundo', 'Lâminas Rubras', 'Filhos da Forja', 'Vigias do Sol Negro'] },
] as const;

/** Nome da ordem do modelo nessa cor (só modelos com ordens, como o Bastião) */
export const orderName = (model: number, skin: number): string | null => {
  const m = MODELS[model];
  return m && 'orders' in m ? (m.orders[skin] ?? null) : null;
};

/** Chave da folha de um modelo numa cor (ex.: 'fulanov', 'cacador-r'). Índices inválidos caem no padrão. */
export const fighterKey = (model: number, skin: number) => `${(MODELS[model] ?? MODELS[0]).id}${(SKINS[skin] ?? SKINS[0]).suffix}`;

/** Armaduras da campanha (Fulanov, níveis 1 a 3): fulanov-a1, -a2, -a3 */
export const armorKey = (level: number) => (level ? `fulanov-a${level}` : 'fulanov');
const ARMOR_KEYS = [1, 2, 3].map(armorKey);

/** Todas as folhas de personagem (modelo × cor, e as armaduras do Fulanov) */
export const FIGHTER_KEYS = [...MODELS.flatMap((_, m) => SKINS.map((_s, s) => fighterKey(m, s))), ...ARMOR_KEYS];

export const SPRITES = {
  fulanov: { key: 'fulanov', width: FULANOV_SIZE, height: FULANOV_SIZE },
} as const;

/** Monstros: folhas PNG geradas de scripts/art/monsters.mjs; tamanho do quadro [largura, altura] */
export const MONSTER_FRAMES: Record<MonsterKind, [number, number]> = {
  larva: [48, 48],
  ghoul: [48, 48],
  spitter: [48, 48],
  carcass: [48, 48],
  brute: [64, 64],
  abomination: [128, 112],
  gunner: [48, 48],
  sentry: [48, 48],
  herald: [48, 48],
  fallen: [48, 48],
  wraith: [48, 48],
};
export const monsterTexture = (kind: MonsterKind) => `monster-${kind}`;

/** Folhas dos projéteis (scripts/art/projectiles.mjs): textura = chave, 2 quadros de [largura, altura] */
export const PROJECTILE_FRAMES: Record<string, [number, number]> = {
  bolt: [22, 10],
  rocket: [24, 10],
  grenade: [12, 12],
  plasma: [14, 14],
  glob: [24, 24],
  acid: [16, 16],
  shock: [28, 26],
  rock: [16, 16],
  // Upgrades das armas (Mk II / Mk III, estilo Brasa): mesmo tamanho da folha normal
  'grenade-mk2': [12, 12],
  'grenade-mk3': [12, 12],
  'rocket-mk2': [24, 10],
  'rocket-mk3': [24, 10],
  'plasma-mk2': [14, 14],
  'plasma-mk3': [14, 14],
  'glob-mk2': [24, 24],
  'glob-mk3': [24, 24],
};
