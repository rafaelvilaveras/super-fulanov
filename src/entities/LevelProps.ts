import Phaser from 'phaser';
import { FITTINGS, LAVA } from '../art/scenes';
import { weaponTexture } from '../art/sprites';
import { TILE_SIZE } from '../config';
import type { Hit, Target } from '../combat/types';
import { TILE, tileFrame, tileSheet, torchAnim } from '../data/tiles';
import { isGun, WEAPONS, type WeaponId } from '../data/weapons';
import { play } from '../systems/Audio';
import type { Fx } from '../systems/Fx';
import { GLOW_DEPTH, LIGHT_DEPTH, lightingOf } from '../systems/Lighting';
import type { Area } from '../systems/Rooms';
import { Floating } from './Floating';

// Peças das mecânicas de nível (montadas pelo systems/Level.ts a partir do Tiled).

/** Cores das chaves (a chave e a fechadura são de metal neutro) */
export const KEY_COLORS: Record<string, { tint: number; name: string }> = {
  ferro: { tint: 0xb0b8c4, name: 'CHAVE DE FERRO' },
  osso: { tint: 0xe8e0c8, name: 'CHAVE DE OSSO' },
  sangue: { tint: 0xd02a30, name: 'CHAVE DE SANGUE' },
  coral: { tint: 0xff7a5c, name: 'CHAVE DE CORAL' },
  perola: { tint: 0xd8f4f0, name: 'CHAVE DE PÉROLA' },
};

