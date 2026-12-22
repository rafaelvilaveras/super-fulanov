import Phaser from 'phaser';
import { OVERLAY_DEPTH } from '../systems/Lighting';

/** Troca o cursor por uma mira no mundo. Retorna a função que reposiciona a mira (chamar no update). */
export function setupMouseAim(scene: Phaser.Scene) {
  const crosshair = scene.add.image(0, 0, 'crosshair').setDepth(OVERLAY_DEPTH);
  scene.input.mouse?.disableContextMenu();
  scene.input.setDefaultCursor('none');
  scene.events.on(Phaser.Scenes.Events.RESUME, () => scene.input.setDefaultCursor('none'));
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.input.setDefaultCursor('default'));

  return () => {
    const pointer = scene.input.activePointer;
    const world = scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
    crosshair.setPosition(Math.round(world.x), Math.round(world.y));
  };
}

/**
 * ESC/Enter abrem o menu de pausa por cima da cena (se `canPause`).
 * `live`: multiplayer: o menu abre, mas o jogo continua rodando por baixo.
 */
export function setupPause(scene: Phaser.Scene, canPause: () => boolean, live = false) {
  const pause = () => {
    if (!canPause() || scene.scene.isActive('Pause')) return;
    scene.input.setDefaultCursor('default');
    if (!live) scene.scene.pause();
    scene.scene.launch('Pause', { target: scene.scene.key });
  };
  scene.input.keyboard!.on('keydown-ESC', pause);
  scene.input.keyboard!.on('keydown-ENTER', pause);
}
