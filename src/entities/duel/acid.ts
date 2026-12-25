import Phaser from 'phaser';
import { DUEL_POSE } from '../../art/anims';
import type { Target } from '../../combat/types';
import { GLAND, HUNGER } from '../../data/arm';
import { hold, play } from '../../systems/Audio';
import { lightingOf } from '../../systems/Lighting';
import { pixelColor, type Pen } from '../../systems/PixelFx';
import { during, type Script } from '../../systems/Script';
import type { Thing } from '../../systems/Thing';
import { Enemy } from '../enemies/Enemy';
import type { Duelist } from './Duelist';
import { seek } from './grapple';
import { blot } from './sinews';
import { nearest, planted } from './swing';
import type { Spot } from './trails';

// A Glândula: um jato de ácido enquanto o botão estiver apertado. Quem ele encharca derrete aos poucos (casca, sino e escudo
// não seguram) e a lâmina entra mais fundo; o que sobra respinga em quem está atrás, e o que cai no chão vira poça.

const { FloatBetween: between, Clamp: clamp } = Phaser.Math;

/** O caldo de cada nível: contorno, escura, clara e luz */
const BROTH = [
  [0x17300c, 0x4c9418, 0x8fd42c, 0xe4fa8c],
  [0x12300e, 0x3f9c1e, 0x9cec30, 0xf4ffa4],
  [0x0c2c12, 0x2a9a34, 0xb0ff3c, 0xffffd4],
].map((tones) => ({ tones, ink: tones.map((c) => pixelColor(c)) }));

/** Da mão à boca do bico (px), e quanto o jato sobe para compensar a queda (graus) */
const SPOUT = 10;
const LIFT = 6;
/** Debaixo d'água, o jato vira uma nuvem lenta: fração da velocidade e da queda */
const MURK = { speed: 0.5, gravity: 0.15 };
/** O jato sai inteiro e, no ar, se parte em gotas: entre estas idades (ms). Gotas mais longe que `far` (px) nunca se ligam */
const SPLIT = { from: 130, to: 430, far: 40 };
/** Folga em volta do corpo para uma gota pegar (px) */
const NEAR = 3;
/** A luz que o ácido joga em volta */
const GLEAM = 0x5c8e20;
/** Quem pisa numa poça se encharca de tanto em tanto (ms) */
const WADE = { every: 200, soak: 320 };

interface Drop extends Spot {
  vx: number;
  vy: number;
  age: number;
  /** De que jato ela é, que gota é nele, e se saiu debaixo d'água */
  jet: number;
  nth: number;
  wet: boolean;
  /** Em quem ela já respingou */
  past?: Target;
}
interface Pool {
  left: number;
  right: number;
  y: number;
  ms: number;
  wade: number;
}
interface Soak {
  /** Quanto falta para secar, para o próximo tique e para estremecer de novo (ms) */
  ms: number;
  tick: number;
  flinch: number;
  drip: number;
}

let jets = 0;

