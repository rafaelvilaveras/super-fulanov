// A dificuldade nas telas: a escolha ao começar um jogo e a linha de menu que a troca no meio dele.
import type Phaser from 'phaser';
import { DIFFICULTIES, RULES, type Difficulty } from '../data/difficulty';
import { getSetting, rules, setSetting } from '../systems/Settings';
import { Menu, type MenuItem } from './Menu';
import { panel, type Screen } from './panel';
import { INK, write } from './type';

const COLORS: Record<Difficulty, number> = { easy: INK.gold, hard: INK.ember, pedro: INK.blood };
const SIZE = [188, 92] as const;
const LINE = 13;

/** Linha de menu: mostra a dificuldade e a troca no lugar */
export const difficultyItem = (): MenuItem => ({
  label: 'DIFICULDADE',
  value: () => rules().name,
  turn: (dir) => {
    const at = DIFFICULTIES.indexOf(getSetting('difficulty')) + dir + DIFFICULTIES.length;
    setSetting('difficulty', DIFFICULTIES[at % DIFFICULTIES.length]);
  },
});

/** Os três níveis num quadro com o canto em (x, y), com o que esperar do escolhido; `start` começa o jogo nele */
export function difficultyScreen(scene: Phaser.Scene, x: number, y: number, start: () => void, back: () => void): Screen {
  const levels = DIFFICULTIES.map((id): MenuItem => ({
    label: RULES[id].name,
    accent: COLORS[id],
    action: () => {
      setSetting('difficulty', id);
      start();
    },
  }));
  const frame = panel(scene, x, y, ...SIZE);
  const title = write(scene, x + 20, y + 8, 'DIFICULDADE', { color: INK.gold });
  const line = write(scene, x + 20, y + 79, '');
  const menu = new Menu(
    scene,
    x + 20,
    y + 22,
    [...levels, { label: 'VOLTAR', back: true, action: back }],
    DIFFICULTIES.indexOf(getSetting('difficulty')),
    {
      line: LINE,
      width: 148,
      escape: back,
      pick: (i) => line.setText(i < DIFFICULTIES.length ? RULES[DIFFICULTIES[i]].line : ''),
    },
  );
  return { destroy: () => [frame, title, line, menu].forEach((o) => o.destroy()) };
}
