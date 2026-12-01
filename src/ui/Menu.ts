import Phaser from 'phaser';
import { ZOOM } from '../config';
import { sfx } from '../systems/Audio';

export interface MenuItem {
  label: string;
  action: () => void;
}

export const TEXT_STYLE = {
  fontFamily: 'monospace',
  color: '#f4f4f4',
  stroke: '#1a1c2c',
  strokeThickness: 2,
  resolution: ZOOM, // rasteriza na resolução real do canvas, não em 320x180
};

const LINE = 14;
const HIT_W = 150;

/** Menu vertical: ↑↓/W/S ou mouse escolhem; Z/Enter/Espaço ou clique confirmam. */
export class Menu {
  private index = 0;
  private texts: Phaser.GameObjects.Text[];
  private zones: Phaser.GameObjects.Zone[];
  private onKey = (e: KeyboardEvent) => {
    if (e.code === 'ArrowUp' || e.code === 'KeyW') this.move(-1);
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') this.move(1);
    else if (e.code === 'KeyZ' || e.code === 'Enter' || e.code === 'Space') this.confirm();
  };

  constructor(
    private scene: Phaser.Scene,
    x: number,
    y: number,
    private items: MenuItem[],
    selected = 0,
  ) {
    this.index = Phaser.Math.Clamp(selected, 0, items.length - 1);
    this.texts = items.map((item, i) =>
      scene.add.text(x, y + i * LINE, item.label, { ...TEXT_STYLE, fontSize: '10px' }).setOrigin(0.5),
    );
    // Área de clique fixa por item (o texto muda de largura com as setas "> <")
    this.zones = items.map((_, i) => {
      const zone = scene.add.zone(x, y + i * LINE, HIT_W, LINE).setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => this.select(i));
      zone.on('pointerdown', () => {
        this.select(i);
        this.confirm();
      });
      return zone;
    });
    this.refresh();
    scene.input.keyboard!.on('keydown', this.onKey);
  }

  destroy() {
    this.scene.input.keyboard?.off('keydown', this.onKey);
    this.texts.forEach((t) => t.destroy());
    this.zones.forEach((z) => z.destroy());
  }

  private confirm() {
    sfx.confirm();
    this.items[this.index].action();
  }

  private select(i: number) {
    if (i === this.index) return;
    this.index = i;
    sfx.select();
    this.refresh();
  }

  private move(delta: number) {
    if (this.items.length < 2) return;
    this.select(Phaser.Math.Wrap(this.index + delta, 0, this.items.length));
  }

  private refresh() {
    this.texts.forEach((t, i) => {
      const on = i === this.index;
      t.setText(on ? `> ${this.items[i].label} <` : this.items[i].label).setColor(on ? '#ffcd75' : '#94b0c2');
    });
  }
}
