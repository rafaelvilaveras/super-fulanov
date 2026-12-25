import Phaser from 'phaser';
import { UI_WIDTH } from '../config';
import { mapName } from '../data/rooms';
import { levelState } from '../systems/Level';
import { getSetting } from '../systems/Settings';
import { initState } from '../systems/State';
import { fixedCamera } from '../systems/View';
import { Drips } from '../ui/Drips';
import { HUD_PHASE, type HudPhase } from '../ui/hud';
import { Menu } from '../ui/Menu';
import { band } from '../ui/ornaments';
import { dim, heading } from '../ui/panel';
import { clock } from '../ui/PhaseMap';
import { INK, write } from '../ui/type';
import { backToTitle } from './PauseScene';

/** Fim de jogo: continua do último save (ou do início) ou volta ao título. */
export class GameOverScene extends Phaser.Scene {
  private drips: Drips | null = null;

  constructor() {
    super('GameOver');
  }

  create() {
    fixedCamera(this);
    const cx = UI_WIDTH / 2;
    const phase = this.registry.get(HUD_PHASE) as HudPhase | null | undefined;
    const shade = dim(this, 0.78);
    this.drips = getSetting('blood') ? new Drips(this) : null;
    const g = this.add.graphics();
    band(g, 78, 34, 0.7);
    const title = heading(this, cx, 70, 'VOCÊ MORREU', 1, 104, INK.blood);
    const parts: Phaser.GameObjects.GameObject[] = [shade, g, title];
    if (phase) parts.push(write(this, cx, 88, `${mapName(phase.room)}  ·  ${clock(phase.stats().timeMs)}`, { color: INK.dim, align: 0.5 }));
    for (const o of parts) (o as unknown as { alpha: number }).alpha = 0;
    this.tweens.add({ targets: parts, alpha: 1, duration: 450 });

    // Espera um pouco antes de aceitar teclas (evita pular a tela sem querer)
    this.time.delayedCall(550, () => {
      const items = [
        {
          label: 'CONTINUAR',
          action: () => {
            this.scene.stop();
            this.scene.get('Game').scene.restart(this.rewind(phase?.room));
          },
        },
        { label: 'TELA DE TÍTULO', back: true, action: () => backToTitle(this) },
      ];
      new Menu(this, cx, 112, items, 0, { accent: INK.blood, align: 0.5 });
    });
  }

  /** Volta ao último save. Morrer desfaz o que veio depois dele, menos as lições: o que se aprendeu continua aprendido */
  private rewind(room?: string) {
    const lessons = room && levelState(this.registry, room).lessons;
    const target = initState(this.registry);
    if (room && lessons) levelState(this.registry, room).lessons = lessons;
    return target;
  }

  update(_time: number, delta: number) {
    this.drips?.update(delta);
  }
}
