import Phaser from 'phaser';
import type { MonsterKind } from '../data/monsters';
import { inAct } from '../data/weapons';
import { TILE, tileFrame } from '../data/tiles';
import { BOSS_FORM_FRAMES, FIGHTER_KEYS, ITEM_KEYS, MONSTER_FRAMES, monsterTexture, PROJECTILE_FRAMES, SPRITES, WEAPON_IDS, weaponTexture } from './sprites';

// Folhas PNG geradas por scripts/gen-sprites.mjs, uma por modelo × cor (+ o braço da frente, "<chave>-arm").
// Quadros dos personagens (ordem em scripts/art/fighters.mjs):
// 0-1 parado · 2-9 correndo · 10 impulso · 11 subida · 12 ápice · 13-14 queda · 15 pouso
// 16 agachado · 17 dano · 18 morto

/** Enfileira no loader as folhas dos personagens, braços, armas e monstros. Chamar no preload. */
export function loadSprites(scene: Phaser.Scene) {
  const { width, height } = SPRITES.fulanov;
  for (const key of FIGHTER_KEYS) {
    scene.load.spritesheet(key, `assets/sprites/${key}.png`, { frameWidth: width, frameHeight: height });
    for (const part of ['upper', 'fore']) scene.load.image(`${key}-arm-${part}`, `assets/sprites/${key}-arm-${part}.png`);
  }
  for (const id of WEAPON_IDS)
    for (const act of [1, 2].filter((a) => inAct(id, a)))
      for (const level of [0, 1, 2]) scene.load.image(weaponTexture(id, level, act, ''), `assets/sprites/${weaponTexture(id, level, act, '')}.png`);
  // Skins do cheat MARINE
  for (const id of WEAPON_IDS.filter((w) => inAct(w, 1)))
    for (const level of [0, 1, 2]) scene.load.image(weaponTexture(id, level, 1, 'marine'), `assets/sprites/${weaponTexture(id, level, 1, 'marine')}.png`);
  scene.load.json('weapon-holds', 'assets/sprites/weapons.json');
  // Chicote de Maré (Ato 2): grosso, médio, fino e ponta, por nível (entities/WhipLash.ts)
  for (const mk of [1, 2, 3]) scene.load.spritesheet(`whip-mk${mk}`, `assets/sprites/whip-mk${mk}.png`, { frameWidth: 24, frameHeight: 16 });
  for (const [kind, [frameWidth, frameHeight]] of Object.entries(MONSTER_FRAMES)) {
    scene.load.spritesheet(monsterTexture(kind as MonsterKind), `assets/sprites/monster-${kind}.png`, { frameWidth, frameHeight });
  }
  for (const [key, [frameWidth, frameHeight]] of Object.entries(BOSS_FORM_FRAMES)) {
    scene.load.spritesheet(`monster-${key}`, `assets/sprites/monster-${key}.png`, { frameWidth, frameHeight });
  }
  for (const [key, [frameWidth, frameHeight]] of Object.entries(PROJECTILE_FRAMES)) {
    scene.load.spritesheet(key, `assets/sprites/proj-${key}.png`, { frameWidth, frameHeight });
  }
  for (const key of ITEM_KEYS) scene.load.image(key, `assets/sprites/${key}.png`);
}

