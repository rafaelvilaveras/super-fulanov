import Phaser from 'phaser';
import { type Command, onCommand } from '../controls/commands';
import { play } from '../systems/Audio';
import { VERSION_LABEL } from '../version';
import { diamond } from './ornaments';
import { INK, piece, PX, write } from './type';

export interface MenuItem {
  label: string;
  /** O que faz ao confirmar (quem tem `turn` ou `slider` troca de valor) */
  action?: () => void;
  /** Volta, sai ou desiste: tem som próprio */
  back?: boolean;
  /** Cor desta linha quando escolhida (padrão: a do menu) */
  accent?: number;
  /** Valor à direita; com `turn`, troca com ←/→ ou clicando nas setas */
  value?: () => string;
  turn?: (dir: -1 | 1) => void;
  /** Volume: losangos num fio. Clicar ou arrastar põe o valor ali; clicar no primeiro quando já vale 1 zera */
  slider?: { cells: number; get: () => number; set: (value: number) => void };
}

export interface MenuLook {
  /** Cor do escolhido */
  accent?: number;
  /** 0 = as linhas começam em x; 0,5 = centradas nele */
  align?: 0 | 0.5;
  /** Distância entre as linhas */
  line?: number;
  /** Largura das linhas: o nome fica à esquerda e o valor, à direita */
  width?: number;
  /** ESC, ou o botão de voltar do controle */
  escape?: () => void;
  /** O botão de pausa do controle também confirma */
  start?: boolean;
  /** Mudou a linha escolhida (e na primeira vez que aparece) */
  pick?: (index: number) => void;
}

/** Versão do jogo num canto da tela (título e pausa) */
export const addVersionLabel = (scene: Phaser.Scene, x: number, y: number, align: number) =>
  write(scene, x, y, VERSION_LABEL, { color: INK.iron, align });

const IDLE = 0xb4a798;
/** Distância entre os losangos do volume */
const CELL = 5.5;
/** Quanto a adaga fica antes da linha */
const REACH = 11;

interface Row {
  item: MenuItem;
  y: number;
  label: Phaser.GameObjects.BitmapText;
  value?: Phaser.GameObjects.BitmapText;
  arrows: Phaser.GameObjects.Image[];
  beads?: Phaser.GameObjects.Graphics;
  zone: Phaser.GameObjects.Zone;
}

/**
 * Menu vertical: ↑↓/W/S ou mouse escolhem; Z/Enter/Espaço ou clique confirmam; ←→/A/D trocam o valor. No controle, o direcional ou o
 * analógico escolhem e o botão de baixo confirma; no toque, o dedo escolhe e pode deslizar até soltar, que é quando confirma.
 */
export class Menu {
  private index: number;
  private rows: Row[];
  private glow: Phaser.GameObjects.Graphics;
  private daggers: Phaser.GameObjects.Image[];
  private sway: Phaser.Tweens.Tween;
  private accent: number;
  private align: number;
  private width: number;
  private line: number;
  /** O dedo encostou neste menu: soltá-lo escolhe (o que só acabou aqui veio da tela de antes) */
  private touched = false;
  private deafen: () => void;

  constructor(
    private scene: Phaser.Scene,
    private x: number,
    y: number,
    items: MenuItem[],
    selected = 0,
    { accent = INK.gold, align = 0, line = 12, width = 120, escape, start, pick }: MenuLook = {},
  ) {
    [this.accent, this.align, this.width, this.line] = [accent, align, width, line];
    this.index = Phaser.Math.Clamp(selected, 0, items.length - 1);
    this.escape = escape;
    this.pick = pick;
    this.glow = scene.add.graphics();
    this.rows = items.map((item, i) => this.row(item, i, y + i * line));
    // Uma adaga aponta a linha; no menu centrado, duas, uma de cada lado
    this.daggers = (align ? [1, -1] : [1]).map((side) => piece(scene, 0, 0, 'adaga').setFlipX(side < 0));
    this.sway = scene.tweens.add({
      targets: { k: 0 },
      k: 1,
      duration: 620,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      onUpdate: (t) => this.point(t.getValue() ?? 0),
    });
    this.refresh();
    // As linhas entram uma depois da outra
    this.rows.forEach(({ label, value, arrows, beads }, i) => {
      const parts = [label, value, beads, ...arrows].filter((o) => !!o);
      for (const o of parts) o.alpha = 0;
      scene.tweens.add({ targets: parts, alpha: 1, duration: 130, delay: i * 16 });
    });
    this.deafen = onCommand(scene, (command, repeat) => this.obey(start && command === 'menu' ? 'ok' : command, repeat));
  }
  private escape?: () => void;
  private pick?: (index: number) => void;

