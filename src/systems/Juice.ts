import type Phaser from 'phaser';
import type { Combat } from '../combat/Combat';
import type { Hit, Target } from '../combat/types';
import { PLAYER } from '../config';
import type { Player } from '../entities/Player';
import { HIT_MARK, type HitMark } from '../ui/Crosshair';
import { HEARTBEAT } from '../ui/hud';
import { play } from './Audio';
import { wireBody } from './BodySounds';
import type { Fx } from './Fx';

/** Com esta fração da vida ou menos, o coração bate no ouvido: de quanto em quanto (ms), quase morto e no limite */
const LOW_HP = 0.25;
const BEAT_MS = [540, 980] as const;
/** Num arranque, um vulto a cada tanto (ms) */
const GHOST_EVERY = 42;

/** Liga som, partículas e tremida de tela aos eventos do jogador local e do combate. */
export function wireJuice(scene: Phaser.Scene, combat: Combat | null, fx: Fx, player: Player) {
  wireBody(player);
  player.on('jump', (double: boolean) => double && fx.dust(player.x, player.y, 4));
  const blur = (ms: number) => {
    for (let t = 0; t <= ms; t += GHOST_EVERY) scene.time.delayedCall(t, () => player.alive && fx.ghost(player.layers));
  };
  player.on('blur', blur);
  player.on('dash', () => {
    fx.dust(player.x, player.y, 6);
    blur(PLAYER.dashTime);
  });
  player.on('land', (x: number, y: number) => fx.dust(x, y));
  player.on('dry', () => play('dry'));
  player.on('hurt', () => scene.cameras.main.shake(120, 0.006));

  const beat = () => {
    const { hp, maxHp } = player.vitals;
    const left = hp / (maxHp * LOW_HP);
    const weak = player.alive && left <= 1;
    if (weak) {
      play('heartbeat');
      scene.game.events.emit(HEARTBEAT);
    }
    scene.time.delayedCall(weak ? BEAT_MS[0] + (BEAT_MS[1] - BEAT_MS[0]) * left : 300, beat);
  };
  beat();

  // Tiro na cabeça do jogador local: o estalo no crânio (o golpe em si já soa no sangue, ver VisualRenderer).
  // Quem não sangra explode ao morrer; a morte de jogadores, no PvP, é tratada pela arena.
  combat?.on('hit', (target: Target, hit: Hit, died: boolean) => {
    if (target === player || hit.attacker !== player) return;
    scene.game.events.emit(HIT_MARK, { died, head: !!hit.head } satisfies HitMark);
    const at = target.body.center;
    if (hit.head) play('hit.skull', at);
    if (!died || target.blood !== undefined) return;
    play('shatter', at);
    if (target.fxColor !== undefined) fx.burst(at.x, at.y, target.fxColor);
  });
}
