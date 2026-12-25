import Phaser from 'phaser';
import { DUEL_POSE } from '../../art/anims';
import type { Heat } from '../../art/heat';
import { BLADE_DIRS, dirIndex, gunFrame } from '../../art/rig';
import { closestPoint } from '../../combat/Combat';
import type { Target } from '../../combat/types';
import { DANCE, DISCUS, HOOK, JAVELIN, METEOR, PASS, QUAKE, RAIN, RAM, SPIN, WAVE, WHIRL, type Cut } from '../../data/blades';
import type { BladeId } from '../../data/weapons';
import { play } from '../../systems/Audio';
import { shockRing } from '../../systems/Blasts';
import { lightingOf } from '../../systems/Lighting';
import { during, FRAME, type Script } from '../../systems/Script';
import { Enemy } from '../enemies/Enemy';
import type { Puppet } from '../enemies/Puppet';
import type { Missile } from '../Missile';
import type { Duelist, Hittable } from './Duelist';
import { haul, seek } from './grapple';
import { cutHit, planted, raise, swing } from './swing';
import { chain } from './sinews';
import { crack, streak, wavefront, type Spot } from './trails';
import { cross, wake } from './wakes';

// O que cada lâmina solta depois de carregada: o golpe pronto (CHARGED) e, com a fúria cheia, o especial (FURIES).

const { FloatBetween: between } = Phaser.Math;

/** Onde a lâmina e a mão esperam enquanto o golpe carrega (graus) */
export const STANCES: Record<BladeId, [blade: number, hand: number]> = {
  greatsword: [-153, -92],
  twins: [160, 118],
  maul: [-158, -102],
  partisan: [-6, -140],
  scythe: [-165, -110],
  roundel: [-160, -120],
};
type Art = (d: Duelist) => Script;

// ---------- montante ----------
/** Giro: corta tudo em volta */
function* spin(d: Duelist): Script {
  const cut: Cut = { from: -170, to: 190, windup: 0, ms: SPIN.ms, hold: 200, damage: SPIN.damage, reach: SPIN.reach, push: 640, deep: true };
  d.whoosh('heavy');
  yield* swing(d, cut, 0, cutHit(d, cut), { pose: planted(d) ? DUEL_POSE.spin : null });
}

/** O corte solta uma onda que atravessa a fila */
function* wave(d: Duelist): Script {
  const cut: Cut = { from: -165, to: 60, windup: 0, ms: 160, hold: 280, damage: 60, reach: 70, push: 800, step: 200, deep: true };
  const { tilt, rage, combat, fx } = d;
  const { damage, speed, range, r } = WAVE;
  const dir = d.toward(tilt);
  const angle = Math.atan2(dir.y, dir.x);
  const at = { ...d.chest };
  const struck = new Set<Hittable>();
  const power = d.power(damage);
  let [wait, flown] = [90, 0];
  const erase = fx.pixels.paint('glow', Infinity, (pen) => {
    if (wait <= 0) wavefront(pen, at.x, at.y, angle, r, rage, Math.min(1, (range - flown) / 160));
  });
  d.fling((dt) => {
    if ((wait -= dt) > 0) {
      Object.assign(at, { x: d.chest.x + dir.x * 22, y: d.chest.y + dir.y * 22 });
      return true;
    }
    const step = (speed * dt) / 1000;
    flown += step;
    at.x += dir.x * step;
    at.y += dir.y * step;
    fx.sparks(at.x, at.y + between(-r, r) * 0.6, rage, 1, { angle: angle + Math.PI, spread: 0.6, speed: [10, 70] });
    if (Math.random() < dt / 90) d.light(at.x, at.y, 70, 160, rage);
    for (const t of d.hittable) {
      if (struck.has(t)) continue;
      const c = closestPoint(t.body, at.x, at.y);
      const [ox, oy] = [c.x - at.x, c.y - at.y];
      const along = ox * dir.x + oy * dir.y;
      if (along < -30 || along > 12 || Math.abs(ox * dir.y - oy * dir.x) > r) continue;
      struck.add(t);
      d.strike(t, {
        weapon: 'greatsword',
        damage: power,
        dx: dir.x,
        dy: dir.y - 0.2,
        kx: dir.x * 500,
        ky: -120,
        crush: true,
        deep: true,
        slice: angle,
        free: true,
      });
      d.weigh(true);
    }
    if (flown < range && !combat.solid(at.x, at.y)) return true;
    erase();
    fx.sparks(at.x, at.y, rage, 20, { angle: angle + Math.PI, spread: 1.2, speed: [80, 300] });
    return false;
  });
  d.whoosh('heavy', { pitch: 0.86 });
  yield* swing(d, cut, tilt, cutHit(d, cut, true), { heat: rage });
}

