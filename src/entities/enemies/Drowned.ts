import Phaser from 'phaser';
import type { Hit } from '../../combat/types';
import { MONSTER_ATTACKS, MONSTERS } from '../../data/monsters';
import { GLOW_DEPTH, lightingOf } from '../../systems/Lighting';
import { AimLine } from './aimLine';
import { Enemy, type EnemyContext } from './Enemy';

// Monstros do Ato 2 (Cidade afogada). Cada um tem um jeito próprio, diferente dos do Ato 1:
// agarrar e prender, casca que fecha, descarga em área, emboscada, torreta, grito que empurra e isca na escuridão.

/** Anel que cresce e some (descarga da água-viva, grito) */
export function ring(scene: Phaser.Scene, x: number, y: number, radius: number, color: number, ms = 260) {
  const g = scene.add.graphics().setDepth(GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD);
  const st = { r: radius * 0.2 };
  scene.tweens.add({
    targets: st,
    r: radius,
    duration: ms,
    ease: 'Quad.out',
    onUpdate: (tw) => g.clear().lineStyle(2 + 3 * (1 - tw.progress), color, 0.8 * (1 - tw.progress)).strokeCircle(x, y, st.r),
    onComplete: () => g.destroy(),
  });
}

/** Afogado: arrasta-se até o jogador e o agarra: o golpe prende (deixa lento) por um tempo. */
export class Drowned extends Enemy {
  private cooldown = 0;
  private busy = false;
  private lostTimer = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'drowned', ctx);
    this.play('drowned-walk');
  }

  protected think(_t: number, delta: number) {
    const s = MONSTERS.drowned;
    this.cooldown -= delta;
    if (this.busy) return;
    if (this.seesPlayer(s.sight)) this.lostTimer = 2500;
    else this.lostTimer -= delta;
    if (this.lostTimer <= 0) {
      this.patrol(s.speed * 0.5);
      return;
    }
    this.face();
    const dist = Math.abs(this.player.x - this.x);
    if (dist <= s.reach && this.cooldown <= 0 && Math.abs(this.player.y - this.y) < 48) return this.grab();
    this.body.setVelocityX(!this.edgeAhead && !this.hitWall ? this.dir * s.speed : 0);
    this.play('drowned-walk', true);
  }

  private grab() {
    const s = MONSTERS.drowned;
    this.busy = true;
    this.body.setVelocityX(0);
    this.play('drowned-grab');
    this.scene.time.delayedCall(s.windup, () => {
      if (this.dead) return;
      const p = this.player;
      const ahead = (p.x - this.x) * this.dir;
      if (!p.dead && ahead > -8 && ahead <= s.reach + 12 && Math.abs(p.y - this.y) < 48) {
        p.contactHit(this.x, s.grab);
        p.slow(s.slow);
      }
      this.scene.time.delayedCall(350, () => {
        this.busy = false;
        this.cooldown = s.cooldown;
        if (!this.dead) this.play('drowned-walk');
      });
    });
  }
}

/** Caranguejo-sino: anda protegido pelo sino (quase não leva dano); abre para dar o bote e fica exposto. */
export class BellCrab extends Enemy {
  private cooldown = 600;
  private open = false;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'crab', ctx);
    this.play('crab-walk');
  }

  override takeHit(hit: Hit) {
    // Fechado, o sino segura quase tudo (explosão inteira passa)
    if (!this.open && !hit.splash && !hit.instakill) {
      hit = { ...hit, damage: Math.max(1, Math.round(hit.damage * MONSTERS.crab.closedMult)) };
      this.ctx.combat.show({ k: 'spark', x: Math.round(this.x), y: Math.round(this.y - 26), snd: true });
    }
    return super.takeHit(hit);
  }

  protected think(_t: number, delta: number) {
    const s = MONSTERS.crab;
    this.cooldown -= delta;
    if (this.open) return;
    if (!this.seesPlayer(s.sight)) {
      this.patrol(s.speed * 0.5);
      return;
    }
    this.face();
    const dist = Math.abs(this.player.x - this.x);
    if (dist <= s.reach && this.cooldown <= 0) return this.snap();
    // Anda de lado, rápido, até a distância do bote
    this.body.setVelocityX(!this.edgeAhead && !this.hitWall ? this.dir * s.speed : 0);
    this.play('crab-walk', true);
  }

  private snap() {
    const s = MONSTERS.crab;
    this.open = true;
    this.body.setVelocityX(0);
    this.play('crab-open');
    this.scene.time.delayedCall(s.windup, () => {
      if (this.dead) return;
      this.play('crab-snap');
      const p = this.player;
      const ahead = (p.x - this.x) * this.dir;
      if (!p.dead && ahead > -6 && ahead <= s.reach + 14 && Math.abs(p.y - this.y) < 44) p.contactHit(this.x, s.snap);
      // Fica aberto um tempo depois do golpe: a hora de acertar
      this.scene.time.delayedCall(s.open, () => {
        this.open = false;
        this.cooldown = s.cooldown;
        if (!this.dead) this.play('crab-walk');
      });
    });
  }
}

