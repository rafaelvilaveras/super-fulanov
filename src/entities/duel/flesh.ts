import { DUEL_POSE } from '../../art/anims';
import { weaponTexture } from '../../art/sprites';
import { closestPoint } from '../../combat/Combat';
import type { Target } from '../../combat/types';
import { CLAW, DEVOUR, HUNGER, REACH_PER_LEVEL } from '../../data/arm';
import { play } from '../../systems/Audio';
import { during, type Script } from '../../systems/Script';
import { splashes, spray } from './acid';
import { devour } from './devour';
import type { Duelist, Hittable } from './Duelist';
import { ahead, cast, haul, miss, seek } from './grapple';
import { maw, mouthful } from './maw';
import { nearest, planted } from './swing';
import { graspable, tentacle } from './tendril';
import { rake, smooth, spurt } from './trails';

// O braço da Abominação com o botão segurado: escolhe a forma, a Garra, e a fome. As outras formas têm cada uma o seu arquivo:
// tendril.ts (Tentáculo), maw.ts e theft.ts (Bocarra), acid.ts (Glândula); devorar quem está aberto é o devour.ts.

/** Preso pela garra, quem veio fica sem ação por este tempo (ms) */
const HELD_MS = 900;
/** Pulo de quem está agarrado à parede: para longe dela e para cima (px/s) */
const LEAP = { x: 270, y: 600 };

export function* act(d: Duelist): Script {
  if (d.arm === 'tentacle') yield* tentacle(d);
  else if (d.arm === 'maw') yield* maw(d);
  else if (d.arm === 'gland') yield* spray(d);
  else yield* claw(d);
}
const clawRange = (d: Duelist) => CLAW.range + d.armLevel * REACH_PER_LEVEL;

/** A forma de agora tem quem ou o que pegar? (a mira avisa) */
export function inReach(d: Duelist) {
  if (d.arm === 'tentacle') return graspable(d);
  if (d.arm === 'maw') return mouthful(d);
  if (d.arm === 'gland') return splashes(d);
  return !!ahead(d, CLAW.near) || !!seek(d, clawRange(d), { props: true });
}

// ---------- garra ----------
/** De perto rasga; no ar, junto da parede, se prende nela; de longe agarra e traz (ou vai) */
function* claw(d: Duelist): Script {
  if (ahead(d, CLAW.near)) return yield* rip(d);
  const wall = wallBeside(d);
  if (wall) return yield* cling(d, wall);
  const range = clawRange(d);
  const prey = seek(d, range, { props: true });
  d.tire(HUNGER.grab);
  if (!prey) return yield* grope(d, range, CLAW.speed);
  yield* cast(
    d,
    () => prey.body.center,
    CLAW.speed,
    (hold) => grab(d, prey, hold),
  );
}
/** Ninguém na mira: a carne vai até a rocha ou o fim do alcance; um objeto no caminho, ela arranca do lugar */
function* grope(d: Duelist, range: number, speed: number): Script {
  const { x, y } = d.rig.farShoulder(d.player);
  const end = miss(d, range);
  const thing = d.combat.clutter?.along(x, y, end().x, end().y)[0];
  if (!thing) return yield* cast(d, end, speed);
  yield* cast(
    d,
    () => thing.body.center,
    speed,
    function* () {
      play('flesh.grab', thing.body.center);
      d.strike(thing, {
        weapon: d.arm!,
        damage: d.power(CLAW.rip.damage, d.armLevel),
        dx: Math.sign(x - thing.body.center.x),
        dy: -0.5,
        kx: 300,
        ky: 0,
      });
    },
  );
}
/** Fecha a garra em alguém: um puxão que fere, e um vai até o outro; alavanca e olho só acionam */
function* grab(d: Duelist, prey: Target, hold: (at: { x: number; y: number }) => void): Script {
  if (!prey.alive) return;
  const { x } = prey.body.center;
  play('flesh.grab', prey.body.center);
  d.player.emit('deed', prey.prop ? 'pull' : 'grab');
  const died = d.strike(prey, { weapon: d.arm!, damage: d.power(CLAW.tug, d.armLevel), dx: Math.sign(d.player.x - x), dy: -0.4, kx: 0, ky: 0 });
  if (prey.prop) return;
  d.rig.shape = 0;
  d.weigh(false);
  if (planted(d)) d.limbPose = DUEL_POSE.pull;
  if (!died) yield* haul(d, 'limb', prey, HELD_MS, hold);
}

