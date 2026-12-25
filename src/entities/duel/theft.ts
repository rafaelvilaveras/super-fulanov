import Phaser from 'phaser';
import { DUEL_POSE } from '../../art/anims';
import { weaponTexture } from '../../art/sprites';
import type { Target } from '../../combat/types';
import { HUNGER, REACH_PER_LEVEL, THEFT } from '../../data/arm';
import { MONSTER_ATTACKS, type MonsterKind } from '../../data/monsters';
import { play } from '../../systems/Audio';
import { shockRing } from '../../systems/Blasts';
import { pixelColor } from '../../systems/PixelFx';
import { during, type Script } from '../../systems/Script';
import { Enemy } from '../enemies/Enemy';
import type { Missile } from '../Missile';
import type { Duelist, Hittable } from './Duelist';
import { ahead, seek } from './grapple';
import { inArc, nearest, planted } from './swing';
import { chain } from './sinews';
import { bolt, jaws, RAD, slash, smooth, spurt, streak, wavefront } from './trails';

// O que a Bocarra cospe: o golpe do último monstro engolido (nomes e dicas em data/arm.ts: STOLEN; números: THEFT).

const { Clamp: clamp, FloatBetween: between } = Phaser.Math;

/** Ergue ou aponta o braço para um ângulo em `ms` */
function* point({ rig }: Duelist, deg: number, ms: number): Script {
  const from = rig.limb;
  yield* during(ms, (k) => void (rig.limb = from + nearest(from, deg) * smooth(k)));
}
const mine = (d: Duelist, damage: number) => d.power(damage, d.armLevel);
const long = (d: Duelist, reach: number) => reach + (d.armLevel * REACH_PER_LEVEL) / 2;

/** Afogado: a bola de ferro na corrente varre tudo à frente */
const IRON_R = 10;
const IRON = [0x0e0f14, 0x2c3038, 0x565e6c, 0xaab4c2].map((c) => pixelColor(c));
function* ball(d: Duelist): Script {
  const { rig, player, fx, combat } = d;
  const { damage, push } = THEFT.ball;
  const reach = long(d, THEFT.ball.reach);
  const tilt = d.tilt * 0.5;
  // Com os pés no chão, a bola para nele
  const floor = player.onGround ? Math.asin(clamp((player.y - IRON_R - rig.farShoulder(player).y) / (reach - 9), -1, 1)) / RAD : 90;
  const [from, to] = [-150 + tilt, Math.min(74 + tilt, floor)];
  const at = rig.fist(player);
  const swing = (deg: number, r: number) => {
    const s = rig.farShoulder(player);
    const u = d.toward(deg);
    rig.limb = deg;
    Object.assign(at, { x: s.x + u.x * r, y: s.y + u.y * r });
  };
  const links = chain(fx, () => [rig.fist(player), at]);
  const erase = fx.pixels.paint('matter', Infinity, (pen) => {
    const [cx, cy] = [Math.round(at.x), Math.round(at.y)];
    for (let y = -IRON_R; y <= IRON_R; y++)
      for (let x = -IRON_R; x <= IRON_R; x++) {
        const r = Math.hypot(x, y);
        if (r <= IRON_R) pen.color(cx + x, cy + y, IRON[r > IRON_R - 1.4 ? 0 : x + y < -8 ? 3 : x + y < -1 ? 2 : 1]);
      }
  });
  let trail: ReturnType<typeof slash> | null = null;
  try {
    yield* during(170, (k) => swing(-60 + (from + 60) * smooth(k), 26 + 26 * k));
    play('flesh.whirl', player);
    d.whoosh('heavy', { pitch: 0.8 });
    trail = slash(fx, rig.farPivot(player), Math.round(reach), from, to, 'edge', 0.3);
    const struck = new Set<Hittable>();
    const { x: x0 } = player;
    yield* during(270, (k) => {
      const q = smooth(k);
      const deg = from + (to - from) * q;
      trail!.at = q;
      swing(deg, reach - 9);
      for (const t of d.hittable) {
        if (struck.has(t) || inArc(d, t, rig.farShoulder(player), from, deg, reach) === null) continue;
        struck.add(t);
        const side = Math.sign(t.body.center.x - x0) || d.side;
        d.strike(t, {
          weapon: 'maw',
          damage: mine(d, damage),
          dx: side,
          dy: -0.3,
          kx: side * push,
          ky: -140,
          crush: true,
          deep: true,
          slice: deg * RAD,
        });
        d.weigh(true);
      }
    });
    if (combat.solid(at.x, at.y + 12, true)) {
      play('slam.1', at);
      fx.dust(at.x, at.y + 8, 10);
      d.shake(120, 0.006);
    }
    yield* during(150, (k) => swing(to, (reach - 9) * (1 - k * 0.7)));
  } finally {
    erase();
    links.gone = true;
    if (trail) trail.over = true;
  }
}

