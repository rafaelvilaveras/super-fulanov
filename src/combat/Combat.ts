import Phaser from 'phaser';
import type { WeaponDef } from '../data/weapons';
import { Missile } from '../entities/Missile';
import type { Fx } from '../systems/Fx';
import { bodiesOverlap, bodyContains, HEAD_MULT, isHead, type Hit, type Target } from './types';
import { VisualRenderer, type Visual } from './visuals';

/** Empurrão: px/s por ponto de dano (vezes o multiplicador da arma), com teto */
const KNOCK_PER_DAMAGE = 4;
const KNOCK_MAX = 450;
const TRACE_STEP = 2;
/** Distância da empunhadura até a ponta do cano (onde nascem projéteis e faíscas) */
const BARREL = 9;

export type Shooter = Target & { x: number; y: number };

interface TraceResult {
  x: number;
  y: number;
  target: Target | null;
  wall: boolean;
  /** Alvos atravessados, em ordem (só com `pierce`) */
  passed: Target[];
  /** Altura em que o primeiro alvo atravessado foi atingido */
  firstY: number;
}

const r = Math.round;

/**
 * Regras de dano e disparo de todas as armas, para todos os alvos da cena.
 * Eventos: `hit` (alvo, golpe, morreu?) e `visual` (efeito já desenhado, para repassar na rede).
 */
export class Combat extends Phaser.Events.EventEmitter {
  readonly targets = new Set<Target>();
  readonly missiles: Phaser.Physics.Arcade.Group;
  private visuals: VisualRenderer;

  constructor(
    scene: Phaser.Scene,
    private ground: Phaser.Tilemaps.TilemapLayer,
    fx: Fx,
  ) {
    super();
    this.visuals = new VisualRenderer(scene, fx);
    this.missiles = scene.physics.add.group({ classType: Missile, maxSize: 64 });
    // Granadas quicam na parede; o resto explode/some
    scene.physics.add.collider(this.missiles, ground, (m) => {
      const missile = m as Missile;
      if (!missile.def.bounce) this.impact(missile, null);
    });
  }

  /** Dispara a arma. Retorna se gastou munição (a Serra só gasta quando acerta). */
  fire(shooter: Shooter, def: WeaponDef, x: number, y: number, angle: number): boolean {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const mx = x + dx * BARREL;
    const my = y + dy * BARREL;
    // O feixe tem som contínuo próprio
    if (def.kind !== 'beam') this.show({ k: 'shot', w: def.id, x: r(mx), y: r(my), dx, dy });

    switch (def.kind) {
      case 'projectile': {
        const m = this.missiles.get() as Missile | null;
        if (!m) return false; // limite de projéteis no mundo
        m.onExpire = (expired) => (expired.def.splash ? this.impact(expired, null) : expired.kill());
        m.fire(shooter, def, mx, my, angle);
        return true;
      }

      case 'hitscan': {
        const spread = Phaser.Math.DegToRad(def.spread ?? 0);
        for (let i = 0; i < (def.pellets ?? 1); i++) {
          const a = angle + spread * Phaser.Math.FloatBetween(-1, 1);
          const tr = this.trace(x, y, a, def.range ?? 400, shooter);
          if (tr.target) {
            const head = isHead(tr.target, tr.y);
            this.apply(tr.target, def.damage, def.damage, Math.cos(a), Math.sin(a), shooter, def, false, false, head);
          }
          else if (tr.wall) this.show({ k: 'spark', x: r(tr.x), y: r(tr.y) });
          const rail = def.id === 'rail';
          this.show({ k: 'tracer', x1: r(mx), y1: r(my), x2: r(tr.x), y2: r(tr.y), c: def.color, w: rail ? 2 : 1, d: rail ? 450 : 70 });
        }
        return true;
      }

      case 'beam': {
        // Atravessa os alvos até a parede; cada alvo já atravessado reduz o dano dos de trás
        const tr = this.trace(x, y, angle, def.range ?? 100, shooter, true);
        // Cabeça só conta no primeiro alvo; os de trás levam o dano normal reduzido
        tr.passed.forEach((t, i) => {
          const damage = Math.max(1, Math.round(def.damage * (def.pierce ?? 1) ** i));
          this.apply(t, damage, damage, dx, dy, shooter, def, false, false, i === 0 && isHead(t, tr.firstY));
        });
        this.show({ k: 'beam', x1: r(mx), y1: r(my), x2: r(tr.x), y2: r(tr.y), c: def.color });
        return true;
      }

      case 'melee': {
        // Lâmina logo à frente do canhão
        const reach = def.range ?? 16;
        const bx = x + dx * reach * 0.6;
        const by = y + dy * reach * 0.6;
        this.show({ k: 'spark', x: r(bx), y: r(by) });
        for (const t of this.targets) {
          if (t === shooter || !t.alive) continue;
          const c = closestPoint(t.body, bx, by);
          if (Math.hypot(c.x - bx, c.y - by) > reach / 2) continue;
          this.apply(t, 0, 0, dx, dy, shooter, def, true);
          return true;
        }
        return false;
      }
    }
  }

