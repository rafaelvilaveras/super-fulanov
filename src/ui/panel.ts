import type Phaser from 'phaser';
import { UI_HEIGHT, UI_WIDTH } from '../config';
import { rule } from './ornaments';
import { INK, piece, write } from './type';

/** Algo que ocupa a tela até ser fechado */
export interface Screen {
  destroy(): void;
}

/** Cor de cada ato nas telas */
export const accentOf = (act: number) => (act === 2 ? INK.tide : INK.gold);
const EDGE = { 1: 0x5a5064, 2: 0x5f7a62 };

/** Quadro escuro com filete duplo e cantos de ferro (Ato 1) ou de bronze (Ato 2) */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, act = 1, fill = 0.86) {
  const g = scene.add.graphics();
  const edge = EDGE[act === 2 ? 2 : 1];
  const frame = (inset: number, alpha: number) => {
    const [l, t, r, b] = [x + inset, y + inset, x + w - inset, y + h - inset];
    g.fillStyle(edge, alpha);
    g.fillRect(l, t, r - l, 0.5).fillRect(l, b - 0.5, r - l, 0.5);
    g.fillRect(l, t + 0.5, 0.5, b - t - 1).fillRect(r - 0.5, t + 0.5, 0.5, b - t - 1);
  };
  g.fillStyle(0x07050a, fill).fillRect(x, y, w, h);
  frame(0, 1);
  frame(2, 0.4);
  const corners = Object.entries({ no: [x, y], ne: [x + w, y], so: [x, y + h], se: [x + w, y + h] }).map(([at, [cx, cy]]) =>
    piece(scene, cx, cy, `canto-${at}-${act === 2 ? 2 : 1}`),
  );
  return scene.add.container(0, 0, [g, ...corners]);
}

/** Título de uma tela, com o filete embaixo */
export function heading(scene: Phaser.Scene, x: number, y: number, text: string, act = 1, half = 70, color: number = accentOf(act)) {
  const line = scene.add.graphics();
  rule(line, x, y + 9.5, half, color);
  return scene.add.container(0, 0, [line, write(scene, x, y, text, { face: 'titulo', color, align: 0.5 })]);
}

/** Escurece a tela inteira (o que está atrás continua aparecendo) */
export const dim = (scene: Phaser.Scene, force: number) => scene.add.rectangle(0, 0, UI_WIDTH, UI_HEIGHT, 0x040206, force).setOrigin(0);
