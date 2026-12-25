import { GHOST_ALPHA, type Phantom as Stats } from '../../../data/bosses';
import { fxOf } from '../../../systems/Fx';
import { during, type Script } from '../../../systems/Script';
import { rules } from '../../../systems/Settings';
import type { Missile } from '../../Missile';
import { TELL_MS } from '../Enemy';
import type { FormBoss } from '../FormBoss';
import { Brain } from './Brain';

type Move = 'volley' | 'ring' | 'souls' | 'dive';

/** Com esta fração da vida ele se desespera: rajadas maiores e mergulhos em sequência */
const FURY = 0.35;
/** Onde paira em relação ao jogador (px) e com que velocidade */
const HOVER = { side: 220, up: 94, speed: 220 } as const;
/** Volta das almas: raio (px) e giro (rad/ms) */
const ORBIT = { r: 62, turn: 0.0044 } as const;
const TAU = Math.PI * 2;

/** Forma 3 dos chefes: fantasma que paira por cima do jogador, atira e mergulha; só ele morre de verdade */
export class Phantom extends Brain<Move> {
  private furious = false;

  constructor(
    boss: FormBoss,
    private readonly stats: Stats,
  ) {
    super(boss);
  }

  protected perform(move: Move) {
    this.boss.face();
    return this[move]();
  }
  protected override settle() {
    super.settle();
    this.boss.setAlpha(GHOST_ALPHA);
    this.rest = this.furious ? 480 : 850;
  }

  protected weights() {
    const near = this.gap.dx < 280;
    return { volley: 2, ring: near ? 2 : 1, souls: 1.6, dive: this.furious ? 2.6 : 1.8 };
  }

  protected roam(time: number) {
    const { boss } = this;
    const { player } = boss;
    boss.face();
    boss.pose('float');
    const side = boss.x < player.x ? -1 : 1;
    const to = boss.within(player.x + side * HOVER.side, player.y - HOVER.up + Math.sin(time / 380) * 14);
    const [dx, dy] = [to.x - boss.x, to.y - boss.y];
    const far = Math.hypot(dx, dy) || 1;
    const v = Math.min(HOVER.speed, far * 2.5);
    boss.body.setVelocity((dx / far) * v, (dy / far) * v);
  }

  override hurt() {
    if (this.furious || this.left > FURY + rules().fury) return;
    this.furious = true;
    this.rest = 0;
    this.boss.cry('alert', 0.8);
    this.boss.shock(120, 420);
  }
  override get tint() {
    return this.furious ? (this.stats.heat === 'hex' ? 0xffb8e0 : 0xb8ffe8) : 0xffffff;
  }

  /** Vai parando enquanto prepara o golpe */
  private *drift(ms: number, step?: (k: number, dt: number) => void): Script {
    const { velocity } = this.boss.body;
    yield* during(ms, (k, dt) => {
      velocity.scale(Math.exp(-dt / 160));
      step?.(k, dt);
    });
  }

  // ---------- golpes ----------
  /** Rajadas em leque, miradas no jogador */
  private *volley(): Script {
    const { boss, stats } = this;
    boss.pose('gather');
    boss.cry('windup');
    yield* this.drift(this.ready(550));
    for (let n = this.furious ? 3 : 2; n > 0 && !boss.player.dead; n--) {
      boss.face();
      boss.pose('cast', true);
      boss.cry('attack');
      const from = { x: boss.x + boss.dir * 20, y: boss.y - boss.body.height * 0.7 };
      const to = boss.player.body.center;
      const aim = Math.atan2(to.y - from.y, to.x - from.x);
      for (let i = -2; i <= 2; i++) boss.ctx.combat.launch(boss, stats.shot, from.x, from.y, aim + i * 0.19);
      yield* this.drift(450);
    }
  }

