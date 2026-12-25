import Phaser from 'phaser';
import { DUEL_POSE } from '../../art/anims';
import { weaponTexture } from '../../art/sprites';
import { closestPoint } from '../../combat/Combat';
import type { Target } from '../../combat/types';
import { CLAW, DEVOUR, HUNGER, MAW, REACH_PER_LEVEL, TENTACLE } from '../../data/arm';
import { play } from '../../systems/Audio';
import { during, type Script } from '../../systems/Script';
import { pixelColor } from '../../systems/PixelFx';
import { Enemy } from '../enemies/Enemy';
import type { Duelist, Hittable } from './Duelist';
import { ahead, cast, haul, miss, seek } from './grapple';
import { nearest, planted } from './swing';
import { steal, targeted } from './theft';
import { jaws, rake, smooth, spurt } from './trails';

// O braço da Abominação com o botão segurado: o que cada forma faz, devorar quem está aberto e a fome.

const { Clamp: clamp, FloatBetween: between, Angle } = Phaser.Math;

/** Preso pela garra, quem veio fica sem ação por este tempo (ms) */
const HELD_MS = 900;
/** Pulo de quem está agarrado à parede: para longe dela e para cima (px/s) */
const LEAP = { x: 270, y: 600 };

export function* act(d: Duelist): Script {
  if (d.arm === 'stolen' && d.learned) yield* steal(d, d.learned);
  else if (d.arm === 'tentacle') yield* tentacle(d);
  else if (d.arm === 'maw') yield* maw(d);
  else yield* claw(d);
}
const reachOf = (d: Duelist, range: number) => range + d.armLevel * REACH_PER_LEVEL;

/** A forma de agora tem quem ou o que pegar? (a mira avisa) */
export function inReach(d: Duelist) {
  if (d.arm === 'stolen' && d.learned) return targeted(d, d.learned);
  if (d.arm === 'maw') return !!ahead(d, MAW.reach + d.armLevel * 4) || (d.bones > 0 && !!seek(d, MAW.spit.range));
  const [range, near] = d.arm === 'tentacle' ? [TENTACLE.range, 0] : [CLAW.range, CLAW.near];
  return !!ahead(d, near) || !!seek(d, reachOf(d, range), { props: true });
}

