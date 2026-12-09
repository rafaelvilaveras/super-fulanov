import Phaser from 'phaser';
import { GRAVITY } from '../config';

// Gore: gotas de sangue simuladas que viram manchas permanentes onde batem (chão, paredes, teto),
// gotejamento das manchas do teto e pedaços (gibs) com física que quicam e deixam rastro.

const CHUNK = 512; // manchas ficam em texturas de 512×512, criadas sob demanda
const MAX_DROPS = 500;
const MAX_GIBS = 90;
const MAX_DRIPS = 40;
/** Profundidade: manchas logo acima dos tiles do chão, abaixo de personagens e objetos */
export const DECAL_DEPTH = -5;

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

export class Gore {
  private drops: Drop[] = [];
  private drips: Drip[] = [];
  private gibs: Phaser.Physics.Arcade.Group;
  private chunks = new Map<string, Phaser.GameObjects.RenderTexture>();
  private dirty = new Set<Phaser.GameObjects.RenderTexture>();
  private g: Phaser.GameObjects.Graphics;

  constructor(
    private scene: Phaser.Scene,
    private ground: Phaser.Tilemaps.TilemapLayer,
  ) {
    this.g = scene.add.graphics().setDepth(9);
    this.gibs = scene.physics.add.group({ bounceY: 0.35, bounceX: 0.4, dragX: 120 });
    scene.physics.add.collider(this.gibs, ground);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this));
  }

  /** Jato de sangue saindo de (x, y) na direção (dx, dy), com `count` gotas */
  spray(x: number, y: number, dx: number, dy: number, count: number, color: number) {
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    for (let i = 0; i < count; i++) {
      if (this.drops.length >= MAX_DROPS) this.drops.shift();
      const speed = Phaser.Math.Between(80, 380);
      const spread = Phaser.Math.FloatBetween(-0.7, 0.7);
      this.drops.push({
        x: x + Phaser.Math.Between(-4, 4),
        y: y + Phaser.Math.Between(-4, 4),
        vx: (ux + spread * -uy) * speed + Phaser.Math.Between(-40, 40),
        vy: (uy + spread * ux) * speed - Phaser.Math.Between(60, 220),
        color,
        life: 2500,
        size: Math.random() < 0.3 ? 3 : 2,
      });
    }
  }

  /** Corpo despedaçado: pedaços com física + muito sangue para todo lado */
  burst(x: number, y: number, count: number, color: number) {
    this.spray(x, y, 0, -1, Math.min(60, count * 5), color);
    for (let i = 0; i < count; i++) {
      const old = this.gibs.getChildren();
      if (old.length >= MAX_GIBS) this.fadeOut(old[0] as Phaser.Physics.Arcade.Image);
      const frame = i % 3 === 0 ? Phaser.Math.Between(3, 5) : Phaser.Math.Between(0, 2);
      const gib = this.gibs.create(x + Phaser.Math.Between(-10, 10), y + Phaser.Math.Between(-10, 10), 'gibs', frame) as Phaser.Physics.Arcade.Image;
      gib.setData('blood', color).setData('trail', 0);
      gib.body!.setSize(6, 6);
      gib.setVelocity(Phaser.Math.Between(-320, 320), Phaser.Math.Between(-620, -180));
      gib.setAngularVelocity(Phaser.Math.Between(-720, 720));
      gib.setScale(Phaser.Math.FloatBetween(1, 1.6));
    }
  }

  private fadeOut(gib: Phaser.Physics.Arcade.Image) {
    this.gibs.remove(gib);
    this.scene.tweens.add({ targets: gib, alpha: 0, duration: 400, onComplete: () => gib.destroy() });
  }

  private update(_t: number, delta: number) {
    const dt = delta / 1000;
    const g = this.g.clear();
    const now = this.scene.time.now;

    // Gotas: gravidade; ao entrar numa parede viram mancha
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.vy += GRAVITY * 0.8 * dt;
      const nx = d.x + d.vx * dt;
      const ny = d.y + d.vy * dt;
      d.life -= delta;
      if (this.solid(nx, ny)) {
        this.splat(d.x, d.y, d.color, d.size >= 3 ? 1.2 : 0.8);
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
      g.fillStyle(d.color).fillRect(d.x - d.size / 2, d.y - d.size / 2, d.size, d.size);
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

    // Pedaços rápidos deixam rastro
    for (const obj of this.gibs.getChildren()) {
      const gib = obj as Phaser.Physics.Arcade.Image;
      const b = gib.body as Phaser.Physics.Arcade.Body;
      if (b.blocked.down) gib.setAngularVelocity(gib.body!.velocity.x * 2);
      if (Math.hypot(b.velocity.x, b.velocity.y) < 120) continue;
      const t = (gib.getData('trail') as number) - delta;
      gib.setData('trail', t);
      if (t > 0 || this.drops.length >= MAX_DROPS) continue;
      gib.setData('trail', 50);
      this.drops.push({ x: gib.x, y: gib.y, vx: b.velocity.x * 0.2, vy: b.velocity.y * 0.2, color: gib.getData('blood') as number, life: 1500, size: 2 });
    }

    for (const rt of this.dirty) rt.render();
    this.dirty.clear();
  }

  private solid(x: number, y: number) {
    return !!this.ground.getTileAtWorldXY(x, y)?.collides;
  }

  /** Carimba uma mancha permanente na textura do pedaço do mapa */
  private splat(x: number, y: number, color: number, scale: number) {
    const cx = Math.floor(x / CHUNK);
    const cy = Math.floor(y / CHUNK);
    const key = `${cx},${cy}`;
    let rt = this.chunks.get(key);
    if (!rt) {
      rt = this.scene.add.renderTexture(cx * CHUNK, cy * CHUNK, CHUNK, CHUNK).setOrigin(0).setDepth(DECAL_DEPTH);
      this.chunks.set(key, rt);
    }
    rt.stamp('splat', Phaser.Math.Between(0, 3), x - cx * CHUNK, y - cy * CHUNK, {
      tint: color,
      alpha: Phaser.Math.FloatBetween(0.75, 1),
      angle: Phaser.Math.Between(0, 359),
      scale,
    });
    this.dirty.add(rt);
  }
}
