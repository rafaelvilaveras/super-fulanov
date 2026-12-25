import Phaser from 'phaser';
import { DUEL_POSE } from '../../art/anims';
import type { Target } from '../../combat/types';
import { BLADES, CHARGE_MS, EXECUTE, FURY, PLUNGE, SMASH, type Cut } from '../../data/blades';
import { play } from '../../systems/Audio';
import { during, type Script } from '../../systems/Script';
import type { Enemy } from '../enemies/Enemy';
import { CHARGED, FURIES, STANCES } from './arts';
import type { Duelist } from './Duelist';
import { cutHit, planted, raise, swing, type OnHit } from './swing';
import { gather, pierce, RAD, slash } from './trails';
import { thump } from './wakes';

const { Clamp: clamp } = Phaser.Math;

/** Um clique rápido não chega a levantar a lâmina (ms) */
const HESITATE = 90;

/** Um corte da sequência, inclinado pela mira de quando começou */
export function* chop(d: Duelist, cut: Cut, nth: number): Script {
  const { voice, pace, crush } = BLADES[d.blade!];
  d.pace = pace;
  yield* swing(d, cut, d.tilt, cutHit(d, cut), {
    voice: () => d.whoosh(voice, { pitch: 1 - nth * 0.012, vol: cut.deep ? 1.2 : 1 }),
    each: crush ? smash(d, cut.to > cut.from) : undefined,
  });
}
/** Onde a cabeça do Malho bate, uma vez por golpe: a parede rachada cai e, descendo (`down`), o chão cospe pedra */
function smash(d: Duelist, down: boolean) {
  const { player, combat, rig, fx } = d;
  let [broke, landed] = [false, !down];
  return () => {
    const { x, y } = rig.tip(player);
    if (!broke && combat.cracked(x, y)) {
      broke = true;
      combat.emit('explode', x, y, SMASH);
      play('slam.1', { x, y });
      d.weigh(true);
    }
    if (landed || rig.blade < 10 || !combat.solid(x, y, true)) return;
    landed = true;
    play('blade.thud', { x, y });
    thump(fx, x, player.onGround ? Math.min(y, player.y) : y);
    d.shake(90, 0.004);
  };
}

/** Segurando: a lâmina sobe e junta força; solta, sai o golpe carregado (ou, com a fúria cheia, o especial) */
export function* charge(d: Duelist): Script {
  const { rig, player, fx } = d;
  const blade = d.blade!;
  const full = d.furious;
  const heat = full ? d.rage : d.heat;
  const [high, hand] = STANCES[blade];
  const lean = () => d.tilt * 0.4;
  const brace = () => (d.pose = planted(d) ? DUEL_POSE.raise : null);
  d.pace = 0.7;
  yield* during(HESITATE, () => d.gripping);
  if (!d.gripping) return;
  d.charging = true;
  play('blade.charge');
  yield* raise(d, high + lean(), hand + lean(), CHARGE_MS - HESITATE, (k, dt) => {
    d.load = k;
    brace();
    if (Math.random() < dt / 22) gather(fx, rig.tip(player), heat, 1, 34);
    return d.gripping;
  });
  if (!d.gripping) return;
  d.load = 1;
  play('blade.ready');
  fx.glint(() => rig.tip(player), full ? 'blood' : 'gold', full ? 16 : 11);
  let t = 0;
  yield* during(Infinity, (_k, dt) => {
    t += dt;
    brace();
    rig.blade = high + lean() + Math.sin(t / 38) * (full ? 3 : 1.6);
    rig.hand = hand + lean();
    if (Math.random() < dt / (full ? 14 : 40)) gather(fx, full ? d.chest : rig.tip(player), heat, 1, full ? 46 : 26);
    return d.gripping;
  });
  d.charging = false;
  d.load = 0;
  const loose = full && d.furious;
  player.emit('deed', loose ? 'fury' : 'charge');
  if (!loose) return yield* CHARGED[blade](d);
  d.fury = 0;
  play('fury.loose');
  fx.veil(0x9a1c12, 0.7, 220);
  yield* FURIES[blade](d);
}