// ---------- degoladoras ----------
/** Atravessa quem estiver no caminho */
function* pass(d: Duelist): Script {
  const { rig, player, fx, side } = d;
  const { body } = player;
  if (!d.steer('hand', true)) return;
  d.committed = true;
  d.protect(PASS.ms + 120);
  d.pose = DUEL_POSE.cut;
  [rig.blade, rig.hand, rig.stretch] = [4, 0, 1];
  play('blade.pass');
  player.emit('blur', PASS.ms);
  const struck = new Set<Target>();
  yield* during(PASS.ms, () => {
    body.setVelocityX((side * PASS.distance * 1000) / PASS.ms);
    for (const t of d.combat.foes(player)) {
      const b = t.body;
      if (struck.has(t) || b.left > body.right + 24 || b.right < body.left - 24 || b.top > body.bottom || b.bottom < body.top) continue;
      struck.add(t);
      cross(fx, b.center.x, b.center.y, d.level === 2 ? 'fire' : d.heat);
      d.weigh(true);
      if (
        !d.strike(t, { weapon: 'twins', damage: d.power(PASS.damage), dx: side, dy: -0.4, kx: 0, ky: -40, deep: true, slice: -0.4 * side }) &&
        t instanceof Enemy
      )
        d.cutOpen(t, PASS.wounds);
    }
    return !(body.blocked.left && side < 0) && !(body.blocked.right && side > 0);
  });
  body.setVelocityX(side * 200);
  yield 170;
}

/** Dança: dez cortes para todo lado sem parar de andar */
function* dance(d: Duelist): Script {
  const { rig, player, fx, rage } = d;
  const every = DANCE.ms / DANCE.hits;
  d.protect(DANCE.ms + 200);
  d.pace = 1.2;
  rig.stretch = 1;
  for (let i = 0; i < DANCE.hits; i++) {
    const last = i === DANCE.hits - 1;
    const from = between(-180, 180);
    const to = from + (i % 2 ? 1 : -1) * between(190, 270);
    const r = 48 + (i % 3) * 12;
    const trail = (d.trail = wake(fx, 'twins', { pivot: rig.pivot(player), from, to, r, level: d.level, heat: i % 3 === 1 ? 'edge' : rage }));
    d.whoosh('twin', { pitch: 0.95 + i * 0.03 });
    let landed = false;
    d.around(d.chest.x, d.chest.y, DANCE.r, (t, away) => {
      landed = true;
      const died = d.strike(t, {
        weapon: 'twins',
        damage: d.power(last ? DANCE.damage * 3 : DANCE.damage),
        dx: away,
        dy: between(-1, 0.4),
        kx: last ? away * 700 : 0,
        ky: -30,
        deep: last,
        free: true,
      });
      if (!died && t instanceof Enemy) d.cutOpen(t, 1);
    });
    if (landed) d.weigh(last);
    yield* during(last ? every * 1.6 : every, (k) => {
      trail.at = k;
      rig.blade = from + (to - from) * k;
      rig.hand = rig.blade * 0.5;
    });
    trail.over = true;
  }
}

