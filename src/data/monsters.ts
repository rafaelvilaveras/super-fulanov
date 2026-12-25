import type { WeaponDef, WeaponId } from './weapons';

// Bestiário: números dos monstros (px, px/s, ms) e os ataques à distância deles. O que percebem e como andam: data/instincts.ts.
// Vida na escala do jogador (100). speed = passeando; rush = caçando; reach = alcance do golpe (até o meio do corpo do
// jogador); *Up = preparo de cada golpe (quem joga leva uns 400 ms para reagir ao que vê, e um pulo ainda leva 100 para tirá-lo
// do alcance); rest = folga entre um ataque e outro (de, até): a hora do jogador. Quem ataca de longe tem a vantagem da
// distância e descansa uns 2 a 4 s; quem luta de perto, 1 a 2 s, sem largar do jogador. color = estilhaços; blood = sangue.

export const MONSTERS = {
  /** Rasteja atrás do jogador e dá botes, às vezes dois seguidos (again: a chance de emendar) */
  larva: {
    name: 'Larva Pútrida', hp: 50, damage: 15, speed: 50, rush: 122, lunge: 430, lungeRange: 185, lungeUp: 330, again: 0.3, rest: [1200, 2000],
    body: [34, 18], color: 0xc9b38a, blood: 0xb8b060,
  },
  /** Galopa atrás do jogador por onde for; bote por cima, carreira rente ao chão (pega a `graze` px do meio dele), duas garras
   *  (cada uma avança a `stride`) e salto por cima dele (vault). Só os golpes ferem, não encostar nele; depois de cada um, arfa
   *  parado (pant). Nunca recua */
  ghoul: {
    name: 'Carniçal', hp: 90, damage: 20, speed: 182, reach: 44, clawUp: 560, stride: 200, leap: 560, leapRange: 300, leapUp: 520, dash: 400, dashRange: 250, dashUp: 520, graze: 26,
    vault: 250, pant: [460, 620], rest: [1200, 1800], body: [22, 40], color: 0x6f8a6a, blood: 0x5a1a10,
  },
  /** Prevê o jogador (enemies/Habits.ts), enche a garganta e segura a cuspida por até `hold` ms, até a hora em que ele não
   *  escapa; muda de lugar a cada uma */
  spitter: {
    name: 'Cuspidor', hp: 80, damage: 15, speed: 30, rush: 78, keep: [90, 180, 340], spitUp: 430, hold: 620, hop: 330, rest: [2300, 3200], body: [32, 34], color: 0x8ad13a, blood: 0x8ad13a,
  },
  /** Voa em volta; avisa e mergulha para onde o jogador vai, às vezes duas vezes seguidas */
  carcass: {
    name: 'Carcaça Alada', hp: 45, damage: 20, speed: 70, rush: 215, dive: 530, diveUp: 390, again: 0.3, diveAgain: 340, rest: [1400, 2200],
    body: [28, 20], color: 0xa39a82, blood: 0x6a1a18,
  },
  /** Pesado: investe (batendo na parede, fica tonto), cai em cima do jogador (crush), esmurra o chão de perto e arremessa
   *  pedras em quem não alcança. Fora dos golpes, encostar nele machuca menos (touch) */
  brute: {
    name: 'Brutamontes', hp: 320, damage: 32, touch: 14, speed: 45, rush: 94, charge: 500, chargeRange: 380, chargeUp: 540, again: 0.35, chargeAgain: 420, stun: 1300,
    crush: 430, crushRange: 300, crushUp: 520, pound: 74, poundUp: 480, hurl: 940, hurlUp: 580, rest: [1300, 2000], body: [40, 56], color: 0x9a5a5a, blood: 0x8a1018,
  },
  /** Corpo original do chefe do Ato 1 (as outras formas: data/bosses.ts) */
  abomination: { name: 'A ABOMINAÇÃO', hp: 1600, damage: 35, speed: 60, charge: 520, body: [96, 84], color: 0x9a5a5a, blood: 0x8a1018 },
  // Mortos armados: procuram um lugar com linha de tiro (keep: distância mínima, melhor e máxima), miram (windup), atiram
  // (burst tiros a cada interval; a rajada corre atrás do alvo até `track` rad por tiro), trocam de lugar e descansam.
  // Derrubam munição da arma deles ao morrer (drop: id do item em data/items.ts).
  /** Escopeta: rajada de chumbo de perto */
  gunner: {
    name: 'Morto Atirador', hp: 100, damage: 15, speed: 55, rush: 132, keep: [50, 112, 218], windup: 420, burst: 1, interval: 0, track: 0, rest: [2300, 3100],
    body: [20, 42], color: 0x6f8a6a, blood: 0x5a1a10, drop: 'd-shotgun',
  },
  /** Metralhadora: rajadas longas de longe */
  sentry: {
    name: 'Sentinela Morta', hp: 130, damage: 15, speed: 45, rush: 104, keep: [110, 235, 420], windup: 500, burst: 6, interval: 100, track: 0.05, rest: [2600, 3500],
    body: [20, 42], color: 0x6f8a6a, blood: 0x5a1a10, drop: 'd-mg',
  },
  /** Lança-foguetes: tiro lento com explosão, mirado no chão onde o jogador vai pisar */
  herald: {
    name: 'Arauto da Ruína', hp: 190, damage: 20, speed: 40, rush: 88, keep: [140, 270, 470], windup: 640, burst: 1, interval: 0, track: 0, rest: [3000, 4000],
    body: [22, 42], color: 0x6f8a6a, blood: 0x5a1a10, drop: 'd-rocket',
  },
  /** Cavaleiro com escudo: bloqueia tiros de frente (explosão passa); corre de escudo erguido (bash); golpe de espada que
   *  avança, até três seguidos; vira-se devagar (turnMs) e fica aberto depois do golpe (open). A armadura conduz o Raio: leva `lightningMult` vezes o dano dele,
   *  que o escudo não segura */
  fallen: {
    name: 'Cavaleiro Caído', hp: 240, damage: 15, speed: 75, rush: 128, reach: 66, stride: 310, windup: 420, slash: 26, again: 0.35, againUp: 350, open: 560, turnMs: 280, rest: [1100, 1700],
    bash: 330, bashRange: 270, bashUp: 380,
    block: 0.2, lightningMult: 3, body: [24, 44], color: 0x7a7e88, blood: 0x5a1a10, drop: 'health25', dropChance: 0.5,
  },
  // ---------- Ato 2 (Cidade afogada) ----------
  // Os golpes de perto avançam a `stride` px/s.
  /** Persegue por terra e a nado, e agarra: o golpe prende (deixa o jogador lento por `slow` ms) */
  drowned: {
    name: 'Afogado', hp: 130, damage: 18, speed: 40, rush: 124, reach: 60, stride: 280, windup: 430, grab: 22, slow: 1100, leap: 420, leapRange: 215, rest: [1000, 1600],
    body: [22, 40], color: 0x8a9a84, blood: 0x3a4a3a, drop: 'health25', dropChance: 0.3,
  },
  /** O sino o protege (closedMult do dano): corre fechado até perto; abre para a pinçada e fica exposto por `open` ms */
  crab: {
    name: 'Caranguejo-sino', hp: 150, damage: 16, speed: 60, rush: 136, charge: 345, chargeRange: 310, reach: 70, windup: 400, snap: 26, open: 850, rest: [900, 1400],
    closedMult: 0.15, body: [30, 30], color: 0x5e8070, blood: 0x9a4a3a, drop: 'meat', dropChance: 0.5,
  },
  /** Flutua até o jogador; perto, acende e solta uma descarga em volta (raio `radius`) */
  jelly: { name: 'Água-viva', hp: 55, damage: 10, speed: 40, rush: 104, range: 92, windup: 600, pulse: 28, radius: 100, rest: [1500, 2300], body: [26, 26], color: 0x7a6ab8, blood: 0x9a8ad8 },
  /** Escondida num buraco (não leva tiro); os olhos acendem e ela dá o bote em quem vai passar na frente */
  eel: { name: 'Enguia', hp: 80, damage: 24, lunge: 640, range: 250, windup: 340, out: 400, rest: [1200, 1900], body: [22, 14], color: 0x3a4a3e, blood: 0x5a1a10 },
  /** Torreta presa ao chão: ora um leque de espinhos, ora uma rajada que corre atrás do jogador */
  barnacle: { name: 'Craca', hp: 110, damage: 0, sight: 520, windup: 480, rest: [2400, 3300], body: [28, 22], color: 0xa8a090, blood: 0xc8604e, drop: 'fury', dropChance: 0.5 },
  /** Flutua longe; o grito empurra o jogador, de preferência para um fosso ou espinhos */
  banshee: {
    name: 'Carpideira Afogada', hp: 130, damage: 12, speed: 55, rush: 165, windup: 560, rest: [2600, 3500], body: [22, 40], color: 0x9ab0b8, blood: 0x3a4a5a, drop: 'fury', dropChance: 0.5,
  },
  /** Grande; no escuro só se vê a isca; persegue por terra e a nado, com uma mordida pesada */
  angler: {
    name: 'Pescador Abissal', hp: 420, damage: 28, speed: 45, rush: 118, reach: 88, stride: 350, windup: 520, bite: 42, again: 0.3, againUp: 400, rest: [1200, 1900],
    body: [40, 40], color: 0x2a3440, blood: 0x5a1a10, drop: 'health50', dropChance: 0.6,
  },
  /** Corpo original do chefe do Ato 2: ondas, leque de espinhos, redemoinho que puxa, afogados e gêiseres (data/bosses.ts) */
  tidemother: { name: 'A MÃE DAS MARÉS', hp: 2000, damage: 32, speed: 55, pull: 260, body: [96, 92], color: 0x8a9a84, blood: 0x2a5a5a },
  /** Voa de um lado para o outro do jogador e lança orbes arcanos que seguem reto; some e reaparece adiante (blink: folga, ms) */
  wraith: {
    name: 'Espectro', hp: 110, damage: 18, speed: 60, rush: 185, windup: 440, double: 0.4, blink: 3200, rest: [2300, 3100],
    body: [24, 36], color: 0x9a6aff, blood: 0x3a2a4a, drop: 'd-plasma',
  },
} as const;