/** Destaque de "atire/acione aqui" (alavancas, olhos rúnicos, paredes rachadas): vermelho que pulsa por cima da escuridão */
const TARGET_RED = 0xff2a2a;
const TARGET_PULSE_MS = 450;
/** Faz pulsar em vermelho, por cima da escuridão, entre as opacidades `high` e `low` */
export function pulseRed(scene: Phaser.Scene, targets: Phaser.GameObjects.Image[], high: number, low: number) {
  for (const t of targets) t.setTint(TARGET_RED).setAlpha(high).setDepth(GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({ targets, alpha: low, duration: TARGET_PULSE_MS, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
}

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

/** Aberto, o portão levadiço ainda mostra as pontas no alto do vão */
const GATE_TIPS = 10;
/** Altura da fechadura no portão de chave */
const LOCK_UP = 38;
/**
 * Portão levadiço: sobe inteiro para dentro da rocha, com a fechadura na cor da chave. Devolve quem o redesenha com
 * `visible` px de altura à mostra.
 */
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

/** Portão: bloqueia até abrir (chave, alavanca ou runa); abre recolhendo para cima. Evento `moved`: abriu ou fechou. */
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
  ) {
    super(scene, area.x + area.w / 2, area.y + area.h / 2, area.w, area.h);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    const tint = key ? (KEY_COLORS[key]?.tint ?? 0xffffff) : null;
    this.show = portcullis(scene, area, tint);
    this.show(area.h);
  }

  open(instant = false) {
    if (this.opened) return;
    this.opened = true;
    this.body.enable = false;
    this.emit('moved');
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
    this.emit('moved');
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
  readonly prop = true;
  used = false;
  /** Brilho vermelho pulsante enquanto não foi acionado */
  private aura: Phaser.GameObjects.Image;

  /** `glowY`: centro do brilho em relação ao ponto do objeto; `idle` e `lit`: a peça antes e depois de acionada */
  constructor(scene: Phaser.Scene, x: number, y: number, readonly target: string, glowY: number, idle: string, private lit: string) {
    super(scene, x, y, FITTINGS, idle);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.body.setAllowGravity(false).setImmovable(true);
    this.body.moves = false;
    this.aura = addTargetGlow(scene, x, y + glowY, 0.55);
    lightingOf(scene)?.shade?.(this);
    // Por cima da escuridão (e da grade da frente) até ser acionado: fica visível de longe
    this.setDepth(GLOW_DEPTH + 1);
  }

  /** Já acionado (agora ou num save): apaga o destaque e volta à luz normal do mapa */
  markUsed() {
    this.used = true;
    this.setFrame(this.lit);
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

  constructor(scene: Phaser.Scene, x: number, y: number, target: string) {
    super(scene, x, y, target, -20, 'lever-0', 'lever-1');
    this.body.setSize(20, 24);
  }

  override activate() {
    if (this.used) return;
    play('lever', this);
    super.activate();
  }
}

/** O olho encara de frente quem está a menos disto para os lados */
const RUNE_FRONT = 56;
/** Piscada (ms): entreabre, fecha e entreabre; e o tempo entre uma e outra */
const BLINK = { half: 60, shut: 170, end: 230, every: [1600, 5200] as const };

/** Olho rúnico: só aciona com tiro (costuma ficar atrás de grade, fora do alcance da mão). Segue `prey` com o olhar */
export class Rune extends Trigger {
  private blinkAt = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, target: string, private prey: { x: number }) {
    super(scene, x, y - 16, target, 0, 'rune-front', 'rune-on');
    this.body.setSize(28, 28);
  }

  override preUpdate(time: number, delta: number) {
    super.preUpdate(time, delta);
    if (this.used) return;
    if (time > this.blinkAt + BLINK.end) this.blinkAt = time + Phaser.Math.Between(...BLINK.every);
    const frame = `rune-${this.glance(time - this.blinkAt)}`;
    if (this.frame.name !== frame) this.setFrame(frame);
  }

  /** `t` = ms desde o começo da piscada (negativo: ainda não piscou) */
  private glance(t: number) {
    if (t >= 0) return t < BLINK.half || t >= BLINK.shut ? 'half' : 'shut';
    const dx = this.prey.x - this.x;
    return Math.abs(dx) < RUNE_FRONT ? 'front' : dx < 0 ? 'left' : 'right';
  }

  override activate() {
    if (this.used) return;
    play('rune', this);
    super.activate();
  }
}

/** O corpo da carga passa tanto da parede para cada lado (px): o tiro que bate na rocha ao lado dela também a acerta */
const CHARGE_REACH = 14;

/**
 * Carga de pólvora encravada numa parede rachada: um tiro de qualquer arma a estoura (evento `blow`) e a parede inteira
 * vai junto (systems/Level.ts). É a saída de quem gastou as granadas.
 */
export class Charge extends Phaser.Physics.Arcade.Sprite implements Target {
  declare body: Phaser.Physics.Arcade.Body;
  readonly prop = true;
  readonly matter = 'wood';
  alive = true;
  private aura: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, { x, y, w, h }: Area) {
    super(scene, x + w / 2, y + h / 2, FITTINGS, w > TILE_SIZE ? 'charge' : 'charge-small');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const [bw, bh] = [w + CHARGE_REACH * 2, h + CHARGE_REACH * 2];
    this.body.setAllowGravity(false).setImmovable(true).setSize(bw, bh, false).setOffset(this.displayOriginX - bw / 2, this.displayOriginY - bh / 2);
    this.body.moves = false;
    this.aura = addTargetGlow(scene, this.x, this.y, w > TILE_SIZE ? 1.2 : 0.7);
    // Como a alavanca e o olho: por cima da escuridão, visível de longe
    this.setDepth(GLOW_DEPTH + 1);
  }

  takeHit(_hit: Hit) {
    this.emit('blow');
    return true;
  }

  /** Some no estouro (o corpo fica: quem a acertou ainda pergunta onde ela estava) */
  spend() {
    this.alive = false;
    this.setVisible(false);
    this.scene.tweens.killTweensOf(this.aura);
    this.aura.destroy();
  }
}

export class KeyPickup extends Floating {
  constructor(scene: Phaser.Scene, x: number, y: number, readonly color: string) {
    const tint = KEY_COLORS[color]?.tint ?? 0xffffff;
    super(scene, x, y, FITTINGS, tint, 'key');
    this.setTint(tint);
    this.body.setSize(22, 12);
  }
}

export class WeaponPickup extends Floating {
  constructor(scene: Phaser.Scene, x: number, y: number, readonly weapon: WeaponId) {
    super(scene, x, y, weaponTexture(weapon), isGun(weapon) ? 0xffcd75 : WEAPONS[weapon].color);
  }
}

/** Raio do buraco de luz de uma tocha e do brilho quente por cima */
const TORCH_LIGHT_R = 150;
const TORCH_GLOW_R = 90;

/** Tocha na parede: chama animada e luz que tremula */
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

/** Na frente dos personagens: quem cai afunda */
const POOL_DEPTH = 6;
/** Uma luz a cada tantos px de lava ou ácido, com este raio */
const POOL_LIGHT = { every: 96, r: 105 };
/** Líquidos que matam (textura e animação com o mesmo nome): a luz de cada um e o que sobe dele */
const POOLS = {
  lava: { light: [1.35, 0.52, 0.16], sparks: 'fire' },
  acid: { light: [0.62, 1.1, 0.22], sparks: 'acid' },
} as const;
export type PoolKind = keyof typeof POOLS;
export const isPool = (kind: string): kind is PoolKind => kind in POOLS;

/** Lava ou ácido: a folha se repete na horizontal, com a luz e as faíscas (ou os vapores) que sobem dela */
export function addPool(scene: Phaser.Scene, fx: Fx, kind: PoolKind, { x, y, w, h }: Area) {
  const { light: color, sparks } = POOLS[kind];
  const light = lightingOf(scene);
  for (let at = 0; at < w; at += LAVA.w) {
    const slab = scene.add.sprite(x + at, y - LAVA.surface, kind).setOrigin(0).setDepth(POOL_DEPTH).play(`${kind}-flow`);
    slab.setCrop(0, 0, Math.min(LAVA.w, w - at), Math.min(LAVA.h, h + LAVA.surface));
    light?.shine?.(slab);
  }
  const n = Math.max(1, Math.round(w / POOL_LIGHT.every));
  for (let i = 0; i < n; i++) light?.add(x + ((i + 0.5) * w) / n, y - 6, POOL_LIGHT.r, [...color]);
  fx.embers({ x, y, w }, sparks);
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
    for (let x = area.x; x < area.x + area.w; x += 32) {
      const slab = scene.add.image(x + 16, bottom, FITTINGS, 'jumppad');
      lightingOf(scene)?.shade?.(slab);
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
