import Phaser from 'phaser';
import { closestPoint } from '../../combat/Combat';
import type { Target } from '../../combat/types';
import { play } from '../../systems/Audio';
import { during, type Script } from '../../systems/Script';
import { Enemy } from '../enemies/Enemy';
import type { Duelist } from './Duelist';
import { tendon } from './sinews';
import { smooth, type Spot } from './trails';

// Alcançar e puxar: quem está na mira, a carne que se estica até ele, e quem vai até quem.

const { Clamp: clamp, Angle } = Phaser.Math;

/** Trazer alguém leve: quanto leva (ms) e a que distância ele para (px) */
const FETCH = { ms: 340, gap: 28 };
/** Ir até o pesado: velocidade (px/s), onde para (px), no máximo por quanto tempo e quanto ele sente a chegada (ms) */
const ZIP = { speed: 620, stop: 32, ms: 650, jolt: 420 };

/** Distância do peito dele ao ponto mais perto do corpo do alvo */
export function gapTo({ chest }: Duelist, { body }: Target) {
  const near = closestPoint(body, chest.x, chest.y);
  return Math.hypot(near.x - chest.x, near.y - chest.y);
}

/** O meio, o alto ou o lado mais perto do corpo está à vista: a quina da rocha não esconde quem está na beira */
function visible({ combat }: Duelist, from: Spot, { body }: Target) {
  const { x } = body.center;
  return [body.center, { x, y: body.top + 3 }, closestPoint(body, from.x, from.y)].some((p) => combat.clearLine(from.x, from.y, p.x, p.y));
}

/** Quem está mais na mira, à vista: `cone` = folga da pontaria (radianos); `props`: também alavancas e olhos rúnicos */
export function seek(d: Duelist, range: number, { cone = 0.25, props = false } = {}): Target | null {
  const { player, combat, rig } = d;
  const from = rig.farShoulder(player);
  let best: Target | null = null;
  let least = Infinity;
  for (const t of combat.foes(player)) {
    if ((t.prop && !props) || (t as Enemy).puppet) continue;
    const near = closestPoint(t.body, from.x, from.y);
    const dist = Math.hypot(near.x - from.x, near.y - from.y);
    if (dist > range) continue;
    const { center, width, height } = t.body;
    const off = Math.abs(Angle.Wrap(Math.atan2(center.y - from.y, center.x - from.x) - player.aim));
    if (off > cone + Math.atan2(Math.max(width, height) / 2, Math.max(8, dist))) continue;
    if (!visible(d, from, t)) continue;
    const cost = dist + off * 130;
    if (cost < least) [best, least] = [t, cost];
  }
  return best;
}

/** O mais perto dele, do lado para onde olha */
export function ahead(d: Duelist, reach: number, props = false): Target | null {
  const { player, combat, side, chest } = d;
  let best: Target | null = null;
  let least = reach;
  for (const t of combat.foes(player)) {
    const c = t.body.center;
    const gap = gapTo(d, t);
    if (
      (t.prop && !props) ||
      (t as Enemy).puppet ||
      gap >= least ||
      (c.x - chest.x) * side < -t.body.halfWidth ||
      !combat.clearLine(chest.x, chest.y, c.x, c.y)
    )
      continue;
    [best, least] = [t, gap];
  }
  return best;
}

/** Estica a carne do punho até `goal`, faz `work` com a ponta lá (que ele move com `hold`) e a recolhe */
export function* cast(d: Duelist, goal: () => Spot, speed: number, work?: (hold: (at: Spot) => void) => Script): Script {
  const { rig, player, fx } = d;
  const tip = rig.fist(player);
  const hold = ({ x, y }: Spot) => {
    Object.assign(tip, { x, y });
    rig.limb = d.limbAngle(tip);
  };
  const flesh = tendon(fx, () => [rig.fist(player), tip], d.arm === 'claw' ? 'claw' : 'tentacle', d.armLevel);
  const from = { ...tip };
  const to = goal();
  rig.fore = true;
  rig.shape = 1;
  play('flesh.out', player);
  try {
    yield* during(Math.max(60, (Math.hypot(to.x - from.x, to.y - from.y) / speed) * 1000), (k) => {
      const at = goal();
      hold({ x: from.x + (at.x - from.x) * k, y: from.y + (at.y - from.y) * k });
    });
    flesh.open = 0;
    if (work) yield* work(hold);
    flesh.sway = 4;
    const end = { ...tip };
    yield* during(120, (k) => {
      const fist = rig.fist(player);
      hold({ x: end.x + (fist.x - end.x) * k, y: end.y + (fist.y - end.y) * k });
    });
  } finally {
    flesh.gone = true;
  }
}

