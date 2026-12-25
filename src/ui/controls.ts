import type Phaser from 'phaser';
import { UI_WIDTH } from '../config';
import { keycaps, keysWidth, layKeys } from './keycaps';
import { Menu } from './Menu';
import { accentOf, dim, heading, panel, type Screen } from './panel';
import { INK, write } from './type';

// Comandos do jogo (iguais na campanha, no treino e na arena). Em cada linha, a ação e as teclas (keycaps.ts)
const COLUMNS: [title: string, rows: [string, string][]][] = [
  [
    'MOVIMENTO',
    [
      ['Mover', 'A D'],
      ['Pular', 'W ou ESPAÇO'],
      ['Pulo duplo', 'no ar, ESPAÇO'],
      ['Agachar', 'S'],
      ['Descer da viga', 'S + ESPAÇO'],
      ['Nadar', 'ESPAÇO'],
      ['Investida (Ato 2)', 'SHIFT ou C'],
      ['Pausa', 'ESC'],
      ['Mapa e som', 'M e N'],
    ],
  ],
  [
    'COMBATE',
    [
      ['Mirar e atacar', 'rato-esq'],
      ['Trocar de arma', '1 – 0 Q E ou rato-roda'],
      ['Golpe forte (Ato 2)', 'segurar rato-esq'],
      ['Cravar (Ato 2)', 'no ar, para baixo, rato-esq'],
      ['Aparar (Ato 2)', 'um toque: rato-dir ou L'],
      ['Braço (Ato 2)', 'segurar rato-dir'],
      ['Placar (PvP)', 'TAB'],
      ['Treino: equipamento', 'T R F'],
      ['Console de cheats', "' aspas"],
    ],
  ],
];

/** As teclas de uma linha, acabando em x = `right` */
function keys(scene: Phaser.Scene, right: number, y: number, text: string) {
  const caps = keycaps(scene, text);
  layKeys(caps, right - keysWidth(caps), y);
  return caps.flatMap(({ objects }) => objects);
}

/** Tela CONTROLES, em OPÇÕES */
export function controlsScreen(scene: Phaser.Scene, act: number, back: () => void): Screen {
  const accent = accentOf(act);
  const parts: Phaser.GameObjects.GameObject[] = [
    dim(scene, 0.62),
    panel(scene, 12, 28, UI_WIDTH - 24, 126, act),
    heading(scene, UI_WIDTH / 2, 15, 'CONTROLES', act, 90),
  ];
  COLUMNS.forEach(([title, rows], side) => {
    const [left, right] = side ? [168, 300] : [20, 152];
    parts.push(write(scene, left, 38, title, { color: accent }));
    rows.forEach(([action, text], i) => {
      const y = 50 + i * 11.5;
      const line = scene.add.graphics();
      line.fillStyle(INK.iron, 0.28).fillRect(left, y + 5.5, right - left, 0.5);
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