export function* spray(d: Duelist): Script {
  const { rig, player } = d;
  const { swell, speed, every, wobble } = GLAND;
  const jet = ++jets;
  let [t, wait, glow, nth] = [0, 0, 0, 0];
  rig.fore = true;
  yield* during(Infinity, (_k, dt) => {
    t += dt;
    d.acid.spout = null;
    d.limbPose = planted(d) ? DUEL_POSE.pull : null;
    rig.limb += nearest(rig.limb, d.tilt) * (1 - Math.exp(-dt / 45));
    rig.shape = t < swell ? 0 : 1;
    if (t < swell) return d.grasping;
    const fist = rig.fist(player);
    const u = d.toward(rig.limb);
    const mouth = { x: fist.x + u.x * SPOUT, y: fist.y + u.y * SPOUT };
    hold('acido', 'flesh.spray', mouth, { start: 'flesh.squirt', rise: 0.04, fall: 0.12 });
    d.tire((HUNGER.sprayPerSec * dt) / 1000);
    d.acid.spout = { ...mouth, jet };
    for (wait -= dt; wait <= 0; wait += every) {
      // A mão treme e o jato ondula
      const out = d.toward(rig.limb - LIFT + wobble * (Math.sin(nth * 0.31) * 0.6 + Math.sin(nth * 0.83) * 0.4));
      const v = speed * (1 + 0.03 * Math.sin(nth * 0.57)) * (1 + d.armLevel * 0.07) * (player.inWater ? MURK.speed : 1);
      const { x, y } = player.body.velocity;
      const [vx, vy] = [out.x * v + x * 0.4, out.y * v + y * 0.2];
      // Cada gota sai na hora dela, mesmo entre dois quadros (e ainda vai andar este quadro inteiro)
      const late = (-wait - dt) / 1000;
      d.acid.squirt({ x: mouth.x + vx * late, y: mouth.y + vy * late, vx, vy, age: 0, jet, nth: nth++, wet: player.inWater });
      if (nth % 5 === 0) d.acid.spill(mouth, 1, Math.atan2(out.y, out.x), 0.24, [speed * 0.4, speed * 0.8]);
    }
    if ((glow -= dt) <= 0) {
      glow = 110;
      d.acid.gleam(mouth.x + u.x * 24, mouth.y + u.y * 24, 44, 170);
    }
    return d.grasping && !d.starving;
  });
  d.acid.spout = null;
  rig.shape = 0;
}
/** O jato pegaria alguém? (a mira avisa) */
export const splashes = (d: Duelist) => !!seek(d, 280, { cone: 0.3, props: true });

/** O ácido que já saiu do braço: as gotas no ar, quem está encharcado e as poças */
export class Acid {
  private drops: Drop[] = [];
  private pools: Pool[] = [];
  private readonly soaked = new Map<Target, Soak>();
  private painting = false;
  /** O bico, enquanto jorra: o fio começa nele */
  spout: (Spot & { jet: number }) | null = null;

  constructor(private readonly d: Duelist) {}

  /** Este alvo está encharcado? */
  on(t: Target) {
    return this.soaked.has(t);
  }
  private get level() {
    return this.d.player.arsenal.levelOf('gland');
  }
  private get power() {
    return this.d.power(GLAND.damage, this.level);
  }

  gleam(x: number, y: number, r: number, ms: number) {
    lightingOf(this.d.scene)?.flash(x, y, r, ms, GLEAM);
  }
  squirt(drop: Drop) {
    this.drops.push(drop);
    if (this.painting) return;
    this.painting = true;
    // O caldo fica no mundo e recebe a luz dele; por cima, um pouco de luz própria
    const { pixels } = this.d.fx;
    const stops = (['matter', 'glow'] as const).map((layer) =>
      pixels.paint(layer, Infinity, (pen, _k, ms) => {
        if (this.drops.length || this.pools.length) return layer === 'matter' ? this.draw(pen, ms) : this.shine(pen, ms);
        this.painting = false;
        for (const stop of stops) stop();
      }),
    );
  }
  /** Respingos soltos, só de enfeite */
  spill({ x, y }: Spot, count: number, angle: number, spread: number, [slow, fast]: [number, number]) {
    const { tones } = BROTH[this.level];
    for (let i = 0; i < count; i++) {
      const a = angle + between(-spread, spread);
      const v = between(slow, fast);
      this.d.fx.pixels.mote({
        kind: 'drop',
        colors: [tones[3], tones[2]],
        size: Math.random() < 0.4 ? 2 : 1,
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        gravity: GLAND.gravity,
        life: between(260, 520),
      });
    }
  }

  update(dt: number) {
    if (this.drops.length || this.pools.length) {
      const { combat, player } = this.d;
      const foes = combat.foes(player);
      const things = combat.clutter?.standing ?? [];
      this.drops = this.drops.filter((p) => this.fly(p, dt, foes, things));
      this.pools = this.pools.filter((p) => this.lie(p, dt, foes));
    }
    for (const [t, soak] of this.soaked) this.eat(t, soak, dt);
  }

