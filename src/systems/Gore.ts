import Phaser from 'phaser';
import { effectOf, showEffect } from '../art/effects';
import { GRAVITY } from '../config';
import { play } from './Audio';
import type { Decals } from './Decals';
import type { Fx } from './Fx';
import { pixelColor } from './PixelFx';

// Gore: gotas de sangue simuladas que viram manchas permanentes onde batem (chão, paredes, teto), goteiras nas manchas
// do teto e pedaços com física que quicam e deixam rastro (já desenhados em cada giro: nada gira na tela).

const MAX_DROPS = 500;
const MAX_GIBS = 90;
const MAX_DRIPS = 40;
/** Pedaços: os comuns saem mais; crânio, costelas e olho, no máximo um de cada por corpo */
const COMMON = ['naco', 'naco', 'posta', 'posta', 'osso', 'tripas', 'mao'];
const RARE = ['cranio', 'costelas', 'olho'];
/** Estilhaços do que um chefe vestia: as peças grandes saem uma vez cada; o resto é lasca */
const SHARDS = {
  aco: { big: ['elmo', 'ombreira', 'placa', 'placa', 'espigao'], small: 'lasca', clink: 'bounce.steel' },
  bronze: { big: ['alca', 'beira', 'beira', 'caco', 'caco', 'coral'], small: 'lasca', clink: 'hit.bronze' },
} as const;
/** Queda (px/s) mínima para um estilhaço tilintar no chão */
const CLINK_FROM = 160;

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
  life: number;
  size: number;
}
interface Drip {
  x: number;
  y: number;
  color: number;
  next: number;
  until: number;
}
/** Pedaço de corpo ou estilhaço (tilinta e não sangra): giro atual e quanto gira por segundo (em quadros) */
type Gib = Phaser.Physics.Arcade.Image & { key: string; turn: number; spin: number; blood: number; trail: number; clink?: string; falling: number };

/** Carne pela cor do sangue: vermelha, de larva/cuspidor ou de afogado */
function fleshOf(color: number) {
  const [r, g, b] = [color >> 16, (color >> 8) & 255, color & 255];
  return r > g * 1.5 && r > b * 1.5 ? 'red' : g > b * 1.4 ? 'pus' : 'sea';
}
/** Sangue fresco: um pouco mais vivo que a cor do bicho, para se ver no escuro */
const fresh = (color: number) => Phaser.Display.Color.ValueToColor(color).saturate(12).lighten(8).color;

/** Pixels da gota de cada cor de sangue: [corpo, ponta clara] */
const dropPixels = new Map<number, [number, number]>();
function shades(color: number) {
  let pair = dropPixels.get(color);
  if (!pair) dropPixels.set(color, (pair = [pixelColor(color), pixelColor(Phaser.Display.Color.ValueToColor(color).lighten(22).color)]));
  return pair;
}

export class Gore {
  private drops: Drop[] = [];
  private drips: Drip[] = [];
  private gibs: Phaser.Physics.Arcade.Group;

