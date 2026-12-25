// Arsenal do Fulanov. Números na escala de 100 de vida; distâncias em px do mundo (1 tile = 32 px).
// Ato 1, PvP e treino: armas de fogo. Ato 2: uma lâmina na mão direita (golpes em data/blades.ts) e a carne da Abominação no
// braço esquerdo, que muda de forma (data/arm.ts).

export const GUN_IDS = ['pistol', 'mg', 'shotgun', 'dshotgun', 'grenade', 'rocket', 'lightning', 'rail', 'plasma', 'disintegrator'] as const;
export const BLADE_IDS = ['greatsword', 'twins', 'maul', 'partisan', 'scythe', 'roundel'] as const;
export const ARM_IDS = ['claw', 'tentacle', 'maw', 'gland'] as const;
export type GunId = (typeof GUN_IDS)[number];
export type BladeId = (typeof BLADE_IDS)[number];
export type ArmId = (typeof ARM_IDS)[number];
export type WeaponId = GunId | BladeId | ArmId;
export const WEAPON_IDS: WeaponId[] = [...GUN_IDS, ...BLADE_IDS, ...ARM_IDS];

const among = <T extends string>(ids: readonly T[]) => (id: string): id is T => (ids as readonly string[]).includes(id);
export const isGun = among(GUN_IDS);
export const isBlade = among(BLADE_IDS);
export const isArm = among(ARM_IDS);
/** A arma existe neste ato? */
export const inAct = (id: WeaponId, act: number) => isGun(id) === (act === 1);

export interface WeaponDef {
  id: WeaponId;
  name: string;
  /** Tecla numérica que seleciona a arma (0 vem depois do 9) */
  slot: number;
  /**
   * projectile: objeto que voa (pode explodir); hitscan: acerta na hora, em linha reta; beam: feixe contínuo;
   * blade e arm: lâmina e braço do Ato 2, que têm golpes próprios (entities/duel/)
   */
  kind: 'projectile' | 'hitscan' | 'beam' | 'blade' | 'arm';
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
  /** Alcance (hitscan e feixe) */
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
  /** Do ombro à ponta da arma (px, na linha da mira): onde nascem os projéteis */
  barrel?: number;
  // Projéteis
  texture?: string;
  speed?: number;
  /** Cai em arco: com o peso do mundo, ou com uma fração dele */
  gravity?: boolean | number;
  bounce?: number;
  lifetime?: number;
  hitbox?: number;
  /** Explosão no impacto (ou ao fim do pavio, nas granadas) */
  splash?: { damage: number; radius: number };
}

/** Lâmina ou forma do braço: não gasta munição; `damage` é o do primeiro golpe, o resto está em data/blades.ts e data/arm.ts */
const own = (kind: 'blade' | 'arm', id: WeaponId, name: string, slot: number, damage: number, color: number): WeaponDef => ({
  id, name, slot, kind, damage, cooldown: 0, startAmmo: Infinity, maxAmmo: Infinity, knockback: 1, color,
});