/** Fim do braço esticado para o nada: a rocha na linha da mira, ou o alcance */
export function miss({ rig, player, combat }: Duelist, range: number) {
  const from = rig.farShoulder(player);
  const { x, y } = combat.trace(from.x, from.y, player.aim, range, player, true);
  return () => ({ x, y });
}

/**
 * Alvo preso: o leve vem até ele e fica sem ação por `daze` ms; até o pesado, o preso ao chão, o chefe e o boneco de treino,
 * quem vai é ele. `hold` recebe onde o alvo está.
 */
export function* haul(d: Duelist, who: 'hand' | 'limb', prey: Target, daze: number, hold: (at: Spot) => void): Script {
  if (!(prey instanceof Enemy) || prey.weight !== 'light') return yield* zip(d, who, prey, hold);
  const { player } = d;
  const { x, y, halfWidth, halfHeight } = Object.assign({}, prey.body.center, { halfWidth: prey.body.halfWidth, halfHeight: prey.body.halfHeight });
  const side = x < player.x ? -1 : 1;
  const doll = d.seize(prey);
  try {
    yield* during(FETCH.ms, (k, dt) => {
      const s = smooth(k);
      const to = { x: player.x + side * (FETCH.gap + halfWidth), y: player.y - Math.max(halfHeight, 16) - 3 };
      doll.carry(x + (to.x - x) * s, y + (to.y - y) * s, dt, -0.35 * Math.sin(k * Math.PI) * side);
      hold(prey.body.center);
      return prey.alive;
    });
  } finally {
    if (prey.puppet === doll) doll.end(daze);
  }
}

function* zip(d: Duelist, who: 'hand' | 'limb', prey: Target, hold: (at: Spot) => void): Script {
  const { body } = d.player;
  if (gapTo(d, prey) < ZIP.stop + 8 || !d.steer(who, false)) return;
  play('flesh.zip', d.player);
  let jammed = 0;
  /** Lado para onde subiu uma beira (0 = não subiu) */
  let climbed = 0;
  try {
    yield* during(ZIP.ms, (_k, dt) => {
      const to = prey.body.center;
      const [dx, dy] = [to.x - body.center.x, to.y - body.center.y];
      const { left, right, up } = body.blocked;
      const wall = (left && dx < 0) || (right && dx > 0);
      // A beira da pedra no caminho: sobe rente a ela até os pés passarem
      const beside = body.center.x + Math.sign(dx) * (body.halfWidth + 24);
      const ledge = prey.body.bottom < body.bottom - 1 && [body.bottom - 1, body.center.y, body.top + 1].some((y) => d.combat.solid(beside, y));
      if (!prey.alive || (!ledge && gapTo(d, prey) < ZIP.stop)) return false;
      const len = Math.hypot(dx, dy) || 1;
      const climb = wall && ledge;
      if (climb) body.setVelocity((climbed = Math.sign(dx)) * 60, -ZIP.speed);
      else body.setVelocity((dx / len) * ZIP.speed, (dy / len) * ZIP.speed);
      hold(to);
      jammed = (wall && !climb) || up ? jammed + dt : 0;
      return jammed < 90;
    });
  } finally {
    d.letGo(who);
    body.setVelocity(climbed * 150 || clamp(body.velocity.x * 0.25, -120, 120), Math.min(body.velocity.y * 0.3, -150));
  }
  if (prey instanceof Enemy) prey.stagger(ZIP.jolt);
}