/** Água-viva: flutua devagar; com o jogador perto, acende e solta uma descarga em volta. */
export class Jelly extends Enemy {
  private cooldown = 800;
  private charging = false;
  private readonly homeY: number;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y - 40, 'jelly', ctx);
    this.homeY = y - 40;
    this.body.setAllowGravity(false);
    this.play('jelly-float');
  }

  override afterGroup() {
    this.body.setAllowGravity(false);
  }

  protected think(time: number, delta: number) {
    const s = MONSTERS.jelly;
    this.cooldown -= delta;
    const p = this.player;
    if (this.charging) {
      this.body.setVelocity(0, 0);
      return;
    }
    // Sobe e desce no lugar; vê o jogador e vai devagar até ele
    const dx = p.x - this.x;
    const near = !p.dead && Math.abs(dx) < 260 && Math.abs(p.body.center.y - this.y) < 200;
    const ty = (near ? p.body.center.y + 10 : this.homeY) + Math.sin(time / 500) * 14;
    this.body.setVelocity(near ? Math.sign(dx) * s.speed : 0, Phaser.Math.Clamp((ty - this.y) * 2, -s.speed, s.speed));
    if (near) this.face();
    if (near && Math.hypot(dx, p.body.center.y - (this.y - 16)) < s.range && this.cooldown <= 0) this.discharge();
  }

  private discharge() {
    const s = MONSTERS.jelly;
    this.charging = true;
    this.play('jelly-charge');
    this.scene.time.delayedCall(s.windup, () => {
      this.charging = false;
      this.cooldown = s.cooldown;
      if (this.dead) return;
      this.play('jelly-float');
      const cx = this.x;
      const cy = this.y - 18;
      ring(this.scene, cx, cy, s.radius, 0xc8fff4);
      const p = this.player;
      if (!p.dead && Math.hypot(p.x - cx, p.body.center.y - cy) < s.radius) p.contactHit(cx, s.pulse);
    });
  }
}

/** Enguia: escondida num buraco (não leva tiro); dá o bote quando o jogador passa na frente e volta. */
export class Eel extends Enemy {
  private cooldown = 0;
  private phase: 'hidden' | 'out' | 'back' = 'hidden';
  private readonly homeX: number;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y - 4, 'eel', ctx);
    this.homeX = x;
    this.body.setAllowGravity(false);
    this.play('eel-hidden');
  }

  override afterGroup() {
    this.body.setAllowGravity(false);
  }

  /** Escondida: tiros passam e não machuca no contato */
  override get alive() {
    return !this.dead && this.phase !== 'hidden';
  }

  protected think(_t: number, delta: number) {
    const s = MONSTERS.eel;
    this.cooldown -= delta;
    const p = this.player;
    if (this.phase === 'hidden') {
      this.body.setVelocity(0, 0);
      const dx = p.x - this.x;
      if (!p.dead && this.cooldown <= 0 && Math.abs(dx) < s.range && Math.abs(p.body.center.y - this.y) < 48) {
        this.dir = dx > 0 ? 1 : -1;
        this.phase = 'out';
        this.play('eel-lunge');
        this.body.setVelocityX(this.dir * s.lunge);
        this.scene.time.delayedCall(s.out, () => {
          if (!this.dead) this.phase = 'back';
        });
      }
      return;
    }
    if (this.phase === 'out') {
      if (this.hitWall) this.body.setVelocityX(0);
      return;
    }
    // Volta para o buraco
    const back = this.homeX - this.x;
    if (Math.abs(back) < 8) {
      this.body.reset(this.homeX, this.y);
      this.phase = 'hidden';
      this.cooldown = s.cooldown;
      this.play('eel-hidden');
      return;
    }
    this.body.setVelocityX(Math.sign(back) * s.lunge * 0.5);
  }
}

/** Craca: torreta presa ao chão; abre e dispara um leque de espinhos de osso. */
export class Barnacle extends Enemy {
  private cooldown = 1200;
  private firing = false;
  private readonly aim: AimLine;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'barnacle', ctx);
    this.body.setImmovable(true);
    this.play('barnacle-closed');
    this.aim = new AimLine(scene, () => ({ x: this.x, y: this.y - 26 }), () => this.player.body.center, 560);
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.aim.destroy());
  }

  protected override die() {
    this.aim.hide();
    super.die();
  }

  protected think(_t: number, delta: number) {
    const s = MONSTERS.barnacle;
    this.cooldown -= delta;
    this.body.setVelocityX(0);
    if (this.firing) {
      this.aim.update();
      return;
    }
    const p = this.player;
    const sees = !p.dead && Math.hypot(p.x - this.x, p.y - this.y) < s.sight && this.ctx.combat.clearLine(this.x, this.y - 26, p.x, p.body.center.y);
    if (sees) this.face();
    if (!sees || this.cooldown > 0 || !this.onScreen || !this.claimAttack()) return;
    this.firing = true;
    this.play('barnacle-open');
    this.aim.start(s.windup);
    this.scene.time.delayedCall(s.windup, () => {
      this.firing = false;
      this.cooldown = s.cooldown;
      this.aim.hide();
      this.releaseAttack();
      if (this.dead) return;
      this.play('barnacle-fire');
      this.scene.time.delayedCall(250, () => !this.dead && this.play('barnacle-closed'));
      for (const off of [-0.18, 0, 0.18]) this.ctx.combat.launch(this, MONSTER_ATTACKS.spine, this.x, this.y - 26, this.aim.angle + off);
    });
  }
}

