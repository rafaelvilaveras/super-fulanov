import Phaser from 'phaser';
import { PLAYER } from '../config';
import { ACT2, actOf, CAMPAIGN, MAP_KEYS, START } from '../data/rooms';
import { mkPowerup, WEAPON_PHASE } from '../data/campaign';
import { MAX_WEAPON_LEVEL, type WeaponId } from '../data/weapons';
import { POWERUPS } from '../data/powerups';
import type { Arsenal } from '../combat/Arsenal';
import type { RoomTarget } from './Rooms';
import { decodeExplored, encodeExplored } from './Minimap';
import { loadSave, writeSave, type LevelSave } from './Save';

// Estado que sobrevive à troca de sala, guardado no registry global do jogo.
// Mudanças disparam eventos em `registry.events` (`setdata` na primeira vez, `changedata` depois); o HUD escuta.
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
  registry.set('ngPlus', save?.ngPlus ?? 0);
  // Save de um mapa que não existe mais (salas da campanha antiga): começa do início
  if (!save || !(MAP_KEYS as readonly string[]).includes(save.room)) return START;
  // Gravado ao sair do Covil, antes da queda: o Ato 2 começa na praia
  if (actOf(save.room) === 2 && !save.powerups.includes(ACT2_FLAG)) return { room: ACT2[0], spawn: 'start' };
  return { room: save.room, spawn: save.spawn };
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
    ngPlus: ngPlus(registry),
    cleared: loadSave()?.cleared ?? false,
  });
}

// ---------- Novo Jogo+ ----------
/** Volta atual do Novo Jogo+ (0 = primeira) */
export const ngPlus = (registry: Registry) => (registry.get('ngPlus') as number | undefined) ?? 0;
/** Inimigos a cada volta: +50% de vida e +25% do dano que o jogador leva */
export const ngEnemyHpMult = (n: number) => 1 + 0.5 * n;
export const ngDamageMult = (n: number) => 1 + 0.25 * n;

/**
 * Venceu o jogo: marca no save (o título passa a oferecer o NOVO JOGO+). A última fase não tem altar depois do chefe, então
 * o que foi feito desde o último é guardado aqui (sem isso a medalha dela nunca ganharia o lacre dos 100%); quem continuar
 * volta a esse altar.
 */
export function markGameCleared(registry: Registry) {
  const last = loadSave();
  if (!last) return;
  saveGame(registry, last.room, last.spawn);
  const save = loadSave();
  if (save) writeSave({ ...save, cleared: true });
}

/** Tanques de vida de cada ato */
const HP_UPS = [['hpUp1', 'hpUp2', 'hpUp3', 'hpUp4', 'hpUp5'], ['hpUp6', 'hpUp7', 'hpUp8', 'hpUp9', 'hpUp10']];
const hpOfAct = (powerups: string[], act: number) => PLAYER.maxHp + PLAYER.hpUpAmount * HP_UPS[act - 1].filter((id) => powerups.includes(id)).length;

/**
 * Começa o Novo Jogo+ a partir do save vencido: volta à primeira fase com as habilidades e os upgrades achados
 * (tanques, armaduras, Mk II das armas), mas sem armas, portões ou fases feitas; os inimigos ficam mais fortes.
 */
export function startNewGamePlus() {
  const save = loadSave();
  if (!save) return;
  const keep = save.powerups.filter((id) => id !== ACT2_FLAG);
  writeSave({
    room: CAMPAIGN[0],
    spawn: 'start',
    maxHp: hpOfAct(keep, 1),
    powerups: keep,
    arsenal: {},
    levels: {},
    explored: {},
    ngPlus: (save.ngPlus ?? 0) + 1,
    cleared: false,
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
  // Cheat UPGRADES: todas no Mk III (os dois atos)
  if (hasPowerup(registry, MAX_UPGRADES)) return MAX_WEAPON_LEVEL;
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

/** Armaduras (power-ups armor1..armor3 no Ato 1, abyss1..abyss3 no Ato 2): cada uma achada sobe um nível */
export const ARMOR_IDS = ['armor1', 'armor2', 'armor3'];
export const ABYSS_IDS = ['abyss1', 'abyss2', 'abyss3'];
/** Ato atual da campanha (registry 'act', posto pela GameScene ao montar a sala) */
export const currentAct = (registry: Registry) => (registry.get('act') as number | undefined) ?? 1;
export const armorLevel = (registry: Registry) => {
  const forced = (registry.get('cheats') as { armor?: number } | undefined)?.armor ?? 0;
  const ids = currentAct(registry) === 2 ? ABYSS_IDS : ARMOR_IDS;
  return forced || ids.filter((id) => hasPowerup(registry, id)).length;
};

/** Marca de que o jogador já passou para o Ato 2 (fica nos power-ups e vai no save) */
const ACT2_FLAG = 'act2';
export const crossedToAct2 = (registry: Registry) => hasPowerup(registry, ACT2_FLAG);
/**
 * Entrando numa sala: guarda o ato no registry. Na primeira entrada no Ato 2 o Fulanov perde os upgrades de vida e a
 * armadura (as habilidades, como o pulo duplo, ficam; as armas de fogo só existem no Ato 1). Devolve true nessa primeira vez.
 */
export function enterRoomAct(registry: Registry, room: string) {
  const act = actOf(room);
  registry.set('act', act);
  if (act !== 2 || hasPowerup(registry, ACT2_FLAG)) return false;
  addPowerup(registry, ACT2_FLAG);
  // Vida volta a 100 (mais os tanques do Ato 2 já achados, no Novo Jogo+)
  const maxHp = hpOfAct(getPowerups(registry), 2);
  setMaxHp(registry, maxHp);
  registry.set('hp', maxHp);
  return true;
}

/** Marca do cheat UPGRADES nos power-ups: todas as armas no Mk III (vai no save; RESETUPGRADES tira) */
const MAX_UPGRADES = 'upgrades-max';

/**
 * Dá todos os upgrades (cheat UPGRADES): pulo duplo e investida, Mk II/III de todas as armas, lâminas e braços, os 10 tanques de vida,
 * armaduras e patentes. A vida máxima fica a do ato atual com os tanques dele.
 */
export function grantAllUpgrades(registry: Registry) {
  const owned = new Set(getPowerups(registry));
  const all = Object.entries(POWERUPS)
    .filter(([, p]) => p.kind === 'ability' || p.kind === 'hpUp' || p.kind === 'weaponUp' || p.kind === 'armorUp')
    .map(([id]) => id);
  registry.set('powerups', [...owned, ...[...all, MAX_UPGRADES].filter((id) => !owned.has(id))]);
  setMaxHp(registry, hpOfAct(getPowerups(registry), currentAct(registry)));
}

/**
 * Tira todos os upgrades achados (Mk II das armas, tanques de vida, armaduras) e os 100% das fases:
 * os itens voltam aos segredos (cheat RESETUPGRADES, para testar).
 */
export function resetUpgrades(registry: Registry) {
  const isUpgrade = (id: string) => id === MAX_UPGRADES || id.startsWith('mk-') || id.startsWith('hpUp') || ARMOR_IDS.includes(id) || ABYSS_IDS.includes(id);
  registry.set('powerups', getPowerups(registry).filter((id) => !isUpgrade(id)));
  const levels = (registry.get('levels') as Record<string, LevelSave> | undefined) ?? {};
  for (const st of Object.values(levels)) st.complete = false;
  setMaxHp(registry, PLAYER.maxHp);
}