// ---------- malho ----------
/** Até onde o chão vai reto para este lado (px): a racha para na parede e na beirada */
function runway({ player, combat }: Duelist, side: number, far: number) {
  let s = 12;
  while (s < far && !combat.solid(player.x + side * (s + 6), player.y - 10) && combat.solid(player.x + side * s, player.y + 6, true)) s += 6;
  return s;
}
/** O chão racha para este lado e joga para cima quem estiver nele */
function rend(d: Duelist, side: number, far: number, damage: number, toss: number, heat: Heat, free = false) {
  const { player, fx } = d;
  const to = runway(d, side, far);
  if (to > QUAKE.from + 6) crack(fx, player.x, player.y, side, QUAKE.from, to, 220, heat);
  for (const t of d.hittable) {
    const b = t.body;
    const ahead = (b.center.x - player.x) * side;
    if (ahead < 0 || ahead - b.halfWidth > to || b.bottom < player.y - 44 || b.top > player.y + 10) continue;
    const died = d.strike(t, {
      weapon: 'maul',
      damage,
      dx: 0,
      dy: -1,
      kx: side * 80,
      ky: -toss,
      crush: true,
      deep: true,
      slice: Math.PI / 2 + side * 0.4,
      free,
    });
    if (!died && t instanceof Enemy) d.toss(t, side * between(20, 70), -toss * between(0.9, 1.08));
  }
}

/** Racha o chão à frente; do alto, cai e racha dos dois lados */
function* quake(d: Duelist): Script {
  const { player } = d;
  const { body } = player;
  const high = !player.onGround && !player.inWater;
  if (high && d.steer('hand', true)) {
    d.committed = true;
    d.pose = DUEL_POSE.high;
    yield* during(1500, () => {
      body.setVelocity(body.velocity.x * 0.94, Math.max(body.velocity.y, 560));
      return !player.onGround;
    });
    d.letGo('hand');
  }
  const cut: Cut = { from: -158, to: 42, windup: 0, ms: high ? 90 : 150, hold: 0, damage: 48, reach: 54, push: 300, deep: true };
  d.whoosh('heavy', { pitch: 0.9 });
  yield* swing(d, cut, 0, cutHit(d, cut));
  if (!player.onGround) return;
  play('quake');
  play('slam.2', player);
  d.weigh(true);
  d.shake(260, 0.011);
  for (const side of high ? [-1, 1] : [d.side]) rend(d, side, QUAKE.to * (high ? 0.7 : 1), d.power(QUAKE.damage), QUAKE.toss, d.heat);
  // Quebra as paredes rachadas por perto
  d.combat.emit('explode', player.x + d.side * 40, player.y - 24, QUAKE.wall);
  yield 260;
}

/** Salta e desaba: a sala inteira sente */
function* meteor(d: Duelist): Script {
  const { player, fx, rig, rage, combat } = d;
  const { body } = player;
  if (!d.steer('hand', true)) return;
  d.committed = true;
  d.protect(2600);
  d.pose = DUEL_POSE.high;
  [rig.blade, rig.hand, rig.stretch] = [-120, -96, 1];
  play('blade.pass', null, { pitch: 0.7 });
  fx.dust(player.x, player.y, 14);
  body.setVelocityY(-METEOR.rise);
  yield () => body.velocity.y > -60 || body.blocked.up;
  play('blade.plunge', null, { pitch: 0.8 });
  const tail = streak(fx, () => rig.tip(player), rage, 4, 170);
  yield* during(1800, () => {
    body.setVelocity(body.velocity.x * 0.9, METEOR.fall);
    return !player.onGround && !player.inWater;
  });
  tail.gone = true;
  const { x, y } = player;
  [rig.blade, rig.hand] = [40, 34];
  d.pose = DUEL_POSE.cleave;
  combat.show({ k: 'boom', x: Math.round(x), y: Math.round(y - 8), r: METEOR.r * 0.8, h: 'steel' });
  shockRing(fx, x, y - 10, METEOR.r, rage, 260, 20);
  d.light(x, y - 20, 150, 320, rage);
  play('slam.2', player);
  play('quake');
  combat.freeze(110);
  d.shake(420, 0.016);
  for (const side of [-1, 1]) rend(d, side, METEOR.r + 40, d.power(METEOR.damage), METEOR.toss, rage, true);
  // Quem estava no ar, ali em volta, também leva
  d.around(x, y - 40, METEOR.r, (t, away) => {
    if (t.body.bottom < y - 44)
      d.strike(t, {
        weapon: 'maul',
        damage: d.power(METEOR.damage * 0.6),
        dx: away,
        dy: -1,
        kx: away * 400,
        ky: -300,
        crush: true,
        deep: true,
        free: true,
      });
  });
  combat.emit('explode', x, y - 24, METEOR.r);
  yield 420;
}

