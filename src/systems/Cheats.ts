import Phaser from 'phaser';
import { MAX_WEAPON_LEVEL } from '../data/weapons';
import type { Player } from '../entities/Player';
import { isCheatKey } from '../scenes/CheatScene';
import { WEAPON_IDS } from '../art/sprites';

// Cheats do console (tecla de aspas), na campanha e no treino. Ficam no registry: valem até NOCHEAT.
const CHEATS = 'cheats';

export interface CheatState {
  god: boolean;
  noclip: boolean;
  /** Nível forçado em todas as armas (1 Mk II, 2 Mk III); 0 = o nível de verdade */
  mk: number;
  /** Nível forçado da armadura (1 a 3); 0 = o de verdade */
  armor: number;
}

/** O que cada cena faz com os cheats de upgrade */
export interface CheatHooks {
  /** Põe armas e armadura de volta no nível de verdade (campanha: upgrades achados; treino: tudo normal) */
  realLevels: () => void;
  /** Tira os upgrades achados (RESETUPGRADES) */
  resetUpgrades: () => void;
}

export function cheatState(registry: Phaser.Data.DataManager): CheatState {
  let c = registry.get(CHEATS) as Partial<CheatState> | undefined;
  if (!c) registry.set(CHEATS, (c = {}));
  c.god ??= false;
  c.noclip ??= false;
  c.mk ??= 0;
  c.armor ??= 0;
  return c as CheatState;
}

/** Nível forçado pelo cheat MK2/MK3 (0 = nenhum) */
export const forcedWeaponLevel = (registry: Phaser.Data.DataManager) => cheatState(registry).mk;

/** Liga o console numa cena de jogo. `canOpen`: se agora pode abrir. */
export function setupCheats(scene: Phaser.Scene, player: Player, canOpen: () => boolean, hooks: CheatHooks) {
  const apply = () => {
    const c = cheatState(scene.registry);
    player.god = c.god;
    player.arsenal.infinite = c.god;
    player.setNoclip(c.noclip);
    // O de verdade primeiro; os cheats de nível mandam por cima
    hooks.realLevels();
    if (c.mk) for (const id of WEAPON_IDS) player.arsenal.setLevel(id, c.mk);
    if (c.armor) player.setArmorLevel(c.armor);
  };
  apply();
  scene.input.keyboard!.on('keydown', (e: KeyboardEvent) => {
    if (!isCheatKey(e) || !canOpen() || scene.scene.isActive('Pause')) return;
    e.preventDefault();
    scene.scene.pause();
    scene.scene.launch('Cheat', { target: scene.scene.key, run: (command: string) => runCheat(scene.registry, command, apply, hooks) });
  });
}

const MK_NAMES = ['', 'MK II', 'MK III'];

/** Lista dos cheats (AJUDA / CHEATS) */
const HELP = [
  'GODMODE        imortal e munição infinita',
  'NOCLIP         2 toques no pulo: voa sem colisão',
  'MK2 / MK3      todas as armas em Mk II / Mk III',
  'ARMOR1..3      armadura I, II ou III (-10/-20/-30% de dano)',
  'RESETUPGRADES  tira Mk II, tanques, armaduras e os 100%',
  'NOCHEAT        desliga todos  ·  CHEATS lista  ·  repetir desliga',
];

/** Comando digitado no console; devolve as linhas de resposta */
function runCheat(registry: Phaser.Data.DataManager, command: string, apply: () => void, hooks: CheatHooks): string[] {
  const c = cheatState(registry);
  const on = (v: boolean) => (v ? 'LIGADO' : 'DESLIGADO');
  // "mk2", "mk-2", "mk ii", "mkii" valem todos
  const word = command.toLowerCase().replace(/[^a-z0-9]/g, '');
  const mk = { mk2: 1, mkii: 1, mk3: 2, mkiii: 2 }[word];
  if (mk !== undefined) {
    c.mk = c.mk === mk ? 0 : Math.min(mk, MAX_WEAPON_LEVEL);
    apply();
    return [c.mk ? `${MK_NAMES[mk]} LIGADO em todas as armas` : `${MK_NAMES[mk]} DESLIGADO: armas no nível normal`];
  }
  // "armor2", "armadura2", "armor ii"...
  const armor = { armor1: 1, armori: 1, armadura1: 1, armor2: 2, armorii: 2, armadura2: 2, armor3: 3, armoriii: 3, armadura3: 3 }[word];
  if (armor !== undefined) {
    c.armor = c.armor === armor ? 0 : armor;
    apply();
    const name = ['', 'I', 'II', 'III'][armor];
    return [c.armor ? `ARMADURA ${name} LIGADA (-${armor * 10}% de dano)` : `ARMADURA ${name} DESLIGADA: armadura de verdade`];
  }
  switch (word) {
    case 'ajuda':
    case 'help':
    case 'cheats':
    case 'lista':
      return HELP;
    case 'resetupgrades':
    case 'resetupgrade':
    case 'noupgrades':
      c.mk = 0;
      c.armor = 0;
      hooks.resetUpgrades();
      apply();
      return ['UPGRADES ZERADOS: armas normais, sem armadura, vida máxima 100', 'Os itens voltam aos segredos ao recarregar a fase'];
    case 'godmode':
      c.god = !c.god;
      apply();
      return [`GODMODE ${on(c.god)}`];
    case 'noclip':
      c.noclip = !c.noclip;
      apply();
      return [`NOCLIP ${on(c.noclip)}${c.noclip ? ': aperte pulo duas vezes para voar' : ''}`];
    case 'nocheat':
      c.god = false;
      c.noclip = false;
      c.mk = 0;
      c.armor = 0;
      apply();
      return ['CHEATS DESLIGADOS'];
    default:
      return [`comando desconhecido: ${command} (CHEATS lista os comandos)`];
  }
}
