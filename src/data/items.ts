import { WEAPONS, type WeaponId } from './weapons';

// Itens da arena. O id é o mesmo usado nos mapas (objeto "item", propriedade "id").
// Respawn em ms: depois de pego, o item volta neste tempo.

export type PowerId = 'quad' | 'haste' | 'regen' | 'invis' | 'shield';

export interface PowerDef {
  name: string;
  hint: string;
  color: number;
}

export const POWER_DURATION = 30_000;

export const POWERS: Record<PowerId, PowerDef> = {
  quad: { name: 'DANO x3', hint: 'Suas armas causam o triplo de dano', color: 0x41a6f6 },
  haste: { name: 'VELOCIDADE', hint: 'Corre e atira mais rápido', color: 0xffcd75 },
  regen: { name: 'REGENERAÇÃO', hint: 'A vida volta sozinha', color: 0xb13e53 },
  invis: { name: 'INVISIBILIDADE', hint: 'Quase impossível de ver', color: 0x94b0c2 },
  shield: { name: 'ESCUDO', hint: 'Imune a explosões', color: 0x38b764 },
};

export type ItemDef =
  /** `cap` da vida em % da vida máxima (100 = até cheia; 200 = passa do máximo). Com tanques de vida a máxima cresce. */
  | { kind: 'health'; amount: number; cap: number; respawn: number }
  | { kind: 'armor'; amount: number; cap: number; respawn: number }
  /** `random`: sorteia a arma toda vez que o item aparece (ver randomWeapon) */
  | { kind: 'weapon'; weapon: WeaponId | 'random'; respawn: number }
  | { kind: 'ammo'; weapon: WeaponId; amount: number; respawn: number }
  | { kind: 'power'; power: PowerId; respawn: number }
  /** Pacote de munição geral: um pouco de munição sorteada para cada arma que o jogador tem (ammoPackAmount); no Ato 2, o banquete: fúria cheia e fome nenhuma */
  | { kind: 'ammoAll'; respawn: number }
  /** Ato 2, no lugar da munição: brasa que enche a fúria, e carne que tira `amount` da fome do braço e devolve `heal` de vida */
  | { kind: 'fury'; amount: number; respawn: number }
  | { kind: 'meat'; amount: number; heal: number; respawn: number };

/** Munição que cada caixa dá */
const AMMO_BOX: Partial<Record<WeaponId, number>> = {
  mg: 50, shotgun: 15, dshotgun: 10, grenade: 5, rocket: 5, lightning: 60, rail: 10, plasma: 30,
};

/** Munição que cai dos mortos armados e dos objetos quebrados (campanha; não volta) */
const AMMO_DROP: Partial<Record<WeaponId, number>> = { shotgun: 5, dshotgun: 4, mg: 20, grenade: 2, rocket: 2, lightning: 25, rail: 3, plasma: 15 };

const HEALTH_RESPAWN = 35_000;
const ARMOR_RESPAWN = 25_000;
const WEAPON_RESPAWN = 5_000;
const RANDOM_WEAPON_RESPAWN = 15_000;
const AMMO_RESPAWN = 30_000;
const POWER_RESPAWN = 120_000;

export const ITEMS: Record<string, ItemDef> = {
  // Os pequenos (+5) passam do máximo; os médios só enchem até 100
  health5: { kind: 'health', amount: 5, cap: 200, respawn: HEALTH_RESPAWN },
  health25: { kind: 'health', amount: 25, cap: 100, respawn: HEALTH_RESPAWN },
  health50: { kind: 'health', amount: 50, cap: 100, respawn: HEALTH_RESPAWN },
  mega: { kind: 'health', amount: 100, cap: 200, respawn: HEALTH_RESPAWN },
  armorShard: { kind: 'armor', amount: 5, cap: 200, respawn: ARMOR_RESPAWN },
  armorVest: { kind: 'armor', amount: 50, cap: 200, respawn: ARMOR_RESPAWN },
  armorHeavy: { kind: 'armor', amount: 100, cap: 200, respawn: ARMOR_RESPAWN },
  ...Object.fromEntries(
    (Object.keys(POWERS) as PowerId[]).map((power) => [power, { kind: 'power', power, respawn: POWER_RESPAWN }]),
  ),
  'w-random': { kind: 'weapon', weapon: 'random', respawn: RANDOM_WEAPON_RESPAWN },
  // Posto em toda sala secreta da campanha pelo gerador de mapas; pego uma vez só (fica no save)
  ammoPack: { kind: 'ammoAll', respawn: Infinity },
  fury: { kind: 'fury', amount: 40, respawn: AMMO_RESPAWN },
  meat: { kind: 'meat', amount: 40, heal: 10, respawn: AMMO_RESPAWN },
  // w-<arma>: a arma com a munição inicial; a-<arma>: caixa de munição
  ...Object.fromEntries(
    (Object.keys(WEAPONS) as WeaponId[]).map((weapon) => [`w-${weapon}`, { kind: 'weapon', weapon, respawn: WEAPON_RESPAWN }]),
  ),
  ...Object.fromEntries(
    Object.entries(AMMO_DROP).map(([weapon, amount]) => [`d-${weapon}`, { kind: 'ammo', weapon: weapon as WeaponId, amount, respawn: Infinity }]),
  ),
  ...Object.fromEntries(
    Object.entries(AMMO_BOX).map(([weapon, amount]) => [
      `a-${weapon}`,
      { kind: 'ammo', weapon: weapon as WeaponId, amount, respawn: AMMO_RESPAWN },
    ]),
  ),
};