// Balanceamento: contra quem acabou de nascer (125 de vida), quase toda arma precisa de 2-3 acertos
// ou ~1,5-2 s de fogo contínuo, para dar tempo de reagir e trocar tiro. Só o Desintegrador mata de uma vez.
export const WEAPONS: Record<WeaponId, WeaponDef> = {
  // Pistola: arma reserva (DPS 25, bem abaixo da Metralhadora, ~89), munição infinita; inicial do Ato 1, do treino e do PvP
  pistol: {
    id: 'pistol', name: 'Pistola', slot: 1, kind: 'hitscan',
    damage: 10, cooldown: 400, startAmmo: Infinity, maxAmmo: Infinity, knockback: 0.6, color: 0xffe0a0,
    range: 640, spread: 1.5, barrel: 23,
  },
  mg: {
    id: 'mg', name: 'Metralhadora', slot: 4, kind: 'hitscan',
    damage: 8, cooldown: 90, startAmmo: 100, maxAmmo: 200, knockback: 0.7, color: 0xffcd75,
    range: 800, spread: 2.5, barrel: 30,
  },
  // Cano único: primeira arma da campanha. Bem mais precisa e com menos dano que a Dupla
  shotgun: {
    id: 'shotgun', name: 'Escopeta', slot: 2, kind: 'hitscan',
    damage: 6, cooldown: 700, startAmmo: 15, maxAmmo: 200, knockback: 0.7, color: 0xef7d57,
    range: 520, pellets: 6, spread: 4, barrel: 30,
  },
  // Cano duplo: chumbo aberto e pesado de perto
  dshotgun: {
    id: 'dshotgun', name: 'Escopeta Dupla', slot: 3, kind: 'hitscan',
    damage: 7, cooldown: 1000, startAmmo: 10, maxAmmo: 200, knockback: 1, color: 0xef7d57,
    range: 360, pellets: 11, spread: 12, barrel: 26,
  },
  grenade: {
    id: 'grenade', name: 'Lança-granadas', slot: 5, kind: 'projectile',
    damage: 70, cooldown: 800, startAmmo: 10, maxAmmo: 200, knockback: 1, color: 0x38b764,
    barrel: 26, texture: 'tgrenade', speed: 440, gravity: true, bounce: 0.55, lifetime: 2500, hitbox: 8,
    splash: { damage: 60, radius: 80 },
  },
  rocket: {
    id: 'rocket', name: 'Lança-foguetes', slot: 6, kind: 'projectile',
    damage: 80, cooldown: 800, startAmmo: 5, maxAmmo: 200, knockback: 1.2, color: 0xef7d57,
    barrel: 24, texture: 'trocket', speed: 600, lifetime: 3000, hitbox: 8,
    splash: { damage: 60, radius: 80 },
  },
  lightning: {
    id: 'lightning', name: 'Raio', slot: 7, kind: 'beam',
    damage: 4, cooldown: 50, startAmmo: 100, maxAmmo: 200, knockback: 0.6, color: 0x73eff7,
    barrel: 25,
    range: 4000, // sem limite prático: vai até a parede
    pierce: 0.5, // atravessa alvos; cada um que fica para trás leva metade do anterior
  },
  rail: {
    id: 'rail', name: 'Trilho', slot: 8, kind: 'hitscan',
    damage: 80, cooldown: 1500, startAmmo: 10, maxAmmo: 200, knockback: 0.5, color: 0x5ae8ff,
    range: 1800, barrel: 31,
  },
  plasma: {
    id: 'plasma', name: 'Plasma', slot: 9, kind: 'projectile',
    damage: 10, cooldown: 120, startAmmo: 50, maxAmmo: 200, knockback: 0.8, color: 0x5ae8ff,
    barrel: 26, texture: 'tplasma', speed: 800, lifetime: 1500, hitbox: 8,
    splash: { damage: 6, radius: 28 },
  },
  disintegrator: {
    id: 'disintegrator', name: 'Desintegrador', slot: 0, kind: 'projectile',
    damage: 100, cooldown: 1200, startAmmo: 1, maxAmmo: 1, knockback: 1, color: 0x5ae8ff,
    // Um tiro só, lento (dá para ver vindo) e com explosão enorme: perto demais, mata quem atirou também
    barrel: 26, texture: 'tglob', speed: 520, lifetime: 2500, hitbox: 24, instakill: true, singleUse: true,
    splash: { damage: 100, radius: 192 },
  },
  // Ato 2: lâminas nas teclas 1 a 6, formas do braço em 7, 8, 9 e 0
  greatsword: own('blade', 'greatsword', 'Montante', 1, 26, 0xc8d0d8),
  twins: own('blade', 'twins', 'Degoladoras', 2, 9, 0xc8d0d8),
  maul: own('blade', 'maul', 'Malho', 3, 48, 0xc8d0d8),
  partisan: own('blade', 'partisan', 'Partasana', 4, 20, 0xc8d0d8),
  scythe: own('blade', 'scythe', 'Ceifadeira', 5, 22, 0xc8d0d8),
  roundel: own('blade', 'roundel', 'Rodela', 6, 18, 0xc8d0d8),
  // Cada forma do braço tem a sua cor: carne viva, violeta, osso e ácido
  claw: own('arm', 'claw', 'Garra', 7, 30, 0xd8604e),
  tentacle: own('arm', 'tentacle', 'Tentáculo', 8, 24, 0xa878d8),
  maw: own('arm', 'maw', 'Bocarra', 9, 34, 0xe4d2a4),
  gland: own('arm', 'gland', 'Glândula', 0, 32, 0x9ed83a),
};

