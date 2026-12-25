import Phaser from 'phaser';
import { isArm, isBlade, isGun, type WeaponDef } from '../data/weapons';
import type { Sighting } from '../systems/Input';
import { ARM_SIGHTS, bare, BLADE_SIGHTS, execution, GUN_SIGHTS, newSight, PLATE, Plate, type Sight } from './reticles';
import { INK, piece, PX } from './type';

/** O que a arma em mãos mostra na mira; no registry: `Aim`, ou null sem jogador */
export const HUD_AIM = 'hudAim';
/** Evento global: o jogador atirou */
export const SHOT = 'aim-shot';
/** Evento global: o tiro do jogador acertou alguém: `{ died?: boolean; head?: boolean }` */
export const HIT_MARK = 'aim-hit';

export interface AimReading {
  /** Arma em mãos, no nível dela; null: nenhuma */
  def: WeaponDef | null;
  /** Do ombro até onde ele mira: rumo (rad) e distância (px) */
  aim: number;
  distance: number;
  /** Recarga, 0 a 1 */
  ready: number;
  /** Feixe ligado */
  firing: boolean;
  /** Lâmina e braço (Ato 2) */
  duel: { near: boolean; charge: number; fury: boolean; away: boolean; grab: boolean; open: boolean; arm: WeaponDef | null } | null;
}
export interface Aim {
  read(): AimReading;
  /** Onde ela se desenha, com a câmera deste quadro; null: não se sabe ainda */
  place(): Sighting | null;
}
export interface HitMark {
  died?: boolean;
  head?: boolean;
}

const MARK_MS = { hit: 170, died: 340 } as const;
/** Abaixo desta cadência (ms) é rajada: cada tiro pesa menos na mira e a esquenta */
const BURST_MS = 200;
/** O círculo do espalhamento não cobre a tela */
const MAX_GAP = 30;
const TEXTURE = 'mira';
/** Sem o mouse, a mira desliza de um alvo para o outro (meia-vida, ms) se o salto passa disto (unidades da tela) */
const GLIDE = { ms: 38, jump: 7 } as const;

/** Aproxima `from` de `to`, com a meia-vida de `ms` */
const ease = (from: number, to: number, delta: number, ms: number) => from + (to - from) * (1 - Math.exp(-delta / ms));

/** A mira, no lugar do cursor: um desenho para cada arma (reticles.ts) e as marcas de acerto */
export class Crosshair {
  private box: Phaser.GameObjects.Container;
  private marks: Phaser.GameObjects.Image[];
  private readonly plate = new Plate();
  private readonly image = new ImageData(PLATE, PLATE);
  private readonly tex: Phaser.Textures.CanvasTexture;
  private readonly sight = newSight();
  /** Forma do braço que a mira ainda mostra enquanto se apaga */
  private arm: WeaponDef | null = null;
  private burst = false;
  private mark = { left: 0, ms: 1, died: false };
  private aim: Aim | null = null;
  private delta = 0;
  private lock: object | null | undefined;
  /** Quanto falta para ela chegar ao lugar (unidades da tela) */
  private lag = { x: 0, y: 0 };

