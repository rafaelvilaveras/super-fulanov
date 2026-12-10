import type Phaser from 'phaser';
import type { Combat } from '../combat/Combat';
import type { Hit, Target } from '../combat/types';
import type { Player } from '../entities/Player';
import { sfx } from './Audio';
import type { Fx } from './Fx';

/** Liga som, partículas e tremida de tela aos eventos do jogador local e do combate. */
export function wireJuice(scene: Phaser.Scene, combat: Combat | null, fx: Fx, player: Player) {
  player.on('jump', (double: boolean) => {
    if (!double) return sfx.jump();
    sfx.doubleJump();
    fx.dust(player.x, player.y, 4);
  });
  player.on('dash', () => {
    sfx.dash();
    fx.dust(player.x, player.y, 6);
  });
  player.on('land', (x: number, y: number) => {
    sfx.land();
    fx.dust(x, y);
  });
  player.on('switch', () => sfx.weaponSwitch());
  player.on('hurt', () => {
    sfx.hurt();
    scene.cameras.main.shake(120, 0.006);
  });

  // Acertos do jogador local em outros alvos: som de acerto; inimigos/alvos mortos explodem
  // (a morte de jogadores, no PvP, é tratada pela arena)
  combat?.on('hit', (target: Target, hit: Hit, died: boolean) => {
    if (target === player || hit.attacker !== player) return;
    if (!died) return hit.head ? sfx.headshot() : sfx.enemyHit();
    sfx.enemyDie();
    if (target.fxColor !== undefined && target.blood === undefined) fx.burst(target.body.center.x, target.body.center.y, target.fxColor);
  });
}
