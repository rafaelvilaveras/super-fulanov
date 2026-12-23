import type Phaser from 'phaser';
import type { PowerId } from '../data/items';
import type { WeaponId } from '../data/weapons';
import type { Player } from '../entities/Player';
import type { LevelStats } from '../systems/Level';
import { type Aim, HUD_AIM, SHOT } from './Crosshair';

// Dados que o HUD mostra, publicados no registry (o HUD escuta `setdata` e `changedata`).
export const HUD_VITALS = 'hudVitals';
export const HUD_ARSENAL = 'hudArsenal';
export const HUD_POWERS = 'hudPowers';
/** Partida PvP (tempo e placar); null fora do PvP */
export const HUD_MATCH = 'hudMatch';
/** A fase da campanha (nome, números e chaves em mãos); null fora dela */
export const HUD_PHASE = 'hudPhase';
/** Evento global com uma linha para a lista de abates: `game.events.emit(FEED, linha)` */
export const FEED = 'feed';
export type FeedLine =
  string | { killer: string; weapon: WeaponId; victim: string; /** o jogador deste computador matou ou morreu */ mine?: 'kill' | 'death' };
/** Evento global: o coração do jogador bateu (com pouca vida) */
export const HEARTBEAT = 'hud-heartbeat';

export interface HudMatch {
  /** Segundos restantes */
  timeLeft: number;
  fragLimit: number;
  me: string;
  /** `sheet`: folha da roupa (o retrato no placar) */
  rows: { id: string; name: string; sheet: string; frags: number; deaths: number }[];
}

export interface HudPhase {
  room: string;
  stats: () => LevelStats;
  /** Cores das chaves em mãos (KEY_COLORS) */
  keys: () => readonly string[];
}

/** Power-ups ativos: id → segundos restantes */
export type HudPowers = { id: PowerId; seconds: number }[];

export interface HudVitals {
  hp: number;
  maxHp: number;
  armor: number;
  /** Folha da roupa em uso (o retrato) */
  sheet: string;
}

export interface HudArsenal {
  current: WeaponId;
  /** `level`: nível de upgrade (0 normal, 1 Mk II, 2 Mk III) */
  weapons: { id: WeaponId; ammo: number; level: number }[];
}

/** Liga o jogador local ao HUD. */
export function bindHud(scene: Phaser.Scene, player: Player) {
  const { vitals, arsenal } = player;
  const pushVitals = () =>
    scene.registry.set(HUD_VITALS, { hp: vitals.hp, maxHp: vitals.maxHp, armor: vitals.armor, sheet: player.texture.key } satisfies HudVitals);
  const pushArsenal = () => scene.registry.set(HUD_ARSENAL, { current: arsenal.current, weapons: arsenal.list() } satisfies HudArsenal);
  // Power-ups: atualiza quando muda e a cada meio segundo (contagem regressiva)
  const pushPowers = () =>
    scene.registry.set(HUD_POWERS, [...player.powers].map(([id, ms]) => ({ id, seconds: Math.ceil(ms / 1000) })) satisfies HudPowers);
  vitals.on('change', pushVitals);
  player.on('dressed', pushVitals);
  // A mira: abre com o espalhamento da arma e com cada tiro
  scene.registry.set(HUD_AIM, { spread: () => arsenal.def.spread ?? 0 } satisfies Aim);
  player.on('shot', () => scene.game.events.emit(SHOT));
  arsenal.on('change', pushArsenal);
  player.on('powers', pushPowers);
  scene.time.addEvent({ delay: 500, loop: true, callback: () => player.powers.size && pushPowers() });
  pushVitals();
  pushArsenal();
  pushPowers();
}
