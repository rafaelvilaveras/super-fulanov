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

/** A cor do time numa folha de `fighterKey` */
export const teamColor = (sheet: string) => (SKINS.find((s) => s.suffix && sheet.endsWith(s.suffix)) ?? SKINS[0]).dot;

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
 * Folhas que têm também o mapa de normais (`<chave>-n`), usado pela luz por pixel: os personagens com os braços e as armas,
 * os monstros, os espinhos e os itens. Nos modelos do PvP a forma é a mesma em todas as cores: só a primeira traz as
 * normais. Ver LIT em scripts/gen-sprites.mjs.
 */
const LIT = /^(soldado(-a\d)?|fulanov(-b\d)?|cacador|templario|bastiao|arms-[\w-]+|guns-(weapon|magic|marine)|monster-\w+|spikes|items)$/;
export const hasNormals = (key: string) => LIT.test(key);
const TEAM_SHEET = new RegExp(`^(${MODELS.map((m) => m.id).join('|')})(${SKINS.flatMap((s) => s.suffix || []).join('|')})$`);
/** Textura com as normais de uma folha (pode não existir) */
export const normalsOf = (key: string) => `${key.replace(TEAM_SHEET, '$1')}-n`;

/** Quadro de uma folha de monstro: tamanho e a linha do chão nele */
export type MonsterFrame = readonly [width: number, height: number, feet: number];
/** Monstros (e o corpo original dos chefes): iguais aos tamanhos nos desenhos, em scripts/art/ */
export const MONSTER_FRAMES: Record<MonsterKind, MonsterFrame> = {
  // Ato 1 (beasts.mjs, undead.mjs e abomination.mjs)
  larva: [72, 40, 36],
  ghoul: [68, 56, 53],
  spitter: [60, 52, 48],
  carcass: [68, 64, 46],
  brute: [120, 76, 71],
  abomination: [172, 172, 164],
  gunner: [88, 50, 47],
  sentry: [96, 50, 47],
  herald: [100, 70, 67],
  fallen: [108, 72, 69],
  wraith: [68, 56, 43],
  // Ato 2 (drowned.mjs e tidemother.mjs)
  drowned: [92, 72, 66],
  crab: [108, 64, 59],
  jelly: [72, 78, 40],
  eel: [80, 44, 34],
  barnacle: [80, 64, 58],
  banshee: [96, 80, 62],
  angler: [100, 92, 86],
  tidemother: [192, 150, 140],
};
export const monsterTexture = (kind: MonsterKind) => `monster-${kind}`;

/** Corpo da Enguia esticado: a folha é cortada em fatias, que o jogo desenha ondulando; `mid` = linha do meio */
export const EEL_BODY = { width: 4, height: 30, mid: 17, slices: 67 };

/**
 * As outras folhas dos chefes: textura monster-<chave>. O guerreiro e o fantasma (abomination.mjs e tidemother.mjs) têm
 * animações <chave>-<nome>; as passagens de uma forma à outra e o fim (molt.mjs) são tocadas quadro a quadro por
 * entities/enemies/boss/Molt.ts.
 */
export const BOSS_FORM_FRAMES = {
  abomknight: [236, 176, 166],
  abomspecter: [148, 146, 136],
  tidecarapace: [236, 146, 136],
  tidelament: [164, 170, 152],
  abommolt: [236, 176, 166],
  abomhusk: [204, 172, 164],
  abomend: [148, 146, 136],
  tidemolt: [236, 164, 154],
  tidehusk: [192, 150, 140],
  tideend: [164, 170, 152],
} satisfies Record<string, MonsterFrame>;
export type BossForm = keyof typeof BOSS_FORM_FRAMES;
/** Folha de um monstro ou de uma forma de chefe */
export type Sheet = MonsterKind | BossForm;
export const sheetFrame = (key: Sheet): MonsterFrame => ({ ...MONSTER_FRAMES, ...BOSS_FORM_FRAMES })[key];
