// Arsenal do Fulanov. Números na escala de 100 de vida; distâncias em px do mundo (1 tile = 32 px).

export type WeaponId =
  | 'pistol'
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
  /** Cor para onde os tiros puxam com o upgrade (padrão: brasa; magias do Ato 2: turquesa) */
  mkColor?: number;
  /** Alcance (hitscan, feixe e corpo a corpo) */
  range?: number;
  /** Chicote (corpo a corpo): acerta tudo numa linha à frente até `range`, que cresce `reachUp` px por nível */
  whip?: boolean;
  reachUp?: number;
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
  // Pistola: arma reserva (DPS 25, bem abaixo da Metralhadora, ~89), munição infinita; inicial do Ato 1, do treino e do PvP.
  // No Ato 2 não existe (o Chicote faz o papel).
  pistol: {
    id: 'pistol', name: 'Pistola', slot: 1, kind: 'hitscan',
    damage: 10, cooldown: 400, startAmmo: Infinity, maxAmmo: Infinity, knockback: 0.6, color: 0xffe0a0,
    range: 640, spread: 1.5, barrel: 23,
  },
  // Serra: saiu do jogo (2026-12-10). O id ficou só para o Chicote de Maré do Ato 2 (MAGIC.saw, ACT2_ONLY)
  saw: {
    id: 'saw', name: 'Serra', slot: 1, kind: 'melee',
    damage: 9, cooldown: 100, startAmmo: Infinity, maxAmmo: Infinity, knockback: 0.3, color: 0xf4f4f4,
    range: 32, barrel: 20,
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
};

/** Cor dos upgrades das magias (pérolas acesas, veias turquesa) */
const TIDE = 0x7ff0e0;
/**
 * Magias do Ato 2 (Cidade afogada): cada arma do Ato 1 vira uma magia de coral na mesma tecla e com o mesmo
 * papel, um pouco mais forte (o Fulanov recomeça o ato sem upgrades). Só na campanha (Arsenal.useDefs).
 */
export const MAGIC: Record<WeaponId, WeaponDef> = {
  // A Pistola não existe no Ato 2 (ACT1_ONLY); a entrada só completa o tipo
  pistol: { ...WEAPONS.pistol },
  // Chicote de verdade: golpe que estala à frente e pega tudo na linha (Mk II/III: mais longe e mais forte)
  saw: {
    ...WEAPONS.saw, name: 'Chicote de Maré', damage: 26, cooldown: 420, knockback: 1.4, range: 112, reachUp: 32, whip: true,
    color: 0x7ff0e0, mkColor: TIDE,
  },
  shotgun: { ...WEAPONS.shotgun, name: 'Leque de Gelo', barrel: 22, damage: 8, range: 560, spread: 5, color: 0xa8f0ff, mkColor: TIDE },
  dshotgun: { ...WEAPONS.dshotgun, name: 'Rajada de Granizo', damage: 9, range: 380, color: 0xc8f4ff, mkColor: TIDE },
  mg: { ...WEAPONS.mg, name: 'Agulhas de Coral', barrel: 33, damage: 9, cooldown: 95, range: 820, color: 0xf08a7a, mkColor: TIDE },
  grenade: {
    ...WEAPONS.grenade, name: 'Bolhas Abissais', damage: 85, color: 0x7ff0e0, mkColor: TIDE,
    barrel: 25, texture: 'bubble', speed: 400, bounce: 0.7, splash: { damage: 75, radius: 88 },
  },
  rocket: {
    ...WEAPONS.rocket, name: 'Torpedo de Tinta', damage: 95, color: 0x9a7ae0, mkColor: TIDE,
    barrel: 27, texture: 'ink', speed: 640, splash: { damage: 75, radius: 88 },
  },
  lightning: { ...WEAPONS.lightning, name: 'Enguia', barrel: 31, damage: 5, pierce: 0.6, color: 0x9af0ff, mkColor: TIDE },
  rail: { ...WEAPONS.rail, name: 'Arpão de Corrente', barrel: 36, damage: 100, cooldown: 1400, color: 0x7ff0e0, mkColor: TIDE },
  plasma: {
    ...WEAPONS.plasma, name: 'Orbe Bioluminescente', damage: 12, cooldown: 115, color: 0x7ff0e0, mkColor: TIDE,
    barrel: 25, texture: 'orb', splash: { damage: 8, radius: 30 },
  },
  disintegrator: { ...WEAPONS.disintegrator, name: 'Vórtice', barrel: 25, color: 0x7ff0e0, mkColor: TIDE, texture: 'vortex' },
};

