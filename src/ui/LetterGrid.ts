import type Phaser from 'phaser';
import { type Command, onCommand } from '../controls/commands';
import { device } from '../controls/device';
import { play } from '../systems/Audio';
import { INK, write } from './type';

// Letras na tela, para quem escreve sem teclado: o dedo toca nelas; no controle, o direcional escolhe e o botão de baixo escreve.

/** O que se faz com elas */
export interface Typist {
  type: (letter: string) => void;
  erase: () => void;
  /** O botão de voltar do controle: apaga ou, sem nada escrito, sai */
  back: () => void;
  leave: () => void;
  done: () => void;
}

const COLUMNS = 12;
const CELL = { w: 22, h: 19, gap: 1.5 } as const;
/** As de baixo (apagar, voltar...): a largura e quanto ficam afastadas das letras */
const WIDE = { w: 58, away: 7 } as const;

interface Key {
  x: number;
  y: number;
  w: number;
  label: Phaser.GameObjects.BitmapText;
  press: () => void;
}

export class LetterGrid {
  private g: Phaser.GameObjects.Graphics;
  private rows: Key[][] = [];
  private zones: Phaser.GameObjects.Zone[] = [];
  /** A escolhida; com o dedo, a última em que se tocou */
  private on: Key | null = null;
  private deafen: () => void;

  /** Fileiras centradas em `x`, com o meio da primeira em `y`; um espaço em `letters` vira a tecla ESPAÇO */
  constructor(
    private scene: Phaser.Scene,
    x: number,
    y: number,
    letters: string,
    private typist: Typist,
  ) {
    this.g = scene.add.graphics();
    const { type, erase, leave, done } = typist;
    const glyphs = [...letters.replace(' ', '')];
    for (let i = 0; i < glyphs.length; i += COLUMNS) {
      const row = glyphs.slice(i, i + COLUMNS);
      this.row(
        x,
        y + this.rows.length * CELL.h,
        CELL.w,
        row.map((c) => [c, () => type(c)]),
      );
    }
    this.row(x, y + this.rows.length * CELL.h + WIDE.away, WIDE.w, [
      ...(letters.includes(' ') ? [['ESPAÇO', () => type(' ')] as [string, () => void]] : []),
      ['APAGAR', erase],
      ['VOLTAR', leave],
      ['PRONTO', done],
    ]);
    if (device() === 'pad') this.on = this.rows[0][0];
    this.draw();
    this.deafen = onCommand(scene, (command) => this.obey(command));
  }

  private row(x: number, y: number, w: number, keys: [text: string, press: () => void][]) {
    const left = x - (keys.length * w) / 2;
    const row = keys.map(([text, press], i): Key => {
      const at = left + (i + 0.5) * w;
      const key = { x: at, y, w, label: write(this.scene, at, y, text, { face: 'menu', align: 0.5 }), press };
      this.zones.push(
        this.scene.add
          .zone(at, y, w, CELL.h)
          .setInteractive({ useHandCursor: true })
          .on('pointerdown', () => this.press(key)),
      );
      return key;
    });
    this.rows.push(row);
  }

  private press(key: Key) {
    this.on = key;
    this.draw();
    key.press();
  }

  private obey(command: Command) {
    if (command === 'menu') return this.typist.done();
    if (command === 'back') return this.typist.back();
    const { rows } = this;
    const now = (this.on ??= rows[0][0]);
    if (command === 'ok') return now.press();
    const at = rows.findIndex((row) => row.includes(now));
    const row = rows[at];
    const near = (list: Key[]) => list.reduce((best, k) => (Math.abs(k.x - now.x) < Math.abs(best.x - now.x) ? k : best));
    const turn = (step: number) => row[(row.indexOf(now) + step + row.length) % row.length];
    if (command === 'left' || command === 'right') this.on = turn(command === 'left' ? -1 : 1);
    else if (command === 'up' || command === 'down') this.on = near(rows[(at + (command === 'up' ? -1 : 1) + rows.length) % rows.length]);
    play('ui.tick');
    this.draw();
  }

  private draw() {
    const g = this.g.clear();
    for (const key of this.rows.flat()) {
      const lit = key === this.on;
      const [w, h] = [key.w - CELL.gap, CELL.h - CELL.gap];
      const [x, y] = [key.x - w / 2, key.y - h / 2];
      g.fillStyle(lit ? INK.gold : INK.iron).fillRect(x, y, w, h);
      g.fillStyle(lit ? 0x3a2a24 : 0x100c14).fillRect(x + 0.5, y + 0.5, w - 1, h - 1);
      key.label.setTint(lit ? INK.gold : INK.bone);
    }
  }

  destroy() {
    this.deafen();
    this.g.destroy();
    for (const { label } of this.rows.flat()) label.destroy();
    for (const zone of this.zones) zone.destroy();
  }
}
