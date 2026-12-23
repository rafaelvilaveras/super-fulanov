// Sons do corpo dos jogadores: passos, pulos, pousos, dor, morte e a arma que vem para a mão. No Ato 2 a roupa é de
// mergulho e tudo pinga.

import { weaponAct, type WeaponId } from '../data/weapons';
import type { Player } from '../entities/Player';
import { play, type Spot, type Touch } from './Audio';

/** Queda (px/s) a partir da qual o pouso sai pesado */
export const HARD_LANDING = 700;

const DRAWS: Record<WeaponId, 'light' | 'heavy' | 'energy'> = {
  pistol: 'light', mg: 'light', saw: 'light', shotgun: 'heavy', dshotgun: 'heavy', grenade: 'heavy', rocket: 'heavy', lightning: 'energy', rail: 'energy', plasma: 'energy',
  disintegrator: 'energy',
};
/** A arma vindo para a mão */
export const drawSound = (id: WeaponId) => `draw.${weaponAct() === 2 ? 'magic' : DRAWS[id]}`;

/** Um som do corpo (`step`, `jump`, `airjump`, `land`, `landhard`, `hurt`, `death`), com a roupa do ato */
export const bodySound = (name: string, at?: Spot | null, touch?: Touch) => play(`${name}.${weaponAct() === 2 ? 'wet' : 'dry'}`, at, touch);

export const landSound = (speed: number) => (speed > HARD_LANDING ? 'landhard' : 'land');

/** Liga os sons do corpo; `far`: quem joga está em outro computador, e o som vem de onde o corpo está */
export function wireBody(player: Player, far = false) {
  const at = far ? player : null;
  player.on('jump', (double: boolean) => (player.inWater ? play('stroke', at) : bodySound(double ? 'airjump' : 'jump', at)));
  player.on('dash', () => play('dash', at));
  player.on('land', (_x: number, _y: number, speed: number) => bodySound(landSound(speed), at));
  player.on('hurt', () => bodySound('hurt', at));
  player.on('died', () => bodySound('death', at));
  // Troca de arma de qualquer jeito: tecla, munição que acabou, arma achada, correção do host
  const { arsenal } = player;
  let inHand = arsenal.current;
  arsenal.on('change', () => {
    if (arsenal.current === inHand) return;
    inHand = arsenal.current;
    play(drawSound(inHand), at);
  });
}
