import Phaser from 'phaser';
import { UI_HEIGHT, UI_WIDTH } from '../config';
import { fixedCamera } from '../systems/View';
import { setNet } from '../net/Peer';
import { CONTROLS } from '../ui/controls';
import { addVersionLabel, Menu, TEXT_STYLE } from '../ui/Menu';
import { controlsScreen, optionsItems } from '../ui/options';

/** Menu de pausa por cima do jogo (a cena Game fica pausada por baixo). */
export class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause');
  }

  /** `target`: cena pausada por baixo (campanha ou treino) */
  create(data: { target?: string }) {
    const target = data.target ?? 'Game';
    fixedCamera(this);
    const cx = UI_WIDTH / 2;
    this.add.rectangle(0, 0, UI_WIDTH, UI_HEIGHT, 0x000000, 0.6).setOrigin(0);
    addVersionLabel(this, UI_WIDTH - 3, UI_HEIGHT - 3, 1, 1);
    const title = this.add.text(cx, 44, 'PAUSA', { ...TEXT_STYLE, fontSize: '16px', color: '#ffcd75' }).setOrigin(0.5);

    const resume = () => {
      // No multiplayer o jogo não pausa: só fecha o menu e devolve o cursor de mira
      if (this.scene.isPaused(target)) this.scene.resume(target);
      else this.scene.get(target).input.setDefaultCursor('none');
      this.scene.stop();
    };
    const help = this.add
      .text(cx, 116, CONTROLS.join('\n'), { ...TEXT_STYLE, fontSize: '7px', color: '#94b0c2', align: 'center', lineSpacing: 3 })
      .setOrigin(0.5, 0);
    const online = target === 'Arena' && !this.scene.isPaused(target);
    const quitLabel = online ? 'SAIR DA PARTIDA' : 'SAIR PARA O TÍTULO';
    let menu: Menu;
    let warning: Phaser.GameObjects.Text | undefined;
    let inOptions = false;
    const main = (selected = 0) => {
      menu?.destroy();
      warning?.destroy();
      warning = undefined;
      inOptions = false;
      help.setVisible(true);
      menu = new Menu(
        this,
        cx,
        68,
        [
          { label: 'CONTINUAR', action: resume },
          { label: 'OPÇÕES', action: () => options() },
          // Campanha: confirma, porque o progresso desde o último save se perde
          { label: quitLabel, back: true, action: target === 'Game' ? confirm : () => backToTitle(this) },
        ],
        selected,
      );
    };
    const options = () => {
      menu.destroy();
      inOptions = true;
      help.setVisible(false);
      menu = new Menu(this, cx, 62, optionsItems(() => main(1), controlsHelp));
    };
    const controlsHelp = () => {
      menu.destroy();
      title.setVisible(false);
      menu = controlsScreen(this, cx, () => {
        title.setVisible(true);
        options();
      });
    };
    const confirm = () => {
      menu.destroy();
      warning = this.add
        .text(cx, 66, 'O progresso desde o último save será perdido', { ...TEXT_STYLE, fontSize: '7px', color: '#ef7d57' })
        .setOrigin(0.5);
      menu = new Menu(this, cx, 82, [
        { label: 'NÃO, VOLTAR', back: true, action: main },
        { label: 'SIM, SAIR', back: true, action: () => backToTitle(this) },
      ]);
    };
    main();
    this.input.keyboard!.on('keydown-ESC', () => (warning ? main() : inOptions ? main(1) : resume()));
  }
}

/** Encerra o jogo em andamento e volta para a tela de título. */
export function backToTitle(scene: Phaser.Scene) {
  setNet(null); // sai da partida em rede, se houver
  for (const key of ['Game', 'Training', 'Arena', 'UI', 'Score', 'Lobby']) scene.scene.stop(key);
  scene.scene.start('Title');
}