// ---------- lâmina fora da mão ----------
/** Tira a lâmina da mão: a cópia dela voa por aí, um desenho por ângulo, até `back` */
function loosen(d: Duelist) {
  const { scene, side, player } = d;
  const key = d.rig.steel;
  const catchIt = d.part();
  const image = scene.add
    .image(0, 0, 'blades', gunFrame(key, 0))
    .setDepth(player.depth + 0.3)
    .setFlipX(side < 0);
  lightingOf(scene)?.shade?.(image);
  return {
    image,
    put: ({ x, y }: Spot, deg: number) => void image.setFrame(gunFrame(key, dirIndex(deg, BLADE_DIRS))).setPosition(Math.round(x), Math.round(y)),
    back() {
      image.destroy();
      catchIt();
      if (player.alive) play('blade.catch', player);
    },
  };
}
/** A lâmina solta leva os objetos por onde passa */
const shear = ({ combat }: Duelist, { x, y }: Spot, dir: Spot, damage: number) =>
  combat.clutter?.sweep({ x: x - 12, y: y - 12, right: x + 12, bottom: y + 12 }, dir.x, dir.y, damage);
/** Anda até `to`; devolve se chegou */
function toward(at: Spot, to: Spot, step: number) {
  const [dx, dy] = [to.x - at.x, to.y - at.y];
  const len = Math.hypot(dx, dy);
  if (len <= step + 4) return true;
  at.x += (dx / len) * step;
  at.y += (dy / len) * step;
  return false;
}

// ---------- partasana ----------
/** Arremessa: atravessa todo mundo, crava e volta para a mão */
function* javelin(d: Duelist): Script {
  const { rig, player, combat, fx, tilt } = d;
  const { damage, range, speed } = JAVELIN;
  const dir = d.toward(tilt);
  const long = rig.length;
  const power = d.power(damage);
  d.committed = true;
  if (planted(d)) d.pose = DUEL_POSE.guard;
  yield* raise(d, tilt, tilt - 24, 70);
  if (d.pose !== null) d.pose = DUEL_POSE.cut;
  [rig.stretch, rig.hand] = [1, tilt];
  play('blade.throw');
  const at = rig.palm(player);
  const spear = loosen(d);
  const tail = streak(fx, () => ({ x: at.x + dir.x * long * 0.6, y: at.y + dir.y * long * 0.6 }), d.heat, 2, 130);
  let struck = new Set<Hittable>();
  const pierceAll = (share: number) => {
    for (const t of d.hittable) {
      if (struck.has(t)) continue;
      const b = t.body;
      const on = [-8, long * 0.33, long * 0.66, long].some((s) => {
        const [x, y] = [at.x + dir.x * s, at.y + dir.y * s];
        return x > b.left - 5 && x < b.right + 5 && y > b.top - 5 && y < b.bottom + 5;
      });
      if (!on) continue;
      struck.add(t);
      d.strike(t, {
        weapon: 'partisan',
        damage: power * share,
        dx: dir.x,
        dy: dir.y,
        kx: dir.x * 420 * share,
        ky: -40,
        deep: share === 1,
        slice: Math.atan2(dir.y, dir.x) + 1.2,
      });
      d.weigh(share === 1);
    }
  };
  let [flown, stuck, home] = [0, 0, false];
  d.fling((dt) => {
    let step = (speed * dt) / 1000;
    if (home) {
      if (toward(at, rig.palm(player), step * 1.25)) {
        tail.gone = true;
        spear.back();
        return false;
      }
      pierceAll(0.5);
    } else if (stuck > 0) {
      stuck -= dt;
      if (stuck <= 0) [home, struck] = [true, new Set()];
    } else {
      flown += step;
      for (; step > 0 && !stuck; step -= 6) {
        const s = Math.min(6, step);
        at.x += dir.x * s;
        at.y += dir.y * s;
        if (combat.solid(at.x + dir.x * long, at.y + dir.y * long)) {
          stuck = 190;
          play('blade.stick', at);
          fx.spark(at.x + dir.x * long, at.y + dir.y * long, 'steel', dir.x, dir.y);
        }
        pierceAll(1);
      }
      if (!stuck && flown > range) stuck = 60;
    }
    spear.put(at, tilt);
    return true;
  });
  yield 170;
}