// Ato da campanha em jogo (a GameScene põe ao montar a sala e volta a 1 ao sair): decide nomes e desenhos
let act = 1;
export const setWeaponAct = (a: number) => (act = a);
export const weaponAct = () => act;
/** Skin das armas do Ato 1 (cheat MARINE): '' = normal; a cena que liga desliga no SHUTDOWN */
let skin: '' | 'marine' = '';
export const setWeaponSkin = (s: '' | 'marine') => (skin = s);
export const weaponSkin = () => (act === 2 ? '' : skin);
/** Nomes das armas com a skin do fuzileiro (scripts/art/marine.mjs) */
const MARINE_NAMES: Record<WeaponId, string> = {
  pistol: 'Pistola de Projéteis',
  saw: 'Espada-serra',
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
/** Definições do ato atual (Ato 1 / PvP: WEAPONS; Ato 2: MAGIC) */
export const activeWeapons = () => (act === 2 ? MAGIC : WEAPONS);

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
 * (Desintegrador/Vórtice) às vezes ganha a carga.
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

/** Sorteia uma arma (sem a Serra, que todos já têm): quanto mais forte, mais rara (peso = 1 / força). */
export function randomWeapon(): WeaponId {
  const pool = Object.values(WEAPONS).filter((w) => w.id !== 'saw' && w.id !== 'pistol');
  const weights = pool.map((w) => 1 / weaponPower(w));
  let roll = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pool[i].id;
  }
  return pool[0].id;
}

/** Armas que só existem no Ato 1 (e no PvP/treino): no Ato 2 saem do arsenal */
export const ACT1_ONLY: WeaponId[] = ['pistol'];
/** Armas que só existem no Ato 2: o id 'saw' é o Chicote de Maré (a Serra saiu do jogo) */
export const ACT2_ONLY: WeaponId[] = ['saw'];
/** A arma existe neste ato? */
export const inAct = (id: WeaponId, act: number) => !(act === 2 ? ACT1_ONLY : ACT2_ONLY).includes(id);

/** Teclas na ordem do teclado: 1..9 e depois o 0 */
export const SLOT_ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
/** Posição da tecla na fila (o 0 é a última) */
export const slotRank = (slot: number) => (slot === 0 ? 10 : slot);

/** Ordem de preferência ao trocar de arma automaticamente (munição acabou) */
export const WEAPON_ORDER: WeaponId[] = [
  'disintegrator', 'rocket', 'rail', 'lightning', 'plasma', 'dshotgun', 'shotgun', 'grenade', 'mg', 'pistol', 'saw',
];

/** Níveis de upgrade (campanha): 0 = normal, 1 = Mk II, 2 = Mk III */
export const MAX_WEAPON_LEVEL = 2;
/** Multiplicador de dano de cada nível */
export const WEAPON_LEVEL_MULT = [1, 1.25, 1.5];
/** Cor dos tiros em cada nível: o Mk II puxa a cor da arma para o ciano das armas modernas (as magias usam mkColor), o Mk III é a cor pura */
export function levelColor(color: number, level: number, ember = 0x5ae8ff) {
  if (!level) return color;
  const t = level === 1 ? 0.6 : 1;
  const ch = (c: number, s: number) => (c >> s) & 255;
  const mixed = (s: number) => Math.round(ch(color, s) + (ch(ember, s) - ch(color, s)) * t);
  return (mixed(16) << 16) | (mixed(8) << 8) | mixed(0);
}
const MK_LABEL = ['', ' Mk II', ' Mk III'];
/** Nome da arma com o nível (ex.: "Escopeta Mk II") */
export const weaponName = (id: WeaponId, level = 0) =>
  (weaponSkin() === 'marine' ? MARINE_NAMES[id] : activeWeapons()[id].name) + (MK_LABEL[level] ?? '');
