import Phaser from 'phaser';
import { FITTINGS } from '../art/scenes';
import { weaponTexture } from '../art/sprites';
import type { Hit, Target } from '../combat/types';
import { TILE, tileFrame, tileSheet, torchAnim } from '../data/tiles';
import type { WeaponId } from '../data/weapons';
import { play } from '../systems/Audio';
import { GLOW_DEPTH, LIGHT_DEPTH, lightingOf } from '../systems/Lighting';
import type { Area } from '../systems/Rooms';

// Peças das mecânicas de nível (montadas pelo systems/Level.ts a partir do Tiled). `painted` = a fase tem cenário
// desenhado: a peça usa o desenho no mesmo traço (FITTINGS) e recebe a luz por pixel.

/** Cores das chaves (tint da textura 'key') */
export const KEY_COLORS: Record<string, { tint: number; name: string }> = {
  ferro: { tint: 0xb0b8c4, name: 'CHAVE DE FERRO' },
  osso: { tint: 0xe8e0c8, name: 'CHAVE DE OSSO' },
  sangue: { tint: 0xd02a30, name: 'CHAVE DE SANGUE' },
  coral: { tint: 0xff7a5c, name: 'CHAVE DE CORAL' },
  perola: { tint: 0xd8f4f0, name: 'CHAVE DE PÉROLA' },
};

/** Destaque de "atire/acione aqui" (alavancas, olhos rúnicos, paredes rachadas): vermelho que pulsa por cima da escuridão */
export const TARGET_RED = 0xff2a2a;
const TARGET_PULSE_MS = 450;