/** Joga a lança para o alto e o céu a devolve em nove */
function* rain(d: Duelist): Script {
  const { rig, player, side, fx } = d;
  const { count, spread } = RAIN;
  if (planted(d)) d.pose = DUEL_POSE.high;
  rig.stretch = 1;
  yield* raise(d, -86, -84, 110);
  play('blade.throw', null, { pitch: 1.15 });
  const at = rig.palm(player);
  const spear = loosen(d);
  const tail = streak(fx, () => at, d.rage, 3, 160);
  let left = 260 + count * 60 + 380;
  d.fling((dt) => {
    left -= dt;
    at.y -= (1300 * dt) / 1000;
    spear.image.setVisible(left > 260 + count * 60 + 160);
    if (!spear.image.visible) tail.gone = true;
    spear.put(at, -90);
    if (left > 0) return true;
    spear.back();
    return false;
  });
  const x0 = player.x;
  const y0 = player.y - 30;
  for (let i = 0; i < count; i++) falling(d, x0 + side * (24 + ((i * 4) % count) * (spread / count) + between(-8, 8)), y0, 200 + i * 60);
  yield 260;
}
/** Uma lança que cai do teto (ou do céu) em `x`, daqui a `wait` ms */
function falling(d: Duelist, x: number, y0: number, wait: number) {
  const { combat, player, fx, scene } = d;
  if (combat.solid(x, y0)) return;
  let top = y0;
  while (top > y0 - 250 && !combat.solid(x, top - 8)) top -= 8;
  const long = d.rig.length;
  const power = d.power(RAIN.damage);
  const image = scene.add
    .image(x, top, 'blades', gunFrame(d.rig.steel, dirIndex(90, BLADE_DIRS)))
    .setDepth(player.depth + 0.3)
    .setVisible(false);
  lightingOf(scene)?.shade?.(image);
  const at = { x, y: top };
  const struck = new Set<Hittable>();
  const { rage } = d;
  let tail: ReturnType<typeof streak> | null = null;
  let rest = 0;
  d.fling((dt) => {
    if ((wait -= dt) > 0) return true;
    if (rest) {
      rest -= dt;
      image.setVisible(rest > 160 || Math.floor(rest / 40) % 2 === 0);
      if (rest > 0) return true;
      image.destroy();
      return false;
    }
    tail ??= streak(fx, () => at, rage, 2, 110);
    for (let step = (1250 * dt) / 1000; step > 0 && !rest; step -= 8) {
      at.y += Math.min(8, step);
      for (const t of d.hittable) {
        const b = t.body;
        if (struck.has(t) || x < b.left - 7 || x > b.right + 7 || at.y + long < b.top || at.y > b.bottom) continue;
        struck.add(t);
        d.strike(t, { weapon: 'partisan', damage: power, dx: 0, dy: 1, kx: 0, ky: 160, deep: true, slice: Math.PI / 2, free: true });
        d.weigh(false);
      }
      if (combat.solid(x, at.y + long, true) || at.y > y0 + 420) rest = 460;
    }
    image.setPosition(Math.round(x), Math.round(at.y)).setVisible(true);
    if (!rest) return true;
    tail.gone = true;
    play('blade.stick', at);
    fx.dust(x, at.y + long, 4);
    d.shake(60, 0.004);
    return true;
  });
}

