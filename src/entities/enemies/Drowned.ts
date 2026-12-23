import Phaser from 'phaser';
import { EEL_BODY, MONSTER_FRAMES, monsterTexture } from '../../art/sprites';
import type { Hit } from '../../combat/types';
import { MONSTER_ATTACKS, MONSTERS } from '../../data/monsters';
import { play } from '../../systems/Audio';
import { fxOf, heatColor } from '../../systems/Fx';
import { lightingOf } from '../../systems/Lighting';
import { AimLine } from './aimLine';
import { Enemy, type EnemyContext } from './Enemy';

// Monstros do Ato 2 (Cidade afogada). Cada um tem um jeito próprio, diferente dos do Ato 1:
// agarrar e prender, casca que fecha, descarga em área, emboscada, torreta, grito que empurra e isca na escuridão.
// Desenhos: scripts/art/drowned.mjs.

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
    else this.lostTimer = this.playerGone ? 0 : this.lostTimer - delta;
    if (this.lostTimer <= 0) {
      this.patrol(s.speed * 0.5);
      this.stride('drowned-walk', s.speed);
      return;
    }
    this.face();
    const dist = Math.abs(this.player.x - this.x);
    if (dist <= s.reach && this.cooldown <= 0 && Math.abs(this.player.y - this.y) < 48) return this.grab();
    const walk = !this.edgeAhead && !this.hitWall;
    this.body.setVelocityX(walk ? this.dir * s.speed : 0);
    if (walk) this.stride('drowned-walk', s.speed);
    else this.play('drowned-idle', true);
  }

  private grab() {
    const s = MONSTERS.drowned;
    this.busy = true;
    this.body.setVelocityX(0);
    this.play('drowned-windup');
    this.cry('windup');
    this.scene.time.delayedCall(s.windup, () => {
      if (this.dead) return;
      this.play('drowned-grab');
      this.cry('attack');
      const p = this.player;
      const ahead = (p.x - this.x) * this.dir;
      if (!this.playerGone && ahead > -8 && ahead <= s.reach + 12 && Math.abs(p.y - this.y) < 48) {
        p.contactHit(this.x, s.grab);
        p.slow(s.slow);
      }
      this.scene.time.delayedCall(350, () => {
        this.busy = false;
        this.cooldown = s.cooldown;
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
      this.ctx.combat.show({ k: 'spark', x: Math.round(this.x), y: Math.round(this.y - 26), snd: 'bronze' });
    }
    return super.takeHit(hit);
  }

  protected think(_t: number, delta: number) {
    const s = MONSTERS.crab;
    this.cooldown -= delta;
    if (this.open) return;
    if (!this.seesPlayer(s.sight)) {
      this.patrol(s.speed * 0.5);
      this.stride('crab-walk', s.speed);
      return;
    }
    this.face();
    const dist = Math.abs(this.player.x - this.x);
    if (dist <= s.reach && this.cooldown <= 0) return this.snap();
    // Anda de lado, rápido, até a distância do bote; sem ter para onde ir, senta no chão e se fecha
    const walk = !this.edgeAhead && !this.hitWall;
    this.body.setVelocityX(walk ? this.dir * s.speed : 0);
    if (walk) this.stride('crab-walk', s.speed);
    else this.play('crab-shut', true);
  }

  private snap() {
    const s = MONSTERS.crab;
    this.open = true;
    this.body.setVelocityX(0);
    this.play('crab-open');
    this.cry('windup');
    this.scene.time.delayedCall(s.windup, () => {
      if (this.dead) return;
      this.play('crab-snap');
      this.chain('crab-bare');
      this.cry('attack');
      const p = this.player;
      const ahead = (p.x - this.x) * this.dir;
      if (!this.playerGone && ahead > -6 && ahead <= s.reach + 14 && Math.abs(p.y - this.y) < 44) p.contactHit(this.x, s.snap);
      // Fica aberto um tempo depois do golpe: a hora de acertar
      this.scene.time.delayedCall(s.open, () => {
        this.open = false;
        this.cooldown = s.cooldown;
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
    // Brilha no escuro, e bem mais quando carrega
    lightingOf(scene)?.follow(this, () => (!this.active || this.dead ? 0 : this.charging ? 40 : 22), 16, heatColor('tide'));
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
    const near = !this.playerGone && Math.abs(dx) < 260 && Math.abs(p.body.center.y - this.y) < 200;
    const ty = (near ? p.body.center.y + 10 : this.homeY) + Math.sin(time / 500) * 14;
    this.body.setVelocity(near ? Math.sign(dx) * s.speed : 0, Phaser.Math.Clamp((ty - this.y) * 2, -s.speed, s.speed));
    if (near) this.face();
    if (near && Math.hypot(dx, p.body.center.y - (this.y - 16)) < s.range && this.cooldown <= 0) this.discharge();
  }

  private discharge() {
    const s = MONSTERS.jelly;
    this.charging = true;
    this.play('jelly-charge');
    play('buildup', this);
    this.scene.time.delayedCall(s.windup, () => {
      this.charging = false;
      this.cooldown = s.cooldown;
      if (this.dead) return;
      this.play('jelly-float');
      const cx = this.x;
      const cy = this.y - 18;
      fxOf(this.scene)?.discharge(cx, cy, s.radius, 'tide');
      play('discharge', this);
      const p = this.player;
      if (!this.playerGone && Math.hypot(p.x - cx, p.body.center.y - cy) < s.radius) p.contactHit(cx, s.pulse);
    });
  }
}

/** Desenho da Enguia: meia toca (o corpo sai de dentro dela), pescoço atrás do meio da cabeça e o meio do corpo no ar */
const DEN_HALF = 15;
const NECK = 9;
const EEL_MID = 7;

/**
 * Enguia: escondida numa manilha quebrada (não leva tiro); dá o bote quando o jogador passa na frente e volta. Quem leva
 * tiro é a cabeça (este sprite); a toca e o corpo que ondula entre as duas são desenhos à parte.
 */
export class Eel extends Enemy {
  private cooldown = 0;
  private phase: 'hidden' | 'out' | 'back' = 'hidden';
  private readonly den: Phaser.GameObjects.Sprite;
  private readonly coils: Phaser.GameObjects.Image[];

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y - 4, 'eel', ctx);
    this.body.setAllowGravity(false);
    this.play('eel-lunge').setVisible(false);
    const slice = (_: unknown, i: number) =>
      scene.add.image(x, y, 'monster-eelbody', EEL_BODY.slices - 1 - i).setOrigin(0.5, EEL_BODY.mid / EEL_BODY.height).setDepth(this.depth - 0.1).setVisible(false);
    this.coils = Array.from({ length: EEL_BODY.slices }, slice);
    const [, h, feet] = MONSTER_FRAMES.eel;
    this.den = scene.add.sprite(x, y, monsterTexture('eel')).setOrigin(0.5, feet / h).setDepth(this.depth + 0.1).setFlipX(x % 64 < 32);
    this.den.play({ key: 'eel-hidden', startFrame: Math.round(x / 32) % 6 });
    lightingOf(scene)?.shade?.(...this.coils, this.den);
    // Depois da física, para o corpo não ficar para trás da cabeça
    const { POST_UPDATE } = Phaser.Scenes.Events;
    scene.events.on(POST_UPDATE, this.uncoil, this);
    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.events.off(POST_UPDATE, this.uncoil, this);
      for (const c of this.coils) c.destroy();
    });
  }

  /** Estica o corpo da toca até a cabeça: preso nas duas pontas, ondulando no meio */
  private uncoil() {
    const out = this.phase !== 'hidden';
    const long = (this.x - this.homeX) * this.dir - NECK - DEN_HALF;
    const t = this.scene.time.now / 90;
    this.coils.forEach((c, i) => {
      const at = i * EEL_BODY.width; // distância do pescoço
      const shown = out && at < long;
      c.setVisible(shown);
      if (!shown) return;
      const sway = Math.sin(t + at / 17) * 4 * Math.min(1, at / 40, (long - at) / 40);
      c.setPosition(this.x - this.dir * (NECK + at), this.y - EEL_MID + Math.round(sway)).setFlipX(this.dir < 0);
      c.setAlpha(this.alpha).setTint(this.tintTopLeft).setTintMode(this.tintMode);
    });
  }

  protected override die() {
    super.die();
    this.den.play('eel-empty');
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
      if (!this.playerGone && this.cooldown <= 0 && Math.abs(dx) < s.range && Math.abs(p.body.center.y - this.y) < 48) {
        this.dir = dx > 0 ? 1 : -1;
        this.phase = 'out';
        this.setVisible(true).play('eel-lunge');
        this.den.play('eel-empty');
        this.cry('attack');
        this.body.setVelocityX(this.dir * s.lunge);
        this.scene.time.delayedCall(s.out, () => {
          if (this.dead) return;
          this.phase = 'back';
          this.play('eel-back');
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
      this.setVisible(false);
      this.den.play('eel-hidden');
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
    const sees = !this.playerGone && Math.hypot(p.x - this.x, p.y - this.y) < s.sight && this.ctx.combat.clearLine(this.x, this.y - 26, p.x, p.body.center.y);
    if (sees) this.face();
    if (!sees || this.cooldown > 0 || !this.onScreen || !this.claimAttack()) return;
    this.firing = true;
    this.play('barnacle-open');
    this.cry('windup');
    this.aim.start(s.windup);
    this.scene.time.delayedCall(s.windup, () => {
      this.firing = false;
      this.cooldown = s.cooldown;
      this.aim.hide();
      this.releaseAttack();
      if (this.dead) return;
      this.play('barnacle-fire');
      this.cry('attack');
      this.chain('barnacle-closed');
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
    const sees = !this.playerGone && dist < s.sight && this.ctx.combat.clearLine(this.x, this.y - 20, p.x, p.body.center.y);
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
    this.play('banshee-gather');
    this.cry('windup');
    fxOf(this.scene)?.ripple(this.x + this.dir * 10, this.y - 30, 26, 'steel', s.windup);
    this.scene.time.delayedCall(s.windup, () => {
      this.screaming = false;
      this.cooldown = s.cooldown;
      this.releaseAttack();
      if (this.dead) return;
      this.play('banshee-scream');
      this.scene.time.delayedCall(450, () => !this.dead && !this.screaming && this.play('banshee-float'));
      this.cry('attack');
      const angle = Math.atan2(this.player.body.center.y - (this.y - 30), this.player.x - this.x);
      this.ctx.combat.launch(this, MONSTER_ATTACKS.shriek, this.x + this.dir * 12, this.y - 30, angle);
    });
  }
}

/** Lampião do Pescador a partir dos pés dele: à frente e para cima */
const LAMP = { ahead: 17, up: 51, r: 36, color: 0xffb650 };

/** Pescador abissal: no escuro só se vê a isca acesa; persegue devagar e dá uma mordida pesada. */
export class Angler extends Enemy {
  private cooldown = 0;
  private busy = false;
  private lostTimer = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'angler', ctx);
    this.play('angler-walk');
    // A isca é um lampião aceso, que abre um pouco de luz na escuridão
    const angler = this;
    const lamp = {
      get x() {
        return angler.x + angler.dir * LAMP.ahead;
      },
      get y() {
        return angler.y - LAMP.up;
      },
    };
    lightingOf(scene)?.follow(lamp, () => (this.active && !this.dead ? LAMP.r : 0), 0, LAMP.color);
  }

  protected think(_t: number, delta: number) {
    const s = MONSTERS.angler;
    this.cooldown -= delta;
    if (this.busy) return;
    if (this.seesPlayer(s.sight, 180)) this.lostTimer = 3000;
    else this.lostTimer = this.playerGone ? 0 : this.lostTimer - delta;
    if (this.lostTimer <= 0) {
      this.patrol(s.speed * 0.5);
      this.stride('angler-walk', s.speed);
      return;
    }
    this.face();
    const dist = Math.abs(this.player.x - this.x);
    if (dist <= s.reach && this.cooldown <= 0 && Math.abs(this.player.y - this.y) < 64) return this.bite();
    const walk = !this.edgeAhead && !this.hitWall;
    this.body.setVelocityX(walk ? this.dir * s.speed : 0);
    if (walk) this.stride('angler-walk', s.speed);
    else this.play('angler-idle', true);
  }

  private bite() {
    const s = MONSTERS.angler;
    this.busy = true;
    this.body.setVelocityX(0);
    this.play('angler-open');
    this.cry('windup');
    this.scene.time.delayedCall(s.windup, () => {
      if (this.dead) return;
      this.play('angler-bite');
      this.cry('attack');
      this.body.setVelocityX(this.dir * 260); // avança na mordida
      const p = this.player;
      const ahead = (p.x - this.x) * this.dir;
      if (!this.playerGone && ahead > -10 && ahead <= s.reach + 30 && Math.abs(p.y - this.y) < 64) p.contactHit(this.x, s.bite);
      this.scene.time.delayedCall(380, () => {
        this.busy = false;
        this.cooldown = s.cooldown;
        if (!this.dead) this.body.setVelocityX(0);
      });
    });
  }
}