/** Caranguejo-sino: a badalada deixa abertos os que estão em volta */
function* toll(d: Duelist): Script {
  const { fx } = d;
  const { damage, daze } = THEFT.toll;
  const r = long(d, THEFT.toll.r);
  yield* point(d, -88, 130);
  const { x, y } = d.chest;
  play('hit.bronze', null, { vol: 1.8, pitch: 0.6 });
  play('toll', null, { vol: 0.7 });
  shockRing(fx, x, y, r, 'gold', 380, 16);
  fx.ripple(x, y, r, 'gold', 620);
  d.light(x, y, r, 300, 'gold');
  d.shake(160, 0.005);
  d.around(x, y, r, (t, away) => {
    const died = d.strike(t, { weapon: 'maw', damage: mine(d, damage), dx: away, dy: -0.4, kx: away * 120, ky: -40, crush: true });
    if (!died && t instanceof Enemy && t.weight !== 'boss') t.daze(daze);
  });
  yield 240;
}

/** Água-viva: o choque salta de um para o outro */
function* shock(d: Duelist): Script {
  const { rig, player, combat, fx } = d;
  const { damage, jump, targets, daze } = THEFT.shock;
  const reach = long(d, THEFT.shock.reach);
  let prey: Target | null = seek(d, reach, { cone: 0.6 }) ?? ahead(d, 70);
  yield* point(d, prey ? d.limbAngle(prey.body.center) : d.tilt, 90);
  let from = { ...rig.fist(player) };
  play('discharge', player, { pitch: 1.2 });
  d.light(from.x, from.y, 60, 200, 'arc');
  if (!prey) {
    // Sem ninguém por perto, o choque estala no primeiro objeto da mira
    const u = d.toward(d.tilt);
    const thing = combat.clutter?.along(from.x, from.y, from.x + u.x * reach, from.y + u.y * reach)[0];
    if (thing) {
      bolt(fx, from, thing.body.center, 'arc', 300);
      d.strike(thing, { weapon: 'maw', damage: mine(d, damage), dx: u.x, dy: u.y - 0.4, kx: 0, ky: 0 });
    } else fx.discharge(from.x, from.y, 26, 'arc');
  }
  const struck = new Set<Target>();
  while (prey && struck.size < targets) {
    struck.add(prey);
    const { x, y } = prey.body.center;
    bolt(fx, from, { x, y }, 'arc', 340);
    bolt(fx, from, { x, y }, 'arc', 240);
    fx.sparks(x, y, 'arc', 12, { speed: [80, 260] });
    d.light(x, y, 45, 180, 'arc');
    d.strike(prey, { weapon: 'maw', damage: mine(d, damage), dx: Math.sign(x - from.x), dy: -0.5, kx: 0, ky: -20 });
    if (prey instanceof Enemy) prey.stagger(daze);
    from = { x, y };
    let least = jump;
    prey = null;
    for (const t of combat.foes(player)) {
      const c = t.body.center;
      const dist = Math.hypot(c.x - x, c.y - y);
      if (struck.has(t) || t.prop || dist >= least || !combat.clearLine(x, y, c.x, c.y)) continue;
      [prey, least] = [t, dist];
    }
  }
  if (struck.size) d.weigh(true);
  yield 260;
}

/** Enguia: um bote que atravessa quem estiver no caminho */
function* lunge(d: Duelist): Script {
  const { rig, player, combat, fx, side } = d;
  const { body } = player;
  const { damage, distance, ms } = THEFT.bolt;
  if (!d.steer('limb', true)) return;
  d.protect(ms + 140);
  rig.limb = 0;
  d.limbPose = DUEL_POSE.cut;
  play('discharge', player, { pitch: 1.4 });
  play('dash', player);
  const tail = streak(fx, () => d.chest, 'arc', 9, 220);
  const struck = new Set<Target>();
  try {
    yield* during(ms, () => {
      body.setVelocityX((side * distance * 1000) / ms);
      fx.sparks(player.x, d.chest.y + between(-18, 18), 'arc', 2, { speed: [20, 140] });
      for (const t of combat.foes(player)) {
        const b = t.body;
        if (struck.has(t) || b.left > body.right + 22 || b.right < body.left - 22 || b.top > body.bottom || b.bottom < body.top) continue;
        struck.add(t);
        bolt(fx, d.chest, b.center, 'arc', 300);
        d.strike(t, { weapon: 'maw', damage: mine(d, damage), dx: side, dy: -0.5, kx: side * 160, ky: -120, deep: true });
        d.weigh(true);
      }
      return !(side > 0 ? body.blocked.right : body.blocked.left);
    });
  } finally {
    tail.gone = true;
    body.setVelocityX(side * 200);
  }
  yield 90;
}

/** Craca: um leque de espinhos que voa longe */
function* spines(d: Duelist): Script {
  const { rig, player, combat, fx } = d;
  const { damage, count, spread } = THEFT.spines;
  yield* point(d, d.tilt, 90);
  const at = rig.fist(player);
  const def = { ...MONSTER_ATTACKS.spine, damage: Math.round(mine(d, damage)) };
  play('beast.barnacle.attack', player);
  for (let i = 0; i < count; i++) combat.launch(player, def, at.x, at.y, player.aim + (i / (count - 1) - 0.5) * spread, (def.speed ?? 420) * 1.35);
  spurt(fx, at.x, at.y, 8, player.aim, 0.6);
  player.body.velocity.x -= d.side * 90;
  yield 260;
}

