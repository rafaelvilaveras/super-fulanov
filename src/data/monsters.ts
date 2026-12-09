import type { WeaponDef, WeaponId } from './weapons';

// Bestiário: números dos monstros (px, px/s, ms) e os ataques à distância deles.
// Vida na escala do jogador (100); a Serra tira 9 a cada 0,1 s. color = estilhaços; blood = cor do sangue.

export const MONSTERS = {
  /** Rasteja; perto do jogador dá um bote curto */
  larva: { name: 'Larva Pútrida', hp: 50, damage: 15, speed: 50, lunge: 300, lungeRange: 150, body: [34, 18], color: 0xc9b38a, blood: 0xb8b060 },
  /** Corre atrás do jogador e pula obstáculos */
  ghoul: { name: 'Carniçal', hp: 90, damage: 22, speed: 170, jump: 640, sight: 380, body: [22, 40], color: 0x6f8a6a, blood: 0x5a1a10 },
  /** Lento; cospe ácido em arco */
  spitter: { name: 'Cuspidor', hp: 80, damage: 15, speed: 30, range: 440, cooldown: 2200, body: [32, 34], color: 0x8ad13a, blood: 0x8ad13a },
  /** Voa; avisa e mergulha no jogador */
  carcass: { name: 'Carcaça Alada', hp: 45, damage: 20, speed: 70, dive: 440, sight: 320, body: [28, 20], color: 0xa39a82, blood: 0x6a1a18 },
  /** Pesado: prepara uma investida; bate na parede e fica tonto */
  brute: { name: 'Brutamontes', hp: 320, damage: 40, speed: 45, charge: 440, sight: 340, stun: 1300, body: [40, 56], color: 0x9a5a5a, blood: 0x8a1018 },
  /** Chefe da campanha */
  abomination: { name: 'A ABOMINAÇÃO', hp: 1600, damage: 35, speed: 60, charge: 520, body: [96, 84], color: 0x9a5a5a, blood: 0x8a1018 },
  // Mortos armados: param a uma distância (keep), miram (windup) e atiram (burst tiros a cada interval).
  // Derrubam munição da arma deles ao morrer (drop: id do item em data/items.ts).
  /** Escopeta: rajada de chumbo de perto */
  gunner: { name: 'Morto Atirador', hp: 100, damage: 15, speed: 55, sight: 420, keep: 220, windup: 450, burst: 1, interval: 0, cooldown: 1900, body: [20, 42], color: 0x6f8a6a, blood: 0x5a1a10, drop: 'd-shotgun' },
  /** Metralhadora: rajadas longas de longe */
  sentry: { name: 'Sentinela Morta', hp: 130, damage: 15, speed: 45, sight: 560, keep: 380, windup: 550, burst: 5, interval: 110, cooldown: 2400, body: [20, 42], color: 0x6f8a6a, blood: 0x5a1a10, drop: 'd-mg' },
  /** Lança-foguetes: tiro lento com explosão (dá para desviar pulando) */
  herald: { name: 'Arauto da Ruína', hp: 190, damage: 20, speed: 40, sight: 620, keep: 420, windup: 750, burst: 1, interval: 0, cooldown: 2900, body: [22, 42], color: 0x6f8a6a, blood: 0x5a1a10, drop: 'd-rocket' },
  /** Cavaleiro com escudo: bloqueia tiros de frente (explosão passa), golpe de espada de perto */
  fallen: { name: 'Cavaleiro Caído', hp: 240, damage: 15, speed: 75, sight: 380, reach: 56, windup: 380, slash: 32, cooldown: 900, block: 0.2, body: [24, 44], color: 0x7a7e88, blood: 0x5a1a10, drop: 'health25', dropChance: 0.5 },
  /** Voa e lança orbes arcanos que seguem reto */
  wraith: { name: 'Espectro', hp: 110, damage: 18, speed: 110, sight: 520, windup: 450, cooldown: 2100, body: [24, 36], color: 0x9a6aff, blood: 0x3a2a4a, drop: 'd-plasma' },
} as const;

export type MonsterKind = keyof typeof MONSTERS;

/** Ataque de monstro no formato de arma (o Combat cuida do voo, do impacto e da explosão) */
const attack = (id: string, def: Omit<WeaponDef, 'id' | 'name' | 'slot' | 'cooldown' | 'startAmmo' | 'maxAmmo'>): WeaponDef => ({
  id: id as WeaponId, // não é arma do jogador; só aparece no golpe (Hit.weapon)
  name: id,
  slot: 0,
  cooldown: 0,
  startAmmo: Infinity,
  maxAmmo: Infinity,
  ...def,
});

export const MONSTER_ATTACKS = {
  // Ataques dos mortos armados: ids de armas do jogador (som, clarão e cor das armas), números de monstro
  // Escopeta: 4 chumbos de 3 somados num golpe (12 de perto, até ~15 com cabeça; o leque abre e de longe acerta menos)
  gunner: attack('shotgun', { kind: 'hitscan', damage: 3, knockback: 0.6, color: 0xef7d57, range: 460, pellets: 4, spread: 7 }),
  // Rajada na linha travada: a 1ª bala que acerta tira 6; a invencibilidade curta (0,5 s) segura as outras
  sentry: attack('mg', { kind: 'hitscan', damage: 6, knockback: 0.4, color: 0xffcd75, range: 600, spread: 5 }),
  herald: attack('rocket', {
    kind: 'projectile', damage: 22, knockback: 1, color: 0xef7d57,
    texture: 'rocket', speed: 330, lifetime: 3000, hitbox: 8, splash: { damage: 18, radius: 64 },
  }),
  /** Orbe do Espectro */
  orb: attack('plasma', { kind: 'projectile', damage: 16, knockback: 0.5, color: 0x9a6aff, texture: 'plasma', speed: 300, lifetime: 3000, hitbox: 10 }),
  /** Ácido do Cuspidor e do vômito da Abominação */
  acid: attack('acid', {
    kind: 'projectile', damage: 16, knockback: 0.4, color: 0x8ad13a,
    texture: 'acid', speed: 380, gravity: true, lifetime: 3000, hitbox: 14,
    splash: { damage: 10, radius: 40 },
  }),
  /** Onda de choque da pancada da Abominação: corre rente ao chão (pular por cima) */
  shock: attack('shock', {
    kind: 'projectile', damage: 30, knockback: 1, color: 0xff8a2e,
    texture: 'shock', speed: 360, lifetime: 2600, hitbox: 26,
  }),
  /** Pedra que desaba do teto (fase 3 da Abominação) */
  rock: attack('rock', {
    kind: 'projectile', damage: 25, knockback: 0.8, color: 0x7a6a5e,
    texture: 'rock', speed: 60, gravity: true, lifetime: 4000, hitbox: 16,
    splash: { damage: 12, radius: 44 },
  }),
};
