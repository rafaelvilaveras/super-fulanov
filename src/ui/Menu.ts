import Phaser from 'phaser';
import { UI_SCALE, ZOOM } from '../config';
import { play } from '../systems/Audio';
import { VERSION_LABEL } from '../version';

export interface MenuItem {
  label: string;
  action: () => void;
  /** Volta, sai ou desiste: tem som próprio */
  back?: boolean;
  /** Item ajustável (volume, liga/desliga): ←/→ ou clique na metade esquerda/direita (sem `slider`); devolve o texto novo */
  adjust?: (dir: -1 | 1) => string;
  /**
   * Barra clicável (volume): o texto é `prefix` seguido de `cells` quadradinhos. Clicar/arrastar num
   * quadradinho põe o valor ali; clicar de novo no primeiro quando já vale 1 zera. Devolve o texto novo.
   */
  slider?: { prefix: string; cells: number; get: () => number; set: (value: number) => string };
}

/** Largura de um texto na fonte do menu (a barra usa ■/□, que podem não ter a largura das letras) */
let measurer: CanvasRenderingContext2D | null = null;
function textWidth(text: string) {
  measurer ??= document.createElement('canvas').getContext('2d');
  if (!measurer) return text.length * 6;
  measurer.font = '10px monospace';
  return measurer.measureText(text).width;
}

/** Versão do jogo num canto da tela (título e pausa) */
export function addVersionLabel(scene: Phaser.Scene, x: number, y: number, originX: number, originY: number) {
  return scene.add
    .text(x, y, VERSION_LABEL, { ...TEXT_STYLE, fontSize: '5px', color: '#566c86', strokeThickness: 2 })
    .setOrigin(originX, originY)
    .setDepth(10);
}

export const TEXT_STYLE = {
  fontFamily: 'monospace',
  color: '#f4f4f4',
  stroke: '#1a1c2c',
  strokeThickness: 2,
  resolution: ZOOM * UI_SCALE, // rasteriza na resolução real do canvas, não no espaço de UI 320x180
};

const LINE = 14;
const HIT_W = 150;

/** Menu vertical: ↑↓/W/S ou mouse escolhem; Z/Enter/Espaço ou clique confirmam; ←→/A/D ajustam. */
export class Menu {
  private index = 0;
  private texts: Phaser.GameObjects.Text[];
  private zones: Phaser.GameObjects.Zone[];
  private onKey = (e: KeyboardEvent) => {
    if (e.code === 'ArrowUp' || e.code === 'KeyW') this.move(-1);
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') this.move(1);
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.adjust(-1);
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.adjust(1);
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
      zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
        this.select(i);
        if (this.items[i].slider) this.slide(i, p.worldX, true);
        else if (this.items[i].adjust) this.adjust(p.worldX < x ? -1 : 1);
        else this.confirm();
      });
      // Arrastar com o botão apertado também move a barra
      zone.on('pointermove', (p: Phaser.Input.Pointer) => {
        if (p.isDown && this.items[i].slider) this.slide(i, p.worldX, false);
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
    // Item ajustável: confirmar aumenta (o clique já escolhe o lado)
    if (this.items[this.index].adjust) return this.adjust(1);
    const { back, action } = this.items[this.index];
    play(back ? 'ui.back' : 'ui.confirm');
    action();
  }

  private adjust(dir: -1 | 1) {
    const item = this.items[this.index];
    if (!item.adjust) return;
    item.label = item.adjust(dir);
    play('ui.tick');
    this.refresh();
  }

  /** Põe o valor da barra do item `i` no quadradinho sob o ponteiro (x no espaço da UI) */
  private slide(i: number, px: number, click: boolean) {
    const item = this.items[i];
    const slider = item.slider!;
    const t = this.texts[i];
    const left = t.x - textWidth(t.text) / 2;
    const prefix = (i === this.index ? '> ' : '') + slider.prefix;
    const barStart = left + textWidth(prefix);
    const cellW = textWidth(t.text.slice(prefix.length, prefix.length + slider.cells)) / slider.cells;
    if (px < barStart - cellW / 2) return; // no nome: nada
    let value = Phaser.Math.Clamp(Math.floor((px - barStart) / cellW) + 1, 1, slider.cells);
    if (click && value === 1 && slider.get() === 1) value = 0;
    if (value === slider.get()) return;
    item.label = slider.set(value);
    play('ui.tick');
    this.refresh();
  }

  private select(i: number) {
    if (i === this.index) return;
    this.index = i;
    play('ui.tick');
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