// ---------- ceifadeira ----------
/** Lança a foice na corrente: traz quem é leve; no pesado, quem vai é ele */
function* hook(d: Duelist): Script {
  const { rig, player, combat, fx, tilt } = d;
  const dir = d.toward(tilt);
  const range = HOOK.range + d.level * 20;
  d.committed = true;
  if (planted(d)) d.pose = DUEL_POSE.cut;
  [rig.stretch, rig.hand] = [1, tilt];
  play('blade.chain');
  const at = rig.palm(player);
  const sickle = loosen(d);
  const links = chain(fx, () => [rig.palm(player), at]);
  let turn = tilt;
  let prey: Target | undefined;
  try {
    for (let flown = 0; flown < range && !prey;) {
      const dt = yield FRAME;
      const step = (HOOK.speed * dt) / 1000;
      flown += step;
      at.x += dir.x * step;
      at.y += dir.y * step;
      shear(d, at, dir, HOOK.damage);
      sickle.put(at, (turn += dt * 1.6));
      prey = combat.foes(player).find(({ body: b }) => at.x > b.left - 14 && at.x < b.right + 14 && at.y > b.top - 14 && at.y < b.bottom + 14);
      if (prey || !combat.solid(at.x, at.y)) continue;
      fx.spark(at.x, at.y, 'steel', dir.x, dir.y);
      break;
    }
    if (prey) {
      d.weigh(false);
      const died = d.strike(prey, { weapon: 'scythe', damage: d.power(HOOK.damage), dx: -dir.x, dy: -0.5, kx: 0, ky: 0 });
      play('blade.chain', at, { pitch: 1.2 });
      if (!died) yield* haul(d, 'hand', prey, HOOK.daze, (spot) => sickle.put(Object.assign(at, spot), tilt + 40));
    }
    links.sway = 5;
    yield* during(500, (_k, dt) => {
      sickle.put(at, (turn -= dt * 1.2));
      return !toward(at, rig.palm(player), (1500 * dt) / 1000);
    });
  } finally {
    links.gone = true;
    sickle.back();
  }
}

