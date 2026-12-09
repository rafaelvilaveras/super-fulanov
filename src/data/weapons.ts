// Arsenal do Fulanov. Números na escala de 100 de vida; distâncias em px do mundo (1 tile = 32 px).

export type WeaponId =
  | 'saw'
  | 'mg'
  | 'shotgun'
  | 'dshotgun'
  | 'grenade'
  | 'rocket'
  | 'lightning'
  | 'rail'
  | 'plasma'
  | 'disintegrator';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  /** Tecla numérica que seleciona a arma (0 vem depois do 9) */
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
  /** Nível de upgrade (campanha): 1 Mk II, 2 Mk III; muda o dano, a cor e o desenho dos tiros */
  level?: number;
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
// ou ~1,5-2 s de fogo contínuo, para dar tempo de reagir e trocar tiro. Só o Desintegrador mata de uma vez.
export const WEAPONS: Record<WeaponId, WeaponDef> = {
  // Arma básica de todo mundo (campanha e PvP): corpo a corpo, munição infinita, dano contínuo
  saw: {
    id: 'saw', name: 'Serra', slot: 1, kind: 'melee',
    damage: 9, cooldown: 100, startAmmo: Infinity, maxAmmo: Infinity, knockback: 0.3, color: 0xf4f4f4,
    range: 32,
  },
  mg: {
    id: 'mg', name: 'Metralhadora', slot: 4, kind: 'hitscan',
    damage: 7, cooldown: 100, startAmmo: 100, maxAmmo: 200, knockback: 1, color: 0xffcd75,
    range: 800, spread: 3,
  },
  // Cano único: primeira arma da campanha. Bem mais precisa e com menos dano que a Dupla
  shotgun: {
    id: 'shotgun', name: 'Escopeta', slot: 2, kind: 'hitscan',
    damage: 6, cooldown: 700, startAmmo: 15, maxAmmo: 200, knockback: 0.7, color: 0xef7d57,
    range: 520, pellets: 6, spread: 4,
  },
  // Cano duplo: chumbo aberto e pesado de perto
  dshotgun: {
    id: 'dshotgun', name: 'Escopeta Dupla', slot: 3, kind: 'hitscan',
    damage: 7, cooldown: 1000, startAmmo: 10, maxAmmo: 200, knockback: 1, color: 0xef7d57,
    range: 360, pellets: 11, spread: 12,
  },
  grenade: {
    id: 'grenade', name: 'Lança-granadas', slot: 5, kind: 'projectile',
    damage: 70, cooldown: 800, startAmmo: 10, maxAmmo: 200, knockback: 1, color: 0x38b764,
    texture: 'grenade', speed: 440, gravity: true, bounce: 0.55, lifetime: 2500, hitbox: 8,
    splash: { damage: 60, radius: 80 },
  },
  rocket: {
    id: 'rocket', name: 'Lança-foguetes', slot: 6, kind: 'projectile',
    damage: 80, cooldown: 800, startAmmo: 5, maxAmmo: 200, knockback: 1.2, color: 0xef7d57,
    texture: 'rocket', speed: 600, lifetime: 3000, hitbox: 8,
    splash: { damage: 60, radius: 80 },
  },
  lightning: {
    id: 'lightning', name: 'Raio', slot: 7, kind: 'beam',
    damage: 4, cooldown: 50, startAmmo: 100, maxAmmo: 200, knockback: 0.6, color: 0x73eff7,
    range: 4000, // sem limite prático: vai até a parede
    pierce: 0.5, // atravessa alvos; cada um que fica para trás leva metade do anterior
  },
  rail: {
    id: 'rail', name: 'Trilho', slot: 8, kind: 'hitscan',
    damage: 80, cooldown: 1500, startAmmo: 10, maxAmmo: 200, knockback: 0.5, color: 0xa7f070,
    range: 1800,
  },
  plasma: {
    id: 'plasma', name: 'Plasma', slot: 9, kind: 'projectile',
    damage: 10, cooldown: 120, startAmmo: 50, maxAmmo: 200, knockback: 0.8, color: 0x41a6f6,
    texture: 'plasma', speed: 800, lifetime: 1500, hitbox: 8,
    splash: { damage: 6, radius: 28 },
  },
  disintegrator: {
    id: 'disintegrator', name: 'Desintegrador', slot: 0, kind: 'projectile',
    damage: 100, cooldown: 1200, startAmmo: 1, maxAmmo: 1, knockback: 1, color: 0xa7f070,
    // Um tiro só, lento (dá para ver vindo) e com explosão enorme: perto demais, mata quem atirou também
    texture: 'glob', speed: 520, lifetime: 2500, hitbox: 24, instakill: true, singleUse: true,
    splash: { damage: 100, radius: 192 },
  },
};

/**
 * "Força" da arma para o sorteio: o maior entre dano por disparo (num alvo só) e dano por segundo.
 * Quem mata com um acerto (Desintegrador) conta como 600: a mais rara.
 */
export function weaponPower(def: WeaponDef) {
  if (def.instakill) return 600;
  const perShot = def.damage * (def.pellets ?? 1);
  return Math.max(perShot, (perShot * 1000) / def.cooldown);
}

/** Sorteia uma arma (sem a Serra, que todos já têm): quanto mais forte, mais rara (peso = 1 / força). */
export function randomWeapon(): WeaponId {
  const pool = Object.values(WEAPONS).filter((w) => w.id !== 'saw');
  const weights = pool.map((w) => 1 / weaponPower(w));
  let roll = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pool[i].id;
  }
  return pool[0].id;
}

/** Teclas na ordem do teclado: 1..9 e depois o 0 */
export const SLOT_ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
/** Posição da tecla na fila (o 0 é a última) */
export const slotRank = (slot: number) => (slot === 0 ? 10 : slot);

/** Ordem de preferência ao trocar de arma automaticamente (munição acabou) */
export const WEAPON_ORDER: WeaponId[] = [
  'disintegrator', 'rocket', 'rail', 'lightning', 'plasma', 'dshotgun', 'shotgun', 'grenade', 'mg', 'saw',
];

/** Níveis de upgrade (campanha): 0 = normal, 1 = Mk II, 2 = Mk III */
export const MAX_WEAPON_LEVEL = 2;
/** Multiplicador de dano de cada nível */
export const WEAPON_LEVEL_MULT = [1, 1.25, 1.5];
/** Cor dos tiros em cada nível (estilo Brasa): o Mk II puxa a cor da arma para a brasa, o Mk III é brasa pura */
export function levelColor(color: number, level: number) {
  if (!level) return color;
  const ember = 0xff6a20;
  const t = level === 1 ? 0.6 : 1;
  const ch = (c: number, s: number) => (c >> s) & 255;
  const mixed = (s: number) => Math.round(ch(color, s) + (ch(ember, s) - ch(color, s)) * t);
  return (mixed(16) << 16) | (mixed(8) << 8) | mixed(0);
}
const MK_LABEL = ['', ' Mk II', ' Mk III'];
/** Nome da arma com o nível (ex.: "Escopeta Mk II") */
export const weaponName = (id: WeaponId, level = 0) => WEAPONS[id].name + (MK_LABEL[level] ?? '');