/** Carpideira afogada: flutua longe e grita: a onda de som atravessa o ar e empurra o jogador para trás. */
export class Banshee extends Enemy {
  private cooldown = 1500;
  private screaming = false;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y - 30, 'banshee', ctx);
    this.body.setAllowGravity(false);
    this.play('banshee-float');
  }

  override afterGroup() {
    this.body.setAllowGravity(false);
  }

  protected think(time: number, delta: number) {
    const s = MONSTERS.banshee;
    this.cooldown -= delta;
    const p = this.player;
    if (this.screaming) {
      this.body.setVelocity(0, 0);
      return;
    }
    const dist = Math.hypot(p.x - this.x, p.y - this.y);
    const sees = !p.dead && dist < s.sight && this.ctx.combat.clearLine(this.x, this.y - 20, p.x, p.body.center.y);
    // Mantém distância na mesma altura do jogador
    const side = this.x < p.x ? -1 : 1;
    const tx = sees ? p.x + side * 260 : this.x;
    const ty = (sees ? p.y - 30 : this.y) + Math.sin(time / 350) * 6;
    const dx = tx - this.x;
    const dy = ty - this.y;
    const len = Math.hypot(dx, dy) || 1;
    const v = Math.min(s.speed, len * 2);
    this.body.setVelocity((dx / len) * v, (dy / len) * v);
    if (sees) this.face();
    if (sees && this.cooldown <= 0 && this.onScreen && this.claimAttack()) this.scream();
  }

  private scream() {
    const s = MONSTERS.banshee;
    this.screaming = true;
    this.play('banshee-scream');
    ring(this.scene, this.x + this.dir * 10, this.y - 30, 26, 0xe8fffa, s.windup);
    this.scene.time.delayedCall(s.windup, () => {
      this.screaming = false;
      this.cooldown = s.cooldown;
      this.releaseAttack();
      if (this.dead) return;
      this.play('banshee-float');
      const angle = Math.atan2(this.player.body.center.y - (this.y - 30), this.player.x - this.x);
      this.ctx.combat.launch(this, MONSTER_ATTACKS.shriek, this.x + this.dir * 12, this.y - 30, angle);
    });
  }
}

/** Pescador abissal: no escuro só se vê a isca acesa; persegue devagar e dá uma mordida pesada. */
export class Angler extends Enemy {
  private cooldown = 0;
  private busy = false;
  private lostTimer = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'angler', ctx);
    this.play('angler-walk');
    // A isca acesa abre um pouco de luz na escuridão (acima da cabeça)
    lightingOf(scene)?.follow(this, () => (this.active && !this.dead ? 36 : 0), -50);
  }

  protected think(_t: number, delta: number) {
    const s = MONSTERS.angler;
    this.cooldown -= delta;
    if (this.busy) return;
    if (this.seesPlayer(s.sight, 180)) this.lostTimer = 3000;
    else this.lostTimer -= delta;
    if (this.lostTimer <= 0) {
      this.patrol(s.speed * 0.5);
      this.play('angler-walk', true);
      return;
    }
    this.face();
    const dist = Math.abs(this.player.x - this.x);
    if (dist <= s.reach && this.cooldown <= 0 && Math.abs(this.player.y - this.y) < 64) return this.bite();
    this.body.setVelocityX(!this.edgeAhead && !this.hitWall ? this.dir * s.speed : 0);
    this.play('angler-walk', true);
  }

  private bite() {
    const s = MONSTERS.angler;
    this.busy = true;
    this.body.setVelocityX(0);
    this.play('angler-open');
    this.scene.time.delayedCall(s.windup, () => {
      if (this.dead) return;
      this.play('angler-bite');
      this.body.setVelocityX(this.dir * 260); // avança na mordida
      const p = this.player;
      const ahead = (p.x - this.x) * this.dir;
      if (!p.dead && ahead > -10 && ahead <= s.reach + 30 && Math.abs(p.y - this.y) < 64) p.contactHit(this.x, s.bite);
      this.scene.time.delayedCall(380, () => {
        this.busy = false;
        this.cooldown = s.cooldown;
        if (!this.dead) {
          this.body.setVelocityX(0);
          this.play('angler-walk');
        }
      });
    });
  }
}
