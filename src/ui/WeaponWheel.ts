import Phaser from 'phaser';
import { weaponTexture } from '../art/sprites';
import { UI_WIDTH } from '../config';
import { wheel, wheelAngle } from '../controls/swap';
import { SLOT_ORDER, weaponName, WEAPONS } from '../data/weapons';
import type { HudArsenal } from './hud';
import { diamond } from './ornaments';
import { INK, PX, write } from './type';
import { levelPips } from './WeaponHud';

/** Meio da roda e a distância até as armas, na largura e na altura */
const AT = { x: UI_WIDTH / 2, y: 90 } as const;
const REACH = { x: 82, y: 56 } as const;
/** Quanto cabe do desenho de cada arma */
const ICON = { w: 34, h: 13 } as const;
/** Abre e fecha neste tempo (meia-vida, ms) */
const PACE = 45;

type Held = HudArsenal['weapons'][number];

/** A roda de armas, enquanto o botão de trocar fica seguro no controle ou na tela (controls/swap.ts diz quando e qual) */
export class WeaponWheel {
  private box: Phaser.GameObjects.Container;
  private g: Phaser.GameObjects.Graphics;
  private pips: Phaser.GameObjects.Graphics;
  private name: Phaser.GameObjects.BitmapText;
  private note: Phaser.GameObjects.BitmapText;
  private spokes: { slot: number; icon: Phaser.GameObjects.Image; count: Phaser.GameObjects.BitmapText }[];
  private arsenal?: HudArsenal;
  private seen = '';

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics();
    this.pips = scene.add.graphics();
    this.name = write(scene, 0, -2, '', { face: 'menu', color: INK.gold, align: 0.5 });
    this.note = write(scene, 0, 8, '', { color: INK.dim, align: 0.5 });
    this.spokes = SLOT_ORDER.map((slot) => ({
      slot,
      icon: scene.add.image(0, 0, 'pixel').setVisible(false),
      count: write(scene, 0, 0, '', { align: 0.5 }),
    }));
    const parts = this.spokes.flatMap(({ icon, count }) => [icon, count]);
    this.box = scene.add
      .container(AT.x, AT.y, [this.g, ...parts, this.pips, this.name, this.note])
      .setAlpha(0)
      .setVisible(false);
  }

  carry(arsenal: HudArsenal | undefined) {
    this.arsenal = arsenal;
    this.seen = '';
  }

  update(delta: number) {
    const { box } = this;
    const { open, slot } = wheel;
    const alpha = box.alpha + ((open ? 1 : 0) - box.alpha) * (1 - Math.exp(-delta / PACE));
    box
      .setAlpha(alpha)
      .setVisible(alpha > 0.02)
      .setScale(0.9 + 0.1 * alpha);
    const now = `${open}${slot}`;
    if (!open || now === this.seen) return;
    this.seen = now;
    this.draw(slot);
  }

  private draw(chosen: number) {
    const { g, pips, arsenal, name, note } = this;
    g.clear();
    pips.clear();
    this.backdrop(g);
    const inHand = (w: Held) => w.id === arsenal?.current || w.id === arsenal?.arm;
    for (const { slot, icon, count } of this.spokes) {
      const w = arsenal?.weapons.find(({ id }) => WEAPONS[id].slot === slot);
      const to = Phaser.Math.DegToRad(wheelAngle(slot));
      const [x, y] = [Math.round(Math.cos(to) * REACH.x), Math.round(Math.sin(to) * REACH.y)];
      icon.setVisible(!!w);
      count.setText('');
      if (!w) {
        g.fillStyle(0x08060a, 0.8);
        diamond(g, x, y, 3);
        g.fillStyle(INK.iron, 0.6);
        diamond(g, x, y, 1.5);
        continue;
      }
      const on = slot === chosen;
      const held = inHand(w);
      const empty = w.ammo <= 0;
      if (on || held) this.plate(g, x, y, on);
      icon
        .setTexture(weaponTexture(w.id, w.level))
        .setPosition(x, y)
        .setAlpha(empty ? 0.35 : 1);
      icon.setScale(Math.min(PX * (on ? 1.25 : 1), ICON.w / icon.width, ICON.h / icon.height));
      if (w.ammo !== Infinity)
        count
          .setText(String(w.ammo))
          .setTint(empty ? INK.blood : on ? INK.bone : INK.dim)
          .setPosition(x, y + 6);
      levelPips(pips, x - (w.level - 1) * 2.5, y - 10, w.level, 0x5ae8ff);
    }
    const pick = arsenal?.weapons.find(({ id }) => WEAPONS[id].slot === chosen);
    name.setText(pick ? weaponName(pick.id, pick.level).toUpperCase() : '');
    note.setText(pick ? 'Solte para pegar' : 'Aponte a arma');
  }

  /** Sombra oval, mais forte no meio */
  private backdrop(g: Phaser.GameObjects.Graphics) {
    for (let i = 0; i < 7; i++) g.fillStyle(0x040206, 0.17).fillEllipse(0, 0, (REACH.x + 34 - i * 6) * 2, (REACH.y + 24 - i * 5) * 2, 48);
  }

  /** O lugar da escolhida, e o da que está em mãos */
  private plate(g: Phaser.GameObjects.Graphics, x: number, y: number, on: boolean) {
    const [w, h] = [ICON.w / 2 + 5, ICON.h / 2 + 4];
    g.fillStyle(on ? 0x2a1a14 : 0x14101a, 0.9).fillRect(x - w, y - h, w * 2, h * 2);
    g.fillStyle(on ? INK.gold : INK.iron);
    g.fillRect(x - w, y - h, w * 2, 0.5).fillRect(x - w, y + h - 0.5, w * 2, 0.5);
    if (!on) return;
    for (const side of [-1, 1]) diamond(g, x + side * w, y, 2);
  }
}
