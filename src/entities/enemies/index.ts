import type Phaser from 'phaser';
import type { MonsterKind } from '../../data/monsters';
import { Abomination } from './Abomination';
import type { Enemy, EnemyContext } from './Enemy';
import { Brute, Carcass, Ghoul, Larva, Spitter } from './Monsters';
import { Fallen, Shooter, Wraith } from './Undead';

type Factory = (scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) => Enemy;

/** Monstros por tipo (o `kind` do objeto "enemy" no mapa). 'crawler' das salas antigas virou a larva. */
const ENEMIES: Record<MonsterKind | 'crawler', Factory> = {
  larva: (s, x, y, c) => new Larva(s, x, y, c),
  crawler: (s, x, y, c) => new Larva(s, x, y, c),
  ghoul: (s, x, y, c) => new Ghoul(s, x, y, c),
  spitter: (s, x, y, c) => new Spitter(s, x, y, c),
  carcass: (s, x, y, c) => new Carcass(s, x, y, c),
  brute: (s, x, y, c) => new Brute(s, x, y, c),
  abomination: (s, x, y, c) => new Abomination(s, x, y, c),
  gunner: (s, x, y, c) => new Shooter(s, x, y, c, 'gunner'),
  sentry: (s, x, y, c) => new Shooter(s, x, y, c, 'sentry'),
  herald: (s, x, y, c) => new Shooter(s, x, y, c, 'herald'),
  fallen: (s, x, y, c) => new Fallen(s, x, y, c),
  wraith: (s, x, y, c) => new Wraith(s, x, y, c),
};

/** Cria o monstro do tipo pedido (tipo desconhecido: null) */
export function createEnemy(kind: string, scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext): Enemy | null {
  return ENEMIES[kind as MonsterKind]?.(scene, x, y, ctx) ?? null;
}

export { Abomination, HUD_BOSS, type HudBoss } from './Abomination';
export { Enemy, type EnemyContext } from './Enemy';
