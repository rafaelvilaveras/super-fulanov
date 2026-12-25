import Phaser from 'phaser';
import { FITTINGS } from '../art/scenes';
import { ITEMS_SHEET, showItem } from '../art/items';
import { POWER_DURATION, POWERS } from '../data/items';
import { KEY_COLORS } from '../entities/LevelProps';
import type { HudPhase, HudPowers } from './hud';
import { INK, PX, write } from './type';

/** As chaves ficam embaixo da arma (no Ato 2 há duas barras a mais por cima) */
const KEYS = { x: 37, y: 41, step: 11, lower: 12 } as const;
const POWER = { step: 15, bar: 24 } as const;

/** O que se carrega por um tempo: as chaves em mãos e os poderes, com o tempo que resta */
export class StashHud {
  private keys: Phaser.GameObjects.Container;
  private had = '';
  private powers: Phaser.GameObjects.Container;
  private rows = new Map<string, { box: Phaser.GameObjects.Container; text: Phaser.GameObjects.BitmapText; bar: Phaser.GameObjects.Graphics }>();

  constructor(
    private scene: Phaser.Scene,
    hud: Phaser.GameObjects.Layer,
    /** Canto direito de onde os poderes descem */
    private at: { x: number; y: number },
  ) {
    this.keys = scene.add.container();
    this.powers = scene.add.container();
    hud.add([this.keys, this.powers]);
  }

  lower(on: boolean) {
    this.keys.setY(on ? KEYS.lower : 0);
  }

  showKeys(phase: HudPhase | null | undefined) {
    const now = phase?.keys() ?? [];
    const id = now.join();
    if (id === this.had) return;
    const fresh = now.length > this.had.split(',').filter(Boolean).length;
    this.had = id;
    this.keys.removeAll(true);
    now.forEach((color, i) => {
      const key = this.scene.add
        .image(KEYS.x + i * KEYS.step, KEYS.y, FITTINGS, 'key')
        .setScale(PX)
        .setAngle(90)
        .setTint(KEY_COLORS[color]?.tint ?? 0xffffff);
      this.keys.add(key);
      if (fresh && i === now.length - 1)
        this.scene.tweens.add({ targets: key, scale: { from: PX * 2.4, to: PX }, duration: 320, ease: 'Back.easeOut' });
    });
  }

  showPowers(list: HudPowers | undefined) {
    const { scene, rows } = this;
    const now = new Set((list ?? []).map((p) => p.id as string));
    for (const [id, { box }] of rows)
      if (!now.has(id)) {
        box.destroy();
        rows.delete(id);
      }
    (list ?? []).forEach(({ id, seconds }, i) => {
      let row = rows.get(id);
      if (!row) {
        const icon = scene.add.sprite(-6, 0, ITEMS_SHEET).setScale(PX * 0.75);
        showItem(icon, id);
        const text = write(scene, -16, -1, '', { face: 'menu', align: 1 });
        const bar = scene.add.graphics();
        row = { box: scene.add.container(0, 0, [bar, icon, text]), text, bar };
        rows.set(id, row);
        this.powers.add(row.box);
      }
      row.box.setPosition(this.at.x, this.at.y + 5 + i * POWER.step);
      const last = seconds <= 5;
      row.text.setText(String(seconds)).setTint(last ? 0xff6a5a : INK.bone);
      const full = Math.min(1, (seconds * 1000) / POWER_DURATION);
      row.bar
        .clear()
        .fillStyle(0x08060a, 0.7)
        .fillRect(-16 - POWER.bar - 0.5, 5, POWER.bar + 1, 2)
        .fillStyle(POWERS[id].color)
        .fillRect(-16 - POWER.bar * full, 5.5, POWER.bar * full, 1);
    });
  }
}
