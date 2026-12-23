import Phaser from 'phaser';
import type { HudVitals } from './hud';
import { diamond } from './ornaments';
import { INK, piece, write } from './type';

// Alto da tela, à esquerda: o aro com o rosto da roupa em uso, a vida em gomos de 20 e a armadura. Medidas no espaço das telas.

const RING = { x: 15, y: 15 } as const;
/** Cada gomo: 20 de vida, 9 de largura (100 = 5 gomos; com todos os tanques, 10) */
const PER = 20;
const SEG = 9;
const LIFE = { x: 37, y: 7, h: 5 } as const;
const ARMOR = { x: 37, y: 16, h: 2.5 } as const;
/** O pedaço perdido fica claro por um instante (ms) e escorre (vida por segundo) */
const LAG = { wait: 320, speed: 90 } as const;
/** Fração da vida em que o número e o rosto avisam */
export const LOW_LIFE = 0.25;
const HURT_MS = 260;

const RED = { light: 0xf26a58, main: 0xb8202c, dark: 0x6c0c1a };
const STEEL = { light: 0xd4f2ff, main: 0x5aa8cc, dark: 0x27506c };
const { Clamp: clamp } = Phaser.Math;

export class VitalsHud {
  private box: Phaser.GameObjects.Container;
  private g: Phaser.GameObjects.Graphics;
  private ring: Phaser.GameObjects.Image;
  private face: Phaser.GameObjects.Image;
  private shield: Phaser.GameObjects.Image;
  private life: Phaser.GameObjects.BitmapText;
  private armor: Phaser.GameObjects.BitmapText;
  private now: HudVitals | null = null;
  private ghost = 0;
  private wait = 0;
  private hurt = 0;
  private t = 0;

  constructor(scene: Phaser.Scene, hud: Phaser.GameObjects.Layer) {
    this.g = scene.add.graphics();
    this.ring = piece(scene, RING.x, RING.y, 'aro-1');
    this.face = piece(scene, RING.x, RING.y, 'retrato-soldado');
    this.shield = piece(scene, ARMOR.x - 5, ARMOR.y + 1, 'escudo');
    this.life = write(scene, 0, LIFE.y + LIFE.h / 2, '');
    this.armor = write(scene, 0, ARMOR.y + ARMOR.h / 2, '', { color: STEEL.light });
    this.box = scene.add
      .container(0, 0, [this.ring, this.face, this.g, piece(scene, LIFE.x - 5, LIFE.y + 2, 'gota'), this.shield, this.life, this.armor])
      .setVisible(false);
    hud.add(this.box);
  }

  show(v: HudVitals | undefined) {
    this.box.setVisible(!!v);
    const was = this.now;
    this.now = v ?? null;
    if (!v) return;
    // O mesmo jogador perdeu vida ou armadura (o que passa do máximo escorre sozinho: não é golpe)
    const lost = (before: number, now: number, max: number) => now < before && (before <= max || before - now > 2);
    if (was && was.sheet === v.sheet && (lost(was.hp, v.hp, v.maxHp) || lost(was.armor, v.armor, 100))) {
      this.hurt = HURT_MS;
      this.wait = LAG.wait;
    }
    if (!was || v.hp >= this.ghost) this.ghost = v.hp;
    this.ring.setFrame(v.sheet.startsWith('fulanov-b') ? 'aro-2' : 'aro-1');
    const name = `retrato-${v.sheet}`;
    if (this.face.texture.has(name)) this.face.setFrame(name);
  }

  update(delta: number) {
    const v = this.now;
    if (!v) return;
    this.t += delta;
    this.hurt = Math.max(0, this.hurt - delta);
    if ((this.wait -= delta) < 0) this.ghost = Math.max(v.hp, this.ghost - (LAG.speed * delta) / 1000);
    const low = v.hp <= v.maxHp * LOW_LIFE;
    const beat = low ? 0.5 + 0.5 * Math.sin(this.t / 110) : 0;
    // Golpe: a placa treme e o rosto acende
    this.box.setPosition(this.hurt ? Math.round(Math.sin(this.t * 0.09) * (this.hurt / HURT_MS) * 3) / 2 : 0, 0);
    const flash = this.hurt > HURT_MS * 0.6;
    this.face
      .setTintMode(flash ? Phaser.TintModes.FILL : Phaser.TintModes.MULTIPLY)
      .setTint(v.hp <= 0 ? 0x4a3038 : flash ? 0xffe8d8 : this.hurt || beat > 0.5 ? 0xff8a80 : 0xffffff);
    this.draw(v, low && beat > 0.5);
  }

