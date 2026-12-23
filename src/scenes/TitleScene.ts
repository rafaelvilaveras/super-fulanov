import Phaser from 'phaser';
import { armorKey, FIGHTER_ORIGIN } from '../art/sprites';
import { UI_HEIGHT, UI_WIDTH } from '../config';
import { ArmRig } from '../entities/ArmRig';
import { fixedCamera } from '../systems/View';
import { startMusic, stopMusic } from '../systems/Audio';
import { clearSave, loadSave, takeDiscardNotice, unlockedPhases } from '../systems/Save';
import { setupTitleCheats } from '../systems/Cheats';
import { readyMenus } from '../systems/SoundCast';
import { startNewGamePlus } from '../systems/State';
import { CAMPAIGN, mapName, START } from '../data/rooms';
import { controlsScreen, optionsItems } from '../ui/options';
import { initState } from '../systems/State';
import { codeFromUrl } from '../net/Peer';
import type { RoomTarget } from '../systems/Rooms';
import { addVersionLabel, Menu, TEXT_STYLE, type MenuItem } from '../ui/Menu';
import type { PassageData } from './PassageScene';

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
    const superText = this.add.text(cx, 34, 'SUPER', { ...TEXT_STYLE, fontSize: '10px', color: '#73eff7' }).setOrigin(0.5);
    const title = this.add
      .text(cx, 52, 'FULANOV', { ...TEXT_STYLE, fontSize: '24px', color: '#ffcd75', strokeThickness: 4 })
      .setOrigin(0.5);
    this.tweens.add({ targets: title, y: 55, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    // Fulanov com a escopeta de prontidão (braços e arma montados como no jogo)
    const sheet = armorKey(0);
    const hero = this.add
      .sprite(cx - 100, 142, sheet, 0)
      .setOrigin(...FIGHTER_ORIGIN)
      .setDepth(1)
      .play(`${sheet}-idle`);
    new ArmRig(this, sheet).setDepth(1).setVisible(true).setWeapon('shotgun').follow(hero, 0.35);

    // Entra no jogo pela PassageScene: a tela queima (ou alaga) e se abre na fase
    const enter = (to: RoomTarget) => {
      menu.destroy();
      this.scene.launch('Passage', { to } satisfies PassageData);
    };
    const start = () => enter(initState(this.registry));
    // Save de uma versão antiga do jogo: não dá para continuar dele (avisa uma vez)
    if (takeDiscardNotice()) {
      this.add
        .text(cx, 72, 'Save de uma versão antiga foi descartado', { ...TEXT_STYLE, fontSize: '6px', color: '#ef7d57' })
        .setOrigin(0.5);
    }
    const items: MenuItem[] = [];
    const save = loadSave();
    readyMenus((save ?? START).room);
    if (save) items.push({ label: save.ngPlus ? `CONTINUAR (JOGO+${save.ngPlus})` : 'CONTINUAR', action: start });
    // Venceu o jogo: recomeça da Cripta com habilidades e upgrades, inimigos mais fortes
    if (save?.cleared) {
      items.push({
        label: `NOVO JOGO+${(save.ngPlus ?? 0) + 1}`,
        action: () => {
          startNewGamePlus();
          start();
        },
      });
    }
    items.push({
      label: 'NOVO JOGO',
      action: () => {
        clearSave();
        start();
      },
    });
    // Seletor de fases: as já alcançadas (ou todas, com o cheat LIBERARFASES)
    items.push({ label: 'FASES', action: () => phases() });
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
    items.push({ label: 'SAIR', back: true, action: () => this.quit() });
    // Com muitos itens o menu sobe um pouco
    const menuY = items.length > 7 ? 72 : items.length > 5 ? 76 : 84;
    let menu = new Menu(this, cx, menuY, items);
    // Na lista de fases o título e os controles saem, para caber as 8 linhas
    const header = this.add.text(cx, 30, '', { ...TEXT_STYLE, fontSize: '10px', color: '#ffcd75' }).setOrigin(0.5).setVisible(false);
    const showTitle = (on: boolean, heading = '') => {
      superText.setVisible(on);
      title.setVisible(on);
      header.setText(heading).setVisible(!on);
    };
    const main = () => {
      showTitle(true);
      menu.destroy();
      menu = new Menu(this, cx, menuY, items, optionsIndex);
    };
    // Escolhe o ato e depois a fase; as não alcançadas aparecem como "???" e não abrem.
    // O progresso (armas, upgrades, fases) é o do save; o save só muda no próximo checkpoint ou fim de fase.
    const phases = () => {
      showTitle(false, 'FASES');
      menu.destroy();
      menu = new Menu(this, cx, 84, [
        { label: 'ATO 1', action: () => act(0) },
        { label: 'ATO 2', action: () => act(1) },
        { label: 'VOLTAR', back: true, action: main },
      ]);
    };
    const act = (n: number) => {
      const open = unlockedPhases(CAMPAIGN);
      const list = CAMPAIGN.slice(n * 7, n * 7 + 7);
      showTitle(false, `ATO ${n + 1} · ${n ? 'CIDADE AFOGADA' : 'A FORTALEZA'}`);
      menu.destroy();
      menu = new Menu(this, cx, 52, [
        ...list.map((key, i) => {
          const num = n * 7 + i + 1;
          return open.has(key)
            ? { label: `${num}. ${mapName(key).toUpperCase()}`, action: () => play(key) }
            : { label: `${num}. ???`, action: () => {} };
        }),
        { label: 'VOLTAR', back: true, action: phases },
      ]);
    };
    const play = (room: string) => {
      initState(this.registry);
      enter({ room, spawn: 'start' });
    };
    const options = () => {
      menu.destroy();
      showTitle(true);
      menu = new Menu(this, cx, 76, optionsItems(main, controlsHelp));
    };
    // Teclas do jogo (antes ficavam no pé da tela de título)
    // Console de cheats (aspas) também no título; GODMODE/MK/ARMOR valem quando o jogo começar
    setupTitleCheats(this, () => true, () => {});
    const controlsHelp = () => {
      showTitle(false);
      header.setVisible(false);
      menu.destroy();
      menu = controlsScreen(this, cx, options);
    };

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
