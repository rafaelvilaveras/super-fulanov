import type { WeaponDef, WeaponId } from './weapons';

/**
 * Ajustes das armas só na campanha (o PvP usa as definições normais de weapons.ts).
 * Hoje vazio: a Serra é a arma básica igual nos dois modos, e o Desintegrador já é
 * de um tiro só e sem caixas de munição pelas regras normais: raro de propósito.
 */
export const CAMPAIGN_WEAPONS: Partial<Record<WeaponId, WeaponDef>> = {};
