import type Phaser from 'phaser';
import { device } from '../controls/device';
import { play } from '../systems/Audio';
import { UI_CLICK } from '../systems/Input';
import { accentOf } from './panel';
import { INK, write } from './type';

/** Treino: o que se escolhe do equipamento (no registry; null fora dele) */
export const HUD_ARMORY = 'hudArmory';
export interface Armory {
  act(): number;
  /** 0 = de fábrica, 1 = Mk II, 2 = Mk III */
  level(): number;
  /** 0 = sem armadura, 1 a 3 = armadura (Ato 1) ou patente do traje (Ato 2) */
  armor(): number;
  setAct(act: number): void;
  setLevel(level: number): void;
  setArmor(level: number): void;
}

const ROW = 11;
const ROWS = 3;
/** Largura das opções e o que as teclas somam na esquerda */
const W = 70;
const CAPS = 12;

interface Option {
  text: string;
  on: () => boolean;
  pick: () => void;
}
interface Tab {
  plate: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.BitmapText;
  box: [x: number, w: number, y: number];
  on: () => boolean;
}

/** Quadro sempre à vista no treino: armas do Ato 1 ou lâminas e braço do Ato 2, o nível de todas elas e a armadura */
export class ArsenalPanel {
  private root: Phaser.GameObjects.Container;
  private tabs: Tab[] = [];
  private zones: Phaser.GameObjects.Zone[] = [];
  private seen = '';
  private over: Tab | null = null;
  /** As teclas que trocam só aparecem para quem está no teclado */
  private caps = device() === 'mouse' ? CAPS : 0;

  constructor(
    private scene: Phaser.Scene,
    hud: Phaser.GameObjects.Layer,
    /** Canto direito, em cima */
    right: number,
    top: number,
    private armory: Armory,
  ) {
    const w = W + this.caps;
    const x = right - w;
    const back = scene.add.graphics();
    const h = ROW * ROWS + 6;
    back.fillStyle(0x07050a, 0.72).fillRect(x, top, w, h);
    back
      .fillStyle(INK.iron)
      .fillRect(x, top, w, 0.5)
      .fillRect(x, top + h - 0.5, w, 0.5);
    this.root = scene.add.container(0, 0, [back]);
    hud.add(this.root);
    const row = (i: number, key: string, texts: string[], from: number, now: () => number, set: (n: number) => void) =>
      this.row(
        x,
        top + 8.5 + i * ROW,
        key,
        texts.map((text, n) => ({ text, on: () => now() === from + n, pick: () => set(from + n) })),
      );
    row(0, 'T', ['ATO 1', 'ATO 2'], 1, armory.act, armory.setAct);
    row(1, 'R', ['MK I', 'II', 'III'], 0, armory.level, armory.setLevel);
    row(2, 'F', ['ROUPA', 'I', 'II', 'III'], 0, armory.armor, armory.setArmor);
  }

  /** O ponteiro está num dos botões (a mira some) */
  get hover() {
    return !!this.over;
  }

  /** Uma fileira: a tecla que troca e as opções, cada uma da largura do seu texto */
  private row(x: number, y: number, key: string, options: Option[]) {
    const { scene, root, caps } = this;
    if (caps) {
      const cap = scene.add.graphics();
      cap
        .fillStyle(0x08060a)
        .fillRect(x + 3, y - 4.5, 9, 9)
        .fillStyle(0x57495e)
        .fillRect(x + 3.5, y - 4, 8, 8)
        .fillStyle(0x3a3042)
        .fillRect(x + 4, y - 3.5, 7, 6);
      root.add([cap, write(scene, x + 7.5, y - 0.5, key, { align: 0.5 })]);
    }
    const labels = options.map(({ text }) => write(scene, 0, y, text, { align: 0.5 }));
    const spare = (W - 6 - labels.reduce((sum, l) => sum + l.width, 0)) / options.length;
    let at = x + caps + 3;
    options.forEach(({ on, pick }, i) => {
      const label = labels[i];
      const w = Math.round((label.width + spare) * 2) / 2;
      const plate = scene.add.graphics();
      label.setX(Math.round((at + (w - 1.5) / 2) * 2) / 2);
      root.add([plate, label]);
      const tab: Tab = { plate, label, box: [at, w - 1.5, y], on };
      this.tabs.push(tab);
      const zone = scene.add
        .zone(at, y, w - 1, ROW - 1)
        .setOrigin(0, 0.5)
        .setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => (this.over = tab)).on('pointerout', () => this.over === tab && (this.over = null));
      zone.on('pointerdown', () => {
        scene.game.events.emit(UI_CLICK); // o clique não vira tiro
        play('ui.tick');
        pick();
      });
      this.zones.push(zone);
      at += w;
    });
  }

  update() {
    const id = [this.armory.act(), this.armory.level(), this.armory.armor(), this.over ? this.tabs.indexOf(this.over) : ''].join();
    if (id === this.seen) return;
    this.seen = id;
    const accent = accentOf(this.armory.act());
    for (const tab of this.tabs) {
      const [x, w, y] = tab.box;
      const on = tab.on();
      tab.plate
        .clear()
        .fillStyle(on ? accent : INK.iron, on ? 1 : 0.7)
        .fillRect(x, y - 4.5, w, 9)
        .fillStyle(on ? 0x3a2a24 : 0x14101a)
        .fillRect(x + 0.5, y - 4, w - 1, 8);
      tab.label.setTint(on ? accent : this.over === tab ? INK.bone : INK.dim);
    }
  }

  destroy() {
    this.root.destroy();
    for (const z of this.zones) z.destroy();
  }
}
