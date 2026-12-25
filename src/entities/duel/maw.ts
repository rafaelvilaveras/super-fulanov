import Phaser from 'phaser';
import { DUEL_POSE } from '../../art/anims';
import { closestPoint } from '../../combat/Combat';
import type { Target } from '../../combat/types';
import { HUNGER, MAW, REACH_PER_LEVEL } from '../../data/arm';
import { hold, play } from '../../systems/Audio';
import type { Fx } from '../../systems/Fx';
import { pixelColor } from '../../systems/PixelFx';
import { during, type Script } from '../../systems/Script';
import { Enemy } from '../enemies/Enemy';
import type { Missile } from '../Missile';
import { devour } from './devour';
import type { Duelist } from './Duelist';
import { ahead, seek } from './grapple';
import { nearest, planted } from './swing';
import { steal, targeted } from './theft';
import { jaws, RAD, smooth, spurt, type Spot } from './trails';

// A Bocarra: vazia, suga quem é leve e os tiros, e mói os objetos do chão; cheia, cospe o golpe de quem engoliu, ou os ossos.

const { FloatBetween: between, Angle } = Phaser.Math;

/** Da mão ao meio da boca, e a que distância dela alguém já está entre os dentes (px) */
const LIPS = 9;
const BITE = 24;
/** Quem está no vento só escapa dele com esta folga a mais (graus) */
const HOLD_ON = 18;
/** O vento aciona uma alavanca depois deste tempo (ms) */
const TUG_MS = 260;

const suckRange = (d: Duelist) => MAW.suck.range + d.armLevel * REACH_PER_LEVEL;
/** Ferido ou aberto, e não é chefe: desce inteiro */
const edible = (t: Target | null | undefined): t is Enemy =>
  t instanceof Enemy && t.weight !== 'boss' && (t.exposed || t.hp <= t.maxHp * MAW.swallow);
const inFront = (d: Duelist) => ahead(d, MAW.reach + d.armLevel * 4);

export function* maw(d: Duelist): Script {
  const prey = inFront(d);
  if (edible(prey)) yield* devour(d, prey);
  else if (d.stolen) yield* steal(d);
  else if (d.bones) yield* spit(d);
  else yield* inhale(d);
}

/** O que ela faria agora pegaria alguém? (a mira avisa) */
export function mouthful(d: Duelist) {
  if (inFront(d)) return true;
  if (d.stolen) return targeted(d, d.stolen.kind);
  return !!seek(d, d.bones ? MAW.spit.range : suckRange(d));
}

