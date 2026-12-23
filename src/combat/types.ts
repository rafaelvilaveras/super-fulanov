import type Phaser from 'phaser';
import type { WeaponId } from '../data/weapons';

/** Do que um alvo ou parede é feito: o som do golpe nele (sons `hit.*` do audio/bank.ts) */
export type Matter = 'flesh' | 'rotten' | 'bone' | 'metal' | 'shield' | 'bronze' | 'shell' | 'jelly' | 'mist' | 'wood' | 'stone';

/** Um golpe: dano + empurrão (px/s) + quem causou. */
export interface Hit {
  /** Quem não pode ser ferido agora zera (o chefe trocando de forma): assim o golpe não tira sangue */
  damage: number;
  instakill?: boolean;
  kx: number;
  ky: number;
  attacker: Target | null;
  /** 'fall': abismo/lava */
  weapon: WeaponId | 'contact' | 'fall';
  /** Dano de explosão (o Escudo anula) */
  splash?: boolean;
  /** Acertou a cabeça (dano dobrado) */
  head?: boolean;
}

/** Qualquer coisa que pode levar tiro: jogadores, inimigos, alvos de treino. */
export interface Target {
  readonly alive: boolean;
  readonly body: Phaser.Physics.Arcade.Body;
  /** Multiplicador do dano que este alvo causa (Dano x3) */
  readonly damageScale?: number;
  /** Tem cabeça: acerto direto no topo do corpo dobra o dano */
  readonly hasHead?: boolean;
  /** Cor dos estilhaços quando morre */
  readonly fxColor?: number;
  /** Cor do sangue (sem: não sangra, ex.: alvos de treino, alavancas) */
  readonly blood?: number;
  /** Do que é feito (sem: carne, ou pedra se não sangra) */
  readonly matter?: Matter;
  /** Time: tiros e explosões não ferem alvos do mesmo time (ex.: monstros entre si) */
  readonly team?: string;
  /** Aplica o golpe. Retorna true se isso matou o alvo. */
  takeHit(hit: Hit): boolean;
}

/** Mesmo time (e com time definido): um não fere o outro */
export const sameTeam = (a: Target | null | undefined, b: Target) => !!a?.team && a.team === b.team;

/** Dano na cabeça */
export const HEAD_MULT = 2;

/** O ponto de altura `y` está na cabeça do alvo? (terço de cima do corpo, um pouco mais) */
export const isHead = (t: Target, y: number) => !!t.hasHead && y <= t.body.y + Math.round(t.body.height * 0.36);

export const bodyContains = (b: Phaser.Physics.Arcade.Body, x: number, y: number) =>
  x >= b.x && x <= b.right && y >= b.y && y <= b.bottom;

export const bodiesOverlap = (a: Phaser.Physics.Arcade.Body, b: Phaser.Physics.Arcade.Body) =>
  a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y;