  // ---------- gotas ----------
  private fly(p: Drop, dt: number, foes: Target[], things: readonly Thing[]) {
    const { d } = this;
    const s = dt / 1000;
    p.age += dt;
    if (p.age > GLAND.life) return false;
    p.vy += GLAND.gravity * (p.wet ? MURK.gravity : 1) * s;
    if (p.wet) {
      p.vx *= Math.exp(-dt / 300);
      p.vy *= Math.exp(-dt / 300);
    }
    const steps = Math.max(1, Math.ceil((Math.hypot(p.vx, p.vy) * s) / 7));
    for (let i = 0; i < steps; i++) {
      const from = { x: p.x, y: p.y };
      p.x += (p.vx * s) / steps;
      p.y += (p.vy * s) / steps;
      const touches = ({ body: b }: Target | Thing) => p.x > b.left - NEAR && p.x < b.right + NEAR && p.y > b.top - NEAR && p.y < b.bottom + NEAR;
      const foe = foes.find((t) => t.alive && t !== p.past && touches(t));
      if (foe) {
        // Quem já está ensopado deixa passar uma parte para quem vem atrás
        const full = (this.soaked.get(foe)?.ms ?? 0) > GLAND.most * GLAND.pass.from;
        this.douse(foe, GLAND.soak, p);
        if (foe.prop || !full || Math.random() > GLAND.pass.odds) return false;
        p.past = foe;
        continue;
      }
      const thing = things.find(touches);
      if (thing) {
        d.strike(thing, { weapon: 'gland', damage: this.power, dx: Math.sign(p.vx), dy: -0.3, kx: 0, ky: 0 });
        return false;
      }
      if (!d.combat.solid(p.x, p.y)) continue;
      this.splat(p, from);
      return false;
    }
    return true;
  }
  /** Bateu na rocha: no piso, vira poça */
  private splat(p: Drop, from: Spot) {
    const { fx, combat } = this.d;
    const floor = Math.floor(p.y / 32) * 32;
    if (p.vy > 0 && from.y <= floor + 1 && !combat.solid(p.x, floor - 3)) this.puddle(p.x, floor);
    if (Math.random() < 0.4) this.spill(from, 1, p.vy > 0 ? -Math.PI / 2 : Math.atan2(-p.vy, -p.vx), 1.1, [50, 170]);
    if (Math.random() < 0.12) fx.puff('p', 'acid', from.x, from.y - 3, { vy: between(-30, -12), alpha: 0.5 });
    hold('acido-chao', 'flesh.sizzle', from, { keep: 260, fall: 0.3, vol: 0.8 });
  }

  // ---------- poças ----------
  private puddle(x: number, y: number) {
    const { ms, wide, most } = GLAND.pool;
    const pool = this.pools.find((p) => p.y === y && x > p.left - 12 && x < p.right + 12);
    if (!pool) {
      if (this.pools.length >= most) this.pools.shift();
      this.pools.push({ left: x - 3, right: x + 3, y, ms: ms * 0.6, wade: 0 });
      return;
    }
    pool.ms = Math.min(ms, pool.ms + 160);
    // Escorre para os lados até a beirada, a parede ou o tamanho maior
    const { combat } = this.d;
    const lies = (at: number) => combat.solid(at, y + 3) && !combat.solid(at, y - 3);
    if (pool.right - pool.left >= wide) return;
    if (lies(pool.left - 1)) pool.left--;
    if (lies(pool.right + 1)) pool.right++;
  }
  private lie(p: Pool, dt: number, foes: Target[]) {
    const { fx } = this.d;
    p.ms -= dt;
    if ((p.wade -= dt) <= 0) {
      p.wade = WADE.every;
      for (const t of foes) {
        const b = t.body;
        if (t.alive && !t.prop && b.right > p.left && b.left < p.right && b.bottom > p.y - 8 && b.bottom < p.y + 10) this.douse(t, WADE.soak);
      }
      this.gleam((p.left + p.right) / 2, p.y - 4, 20 + (p.right - p.left) * 0.4, 260);
      if (Math.random() < 0.6)
        fx.pixels.mote({
          kind: 'bubble',
          heat: 'acid',
          x: between(p.left, p.right),
          y: p.y - 2,
          vx: 0,
          vy: between(-34, -14),
          life: between(260, 520),
          size: between(1, 2),
          force: 0.8,
        });
      if (Math.random() < 0.25) fx.puff('p', 'acid', between(p.left, p.right), p.y - 5, { vy: between(-26, -12), alpha: 0.5 });
    }
    return p.ms > 0;
  }

