import type { Heat } from '../art/heat';
import type { BossForm, Sheet } from '../art/sprites';
import type { Matter } from '../combat/types';
import { MONSTER_ATTACKS, MONSTERS } from './monsters';
import type { WeaponDef } from './weapons';

// Os chefes lutam em três formas, cada uma com a barra cheia, na ordem em que aconteceram: o guerreiro que ele foi, o corpo
// que cresceu dentro da armadura e o fantasma que estava preso na carne. Números em px, px/s e ms.
// O corpo original fica em data/monsters.ts; quem luta é entities/enemies/ (FormBoss e boss/).

/** O que toda forma tem */
export interface Form {
  name: string;
  /** Segunda linha do cartão com o nome */
  line: string;
  /** Folha, prefixo das animações e voz */
  anim: Sheet;
  /** Corpo que leva tiro, com a base na linha dos pés */
  body: readonly [number, number];
  hp: number;
  /** Dano de encostar */
  damage: number;
  /** Cor dos efeitos */
  heat: Heat;
  /** Do que é feito (som do golpe) */
  matter: Matter;
}

/** Forma 1: guerreiro pesado, no chão, que se defende de frente */
export interface Warrior extends Form {
  /** Cor dos efeitos e do rastro do golpe (swipe-great, em scripts/art/flashes.mjs) */
  heat: 'fire' | 'tide';
  speed: number;
  slash: { damage: number; reach: number };
  /** Onda que corre rente ao chão */
  wave: WeaponDef;
  /** Fração do dano que passa pela defesa (de frente e fora de ataque; explosão passa inteira) e do que ela é feita */
  block: number;
  guard: Matter;
  /** Arma que atravessa a defesa, e quantas vezes o dano dela */
  weakTo?: { weapon: string; mult: number };
  /** Arrancada de uma parede à outra: quantas vezes ricocheteia e quanto tempo fica tonto na última; `shut` = fechado por todos os lados */
  rush: { speed: number; damage: number; bounces: number; stun: number; shut: boolean };
  /** Contra quem está logo acima: corte para o alto */
  rise?: { damage: number; height: number };
  /** Contra quem fica no alto: meias-luas miradas... */
  crescent?: WeaponDef;
  /** ...ou badaladas, cada uma um anel de tiros */
  toll?: WeaponDef;
}

/** O fantasma deixa ver um pouco do que está atrás dele */
export const GHOST_ALPHA = 0.85;
/** Forma 3: fantasma que paira por cima do jogador */
export interface Phantom extends Form {
  /** Leque mirado, anel em volta e almas que giram antes de partir */
  shot: WeaponDef;
  ring: WeaponDef;
  soul: WeaponDef;
  /** Mergulho */
  dive: { speed: number; damage: number };
}

export interface Cast {
  warrior: Warrior;
  beast: Form;
  phantom: Phantom;
  /** Folhas das passagens (scripts/art/molt.mjs): do guerreiro ao corpo, do corpo ao fantasma, e o fim */
  molt: BossForm;
  husk: BossForm;
  end: BossForm;
  /** Estilhaços do que o guerreiro vestia */
  shards: 'aco' | 'bronze';
}

/** Corpo original: os números dele já estão no bestiário */
const beast = (kind: 'abomination' | 'tidemother', extra: Pick<Form, 'line' | 'heat'>): Form => {
  const { name, body, hp, damage } = MONSTERS[kind];
  return { name, body, hp, damage, anim: kind, matter: 'flesh', ...extra };
};

export const BOSSES = {
  abomination: {
    warrior: {
      name: 'O CAVALEIRO DA ABOMINAÇÃO',
      line: 'O último que desceu para matá-la',
      anim: 'abomknight',
      body: [34, 88],
      hp: 1100,
      damage: 25,
      heat: 'fire',
      matter: 'metal',
      speed: 130,
      slash: { damage: 34, reach: 100 },
      wave: { ...MONSTER_ATTACKS.shock, damage: 26 },
      block: 0.35,
      guard: 'shield',
      // A armadura conduz o Raio, como a do Cavaleiro Caído
      weakTo: { weapon: 'lightning', mult: 2 },
      rush: { speed: 430, damage: 30, bounces: 0, stun: 1400, shut: false },
      rise: { damage: 30, height: 176 },
      crescent: MONSTER_ATTACKS.crescent,
    },
    beast: beast('abomination', { line: 'A carne não cabia mais na armadura', heat: 'fire' }),
    phantom: {
      name: 'O ESPECTRO DA ABOMINAÇÃO',
      line: 'O que a carne prendia',
      anim: 'abomspecter',
      body: [44, 80],
      hp: 1200,
      damage: 30,
      heat: 'hex',
      matter: 'mist',
      shot: { ...MONSTER_ATTACKS.orb, damage: 18 },
      ring: { ...MONSTER_ATTACKS.orb, damage: 18, speed: 220 },
      soul: { ...MONSTER_ATTACKS.orb, damage: 18, speed: 380, lifetime: 6000 },
      dive: { speed: 580, damage: 38 },
    },
    molt: 'abommolt',
    husk: 'abomhusk',
    end: 'abomend',
    shards: 'aco',
  },
  tidemother: {
    warrior: {
      name: 'A CARAPAÇA DA MÃE DAS MARÉS',
      line: 'O sino que ninguém mais toca',
      anim: 'tidecarapace',
      body: [84, 56],
      hp: 1350,
      damage: 25,
      heat: 'tide',
      matter: 'shell',
      speed: 150,
      slash: { damage: 34, reach: 110 },
      wave: { ...MONSTER_ATTACKS.wave, damage: 26 },
      // O sino segura quase tudo de frente
      block: 0.25,
      guard: 'bronze',
      rush: { speed: 390, damage: 30, bounces: 1, stun: 1500, shut: true },
      toll: { ...MONSTER_ATTACKS.shriek, damage: 14, speed: 230 },
    },
    beast: beast('tidemother', { line: 'Nascida de dentro do bronze', heat: 'tide' }),
    phantom: {
      name: 'O LAMENTO DA MÃE DAS MARÉS',
      line: 'O que o mar não devolveu',
      anim: 'tidelament',
      body: [36, 84],
      hp: 1400,
      damage: 30,
      heat: 'tide',
      matter: 'mist',
      shot: { ...MONSTER_ATTACKS.spine, damage: 18 },
      ring: { ...MONSTER_ATTACKS.shriek, damage: 14, speed: 220 },
      soul: { ...MONSTER_ATTACKS.spine, damage: 18, speed: 440, lifetime: 6000 },
      dive: { speed: 580, damage: 38 },
    },
    molt: 'tidemolt',
    husk: 'tidehusk',
    end: 'tideend',
    shards: 'bronze',
  },
} satisfies Record<string, Cast>;

export type BossKind = keyof typeof BOSSES;
export const isBoss = (kind: string): kind is BossKind => kind in BOSSES;
