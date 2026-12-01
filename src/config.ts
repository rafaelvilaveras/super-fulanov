import Phaser from 'phaser';

// Resolução interna do jogo. Para trocar (ex.: 384x216, 480x270), mude só aqui.
export const GAME_WIDTH = 320;
export const GAME_HEIGHT = 180;
export const TILE_SIZE = 16;

// O jogo pensa em 320x180, mas desenha num canvas ZOOM vezes maior (até 1920x1080):
// a arte continua pixelada (zoom inteiro) e o texto fica nítido na resolução real.
const MAX_ZOOM = 6;
const screenZoom = Math.min(
  (window.innerWidth * window.devicePixelRatio) / GAME_WIDTH,
  (window.innerHeight * window.devicePixelRatio) / GAME_HEIGHT,
);
export const ZOOM = Phaser.Math.Clamp(Math.floor(screenZoom), 1, MAX_ZOOM);
/** Treino/PvP: câmera um pouco mais afastada (zoom inteiro, para o pixel art não tremer) */
export const ARENA_ZOOM = Math.max(1, Math.round(ZOOM * 0.75));

export const GRAVITY = 900;

// Ajuste fino do movimento do Fulanov (px/s, px/s², ms)
export const PLAYER = {
  width: 10,
  height: 22,
  maxSpeed: 110,
  groundAccel: 1400,
  groundDecel: 1600,
  airAccel: 900,
  airDecel: 500,
  jumpVelocity: 320, // ~3,5 tiles de altura
  jumpCutFactor: 0.45, // soltar o pulo corta a subida
  maxFallSpeed: 420,
  coyoteTime: 90,
  jumpBuffer: 120,
  muzzleHeight: 14, // altura do tiro a partir dos pés, em pé (inimigos rasteiros: agachar)
  crouchHeight: 14,
  crouchMuzzleHeight: 6,
  doubleJumpFactor: 0.9, // força do segundo pulo em relação ao primeiro
  maxHp: 100,
  hpUpAmount: 25, // tanque de vida
  invincibleTime: 1000, // após levar dano
  hurtStunTime: 220, // sem controle durante o knockback
  knockbackX: 150,
  knockbackY: 180,
} as const;

export const CRAWLER = {
  width: 14,
  height: 10,
  speed: 32,
  hp: 60, // 3 tiros de blaster
  damage: 20,
} as const;

export const COLORS = {
  background: 0x1a1c2c,
  player: 0x41a6f6,
  crawler: 0xb13e53,
  crawlerEye: 0xf4f4f4,
  hp: 0xb13e53,
  armor: 0x73eff7,
  barEmpty: 0x333c57,
  savePad: 0x566c86,
  saveGlow: 0x73eff7,
} as const;
