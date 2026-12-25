import Phaser from 'phaser';
import { DUEL_POSE } from '../../art/anims';
import type { Target } from '../../combat/types';
import { HUNGER, REACH_PER_LEVEL, TENTACLE } from '../../data/arm';
import { play } from '../../systems/Audio';
import { shockRing } from '../../systems/Blasts';
import { STONE } from '../../systems/Fx';
import { during, type Script } from '../../systems/Script';
import { Enemy } from '../enemies/Enemy';
import type { Missile } from '../Missile';
import type { Duelist, Hittable } from './Duelist';
import { cast, gapTo, seek } from './grapple';
import { coils, lashing } from './sinews';
import { nearest, planted } from './swing';
import { RAD, smooth, type Spot } from './trails';

// O Tentáculo: a forma de quem mantém distância. O leve, ele gira e arremessa; o pesado, estrangula; no resto, chicoteia; no
// ar, mirando o teto, se pendura e balança.

const { Clamp: clamp, Angle } = Phaser.Math;

const reachOf = (d: Duelist) => TENTACLE.range + d.armLevel * REACH_PER_LEVEL;
/** Quem já foi estrangulado escorrega: até quando (relógio da cena) */
const wary = new WeakMap<Enemy, number>();
const slippery = (e: Enemy) => (wary.get(e) ?? 0) > e.scene.time.now;

export function* tentacle(d: Duelist): Script {
  do {
    const prey = seek(d, reachOf(d), { props: true });
    if (prey instanceof Enemy && prey.weight === 'light') return yield* swirl(d, prey);
    if (prey instanceof Enemy && prey.weight !== 'boss' && !slippery(prey)) return yield* strangle(d, prey);
    const roof = prey ? null : roofAbove(d);
    if (roof) return yield* hang(d, roof);
    yield* lash(d, prey);
    yield 70;
  } while (d.grasping && !d.starving);
}

/** Tem em quem ou em que se agarrar? (a mira avisa) */
export const graspable = (d: Duelist) => !!seek(d, reachOf(d), { props: true }) || !!roofAbove(d);