  /** Anéis de tiros em volta; cada um fecha os buracos do anterior */
  private *ring(): Script {
    const { boss, stats } = this;
    boss.pose('gather');
    boss.cry('windup');
    const { center } = boss.body;
    const windup = this.ready(650);
    fxOf(boss.scene)?.ripple(center.x, center.y, 90, stats.heat, windup);
    yield* this.drift(windup);
    const count = 12;
    for (let n = 0; n < (this.furious ? 3 : 2); n++) {
      boss.pose('cast', true);
      boss.cry('attack');
      for (let i = 0; i < count; i++) boss.ctx.combat.launch(boss, stats.ring, center.x, center.y, ((i + (n % 2) / 2) * TAU) / count);
      yield* this.drift(500);
    }
  }

  /** Almas que giram em volta dele e partem uma a uma, cada uma mirada na hora */
  private *souls(): Script {
    const { boss, stats } = this;
    // Uma definição só destas: reconhece as almas entre os projéteis reaproveitados
    const def = { ...stats.soul };
    const mine = (m: Missile | null): m is Missile => !!m?.active && m.def === def;
    const count = this.furious ? 8 : 6;
    boss.pose('gather');
    boss.cry('windup');
    const { center } = boss.body;
    const ring = Array.from({ length: count }, (_, i) => ({ at: (i / count) * TAU, m: boss.ctx.combat.launch(boss, def, center.x, center.y, 0) }));
    let turn = 0;
    const orbit = (r: number, dt: number) => {
      turn += dt * ORBIT.turn;
      for (const { at, m } of ring) {
        if (!mine(m)) continue;
        const a = at + turn;
        m.body.reset(center.x + Math.cos(a) * r, center.y + Math.sin(a) * r);
        m.body.setVelocity(-Math.sin(a), Math.cos(a)); // só para o desenho olhar para onde gira
      }
    };
    yield* this.drift(800, (k, dt) => orbit(16 + (ORBIT.r - 16) * k, dt));
    while (ring.length) {
      const { m } = ring.shift()!;
      if (mine(m) && !boss.player.dead) {
        boss.face();
        boss.pose('cast', true);
        if (ring.length % 2) boss.cry('attack', 0.6);
        const to = boss.player.body.center;
        const a = Math.atan2(to.y - m.y, to.x - m.x);
        m.body.setVelocity(Math.cos(a) * def.speed!, Math.sin(a) * def.speed!);
      }
      yield* this.drift(this.furious ? 150 : 210, (_k, dt) => orbit(ORBIT.r, dt));
    }
    yield* this.drift(260);
  }

  /** Some, reaparece do outro lado e mergulha no jogador; desesperado, três vezes seguidas */
  private *dive(): Script {
    const { boss, stats } = this;
    const { player, body } = boss;
    const fx = fxOf(boss.scene);
    for (let n = 0; n < (this.furious ? 3 : 1) && !player.dead; n++) {
      body.setVelocity(0, 0);
      yield* during(240, (k) => void boss.setAlpha(GHOST_ALPHA * (1 - k)));
      const side = boss.x < player.x ? 1 : -1;
      const to = boss.within(player.x + side * 240, player.y - 122);
      body.reset(to.x, to.y);
      boss.face();
      boss.pose('gather');
      boss.cry('windup');
      const ready = this.ready(n ? 400 : 540);
      let told = false;
      yield* during(ready, (k) => {
        boss.setAlpha(GHOST_ALPHA * Math.min(1, (k * ready) / 240));
        if (told || (1 - k) * ready > TELL_MS) return;
        told = true;
        boss.tell(16, 56);
      });
      boss.pose('dive');
      boss.cry('attack');
      boss.contactDamage = stats.dive.damage;
      const a = Math.atan2(player.y + 10 - boss.y, player.x - boss.x);
      body.setVelocity(Math.cos(a) * stats.dive.speed, Math.sin(a) * stats.dive.speed);
      yield* during(620, () => {
        fx?.pixels.mote({
          kind: 'mote',
          heat: stats.heat,
          x: body.center.x - Math.cos(a) * 20,
          y: body.center.y + (Math.random() - 0.5) * 50,
          vx: 0,
          vy: -20,
          life: 420,
          size: Math.random() < 0.3 ? 2 : 1,
        });
      });
      boss.contactDamage = stats.damage;
      yield* this.drift(200);
    }
  }
}
