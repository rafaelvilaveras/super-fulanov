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
}

export function cheatState(registry: Phaser.Data.DataManager): CheatState {
  let c = registry.get(CHEATS) as Partial<CheatState> | undefined;
  if (!c) registry.set(CHEATS, (c = {}));
  c.god ??= false;
  c.noclip ??= false;
  c.mk ??= 0;
  return c as CheatState;
}

/** Nível forçado pelo cheat MK2/MK3 (0 = nenhum) */
export const forcedWeaponLevel = (registry: Phaser.Data.DataManager) => cheatState(registry).mk;

/**
 * Liga o console numa cena de jogo. `canOpen`: se agora pode abrir; `realLevels`: põe as armas
 * de volta no nível de verdade (campanha: upgrades achados; treino: tudo normal).
 */
export function setupCheats(scene: Phaser.Scene, player: Player, canOpen: () => boolean, realLevels: () => void) {
  const apply = () => {
    const c = cheatState(scene.registry);
    player.god = c.god;
    player.arsenal.infinite = c.god;
    player.setNoclip(c.noclip);
    if (c.mk) for (const id of WEAPON_IDS) player.arsenal.setLevel(id, c.mk);
    else realLevels();
  };
  apply();
  scene.input.keyboard!.on('keydown', (e: KeyboardEvent) => {
    if (!isCheatKey(e) || !canOpen() || scene.scene.isActive('Pause')) return;
    e.preventDefault();
    scene.scene.pause();
    scene.scene.launch('Cheat', { target: scene.scene.key, run: (command: string) => runCheat(scene.registry, command, apply) });
  });
}

const MK_NAMES = ['', 'MK II', 'MK III'];

/** Comando digitado no console; devolve as linhas de resposta */
function runCheat(registry: Phaser.Data.DataManager, command: string, apply: () => void): string[] {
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
  switch (word) {
    case 'ajuda':
    case 'help':
      return [
        'GODMODE  imortal e munição infinita (liga/desliga)',
        'NOCLIP   dois toques no pulo: voa sem colisão; W/espaço sobe, S desce (liga/desliga)',
        'MK2/MK3  todas as armas em Mk II / Mk III (liga/desliga)',
        'NOCHEAT  desliga todos os cheats',
      ];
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
      apply();
      return ['CHEATS DESLIGADOS'];
    default:
      return [`comando desconhecido: ${command} (AJUDA lista os comandos)`];
  }
}
