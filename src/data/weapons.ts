// Arsenal do Fulanov. Números na escala de 100 de vida; distâncias em px do mundo (1 tile = 16 px).

export type WeaponId =
  | 'blaster'
  | 'saw'
  | 'mg'
  | 'shotgun'
  | 'grenade'
  | 'rocket'
  | 'lightning'
  | 'rail'
  | 'plasma'
  | 'disintegrator';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  /** Tecla numérica que seleciona a arma */
  slot: number;
  /**
   * projectile: objeto que voa (pode explodir); hitscan: acerta na hora, em linha reta;
   * beam: feixe contínuo de curto alcance; melee: corpo a corpo
   */
  kind: 'projectile' | 'hitscan' | 'beam' | 'melee';
  /** Dano direto (por projétil/raio/tique) */
  damage: number;
  /** Tempo entre disparos (ms); segurar o botão atira no ritmo da arma */
  cooldown: number;
  startAmmo: number;
  maxAmmo: number;
  /** Multiplicador do empurrão causado pelo dano */
  knockback: number;
  color: number;
  /** Alcance (hitscan, feixe e corpo a corpo) */
  range?: number;
  /** Projéteis/raios por disparo (escopeta) */
  pellets?: number;
  /** Abertura do disparo em graus (±) */
  spread?: number;
  /** Feixe que atravessa alvos: o dano é multiplicado por isto a cada alvo já atravessado */
  pierce?: number;
  /** Mata com um acerto (direto ou na explosão, inclusive quem atirou) */
  instakill?: boolean;
  /** Some do inventário depois de usar e não é escolhida sozinha ao acabar a munição de outra */
  singleUse?: boolean;
  // Projéteis
  texture?: string;
  speed?: number;
  gravity?: boolean;
  bounce?: number;
  lifetime?: number;
  hitbox?: number;
  /** Explosão no impacto (ou ao fim do pavio, nas granadas) */
  splash?: { damage: number; radius: number };
}

// Balanceamento: contra quem acabou de nascer (125 de vida), quase toda arma precisa de 2-3 acertos
// ou ~1,5-2 s de fogo contínuo, para dar tempo de reagir e trocar tiro. Só a Serra e o Desintegrador matam de uma vez.
export const WEAPONS: Record<WeaponId, WeaponDef> = {
  // Arma padrão da campanha: munição infinita
  blaster: {
    id: 'blaster', name: 'Blaster', slot: 0, kind: 'projectile',
    damage: 12, cooldown: 200, startAmmo: Infinity, maxAmmo: Infinity, knockback: 0.5, color: 0xffcd75,
    texture: 'bolt', speed: 280, lifetime: 550, hitbox: 6,
  },
  saw: {
    id: 'saw', name: 'Serra', slot: 1, kind: 'melee',
    damage: 0, cooldown: 100, startAmmo: 1, maxAmmo: 1, knockback: 0, color: 0xf4f4f4,
    range: 16, instakill: true, singleUse: true,
  },
  mg: {
    id: 'mg', name: 'Metralhadora', slot: 2, kind: 'hitscan',
    damage: 7, cooldown: 100, startAmmo: 100, maxAmmo: 200, knockback: 1, color: 0xffcd75,
    range: 400, spread: 3,
  },
  shotgun: {
    id: 'shotgun', name: 'Escopeta', slot: 3, kind: 'hitscan',
    damage: 7, cooldown: 1000, startAmmo: 10, maxAmmo: 200, knockback: 1, color: 0xef7d57,
    range: 180, pellets: 11, spread: 12,
  },
  grenade: {
    id: 'grenade', name: 'Lança-granadas', slot: 4, kind: 'projectile',
    damage: 70, cooldown: 800, startAmmo: 10, maxAmmo: 200, knockback: 1, color: 0x38b764,
    texture: 'grenade', speed: 220, gravity: true, bounce: 0.55, lifetime: 2500, hitbox: 4,
    splash: { damage: 60, radius: 40 },
  },
  rocket: {
    id: 'rocket', name: 'Lança-foguetes', slot: 5, kind: 'projectile',
    damage: 80, cooldown: 800, startAmmo: 5, maxAmmo: 200, knockback: 1.2, color: 0xef7d57,
    texture: 'rocket', speed: 300, lifetime: 3000, hitbox: 4,
    splash: { damage: 60, radius: 40 },
  },
  lightning: {
    id: 'lightning', name: 'Raio', slot: 6, kind: 'beam',
    damage: 4, cooldown: 50, startAmmo: 100, maxAmmo: 200, knockback: 0.6, color: 0x73eff7,
    range: 2000, // sem limite prático: vai até a parede
    pierce: 0.5, // atravessa alvos; cada um que fica para trás leva metade do anterior
  },
  rail: {
    id: 'rail', name: 'Trilho', slot: 7, kind: 'hitscan',
    damage: 80, cooldown: 1500, startAmmo: 10, maxAmmo: 200, knockback: 0.5, color: 0xa7f070,
    range: 900,
  },
  plasma: {
    id: 'plasma', name: 'Plasma', slot: 8, kind: 'projectile',
    damage: 10, cooldown: 120, startAmmo: 50, maxAmmo: 200, knockback: 0.8, color: 0x41a6f6,
    texture: 'plasma', speed: 400, lifetime: 1500, hitbox: 4,
    splash: { damage: 6, radius: 14 },
  },
  disintegrator: {
    id: 'disintegrator', name: 'Desintegrador', slot: 9, kind: 'projectile',
    damage: 100, cooldown: 1200, startAmmo: 1, maxAmmo: 1, knockback: 1, color: 0xa7f070,
    // Um tiro só, lento (dá para ver vindo) e com explosão enorme: perto demais, mata quem atirou também
    texture: 'glob', speed: 260, lifetime: 2500, hitbox: 12, instakill: true, singleUse: true,
    splash: { damage: 100, radius: 96 },
  },
};

/**
 * "Força" da arma para o sorteio: o maior entre dano por disparo (num alvo só) e dano por segundo.
 * Quem mata com um acerto conta como 300 (Serra, corpo a corpo) ou 600 (Desintegrador, à distância): a mais rara.
 */
export function weaponPower(def: WeaponDef) {
  if (def.instakill) return def.kind === 'melee' ? 300 : 600;
  const perShot = def.damage * (def.pellets ?? 1);
  return Math.max(perShot, (perShot * 1000) / def.cooldown);
}

/** Sorteia uma arma (sem o Blaster): quanto mais forte, mais rara (peso = 1 / força). */
export function randomWeapon(): WeaponId {
  const pool = Object.values(WEAPONS).filter((w) => w.id !== 'blaster');
  const weights = pool.map((w) => 1 / weaponPower(w));
  let roll = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pool[i].id;
  }
  return pool[0].id;
}

/** Ordem de preferência ao trocar de arma automaticamente (munição acabou) */
export const WEAPON_ORDER: WeaponId[] = [
  'disintegrator', 'rocket', 'rail', 'lightning', 'plasma', 'shotgun', 'grenade', 'mg', 'blaster', 'saw',
];