/** Carpideira: o grito joga todos para longe e desfaz os tiros */
function* scream(d: Duelist): Script {
  const { player, combat, fx } = d;
  const { damage, push } = THEFT.scream;
  const reach = long(d, THEFT.scream.reach);
  yield* point(d, d.tilt, 110);
  const { x, y } = d.chest;
  const u = d.toward(d.tilt);
  const angle = Math.atan2(u.y, u.x);
  const inCone = (px: number, py: number, slack = 0) => {
    const along = (px - x) * u.x + (py - y) * u.y;
    return along > -12 && along < reach + slack && Math.abs((px - x) * u.y - (py - y) * u.x) < 22 + along * 0.5 + slack;
  };
  play('beast.banshee.attack', player);
  d.shake(220, 0.006);
  fx.pixels.paint('glow', 460, (pen, k) => {
    for (const lag of [0, 0.16, 0.32, 0.48]) {
      if (k <= lag) continue;
      const far = reach * (k - lag);
      wavefront(pen, x + u.x * (26 + far), y + u.y * (26 + far), angle, 14 + far * 0.42, 'steel', (1 - k) * 1.15, 5);
    }
  });
  for (const t of d.hittable) {
    const { center, halfWidth } = t.body;
    if (!inCone(center.x, center.y, halfWidth) || !combat.clearLine(x, y, center.x, center.y)) continue;
    const died = d.strike(t, { weapon: 'maw', damage: mine(d, damage), dx: u.x, dy: u.y - 0.2, kx: u.x * 400, ky: u.y * 400 - 60 });
    if (!died && t instanceof Enemy) d.toss(t, u.x * push * 0.55, u.y * push * 0.4 - 190);
  }
  for (const m of combat.missiles.getChildren() as Missile[]) {
    if (!m.active || m.owner?.team !== 'monster' || !inCone(m.x, m.y, 20)) continue;
    fx.spark(m.x, m.y, 'steel');
    m.kill();
  }
  yield 280;
}

/** Pescador: uma mordida enorme */
function* jaw(d: Duelist): Script {
  const { rig, player, fx } = d;
  const reach = long(d, THEFT.jaw.reach);
  const tilt = d.tilt * 0.7;
  const u = d.toward(tilt);
  const old = rig.mouth;
  rig.mouth = weaponTexture('maw', d.armLevel);
  rig.shape = 2;
  if (planted(d)) d.limbPose = DUEL_POSE.pull;
  try {
    play('beast.angler.attack', player);
    yield* point(d, tilt - 20, 190);
    const { x, y } = rig.farShoulder(player);
    const at = { x: x + u.x * reach * 0.58, y: y + u.y * reach * 0.58 };
    rig.limb = tilt;
    rig.shape = 0;
    play('flesh.bite', player, { pitch: 0.7, vol: 1.3 });
    jaws(fx, at.x, at.y, 40, 'blood');
    let landed = false;
    d.around(at.x, at.y, reach * 0.5, (t) => {
      landed = true;
      spurt(fx, t.body.center.x, t.body.center.y, 20);
      d.strike(t, {
        weapon: 'maw',
        damage: mine(d, THEFT.jaw.damage),
        dx: -u.x * 0.4,
        dy: -1,
        kx: 0,
        ky: -60,
        crush: true,
        deep: true,
        slice: tilt * RAD,
      });
    });
    if (landed) d.weigh(true);
    else d.shake(90, 0.004);
    yield 260;
  } finally {
    rig.mouth = old;
  }
}

const POWERS: Partial<Record<MonsterKind, (d: Duelist) => Script>> = {
  drowned: ball,
  crab: toll,
  jelly: shock,
  eel: lunge,
  barnacle: spines,
  banshee: scream,
  angler: jaw,
};

/** Até onde cada golpe roubado chega (px) */
const RANGES: Partial<Record<MonsterKind, number>> = {
  drowned: THEFT.ball.reach,
  crab: THEFT.toll.r,
  jelly: THEFT.shock.reach,
  eel: THEFT.bolt.distance,
  barnacle: 320,
  banshee: THEFT.scream.reach,
  angler: THEFT.jaw.reach,
};
/** O golpe de `kind` pegaria alguém agora? */
export const targeted = (d: Duelist, kind: MonsterKind) => !!seek(d, long(d, RANGES[kind] ?? 0), { cone: 0.6 }) || !!ahead(d, 70);

/** Cospe uma vez o golpe guardado */
export function* steal(d: Duelist): Script {
  const { kind, left } = d.stolen!;
  d.stolen = left > 1 ? { kind, left: left - 1 } : null;
  d.tire(HUNGER.stolen);
  d.rig.fore = true;
  d.rig.shape = 2;
  play('flesh.spit', d.player, { vol: 0.7, pitch: 1.1 });
  yield* POWERS[kind]!(d);
}
