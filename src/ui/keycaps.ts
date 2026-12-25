import type Phaser from 'phaser';
import { INK, piece, write } from './type';

// Teclas e botões do mouse desenhados a partir de um texto: palavras em maiúsculas e números viram teclas, "rato..." vira um
// desenho do mouse e o resto continua sendo texto. Servem à tela CONTROLES e às placas do mundo (systems/Signs.ts).

const CAP = { h: 9, pad: 2.5, mouse: 6.5 } as const;
/** Entre uma peça e outra */
const GAP = 2;
/** Tecla apertada: quanto a face desce */
const SINK = 1;

export interface Keycap {
  text: string;
  /** Tecla ou botão do mouse (o resto é texto) */
  key: boolean;
  w: number;
  objects: (Phaser.GameObjects.Graphics | Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText)[];
  /** `x` = começo; `y` = meio */
  place(x: number, y: number): void;
  press(down: boolean): void;
}

function mouse(scene: Phaser.Scene, text: string): Keycap {
  const image = piece(scene, 0, 0, text);
  let [top, sunk] = [0, false];
  return {
    text,
    key: true,
    w: CAP.mouse,
    objects: [image],
    place: (x, y) => void image.setPosition(x + CAP.mouse / 2, (top = y) + (sunk ? SINK : 0)),
    press: (down) => void image.setY(top + ((sunk = down) ? SINK : 0)),
  };
}

function cap(scene: Phaser.Scene, text: string): Keycap {
  const g = scene.add.graphics();
  const label = write(scene, 0, 0, text);
  const rise = label.y;
  const w = Math.max(CAP.h, Math.round((label.width + CAP.pad * 2) * 2) / 2);
  const inset = Math.round((w - label.width) * 2) / 4;
  const press = (down: boolean) => {
    const face = down ? SINK : 0;
    // A borda, o pé, que lhe dá altura, e a face
    g.clear()
      .fillStyle(0x08060a)
      .fillRect(0, face, w, CAP.h + 0.5 - face);
    g.fillStyle(0x57495e).fillRect(0.5, 0.5 + face, w - 1, CAP.h - 0.5 - face);
    g.fillStyle(down ? 0x4c3f55 : 0x3a3042).fillRect(1, 1 + face, w - 2, CAP.h - 2.5);
    label.setY(g.y + CAP.h / 2 + rise + face);
  };
  press(false);
  return {
    text,
    key: true,
    w,
    objects: [g, label],
    press,
    place(x, y) {
      g.setPosition(x, y - CAP.h / 2);
      label.setPosition(x + inset, y + rise);
    },
  };
}

function words(scene: Phaser.Scene, text: string): Keycap {
  const label = write(scene, 0, 0, text, { color: INK.dim });
  const rise = label.y;
  return { text, key: false, w: label.width, objects: [label], place: (x, y) => void label.setPosition(x, y + rise), press: () => undefined };
}

export const keycaps = (scene: Phaser.Scene, text: string) =>
  text.split(' ').map((token) => (token.startsWith('rato') ? mouse : /^['\p{Lu}\d]+$/u.test(token) ? cap : words)(scene, token));
export const keysWidth = (caps: Keycap[]) => caps.reduce((sum, { w }) => sum + w, 0) + GAP * (caps.length - 1);
/** Põe as peças em fila, a partir de `x` */
export function layKeys(caps: Keycap[], x: number, y: number) {
  for (const c of caps) {
    c.place(x, y);
    x += c.w + GAP;
  }
}