  constructor(
    private scene: Phaser.Scene,
    private ground: Phaser.Tilemaps.TilemapLayer,
    fx: Fx,
    private decals: Decals,
  ) {
    this.gibs = scene.physics.add.group({ bounceY: 0.35, bounceX: 0.4, dragX: 120 });
    scene.physics.add.collider(this.gibs, ground);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this));
    fx.pixels.paint('matter', Infinity, (pen) => {
      for (const d of this.drops) {
        // Gota comprida no rumo do voo, clara na frente
        const v = Math.hypot(d.vx, d.vy) || 1;
        const tail = Math.min(4, 1 + v / 130);
        const [dark, light] = shades(d.color);
        for (let i = tail; i >= 0; i--) pen.color(d.x - (d.vx / v) * i, d.y - (d.vy / v) * i, i ? dark : light);
        if (d.size > 2) {
          pen.color(d.x + 1, d.y, dark);
          pen.color(d.x, d.y + 1, dark);
        }
      }
    });
  }

  /** Jato de sangue saindo de (x, y) na direção (dx, dy), com `count` gotas */
  spray(x: number, y: number, dx: number, dy: number, count: number, color: number) {
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const blood = fresh(color);
    for (let i = 0; i < count; i++) {
      if (this.drops.length >= MAX_DROPS) this.drops.shift();
      const speed = Phaser.Math.Between(80, 380);
      const spread = Phaser.Math.FloatBetween(-0.7, 0.7);
      this.drops.push({
        x: x + Phaser.Math.Between(-4, 4),
        y: y + Phaser.Math.Between(-4, 4),
        vx: (ux + spread * -uy) * speed + Phaser.Math.Between(-40, 40),
        vy: (uy + spread * ux) * speed - Phaser.Math.Between(60, 220),
        color: blood,
        life: 2500,
        size: Math.random() < 0.3 ? 3 : 2,
      });
    }
  }

  /** Corpo despedaçado: pedaços com física, muito sangue para todo lado e a parede de trás manchada */
  burst(x: number, y: number, count: number, color: number) {
    this.spray(x, y, 0, -1, Math.min(60, count * 5), color);
    for (let i = 0; i < Math.ceil(count / 6); i++) this.decals.stamp('splat-g', x + Phaser.Math.Between(-22, 22), y + Phaser.Math.Between(-20, 14), fresh(color), 0.85, 0);
    const flesh = fleshOf(color);
    const rare = Phaser.Utils.Array.Shuffle([...RARE]);
    for (let i = 0; i < count; i++) {
      const piece = i % 4 === 0 && rare.length ? rare.pop()! : Phaser.Utils.Array.GetRandom(COMMON);
      this.toss(`gib-${flesh}-${piece}`, x, y, 10, { blood: fresh(color) });
    }
  }

  /** Armadura ou sino que estoura: `count` estilhaços que voam longe, quicam e tilintam (mesmo com o sangue desligado) */
  shatter(x: number, y: number, count: number, of: keyof typeof SHARDS) {
    const { big, small, clink } = SHARDS[of];
    for (let i = 0; i < count; i++) this.toss(`gib-${of}-${big[i] ?? small}`, x, y, 18, { clink });
  }

  private toss(key: string, x: number, y: number, spread: number, look: { blood?: number; clink?: string }) {
    const old = this.gibs.getChildren();
    if (old.length >= MAX_GIBS) this.fadeOut(old[0] as Gib);
    const gib = this.gibs.create(x + Phaser.Math.Between(-spread, spread), y + Phaser.Math.Between(-spread, spread), effectOf(key).sheet) as Gib;
    Object.assign(gib, { key, turn: Math.random() * 12, spin: Phaser.Math.FloatBetween(-24, 24), trail: 0, falling: 0, blood: 0, ...look });
    this.pose(gib);
    gib.body!.setSize(6, 6);
    gib.setVelocity(Phaser.Math.Between(-320, 320), Phaser.Math.Between(-620, -180));
  }

  private pose(gib: Gib) {
    const e = effectOf(gib.key);
    showEffect(gib, e, 0, Phaser.Math.Wrap(Math.round(gib.turn), 0, e.frames));
  }

  private fadeOut(gib: Gib) {
    this.gibs.remove(gib);
    this.scene.tweens.add({ targets: gib, alpha: 0, duration: 400, onComplete: () => gib.destroy() });
  }

  private update(_t: number, delta: number) {
    const dt = delta / 1000;
    const now = this.scene.time.now;

    // Gotas: gravidade; ao entrar numa parede viram mancha
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.vy += GRAVITY * 0.8 * dt;
      const nx = d.x + d.vx * dt;
      const ny = d.y + d.vy * dt;
      d.life -= delta;
      if (this.solid(nx, ny)) {
        this.decals.stamp(d.size >= 3 ? 'splat-m' : 'splat-p', d.x, d.y, d.color, Phaser.Math.FloatBetween(0.8, 1), d.size >= 3 ? 0 : undefined);
        // Bateu subindo no teto: às vezes vira goteira
        if (d.vy < 0 && this.solid(d.x, ny) && this.drips.length < MAX_DRIPS && Math.random() < 0.25) {
          this.drips.push({ x: d.x, y: d.y, color: d.color, next: now + 300, until: now + Phaser.Math.Between(3000, 8000) });
        }
        this.drops.splice(i, 1);
        continue;
      }
      if (d.life <= 0) {
        this.drops.splice(i, 1);
        continue;
      }
      d.x = nx;
      d.y = ny;
    }

    // Goteiras do teto
    for (let i = this.drips.length - 1; i >= 0; i--) {
      const drip = this.drips[i];
      if (now > drip.until) {
        this.drips.splice(i, 1);
        continue;
      }
      if (now >= drip.next) {
        drip.next = now + Phaser.Math.Between(400, 1100);
        if (this.drops.length < MAX_DROPS)
          this.drops.push({ x: drip.x + Phaser.Math.Between(-1, 1), y: drip.y + 2, vx: 0, vy: 20, color: drip.color, life: 3000, size: 2 });
      }
    }

    // Pedaços: giram enquanto voam, rolam no chão e, rápidos, deixam rastro
    for (const obj of this.gibs.getChildren()) {
      const gib = obj as Gib;
      const b = gib.body as Phaser.Physics.Arcade.Body;
      if (b.blocked.down) {
        gib.spin = b.velocity.x * 0.12;
        if (gib.clink && gib.falling > CLINK_FROM) play(gib.clink, gib, { vol: Math.min(0.7, gib.falling / 900), pitch: Phaser.Math.FloatBetween(1.1, 1.7) });
      }
      gib.falling = b.blocked.down ? 0 : b.velocity.y;
      gib.turn += gib.spin * dt;
      this.pose(gib);
      if (gib.clink) continue; // só carne deixa rastro
      if (Math.hypot(b.velocity.x, b.velocity.y) < 120) continue;
      gib.trail -= delta;
      if (gib.trail > 0 || this.drops.length >= MAX_DROPS) continue;
      gib.trail = 50;
      this.drops.push({ x: gib.x, y: gib.y, vx: b.velocity.x * 0.2, vy: b.velocity.y * 0.2, color: gib.blood, life: 1500, size: 2 });
    }
  }

  private solid(x: number, y: number) {
    return !!this.ground.getTileAtWorldXY(x, y)?.collides;
  }
}
