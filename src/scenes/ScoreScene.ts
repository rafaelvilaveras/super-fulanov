import Phaser from 'phaser';
import { UI_HEIGHT, UI_WIDTH } from '../config';
import type { ScoreRow } from '../net/protocol';
import { fixedCamera } from '../systems/View';
import { Menu, TEXT_STYLE } from '../ui/Menu';
import { backToTitle } from './PauseScene';

export interface ScoreData {
  scores: ScoreRow[];
  me: string;
  /** Só o host pode pedir revanche */
  host: boolean;
  /** Host: recomeça a partida para todos */
  rematch?: () => void;
}

/** Fim de partida: placar final, revanche (host) ou sair. */
export class ScoreScene extends Phaser.Scene {
  constructor() {
    super('Score');
  }

  create({ scores, me, host, rematch }: ScoreData) {
    fixedCamera(this);
    this.input.setDefaultCursor('default');
    const cx = UI_WIDTH / 2;
    this.add.rectangle(0, 0, UI_WIDTH, UI_HEIGHT, 0x000000, 0.75).setOrigin(0);

    const rows = [...scores].sort((a, b) => b.frags - a.frags);
    const winner = rows[0];
    this.add
      .text(cx, 24, winner?.id === me ? 'VOCÊ VENCEU!' : `${winner?.name ?? '?'} VENCEU`, {
        ...TEXT_STYLE,
        fontSize: '16px',
        color: '#ffcd75',
      })
      .setOrigin(0.5);

    const table = [
      '   JOGADOR           FRAGS  MORTES',
      ...rows.map(
        (r, i) =>
          `${i + 1}${r.id === me ? '>' : ' '} ${r.name.padEnd(18)}${String(r.frags).padStart(5)}${String(r.deaths).padStart(8)}`,
      ),
    ];
    this.add.text(cx, 46, table.join('\n'), { ...TEXT_STYLE, fontSize: '8px', lineSpacing: 3 }).setOrigin(0.5, 0);

    if (host && rematch) {
      new Menu(this, cx, 130, [
        { label: 'REVANCHE', action: rematch },
        { label: 'SAIR', back: true, action: () => backToTitle(this) },
      ]);
    } else {
      this.add.text(cx, 122, 'Aguardando o host...', { ...TEXT_STYLE, fontSize: '7px', color: '#94b0c2' }).setOrigin(0.5);
      new Menu(this, cx, 142, [{ label: 'SAIR', back: true, action: () => backToTitle(this) }]);
    }
  }
}
