import Phaser from 'phaser';
import { onCommand } from '../controls/commands';

/** Esconde o cursor durante o jogo: quem mostra a mira é o HUD (ui/Crosshair.ts) */
export function setupMouseAim(scene: Phaser.Scene) {
  scene.input.mouse?.disableContextMenu();
  scene.input.setDefaultCursor('none');
  scene.events.on(Phaser.Scenes.Events.RESUME, () => scene.input.setDefaultCursor('none'));
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.input.setDefaultCursor('default'));
}

/**
 * ESC/Enter, o botão de pausa do controle e o da tela abrem o menu de pausa por cima da cena (se `canPause`).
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
  onCommand(scene, (command) => (command === 'menu' || command === 'pause') && pause());
}