/** Brilho vermelho pulsante centrado em (x, y); `scale` = tamanho do brilho (textura 'glow' de 128 px) */
export function addTargetGlow(scene: Phaser.Scene, x: number, y: number, scale: number) {
  const glow = scene.add
    .image(x, y, 'glow')
    .setTint(TARGET_RED)
    .setAlpha(0.75)
    .setScale(scale)
    .setDepth(GLOW_DEPTH)
    .setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({ targets: glow, alpha: 0.25, scale: scale * 0.7, duration: TARGET_PULSE_MS, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  return glow;
}

/** Pulso vermelho sobre as paredes rachadas (um retângulo por bloco; todos pulsam juntos) */
export function addCrackedGlow(scene: Phaser.Scene, x: number, y: number, size: number) {
  const veil = scene.add.rectangle(x, y, size, size, TARGET_RED, 1).setAlpha(0.32).setDepth(GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({ targets: veil, alpha: 0.08, duration: TARGET_PULSE_MS, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  return veil;
}

/** Paredes falsas: na frente dos personagens (quem entra some atrás), mas embaixo da escuridão */
export const FAKE_WALL_DEPTH = 15;
/** O véu dos segredos é parede pintada por cima da câmara (a escuridão escurece como o resto da rocha) */
const SECRET_VEIL_DEPTH = FAKE_WALL_DEPTH + 1;
/** A poeira da dica fica por cima da escuridão: some no claro, aparece de leve no breu */
const VEIL_FADE_MS = 700;

/** Câmara secreta tapada com rocha igual à do mapa até ser descoberta */
export function addSecretVeil(scene: Phaser.Scene, area: Area, tile: number) {
  const veil = scene.add.container(0, 0).setDepth(SECRET_VEIL_DEPTH);
  for (let y = area.y; y < area.y + area.h; y += tile)
    for (let x = area.x; x < area.x + area.w; x += tile) veil.add(scene.add.image(x + tile / 2, y + tile / 2, tileSheet(), tileFrame(TILE.SOLID)));
  return veil;
}

export function liftSecretVeil(scene: Phaser.Scene, veil: Phaser.GameObjects.Container) {
  scene.tweens.add({ targets: veil, alpha: 0, duration: VEIL_FADE_MS, ease: 'Sine.out', onComplete: () => veil.destroy() });
}

/** Grade de tiles: encolhe de baixo para cima. Devolve quem a redesenha com `visible` px de altura */
function grate(scene: Phaser.Scene, { x, y, w, h }: Area, tint: number | null) {
  const bars = scene.add.tileSprite(x + w / 2, y, w, h, tileSheet(), tileFrame(TILE.GRATE)).setOrigin(0.5, 0);
  if (tint !== null) bars.setTint(tint);
  return (visible: number) => void bars.setSize(w, Math.max(1, visible)).setVisible(visible > 0);
}

/** Aberto, o portão levadiço ainda mostra as pontas no alto do vão */
const GATE_TIPS = 10;
/** Altura da fechadura no portão de chave */
const LOCK_UP = 38;
/** Portão levadiço: sobe inteiro para dentro da rocha, com a fechadura na cor da chave */
function portcullis(scene: Phaser.Scene, { x, y, w }: Area, tint: number | null) {
  const add = (piece: string) => scene.add.image(x + w / 2, y, FITTINGS, piece);
  const parts = [{ image: add('gate'), up: 0 }];
  if (tint !== null) parts.push({ image: add('lock').setTint(tint), up: LOCK_UP });
  lightingOf(scene)?.shade?.(...parts.map((p) => p.image));
  return (visible: number) => {
    const foot = y + Math.max(GATE_TIPS, visible);
    for (const { image, up } of parts) {
      image.setY(foot - up);
      const buried = Math.max(0, y - (foot - up - image.height));
      image.setCrop(0, buried, image.width, image.height - buried).setVisible(buried < image.height);
    }
  };
}

/** Encostar de novo no portão fechado depois deste tempo (ms) o faz chacoalhar outra vez */
const RATTLE_MS = 500;

/** Portão: bloqueia até abrir (chave, alavanca ou runa); abre recolhendo para cima. */
export class Gate extends Phaser.GameObjects.Zone {
  declare body: Phaser.Physics.Arcade.StaticBody;
  opened = false;
  private pushedAt = -Infinity;
  /** Redesenha o portão com essa altura à mostra */
  private show: (visible: number) => void;

  constructor(
    scene: Phaser.Scene,
    area: Area,
    readonly id: string,
    /** Cor da chave que abre (vazio = só alavanca/runa) */
    readonly key: string,
    /** Papel na luta com o chefe: 'entry' começa aberto e fecha na luta; 'exit' abre quando o chefe morre */
    readonly boss = '',
    painted = false,
  ) {
    super(scene, area.x + area.w / 2, area.y + area.h / 2, area.w, area.h);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    const tint = key ? (KEY_COLORS[key]?.tint ?? 0xffffff) : null;
    this.show = (painted ? portcullis : grate)(scene, area, tint);
    this.show(area.h);
  }

  open(instant = false) {
    if (this.opened) return;
    this.opened = true;
    this.body.enable = false;
    if (instant) return this.show(0);
    play('gate.open', this);
    this.scene.cameras.main.shake(400, 0.002);
    this.slide(1, 0, 700, 'Sine.inOut');
  }

  /** O jogador está empurrando o portão fechado: ele chacoalha uma vez */
  rattle() {
    const now = this.scene.time.now;
    if (now - this.pushedAt > RATTLE_MS) play('locked', this);
    this.pushedAt = now;
  }

  /** Desce de volta (arena do chefe fechando atrás do jogador) */
  close() {
    if (!this.opened) return;
    this.opened = false;
    this.body.enable = true;
    play('gate.shut', this);
    this.slide(0, 1, 350, 'Cubic.in', () => this.scene.cameras.main.shake(200, 0.006));
  }

  private slide(from: number, to: number, duration: number, ease: string, onComplete?: () => void) {
    const onUpdate = (tw: Phaser.Tweens.Tween) => this.show(Math.round(this.height * (tw.getValue() ?? to)));
    this.scene.tweens.addCounter({ from, to, duration, ease, onUpdate, onComplete });
  }
}

/** Base dos acionadores que também levam tiro (alavanca, runa): corpo parado, sem gravidade */
abstract class Trigger extends Phaser.Physics.Arcade.Sprite implements Target {
  declare body: Phaser.Physics.Arcade.Body;
  used = false;
  /** Brilho vermelho pulsante enquanto não foi acionado */
  private aura: Phaser.GameObjects.Image;

  /** `glowY`: centro do brilho em relação ao ponto do objeto; `frames`: antes e depois de acionado */
  constructor(scene: Phaser.Scene, x: number, y: number, texture: string, readonly target: string, glowY: number, private frames: [string | number, string | number] = [0, 1]) {
    super(scene, x, y, texture, frames[0]);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.body.setAllowGravity(false).setImmovable(true);
    this.body.moves = false;
    this.aura = addTargetGlow(scene, x, y + glowY, 0.55);
    // Por cima da escuridão (e da grade da frente) até ser acionado: fica visível de longe
    this.setDepth(GLOW_DEPTH + 1);
  }

  /** Já acionado (agora ou num save): apaga o destaque e volta à luz normal do mapa */
  markUsed() {
    this.used = true;
    this.setFrame(this.frames[1]);
    this.setDepth(0);
    this.scene.tweens.killTweensOf(this.aura);
    this.aura.setTint(0x73eff7).setAlpha(0.18).setScale(0.35);
  }

  get alive() {
    return !this.used;
  }

  takeHit(_hit: Hit) {
    this.activate();
    return false;
  }

  /** Aciona uma vez só; quem montou o nível escuta 'activate' */
  activate() {
    if (this.used) return;
    this.markUsed();
    this.emit('activate', this.target);
  }
}

/** Alavanca: aciona ao encostar ou atirar */
export class Lever extends Trigger {
  readonly matter = 'metal';

  constructor(scene: Phaser.Scene, x: number, y: number, target: string, painted = false) {
    super(scene, x, y, painted ? FITTINGS : 'lever', target, painted ? -20 : -12, painted ? ['lever-0', 'lever-1'] : [0, 1]);
    if (painted) lightingOf(scene)?.shade?.(this);
    else this.setOrigin(0.5, 1);
    this.body.setSize(20, 24);
  }

  override activate() {
    if (this.used) return;
    play('lever', this);
    super.activate();
  }
}

/** Olho rúnico: só aciona com tiro (costuma ficar atrás de grade, fora do alcance da mão) */
export class Rune extends Trigger {
  constructor(scene: Phaser.Scene, x: number, y: number, target: string) {
    super(scene, x, y - 16, 'rune', target, 0);
  }

  override activate() {
    if (this.used) return;
    play('rune', this);
    super.activate();
  }
}

/** Item flutuante (chave, arma): balança e tem aura */
class Floating extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;
  private aura: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string, auraTint: number, frame?: string) {
    super(scene, x, y - 18, texture, frame);
    this.aura = scene.add.image(this.x, this.y, 'glow').setTint(auraTint).setAlpha(0.3).setScale(0.45).setBlendMode(Phaser.BlendModes.ADD);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.body.setAllowGravity(false);
    lightingOf(scene)?.shade?.(this);
    scene.tweens.add({ targets: [this, this.aura], y: this.y - 5, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  collect() {
    this.body.enable = false;
    this.scene.tweens.killTweensOf([this, this.aura]);
    this.scene.tweens.add({
      targets: [this, this.aura],
      scale: 2,
      alpha: 0,
      duration: 250,
      onComplete: () => {
        this.aura.destroy();
        this.destroy();
      },
    });
  }
}

export class KeyPickup extends Floating {
  constructor(scene: Phaser.Scene, x: number, y: number, readonly color: string, painted = false) {
    const tint = KEY_COLORS[color]?.tint ?? 0xffffff;
    super(scene, x, y, painted ? FITTINGS : 'key', tint, painted ? 'key' : undefined);
    this.setTint(tint);
    this.body.setSize(22, 12);
  }
}

export class WeaponPickup extends Floating {
  constructor(scene: Phaser.Scene, x: number, y: number, readonly weapon: WeaponId) {
    super(scene, x, y, weaponTexture(weapon), 0xffcd75);
  }
}

/** Tocha na parede: chama animada e luz que tremula */
/** Raio do buraco de luz de uma tocha e do brilho quente por cima */
const TORCH_LIGHT_R = 150;
const TORCH_GLOW_R = 90;

export function addTorch(scene: Phaser.Scene, x: number, y: number) {
  scene.add.sprite(x, y, tileSheet(), tileFrame(TILE.TORCH)).setOrigin(0.5, 1).play(torchAnim());
  // Brilho quente por cima da escuridão; o buraco de luz em si vem do Lighting
  const glow = scene.add
    .image(x, y - 22, 'glow')
    .setTint(0xff8c28)
    .setAlpha(0.22)
    .setScale(TORCH_GLOW_R / 64)
    .setDepth(GLOW_DEPTH)
    .setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({ targets: glow, alpha: 0.17, scale: (TORCH_GLOW_R * 0.95) / 64, duration: 90 + Math.random() * 60, yoyo: true, repeat: -1 });
  lightingOf(scene)?.add(x, y - 22, TORCH_LIGHT_R);
}

/** Na frente dos personagens: quem cai fica entre os espinhos */
const SPIKES_DEPTH = 7;
/** Peças de cada ato na folha: ferro no 1, coral no 2 (scripts/art/traps.mjs) */
const SPIKE_VARIANTS = 4;
/** Opacidade da cópia por cima da escuridão: espinho se vê até no breu */
const SPIKE_BEACON = 0.45;

/** Espinhos de um tile (o do mapa fica escondido, só com o dano: systems/Level.ts) */
export function addSpikes(scene: Phaser.Scene, tile: Phaser.Tilemaps.Tile, act: number) {
  tile.setVisible(false);
  const frame = ((tile.x * 7 + tile.y * 3) % SPIKE_VARIANTS) + (act === 2 ? SPIKE_VARIANTS : 0);
  const add = (depth: number) => scene.add.image(tile.getCenterX(), tile.getCenterY(), 'spikes', frame).setDepth(depth);
  const spikes = add(SPIKES_DEPTH);
  add(LIGHT_DEPTH + 0.2).setAlpha(SPIKE_BEACON);
  return spikes;
}

/** Lava: superfície que borbulha, brilho quente por cima da escuridão e luz ao longo dela */
export function addLava(scene: Phaser.Scene, area: Area) {
  const { x, y, w, h } = area;
  scene.add.rectangle(x, y, w, h, 0xb22814).setOrigin(0).setDepth(-4);
  const surface = scene.add.rectangle(x, y, w, 6, 0xffb13b).setOrigin(0).setDepth(-4);
  scene.tweens.add({ targets: surface, alpha: 0.6, duration: 400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  const light = lightingOf(scene);
  for (let lx = x + 32; lx < x + w; lx += 64) {
    const glow = scene.add
      .image(lx, y, 'glow')
      .setTint(0xff6a20)
      .setAlpha(0.3)
      .setScale(1.2, 0.6)
      .setDepth(GLOW_DEPTH)
      .setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: glow, alpha: 0.18, duration: 300 + Math.random() * 300, yoyo: true, repeat: -1 });
    light?.add(lx, y, 90);
  }
}

/** Plataforma de salto: base com setas e um brilho que pulsa */
export class JumpPad extends Phaser.GameObjects.Zone {
  declare body: Phaser.Physics.Arcade.StaticBody;
  private cooldown = 0;

  constructor(scene: Phaser.Scene, area: Area, readonly vx: number, readonly vy: number, painted = false) {
    super(scene, area.x + area.w / 2, area.y + area.h / 2, area.w, area.h);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    const bottom = area.y + area.h;
    for (let x = area.x; x < area.x + area.w; x += 32) {
      const slab = painted ? scene.add.image(x + 16, bottom, FITTINGS, 'jumppad') : scene.add.image(x + 16, bottom, 'jumppad').setOrigin(0.5, 1);
      if (painted) lightingOf(scene)?.shade?.(slab);
    }
    const glow = scene.add
      .image(this.x, bottom - 6, 'glow')
      .setTint(0x73eff7)
      .setScale(area.w / 80, 0.5)
      .setAlpha(0.5)
      .setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: glow, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 });
  }

  /** Pode lançar agora? (evita disparar vários quadros seguidos) */
  ready(now: number) {
    if (now < this.cooldown) return false;
    this.cooldown = now + 300;
    return true;
  }
}
