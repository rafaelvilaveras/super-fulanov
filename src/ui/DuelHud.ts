import Phaser from 'phaser';
import { weaponTexture } from '../art/sprites';
import type { HudArsenal, HudDuel } from './hud';
import { diamond } from './ornaments';
import { INK, piece, PX, write } from './type';
import { drawnWidth, levelPips, shade } from './WeaponHud';

// Ato 2, embaixo da vida: a barra da fúria, a da fome, e o que está em cada mão. Medidas no espaço das telas.

const BAR = { x: 37, w: 45 } as const;
const FURY = { y: 15, h: 3, dark: 0x5c1408, main: 0xe0561c, light: 0xffc060, back: 0x26100c } as const;
const HUNGER = { y: 22, h: 2, dark: 0x4a0c1c, main: 0xa83a48, light: 0xf09a90, back: 0x241018 } as const;
const HANDS = { x: 32, y: 32, gap: 7 } as const;
/** Daqui em diante a fome avisa */
const WARN = 80;
/** A barra corre até o valor novo (por segundo) */
const RUN = 260;
const { Clamp: clamp } = Phaser.Math;

type Held = HudArsenal['weapons'][number];

export class DuelHud {
  private box: Phaser.GameObjects.Container;
  private bars: Phaser.GameObjects.Graphics;
  private back: Phaser.GameObjects.Graphics;
  private flame: Phaser.GameObjects.Image;
  private teeth: Phaser.GameObjects.Image;
  private icons: Phaser.GameObjects.Image[];
  private note: Phaser.GameObjects.BitmapText;
  private now: HudDuel | null = null;
  private hands: (Held | null)[] = [null, null];
  /** O que as barras mostram agora */
  private fury = 0;
  private hunger = 0;
  private t = 0;

  constructor(
    private scene: Phaser.Scene,
    hud: Phaser.GameObjects.Layer,
  ) {
    this.bars = scene.add.graphics();
    this.back = scene.add.graphics();
    this.flame = piece(scene, BAR.x - 5, FURY.y + 1, 'furia');
    this.teeth = piece(scene, BAR.x - 5, HUNGER.y + 1, 'fome');
    this.icons = [0, 1].map(() => scene.add.image(0, HANDS.y, 'pixel').setOrigin(0, 0.5).setVisible(false));
    this.note = write(scene, 0, HANDS.y, '');
    this.box = scene.add.container(0, 0, [this.back, ...this.icons, this.note, this.bars, this.flame, this.teeth]).setVisible(false);
    hud.add(this.box);
  }

  show(duel: HudDuel | null) {
    if (!this.now && duel) [this.fury, this.hunger] = [duel.fury, duel.hunger];
    this.now = duel;
    this.box.setVisible(!!duel);
    this.layOut();
  }

  /** O que está em cada mão */
  carry(a: HudArsenal | undefined) {
    this.hands = [a?.current, a?.arm].map((id) => a?.weapons.find((w) => w.id === id) ?? null);
    this.layOut();
  }

  private layOut() {
    const { now, back, note } = this;
    back.clear();
    if (!now) return;
    let x: number = HANDS.x;
    const places: [x: number, held: Held, color: number][] = [];
    this.hands.forEach((held, i) => {
      const icon = this.icons[i].setVisible(!!held);
      if (!held) return;
      const texture = weaponTexture(held.id, held.level);
      icon.setTexture(texture).setX(x);
      icon.setScale(Math.min(PX, 26 / icon.width, 11 / icon.height));
      places.push([x, held, i ? INK.blood : INK.gold]);
      x += Math.round(drawnWidth(this.scene, texture) * icon.scaleX) + HANDS.gap;
    });
    // O que a forma do braço guarda: ossos na boca, ou o golpe do último devorado
    const arm = this.hands[1]?.id;
    note.setText(arm === 'maw' ? `${now.bones}` : arm === 'stolen' ? (now.power ?? '...') : '').setX(x - 3);
    if (places.length) shade(back, HANDS.x - 5, x + note.width, HANDS.y);
    for (const [at, held, color] of places) levelPips(back, at + 2, HANDS.y + 8, held.level, color);
  }

  update(delta: number) {
    const { now } = this;
    if (!now) return;
    this.t += delta;
    const run = (from: number, to: number) => from + clamp(to - from, (-RUN * delta) / 1000, (RUN * delta) / 1000);
    this.fury = run(this.fury, now.fury);
    this.hunger = run(this.hunger, now.hunger);
    this.bars.clear();
    const [armed, limb] = this.hands;
    this.flame.setVisible(!!armed);
    this.teeth.setVisible(!!limb);
    const beat = 0.5 + 0.5 * Math.sin(this.t / 120);
    if (armed) {
      const full = now.fury >= 100;
      this.bar(FURY, this.fury, full ? { dark: 0xc07818, main: beat > 0.5 ? 0xffd860 : 0xf2b040, light: 0xfff6d0 } : FURY);
      this.flame.setTint(full && beat > 0.5 ? 0xffffa0 : 0xffffff).setScale(PX * (full ? 1 + 0.12 * beat : 1));
      if (full) this.sparks();
    }
    if (limb) {
      const warn = now.hunger >= WARN && beat > 0.5;
      this.bar(HUNGER, this.hunger, warn ? { dark: 0x9a1a24, main: 0xf04a50, light: 0xffd0c0 } : HUNGER);
      this.teeth.setTint(warn ? 0xff8a80 : 0xffffff);
    }
  }

  private bar({ y, h, back }: typeof FURY | typeof HUNGER, value: number, { dark, main, light }: { dark: number; main: number; light: number }) {
    const g = this.bars;
    const { x, w } = BAR;
    g.fillStyle(0x08060a, 0.85).fillRect(x - 1, y - 1, w + 2, h + 2);
    g.fillStyle(0x6a6070)
      .fillRect(x - 1, y - 1.5, w + 2, 0.5)
      .fillRect(x - 1, y + h + 1, w + 2, 0.5);
    g.fillStyle(back).fillRect(x, y, w, h);
    const full = Math.round((clamp(value, 0, 100) / 100) * w * 2) / 2;
    if (full > 0) {
      g.fillStyle(main).fillRect(x, y, full, h);
      g.fillStyle(light).fillRect(x, y, full, 0.5);
      g.fillStyle(dark).fillRect(x, y + h - 0.5, full, 0.5);
    }
    g.fillStyle(0x08060a);
    diamond(g, x + w + 2, y + h / 2, h > 2 ? 2.5 : 2);
    g.fillStyle(main);
    diamond(g, x + w + 2, y + h / 2, h > 2 ? 1.5 : 1);
  }

  /** Fúria cheia: fagulhas sobem da barra */
  private sparks() {
    for (let i = 0; i < 6; i++) {
      const k = (this.t / 620 + i * 0.37) % 1;
      const x = BAR.x + ((i * 17.3 + Math.floor(this.t / 620 + i * 0.37) * 23) % BAR.w);
      this.bars
        .fillStyle(k < 0.5 ? 0xfff0b0 : 0xff9a40, 1 - k)
        .fillRect(Math.round((x + Math.sin(k * 6 + i) * 1.2) * 2) / 2, Math.round((FURY.y - 1 - k * 7) * 2) / 2, 0.5, 0.5);
    }
  }
}
