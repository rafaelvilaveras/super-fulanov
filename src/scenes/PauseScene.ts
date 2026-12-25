import Phaser from 'phaser';
import { UI_WIDTH } from '../config';
import { onCommand } from '../controls/commands';
import { mapLine } from '../data/rooms';
import { setNet } from '../net/Peer';
import { currentAct } from '../systems/State';
import { fixedCamera } from '../systems/View';
import { difficultyItem } from '../ui/difficulty';
import { HUD_PHASE, type HudPhase } from '../ui/hud';
import { addVersionLabel, Menu, type MenuItem } from '../ui/Menu';
import { optionsScreen } from '../ui/options';
import { accentOf, dim, heading, panel, type Screen } from '../ui/panel';
import { phaseCard } from '../ui/phaseCard';
import { INK, write } from '../ui/type';

/** Itens que a cena pausada põe no menu (o treino: armas do ato e nível) */
export const PAUSE_ITEMS = 'pauseItems';

/** Menu de pausa por cima do jogo (a cena de baixo fica pausada; no multiplayer, não). */
export class PauseScene extends Phaser.Scene {
  private screen: Screen | null = null;

  constructor() {
    super('Pause');
  }

  /** `target`: cena pausada por baixo (campanha, treino ou arena) */
  create({ target = 'Game' }: { target?: string }) {
    fixedCamera(this);
    this.screen = null;
    const phase = target === 'Game' ? (this.registry.get(HUD_PHASE) as HudPhase | null | undefined) : null;
    const act = target === 'Game' ? currentAct(this.registry) : 1;
    const accent = accentOf(act);
    const extra = phase ? [difficultyItem()] : ((this.registry.get(PAUSE_ITEMS) as MenuItem[] | null | undefined) ?? []);
    dim(this, 0.6);
    addVersionLabel(this, 4, 174, 0);

    const resume = () => {
      // No multiplayer o jogo não pausa: só fecha o menu e devolve a mira
      if (this.scene.isPaused(target)) this.scene.resume(target);
      else this.scene.get(target).input.setDefaultCursor('none');
      this.scene.stop();
    };
    // No controle, o botão que abriu a pausa também a fecha, de qualquer tela dela
    onCommand(this, (command) => command === 'menu' && resume());
    const online = target === 'Arena' && !this.scene.isPaused(target);
    const show = (make: () => Screen) => {
      this.screen?.destroy();
      this.screen = make();
    };

    /** O quadro com o título, o menu e, na campanha, o que já se fez na fase */
    const frame = (title: string, note: string, items: MenuItem[], selected: number, escape: () => void): Screen => {
      const wide = phase ? 268 : 176;
      const [x, h] = [(UI_WIDTH - wide) / 2, phase ? 112 : 70 + items.length * 12];
      const y = Math.round((172 - h) / 2);
      const cx = x + 88;
      const parts: { destroy(): void }[] = [
        panel(this, x, y, wide, h, act),
        heading(this, cx, y + 17, title, act, 58),
        write(this, cx, y + 37, note, { color: note === LOSS ? INK.ember : INK.dim, align: 0.5 }),
        new Menu(this, cx, y + 53, items, selected, { accent, align: 0.5, width: phase || !extra.length ? 120 : 142, escape }),
      ];
      if (phase) parts.push(phaseCard(this, x + 178, y + 6, phase));
      return { destroy: () => parts.forEach((o) => o.destroy()) };
    };
    const main = (selected = 0) =>
      show(() =>
        frame(
          'PAUSA',
          phase ? mapLine(phase.room) : online ? 'A partida continua' : '',
          [
            { label: 'CONTINUAR', action: resume },
            ...extra,
            { label: 'OPÇÕES', action: options },
            // Campanha: confirma, porque o progresso desde o último save se perde
            { label: online ? 'SAIR DA PARTIDA' : 'SAIR PARA O TÍTULO', back: true, action: phase ? confirm : () => backToTitle(this) },
          ],
          selected,
          resume,
        ),
      );
    const options = () =>
      show(() => optionsScreen(this, () => main(1 + extra.length), { at: (w, h) => [(UI_WIDTH - w) / 2, Math.round((172 - h) / 2)], act }));
    const confirm = () =>
      show(() =>
        frame(
          'SAIR',
          LOSS,
          [
            { label: 'NÃO, VOLTAR', back: true, action: () => main(2 + extra.length) },
            { label: 'SIM, SAIR', back: true, action: () => backToTitle(this) },
          ],
          0,
          () => main(2 + extra.length),
        ),
      );
    main();
  }
}
const LOSS = 'Você volta ao último lugar salvo';

/** Encerra o jogo em andamento e volta para a tela de título. */
export function backToTitle(scene: Phaser.Scene) {
  setNet(null); // sai da partida em rede, se houver
  for (const key of ['Game', 'Training', 'Arena', 'UI', 'Score', 'Lobby']) scene.scene.stop(key);
  scene.scene.start('Title');
}