// Ato da campanha em jogo (a GameScene põe ao montar a sala e volta a 1 ao sair): decide sons (pés secos ou molhados) e textos
let act = 1;
export const setWeaponAct = (a: number) => (act = a);
export const weaponAct = () => act;
/** Skin das armas do Ato 1 (cheat MARINE): '' = normal; a cena que liga desliga no SHUTDOWN */
let skin: '' | 'marine' = '';
export const setWeaponSkin = (s: '' | 'marine') => (skin = s);
export const weaponSkin = () => skin;
/** Nomes das armas com a skin do fuzileiro (scripts/art/marine.mjs) */
const MARINE_NAMES: Record<GunId, string> = {
  pistol: 'Pistola de Projéteis',
  mg: 'Fuzil de Projéteis',
  shotgun: 'Escopeta de Assalto',
  dshotgun: 'Escopeta Gêmea',
  grenade: 'Lança-granadas Pesado',
  rocket: 'Lança-mísseis',
  lightning: 'Fuzil de Arco',
  rail: 'Fuzil de Agulha',
  plasma: 'Fuzil de Plasma',
  disintegrator: 'Fuzil Térmico',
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

/**
 * Pacote de munição geral (salas secretas da campanha): quanto cada arma ganha, sempre sorteado. A base cai com o
 * dano por disparo (cada bala de foguete vale muito) e um pouco mais com o DPS alto; sai entre ~200 e ~450 de dano
 * em munição, então metralhadora e raio ganham dezenas e foguete/trilho poucas unidades. A arma de um tiro só
 * (Desintegrador) às vezes ganha a carga.
 */
export function ammoPackAmount(def: WeaponDef): number {
  if (def.maxAmmo === Infinity) return 0;
  if (def.instakill) return Math.random() < 0.25 ? 1 : 0;
  const perShot = def.damage * (def.pellets ?? 1) + (def.splash?.damage ?? 0) * 0.5;
  const dps = (perShot * 1000) / def.cooldown;
  const budget = 200 + Math.random() * 250;
  const factor = Math.min(1.4, Math.max(0.6, Math.sqrt(70 / dps)));
  return Math.max(1, Math.round((budget / perShot) * factor));
}

/** Sorteia uma arma de fogo entre `ids` (sem a Pistola, que todos já têm): quanto mais forte, mais rara (peso = 1 / força). */
export function randomWeapon(ids: readonly WeaponId[] = GUN_IDS): WeaponId {
  const pool = ids.map((id) => WEAPONS[id]).filter((w) => w.id !== 'pistol');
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
export const WEAPON_ORDER: GunId[] = ['disintegrator', 'rocket', 'rail', 'lightning', 'plasma', 'dshotgun', 'shotgun', 'grenade', 'mg', 'pistol'];

/** Níveis de upgrade (campanha): 0 = normal, 1 = Mk II, 2 = Mk III */
export const MAX_WEAPON_LEVEL = 2;
/** Multiplicador de dano de cada nível */
export const WEAPON_LEVEL_MULT = [1, 1.25, 1.5];
/** Cor da arma em cada nível: as de fogo vão para o ciano; as lâminas, para o sangue (Mk II) e a brasa (Mk III); o braço só se acende */
export function levelColor({ id, color }: WeaponDef, level: number) {
  if (!level) return color;
  const to = isGun(id) ? 0x5ae8ff : isArm(id) ? 0xffffff : level === 1 ? 0xff4a3a : 0xffa04a;
  const t = isArm(id) ? level * 0.17 : level === 1 ? 0.6 : 1;
  const ch = (c: number, s: number) => (c >> s) & 255;
  const mixed = (s: number) => Math.round(ch(color, s) + (ch(to, s) - ch(color, s)) * t);
  return (mixed(16) << 16) | (mixed(8) << 8) | mixed(0);
}
const MK_LABEL = ['', ' Mk II', ' Mk III'];
/** Nome da arma com o nível (ex.: "Escopeta Mk II") */
export const weaponName = (id: WeaponId, level = 0) =>
  (weaponSkin() === 'marine' && isGun(id) ? MARINE_NAMES[id] : WEAPONS[id].name) + (MK_LABEL[level] ?? '');
