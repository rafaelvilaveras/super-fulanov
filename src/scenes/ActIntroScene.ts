import Phaser from 'phaser';
import { UI_HEIGHT, UI_WIDTH } from '../config';
import { fixedCamera } from '../systems/View';
import { TEXT_STYLE } from '../ui/Menu';

interface ActIntroData {
  /** Chamado quando a cena termina (o jogo volta a correr) */
  done: () => void;
}

const LINES = [
  'A Abominação tomba, e o chão do covil se abre.',
  'O Fulanov cai nas águas negras; a armadura se parte',
  'e as armas afundam no escuro.',
  'Quando acorda, veste um velho traje de mergulho.',
];

/** Passagem para o Ato 2: tela preta com o texto da queda; qualquer tecla ou clique adianta. */
export class ActIntroScene extends Phaser.Scene {
  constructor() {
    super('ActIntro');
  }

  create({ done }: ActIntroData) {
    fixedCamera(this);
    const cx = UI_WIDTH / 2;
    const shade = this.add.rectangle(0, 0, UI_WIDTH, UI_HEIGHT, 0x000000, 1).setOrigin(0);
    const title = this.add
      .text(cx, 40, 'ATO II · CIDADE AFOGADA', { ...TEXT_STYLE, fontSize: '14px', color: '#7ff0e0', strokeThickness: 4 })
      .setOrigin(0.5)
      .setAlpha(0);
    const lines = LINES.map((text, i) =>
      this.add.text(cx, 76 + i * 14, text, { ...TEXT_STYLE, fontSize: '8px', color: '#c8d8d8' }).setOrigin(0.5).setAlpha(0),
    );
    this.tweens.add({ targets: title, alpha: 1, duration: 600 });
    lines.forEach((l, i) => this.tweens.add({ targets: l, alpha: 1, duration: 500, delay: 700 + i * 900 }));

    let ending = false;
    const finish = () => {
      if (ending) return;
      ending = true;
      this.tweens.add({
        targets: [shade, title, ...lines],
        alpha: 0,
        duration: 700,
        onComplete: () => {
          this.scene.stop();
          done();
        },
      });
    };
    this.time.delayedCall(700 + LINES.length * 900 + 2200, finish);
    // Adiantar só depois de um instante (a tecla que fechou a tela de fim de fase não pula o texto)
    this.time.delayedCall(800, () => {
      this.input.keyboard?.once('keydown', finish);
      this.input.once('pointerdown', finish);
    });
  }
}
