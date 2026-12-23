import Phaser from 'phaser';
import { teamColor } from '../art/sprites';
import { UI_WIDTH } from '../config';
import { fixedCamera } from '../systems/View';
import { Champion } from '../ui/Champion';
import type { HudMatch } from '../ui/hud';
import { Menu, type MenuItem } from '../ui/Menu';
import { dim, heading } from '../ui/panel';
import { byRank, scoreTable } from '../ui/scoreTable';
import { INK, write } from '../ui/type';
import { backToTitle } from './PauseScene';

export interface ScoreData {
  scores: HudMatch['rows'];
  me: string;
  /** Só o host pode pedir revanche */
  host: boolean;
  /** Host: recomeça a partida para todos */
  rematch?: () => void;
}

/** Meio da coluna do placar */
const COLUMN = 214;

/** Fim de partida: quem venceu em corpo inteiro, o placar final, revanche (host) ou sair. */
export class ScoreScene extends Phaser.Scene {
  constructor() {
    super('Score');
  }

  create({ scores, me, host, rematch }: ScoreData) {
    fixedCamera(this);
    this.input.setDefaultCursor('default');
    // O HUD sai de cena (a revanche o usa de novo)
    this.scene.setVisible(false, 'UI');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scene.setVisible(true, 'UI'));

    const [first, second] = [...scores].sort(byRank);
    const tie = !!second && byRank(first, second) === 0;
    // No empate no alto do placar, quem joga aqui aparece se for um dos dois
    const winner = tie && second.id === me ? second : first;
    const won = !tie && winner.id === me;
    dim(this, 0.86);
    new Champion(this, 54, 146).wear(winner.sheet).enter();
    write(this, 54, 157, winner.name.toUpperCase(), { face: 'menu', color: teamColor(winner.sheet), align: 0.5 });
    heading(this, UI_WIDTH / 2, 22, tie ? 'EMPATE' : won ? 'VITÓRIA' : `${winner.name.toUpperCase()} VENCEU`, 1, 120, won ? INK.gold : INK.bone);
    scoreTable(this, COLUMN, 50, scores, me);

    const items: MenuItem[] = [{ label: 'SAIR', back: true, action: () => backToTitle(this) }];
    if (host && rematch) items.unshift({ label: 'REVANCHE', action: rematch });
    else write(this, COLUMN, 143, 'Quem criou a sala decide a revanche', { color: INK.dim, align: 0.5 });
    new Menu(this, COLUMN, 168 - items.length * 12, items, 0, { align: 0.5, line: 12 });
  }
}
