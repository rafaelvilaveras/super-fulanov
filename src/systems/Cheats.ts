import Phaser from 'phaser';
import { MAX_WEAPON_LEVEL, setWeaponSkin, weaponAct } from '../data/weapons';
import type { Player } from '../entities/Player';
import { isCheatKey } from '../scenes/CheatScene';
import { WEAPON_IDS } from '../art/sprites';
import { allPhasesUnlocked, setAllPhasesUnlocked } from './Save';

// Cheats do console (tecla de aspas), na campanha e no treino. Ficam no registry: valem até NOCHEAT.
const CHEATS = 'cheats';

export interface CheatState {
  god: boolean;
  noclip: boolean;
  /** Nível forçado em todas as armas (1 Mk II, 2 Mk III); 0 = o nível de verdade */
  mk: number;
  /** Nível forçado da armadura (1 a 3); 0 = o de verdade */
  armor: number;
  /** Visual do fuzileiro (Bastião azul) e skins das armas */
  marine: boolean;
}

/** O que cada cena faz com os cheats de upgrade */
export interface CheatHooks {
  /** Põe armas e armadura de volta no nível de verdade (campanha: upgrades achados; treino: tudo normal) */
  realLevels: () => void;
  /** Tira os upgrades achados (RESETUPGRADES) */
  resetUpgrades: () => void;
  /** Dá todas as armas com munição cheia (ARMAS); só na campanha */
  grantWeapons?: () => void;
  /** Dá todos os upgrades (UPGRADES); só na campanha */
  grantUpgrades?: () => void;
}

export function cheatState(registry: Phaser.Data.DataManager): CheatState {
  let c = registry.get(CHEATS) as Partial<CheatState> | undefined;
  if (!c) registry.set(CHEATS, (c = {}));
  c.god ??= false;
  c.noclip ??= false;
  c.mk ??= 0;
  c.armor ??= 0;
  c.marine ??= false;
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
    setWeaponSkin(c.marine ? 'marine' : '');
    player.setMarine(c.marine);
  };
  apply();
  // As skins valem só nesta cena (o PvP e o título ficam normais)
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => setWeaponSkin(''));
  scene.input.keyboard!.on('keydown', (e: KeyboardEvent) => {
    if (!isCheatKey(e) || !canOpen() || scene.scene.isActive('Pause')) return;
    e.preventDefault();
    scene.scene.pause();
    scene.scene.launch('Cheat', { target: scene.scene.key, run: (command: string) => runCheat(scene.registry, command, apply, hooks) });
  });
}

/**
 * Console no menu do título: sem jogador; GODMODE, MK, ARMOR etc. ficam ligados para quando o jogo começar.
 * `changed` roda depois de cada comando (ex.: LIBERARFASES muda a lista de fases).
 */
export function setupTitleCheats(scene: Phaser.Scene, canOpen: () => boolean, changed: () => void) {
  const hooks: CheatHooks = { realLevels: () => {}, resetUpgrades: () => {} };
  scene.input.keyboard!.on('keydown', (e: KeyboardEvent) => {
    if (!isCheatKey(e) || !canOpen()) return;
    e.preventDefault();
    scene.scene.pause();
    scene.scene.launch('Cheat', {
      target: scene.scene.key,
      run: (command: string) => {
        if (/^(reset|no)upgrades?$/i.test(command.replace(/[^a-z]/gi, ''))) return ['RESETUPGRADES só dentro da campanha'];
        const out = runCheat(scene.registry, command, () => {}, hooks);
        changed();
        return out;
      },
    });
  });
}

const MK_NAMES = ['', 'MK II', 'MK III'];

/** Lista dos cheats (AJUDA / CHEATS) */
const HELP = [
  'GODMODE        imortal e munição infinita',
  'NOCLIP         2 toques no pulo: voa sem colisão',
  'MK2 / MK3      todas as armas em Mk II / Mk III',
  'ARMOR1..3      armadura I, II ou III (-10/-20/-30% de dano)',
  'MARINE         visual de fuzileiro (armadura azul e armas)',
  'ARMAS          todas as armas (ou magias) com 999 de munição',
  'UPGRADES       pulo duplo, investida, Mk III, tanques, armaduras',
  'RESETUPGRADES  tira Mk II, tanques, armaduras e os 100%',
  'LIBERARFASES   todas as fases no seletor FASES do título',
  'CLEAR          limpa o console',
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
    // No Ato 2 a roupa é a do cavaleiro abissal, com patentes
    const what = weaponAct() === 2 ? 'PATENTE' : 'ARMADURA';
    return [c.armor ? `${what} ${name} LIGADA (-${armor * 10}% de dano)` : `${what} ${name} DESLIGADA: ${what.toLowerCase()} de verdade`];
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
    case 'marine':
    case 'spacemarine':
    case 'fuzileiro':
      c.marine = !c.marine;
      apply();
      return [c.marine ? 'FUZILEIRO LIGADO: armadura azul e armas do fuzileiro' : 'FUZILEIRO DESLIGADO'];
    case 'armas':
    case 'allweapons':
    case 'todasarmas':
      if (!hooks.grantWeapons) return ['ARMAS só dentro da campanha (no treino já estão todas)'];
      hooks.grantWeapons();
      return [weaponAct() === 2 ? 'TODAS AS MAGIAS, com 999 de carga' : 'TODAS AS ARMAS, com 999 de munição'];
    case 'upgrades':
    case 'allupgrades':
    case 'todosupgrades':
      if (!hooks.grantUpgrades) return ['UPGRADES só dentro da campanha'];
      hooks.grantUpgrades();
      apply();
      return ['TODOS OS UPGRADES: pulo duplo, investida, Mk III, 10 tanques, armaduras e patentes', 'RESETUPGRADES tira'];
    case 'liberarfases':
    case 'unlockall':
    case 'fases': {
      const now = !allPhasesUnlocked();
      setAllPhasesUnlocked(now);
      return [now ? 'FASES LIBERADAS: escolha em FASES, no título' : 'FASES BLOQUEADAS de novo: só as alcançadas'];
    }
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
      setAllPhasesUnlocked(false);
      apply();
      return ['CHEATS DESLIGADOS'];
    default:
      return [`comando desconhecido: ${command} (CHEATS lista os comandos)`];
  }
}