// ---------- os leves ----------
/** Segura e gira na mira; soltar o botão arremessa */
function* swirl(d: Duelist, prey: Enemy): Script {
  const { rig, player } = d;
  d.tire(HUNGER.tentacle);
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
      player.emit('deed', 'grab');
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

// ---------- os pesados ----------
/** Enrosca-se no corpo e aperta: ele não sai do lugar, a lâmina segue livre e, no fim, ele fica aberto */
function* strangle(d: Duelist, prey: Enemy): Script {
  const { player, fx, combat } = d;
  const { damage, every, ms, daze, slack, again } = TENTACLE.coil;
  const leash = reachOf(d) + slack;
  const { body } = prey;
  d.tire(HUNGER.tentacle);
  yield* cast(
    d,
    () => body.center,
    TENTACLE.speed,
    function* (hold) {
      if (!prey.alive) return;
      const grip = coils(fx, () => body, d.armLevel);
      let [t, tick] = [0, every * 0.8];
      const squeeze = (share: number, deep: boolean) => {
        grip.squeeze = 1;
        play('flesh.squeeze', body.center, { pitch: 0.9 + (t / ms) * 0.22 });
        const blow = { weapon: 'tentacle' as const, dx: 0, dy: -1, kx: 0, ky: 0, crush: true };
        d.strike(prey, { ...blow, damage: d.power(damage * share, d.armLevel), deep });
      };
      wary.set(prey, prey.scene.time.now + ms + again);
      prey.stagger(every + 260);
      play('flesh.grab', body.center);
      player.emit('deed', 'grab');
      try {
        yield* during(ms, (_k, dt) => {
          t += dt;
          grip.wound = Math.min(1, t / 240);
          grip.squeeze = Math.max(0, grip.squeeze - dt / 200);
          const side = Math.sign(player.x - body.center.x) || 1;
          hold({ x: body.center.x + side * body.halfWidth, y: body.center.y - 2 });
          if ((tick -= dt) <= 0) {
            tick += every;
            prey.stagger(every + 260);
            squeeze(1, false);
            d.shake(50, 0.0022);
          }
          return d.grasping && prey.alive && gapTo(d, prey) < leash && combat.clearLine(d.chest.x, d.chest.y, body.center.x, body.center.y);
        });
        if (t < ms - 20 || !prey.alive) return;
        // Até o fim: algo dentro dele cede
        play('break.bone', body.center);
        squeeze(1.6, true);
        d.weigh(true);
        if (prey.alive) prey.daze(daze);
      } finally {
        grip.gone = true;
      }
    },
  );
}

// ---------- em linha ----------
/** Chicotada: tudo o que estiver na linha leva, a ponta estala mais forte, e os tiros no caminho se desfazem */
function* lash(d: Duelist, goal: Target | null): Script {
  const { rig, player, fx, combat } = d;
  const { damage, crack, tip, windup, out, back, wide, push } = TENTACLE.lash;
  const from = rig.limb;
  const tilt = goal ? d.limbAngle(goal.body.center) : d.tilt;
  const dir = d.toward(tilt);
  const angle = Math.atan2(dir.y, dir.x);
  const point = () => (rig.limb = Math.atan2(dir.y, dir.x * d.side) / RAD);
  d.tire(HUNGER.lash);
  rig.fore = true;
  rig.shape = 1;
  if (planted(d)) d.limbPose = DUEL_POSE.raise;
  let long = reachOf(d);
  const whip = lashing(fx, () => rig.fist(player), dir, long, d.armLevel);
  try {
    yield* during(windup, (k) => {
      whip.grown = smooth(k);
      rig.limb = from + nearest(from, tilt - 58) * smooth(k);
    });
    point();
    play('flesh.lash', player);
    if (planted(d)) d.limbPose = DUEL_POSE.pull;
    const base = rig.fist(player);
    const end = combat.trace(base.x, base.y, angle, long, player, true);
    const wall = end.wall;
    const span = Math.hypot(end.x - base.x, end.y - base.y);
    const full = long;
    long = span;
    const struck = new Set<Hittable>();
    let landed = false;
    yield* during(out, (k) => {
      point();
      whip.at = k ** 1.5 * (span / full);
      const at = rig.fist(player);
      const front = k ** 1.5 * span;
      for (const t of d.hittable) {
        if (struck.has(t)) continue;
        const along = alongLine(t.body, at, dir, front, wide);
        if (along === null) continue;
        struck.add(t);
        const snap = along > span - tip;
        if ('prop' in t && t.prop) player.emit('deed', 'pull');
        d.strike(t, {
          weapon: 'tentacle',
          damage: d.power(damage * (snap ? crack : 1), d.armLevel),
          dx: dir.x,
          dy: dir.y - 0.25,
          kx: dir.x * push * (snap ? 1.8 : 1),
          ky: snap ? -90 : -20,
          deep: snap,
          slice: angle + Math.PI / 2,
        });
        if (!landed || snap) d.weigh(snap);
        landed = true;
      }
      for (const m of combat.missiles.getChildren() as Missile[]) {
        if (!m.active || m.owner?.team !== 'monster') continue;
        const [ox, oy] = [m.x - at.x, m.y - at.y];
        const along = ox * dir.x + oy * dir.y;
        if (along < 0 || along > front || Math.abs(ox * dir.y - oy * dir.x) > wide + 8) continue;
        fx.spark(m.x, m.y, 'hex');
        m.kill();
      }
    });
    const at = rig.fist(player);
    const [x, y] = [at.x + dir.x * span, at.y + dir.y * span];
    play('flesh.crack', { x, y });
    shockRing(fx, x, y, 20, 'hex', 160, 5);
    fx.sparks(x, y, 'hex', 10, { angle, spread: 1.1, speed: [80, 260] });
    if (wall) fx.chips(x, y, STONE, 5, { angle: angle + Math.PI, spread: 1.1, speed: [60, 200] });
    d.shake(60, 0.003);
    yield 30;
    const reached = whip.at;
    yield* during(back, (k) => {
      point();
      whip.at = reached * (1 - 0.8 * smooth(k));
      whip.grown = 1 - 0.92 * smooth(k);
    });
  } finally {
    whip.gone = true;
    d.limbPose = null;
  }
}
/** A que distância da mão a linha encontra este corpo (null: não encontra) */
function alongLine(b: Hittable['body'], { x, y }: Spot, dir: Spot, long: number, wide: number) {
  for (let s = 6; s <= long; s += 5) {
    const [px, py] = [x + dir.x * s, y + dir.y * s];
    if (px > b.left - wide && px < b.right + wide && py > b.top - wide && py < b.bottom + wide) return s;
  }
  return null;
}

// ---------- no teto ----------
/** No ar, mirando para cima: a rocha ou a viga em que ele se prenderia */
function roofAbove(d: Duelist): Spot | null {
  const { player, rig, combat } = d;
  const { from, least } = TENTACLE.hang;
  if (player.onGround || player.inWater || d.tilt > -from) return null;
  const { x, y } = rig.farShoulder(player);
  const [ux, uy] = [Math.cos(player.aim), Math.sin(player.aim)];
  for (let s = 16; s < reachOf(d); s += 4) if (combat.solid(x + ux * s, y + uy * s, true)) return s > least ? { x: x + ux * s, y: y + uy * s } : null;
  return null;
}
/** Pendurado: A e D embalam, S solta mais corda, o pulo salta e soltar o botão o deixa ir no embalo */
function* hang(d: Duelist, roof: Spot): Script {
  const { player, fx } = d;
  const { body } = player;
  const { least, tug, push, top, hop } = TENTACLE.hang;
  d.tire(HUNGER.grab);
  yield* cast(
    d,
    () => roof,
    TENTACLE.speed,
    function* (hold) {
      if (player.onGround || !d.steer('limb', true)) return;
      play('flesh.grab', roof);
      fx.chips(roof.x, roof.y + 2, STONE, 4, { angle: Math.PI / 2, spread: 0.8, speed: [30, 110] });
      let rope = Math.max(least, Math.hypot(d.chest.x - roof.x, d.chest.y - roof.y) * tug);
      let [leap, landed] = [false, 0];
      d.clinging = true;
      try {
        yield* during(Infinity, (_k, dt) => {
          const { moveX, down, jumpPressed } = d.input;
          const [dx, dy] = [d.chest.x - roof.x, d.chest.y - roof.y];
          const long = Math.hypot(dx, dy) || 1;
          const [nx, ny] = [dx / long, dy / long];
          let { x: vx, y: vy } = body.velocity;
          // O embalo corre ao longo do arco
          vx += (ny * moveX * push * dt) / 1000;
          vy -= (nx * moveX * push * dt) / 1000;
          if (down) rope = Math.min(reachOf(d), rope + (150 * dt) / 1000);
          // Esticada, a corda não deixa ir mais longe, e o traz de volta se já foi
          const away = vx * nx + vy * ny;
          const most = -(long - rope) * 9;
          if (long > rope && away > most) {
            vx += nx * (most - away);
            vy += ny * (most - away);
          }
          const fast = Math.max(1, Math.hypot(vx, vy) / top);
          body.setVelocity(vx / fast, vy / fast);
          hold(roof);
          d.tire((HUNGER.hangPerSec * dt) / 1000);
          leap = jumpPressed;
          landed = player.onGround ? landed + dt : 0;
          return !leap && d.grasping && !d.starving && landed < 140 && !player.inWater;
        });
      } finally {
        d.clinging = false;
        d.letGo('limb');
      }
      const { x: vx, y: vy } = body.velocity;
      if (leap) player.leap(vx, clamp(hop - vy, hop, top));
      else if (!player.onGround) player.shove(vx, vy);
    },
  );
}