  // ---------- quem está encharcado ----------
  /** Mais ácido em alguém; `drop` = veio do jato (e não de uma poça) */
  private douse(t: Target, ms: number, drop?: Drop) {
    const { d } = this;
    if (t.prop) {
      d.player.emit('deed', 'pull');
      d.strike(t, { weapon: 'gland', damage: 1, dx: 0, dy: 1, kx: 0, ky: 0 });
      return;
    }
    let soak = this.soaked.get(t);
    if (!soak) this.soaked.set(t, (soak = { ms: 0, tick: GLAND.tick, flinch: 0, drip: 0 }));
    soak.ms = Math.min(GLAND.most, soak.ms + ms);
    if (!drop) return;
    if (Math.random() < 0.5) this.spill(drop, 1, Math.atan2(-drop.vy, -drop.vx), 1.3, [60, 220]);
    if (soak.flinch > 0) return;
    // O jato na cara: dói e segura por um instante
    soak.flinch = GLAND.flinch.every;
    const dir = Math.sign(drop.vx);
    d.strike(t, { weapon: 'gland', damage: this.power, dx: dir, dy: -0.3, kx: dir * GLAND.flinch.push, ky: 0, crush: true, free: true });
  }
  /** O ácido come */
  private eat(t: Target, soak: Soak, dt: number) {
    const { d } = this;
    soak.ms -= dt;
    soak.flinch -= dt;
    if (!t.alive || soak.ms <= 0) return void this.soaked.delete(t);
    const { left, right, top, bottom, center } = t.body;
    hold('acido-carne', 'flesh.sizzle', center, { keep: 160, fall: 0.25 });
    if ((soak.drip -= dt) <= 0) {
      soak.drip = 420 - 330 * clamp(soak.ms / GLAND.most, 0, 1);
      const x = between(left, right);
      const y = between(top, (top + bottom) / 2);
      d.fx.pixels.mote({ kind: 'spark', heat: 'acid', x, y, vx: between(-14, 14), vy: 20, gravity: 520, life: between(240, 460), force: 0.85 });
      d.fx.pixels.mote({
        kind: 'bubble',
        heat: 'acid',
        x: between(left, right),
        y: between(top, bottom),
        vx: 0,
        vy: between(-40, -16),
        life: between(200, 420),
        size: between(1, 2.4),
        force: 0.8,
      });
      if (Math.random() < 0.3) d.fx.puff('p', 'acid', x, top + 2, { vy: between(-34, -14), alpha: 0.45 });
    }
    if ((soak.tick -= dt) > 0) return;
    soak.tick += GLAND.tick;
    // Quanto mais ensopado, mais fundo ele come
    const deep = 0.75 + 0.75 * clamp(soak.ms / GLAND.most, 0, 1);
    if (!d.strike(t, { weapon: 'gland', damage: this.power * deep, dx: 0, dy: 1, kx: 0, ky: 0, crush: true, seep: true, free: true })) return;
    // Derreteu: o que sobra é uma poça
    this.soaked.delete(t);
    play('blast.acid.0', center);
    this.spill(center, 26, -Math.PI / 2, 1.5, [60, 300]);
    if (!(t instanceof Enemy)) return;
    for (let y = bottom - 4; y < bottom + 40; y += 4)
      if (d.combat.solid(center.x, y)) {
        const floor = Math.floor(y / 32) * 32;
        for (let i = 0; i < 16; i++) this.puddle(center.x, floor);
        break;
      }
  }

