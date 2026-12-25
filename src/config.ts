import Phaser from 'phaser';
import { HANDHELD } from './controls/device';

// Resolução interna do jogo (mundo). Tudo que é medido em px (física, armas, arte) segue esta escala.
export const GAME_WIDTH = 640;
export const GAME_HEIGHT = 360;
export const TILE_SIZE = 32;

// O jogo pensa em 640x360, mas desenha num canvas ZOOM vezes maior (até 1920x1080) e o texto fica
// nítido na resolução real. O zoom anda em passos de 0,5 (canvas múltiplo de 320x180): como a arte
// provisória é feita de blocos de 2 px (PX em art/sprites.ts), cada bloco ainda cobre um número
// inteiro de pixels da tela. Ex.: navegador maximizado em 1080p → zoom 2,5 → canvas 1600x900.
// No celular, conta a tela deitada, como quer que ele esteja agora, e o canvas vai só até 1280x720: a tela é pequena e a placa, fraca.
const MAX_HALF_ZOOM = HANDHELD ? 4 : 6;
const [shown, tall] = HANDHELD
  ? [Math.max(screen.width, screen.height), Math.min(screen.width, screen.height)]
  : [window.innerWidth, window.innerHeight];
const screenHalfZoom = Math.min((shown * window.devicePixelRatio) / (GAME_WIDTH / 2), (tall * window.devicePixelRatio) / (GAME_HEIGHT / 2));
const HALF_ZOOM = Phaser.Math.Clamp(Math.floor(screenHalfZoom), 1, MAX_HALF_ZOOM);
export const ZOOM = HALF_ZOOM / 2;
/** Treino/PvP: câmera um pouco mais afastada (também em passos de 0,5) */
export const ARENA_ZOOM = Math.max(1, Math.round(HALF_ZOOM * 0.75)) / 2;

// Menus e HUD são posicionados num espaço virtual de 320x180 (o tamanho original do jogo),
// ampliado UI_SCALE vezes pela câmera deles: o layout não depende da resolução do mundo.
export const UI_SCALE = 2;
export const UI_WIDTH = GAME_WIDTH / UI_SCALE;
export const UI_HEIGHT = GAME_HEIGHT / UI_SCALE;

export const GRAVITY = 1800;

// Ajuste fino do movimento do Fulanov (px/s, px/s², ms)
export const PLAYER = {
  width: 14, // corpo esbelto (arte de scripts/art/fighters.mjs)
  height: 44,
  maxSpeed: 220,
  groundAccel: 2800,
  groundDecel: 3200,
  airAccel: 1800,
  airDecel: 1000,
  jumpVelocity: 640, // ~3,5 tiles de altura
  jumpCutFactor: 0.45, // soltar o pulo corta a subida
  maxFallSpeed: 840,
  coyoteTime: 90,
  jumpBuffer: 120,
  muzzleHeight: 32, // ombro, de onde sai o braço com a arma (inimigos rasteiros: agachar)
  crouchHeight: 28,
  crouchMuzzleHeight: 18, // agachado: baixo o bastante para acertar a larva
  doubleJumpFactor: 0.9, // força do segundo pulo em relação ao primeiro
  maxHp: 100,
  hpUpAmount: 20, // tanque de vida (5 tanques: vida máxima 200)
  armorStep: 0.1, // cada nível de armadura (até 3) reduz 10% do dano recebido
  invincibleTime: 1000, // após levar dano
  hurtStunTime: 220, // sem controle durante o knockback
  knockbackX: 300,
  knockbackY: 360,
  // Ato 2
  dashSpeed: 760, // investida: arrancada horizontal, sem gravidade
  dashTime: 170, // ms
  dashCooldown: 450, // ms entre investidas (no ar: uma por pulo)
  waterGravity: 0.4, // na água a gravidade cai para esta fração
  waterFall: 240, // queda máxima na água
  waterSpeed: 0.75, // velocidade de andar na água
  swimVelocity: 380, // braçada: pulo dentro da água (pode repetir)
  breathMs: 7000, // fôlego com a cabeça embaixo d'água; acabou, afoga aos poucos
} as const;

export const COLORS = {
  background: 0x1a1c2c,
  player: 0x41a6f6,
  hp: 0xb13e53,
  armor: 0x73eff7,
  barEmpty: 0x333c57,
  savePad: 0x566c86,
  saveGlow: 0x73eff7,
} as const;
