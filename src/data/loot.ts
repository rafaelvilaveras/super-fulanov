import type { Rules } from './difficulty';
import { ITEMS } from './items';
import { randomWeapon, type WeaponId } from './weapons';

// O que cai na campanha: dos objetos do cenário quebrados (systems/Clutter.ts), na sorte, com o balanço dos itens das arenas do
// PvP; e dos monstros, que derrubam sempre o mesmo item (`drop` em data/monsters.ts). Quanto vem em cada um, a dificuldade diz.

/** Chance de cair algo */
export const LOOT_CHANCE = 0.3;

/** Itens de vida; como as armas nas arenas, quanto mais forte, mais raro (peso = 1 / quanto cura) */
const HEALTH = ['health5', 'health25', 'health50', 'mega'];
/** No Ato 2, no lugar da munição */
const DUEL = ['fury', 'meat'];

/**
 * O punhado de munição que sai de um objeto quebrado, no FÁCIL (de, até). Rende mais ou menos o mesmo dano em qualquer arma: uma
 * das que atiram depressa gasta três balas num piscar de olhos, e um foguete sozinho já derruba alguém
 */
const HANDFUL: Partial<Record<WeaponId, readonly [number, number]>> = {
  mg: [12, 18],
  shotgun: [3, 4],
  dshotgun: [2, 3],
  grenade: [1, 2],
  rocket: [1, 2],
  lightning: [20, 30],
  rail: [2, 3],
  plasma: [8, 12],
};

const often = (id: string) => 1 / ITEMS[id].respawn;
const healing = (id: string) => (ITEMS[id] as { amount: number }).amount;

function rare(ids: string[], power: (id: string) => number) {
  let roll = Math.random() * ids.reduce((sum, id) => sum + 1 / power(id), 0);
  return ids.find((id) => (roll -= 1 / power(id)) <= 0) ?? ids[0];
}

/** Sorteia o item que cai (null: nada); `guns` = as armas de fogo que ele tem */
export function rollLoot(act: number, guns: WeaponId[]): string | null {
  if (Math.random() >= LOOT_CHANCE) return null;
  const loads = guns.filter((id) => `a-${id}` in ITEMS);
  // Vida ou munição: aparece mais a que volta antes nas arenas
  const [life, load] = [often('health5'), act === 2 || loads.length ? often('a-mg') : 0];
  if (Math.random() * (life + load) < life) return rare(HEALTH, healing);
  return act === 2 ? DUEL[Math.floor(Math.random() * DUEL.length)] : `a-${randomWeapon(loads)}`;
}

/** Quanto vem no que caiu: um punhado de munição de um objeto (`scrap`), ou uma parte do que o item dá; a vida não muda */
export function lootAmount(id: string, { scraps, spoils }: Rules, scrap = false): number | undefined {
  const def = ITEMS[id];
  if (def.kind !== 'ammo' && def.kind !== 'fury' && def.kind !== 'meat') return undefined;
  const handful = scrap && def.kind === 'ammo' && HANDFUL[def.weapon];
  if (!handful) return Math.max(1, Math.round(def.amount * spoils));
  const [few, many] = handful;
  return Math.max(1, Math.round((few + Math.random() * (many - few)) * scraps));
}