/** Na fase que abre cada ato, que ensina a jogar, a folga (rest) é tantas vezes maior */
export const LESSON_REST = 1.8;

export type MonsterKind = keyof typeof MONSTERS;

/**
 * Nas mãos do jogador (Ato 2): o leve vem quando puxado e voa quando arremessado; o pesado e o preso ao chão puxam o
 * jogador para eles. Chefes não saem do lugar.
 */
export type Weight = 'light' | 'heavy' | 'rooted' | 'boss';
const WEIGHTS: Partial<Record<MonsterKind, Weight>> = {
  brute: 'heavy', fallen: 'heavy', herald: 'heavy', angler: 'heavy', crab: 'heavy', eel: 'rooted', barnacle: 'rooted', abomination: 'boss', tidemother: 'boss',
};
export const weightOf = (kind: MonsterKind): Weight => WEIGHTS[kind] ?? 'light';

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
  // Escopeta: 4 chumbos de 3 somados num golpe (12 de perto, até ~15 com cabeça; o leque abre e de longe acerta menos).
  // Alcance curto (260): de longe ele precisa se aproximar
  gunner: attack('shotgun', { barrel: 30, kind: 'hitscan', damage: 3, knockback: 0.6, color: 0xef7d57, range: 260, pellets: 4, spread: 7 }),
  // Rajada na linha travada: a 1ª bala que acerta tira 6; a invencibilidade curta (0,5 s) segura as outras
  sentry: attack('mg', { barrel: 30, kind: 'hitscan', damage: 6, knockback: 0.4, color: 0xffcd75, range: 600, spread: 5 }),
  herald: attack('rocket', {
    barrel: 24, kind: 'projectile', damage: 22, knockback: 1, color: 0xef7d57,
    texture: 'rocket', speed: 330, lifetime: 3000, hitbox: 8, splash: { damage: 18, radius: 64 },
  }),
  /** Orbe do Espectro */
  orb: attack('plasma', { kind: 'projectile', damage: 16, knockback: 0.5, color: 0x9a6aff, texture: 'plasma', speed: 300, lifetime: 3000, hitbox: 10 }),
  /** Espinho da Craca */
  spine: attack('spine', { kind: 'projectile', damage: 12, knockback: 0.5, color: 0xc8bea0, texture: 'spine', speed: 420, lifetime: 2500, hitbox: 8 }),
  /** Grito da Carpideira: pouco dano, empurrão forte */
  /** Onda da Mãe das Marés: corre rente ao chão (pular por cima) */
  wave: attack('wave', { kind: 'projectile', damage: 28, knockback: 1.2, color: 0x7ff0e0, texture: 'wave', speed: 340, lifetime: 2600, hitbox: 26 }),
  /** Gêiser que sobe do chão onde as bolhas avisaram */
  geyser: attack('geyser', { kind: 'projectile', damage: 24, knockback: 1, color: 0x7ff0e0, texture: 'geyser', speed: 620, lifetime: 650, hitbox: 18 }),
  shriek: attack('shriek', { kind: 'projectile', damage: 10, knockback: 3, color: 0xe8fffa, texture: 'shriek', speed: 300, lifetime: 2200, hitbox: 22 }),
  /** Cuspida do Cuspidor: mais leve que o mundo, para voar longe sem precisar ser rápida demais para se ver */
  spit: attack('spit', {
    kind: 'projectile', damage: 16, knockback: 0.4, color: 0x8ad13a,
    texture: 'acid', speed: 760, gravity: 0.7, lifetime: 3000, hitbox: 14,
    splash: { damage: 10, radius: 40 },
  }),
  /** Vômito da Abominação */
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
  /** Meia-lua de fogo que o Cavaleiro da Abominação lança com a espada */
  crescent: attack('crescent', {
    kind: 'projectile', damage: 20, knockback: 0.9, color: 0xff8a2e,
    texture: 'crescent', speed: 400, lifetime: 2600, hitbox: 22,
  }),
  /** Pedra que desaba do teto (fase 3 da Abominação) */
  rock: attack('rock', {
    kind: 'projectile', damage: 25, knockback: 0.8, color: 0x7a6a5e,
    texture: 'rock', speed: 60, gravity: true, lifetime: 4000, hitbox: 16,
    splash: { damage: 12, radius: 44 },
  }),
  /** Pedra que o Brutamontes arranca do chão e atira */
  boulder: attack('boulder', {
    kind: 'projectile', damage: 25, knockback: 0.8, color: 0x7a6a5e,
    texture: 'boulder', speed: 60, gravity: true, lifetime: 4000, hitbox: 16,
    splash: { damage: 12, radius: 44 },
  }),
};