/** Gira a foice em volta: corta sem parar e devolve os tiros */
function* whirl(d: Duelist): Script {
  const { rig, player, combat, fx, rage } = d;
  const { ms, every, r, damage } = WHIRL;
  const TURNS = 5;
  const sickle = loosen(d);
  const at = rig.palm(player);
  const links = chain(fx, () => [rig.palm(player), at]);
  const trail = (d.trail = wake(fx, 'scythe', { pivot: rig.pivot(player), from: -90, to: -90 + TURNS * 360, r: r - 8, level: d.level, heat: rage }));
  d.protect(ms + 200);
  d.pace = 0.95;
  rig.stretch = 1;
  let [tick, turns] = [0, 0];
  try {
    yield* during(ms, (k, dt) => {
      const deg = -90 + TURNS * 360 * k;
      const c = rig.shoulder(player);
      const u = d.toward(deg);
      trail.at = k;
      rig.hand = deg;
      Object.assign(at, { x: c.x + u.x * (r - 30), y: c.y + u.y * (r - 30) });
      sickle.put(at, deg + 60);
      if (TURNS * k * 2 > turns) {
        turns++;
        d.whoosh('reap', { pitch: 0.9 + turns * 0.02 });
      }
      for (const m of combat.missiles.getChildren() as Missile[])
        if (m.active && m.owner?.team === 'monster' && Math.hypot(m.x - c.x, m.y - c.y) < r + 10) d.deflect(m, true);
      if ((tick -= dt) > 0) return;
      tick += every;
      let landed = false;
      d.around(c.x, c.y, r, (t, away) => {
        landed = true;
        d.strike(t, { weapon: 'scythe', damage: d.power(damage), dx: away, dy: between(-1, 0.3), kx: -away * 160, ky: -20, free: true });
      });
      if (landed) d.weigh(false);
    });
    const c = d.chest;
    d.around(c.x, c.y, r, (t, away) =>
      d.strike(t, {
        weapon: 'scythe',
        damage: d.power(damage * 4),
        dx: away,
        dy: -0.4,
        kx: away * 760,
        ky: -120,
        crush: true,
        deep: true,
        free: true,
      }),
    );
    d.weigh(true);
    d.whoosh('heavy');
  } finally {
    trail.over = true;
    links.gone = true;
    sickle.back();
  }
  yield 160;
}

// ---------- rodela ----------
/** Arremessa a rodela: corta até três e volta para a mão */
function* discus(d: Duelist): Script {
  const { rig, player, combat, fx, tilt } = d;
  const { damage, targets, range, speed } = DISCUS;
  const dir = d.toward(tilt);
  d.committed = true;
  if (planted(d)) d.pose = DUEL_POSE.raise;
  yield* raise(d, tilt, tilt, 70);
  if (d.pose !== null) d.pose = DUEL_POSE.cut;
  rig.stretch = 1;
  play('blade.throw', null, { pitch: 1.1 });
  const at = rig.palm(player);
  const disc = loosen(d);
  const tail = streak(fx, () => at, d.heat, 4, 150);
  const power = d.power(damage);
  const struck = new Set<Target>();
  let goal = seek(d, range, { cone: 0.35 });
  let [flown, home, turn] = [0, false, 0];
  d.fling((dt) => {
    const step = (speed * dt) / 1000;
    shear(d, at, dir, power);
    disc.put(at, (turn += dt * 1.7));
    if (home) {
      if (!toward(at, rig.palm(player), step * 1.3)) return true;
      tail.gone = true;
      disc.back();
      return false;
    }
    if (goal && !goal.alive) goal = null;
    if (!goal) {
      at.x += dir.x * step;
      at.y += dir.y * step;
      flown += step;
      if (combat.solid(at.x + dir.x * 8, at.y + dir.y * 8)) {
        fx.spark(at.x, at.y, 'steel', dir.x, dir.y);
        play('hit.shield', at);
        home = true;
      } else if (flown > range || struck.size) home = true;
      return true;
    }
    if (!toward(at, goal.body.center, step)) return true;
    struck.add(goal);
    const away = Math.sign(goal.body.center.x - player.x) || d.side;
    d.strike(goal, { weapon: 'roundel', damage: power, dx: away, dy: -0.3, kx: away * 260, ky: -60, deep: true, slice: between(-0.5, 0.5) });
    d.weigh(true);
    play('hit.shield', at, { pitch: 1 + struck.size * 0.08 });
    goal = struck.size < targets ? nextOf(d, at, range, struck) : null;
    home = !goal;
    return true;
  });
  yield 180;
}
/** O alvo mais perto de `at` que ainda não foi pego, à vista dali */
function nextOf({ combat, player }: Duelist, at: Spot, range: number, struck: Set<Target>) {
  let best: Target | null = null;
  let least = range;
  for (const t of combat.foes(player)) {
    const c = t.body.center;
    const dist = Math.hypot(c.x - at.x, c.y - at.y);
    if (struck.has(t) || t.prop || dist >= least || !combat.clearLine(at.x, at.y, c.x, c.y)) continue;
    [best, least] = [t, dist];
  }
  return best;
}

