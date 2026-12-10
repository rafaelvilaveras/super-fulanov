import Phaser from 'phaser';
import { weaponTexture } from '../art/sprites';
import type { Hit, Target } from '../combat/types';
import { TILE, tileFrame, tileSheet, torchAnim } from '../data/tiles';
import type { WeaponId } from '../data/weapons';
import { sfx } from '../systems/Audio';
import { GLOW_DEPTH, lightingOf } from '../systems/Lighting';
import type { Area } from '../systems/Rooms';

// Peças das mecânicas de nível (montadas pelo systems/Level.ts a partir do Tiled).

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
const SECRET_HINT_DEPTH = GLOW_DEPTH + 5;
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

/** Dica discreta na entrada do segredo: um fio de poeira que escapa devagar (`dx`,`dy` = para onde sai) */
export function addSecretHint(scene: Phaser.Scene, x: number, y: number, dx: number, dy: number) {
  const angle = Phaser.Math.RadToDeg(Math.atan2(dy, dx));
  return scene.add
    .particles(x, y, 'pixel', {
      frequency: 420,
      lifespan: 2200,
      speed: { min: 6, max: 16 },
      angle: { min: angle - 35, max: angle + 35 },
      gravityY: -4,
      scale: { min: 1, max: 2 },
      alpha: { start: 0.45, end: 0 },
      tint: 0xb8ab94,
      emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(-12, -12, 24, 24), quantity: 1 },
    })
    .setDepth(SECRET_HINT_DEPTH);
}

/** Portão de grade: bloqueia até abrir (chave, alavanca ou runa); abre recolhendo para cima. */
export class Gate extends Phaser.GameObjects.TileSprite {
  declare body: Phaser.Physics.Arcade.StaticBody;
  opened = false;

  constructor(
    scene: Phaser.Scene,
    area: Area,
    readonly id: string,
    /** Cor da chave que abre (vazio = só alavanca/runa) */
    readonly key: string,
    /** Papel na luta com o chefe: 'entry' começa aberto e fecha na luta; 'exit' abre quando o chefe morre */
    readonly boss = '',
  ) {
    super(scene, area.x + area.w / 2, area.y, area.w, area.h, tileSheet(), tileFrame(TILE.GRATE));
    this.setOrigin(0.5, 0);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    if (key) this.setTint(KEY_COLORS[key]?.tint ?? 0xffffff);
  }

  open(instant = false) {
    if (this.opened) return;
    this.opened = true;
    this.body.enable = false;
    if (instant) {
      this.setVisible(false);
      return;
    }
    sfx.gate();
    this.scene.cameras.main.shake(400, 0.002);
    const full = this.height;
    this.scene.tweens.addCounter({
      from: 1,
      to: 0,
      duration: 700,
      ease: 'Sine.inOut',
      onUpdate: (tw) => this.setSize(this.width, Math.max(1, Math.round(full * (tw.getValue() ?? 0)))),
      onComplete: () => this.setVisible(false),
    });
  }

  /** Desce de volta (arena do chefe fechando atrás do jogador) */
  close() {
    if (!this.opened) return;
    this.opened = false;
    this.body.enable = true;
    this.setVisible(true);
    sfx.gate();
    const full = this.body.height;
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 350,
      ease: 'Cubic.in',
      onUpdate: (tw) => this.setSize(this.width, Math.max(1, Math.round(full * (tw.getValue() ?? 0)))),
      onComplete: () => this.scene.cameras.main.shake(200, 0.006),
    });
  }
}

/** Base dos acionadores que também levam tiro (alavanca, runa): corpo parado, sem gravidade */
abstract class Trigger extends Phaser.Physics.Arcade.Sprite implements Target {
  declare body: Phaser.Physics.Arcade.Body;
  used = false;
  /** Brilho vermelho pulsante enquanto não foi acionado */
  private aura: Phaser.GameObjects.Image;

  /** `glowY`: centro do brilho em relação ao ponto do objeto */
  constructor(scene: Phaser.Scene, x: number, y: number, texture: string, readonly target: string, glowY: number) {
    super(scene, x, y, texture, 0);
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
    this.setFrame(1);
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
  constructor(scene: Phaser.Scene, x: number, y: number, target: string) {
    super(scene, x, y, 'lever', target, -12);
    this.setOrigin(0.5, 1);
    this.body.setSize(20, 24);
  }

  override activate() {
    if (this.used) return;
    sfx.lever();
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
    sfx.rune();
    super.activate();
  }
}

/** Item flutuante (chave, arma): balança e tem aura */
class Floating extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;
  private aura: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string, auraTint: number) {
    super(scene, x, y - 18, texture);
    this.aura = scene.add.image(this.x, this.y, 'glow').setTint(auraTint).setAlpha(0.3).setScale(0.45).setBlendMode(Phaser.BlendModes.ADD);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.body.setAllowGravity(false);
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
  constructor(scene: Phaser.Scene, x: number, y: number, readonly color: string) {
    const tint = KEY_COLORS[color]?.tint ?? 0xffffff;
    super(scene, x, y, 'key', tint);
    this.setTint(tint);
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

  constructor(scene: Phaser.Scene, area: Area, readonly vx: number, readonly vy: number) {
    super(scene, area.x + area.w / 2, area.y + area.h / 2, area.w, area.h);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    const bottom = area.y + area.h;
    for (let x = area.x; x < area.x + area.w; x += 32) scene.add.image(x + 16, bottom, 'jumppad').setOrigin(0.5, 1);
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
