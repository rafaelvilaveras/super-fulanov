import { DUEL_POSE } from '../../art/anims';
import { weaponTexture } from '../../art/sprites';
import { closestPoint } from '../../combat/Combat';
import { DEVOUR, HUNGER } from '../../data/arm';
import { play } from '../../systems/Audio';
import { during, type Script } from '../../systems/Script';
import type { Enemy } from '../enemies/Enemy';
import type { Duelist } from './Duelist';
import { nearest } from './swing';
import { jaws, smooth, spurt } from './trails';

const between = (a: number, b: number) => a + Math.random() * (b - a);

/** Devora quem está aberto: inteiro, se couber; do que é grande demais, arranca um naco. A vida volta e a fome cai */
export function* devour(d: Duelist, foe: Enemy): Script {
  const { rig, player, fx } = d;
  const whole = foe.weight !== 'boss' && (foe.hp <= DEVOUR.whole || foe.hp <= foe.maxHp * DEVOUR.wholeShare);
  const arm = d.arm!;
  if (!d.steer('limb', true)) return;
  const side = (player.facing = foe.body.center.x < player.x ? -1 : 1);
  d.committed = true;
  d.protect(1100);
  foe.stagger(900);
  player.body.setVelocityX(0);
  if (!d.busy) d.limbPose = DUEL_POSE.pull;
  rig.mouth = weaponTexture('maw', d.armLevel);
  rig.fore = true;
  rig.shape = 2;
  play('flesh.out', player);
  const chew = function* (times: number): Script {
    for (let i = 0; i < times; i++) {
      rig.shape = i % 2 ? 0 : 1;
      if (i % 2) {
        const { x, y } = rig.fist(player);
        spurt(fx, x, y, 7, between(-2.4, -0.7), 0.7);
        play('flesh.chew', player);
      }
      yield 115;
    }
  };
  try {
    const { x, y } = foe.body.center;
    const from = rig.limb;
    const aim = d.limbAngle(foe.body.center);
    if (whole) {
      const doll = d.seize(foe);
      yield* during(260, (k, dt) => {
        const s = smooth(k);
        rig.limb = from + nearest(from, aim * (1 - s) + 6 * s) * Math.min(1, k * 3);
        const fist = rig.fist(player);
        doll.carry(x + (fist.x + side * 6 - x) * s, y + (fist.y - y) * s, dt, side * s * 1.2);
        doll.doll.image.setScale(1 - 0.55 * s);
        return foe.alive;
      });
    } else yield* during(170, (k) => void (rig.limb = from + nearest(from, aim) * smooth(k)));
    const { kind } = foe;
    const at = whole ? rig.fist(player) : closestPoint(foe.body, rig.fist(player).x, rig.fist(player).y);
    rig.shape = 0;
    play('flesh.bite', player);
    jaws(fx, at.x, at.y, whole ? 16 : 20, 'blood');
    spurt(fx, at.x, at.y, whole ? 40 : 24, -Math.PI / 2, 1.6);
    d.combat.freeze(80);
    d.shake(150, 0.007);
    d.gush(foe, whole ? 1 : 0.8);
    d.strike(foe, { weapon: arm, damage: whole ? foe.hp + 1 : d.power(DEVOUR.bite, d.armLevel), dx: -side * 0.3, dy: -1, kx: 0, ky: 0, crush: true });
    if (whole) {
      if (foe.alive) foe.swallowed();
      d.feed(kind, HUNGER.meal, DEVOUR.heal);
    } else {
      foe.shut();
      d.feed(null, HUNGER.chunk, DEVOUR.chunkHeal);
    }
    yield* chew(whole ? 6 : 3);
    if (whole) play('flesh.gulp', player);
  } finally {
    rig.mouth = '';
    if (!d.busy) d.committed = false;
  }
}
