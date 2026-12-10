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
  pistol: 'cripta',
  saw: 'cripta', // não existe no Ato 1 (só para o tipo)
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

/**
 * Fase de cada magia do Ato 2 (as fases do Ato 2 que ainda não existem só passam a contar quando forem criadas).
 * O Chicote de Maré (no lugar da Serra) é a magia inicial: conta como do Porto.
 */
export const MAGIC_PHASE: Record<WeaponId, string> = {
  pistol: 'porto', // não existe no Ato 2 (só para o tipo)
  saw: 'porto',
  shotgun: 'porto',
  mg: 'canais',
  grenade: 'canais',
  lightning: 'mercado',
  rail: 'mercado',
  dshotgun: 'farol',
  rocket: 'farol',
  plasma: 'cisternas',
  disintegrator: 'palacio',
};
/** Fase da arma (Ato 1) ou da magia (Ato 2) */
export const weaponPhase = (id: WeaponId, act = 1) => (act === 2 ? MAGIC_PHASE : WEAPON_PHASE)[id];

/** Id do power-up "Mk II" de cada arma (escondido nos segredos); no Ato 2, o da magia */
export const mkPowerup = (id: WeaponId, act = 1) => (act === 2 ? `mkm-${id}` : `mk-${id}`);
