import Phaser from 'phaser';
import type { MonsterKind } from '../data/monsters';
import { inAct } from '../data/weapons';
import { TILE, tileFrame } from '../data/tiles';
import { bodySound } from '../systems/BodySounds';
import { createEffectFrames, loadEffects } from './effects';
import { createItemAnims, loadItems } from './items';
import { createRigFrames, loadRig } from './rig';
import { FALL, FALL_KINDS, LAVA, SPLASH } from './scenes';
import {
  BOSS_FORM_FRAMES, FIGHTER_FRAME, FIGHTER_KEYS, hasNormals, MONSTER_FRAMES, monsterTexture, suitTexture, WEAPON_IDS, weaponTexture,
} from './sprites';

// Folhas PNG geradas por scripts/gen-sprites.mjs, uma por modelo × cor (braços e armas em punho: art/rig.ts).
// Quadros dos personagens (ordem em scripts/art/skeleton.mjs):
// 0-1 parado · 2-9 correndo · 10 impulso · 11 subida · 12 ápice · 13-14 queda · 15 pouso
// 16 agachado · 17 dano · 18 morto

/** Enfileira no loader as folhas dos personagens, braços, armas e monstros. Chamar no preload. */
export function loadSprites(scene: Phaser.Scene) {
  const { width, height } = FIGHTER_FRAME;
  const sheet = (key: string, frameWidth: number, frameHeight: number) => {
    for (const name of hasNormals(key) ? [key, `${key}-n`] : [key]) scene.load.spritesheet(name, `assets/sprites/${name}.png`, { frameWidth, frameHeight });
  };
  for (const key of FIGHTER_KEYS) sheet(key, width, height);
  loadRig(scene);
  loadEffects(scene);
  // Itens de armadura (Ato 1 e Ato 2)
  for (const act of [1, 2]) for (const level of [1, 2, 3]) scene.load.image(suitTexture(level, act), `assets/sprites/${suitTexture(level, act)}.png`);
  for (const id of WEAPON_IDS)
    for (const act of [1, 2].filter((a) => inAct(id, a)))
      for (const level of [0, 1, 2]) scene.load.image(weaponTexture(id, level, act, ''), `assets/sprites/${weaponTexture(id, level, act, '')}.png`);
  // Skins do cheat MARINE
  for (const id of WEAPON_IDS.filter((w) => inAct(w, 1)))
    for (const level of [0, 1, 2]) scene.load.image(weaponTexture(id, level, 1, 'marine'), `assets/sprites/${weaponTexture(id, level, 1, 'marine')}.png`);
  for (const [kind, [w, h]] of Object.entries(MONSTER_FRAMES)) sheet(monsterTexture(kind as MonsterKind), w, h);
  for (const [key, [w, h]] of Object.entries(BOSS_FORM_FRAMES)) sheet(`monster-${key}`, w, h);
  loadItems(scene);
  sheet('spikes', 32, 32);
  // Chamas dos cenários prontos (scripts/art/scene/flames.mjs)
  scene.load.spritesheet('flame', 'assets/scenes/flame.png', { frameWidth: 16, frameHeight: 26 });
  scene.load.spritesheet('candle', 'assets/scenes/candle.png', { frameWidth: 3, frameHeight: 5 });
  // Líquidos (scripts/art/scene/liquids.mjs)
  const liquid = (key: string, { w, h }: { w: number; h: number }) => scene.load.spritesheet(key, `assets/scenes/${key}.png`, { frameWidth: w, frameHeight: h });
  for (const key of ['lava', 'acid']) liquid(key, LAVA);
  for (const kind of FALL_KINDS) {
    liquid(`fall-${kind}`, FALL);
    liquid(`splash-${kind}`, SPLASH);
  }
}

