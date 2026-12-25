import { ITEMS } from './items';
import { randomWeapon, type WeaponId } from './weapons';

// O que cai de um objeto do cenário quebrado (systems/Clutter.ts): na sorte, com o balanço dos itens das arenas do PvP.

/** Chance de cair algo */
export const LOOT_CHANCE = 0.3;

/** Itens de vida; como as armas nas arenas, quanto mais forte, mais raro (peso = 1 / quanto cura) */
const HEALTH = ['health5', 'health25', 'health50', 'mega'];
/** No Ato 2, no lugar da munição */
const DUEL = ['fury', 'meat'];

const often = (id: string) => 1 / ITEMS[id].respawn;
const healing = (id: string) => (ITEMS[id] as { amount: number }).amount;

function rare(ids: string[], power: (id: string) => number) {
  let roll = Math.random() * ids.reduce((sum, id) => sum + 1 / power(id), 0);
  return ids.find((id) => (roll -= 1 / power(id)) <= 0) ?? ids[0];
}

/** Sorteia o item que cai (null: nada); `guns` = as armas de fogo que ele tem */
export function rollLoot(act: number, guns: WeaponId[]): string | null {
  if (Math.random() >= LOOT_CHANCE) return null;
  const loads = guns.filter((id) => `d-${id}` in ITEMS);
  // Vida ou munição: aparece mais a que volta antes nas arenas
  const [life, load] = [often('health5'), act === 2 || loads.length ? often('a-mg') : 0];
  if (Math.random() * (life + load) < life) return rare(HEALTH, healing);
  return act === 2 ? DUEL[Math.floor(Math.random() * DUEL.length)] : `d-${randomWeapon(loads)}`;
}
