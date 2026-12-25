import type Phaser from 'phaser';
import type { MonsterKind } from '../../data/monsters';
import { Abomination } from './Abomination';
import type { Enemy, EnemyContext } from './Enemy';
import { Ghoul } from './Ghoul';
import { Brute, Carcass, Larva } from './Monsters';
import { Spitter } from './Spitter';
import { Angler, Banshee, Barnacle, BellCrab, Drowned, Eel, Jelly } from './Drowned';
import { TideMother } from './TideMother';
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
  drowned: (s, x, y, c) => new Drowned(s, x, y, c),
  crab: (s, x, y, c) => new BellCrab(s, x, y, c),
  jelly: (s, x, y, c) => new Jelly(s, x, y, c),
  eel: (s, x, y, c) => new Eel(s, x, y, c),
  barnacle: (s, x, y, c) => new Barnacle(s, x, y, c),
  banshee: (s, x, y, c) => new Banshee(s, x, y, c),
  angler: (s, x, y, c) => new Angler(s, x, y, c),
  tidemother: (s, x, y, c) => new TideMother(s, x, y, c),
};

/** Cria o monstro do tipo pedido (tipo desconhecido: null) */
export function createEnemy(kind: string, scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext): Enemy | null {
  return ENEMIES[kind as MonsterKind]?.(scene, x, y, ctx) ?? null;
}

export { FORM, FormBoss, HUD_BOSS, type HudBoss } from './FormBoss';
export { Enemy, type EnemyContext } from './Enemy';
export { Pack } from './Pack';
