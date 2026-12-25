import Phaser from 'phaser';
import { ZOOM } from '../config';
import { STOLEN } from '../data/arm';
import type { PowerId } from '../data/items';
import type { ArmId, WeaponId } from '../data/weapons';
import { weaponTexture } from '../art/sprites';
import type { TouchFace } from '../controls/touch';
import type { Player } from '../entities/Player';
import type { Input } from '../systems/Input';
import type { LevelStats } from '../systems/Level';
import { type Aim, HUD_AIM, SHOT } from './Crosshair';

// Dados que o HUD mostra, publicados no registry (o HUD escuta `setdata` e `changedata`).
export const HUD_VITALS = 'hudVitals';
export const HUD_ARSENAL = 'hudArsenal';
/** O que a lâmina e o braço juntam (Ato 2); null no Ato 1 */
export const HUD_DUEL = 'hudDuel';
export const HUD_POWERS = 'hudPowers';
/** Partida PvP (tempo e placar); null fora do PvP */
export const HUD_MATCH = 'hudMatch';
/** A fase da campanha (nome, números e chaves em mãos); null fora dela */
export const HUD_PHASE = 'hudPhase';
/** As lições à espera no canto da tela (fases que ensinam); null fora delas */
export const HUD_LESSONS = 'hudLessons';
/** Do que os botões na tela do celular precisam: `() => TouchFace`; null sem jogador */
export const HUD_TOUCH = 'hudTouch';
export type TouchReading = () => TouchFace;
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

export interface HudLesson {
  id: string;
  /** As teclas, escritas como em ui/keycaps.ts, o que elas fazem e o resto da frase */
  keys: string;
  verb: string;
  more: string;
  /** Onde a placa dela estava na tela (espaço das telas), se dava para vê-la */
  from?: { x: number; y: number };
}
export interface HudLessons {
  act: number;
  list: HudLesson[];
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

export interface HudDuel {
  /** 0 a 100 */
  fury: number;
  hunger: number;
  /** O que a Bocarra tem para cuspir: um golpe roubado ou ossos, e quantas vezes (vazio: nada) */
  loaded: string;
}

export interface HudArsenal {
  current: WeaponId;
  /** Ato 2: a forma do braço em uso */
  arm: ArmId | null;
  /** `level`: nível de upgrade (0 normal, 1 Mk II, 2 Mk III) */
  weapons: { id: WeaponId; ammo: number; level: number }[];
}

/** A mira pergunta a cada quadro: a arma, a recarga, para onde e a que distância ele aponta */
function bindAim(scene: Phaser.Scene, player: Player, controls: Input) {
  const { arsenal } = player;
  const link: Aim = {
    read() {
      const { duelist, trigger, aim } = player;
      const { arm } = arsenal;
      return {
        def: duelist && !duelist.blade ? null : arsenal.def,
        aim,
        // Na tela, em px do mundo da campanha: nas arenas a câmera fica mais longe
        distance: (controls.reach(player) * scene.cameras.main.zoom) / ZOOM,
        ready: arsenal.recharge,
        firing: trigger && arsenal.def.kind === 'beam' && arsenal.ammoOf(arsenal.current) > 0,
        duel: duelist ? { ...duelist.sight, arm: arm && arsenal.defOf(arm) } : null,
      };
    },
    place: () => (player.dead ? null : controls.sighting(player)),
  };
  scene.registry.set(HUD_AIM, link);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.registry.get(HUD_AIM) === link && scene.registry.set(HUD_AIM, null));
}

function bindTouch(scene: Phaser.Scene, player: Player) {
  const { arsenal } = player;
  const look = (id: WeaponId | null) => (id && arsenal.has(id) ? weaponTexture(id, arsenal.levelOf(id)) : '');
  const read: TouchReading = () => ({
    act: player.act,
    hand: look(arsenal.current),
    arm: player.duelist ? look(arsenal.arm) : '',
    dash: player.canDash,
    swap: arsenal.list().filter((w) => w.ammo > 0).length > 1,
  });
  scene.registry.set(HUD_TOUCH, read);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.registry.get(HUD_TOUCH) === read && scene.registry.set(HUD_TOUCH, null));
}

/** Liga o jogador local (e quem lê os comandos dele) ao HUD. */
export function bindHud(scene: Phaser.Scene, player: Player, controls: Input) {
  const { vitals, arsenal } = player;
  const pushVitals = () =>
    scene.registry.set(HUD_VITALS, { hp: vitals.hp, maxHp: vitals.maxHp, armor: vitals.armor, sheet: player.texture.key } satisfies HudVitals);
  const pushArsenal = () => scene.registry.set(HUD_ARSENAL, { current: arsenal.current, arm: arsenal.arm, weapons: arsenal.list() } satisfies HudArsenal);
  const pushDuel = () => {
    const { duelist: d } = player;
    const loaded = d?.stolen ? `${STOLEN[d.stolen.kind]!.name} ×${d.stolen.left}` : d?.bones ? `Ossos ×${d.bones}` : '';
    scene.registry.set(HUD_DUEL, d ? ({ fury: d.fury, hunger: d.hunger, loaded } satisfies HudDuel) : null);
  };
  // Power-ups: atualiza quando muda e a cada meio segundo (contagem regressiva)
  const pushPowers = () =>
    scene.registry.set(HUD_POWERS, [...player.powers].map(([id, ms]) => ({ id, seconds: Math.ceil(ms / 1000) })) satisfies HudPowers);
  vitals.on('change', pushVitals);
  player.on('dressed', () => {
    pushVitals();
    pushDuel(); // no treino, a roupa muda junto com o ato
  });
  player.on('duel', pushDuel);
  bindAim(scene, player, controls);
  bindTouch(scene, player);
  player.on('shot', () => scene.game.events.emit(SHOT));
  arsenal.on('change', pushArsenal);
  player.on('powers', pushPowers);
  scene.time.addEvent({ delay: 500, loop: true, callback: () => player.powers.size && pushPowers() });
  pushVitals();
  pushArsenal();
  pushPowers();
  pushDuel();
}