/** Quadros de `a` até `b` */
const seq = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/** Animações por folha: <chave>-idle, <chave>-jump... e os quadros das camadas. Chamar depois do carregamento. */
export function createAnims(scene: Phaser.Scene) {
  createRigFrames(scene);
  createEffectFrames(scene);
  createItemAnims(scene);
  const anim = (key: string, sheet: string, frames: number[], frameRate: number, repeat = -1) =>
    scene.anims.create({ key, frames: frames.map((frame) => ({ key: sheet, frame })), frameRate, repeat });
  for (const key of FIGHTER_KEYS) {
    anim(`${key}-idle`, key, [0, 1], 2);
    anim(`${key}-jump`, key, [10, 11], 12, 0); // impulso → subida (uma vez)
    anim(`${key}-apex`, key, [12], 1, 0);
    anim(`${key}-fall`, key, [13, 14], 8);
    anim(`${key}-land`, key, [15], 1, 0);
    anim(`${key}-crouch`, key, [16], 1, 0);
    anim(`${key}-hurt`, key, [17], 1, 0);
    anim(`${key}-death`, key, [18], 1, 0);
  }
  // Monstros: <tipo>-<animação> (quadros na ordem de scripts/art/beasts.mjs, undead.mjs, monsters.mjs e monsters2.mjs)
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
  // O ritmo dos passos acompanha a velocidade de cada um (data/monsters.ts)
  M('larva', 'crawl', seq(0, 5), 9);
  M('larva', 'lunge', [6], 1, 0);
  M('ghoul', 'idle', seq(0, 3), 6);
  M('ghoul', 'run', seq(4, 11), 19);
  M('ghoul', 'leap', [12], 1, 0);
  M('ghoul', 'claw', [13, 14], 6);
  M('spitter', 'walk', seq(0, 5), 7);
  M('spitter', 'swell', [6], 1, 0);
  M('spitter', 'spit', [7], 1, 0);
  M('spitter', 'idle', seq(8, 11), 4);
  M('carcass', 'fly', seq(0, 7), 12);
  M('carcass', 'dive', [8], 1, 0);
  M('brute', 'walk', seq(0, 5), 7.5);
  M('brute', 'windup', [6], 1, 0);
  M('brute', 'charge', seq(7, 9), 10);
  M('brute', 'stun', [10], 1, 0);
  M('abomination', 'idle', [0, 1], 2);
  M('abomination', 'vomit', [2], 1, 0);
  M('abomination', 'raise', [3], 1, 0);
  M('abomination', 'slam', [4], 1, 0);
  for (const [kind, fps] of [['gunner', 10], ['sentry', 8.4], ['herald', 7.5]] as const) {
    M(kind, 'walk', seq(0, 5), fps);
    M(kind, 'aim', [6], 1, 0);
    M(kind, 'fire', [7, 6], 14, 0); // coice e volta à mira, a cada tiro
    M(kind, 'idle', [8, 9], 2);
  }
  M('fallen', 'walk', seq(0, 5), 14);
  M('fallen', 'guard', [6], 1, 0);
  M('fallen', 'windup', [7], 1, 0);
  M('fallen', 'slash', [8], 1, 0);
  M('wraith', 'float', seq(0, 5), 7);
  M('wraith', 'cast', [6, 7], 5);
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
  anim('flame-burn', 'flame', seq(0, 11), 13);
  anim('candle-burn', 'candle', seq(0, 5), 8);
  for (const key of ['lava', 'acid']) anim(`${key}-flow`, key, seq(0, LAVA.frames - 1), 7);
  for (const kind of FALL_KINDS) {
    anim(`fall-${kind}-run`, `fall-${kind}`, seq(0, FALL.frames - 1), 18);
    anim(`splash-${kind}-run`, `splash-${kind}`, seq(0, SPLASH.frames - 1), 14);
  }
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

/** Quadros da corrida e quantos px o corpo anda em cada um; um pé toca o chão no 1º e o outro no 5º */
const RUN_FRAMES = seq(2, 9);
const RUN_STEP = 11.2;
const FOOTFALL = 4;

/**
 * Anima o corpo de um personagem. A corrida avança pela distância andada (e volta, andando de costas): o pé não
 * escorrega em nenhuma velocidade. O resto são as animações de createAnims.
 */
export class FighterAnimator {
  private walked = 0;

  constructor(private sprite: Phaser.GameObjects.Sprite) {}

  update(s: FighterAnimState, delta: number) {
    const { sprite } = this;
    const name = fighterAnim(s);
    if (name !== 'run') {
      sprite.play(`${sprite.texture.key}-${name}`, true);
      return;
    }
    if (sprite.anims.isPlaying) sprite.anims.stop();
    const before = Math.floor(this.walked / RUN_STEP);
    this.walked += ((s.vx * delta) / 1000) * (sprite.flipX ? -1 : 1);
    const now = Math.floor(this.walked / RUN_STEP);
    sprite.setFrame(RUN_FRAMES[Phaser.Math.Wrap(now, 0, RUN_FRAMES.length)]);
    if (Math.floor(now / FOOTFALL) !== Math.floor(before / FOOTFALL)) bodySound('step', sprite);
  }
}
