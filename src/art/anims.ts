import Phaser from 'phaser';
import type { MonsterKind } from '../data/monsters';
import { GUN_IDS, WEAPON_IDS } from '../data/weapons';
import { TILE, tileFrame } from '../data/tiles';
import { bodySound } from '../systems/BodySounds';
import { createEffectFrames, loadEffects } from './effects';
import { createItemAnims, loadItems } from './items';
import { createRigFrames, loadRig } from './rig';
import { FALL, FALL_KINDS, LAVA, SPLASH } from './scenes';
import {
  BOSS_FORM_FRAMES, EEL_BODY, FIGHTER_FRAME, FIGHTER_KEYS, hasNormals, MONSTER_FRAMES, monsterTexture, suitTexture, weaponTexture, type BossForm,
} from './sprites';

// Folhas PNG geradas por scripts/gen-sprites.mjs, uma por modelo × cor (braços e armas em punho: art/rig.ts).
// Quadros dos personagens (ordem em scripts/art/skeleton.mjs):
// 0-1 parado · 2-9 correndo · 10 impulso · 11 subida · 12 ápice · 13-14 queda · 15 pouso
// 16 agachado · 17 dano · 18 morto
// Só o mergulhador e o Bastião, para as lâminas do Ato 2 (DUEL_POSE):
// 19 arma o golpe · 20 corte · 21 corte fundo · 22 no alto · 23 guarda · 24 puxa · 25 crava · 26 giro
export const DUEL_POSE = { raise: 19, cut: 20, cleave: 21, high: 22, guard: 23, pull: 24, plunge: 25, spin: 26 } as const;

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
  // As armas sozinhas (itens e HUD) e as skins do cheat MARINE
  for (const level of [0, 1, 2]) {
    const icons = [...WEAPON_IDS.map((id) => weaponTexture(id, level, '')), ...GUN_IDS.map((id) => weaponTexture(id, level, 'marine'))];
    for (const key of icons) scene.load.image(key, `assets/sprites/${key}.png`);
  }
  for (const [kind, [w, h]] of Object.entries(MONSTER_FRAMES)) sheet(monsterTexture(kind as MonsterKind), w, h);
  for (const [key, [w, h]] of Object.entries(BOSS_FORM_FRAMES)) sheet(`monster-${key}`, w, h);
  sheet('monster-eelbody', EEL_BODY.width, EEL_BODY.height);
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
  // Monstros: <tipo>-<animação> (quadros na ordem das folhas em scripts/art/: beasts.mjs, undead.mjs, drowned.mjs...)
  const M = (kind: MonsterKind, name: string, frames: number[], fps: number, repeat = -1) =>
    anim(`${kind}-${name}`, monsterTexture(kind), frames, fps, repeat);
  // O fantasma e o guerreiro dos chefes (FormBoss): os dos dois têm quase as mesmas animações
  const B = (key: BossForm, name: string, frames: number[], fps: number, repeat = -1) => anim(`${key}-${name}`, `monster-${key}`, frames, fps, repeat);
  for (const key of ['abomspecter', 'tidelament'] as const) {
    B(key, 'float', seq(0, 7), 8);
    B(key, 'gather', [8], 1, 0); // junta a luz nas mãos
    B(key, 'cast', seq(9, 11), 14, 0);
    B(key, 'dive', [12, 13], 9);
  }
  for (const [key, step, wave, roar] of [['abomknight', 16, 20, 22], ['tidecarapace', 18, 22, 24]] as const) {
    B(key, 'walk', seq(0, 7), step);
    B(key, 'guard', seq(8, 11), 5);
    B(key, 'windup', seq(12, 14), 11, 0);
    B(key, 'slash', seq(15, 17), 16, 0);
    B(key, 'leap', [18], 1, 0);
    B(key, 'fall', [19], 1, 0);
    B(key, 'land', [20, 21], 5, 0);
    B(key, 'wave', [wave, wave + 1], 7, 0);
    B(key, 'roar', [roar, roar + 1], 9);
    B(key, 'sleep', seq(roar + 2, roar + 5), 3);
  }
  B('abomknight', 'wake', [28, 28, 29, 30], 4.5, 0); // abre os olhos, levanta e arranca a espada do chão
  B('abomknight', 'brace', [31, 32], 9); // finca os pés atrás do escudo
  B('abomknight', 'charge', seq(31, 36), 21);
  B('abomknight', 'stun', [37, 38], 3);
  B('abomknight', 'crouch', [39], 1, 0);
  B('abomknight', 'rise', [40, 41], 14, 0);
  B('tidecarapace', 'wake', [30, 30, 31, 31], 4.5, 0);
  B('tidecarapace', 'brace', [32], 1);
  B('tidecarapace', 'charge', seq(32, 39), 14.5); // uma volta do sino
  B('tidecarapace', 'stun', [40, 41], 4);
  B('tidecarapace', 'toll', [42, 32, 43, 32], 7.6);
  // O ritmo dos passos acompanha a velocidade de cada um (data/monsters.ts)
  M('larva', 'crawl', seq(0, 5), 9);
  M('larva', 'lunge', [6], 1, 0);
  M('larva', 'coil', [7], 1, 0);
  M('ghoul', 'idle', seq(0, 3), 6);
  M('ghoul', 'run', seq(4, 11), 19);
  M('ghoul', 'leap', [12], 1, 0);
  M('ghoul', 'rear', [13], 1, 0);
  M('ghoul', 'claw', [14], 1, 0);
  M('ghoul', 'crouch', [15], 1, 0);
  M('ghoul', 'coil', [16], 1, 0);
  M('ghoul', 'set', [17], 1, 0);
  M('ghoul', 'claw2', [18], 1, 0);
  M('ghoul', 'skid', [19], 1, 0);
  M('ghoul', 'pant', [20, 21], 5);
  M('spitter', 'walk', seq(0, 5), 7);
  M('spitter', 'swell', [6], 1, 0);
  M('spitter', 'spit', [7], 1, 0);
  M('spitter', 'idle', seq(8, 11), 4);
  M('spitter', 'leap', [12], 1, 0);
  M('carcass', 'fly', seq(0, 7), 12);
  M('carcass', 'dive', [8], 1, 0);
  M('brute', 'walk', seq(0, 5), 7.5);
  M('brute', 'windup', [6], 1, 0);
  M('brute', 'charge', seq(7, 9), 10);
  M('brute', 'stun', [10], 1, 0);
  M('brute', 'leap', [11], 1, 0);
  M('brute', 'skid', [12], 1, 0);
  M('brute', 'rear', [13], 1, 0); // os dois punhos no alto, antes de esmurrar o chão
  M('brute', 'slam', [14], 1, 0);
  M('brute', 'lift', [15], 1, 0);
  M('brute', 'throw', [16], 1, 0);
  M('abomination', 'idle', seq(0, 5), 7);
  M('abomination', 'walk', seq(6, 13), 10.6);
  M('abomination', 'sleep', seq(14, 17), 3);
  M('abomination', 'roar', [18, 19, 20, 19, 20, 19, 20, 19, 20], 11, 0);
  M('abomination', 'raise', [21, 22], 5, 0);
  M('abomination', 'slam', [23, 24], 9, 0);
  M('abomination', 'retch', [25], 1, 0);
  M('abomination', 'vomit', [26, 27], 9);
  M('abomination', 'brace', [28, 29], 14); // treme no lugar antes da investida
  M('abomination', 'charge', seq(28, 31), 20);
  M('abomination', 'stun', [32, 33], 4);
  for (const [kind, fps] of [['gunner', 10], ['sentry', 8.4], ['herald', 7.5]] as const) {
    M(kind, 'walk', seq(0, 5), fps);
    M(kind, 'aim', [6], 1, 0);
    M(kind, 'fire', [7, 6], 14, 0); // coice e volta à mira, a cada tiro
    M(kind, 'idle', [8, 9], 2);
    M(kind, 'leap', [10], 1, 0);
  }
  M('fallen', 'walk', seq(0, 5), 14);
  M('fallen', 'guard', [6], 1, 0);
  M('fallen', 'windup', [7], 1, 0);
  M('fallen', 'slash', [8], 1, 0);
  M('fallen', 'back', [9], 1, 0);
  M('fallen', 'spent', [10], 1, 0);
  M('fallen', 'leap', [11], 1, 0);
  M('wraith', 'float', seq(0, 5), 7);
  M('wraith', 'cast', [6, 7], 5);
  // Ato 2
  M('drowned', 'walk', seq(0, 7), 14);
  M('drowned', 'idle', seq(8, 11), 3);
  M('drowned', 'windup', [12], 1, 0);
  M('drowned', 'grab', [13, 14], 9, 0);
  M('drowned', 'leap', [15], 1, 0);
  M('drowned', 'daze', [16], 1, 0);
  M('crab', 'walk', seq(0, 7), 26);
  M('crab', 'shut', seq(8, 11), 4);
  M('crab', 'open', [12, 13], 9, 0);
  M('crab', 'snap', [14, 15], 8, 0);
  M('crab', 'bare', seq(16, 19), 6);
  M('jelly', 'float', seq(0, 7), 7);
  M('jelly', 'charge', seq(8, 11), 14);
  // Enguia: a toca (quadros 0 a 6) é uma peça à parte da cabeça
  M('eel', 'hidden', seq(0, 5), 2.4);
  M('eel', 'empty', [6], 1, 0);
  M('eel', 'lunge', [7, 8], 14);
  M('eel', 'back', [9, 10], 7);
  M('barnacle', 'closed', seq(0, 3), 2.5);
  M('barnacle', 'open', [4, 5, 6, 7, 6, 7, 6, 7], 14, 0);
  M('barnacle', 'fire', [8, 9], 10, 0);
  M('banshee', 'float', seq(0, 7), 7);
  M('banshee', 'gather', [8], 1, 0);
  M('banshee', 'scream', [9, 10], 14);
  M('angler', 'walk', seq(0, 7), 11.5);
  M('angler', 'idle', seq(8, 13), 5);
  M('angler', 'open', [14, 15], 6, 0);
  M('angler', 'bite', [16, 17], 9, 0);
  M('angler', 'leap', [18], 1, 0);
  M('angler', 'daze', [19], 1, 0);
  M('tidemother', 'idle', seq(0, 5), 7);
  M('tidemother', 'walk', seq(6, 13), 9);
  M('tidemother', 'sleep', seq(14, 17), 3);
  M('tidemother', 'scream', [18, 19, 20, 19, 20, 19, 20, 19, 20], 11, 0);
  M('tidemother', 'raise', [21, 22], 5, 0);
  M('tidemother', 'slam', [23, 24], 9, 0);
  M('tidemother', 'whirl', seq(25, 30), 13);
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

  /** `pose`: quadro de um golpe, que passa por cima do resto (DUEL_POSE) */
  update(s: FighterAnimState, delta: number, pose: number | null = null) {
    const { sprite } = this;
    if (pose !== null) {
      sprite.anims.stop();
      sprite.setFrame(pose);
      return;
    }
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
