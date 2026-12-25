import Phaser from 'phaser';
import { UI_HEIGHT, UI_WIDTH } from '../config';
import { onCommand } from '../controls/commands';
import { canFill, isIphone, pinned } from '../controls/phone';
import { speak } from '../controls/words';
import { START } from '../data/rooms';
import { codeFromUrl } from '../net/Peer';
import { startMusic, stopMusic } from '../systems/Audio';
import { setupTitleCheats } from '../systems/Cheats';
import type { RoomTarget } from '../systems/Rooms';
import { clearSave, loadSave, takeDiscardNotice } from '../systems/Save';
import { readyMenus } from '../systems/SoundCast';
import { initState, startNewGamePlus } from '../systems/State';
import { fixedCamera } from '../systems/View';
import { Cover } from '../ui/Cover';
import { difficultyItem, difficultyScreen } from '../ui/difficulty';
import { addVersionLabel, Menu, type MenuItem } from '../ui/Menu';
import { optionsScreen } from '../ui/options';
import { dim, heading, type Screen } from '../ui/panel';
import { PhaseMap } from '../ui/PhaseMap';
import { INK, piece, write } from '../ui/type';
import type { PassageData } from './PassageScene';

/** Meio e topo do nome do jogo, e a primeira linha do menu */
const LOGO = [107.75, 5] as const;
const MENU = { x: 24, y: 88, line: 11 } as const;
/** Canto dos quadros que entram no lugar do menu, e a última linha em que eles cabem */
const FRAME = [7, 72] as const;
const FLOOR = 177;
/** O Safari do iPhone não dá tela cheia a um site; aberto pela Tela de Início, ele ocupa tudo */
const PIN_TIP = 'Tela cheia: Compartilhar, depois Adicionar à Tela de Início';

/** As telas que o menu abre */
interface Doors {
  /** Começar do zero: escolhe a dificuldade e só então `wipe` refaz o save; `label` = a linha para onde se volta */
  begin: (label: string, wipe: () => void) => void;
  phases: () => void;
  options: () => void;
}

export class TitleScene extends Phaser.Scene {
  private cover: Cover | null = null;
  /** O que está na frente da capa: menu, opções ou o mapa das fases */
  private screen: Screen | null = null;

  constructor() {
    super('Title');
  }

  create() {
    this.cover = null;
    this.screen = null;
    fixedCamera(this);
    // Link de convite (?sala=ABCD): vai direto para a sala, uma vez só
    const code = codeFromUrl();
    if (code) {
      history.replaceState(null, '', location.pathname);
      this.scene.start('Lobby', { code });
      return;
    }
    const save = loadSave();
    startMusic(save?.cleared ? 'epilogue' : 'title');
    readyMenus((save ?? START).room);

    this.cover = new Cover(this, !!save?.cleared);
    this.shade(save?.cleared ? 0.62 : 0.4);
    const logo = piece(this, ...LOGO, 'logo');
    const version = addVersionLabel(this, UI_WIDTH - 4, 174, 1);
    // Save de uma versão antiga do jogo: não dá para continuar dele (avisa uma vez)
    if (takeDiscardNotice()) write(this, UI_WIDTH - 4, 8, 'O save de uma versão antiga foi descartado', { color: INK.ember, align: 1 });
    const front = [logo, version];

    const name = (on: boolean) => {
      for (const o of front) o.setVisible(on);
    };
    const show = (make: () => Screen, title = true) => {
      this.screen?.destroy();
      name(title);
      this.screen = make();
    };
    // Entra no jogo pela PassageScene: a tela queima (ou alaga) e se abre na fase
    const enter = (to: RoomTarget) => {
      this.screen?.destroy();
      this.screen = null;
      this.scene.launch('Passage', { to } satisfies PassageData);
    };
    const start = () => enter(initState(this.registry));
    const main = (selected?: string) => {
      const items = this.items(start, {
        // O save antigo só se perde depois de escolhida a dificuldade
        begin: (label, wipe) =>
          show(() =>
            difficultyScreen(
              this,
              ...FRAME,
              () => {
                wipe();
                start();
              },
              () => main(label),
            ),
          ),
        phases: () => show(() => new PhaseMap(this, play, () => main('FASES')), false),
        options: () =>
          show(() =>
            optionsScreen(this, () => main('OPÇÕES'), {
              // Com muitas linhas o quadro sobe, e o nome do jogo lhe dá lugar
              at: (_w, h) => [FRAME[0], Math.min(FRAME[1], FLOOR - h)],
              act: save?.cleared ? 2 : 1,
              moved: (top) => name(top >= FRAME[1]),
              extra: [difficultyItem()],
            }),
          ),
      });
      const index = items.findIndex((item) => item.label === selected);
      show(() => {
        const menu = new Menu(this, MENU.x, MENU.y, items, index, { line: MENU.line, width: 110, start: true });
        const tip = isIphone && !canFill() && !pinned() ? write(this, 7, 174, PIN_TIP, { color: INK.dim }) : null;
        return {
          destroy: () => {
            menu.destroy();
            tip?.destroy();
          },
        };
      });
    };
    // O progresso (armas, upgrades, fases) é o do save, que só muda no próximo checkpoint ou fim de fase
    const play = (room: string) => {
      initState(this.registry);
      enter({ room, spawn: 'start' });
    };
    // Console de cheats (aspas) também aqui; GODMODE, MK e ARMOR valem quando o jogo começar
    setupTitleCheats(
      this,
      () => true,
      () => {},
    );
    main();
    this.cameras.main.fadeIn(500, 0, 0, 0);
  }