/** No ar, mirando para baixo: desce cravando; em cima de alguém, quica; no chão, sacode quem está em volta */
export function* plunge(d: Duelist): Script {
  const { rig, player, fx, combat } = d;
  const { body } = player;
  const weapon = d.blade!;
  if (!d.steer('hand', false)) return;
  d.committed = true;
  d.pose = DUEL_POSE.plunge;
  rig.stretch = 1;
  play('blade.plunge');
  yield* raise(d, 90, 74, 60);
  const trail = (d.trail = pierce(fx, rig.pivot(player), 90, 10, rig.length + 30, d.heat, 6));
  let foe: Target | undefined;
  yield* during(1600, (k) => {
    trail.at = Math.min(1, k * 20);
    body.setVelocity(body.velocity.x * 0.96, PLUNGE.speed);
    foe = combat
      .foes(player)
      .find(({ body: b }) => b.left < player.x + 15 && b.right > player.x - 15 && b.top < body.bottom + 24 && b.bottom > body.bottom - 12);
    return !foe && !player.onGround && !player.inWater;
  });
  trail.over = true;
  d.letGo('hand');
  if (foe) {
    d.strike(foe, {
      weapon,
      damage: d.power(PLUNGE.damage),
      dx: 0,
      dy: -1,
      kx: 0,
      ky: 260,
      crush: BLADES[weapon].crush,
      deep: true,
      slice: Math.PI / 2,
    });
    d.weigh(true);
    // O pulo duplo e a investida voltam: dá para atravessar a sala sem tocar o chão
    player.bounce(PLUNGE.bounce);
    yield 90;
  } else if (player.onGround) {
    const { damage, r } = PLUNGE.land;
    play('slam.1', player);
    d.shake(90, 0.004);
    fx.dust(player.x, player.y, 10);
    d.around(player.x, player.y - 14, r, (t, away) => d.strike(t, { weapon, damage: d.power(damage), dx: away, dy: -0.5, kx: away * 380, ky: -120 }));
    yield 130;
  }
}

/** Executa quem está aberto: chega perto num pulo, desce a lâmina e sobe rasgando; a vida volta */
export function* execute(d: Duelist, foe: Enemy): Script {
  const { player } = d;
  const weapon = d.blade!;
  if (!d.steer('hand', true)) return;
  const side = (player.facing = foe.body.center.x < player.x ? -1 : 1);
  player.emit('deed', 'execute');
  d.committed = true;
  d.protect(900);
  foe.stagger(900);
  d.pose = DUEL_POSE.raise;
  play('execute.start');
  const lean = clamp(Math.atan2(foe.body.center.y - d.chest.y, Math.abs(foe.body.center.x - player.x)) / RAD, -40, 40);
  yield* raise(d, -150 + lean, -86 + lean, 150, () => {
    const gap = foe.body.center.x - side * (foe.body.halfWidth + 24) - player.x;
    player.body.setVelocityX(clamp(gap * 11, -560, 560));
  });
  player.body.setVelocityX(0);

  const total = d.power(foe.weight === 'boss' ? EXECUTE.boss : EXECUTE.damage);
  let paid = false;
  const rend =
    (share: number, last: boolean): OnHit =>
    (t, angle) => {
      if (t !== foe) return;
      const at = d.toward(angle);
      const died = d.strike(foe, {
        weapon,
        damage: total * share,
        dx: at.x,
        dy: at.y - 0.4,
        kx: last ? side * 300 : 0,
        ky: last ? -160 : 0,
        crush: true,
        deep: last,
        slice: Math.atan2(at.y, at.x),
      });
      d.gush(foe, last ? 1 : 0.6);
      if (paid || (!died && !last)) return;
      paid = true;
      d.combat.freeze(130);
      d.shake(220, 0.009);
      player.vitals.heal(EXECUTE.heal);
      d.rouse(FURY.execute);
      gather(d.fx, { ...d.chest }, 'blood', 26, 60);
      play('execute.end');
    };
  const cut = (from: number, to: number, last: boolean): Cut => ({
    from,
    to,
    windup: 0,
    ms: 150,
    hold: last ? 240 : 40,
    damage: 0,
    reach: 84,
    push: 0,
    deep: last,
  });
  d.whoosh('heavy');
  yield* swing(d, cut(-150, 34, false), lean, rend(0.4, false), { heat: d.rage });
  if (!foe.alive) return;
  d.whoosh('heavy', { pitch: 1.12 });
  yield* swing(d, cut(34, -140, true), lean, rend(0.6, true), { heat: d.rage });
  if (foe.alive) foe.shut();
}

/** O golpe curto de quem apara; segura a guarda até a janela acabar */
export function* flick(d: Duelist): Script {
  const { rig, player } = d;
  const tilt = d.tilt * 0.8;
  d.pace = 0.8;
  if (planted(d)) d.pose = DUEL_POSE.guard;
  d.whoosh('light', { vol: 0.7, pitch: 1.2 });
  rig.stretch = 1;
  yield* raise(d, -100 + tilt, -52 + tilt, 24);
  const trail = (d.trail = slash(d.fx, rig.pivot(player), 40, -100 + tilt, 6 + tilt, 'edge', 0.4));
  yield* during(100, (k) => {
    trail.at = k;
    rig.blade = -100 + tilt + 106 * k;
    rig.hand = -52 + tilt + 56 * k;
  });
  trail.over = true;
  yield* during(130, () => !d.eager);
}
