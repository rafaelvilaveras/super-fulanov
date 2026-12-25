import type { Visual } from '../combat/visuals';
import { POWERS, type PowerId } from '../data/items';
import { GUN_IDS, type WeaponId } from '../data/weapons';
import type { InputState } from '../systems/Input';

// Mensagens entre host e clientes. Tudo em JSON, com números arredondados e listas no lugar
// de objetos onde o volume é grande (input a cada frame, snapshot 20x por segundo).

/** 'h' = host; clientes recebem 'c1', 'c2'... */
export type PlayerId = string;

export interface LobbyPlayer {
  id: PlayerId;
  name: string;
  /** Índice em SKINS (cor; não se repete na sala) */
  skin: number;
  /** Índice em MODELS (pode repetir) */
  model: number;
}

export const MAX_PLAYERS = 4;
export const FRAG_LIMIT = 15;
export const TIME_LIMIT_S = 10 * 60;
/** Snapshots por segundo */
export const SNAP_RATE = 20;

/** Armas do PvP, na ordem em que vão pela rede */
export const WEAPON_IDS: readonly WeaponId[] = GUN_IDS;
export const POWER_IDS = Object.keys(POWERS) as PowerId[];

// ---------- Input ----------

/**
 * [moveX, bits (1 agacha, 2 pulo, 4 pulo apertado agora, 8 tiro), mira em milirradianos, tecla de arma, ciclo,
 * número de sequência (o host devolve o último que processou, para o cliente conferir a própria previsão)]
 */
export type PackedInput = [number, number, number, number, number, number];

export function packInput(s: InputState, seq: number): PackedInput {
  const bits = (s.down ? 1 : 0) | (s.jump ? 2 : 0) | (s.jumpPressed ? 4 : 0) | (s.shoot ? 8 : 0);
  return [s.moveX, bits, Math.round(s.aim * 1000), s.weaponSlot, s.weaponCycle, seq];
}

export function unpackInput([moveX, bits, aim, weaponSlot, weaponCycle]: PackedInput): InputState {
  return {
    moveX,
    down: !!(bits & 1),
    jump: !!(bits & 2),
    jumpPressed: !!(bits & 4),
    shoot: !!(bits & 8),
    aim: aim / 1000,
    weaponSlot,
    weaponCycle,
  };
}

// ---------- Snapshot ----------

export const PF = { alive: 1, right: 2, crouch: 4, ground: 8, protect: 16 } as const;

/**
 * Jogador: [id, x, y, vx, vy, mira (mrad), bits PF, vida, armadura, índice da arma,
 * power-ups ativos [índice, segundos, índice, segundos...], munição por arma (-1 = não tem, -2 = infinita),
 * último input processado (sequência)]
 */
export type PackedPlayer = [PlayerId, number, number, number, number, number, number, number, number, number, number[], number[], number];

/** Projétil: [índice da arma, x, y, vx, vy] */
export type PackedMissile = [number, number, number, number, number];

export interface ScoreRow {
  id: PlayerId;
  name: string;
  frags: number;
  deaths: number;
}

export interface Snapshot {
  p: PackedPlayer[];
  m: PackedMissile[];
  /** Por item do mapa: -1 indisponível; senão o índice da arma sorteada + 1 (0 se não for arma) */
  i: number[];
  s: ScoreRow[];
  /** Segundos restantes */
  tl: number;
}

/** Eventos que não cabem no snapshot */
export type NetEvent =
  | { k: 'fx'; v: Visual }
  | { k: 'kill'; killer: PlayerId | null; victim: PlayerId; weapon: string }
  /** Item pego: só quem pegou mostra o nome/aviso */
  | { k: 'pickup'; pid: PlayerId; item: number }
  /** O atacante acertou alguém (som de acerto só para ele) */
  | { k: 'hitmark'; to: PlayerId; head?: boolean }
  /** O jogador levou dano de verdade (som/tremida) e o empurrão do golpe (explosão, rocket jump) */
  | { k: 'hurt'; to: PlayerId; kx: number; ky: number }
  | { k: 'left'; id: PlayerId };

// ---------- Mensagens ----------

export type ClientMsg =
  | { t: 'in'; s: PackedInput }
  /** Logo depois de entrar: nome e cor preferida */
  | { t: 'hello'; name: string; skin: number; model: number };

export type HostMsg =
  | { t: 'welcome'; id: PlayerId }
  | { t: 'reject'; reason: string }
  /** Quem está na sala e a arena da partida */
  | { t: 'lobby'; players: LobbyPlayer[]; map: string }
  | { t: 'start'; map: string }
  | { t: 'snap'; d: Snapshot }
  | { t: 'ev'; e: NetEvent[] }
  | { t: 'end'; scores: ScoreRow[] };
