import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, GRAVITY, ZOOM } from './config';
import { sendCommand, sendCommands } from './controls/commands';
import { device, watchDevices } from './controls/device';
import { pads } from './controls/pads';
import { setupPhone } from './controls/phone';
import { touch } from './controls/touch';
import { ArenaScene } from './scenes/ArenaScene';
import { BootScene } from './scenes/BootScene';
import { GameOverScene } from './scenes/GameOverScene';
import { CheatScene } from './scenes/CheatScene';
import { GameScene } from './scenes/GameScene';
import { LobbyScene } from './scenes/LobbyScene';
import { PassageScene } from './scenes/PassageScene';
import { PauseScene } from './scenes/PauseScene';
import { PreloadScene } from './scenes/PreloadScene';
import { ScoreScene } from './scenes/ScoreScene';
import { TitleScene } from './scenes/TitleScene';
import { TrainingScene } from './scenes/TrainingScene';
import { UIScene } from './scenes/UIScene';
import { initNetLog } from './net/netLog';
import { initAudio } from './systems/Audio';

initNetLog();
initAudio();
watchDevices();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH * ZOOM,
  height: GAME_HEIGHT * ZOOM,
  backgroundColor: COLORS.background,
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: { activePointers: 3 },
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: GRAVITY }, debug: false },
  },
  scene: [BootScene, PreloadScene, TitleScene, GameScene, LobbyScene, TrainingScene, ArenaScene, UIScene, PauseScene, GameOverScene, ScoreScene, CheatScene, PassageScene],
});

setupPhone(game);

// O controle e os botões na tela são lidos uma vez por quadro, antes das cenas; se o controle se desliga no meio do jogo, abre a pausa
let plugged = false;
game.events.on(Phaser.Core.Events.PRE_STEP, (_time: number, delta: number) => {
  pads.update();
  touch.read();
  sendCommands(delta);
  if (plugged && !pads.connected && device() === 'pad') sendCommand('pause');
  plugged = pads.connected;
});
