import type { MonsterKind } from '../data/monsters';
import { weaponAct, weaponSkin, type WeaponId } from '../data/weapons';

/**
 * Tamanho de cada caractere da grade em pixels do jogo. Provisório (Etapa 14): a arte foi feita
 * para 320×180 e é ampliada ×2 para a resolução 640×360, até ser redesenhada em 48×48.
 */
export const PX = 2;

/**
 * Corpo dos personagens (sem os braços: ver art/rig.ts): folhas de 19 quadros geradas por scripts/gen-sprites.mjs.
 * Tamanho do quadro e o ponto dos pés, igual a BODY em scripts/art/figures.mjs.
 */
export const FIGHTER_FRAME = { width: 72, height: 58, feetX: 36, feetY: 54 };
/** Origem do sprite nos pés */
export const FIGHTER_ORIGIN: [number, number] = [FIGHTER_FRAME.feetX / FIGHTER_FRAME.width, FIGHTER_FRAME.feetY / FIGHTER_FRAME.height];

export const WEAPON_IDS: WeaponId[] = ['pistol', 'saw', 'mg', 'shotgun', 'dshotgun', 'grenade', 'rocket', 'lightning', 'rail', 'plasma', 'disintegrator'];

/**
 * Desenho da arma sozinha (itens, HUD) e nome dela no atlas de armas em punho (art/rig.ts); níveis de upgrade têm
 * desenho próprio (weapon-<id>-mk2, -mk3). No Ato 2 da campanha, a magia que ocupa o lugar da arma (magic-<id>...).
 */
export const weaponTexture = (id: WeaponId, level = 0, act = weaponAct(), skin: string = weaponSkin()) =>
  `${act === 2 ? 'magic' : skin === 'marine' ? 'marine' : 'weapon'}-${id}${level ? `-mk${level + 1}` : ''}`;

// Itens e power-ups: PNGs gerados por scripts/gen-sprites.mjs (desenhados em scripts/art/items.mjs).
export const ITEM_KEYS = [
  'item-hptank', 'item-doublejump', 'item-dash', 'item-vial', 'item-health', 'item-health-50', 'item-shard',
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

/**
 * Armaduras da campanha (Fulanov, níveis 0 a 3). Ato 1: fuzileiro soldado, -a1, -a2, -a3 (scripts/art/soldier.mjs).
 * Ato 2: traje de mergulho fulanov-b0 (início) e as patentes -b1, -b2, -b3.
 */
export const armorKey = (level: number, act = 1) => (act === 2 ? `fulanov-b${level}` : level ? `soldado-a${level}` : 'soldado');
const ARMOR_KEYS = [...[0, 1, 2, 3].map((n) => armorKey(n)), ...[0, 1, 2, 3].map((n) => armorKey(n, 2))];

/** Item de armadura: a roupa vazia de pé */
export const suitTexture = (level: number, act = 1) => `item-suit-${armorKey(level, act)}`;

/** Todas as folhas de personagem (modelo × cor, e as armaduras do Fulanov) */
export const FIGHTER_KEYS = [...MODELS.flatMap((_, m) => SKINS.map((_s, s) => fighterKey(m, s))), ...ARMOR_KEYS];

/**
 * Folhas que têm também o mapa de normais (`<chave>-n`), usado pela luz por pixel: quem pode aparecer numa fase com cenário
 * desenhado (o Fulanov do Ato 1, o visual MARINE, as armas dos dois e os monstros do Ato 1). Ver LIT em scripts/gen-sprites.mjs.
 */
const LIT = /^(soldado(-a\d)?|bastiao|arms-(soldado|bastiao)|guns-(weapon|marine)|monster-(larva|ghoul|spitter|carcass|brute|gunner|sentry|herald|fallen|wraith))$/;
export const hasNormals = (key: string) => LIT.test(key);

/** Monstros: folhas PNG; tamanho do quadro e a linha do chão nele: [largura, altura, pés] (sem pés: a base) */
export const MONSTER_FRAMES: Record<MonsterKind, [number, number, number?]> = {
  // Ato 1 (scripts/art/beasts.mjs e undead.mjs)
  larva: [72, 40, 36],
  ghoul: [68, 56, 53],
  spitter: [60, 52, 48],
  carcass: [68, 64, 46],
  brute: [120, 76, 71],
  abomination: [128, 112],
  gunner: [88, 50, 47],
  sentry: [96, 50, 47],
  herald: [100, 70, 67],
  fallen: [108, 72, 69],
  wraith: [68, 56, 43],
  // Ato 2 (scripts/art/monsters2.mjs)
  drowned: [48, 48],
  crab: [48, 48],
  jelly: [48, 48],
  eel: [64, 24],
  barnacle: [48, 48],
  banshee: [48, 48],
  angler: [64, 64],
  tidemother: [128, 112],
};
export const monsterTexture = (kind: MonsterKind) => `monster-${kind}`;

/** Formas 2 e 3 dos chefes (scripts/art/bosses.mjs): textura monster-<chave>, animações <chave>-<nome> */
export const BOSS_FORM_FRAMES: Record<string, [number, number]> = {
  abomspecter: [96, 112],
  abomknight: [112, 112],
  tidelament: [96, 112],
  tidecarapace: [128, 96],
};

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
  spine: [16, 6],
  shriek: [20, 28],
  wave: [28, 26],
  geyser: [40, 18],
  // Armas modernas do Ato 1 (versão C) e os Mk delas (scripts/art/projectiles.mjs)
  ...Object.fromEntries(
    ([['tgrenade', [14, 14]], ['trocket', [28, 12]], ['tplasma', [18, 14]], ['tglob', [26, 26]]] as const).flatMap(([k, size]) =>
      ['', '-mk2', '-mk3'].map((s) => [`${k}${s}`, [...size] as [number, number]]),
    ),
  ),
  // Magias do Ato 2 (scripts/art/magicShots.mjs) e os Mk delas: as 4 que voam (bolha, tinta, orbe, vórtice) e as
  // 4 instantâneas, que só aparecem voando do cano ao alvo (agulha, lasca, granizo, arpão)
  ...Object.fromEntries(
    ([
      ['needle', [16, 8]], ['shard', [16, 10]], ['hail', [12, 12]], ['harpoon', [30, 12]],
      ['bubble', [16, 16]], ['ink', [26, 12]], ['orb', [18, 18]], ['vortex', [28, 28]],
    ] as const).flatMap(([k, size]) =>
      // O Mk III das magias tem 5 px a mais de cada lado (desenho próprio: MK3_PAD em magicShots.mjs)
      ['', '-mk2', '-mk3'].map((s) => [`${k}${s}`, (s === '-mk3' ? [size[0] + 10, size[1] + 10] : [...size]) as [number, number]]),
    ),
  ),
};
