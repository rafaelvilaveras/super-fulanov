import Phaser from 'phaser';
import { PLAYER, UI_HEIGHT, UI_WIDTH } from '../config';
import { ArmRig } from '../entities/ArmRig';
import { fixedCamera } from '../systems/View';
import { startMusic, stopMusic } from '../systems/Audio';
import { clearSave, loadSave, takeDiscardNotice } from '../systems/Save';
import { optionsItems } from '../ui/options';
import { initState } from '../systems/State';
import { codeFromUrl } from '../net/Peer';
import { CONTROLS } from '../ui/controls';
import { addVersionLabel, Menu, TEXT_STYLE, type MenuItem } from '../ui/Menu';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    fixedCamera(this);
    // Link de convite (?sala=ABCD): vai direto para a sala, uma vez só
    const code = codeFromUrl();
    if (code) {
      history.replaceState(null, '', location.pathname);
      this.scene.start('Lobby', { code });
      return;
    }
    const cx = UI_WIDTH / 2;
    startMusic();

    // Estrelas ao fundo
    for (let i = 0; i < 40; i++) {
      const star = this.add.rectangle(
        Phaser.Math.Between(0, UI_WIDTH),
        Phaser.Math.Between(0, UI_HEIGHT),
        1,
        1,
        0xf4f4f4,
        Phaser.Math.FloatBetween(0.2, 0.8),
      );
      this.tweens.add({ targets: star, alpha: 0.1, duration: Phaser.Math.Between(600, 1800), yoyo: true, repeat: -1 });
    }

    addVersionLabel(this, UI_WIDTH - 3, 3, 1, 0);
    this.add.text(cx, 34, 'SUPER', { ...TEXT_STYLE, fontSize: '10px', color: '#73eff7' }).setOrigin(0.5);
    const title = this.add
      .text(cx, 52, 'FULANOV', { ...TEXT_STYLE, fontSize: '24px', color: '#ffcd75', strokeThickness: 4 })
      .setOrigin(0.5);
    this.tweens.add({ targets: title, y: 55, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    // Fulanov com a escopeta de prontidão (braços e arma montados como no jogo)
    this.add.sprite(cx - 100, 142, 'fulanov', 0).setOrigin(0.5, 1).setDepth(1).play('fulanov-idle');
    const rig = new ArmRig(this, 'fulanov');
    rig.setDepth(1).setWeapon('shotgun');
    rig.update(cx - 100, 142 - PLAYER.muzzleHeight, 1, 0.35);

    const start = () => {
      this.scene.start('Game', initState(this.registry));
      this.scene.launch('UI');
    };
    // Save de uma versão antiga do jogo: não dá para continuar dele (avisa uma vez)
    if (takeDiscardNotice()) {
      this.add
        .text(cx, 72, 'Save de uma versão antiga foi descartado', { ...TEXT_STYLE, fontSize: '6px', color: '#ef7d57' })
        .setOrigin(0.5);
    }
    const items: MenuItem[] = [];
    if (loadSave()) items.push({ label: 'CONTINUAR', action: start });
    items.push({
      label: 'NOVO JOGO',
      action: () => {
        clearSave();
        start();
      },
    });
    items.push({
      label: 'PVP',
      action: () => this.scene.start('Lobby'),
    });
    items.push({
      label: 'TREINO',
      action: () => {
        this.scene.start('Training');
        this.scene.launch('UI');
      },
    });
    const optionsIndex = items.length;
    items.push({ label: 'OPÇÕES', action: () => options() });
    items.push({ label: 'SAIR', action: () => this.quit() });
    // Com muitos itens o menu sobe um pouco, para não encostar no texto de controles
    const menuY = items.length > 5 ? 76 : 84;
    let menu = new Menu(this, cx, menuY, items);
    const main = () => {
      menu.destroy();
      menu = new Menu(this, cx, menuY, items, optionsIndex);
    };
    const options = () => {
      menu.destroy();
      menu = new Menu(this, cx, 76, optionsItems(main));
    };

    this.add
      .text(cx, UI_HEIGHT - 3, CONTROLS.join('\n'), {
        ...TEXT_STYLE,
        fontSize: '5px',
        color: '#94b0c2',
        strokeThickness: 2,
        align: 'center',
      })
      .setOrigin(0.5, 1);
  }

  /** Tenta fechar a aba; o navegador só deixa se ela foi aberta por script. Senão, tela de despedida. */
  private quit() {
    window.close();
    stopMusic();
    this.tweens.killAll();
    this.children.removeAll(true);
    this.input.keyboard!.removeAllListeners();
    const cx = UI_WIDTH / 2;
    this.add.text(cx, 76, 'ATÉ A PRÓXIMA!', { ...TEXT_STYLE, fontSize: '16px', color: '#ffcd75' }).setOrigin(0.5);
    this.add.text(cx, 98, 'Já pode fechar esta aba', { ...TEXT_STYLE, fontSize: '8px', color: '#94b0c2' }).setOrigin(0.5);
    this.add
      .text(cx, 160, 'clique ou aperte uma tecla para voltar', { ...TEXT_STYLE, fontSize: '6px', color: '#566c86' })
      .setOrigin(0.5);
    // Espera um pouco para o clique/tecla que escolheu SAIR não voltar na hora
    this.time.delayedCall(400, () => {
      const back = () => this.scene.restart();
      this.input.once('pointerdown', back);
      this.input.keyboard!.once('keydown', back);
    });
  }
}
