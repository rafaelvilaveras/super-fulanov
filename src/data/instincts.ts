import type { Build } from '../systems/Nav';
import type { MonsterKind } from './monsters';

// O que cada monstro percebe, até onde persegue e o que as pernas dele aguentam (px, px/s, ms). Os golpes ficam em
// data/monsters.ts.

/** Corpos de quem anda: largura, altura, impulso do salto (640 = o do jogador, 3 tiles) e velocidade no ar */
const BUILDS = {
  grub: { id: 'grub', w: 34, h: 18, jump: 640, leap: 230 },
  beast: { id: 'beast', w: 22, h: 40, jump: 680, leap: 310 },
  person: { id: 'person', w: 24, h: 44, jump: 640, leap: 230 },
  toad: { id: 'toad', w: 32, h: 34, jump: 640, leap: 220 },
  crab: { id: 'crab', w: 30, h: 30, jump: 640, leap: 240 },
  giant: { id: 'giant', w: 40, h: 56, jump: 640, leap: 250 },
} satisfies Record<string, Build>;

export interface Instinct {
  /** Corpo de quem anda (quem voa não tem) */
  build: Build;
  /** Até onde enxerga: para os lados, e para cima e para baixo */
  sight: number;
  high: number;
  /** De quão longe ouve um tiro (explosão se ouve de mais longe) */
  hears: number;
  /** Do momento em que nota o jogador até agir: entre estes dois tempos */
  startle: readonly [number, number];
  /** Sem ver, segue o rastro por este tempo; depois vai ao último lugar em que o viu e procura */
  track: number;
  search: number;
  /** Longe de casa mais que isto e sem ver ninguém, desiste */
  leash: number;
}

const HUNTER = { hears: 380, startle: [140, 240], track: 3600, search: 3000, leash: 1050, high: 180 } as const;
/** Quem ataca de longe já tem a vantagem da distância: demora mais a reagir */
const SHOOTER = { ...HUNTER, startle: [420, 700] } as const;

/** Só quem caça: a Enguia e a Craca esperam no lugar */
export const INSTINCTS = {
  larva: { ...HUNTER, build: BUILDS.grub, sight: 290, hears: 260, track: 2800, leash: 720 },
  ghoul: { ...HUNTER, build: BUILDS.beast, sight: 450, high: 220, hears: 440, startle: [260, 420], track: 6000, leash: 1500 },
  spitter: { ...SHOOTER, build: BUILDS.toad, sight: 460, high: 250, leash: 600 },
  carcass: { ...HUNTER, build: BUILDS.grub, sight: 360, high: 280, leash: 950 },
  brute: { ...HUNTER, build: BUILDS.giant, sight: 400, high: 190, startle: [220, 340], track: 4600, leash: 1000 },
  gunner: { ...SHOOTER, build: BUILDS.person, sight: 360, high: 220 },
  sentry: { ...SHOOTER, build: BUILDS.person, sight: 560, high: 240, leash: 860 },
  herald: { ...SHOOTER, build: BUILDS.person, sight: 620, high: 260, leash: 860 },
  fallen: { ...HUNTER, build: BUILDS.person, sight: 420, high: 190, track: 4600, leash: 1150 },
  wraith: { ...SHOOTER, build: BUILDS.person, sight: 540, high: 320, track: 5000, leash: 1250 },
  drowned: { ...HUNTER, build: BUILDS.person, sight: 400, high: 220, track: 5000, leash: 1150 },
  crab: { ...HUNTER, build: BUILDS.crab, sight: 400, high: 180, leash: 900 },
  jelly: { ...HUNTER, build: BUILDS.grub, sight: 300, high: 220, hears: 220, leash: 580 },
  banshee: { ...SHOOTER, build: BUILDS.person, sight: 540, high: 300, leash: 1000 },
  angler: { ...HUNTER, build: BUILDS.giant, sight: 460, high: 220, startle: [220, 340], track: 5000, leash: 1100 },
} satisfies Partial<Record<MonsterKind, Instinct>>;

export type HunterKind = keyof typeof INSTINCTS;
