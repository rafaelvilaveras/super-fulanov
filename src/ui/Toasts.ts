import Phaser from 'phaser';
import { UI_WIDTH } from '../config';
import { speak } from '../controls/words';
import { band, rule } from './ornaments';
import { INK, write } from './type';

/** Evento global para mostrar uma mensagem no HUD: `game.events.emit(TOAST, título, dica?)` */
export const TOAST = 'toast';

const Y = 52;
const MS = { rise: 260, stay: 2000, fall: 320 } as const;
export const TOAST_MS = MS.rise + MS.stay + MS.fall;
/** Folga (px da folha) entre as letras do título quando ele aparece; elas se juntam */
const SPREAD = 7;

const { Clamp: clamp } = Phaser.Math;
const ease = (k: number) => 1 - (1 - k) ** 3;

/** Avisos no alto da tela: título em relevo, filete e uma linha de explicação */
export class Toasts {
  private layer: Phaser.GameObjects.Layer;
  private g: Phaser.GameObjects.Graphics;
  private title: Phaser.GameObjects.BitmapText;
  private hint: Phaser.GameObjects.BitmapText;
  private t = Infinity;
  private half = 60;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics();
    this.title = write(scene, UI_WIDTH / 2, Y, '', { face: 'titulo', color: INK.gold, align: 0.5 }).setAlpha(0);
    this.hint = write(scene, UI_WIDTH / 2, Y + 17, '', { align: 0.5 }).setAlpha(0);
    this.layer = scene.add.layer([this.g, this.title, this.hint]);
  }

  show(title: string, hint = '') {
    this.title.setLetterSpacing(0).setText(title.toUpperCase());
    this.hint.setText(speak(hint));
    this.half = clamp(Math.max(this.title.width, this.hint.width) / 2 + 8, 50, 140);
    this.t = 0;
  }

  /** `hidden`: algo ocupa o meio da tela */
  update(delta: number, hidden = false) {
    const { g, title, hint } = this;
    this.layer.setVisible(!hidden);
    if (this.t > TOAST_MS) return;
    this.t += delta;
    g.clear();
    const over = this.t > TOAST_MS;
    const inn = ease(clamp(this.t / MS.rise, 0, 1));
    const late = ease(clamp((this.t - MS.rise * 0.6) / MS.rise, 0, 1));
    const out = clamp((this.t - MS.rise - MS.stay) / MS.fall, 0, 1);
    title.setAlpha(over ? 0 : inn * (1 - out)).setLetterSpacing(Math.round(SPREAD * (1 - inn)));
    hint.setAlpha(over ? 0 : late * (1 - out));
    if (over) return;
    g.setAlpha(1 - out);
    band(g, Y + 6, 24, 0.5 * inn);
    rule(g, UI_WIDTH / 2, Y + 9.5, this.half, INK.gold, inn);
  }
}