/** Animações por folha: <chave>-idle, <chave>-run... Chamar depois do carregamento. */
export function createAnims(scene: Phaser.Scene) {
  const anim = (key: string, sheet: string, frames: number[], frameRate: number, repeat = -1) =>
    scene.anims.create({ key, frames: frames.map((frame) => ({ key: sheet, frame })), frameRate, repeat });
  for (const key of FIGHTER_KEYS) {
    anim(`${key}-idle`, key, [0, 1], 2);
    anim(`${key}-run`, key, [2, 3, 4, 5, 6, 7, 8, 9], 16);
    anim(`${key}-jump`, key, [10, 11], 12, 0); // impulso → subida (uma vez)
    anim(`${key}-apex`, key, [12], 1, 0);
    anim(`${key}-fall`, key, [13, 14], 8);
    anim(`${key}-land`, key, [15], 1, 0);
    anim(`${key}-crouch`, key, [16], 1, 0);
    anim(`${key}-hurt`, key, [17], 1, 0);
    anim(`${key}-death`, key, [18], 1, 0);
  }
  // Projéteis: <textura>-fly
  for (const key of Object.keys(PROJECTILE_FRAMES)) anim(`${key}-fly`, key, [0, 1], 11);
  // Monstros: <tipo>-<animação> (quadros na ordem de scripts/art/monsters.mjs)
  const M = (kind: MonsterKind, name: string, frames: number[], fps: number, repeat = -1) =>
    anim(`${kind}-${name}`, monsterTexture(kind), frames, fps, repeat);
  // Formas 2 e 3 dos chefes (FormBoss): flutuar/ataque e andar/preparo/golpe
  const B = (key: string, name: string, frames: number[], fps: number, repeat = -1) => anim(`${key}-${name}`, `monster-${key}`, frames, fps, repeat);
  B('abomspecter', 'float', [0, 1], 3);
  B('abomspecter', 'cast', [2], 1, 0);
  B('abomknight', 'walk', [0, 1], 5);
  B('abomknight', 'windup', [2], 1, 0);
  B('abomknight', 'slash', [3], 1, 0);
  B('tidelament', 'float', [0, 1], 3);
  B('tidelament', 'scream', [2], 1, 0);
  B('tidecarapace', 'walk', [0, 1], 7);
  B('tidecarapace', 'open', [2], 1, 0);
  B('tidecarapace', 'snap', [3], 1, 0);
  M('larva', 'crawl', [0, 1], 6);
  M('larva', 'lunge', [2], 1, 0);
  M('ghoul', 'run', [0, 1], 9);
  M('ghoul', 'leap', [2], 1, 0);
  M('ghoul', 'idle', [3], 1, 0);
  M('spitter', 'idle', [0, 1], 3);
  M('spitter', 'spit', [2], 1, 0);
  M('carcass', 'fly', [0, 1, 2, 1], 10);
  M('carcass', 'dive', [3], 1, 0);
  M('brute', 'walk', [0, 1], 4);
  M('brute', 'windup', [2], 1, 0);
  M('brute', 'charge', [3], 1, 0);
  M('brute', 'stun', [4], 1, 0);
  M('abomination', 'idle', [0, 1], 2);
  M('abomination', 'vomit', [2], 1, 0);
  M('abomination', 'raise', [3], 1, 0);
  M('abomination', 'slam', [4], 1, 0);
  for (const kind of ['gunner', 'sentry', 'herald'] as const) {
    M(kind, 'walk', [0, 1], 5);
    M(kind, 'aim', [2], 1, 0);
    M(kind, 'idle', [3], 1, 0);
  }
  M('fallen', 'walk', [0, 1], 5);
  M('fallen', 'windup', [2], 1, 0);
  M('fallen', 'slash', [3], 1, 0);
  M('wraith', 'float', [0, 1], 3);
  // Ato 2
  M('drowned', 'walk', [0, 1], 3);
  M('drowned', 'grab', [2], 1, 0);
  M('crab', 'walk', [0, 1], 8);
  M('crab', 'open', [2], 1, 0);
  M('crab', 'snap', [3], 1, 0);
  M('jelly', 'float', [0, 1], 3);
  M('jelly', 'charge', [2], 1, 0);
  M('eel', 'hidden', [0], 1, 0);
  M('eel', 'lunge', [1, 2], 8);
  M('barnacle', 'closed', [0], 1, 0);
  M('barnacle', 'open', [1], 1, 0);
  M('barnacle', 'fire', [2], 1, 0);
  M('banshee', 'float', [0, 1], 3);
  M('banshee', 'scream', [2], 1, 0);
  M('angler', 'walk', [0, 1], 4);
  M('angler', 'open', [2], 1, 0);
  M('angler', 'bite', [3], 1, 0);
  M('tidemother', 'idle', [0, 1], 2);
  M('tidemother', 'scream', [2], 1, 0);
  M('tidemother', 'raise', [3], 1, 0);
  M('tidemother', 'slam', [4], 1, 0);
  M('wraith', 'cast', [2], 1, 0);
  // Tocha: os dois quadros de chama do tileset (TORCH, TORCH_2)
  anim('torch-burn', 'tiles', [tileFrame(TILE.TORCH), tileFrame(TILE.TORCH_2)], 7);
  anim('torch-burn-ato2', 'tiles-ato2', [tileFrame(TILE.TORCH), tileFrame(TILE.TORCH_2)], 7);
}

/** Estado do personagem que decide a animação (o mesmo para o jogador local e os remotos) */
export interface FighterAnimState {
  hurt: boolean;
  crouch: boolean;
  ground: boolean;
  /** Acabou de pousar de uma queda */
  landing: boolean;
  vx: number;
  vy: number;
}

/** Nome da animação (sem a chave da folha) */
export function fighterAnim(s: FighterAnimState) {
  if (s.hurt) return 'hurt';
  if (s.crouch) return 'crouch';
  if (!s.ground) return s.vy < -160 ? 'jump' : s.vy <= 160 ? 'apex' : 'fall';
  if (s.landing) return 'land';
  return Math.abs(s.vx) > 20 ? 'run' : 'idle';
}
