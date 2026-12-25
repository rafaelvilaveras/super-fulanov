import { actOf, CAMPAIGN } from './rooms';
import type { WeaponId } from './weapons';

/** Fase de cada arma, lâmina e forma do braço: fechar 100% da fase (segredos + monstros) sobe um nível as que são dela */
export const WEAPON_PHASE: Record<WeaponId, string> = {
  // Ato 1
  pistol: 'cripta',
  shotgun: 'cripta',
  mg: 'masmorras',
  grenade: 'masmorras',
  lightning: 'catedral',
  rail: 'catedral',
  dshotgun: 'fosso',
  rocket: 'fosso',
  plasma: 'fundicao',
  disintegrator: 'claustro',
  // Ato 2
  greatsword: 'porto',
  claw: 'porto',
  twins: 'canais',
  maul: 'canais',
  tentacle: 'mercado',
  partisan: 'mercado',
  scythe: 'farol',
  maw: 'farol',
  stolen: 'cisternas',
  roundel: 'palacio',
};

/** Com o que se atravessa cada ato, e a fase em que é achado: quem começa depois dela (FASES, saves antigos, mapas de teste) já vem com isso */
const BASICS: [WeaponId, string][] = [
  ['pistol', 'campo'],
  ['greatsword', 'ressaca'],
  ['claw', 'ressaca'],
];
const order = (room: string) => (CAMPAIGN as readonly string[]).indexOf(room);
export const basicsFor = (room: string) => BASICS.filter(([, from]) => actOf(from) === actOf(room) && from !== room && (order(room) < 0 || order(room) > order(from))).map(([id]) => id);

/** Id do power-up "Mk II" de cada uma (escondido nos segredos) */
export const mkPowerup = (id: WeaponId) => `mk-${id}`;
