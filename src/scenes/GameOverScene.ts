import Phaser from 'phaser';
import { UI_HEIGHT, UI_WIDTH } from '../config';
import { fixedCamera } from '../systems/View';
import { initState } from '../systems/State';
import { Menu, TEXT_STYLE } from '../ui/Menu';
import { backToTitle } from './PauseScene';

/** Tela de game over: continua do último save (ou do início) ou volta ao título. */
export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  create() {
    fixedCamera(this);
    const cx = UI_WIDTH / 2;
    const shade = this.add.rectangle(0, 0, UI_WIDTH, UI_HEIGHT, 0x000000, 0.75).setOrigin(0).setAlpha(0);
    const title = this.add
      .text(cx, 62, 'GAME OVER', { ...TEXT_STYLE, fontSize: '20px', color: '#b13e53', strokeThickness: 4 })
      .setOrigin(0.5)
      .setAlpha(0);
    this.tweens.add({ targets: [shade, title], alpha: 1, duration: 400 });

    // Espera o fade antes de aceitar teclas (evita pular a tela sem querer)
    this.time.delayedCall(500, () => {
      new Menu(this, cx, 98, [
        {
          label: 'CONTINUAR',
          action: () => {
            this.scene.stop();
            this.scene.get('Game').scene.restart(initState(this.registry));
          },
        },
        { label: 'TELA DE TÍTULO', back: true, action: () => backToTitle(this) },
      ]);
    });
  }
}
