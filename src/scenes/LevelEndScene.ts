import Phaser from 'phaser';
import { UI_HEIGHT, UI_WIDTH } from '../config';
import { mapName } from '../data/rooms';
import type { LevelStats } from '../systems/Level';
import { fixedCamera } from '../systems/View';
import { Menu, TEXT_STYLE } from '../ui/Menu';
import { backToTitle } from './PauseScene';

interface LevelEndData {
  room: string;
  /** Próxima fase (vazio = fim do jogo) */
  to: string;
  stats: LevelStats;
}

const time = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Fim de fase: tempo, abates e segredos; segue para a próxima fase (ou volta ao título no fim). */
export class LevelEndScene extends Phaser.Scene {
  constructor() {
    super('LevelEnd');
  }

  create({ room, to, stats }: LevelEndData) {
    fixedCamera(this);
    const cx = UI_WIDTH / 2;
    const shade = this.add.rectangle(0, 0, UI_WIDTH, UI_HEIGHT, 0x000000, 0.8).setOrigin(0).setAlpha(0);
    const title = this.add
      .text(cx, 34, to ? 'FASE CONCLUÍDA' : 'FIM DA JORNADA', { ...TEXT_STYLE, fontSize: '16px', color: '#ffcd75', strokeThickness: 4 })
      .setOrigin(0.5);
    const name = this.add.text(cx, 52, mapName(room), { ...TEXT_STYLE, fontSize: '8px', color: '#94b0c2' }).setOrigin(0.5);
    const rows = [
      ['TEMPO', time(stats.timeMs)],
      ['ABATES', `${stats.kills} / ${stats.enemies}`],
      ['SEGREDOS', `${stats.secrets} / ${stats.totalSecrets}`],
      ['CONCLUSÃO', `${Math.floor((100 * (stats.kills + stats.secrets)) / Math.max(1, stats.enemies + stats.totalSecrets))}%`],
    ];
    const lines = rows.map(([label, value], i) =>
      this.add.text(cx, 72 + i * 12, `${label.padEnd(10, '.')} ${value.padStart(7)}`, { ...TEXT_STYLE, fontSize: '8px' }).setOrigin(0.5),
    );
    if (!to) lines.push(this.add.text(cx, 72 + rows.length * 12 + 4, 'NOVO JOGO+ LIBERADO NO TÍTULO', { ...TEXT_STYLE, fontSize: '8px', color: '#7ff0e0' }).setOrigin(0.5));
    const all = [shade, title, name, ...lines];
    all.forEach((o) => o.setAlpha(0));
    this.tweens.add({ targets: all, alpha: 1, duration: 400 });

    // Espera o fade antes de aceitar teclas (evita pular a tela sem querer)
    this.time.delayedCall(600, () => {
      new Menu(this, cx, 122, [
        to
          ? {
              label: `SEGUIR: ${mapName(to).toUpperCase()}`,
              action: () => {
                this.scene.stop();
                this.scene.get('Game').scene.restart({ room: to, spawn: 'start' });
              },
            }
          : { label: 'TELA DE TÍTULO', back: true, action: () => backToTitle(this) },
      ]);
    });
  }
}
