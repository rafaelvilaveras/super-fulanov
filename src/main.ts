import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, GRAVITY, ZOOM } from './config';
import { ArenaScene } from './scenes/ArenaScene';
import { BootScene } from './scenes/BootScene';
import { GameOverScene } from './scenes/GameOverScene';
import { LevelEndScene } from './scenes/LevelEndScene';
import { ActIntroScene } from './scenes/ActIntroScene';
import { CheatScene } from './scenes/CheatScene';
import { GameScene } from './scenes/GameScene';
import { LobbyScene } from './scenes/LobbyScene';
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

new Phaser.Game({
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
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: GRAVITY }, debug: false },
  },
  scene: [BootScene, PreloadScene, TitleScene, GameScene, LobbyScene, TrainingScene, ArenaScene, UIScene, PauseScene, GameOverScene, LevelEndScene, ScoreScene, CheatScene, ActIntroScene],
});