/** Avança com o escudo à frente e leva todos até a parede */
function* ram(d: Duelist): Script {
  const { rig, player, combat, fx, side, rage } = d;
  const { body } = player;
  if (!d.steer('hand', true)) return;
  d.committed = true;
  d.protect(RAM.ms + 260);
  d.pose = DUEL_POSE.cut;
  [rig.blade, rig.hand, rig.stretch] = [0, 0, 1];
  play('blade.pass', null, { pitch: 0.8 });
  const front = () => ({ x: player.x + side * 34, y: player.y - 24 });
  const erase = fx.pixels.paint('glow', Infinity, (pen) => wavefront(pen, front().x, front().y, side > 0 ? 0 : Math.PI, 26, rage, 0.85));
  const load: Puppet[] = [];
  const stuck = (b: Phaser.Physics.Arcade.Body) => (side > 0 ? b.blocked.right : b.blocked.left);
  let wall = false;
  let met: Target | undefined;
  try {
    yield* during(RAM.ms, (_k, dt) => {
      body.setVelocityX(side * RAM.speed);
      fx.sparks(player.x + side * 20, player.y - 2, 'fire', 1, { angle: side > 0 ? -2.6 : -0.5, spread: 0.5, speed: [40, 160] });
      for (const t of combat.foes(player)) {
        const b = t.body;
        const ahead = (b.center.x - player.x) * side;
        if (t.prop || (t as Enemy).puppet || ahead < -4 || ahead - b.halfWidth > 36 || b.top > body.bottom - 4 || b.bottom < body.top + 4) continue;
        play('hit.shield', b.center);
        d.weigh(false);
        if (t instanceof Enemy && (t.weight === 'light' || t.weight === 'heavy')) load.push(d.seize(t));
        else met = t;
      }
      load.forEach((p, i) =>
        p.carry(player.x + side * (24 + i * 8 + p.enemy.body.halfWidth), player.y - p.enemy.body.halfHeight - 3, dt, side * 0.25),
      );
      wall = stuck(body) || load.some((p) => p.enemy.alive && stuck(p.enemy.body));
      return !wall && !met;
    });
  } finally {
    erase();
    body.setVelocityX(wall || met ? -side * 120 : side * 120);
    const share = wall ? 1 : 0.5;
    for (const { enemy } of load) {
      if (!enemy.alive) continue;
      const died = d.strike(enemy, {
        weapon: 'roundel',
        damage: d.power(RAM.damage * share),
        dx: side,
        dy: -0.5,
        kx: 0,
        ky: 0,
        crush: true,
        deep: true,
        slice: Math.PI / 2,
        free: true,
      });
      if (!died) enemy.puppet?.hurl(wall ? -side * 90 : side * 460, wall ? -120 : -190);
    }
    if (met?.alive)
      d.strike(met, {
        weapon: 'roundel',
        damage: d.power(RAM.damage),
        dx: side,
        dy: -0.5,
        kx: side * 500,
        ky: -80,
        crush: true,
        deep: true,
        free: true,
      });
  }
  if (wall || met) {
    const { x, y } = front();
    play('slam.2', player);
    d.combat.freeze(100);
    d.shake(300, 0.014);
    shockRing(fx, x, y, 54, rage, 220, 14);
    fx.dust(x, player.y, 14);
    d.light(x, y, 80, 200, rage);
  }
  yield 200;
}

export const CHARGED: Record<BladeId, Art> = { greatsword: spin, twins: pass, maul: quake, partisan: javelin, scythe: hook, roundel: discus };
export const FURIES: Record<BladeId, Art> = { greatsword: wave, twins: dance, maul: meteor, partisan: rain, scythe: whirl, roundel: ram };