  constructor(private scene: Phaser.Scene) {
    const { textures, game } = scene;
    this.tex = textures.exists(TEXTURE) ? (textures.get(TEXTURE) as Phaser.Textures.CanvasTexture) : textures.createCanvas(TEXTURE, PLATE, PLATE)!;
    this.marks = [0, 90, 180, 270].map((a) => piece(scene, 0, 0, 'mira-acerto').setAngle(a));
    this.box = scene.add.container(0, 0, [scene.add.image(0, 0, TEXTURE).setScale(PX), ...this.marks]).setVisible(false);
    const onShot = () => {
      const { sight, burst } = this;
      sight.kick = burst ? 0.6 : 1;
      sight.spin += 0.35;
      if (burst) sight.heat = Math.min(1, sight.heat + 0.22);
    };
    const onHit = ({ died = false, head = false }: HitMark) => {
      this.mark = { left: died ? MARK_MS.died : MARK_MS.hit, ms: died ? MARK_MS.died : MARK_MS.hit, died };
      for (const m of this.marks) m.setTint(died ? 0xff4a40 : head ? INK.gold : 0xffffff);
    };
    game.events.on(SHOT, onShot).on(HIT_MARK, onHit);
    // Só na hora de desenhar a câmera do jogo está onde vai ficar neste quadro
    scene.events.on(Phaser.Scenes.Events.PRE_RENDER, this.place, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      game.events.off(SHOT, onShot).off(HIT_MARK, onHit);
      scene.events.off(Phaser.Scenes.Events.PRE_RENDER, this.place, this);
    });
  }

  update(delta: number, on: boolean) {
    const aim = on ? (this.scene.registry.get(HUD_AIM) as Aim | null | undefined) : null;
    this.aim = aim ?? null;
    this.delta = delta;
    this.mark.left = Math.max(0, this.mark.left - delta);
    if (!aim) return;
    this.paint(aim.read(), delta);
    this.showMarks();
  }

  private place() {
    const { box, lag } = this;
    const at = this.aim?.place();
    if (!at) return void box.setVisible(false);
    const { zoom } = this.scene.cameras.main;
    const [x, y] = [at.x / zoom, at.y / zoom];
    const fade = 1 - Math.exp(-this.delta / GLIDE.ms);
    if (at.lock === undefined || !box.visible) lag.x = lag.y = 0;
    else if (at.lock !== this.lock) {
      const [dx, dy] = [box.x - x, box.y - y];
      if (Math.hypot(dx, dy) > GLIDE.jump) [lag.x, lag.y] = [dx, dy];
    }
    lag.x -= lag.x * fade;
    lag.y -= lag.y * fade;
    this.lock = at.lock;
    box
      .setPosition(x + lag.x, y + lag.y)
      .setAlpha(at.lock === undefined || !box.visible ? at.strength : box.alpha + (at.strength - box.alpha) * fade)
      .setVisible(true);
  }

  private paint({ def, duel, aim, distance, ready, firing }: AimReading, delta: number) {
    const { plate, sight: s, tex } = this;
    s.t += delta;
    s.kick *= Math.exp(-delta / 75);
    s.heat *= Math.exp(-delta / 260);
    s.gap = ease(s.gap, Math.min(MAX_GAP, Math.tan(Phaser.Math.DegToRad(def?.spread ?? 0)) * distance), delta, 60);
    this.burst = !!def && def.cooldown < BURST_MS;
    const { near = false, charge = 0, fury = false, away = false } = duel ?? {};
    Object.assign(s, { aim, ready, firing, near, charge, fury, away } satisfies Partial<Sight>);
    s.grip = ease(s.grip, duel?.grab ? 1 : 0, delta, 55);
    s.open = ease(s.open, duel?.open ? 1 : 0, delta, 45);
    if (duel?.arm) this.arm = duel.arm;

    plate.clear();
    if (this.arm && isArm(this.arm.id) && s.grip > 0.04) {
      s.color = this.arm.color;
      ARM_SIGHTS[this.arm.id](plate, s);
    }
    s.color = def?.color ?? 0;
    if (s.open > 0.04) execution(plate, s);
    // Com alguém aberto, a lâmina some: o próximo golpe é a execução
    if (def && isGun(def.id)) GUN_SIGHTS[def.id](plate, s);
    else if (def && isBlade(def.id) && !duel?.open) BLADE_SIGHTS[def.id](plate, s);
    else bare(plate, s);
    plate.stamp(this.image);
    tex.context.putImageData(this.image, 0, 0);
    tex.refresh();
  }

  private showMarks() {
    const { left, ms, died } = this.mark;
    const k = left / ms;
    const reach = (died ? 6.5 : 5) + (1 - k) * 2;
    this.marks.forEach((m, i) => {
      const [x, y] = [i === 0 || i === 3 ? -1 : 1, i < 2 ? -1 : 1];
      m.setVisible(k > 0)
        .setPosition(x * reach, y * reach)
        .setAlpha(Math.min(1, k * 2.2));
    });
  }
}