// ---------- vazia ----------
/** Suga enquanto o botão estiver apertado: quem chega à boca é mordido, e o ferido desce inteiro */
function* inhale(d: Duelist): Script {
  const { rig, player, fx, combat } = d;
  const { spread, pull, every } = MAW.suck;
  const range = suckRange(d);
  const caught = new Set<Enemy>();
  let [t, bite, shut, crumbs] = [0, 140, 0, 0];
  let meal: Enemy | null = null;
  const u = { ...d.toward(rig.limb) };
  const mouth = { ...rig.fist(player) };
  const wind = gale(fx, mouth, u, range, spread);
  /** Quanto (px) falta para `at` chegar à boca, se estiver no vento (null: não está) */
  const inWind = (at: Spot, size: number, slack: number) => {
    const [dx, dy] = [at.x - mouth.x, at.y - mouth.y];
    const dist = Math.hypot(dx, dy);
    const off = Math.abs(Angle.Wrap(Math.atan2(dy, dx) - Math.atan2(u.y, u.x)));
    if (dist > range + size || (dist > BITE && off > (spread + slack) * RAD + Math.atan2(size, Math.max(12, dist)))) return null;
    return combat.clearLine(player.body.center.x, player.body.center.y, at.x, at.y) ? dist : null;
  };
  rig.fore = true;
  play('flesh.out', player);
  try {
    yield* during(Infinity, (_k, dt) => {
      t += dt;
      bite -= dt;
      shut -= dt;
      crumbs -= dt;
      d.limbPose = planted(d) ? DUEL_POSE.pull : null;
      rig.limb += nearest(rig.limb, d.tilt) * (1 - Math.exp(-dt / 55));
      rig.shape = shut > 0 ? 0 : t < 80 ? 1 : 2;
      Object.assign(u, d.toward(rig.limb));
      const fist = rig.fist(player);
      Object.assign(mouth, { x: fist.x + u.x * LIPS, y: fist.y + u.y * LIPS });
      wind.force = Math.min(1, t / 200);
      hold('bocarra', 'flesh.suck', mouth, { rise: 0.15, fall: 0.14 });
      d.tire((HUNGER.suckPerSec * dt) / 1000);

      for (const e of combat.foes(player)) {
        if (e.prop && t > TUG_MS && inWind(e.body.center, 12, 0) !== null) {
          player.emit('deed', 'pull');
          d.strike(e, { weapon: 'maw', damage: 1, dx: -u.x, dy: -u.y, kx: 0, ky: 0 });
        }
        if (!(e instanceof Enemy) || e.weight !== 'light' || (e.puppet && !caught.has(e))) continue;
        const { center, halfWidth, halfHeight } = e.body;
        const dist = inWind(center, Math.min(halfWidth, halfHeight), caught.has(e) ? HOLD_ON : 0);
        if (dist === null) {
          if (caught.delete(e)) e.puppet?.end(350);
          continue;
        }
        caught.add(e);
        const doll = e.puppet ?? d.seize(e);
        const near = 1 - Math.min(1, dist / range);
        const lean = d.side * near * 1.1;
        const stop = LIPS + halfWidth;
        if (dist < stop + 4) doll.carry(mouth.x + u.x * stop, mouth.y + u.y * stop, dt, lean);
        else {
          const v = pull[1] + (pull[0] - pull[1]) * near;
          doll.drag(((mouth.x - center.x) / dist) * v, ((mouth.y - center.y) / dist) * v, lean);
        }
      }
      for (const m of combat.missiles.getChildren() as Missile[]) {
        if (!m.active || m.owner?.team !== 'monster') continue;
        const dist = inWind(m, 10, HOLD_ON);
        if (dist === null) continue;
        if (dist < BITE) {
          fx.spark(m.x, m.y, 'steel');
          play('flesh.gulp', m, { pitch: 1.25, vol: 0.7 });
          m.kill();
          d.bones = Math.min(MAW.maxBones, d.bones + 1);
          continue;
        }
        const v = m.body.velocity;
        const speed = Math.max(340, Math.hypot(v.x, v.y));
        const turn = 1 - Math.exp(-dt / 60);
        m.body.setVelocity(v.x + (((mouth.x - m.x) / dist) * speed - v.x) * turn, v.y + (((mouth.y - m.y) / dist) * speed - v.y) * turn);
      }
      if (crumbs <= 0) {
        crumbs = 170;
        combat.clutter?.blast(mouth.x + u.x * 12, mouth.y + u.y * 12, 22, d.power(MAW.damage, d.armLevel), 120);
      }

      const teeth = [...caught].find((e) => e.alive && gap(e, mouth) < BITE) ?? inFront(d);
      if (teeth && caught.has(teeth as Enemy)) player.emit('deed', 'grab');
      if (teeth && edible(teeth)) {
        meal = teeth;
        return false;
      }
      if (teeth && bite <= 0) {
        [bite, shut] = [every, 90];
        chomp(d, teeth, mouth);
      }
      return d.grasping && !d.starving;
    });
  } finally {
    wind.gone = true;
    rig.shape = 0;
    for (const e of caught) if (e !== meal) e.puppet?.end(350);
  }
  if (meal) yield* devour(d, meal);
}
const gap = ({ body }: Target, { x, y }: Spot) => {
  const near = closestPoint(body, x, y);
  return Math.hypot(near.x - x, near.y - y);
};
function chomp(d: Duelist, prey: Target, mouth: Spot) {
  const { x, y } = closestPoint(prey.body, mouth.x, mouth.y);
  d.tire(HUNGER.bite);
  play('flesh.bite', mouth);
  jaws(d.fx, x, y, 13, 'blood');
  spurt(d.fx, x, y, 12);
  d.strike(prey, { weapon: 'maw', damage: d.power(MAW.damage, d.armLevel), dx: -d.side * 0.4, dy: -1, kx: 0, ky: -30 });
  d.weigh(true);
}

/** O vento para dentro da boca: ondas que se fecham nela e riscos de poeira */
function gale(fx: Fx, mouth: Spot, dir: Spot, range: number, spread: number) {
  const wind = { force: 0, gone: false };
  const half = spread * RAD;
  let last = 0;
  const stop = fx.pixels.paint('glow', Infinity, (pen, _k, ms) => {
    if (wind.gone) return stop();
    const angle = Math.atan2(dir.y, dir.x);
    for (let i = 0; i < 4; i++) {
      const q = (ms / 520 + i / 4) % 1;
      const r = 12 + range * (1 - q);
      const open = half * (0.5 + 0.5 * (1 - q));
      for (let a = -open; a <= open; a += 1 / r) {
        const v = Math.sin(q * Math.PI) * 0.42 * wind.force * (1 - 0.7 * (a / open) ** 2);
        const [px, py] = [mouth.x + Math.cos(angle + a) * r, mouth.y + Math.sin(angle + a) * r];
        pen.dot(px, py, v, 'steel');
        pen.dot(px + dir.x, py + dir.y, v * 0.6, 'steel');
      }
    }
    for (; last < ms; last += 16) {
      const a = angle + between(-half, half);
      const r = range * between(0.45, 1);
      const v = between(420, 640);
      fx.pixels.mote({
        kind: 'spark',
        heat: 'steel',
        force: 0.55 * wind.force,
        x: mouth.x + Math.cos(a) * r,
        y: mouth.y + Math.sin(a) * r,
        vx: -Math.cos(a) * v,
        vy: -Math.sin(a) * v,
        life: (r / v) * 1000,
      });
    }
  });
  return wind;
}

// ---------- cheia de ossos ----------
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