/** Rasga em arco largo, de cima e de baixo, enquanto houver quem rasgar e o botão estiver apertado */
function* rip(d: Duelist): Script {
  const { rig, player, fx } = d;
  const { damage, reach, every } = CLAW.rip;
  rig.fore = true;
  rig.shape = 1;
  for (let up = false; ; up = !up) {
    const tilt = d.tilt * 0.8;
    const [from, to] = up ? [80 + tilt, -80 + tilt] : [-110 + tilt, 60 + tilt];
    const trail = rake(fx, rig.farPivot(player), from, to, 'blood', d.armLevel * 3);
    const struck = new Set<Hittable>();
    if (planted(d)) d.limbPose = DUEL_POSE.pull;
    play('flesh.rip', null, { pitch: up ? 1.08 : 1 });
    d.tire(HUNGER.rip);
    try {
      yield* during(170, (k) => {
        trail.at = smooth(k);
        rig.limb = from + (to - from) * trail.at;
        if (k < 0.3) return;
        const at = rig.farShoulder(player);
        for (const t of d.hittable) {
          const near = closestPoint(t.body, at.x, at.y);
          if (
            struck.has(t) ||
            Math.hypot(near.x - at.x, near.y - at.y) > reach + d.armLevel * 3 ||
            (t.body.center.x - player.x) * d.side < -t.body.halfWidth
          )
            continue;
          struck.add(t);
          d.strike(t, { weapon: d.arm!, damage: d.power(damage, d.armLevel), dx: d.side, dy: up ? -0.8 : 0.4, kx: d.side * 110, ky: up ? -80 : 0 });
          d.weigh(false);
          spurt(fx, near.x, near.y, 5, up ? -1.8 : 0.4);
        }
      });
    } finally {
      trail.over = true;
    }
    d.limbPose = null;
    yield every - 170;
    if (!d.grasping) return;
    const open = d.exposedNear(DEVOUR.reach);
    if (open) return yield* devour(d, open);
    if (!ahead(d, CLAW.near)) return;
  }
}

/** Lado da parede ao alcance da garra, no ar (0: nenhuma) */
function wallBeside({ player, combat, side }: Duelist): 1 | -1 | 0 {
  if (player.onGround || player.inWater) return 0;
  const { center, halfWidth } = player.body;
  for (const s of [side, -side] as (1 | -1)[])
    for (let x = 2; x <= CLAW.cling; x += 8) if (combat.solid(center.x + s * (halfWidth + x), center.y - 12)) return s;
  return 0;
}
/** Preso na parede: a fome sobe; para baixo, escorrega; pular o joga para longe dela */
function* cling(d: Duelist, wall: 1 | -1): Script {
  const { player, rig, combat, fx } = d;
  const { body } = player;
  if (!d.steer('limb', false)) return;
  let leap = false;
  play('flesh.grab', player);
  player.emit('deed', 'cling');
  d.clinging = true;
  try {
    yield* during(Infinity, (_k, dt) => {
      const { down, jumpPressed } = d.input;
      body.setVelocity(wall * 240, down ? 110 : 0);
      if (down && Math.random() < dt / 60)
        fx.sparks(player.x + wall * 9, player.y - 34, 'fire', 1, { angle: -Math.PI / 2, spread: 0.6, speed: [20, 90] });
      rig.fore = d.side !== wall;
      rig.shape = 0;
      rig.limb = d.side === wall ? -38 : -142;
      d.tire((HUNGER.clingPerSec * dt) / 1000);
      leap = jumpPressed;
      return (
        !leap &&
        d.grasping &&
        !d.starving &&
        !player.onGround &&
        combat.solid(body.center.x + wall * (body.halfWidth + CLAW.cling), body.center.y - 12)
      );
    });
  } finally {
    d.clinging = false;
    d.letGo('limb');
  }
  if (leap) {
    player.leap(-wall * LEAP.x, LEAP.y);
    player.emit('deed', 'leap');
  } else body.setVelocityX(0);
}

// ---------- fome ----------
/** Faminta, a carne morde quem a carrega */
export function* gnaw(d: Duelist): Script {
  const { rig, player } = d;
  const { share, floor } = HUNGER.gnaw;
  const from = rig.limb;
  const old = rig.mouth;
  rig.mouth = weaponTexture('maw', d.armLevel);
  rig.fore = true;
  rig.shape = 1;
  try {
    yield* during(130, (k) => void (rig.limb = from + nearest(from, -146) * smooth(k)));
    rig.shape = 0;
    const { hp, maxHp } = player.vitals;
    const bite = Math.min(Math.round(maxHp * share), hp - Math.ceil(maxHp * floor));
    const { x, y } = rig.fist(player);
    d.combat.show({ k: 'blood', x: Math.round(x), y: Math.round(y), dx: -d.side * 0.5, dy: -1, n: 12, c: player.blood });
    play('flesh.gnaw', player);
    if (bite > 0) player.gnawed(bite);
    yield* during(170, (k) => void (rig.limb = -146 + Math.sin(k * 20) * 6));
  } finally {
    rig.mouth = old;
  }
}

/** Sem lâmina na mão, quem apara é o braço */
export function* swat(d: Duelist): Script {
  const { rig } = d;
  const from = rig.limb;
  const to = -62 + d.tilt * 0.6;
  rig.fore = true;
  play('swing.1', null, { pitch: 1.2 });
  yield* during(50, (k) => void (rig.limb = from + nearest(from, to) * smooth(k)));
  yield* during(110, (k) => void (rig.limb = to + 46 * smooth(k)));
}