  // ---------- desenho ----------
  /** O fio do jato, ponto a ponto, com a grossura: inteiro perto do bico, partido em gotas mais adiante */
  private get stream() {
    const beads: (Spot & { r: number })[] = [];
    const { spout, drops } = this;
    const wide = 2.5 + this.level * 0.5;
    const torn = ({ age }: Drop) => clamp((age - SPLIT.from) / (SPLIT.to - SPLIT.from), 0, 1);
    const thick = (p: Drop) =>
      wide * (1 + (0.14 + 0.5 * torn(p)) * Math.sin(p.nth * 0.9)) * Math.min(1, 0.6 + p.age / 90, (GLAND.life - p.age) / 160);
    drops.forEach((p, i) => {
      const next = drops[i + 1] ?? spout;
      const r = thick(p);
      beads.push({ x: p.x, y: p.y, r });
      if (!next || next.jet !== p.jet) return;
      const [dx, dy, dr] = [next.x - p.x, next.y - p.y, (next === spout ? wide * 0.6 : thick(next as Drop)) - r];
      const long = Math.hypot(dx, dy);
      if (long > SPLIT.far) return;
      for (let d = 2; d < long; d += 2) {
        const k = d / long;
        // O fio afina entre duas gotas até se partir
        const neck = (r + dr * k) * (1 - torn(p) * 4.6 * k * (1 - k));
        if (neck > 0.5) beads.push({ x: p.x + dx * k, y: p.y + dy * k, r: neck });
      }
    });
    return beads;
  }
  /** Cada coluna das poças: `edge` = 0 na beirada e 1 no meio, `ripple` = 0 a 1; secando, ela encolhe */
  private film(ms: number, put: (x: number, y: number, edge: number, ripple: number) => void) {
    for (const { left, right, y, ms: rest } of this.pools) {
      const dry = ((right - left) / 2) * (1 - Math.min(1, rest / 900));
      const [from, to] = [left + dry, right - dry];
      for (let x = Math.round(from); x <= to; x++)
        put(x, y, Math.min(1, (Math.min(x - from, to - x) + 1) / 5), 0.5 + 0.5 * Math.sin(x * 0.45 + ms * 0.006) * Math.sin(x * 0.17 - ms * 0.004));
    }
  }
  private draw(pen: Pen, ms: number) {
    const [line, dark, mid, light] = BROTH[this.level].ink;
    this.film(ms, (x, y, edge, ripple) => {
      pen.color(x, y + 1, line);
      pen.color(x, y, dark);
      pen.color(x, y - 1, ripple > 0.62 ? light : edge < 0.4 ? dark : mid);
      if (edge > 0.7) pen.color(x, y - 2, ripple > 0.5 ? mid : dark);
    });
    const { stream } = this;
    for (const { x, y, r } of stream) blot(pen, x, y, r + 1, line);
    for (const { x, y, r } of stream) blot(pen, x, y, r, dark);
    for (const { x, y, r } of stream) blot(pen, x, y - 0.6, r * 0.78, mid);
    for (const { x, y, r } of stream) if (r > 1.3) pen.color(Math.round(x), Math.round(y - r * 0.55), light);
  }
  private shine(pen: Pen, ms: number) {
    this.film(ms, (x, y, edge, ripple) => {
      for (let up = 0; up < 3; up++) pen.dot(x, y - up, (0.12 + 0.16 * ripple) * edge, 'acid');
    });
    for (const { x, y, r } of this.stream) pen.disc(x, y, r + 2, (q) => 0.3 * (1 - q * 0.8), 'acid');
  }
}
