import type { WeaponDef, WeaponId } from './weapons';

/**
 * Ajustes das armas só na campanha (o PvP usa as definições normais de weapons.ts).
 * Hoje vazio: a Serra é a arma básica igual nos dois modos, e o Desintegrador já é
 * de um tiro só e sem caixas de munição pelas regras normais: raro de propósito.
 */
export const CAMPAIGN_WEAPONS: Partial<Record<WeaponId, WeaponDef>> = {};

/**
 * Fase de cada arma: fechar 100% da fase (segredos + monstros) sobe um nível as armas dela.
 * A Serra é a arma inicial: conta como da Cripta.
 */
export const WEAPON_PHASE: Record<WeaponId, string> = {
  saw: 'cripta',
  shotgun: 'cripta',
  mg: 'masmorras',
  grenade: 'masmorras',
  lightning: 'catedral',
  rail: 'catedral',
  dshotgun: 'fosso',
  rocket: 'fosso',
  plasma: 'fundicao',
  disintegrator: 'claustro',
};

/** Id do power-up "Mk II" de cada arma (escondido nos segredos) */
export const mkPowerup = (id: WeaponId) => `mk-${id}`;
