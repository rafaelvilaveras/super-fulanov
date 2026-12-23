import Phaser from 'phaser';
import { ITEM_SIZE, ITEMS_SHEET } from '../art/items';
import type { Hit, Target } from '../combat/types';
import { Vitals } from '../combat/Vitals';
import { COLORS, ZOOM } from '../config';
import { lightingOf } from '../systems/Lighting';

const RESPAWN_MS = 2000;
const W = 24;
const H = 44;
/** Linha do chão no quadro do boneco (scripts/art/relics.mjs) */
const FEET = 55;

/** Alvo de treino: parado, com vida 100 (e armadura, se pedido); mostra o dano e renasce. */
export class Dummy extends Phaser.Physics.Arcade.Sprite implements Target {
  declare body: Phaser.Physics.Arcade.Body;
  readonly vitals: Vitals;
  readonly fxColor = 0x94b0c2;
  readonly matter = 'wood';
  readonly hasHead = true;
  private bar: Phaser.GameObjects.Graphics;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private startArmor = 0,
  ) {
    super(scene, x, y, ITEMS_SHEET, `${startArmor ? 'dummy-armor' : 'dummy'}/0`);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    lightingOf(scene)?.shade?.(this);
    this.setOrigin(0.5, FEET / ITEM_SIZE);
    this.body
      .setSize(W, H)
      .setOffset((ITEM_SIZE - W) / 2, FEET - H)
      .setAllowGravity(false)
      .setImmovable(true);
    this.vitals = new Vitals(100);
    this.vitals.armor = startArmor;
    this.bar = scene.add.graphics().setDepth(5);
    this.vitals.on('change', () => this.drawBar());
    this.drawBar();
  }

  get alive() {
    return this.vitals.alive;
  }

  takeHit(hit: Hit) {
    if (!this.alive) return false;
    const before = this.vitals.hp + this.vitals.armor;
    this.vitals.damage(hit.damage, hit.instakill);
    this.popNumber(before - this.vitals.hp - this.vitals.armor, !!hit.head);
    this.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.scene.time.delayedCall(60, () => this.clearTint().setTintMode(Phaser.TintModes.MULTIPLY));
    if (this.alive) return false;

    this.setVisible(false);
    this.scene.time.delayedCall(RESPAWN_MS, () => {
      this.vitals.reset(100, this.startArmor);
      this.setVisible(true);
    });
    return true;
  }

  /** Número de dano subindo e sumindo */
  private popNumber(amount: number, head: boolean) {
    const t = this.scene.add
      .text(this.x + Phaser.Math.Between(-8, 8), this.y - H - 8, head ? `${amount}!` : String(amount), {
        fontFamily: 'monospace',
        fontSize: head ? '20px' : '16px',
        color: head ? '#ef7d57' : '#ffcd75',
        stroke: '#1a1c2c',
        strokeThickness: 4,
        resolution: ZOOM,
      })
      .setOrigin(0.5)
      .setDepth(11);
    this.scene.tweens.add({ targets: t, y: t.y - 28, alpha: 0, duration: 700, onComplete: () => t.destroy() });
  }

  private drawBar() {
    const g = this.bar.clear();
    if (!this.alive) return;
    const x = this.x - 20;
    const y = this.y - H - 12;
    g.fillStyle(COLORS.barEmpty).fillRect(x, y, 40, 4);
    g.fillStyle(COLORS.hp).fillRect(x, y, (40 * this.vitals.hp) / 100, 4);
    if (this.vitals.armor > 0) {
      g.fillStyle(COLORS.barEmpty).fillRect(x, y - 6, 40, 4);
      g.fillStyle(COLORS.armor).fillRect(x, y - 6, (40 * Math.min(100, this.vitals.armor)) / 100, 4);
    }
  }
}