  /** Projéteis encostando em alvos (chamar no update da cena). */
  update() {
    for (const m of this.missiles.getChildren() as Missile[]) {
      if (!m.active) continue;
      for (const t of this.targets) {
        if (t === m.owner || !t.alive || !bodiesOverlap(m.body, t.body)) continue;
        this.impact(m, t);
        break;
      }
    }
  }

  /** Linha reta até a primeira parede ou alvo (com `pierce`, atravessa alvos e só para na parede). */
  trace(x: number, y: number, angle: number, range: number, ignore: Target | null, pierce = false): TraceResult {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const passed: Target[] = [];
    let firstY = y;
    for (let d = 0; d <= range; d += TRACE_STEP) {
      const px = x + dx * d;
      const py = y + dy * d;
      if (this.solidAt(px, py)) return { x: px, y: py, target: null, wall: true, passed, firstY };
      for (const t of this.targets) {
        if (t === ignore || !t.alive || passed.includes(t) || !bodyContains(t.body, px, py)) continue;
        if (!pierce) return { x: px, y: py, target: t, wall: false, passed, firstY: py };
        if (!passed.length) firstY = py;
        passed.push(t);
      }
    }
    return { x: x + dx * range, y: y + dy * range, target: null, wall: false, passed, firstY };
  }

  private solidAt(x: number, y: number) {
    return !!this.ground.getTileAtWorldXY(x, y)?.collides;
  }

  private wallBetween(x1: number, y1: number, x2: number, y2: number) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    for (let d = 4; d < dist; d += 4) {
      if (this.solidAt(x1 + ((x2 - x1) * d) / dist, y1 + ((y2 - y1) * d) / dist)) return true;
    }
    return false;
  }

  /** Projétil acertou um alvo (ou a parede, com target null). */
  private impact(m: Missile, target: Target | null) {
    const { def, owner, x, y } = m;
    const vx = m.body.velocity.x;
    const vy = m.body.velocity.y;
    m.kill();
    if (target) {
      const len = Math.hypot(vx, vy) || 1;
      const head = isHead(target, m.body.center.y);
      this.apply(target, def.damage, def.damage, vx / len, vy / len, owner, def, !!def.instakill, false, head);
    }
    if (def.splash) this.explode(x, y, def, owner, target);
    else if (!target) this.show({ k: 'spark', x: r(x), y: r(y), snd: true });
  }

  /** Dano em área: cai com a distância, não atravessa parede. Pega quem atirou também (dano inteiro). */
  private explode(x: number, y: number, def: WeaponDef, owner: Target | null, direct: Target | null) {
    const { damage, radius } = def.splash!;
    for (const t of this.targets) {
      if (!t.alive || t === direct) continue;
      const c = closestPoint(t.body, x, y);
      const d = Math.hypot(c.x - x, c.y - y);
      if (d >= radius || this.wallBetween(x, y, t.body.center.x, t.body.center.y)) continue;
      const full = Math.round(damage * (1 - d / radius));
      const ox = t.body.center.x - x;
      const oy = t.body.center.y - y;
      const len = Math.hypot(ox, oy);
      const [kx, ky] = len < 1 ? [0, -1] : [ox / len, oy / len];
      this.apply(t, full, full, kx, ky, owner, def, !!def.instakill, true);
    }
    this.show({ k: 'boom', x: r(x), y: r(y), r: radius, c: def.color });
  }

  private apply(
    target: Target,
    damage: number,
    knockDamage: number,
    dirX: number,
    dirY: number,
    attacker: Target | null,
    def: WeaponDef,
    instakill = false,
    splash = false,
    head = false,
  ) {
    const scale = attacker?.damageScale ?? 1;
    const k = Math.min(KNOCK_MAX, knockDamage * scale * KNOCK_PER_DAMAGE * def.knockback);
    const hit: Hit = { damage: damage * scale * (head ? HEAD_MULT : 1), instakill, kx: dirX * k, ky: dirY * k, attacker, weapon: def.id, splash, head };
    const died = target.takeHit(hit);
    this.emit('hit', target, hit, died);
  }

  /** Desenha um efeito e avisa quem repassa pela rede. */
  show(v: Visual) {
    this.visuals.render(v);
    this.emit('visual', v);
  }

}

function closestPoint(b: Phaser.Physics.Arcade.Body, x: number, y: number) {
  return { x: Phaser.Math.Clamp(x, b.x, b.right), y: Phaser.Math.Clamp(y, b.y, b.bottom) };
}
