import type Phaser from 'phaser';
import { UI_WIDTH } from '../config';
import { Menu } from './Menu';
import { accentOf, dim, heading, panel, type Screen } from './panel';
import { INK, piece, write } from './type';

// Comandos do jogo (iguais na campanha, no treino e na arena). Em cada linha, a ação e as teclas: maiúsculas viram teclas
// desenhadas, "rato..." é um desenho do mouse e o resto é texto.
const COLUMNS: [title: string, rows: [string, string][]][] = [
  [
    'MOVIMENTO',
    [
      ['Mover', 'A D'],
      ['Pular', 'W ou ESPAÇO'],
      ['Pulo duplo', 'no ar, ESPAÇO'],
      ['Agachar', 'S'],
      ['Descer da viga', 'S + ESPAÇO'],
      ['Investida (Ato 2)', 'SHIFT ou rato-dir'],
      ['Nadar', 'ESPAÇO'],
    ],
  ],
  [
    'ARMAS E TELAS',
    [
      ['Mirar e atirar', 'rato-esq'],
      ['Trocar de arma', '1 – 0 Q E ou rato-roda'],
      ['Pausa', 'ESC'],
      ['Mapa e som', 'M e N'],
      ['Placar (PvP)', 'TAB'],
      ['Treino: equipamento', 'T R F'],
      ['Console de cheats', "' aspas"],
    ],
  ],
];
const CAP = { h: 9, pad: 2.5 } as const;

/** Escreve as teclas de uma linha acabando em x = `right` */
function keys(scene: Phaser.Scene, right: number, y: number, text: string) {
  const parts = text.split(' ').map((token): { objects: Phaser.GameObjects.GameObject[]; w: number; place(x: number): void } => {
    if (token.startsWith('rato')) {
      const image = piece(scene, 0, y, token);
      return { objects: [image], w: 6.5, place: (x: number) => image.setX(x + 3.25) };
    }
    const cap = /^['\p{Lu}\d]+$/u.test(token);
    const label = write(scene, 0, y, token, { color: cap ? INK.bone : INK.iron });
    if (!cap) return { objects: [label], w: label.width, place: (x: number) => label.setX(x) };
    const w = Math.max(CAP.h, Math.round((label.width + CAP.pad * 2) * 2) / 2);
    const g = scene.add.graphics();
    const place = (x: number) => {
      const top = y - CAP.h / 2;
      // Tecla: a borda, a face e o pé, que lhe dá altura
      g.fillStyle(0x08060a).fillRect(x, top, w, CAP.h + 0.5);
      g.fillStyle(0x57495e).fillRect(x + 0.5, top + 0.5, w - 1, CAP.h - 0.5);
      g.fillStyle(0x3a3042).fillRect(x + 1, top + 1, w - 2, CAP.h - 2.5);
      label.setX(x + Math.round((w - label.width) * 2) / 4);
      scene.children.bringToTop(label);
    };
    return { objects: [g, label], w, place };
  });
  const gap = 2;
  let x = right - parts.reduce((sum, { w }) => sum + w, 0) - gap * (parts.length - 1);
  for (const { w, place } of parts) {
    place(x);
    x += w + gap;
  }
  return parts.flatMap(({ objects }) => objects);
}

/** Tela CONTROLES, em OPÇÕES */
export function controlsScreen(scene: Phaser.Scene, act: number, back: () => void): Screen {
  const accent = accentOf(act);
  const parts: Phaser.GameObjects.GameObject[] = [
    dim(scene, 0.62),
    panel(scene, 12, 30, UI_WIDTH - 24, 120, act),
    heading(scene, UI_WIDTH / 2, 15, 'CONTROLES', act, 90),
  ];
  COLUMNS.forEach(([title, rows], side) => {
    const [left, right] = side ? [168, 300] : [20, 152];
    parts.push(write(scene, left, 42, title, { color: accent }));
    rows.forEach(([action, text], i) => {
      const y = 56 + i * 13;
      const line = scene.add.graphics();
      line.fillStyle(INK.iron, 0.28).fillRect(left, y + 6, right - left, 0.5);
      parts.push(line, write(scene, left, y, action, { color: INK.dim }), ...keys(scene, right, y, text));
    });
  });
  const menu = new Menu(scene, UI_WIDTH / 2, 164, [{ label: 'VOLTAR', back: true, action: back }], 0, { accent, align: 0.5, escape: back });
  return {
    destroy() {
      menu.destroy();
      for (const o of parts) o.destroy();
    },
  };
}
