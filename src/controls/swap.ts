import { ARM_IDS, slotRank, WEAPONS, type WeaponId } from '../data/weapons';
import type { Arsenal } from '../combat/Arsenal';
import type { Stick } from './pads';

// Trocar de arma sem teclado: um toque no botão passa para a próxima; segurando, abre-se uma roda com todas, em que se aponta a
// que se quer (ui/WeaponWheel.ts a desenha). O lugar de cada uma na roda é o da tecla dela, nos dois atos.

/** Segurando mais que isto (ms), abre a roda */
const HOLD_MS = 190;
/** Quanto é preciso empurrar para escolher, e até quantos graus do rumo dela cada arma se deixa escolher */
const PUSH = 0.45;
const REACH = 62;

/** O que a roda mostra agora; -1 = nada escolhido */
export const wheel = { open: false, slot: -1 };
/** Rumo de cada tecla na roda, em graus (a primeira no alto, no sentido do relógio) */
export const wheelAngle = (slot: number) => -90 + (slotRank(slot) - 1) * 36;

const slotOf = (id: WeaponId) => WEAPONS[id].slot;

/** A arma mais perto do rumo apontado */
function pointed({ x, y }: Stick, slots: number[]) {
  const to = (Math.atan2(y, x) * 180) / Math.PI;
  const off = (slot: number) => Math.abs(((wheelAngle(slot) - to + 540) % 360) - 180);
  const [best] = [...slots].sort((a, b) => off(a) - off(b));
  return best !== undefined && off(best) < REACH ? best : -1;
}

/** A tecla da próxima forma do braço (Ato 2), ou -1 se só há uma */
export function nextArm(arsenal: Arsenal) {
  const forms = ARM_IDS.filter((id) => arsenal.has(id));
  if (!arsenal.arm || forms.length < 2) return -1;
  return slotOf(forms[(forms.indexOf(arsenal.arm) + 1) % forms.length]);
}

export class Swap {
  private held = 0;

  /** `push`: para onde se aponta com o botão seguro. Devolve o que mudou: a próxima (1) ou a tecla escolhida */
  read(button: boolean, push: Stick, arsenal: Arsenal, delta: number): { cycle: number; slot: number } {
    const was = this.held;
    this.held = button ? was + delta : 0;
    if (button) {
      if (this.held < HOLD_MS) return { cycle: 0, slot: -1 };
      if (!wheel.open) Object.assign(wheel, { open: true, slot: -1 });
      if (push.force > PUSH) {
        const slots = arsenal.list().flatMap(({ id, ammo }) => (ammo > 0 ? slotOf(id) : []));
        wheel.slot = pointed(push, slots);
      }
      return { cycle: 0, slot: -1 };
    }
    if (!was) return { cycle: 0, slot: -1 };
    if (!wheel.open) return { cycle: 1, slot: -1 };
    const { slot } = wheel;
    this.close();
    return { cycle: 0, slot };
  }

  /** Larga tudo: um menu se abriu, ou a cena acabou */
  close() {
    this.held = 0;
    Object.assign(wheel, { open: false, slot: -1 });
  }
}
