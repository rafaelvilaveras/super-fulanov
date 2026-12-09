import Phaser from 'phaser';
import { PLAYER } from '../config';
import { MAP_KEYS, START } from '../data/rooms';
import { mkPowerup, WEAPON_PHASE } from '../data/campaign';
import { MAX_WEAPON_LEVEL, type WeaponId } from '../data/weapons';
import type { Arsenal } from '../combat/Arsenal';
import type { RoomTarget } from './Rooms';
import { decodeExplored, encodeExplored } from './Minimap';
import { loadSave, writeSave, type LevelSave } from './Save';

// Estado que sobrevive à troca de sala, guardado no registry global do jogo.
// Mudanças disparam o evento `changedata-<chave>` em `registry.events` (o HUD escuta).
type Registry = Phaser.Data.DataManager;

/** Carrega o último save (ou um jogo novo) no registry e diz onde o jogador começa. */
export function initState(registry: Registry): RoomTarget {
  const save = loadSave();
  const maxHp = save ? migrateMaxHp(save.maxHp) : PLAYER.maxHp;
  registry.set('maxHp', maxHp);
  registry.set('hp', maxHp);
  registry.set('powerups', [...(save?.powerups ?? [])]);
  registry.set('explored', new Map<string, Uint8Array>());
  registry.set('exploredSaved', { ...(save?.explored ?? {}) });
  // Armas e o estado de cada fase voltam ao que estava no save (morrer desfaz o que veio depois)
  registry.set('arsenal', { ...(save?.arsenal ?? {}) });
  registry.set('levels', structuredClone(save?.levels ?? {}) as Record<string, LevelSave>);
  // Save de um mapa que não existe mais (salas da campanha antiga): começa do início
  const usable = save && (MAP_KEYS as readonly string[]).includes(save.room);
  return usable ? { room: save.room, spawn: save.spawn } : START;
}

/** Saves antigos guardavam a vida em "corações" (5 + 1 por tanque); hoje é escala 100. */
function migrateMaxHp(maxHp: number) {
  return maxHp < 20 ? PLAYER.maxHp + (maxHp - 5) * PLAYER.hpUpAmount : maxHp;
}

/** Grava o progresso atual: o jogador volta no spawn indicado da sala (checkpoint, ou 'start' de uma fase nova). */
export function saveGame(registry: Registry, room: string, spawn: string) {
  const explored: Record<string, string> = { ...(registry.get('exploredSaved') as Record<string, string>) };
  for (const [key, bits] of exploredMap(registry)) explored[key] = encodeExplored(bits);
  writeSave({
    room,
    spawn,
    maxHp: getMaxHp(registry),
    powerups: getPowerups(registry),
    arsenal: { ...((registry.get('arsenal') as Record<string, number> | undefined) ?? {}) },
    levels: structuredClone((registry.get('levels') as Record<string, LevelSave> | undefined) ?? {}),
    explored,
  });
}

const exploredMap = (registry: Registry) => registry.get('explored') as Map<string, Uint8Array>;

/** Blocos já descobertos da sala (minimapa da campanha); o array é alterado no lugar ao explorar */
export function getExplored(registry: Registry, room: string, size: number) {
  const map = exploredMap(registry);
  let bits = map.get(room);
  if (!bits || bits.length !== size) {
    const saved = (registry.get('exploredSaved') as Record<string, string>)[room];
    bits = saved ? decodeExplored(saved, size) : new Uint8Array(size);
    map.set(room, bits);
  }
  return bits;
}

export const getHp = (registry: Registry) => registry.get('hp') as number;
export const getMaxHp = (registry: Registry) => registry.get('maxHp') as number;
export const setHp = (registry: Registry, hp: number) =>
  registry.set('hp', Phaser.Math.Clamp(hp, 0, getMaxHp(registry)));
export const setMaxHp = (registry: Registry, maxHp: number) => registry.set('maxHp', maxHp);

export const getPowerups = (registry: Registry) => registry.get('powerups') as string[];
export const hasPowerup = (registry: Registry, id: string) => getPowerups(registry).includes(id);
export const addPowerup = (registry: Registry, id: string) =>
  registry.set('powerups', [...getPowerups(registry), id]);

/** Nível de upgrade da arma: +1 pelo Mk II achado, +1 pelos 100% da fase dela (até Mk III) */
export function weaponLevel(registry: Registry, id: WeaponId) {
  const levels = (registry.get('levels') as Record<string, LevelSave> | undefined) ?? {};
  const found = hasPowerup(registry, mkPowerup(id)) ? 1 : 0;
  const complete = levels[WEAPON_PHASE[id]]?.complete ? 1 : 0;
  return Math.min(MAX_WEAPON_LEVEL, found + complete);
}

/** Aplica no arsenal os níveis de todas as armas */
export function applyWeaponLevels(registry: Registry, arsenal: Arsenal) {
  // Cheat MK2/MK3 (systems/Cheats.ts) manda em todas as armas enquanto estiver ligado
  const forced = (registry.get('cheats') as { mk?: number } | undefined)?.mk ?? 0;
  for (const id of Object.keys(WEAPON_PHASE) as WeaponId[]) arsenal.setLevel(id, forced || weaponLevel(registry, id));
}

/** Armaduras (power-ups armor1..armor3): cada uma achada sobe um nível */
export const ARMOR_IDS = ['armor1', 'armor2', 'armor3'];
export const armorLevel = (registry: Registry) => {
  const forced = (registry.get('cheats') as { armor?: number } | undefined)?.armor ?? 0;
  return forced || ARMOR_IDS.filter((id) => hasPowerup(registry, id)).length;
};

/**
 * Tira todos os upgrades achados (Mk II das armas, tanques de vida, armaduras) e os 100% das fases:
 * os itens voltam aos segredos (cheat RESETUPGRADES, para testar).
 */
export function resetUpgrades(registry: Registry) {
  const isUpgrade = (id: string) => id.startsWith('mk-') || id.startsWith('hpUp') || ARMOR_IDS.includes(id);
  registry.set('powerups', getPowerups(registry).filter((id) => !isUpgrade(id)));
  const levels = (registry.get('levels') as Record<string, LevelSave> | undefined) ?? {};
  for (const st of Object.values(levels)) st.complete = false;
  setMaxHp(registry, PLAYER.maxHp);
}