  private row(item: MenuItem, i: number, y: number): Row {
    const { scene, x, align, width } = this;
    const left = x - width * align;
    const solo = !item.value && !item.slider;
    const label = write(scene, solo ? x : left, y, item.label, { face: 'menu', align: solo ? align : 0 });
    const value = item.value && write(scene, left + width - (item.turn ? 7 : 0), y, '', { face: 'menu', align: 1 });
    const arrows = item.turn ? ['seta-esq', 'seta-dir'].map((name) => piece(scene, left + width - 1.5, y, name)) : [];
    const beads = item.slider && scene.add.graphics();
    // A linha inteira se clica, mesmo com o texto curto
    const zone = scene.add
      .zone(left - REACH, y, width + REACH * 2, this.line)
      .setOrigin(0, 0.5)
      .setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => this.select(i));
    const click = (p: Phaser.Input.Pointer) => {
      if (value && item.turn) this.turn(p.worldX < value.x - value.width / 2 && p.worldX > value.x - value.width - 12 ? -1 : 1);
      else this.confirm();
    };
    zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.select(i);
      this.touched = p.wasTouch;
      if (item.slider) this.slide(i, p.worldX, true);
      else if (!p.wasTouch) click(p);
    });
    zone.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.touched && p.wasTouch && !item.slider) click(p);
      this.touched = false;
    });
    zone.on('pointermove', (p: Phaser.Input.Pointer) => p.isDown && item.slider && this.slide(i, p.worldX, false));
    return { item, y, label, value, arrows, beads, zone };
  }

  /** O nome da linha escolhida */
  get label() {
    return this.rows[this.index].item.label;
  }

  destroy() {
    this.deafen();
    this.sway.remove();
    this.glow.destroy();
    for (const o of this.daggers) o.destroy();
    for (const { label, value, arrows, beads, zone } of this.rows) for (const o of [label, value, beads, zone, ...arrows]) o?.destroy();
  }

  private obey(command: Command, repeat: boolean) {
    if (command === 'up') this.move(-1);
    else if (command === 'down') this.move(1);
    else if (command === 'left') this.turn(-1);
    else if (command === 'right') this.turn(1);
    else if (repeat) return;
    else if (command === 'ok') this.confirm();
    else if (command === 'back' && this.escape) {
      play('ui.back');
      this.escape();
    }
  }

  private confirm() {
    const { item } = this.rows[this.index];
    if (item.turn || item.slider) return this.turn(1);
    play(item.back ? 'ui.back' : 'ui.confirm');
    item.action?.();
  }

  private turn(dir: -1 | 1) {
    const { turn, slider } = this.rows[this.index].item;
    if (slider) {
      const value = Phaser.Math.Clamp(slider.get() + dir, 0, slider.cells);
      if (value === slider.get()) return;
      slider.set(value);
    } else if (turn) turn(dir);
    else return;
    play('ui.tick');
    this.refresh();
  }

  /** Põe o valor da barra no losango sob o ponteiro */
  private slide(i: number, px: number, click: boolean) {
    const slider = this.rows[i].item.slider!;
    const from = this.x - this.width * this.align + this.width - slider.cells * CELL;
    if (px < from - CELL) return; // no nome: nada
    let value = Phaser.Math.Clamp(Math.floor((px - from) / CELL) + 1, 1, slider.cells);
    if (click && value === 1 && slider.get() === 1) value = 0;
    if (value === slider.get()) return;
    slider.set(value);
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
    if (this.rows.length > 1) this.select(Phaser.Math.Wrap(this.index + delta, 0, this.rows.length));
  }

  /** Meia largura do que a linha escolhida ocupa, para a adaga e o clarão */
  private get reach() {
    const { label, value, beads } = this.rows[this.index];
    return value || beads ? this.width / 2 : label.width / 2;
  }

  /** A adaga balança de leve, apontando a linha (k de 0 a 1) */
  private point(k: number) {
    const { x, y } = { x: this.x, y: this.rows[this.index].y };
    const back = REACH + Math.round(k * 2) * PX;
    if (this.align) [1, -1].forEach((side, i) => this.daggers[i].setPosition(Math.round((x - side * (this.reach + back)) * 2) / 2, y));
    else this.daggers[0].setPosition(x - back, y);
  }

  /** Lê os valores de novo e pinta a linha escolhida */
  refresh() {
    const { glow, x, align, width } = this;
    const accent = this.rows[this.index].item.accent ?? this.accent;
    const left = x - width * align;
    this.rows.forEach(({ item, y, label, value, arrows, beads }, i) => {
      const on = i === this.index;
      label.setTint(on ? accent : IDLE);
      if (value) {
        value.setText(item.value!()).setTint(on ? INK.bone : INK.dim);
        for (const a of arrows) a.setTint(on ? accent : INK.iron);
        arrows[0]?.setX(Math.round((value.x - value.width - 5) * 2) / 2);
      }
      if (beads && item.slider) {
        const { cells, get } = item.slider;
        const full = get();
        const at = (k: number) => left + width - (cells - k - 0.5) * CELL;
        beads
          .clear()
          .fillStyle(0x0a080c, 0.8)
          .fillRect(at(0), y - 0.75, at(cells - 1) - at(0), 1.5)
          .fillStyle(INK.iron)
          .fillRect(at(0), y - 0.25, at(cells - 1) - at(0), 0.5);
        for (let k = 0; k < cells; k++) {
          const big = k === full - 1;
          beads.fillStyle(0x0a080c);
          diamond(beads, at(k), y, big ? 3.75 : 2.75);
          beads.fillStyle(k < full ? (on ? accent : INK.dim) : INK.iron);
          diamond(beads, at(k), y, big ? 3 : 2);
          if (k >= full) {
            beads.fillStyle(0x0a080c);
            diamond(beads, at(k), y, 1.25);
          }
        }
      }
    });
    // Clarão atrás da linha escolhida: some para os lados
    const { y } = this.rows[this.index];
    glow.clear();
    const half = this.line / 2 - 0.5;
    const span = align ? this.reach + REACH + 8 : width + REACH + 6;
    for (let d = 0; d < span; d += 2) {
      const force = 0.5 * (1 - d / span);
      glow.fillStyle(0x040206, force);
      if (align) glow.fillRect(x + d, y - half, 2, half * 2).fillRect(x - d - 2, y - half, 2, half * 2);
      else glow.fillRect(x - REACH - 4 + d, y - half, 2, half * 2);
    }
    glow.fillStyle(accent, 0.5);
    const thread = align ? this.reach + REACH : width * 0.6;
    for (let d = 0; d < thread; d += 2) {
      glow.fillStyle(accent, 0.5 * (1 - d / thread));
      if (align) glow.fillRect(x + d, y + half - 0.5, 2, 0.5).fillRect(x - d - 2, y + half - 0.5, 2, 0.5);
      else glow.fillRect(x - 2 + d, y + half - 0.5, 2, 0.5);
    }
    this.point(0);
    this.pick?.(this.index);
  }
}