  private draw(v: HudVitals, warn: boolean) {
    const g = this.g.clear();
    const width = (v.maxHp / PER) * SEG;
    const { x, y, h } = LIFE;
    const at = (hp: number) => (Math.min(hp, v.maxHp) / PER) * SEG;
    this.plate(x, y, width, h);
    g.fillStyle(0x2c161c).fillRect(x, y, width, h);
    g.fillStyle(0xf2e6cc).fillRect(x, y, at(this.ghost), h);
    this.fill(x, y, at(v.hp), h, warn ? { light: 0xffb0a0, main: 0xe84a44, dark: 0x9a1a24 } : RED);
    // Vida além do máximo (Mega): por cima, em ouro
    const over = Math.max(0, v.hp - v.maxHp);
    if (over) {
      const w = Math.min(width, (over / PER) * SEG);
      g.fillStyle(0xffe9a8).fillRect(x, y, w, 0.5);
      g.fillStyle(INK.gold).fillRect(x, y + 0.5, w, 1.5);
    }
    g.fillStyle(0x12070b);
    for (let i = 1; i < v.maxHp / PER; i++) g.fillRect(x + i * SEG - 0.5, y, 0.5, h);
    this.cap(x + width + 2, y + h / 2, over ? INK.gold : RED.main);
    this.life
      .setText(String(v.hp))
      .setX(x + width + 7)
      .setTint(warn ? 0xff6a5a : over ? INK.gold : INK.bone);

    const worn = v.armor > 0;
    this.shield.setVisible(worn);
    this.armor.setVisible(worn);
    if (!worn) return;
    // Armadura: 100 enchem a barra; daí para cima, a segunda camada, mais clara
    const full = (100 / PER) * SEG;
    this.plate(ARMOR.x, ARMOR.y, full, ARMOR.h);
    g.fillStyle(0x15212a).fillRect(ARMOR.x, ARMOR.y, full, ARMOR.h);
    this.fill(ARMOR.x, ARMOR.y, (clamp(v.armor, 0, 100) / 100) * full, ARMOR.h, STEEL);
    if (v.armor > 100) g.fillStyle(0xf0fcff).fillRect(ARMOR.x, ARMOR.y + 0.5, ((v.armor - 100) / 100) * full, 1);
    this.cap(ARMOR.x + full + 2, ARMOR.y + ARMOR.h / 2, STEEL.main);
    this.armor.setText(String(v.armor)).setX(ARMOR.x + full + 7);
  }

  /** Fundo escuro com um filete em volta */
  private plate(x: number, y: number, w: number, h: number) {
    this.g.fillStyle(0x08060a, 0.85).fillRect(x - 1, y - 1, w + 2, h + 2);
    this.g
      .fillStyle(0x6a6070)
      .fillRect(x - 1, y - 1.5, w + 2, 0.5)
      .fillRect(x - 1, y + h + 1, w + 2, 0.5);
  }
  private fill(x: number, y: number, w: number, h: number, { light, main, dark }: typeof RED) {
    if (w <= 0) return;
    this.g.fillStyle(main).fillRect(x, y, w, h);
    this.g.fillStyle(light).fillRect(x, y, w, h > 3 ? 1 : 0.5);
    this.g.fillStyle(dark).fillRect(x, y + h - (h > 3 ? 1 : 0.5), w, h > 3 ? 1 : 0.5);
  }
  private cap(x: number, y: number, color: number) {
    this.g.fillStyle(0x08060a);
    diamond(this.g, x, y, 3);
    this.g.fillStyle(color);
    diamond(this.g, x, y, 1.75);
  }
}