// ---------- garra ----------
/** De perto rasga; no ar, junto da parede, se prende nela; de longe agarra e traz (ou vai) */
function* claw(d: Duelist): Script {
  if (ahead(d, CLAW.near)) return yield* rip(d);
  const wall = wallBeside(d);
  if (wall) return yield* cling(d, wall);
  const range = reachOf(d, CLAW.range);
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

// ---------- tentáculo ----------
/** Segura quem é leve e o gira na mira; solta para arremessar. Nos outros, puxa a si mesmo */
function* tentacle(d: Duelist): Script {
  const { rig, player } = d;
  const range = reachOf(d, TENTACLE.range);
  const prey = seek(d, range, { props: true });
  d.tire(HUNGER.tentacle);
  if (!prey) return yield* grope(d, range, TENTACLE.speed);
  if (!(prey instanceof Enemy) || prey.weight !== 'light')
    return yield* cast(
      d,
      () => prey.body.center,
      TENTACLE.speed,
      (hold) => grab(d, prey, hold),
    );
  yield* cast(
    d,
    () => prey.body.center,
    TENTACLE.speed,
    function* (hold) {
      if (!prey.alive) return;
      const from = rig.farShoulder(player);
      const { center } = prey.body;
      let angle = Math.atan2(center.y - from.y, center.x - from.x);
      let r = Math.hypot(center.x - from.x, center.y - from.y);
      const doll = d.seize(prey);
      const bruised = new Map<Target, number>();
      let [whoosh, loosed, t] = [0, false, 0];
      play('flesh.grab', center);
      try {
        yield* during(TENTACLE.hold, (_k, dt) => {
          t += dt;
          const at = rig.farShoulder(player);
          const turn = (TENTACLE.turn * dt) / 1000;
          const step = clamp(Angle.Wrap(player.aim - angle), -turn, turn);
          angle += step;
          r += (TENTACLE.orbit - r) * (1 - Math.exp(-dt / 90));
          doll.carry(at.x + Math.cos(angle) * r, at.y + Math.sin(angle) * r, dt, angle + Math.PI / 2);
          hold(center);
          // Girando depressa, o ar assobia e quem estiver no caminho apanha
          const fast = Math.hypot(prey.body.velocity.x, prey.body.velocity.y);
          if ((whoosh -= Math.abs(step)) < 0 && fast > TENTACLE.from) {
            whoosh = 1.6;
            play('flesh.whirl', center);
          }
          if (fast > TENTACLE.from) bruise(d, prey, bruised, t);
          return d.grasping && prey.alive;
        });
        loosed = prey.alive;
      } finally {
        if (!loosed && prey.puppet === doll) doll.end(300);
      }
      if (!loosed) return;
      play('flesh.hurl', center);
      d.shake(90, 0.004);
      doll.hurl(Math.cos(player.aim) * TENTACLE.hurl, Math.sin(player.aim) * TENTACLE.hurl - 50);
    },
  );
}
/** O preso acerta os outros enquanto gira, cada um de tempos em tempos */
function bruise(d: Duelist, prey: Enemy, seen: Map<Target, number>, now: number) {
  const b = prey.body;
  for (const t of d.combat.foes(d.player)) {
    const o = t.body;
    if (
      t === prey ||
      t.prop ||
      now - (seen.get(t) ?? -Infinity) < 420 ||
      b.left > o.right ||
      b.right < o.left ||
      b.top > o.bottom ||
      b.bottom < o.top
    )
      continue;
    seen.set(t, now);
    const dir = Math.sign(b.velocity.x) || d.side;
    play('slam.1', o.center);
    d.weigh(false);
    d.strike(t, { weapon: 'tentacle', damage: d.power(TENTACLE.bruise, d.armLevel), dx: dir, dy: -0.4, kx: dir * 420, ky: -140, crush: true });
    d.strike(prey, { weapon: 'tentacle', damage: d.power(TENTACLE.bruise / 2, d.armLevel), dx: -dir, dy: -0.4, kx: 0, ky: 0 });
    return;
  }
}

// ---------- bocarra ----------
/** Morde; engole o ferido; sem ninguém perto, cospe os ossos de quem engoliu */
function* maw(d: Duelist): Script {
  const { rig, fx } = d;
  const prey = ahead(d, MAW.reach + d.armLevel * 4);
  if (prey instanceof Enemy && prey.weight !== 'boss' && (prey.exposed || prey.hp <= prey.maxHp * MAW.swallow)) return yield* devour(d, prey);
  if (!prey && d.bones) return yield* spit(d);
  d.tire(HUNGER.bite);
  rig.fore = true;
  if (planted(d)) d.limbPose = DUEL_POSE.pull;
  const from = rig.limb;
  const to = prey ? d.limbAngle(prey.body.center) : d.tilt;
  yield* during(110, (k) => {
    rig.limb = from + nearest(from, to) * smooth(k);
    rig.shape = k < 0.4 ? 1 : 2;
  });
  rig.shape = 0;
  play('flesh.bite', d.player);
  if (prey?.alive) {
    const { x, y } = closestPoint(prey.body, rig.fist(d.player).x, rig.fist(d.player).y);
    jaws(fx, x, y, 13, 'blood');
    spurt(fx, x, y, 12);
    d.strike(prey, { weapon: 'maw', damage: d.power(MAW.damage, d.armLevel), dx: -d.side * 0.4, dy: -1, kx: d.side * 90, ky: -40 });
    d.weigh(true);
  } else {
    const { x, y } = rig.fist(d.player);
    d.combat.clutter?.blast(x + d.side * 8, y, 18, d.power(MAW.damage, d.armLevel), 160);
  }
  yield* during(150, () => void (rig.limb = to));
}
const BONE = [0x4a2a34, 0xece0c0].map((c) => pixelColor(c));
/** Uma carga de ossos: um leque que voa longe */
function* spit(d: Duelist): Script {
  const { rig, player, fx, combat } = d;
  const { count, damage, range, speed, spread } = MAW.spit;
  const tilt = d.tilt;
  const from = rig.limb;
  d.bones--;
  d.tire(HUNGER.bones);
  rig.fore = true;
  rig.shape = 1;
  if (planted(d)) d.limbPose = DUEL_POSE.pull;
  yield* during(70, (k) => void (rig.limb = from + nearest(from, tilt) * smooth(k)));
  rig.shape = 2;
  play('flesh.spit', player);
  d.shake(80, 0.005);
  player.body.velocity.x -= d.side * 110;
  const mouth = rig.fist(player);
  spurt(fx, mouth.x, mouth.y, 10, d.side > 0 ? 0 : Math.PI, 0.6);
  for (let i = 0; i < count; i++) {
    const u = d.toward(tilt + ((i / (count - 1) - 0.5) * 2 + between(-0.1, 0.1)) * spread);
    const v = speed * between(0.9, 1.12);
    const at = { x: mouth.x, y: mouth.y };
    let [flown, turn] = [0, between(0, 6)];
    const erase = fx.pixels.paint('matter', Infinity, (pen) => {
      const [ux, uy] = [Math.cos(turn), Math.sin(turn)];
      for (const [color, long, wide] of [
        [BONE[0], 5, 1],
        [BONE[1], 4, 0],
      ] as const)
        for (let s = -long; s <= long; s++) {
          const knob = Math.abs(s) >= 3 ? wide + 1 : wide;
          for (let w = -knob; w <= knob; w++) pen.color(Math.round(at.x + ux * s - uy * w), Math.round(at.y + uy * s + ux * w), color);
        }
    });
    const power = d.power(damage, d.armLevel);
    d.fling((dt) => {
      const step = (v * dt) / 1000;
      combat.clutter?.line(at.x, at.y, at.x + u.x * step, at.y + u.y * step, power, 1);
      flown += step;
      turn += dt * 0.022;
      at.x += u.x * step;
      at.y += u.y * step;
      const hit = combat.foes(player).find(({ body: b }) => at.x > b.left - 3 && at.x < b.right + 3 && at.y > b.top - 3 && at.y < b.bottom + 3);
      const rock = combat.solid(at.x, at.y);
      if (!hit && !rock && flown < range) return true;
      erase();
      if (hit) d.strike(hit, { weapon: 'maw', damage: power, dx: u.x, dy: u.y, kx: u.x * 120, ky: -20 });
      if (hit || rock) fx.chips(at.x, at.y, [0xece0c0, 0x8a7a68], 3, { angle: Math.atan2(-u.y, -u.x), spread: 0.9, speed: [40, 150] });
      return false;
    });
  }
  yield* during(240, () => void (rig.limb = tilt));
  rig.shape = 0;
}

// ---------- devorar ----------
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
      if (arm === 'maw') d.bones = Math.min(MAW.maxBones, d.bones + MAW.bones);
    } else {
      foe.shut();
      d.feed(null, HUNGER.chunk, DEVOUR.chunkHeal);
    }
    yield* chew(whole ? 6 : 3);
  } finally {
    rig.mouth = '';
    if (!d.busy) d.committed = false;
  }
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
