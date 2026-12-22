import type Phaser from 'phaser';
import type { PowerId } from '../data/items';
import type { WeaponId } from '../data/weapons';
import type { Player } from '../entities/Player';

// Dados que o HUD mostra, publicados no registry (o HUD escuta `setdata` e `changedata`).
export const HUD_VITALS = 'hudVitals';
export const HUD_ARSENAL = 'hudArsenal';
export const HUD_POWERS = 'hudPowers';
/** Partida PvP (tempo e placar); null fora do PvP */
export const HUD_MATCH = 'hudMatch';
/** Evento global com uma linha para a lista de abates: `game.events.emit(FEED, texto)` */
export const FEED = 'feed';

export interface HudMatch {
  /** Segundos restantes */
  timeLeft: number;
  fragLimit: number;
  me: string;
  rows: { id: string; name: string; frags: number; deaths: number }[];
}

/** Power-ups ativos: id → segundos restantes */
export type HudPowers = { id: PowerId; seconds: number }[];

export interface HudVitals {
  hp: number;
  maxHp: number;
  armor: number;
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
    scene.registry.set(HUD_VITALS, { hp: vitals.hp, maxHp: vitals.maxHp, armor: vitals.armor } satisfies HudVitals);
  const pushArsenal = () =>
    scene.registry.set(HUD_ARSENAL, { current: arsenal.current, weapons: arsenal.list() } satisfies HudArsenal);
  // Power-ups: atualiza quando muda e a cada meio segundo (contagem regressiva)
  const pushPowers = () =>
    scene.registry.set(
      HUD_POWERS,
      [...player.powers].map(([id, ms]) => ({ id, seconds: Math.ceil(ms / 1000) })) satisfies HudPowers,
    );
  vitals.on('change', pushVitals);
  arsenal.on('change', pushArsenal);
  player.on('powers', pushPowers);
  scene.time.addEvent({ delay: 500, loop: true, callback: () => player.powers.size && pushPowers() });
  pushVitals();
  pushArsenal();
  pushPowers();
}