  private items(start: () => void, { begin, phases, options }: Doors): MenuItem[] {
    const save = loadSave();
    const fresh = (label: string, wipe: () => void): MenuItem => ({ label, action: () => begin(label, wipe) });
    const items: MenuItem[] = [];
    if (save) items.push({ label: save.ngPlus ? `CONTINUAR (JOGO+${save.ngPlus})` : 'CONTINUAR', action: start });
    // Venceu o jogo: recomeça da Cripta com habilidades e upgrades, inimigos mais fortes
    if (save?.cleared) items.push(fresh(`NOVO JOGO+${(save.ngPlus ?? 0) + 1}`, startNewGamePlus));
    return [
      ...items,
      fresh('NOVO JOGO', clearSave),
      { label: 'FASES', action: phases },
      { label: 'PVP', action: () => this.scene.start('Lobby') },
      {
        label: 'TREINO',
        action: () => {
          this.scene.start('Training');
          this.scene.launch('UI');
        },
      },
      { label: 'OPÇÕES', action: options },
      { label: 'SAIR', back: true, action: () => this.quit() },
    ];
  }

  update(_time: number, delta: number) {
    this.cover?.update(delta);
  }

  /** Sombra que vem da esquerda, para o menu se ler em qualquer céu */
  private shade(force: number) {
    const g = this.add.graphics();
    const reach = 150;
    for (let x = 0; x < reach; x += 2) g.fillStyle(0x0c0410, force * (1 - x / reach) ** 1.4).fillRect(x, 0, 2, UI_HEIGHT);
  }

  /** Tenta fechar a aba; o navegador só deixa se ela foi aberta por script. Senão, tela de despedida. */
  private quit() {
    window.close();
    stopMusic();
    this.screen?.destroy();
    this.screen = null;
    this.input.keyboard!.removeAllListeners();
    dim(this, 0.72);
    const [x, y] = [UI_WIDTH / 2, 78];
    heading(this, x, y, 'ATÉ A PRÓXIMA', 1, 96);
    write(this, x, y + 18, 'Já pode fechar esta aba', { align: 0.5 });
    write(this, x, 168, speak('{confirma} para voltar'), { color: INK.dim, align: 0.5 });
    // Espera um pouco para o clique/tecla que escolheu SAIR não voltar na hora
    this.time.delayedCall(400, () => {
      const back = () => this.scene.restart();
      this.input.once('pointerdown', back);
      this.input.keyboard!.once('keydown', back);
      onCommand(this, back);
    });
  }
}
