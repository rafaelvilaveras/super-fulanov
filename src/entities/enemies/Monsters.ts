import Phaser from 'phaser';
import type { Hit } from '../../combat/types';
import { GRAVITY } from '../../config';
import { MONSTER_ATTACKS, MONSTERS } from '../../data/monsters';
import { play } from '../../systems/Audio';
import { Enemy, type EnemyContext } from './Enemy';

/** Larva Pútrida: rasteja e, com o jogador perto e na mesma altura, dá um bote curto. */
export class Larva extends Enemy {
  private lungeCd = 0;
  private lunging = false;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'larva', ctx);
    this.play('larva-crawl');
  }

  protected think(_t: number, delta: number) {
    const s = MONSTERS.larva;
    this.lungeCd -= delta;
    if (this.lunging) {
      if (this.onFloor && this.body.velocity.y >= 0) {
        this.lunging = false;
        this.play('larva-crawl');
      }
      return;
    }
    const p = this.player;
    if (this.lungeCd <= 0 && this.onFloor && Math.abs(p.x - this.x) < s.lungeRange && Math.abs(p.y - this.y) < 40 && !this.playerGone) {
      this.face();
      this.lunging = true;
      this.lungeCd = 1600;
      this.body.setVelocity(this.dir * s.lunge, -260);
      this.play('larva-lunge');
      this.cry('attack');
      return;
    }
    this.patrol(s.speed);
  }
}

/** Distância em que o Carniçal ergue as garras */
const CLAW_RANGE = 42;

/** Carniçal: corre atrás do jogador quando o vê e pula paredes baixas e buracos. */
export class Ghoul extends Enemy {
  private lostTimer = 0;
  private snarlIn = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'ghoul', ctx);
    this.play('ghoul-idle');
  }

  protected think(_t: number, delta: number) {
    const s = MONSTERS.ghoul;
    // Continua perseguindo um pouco depois de perder de vista
    if (this.seesPlayer(s.sight)) this.lostTimer = 1500;
    else this.lostTimer = this.playerGone ? 0 : this.lostTimer - delta;

    if (this.lostTimer <= 0) return this.rest();
    if (Math.abs(this.player.x - this.x) > 6) this.face();
    if (this.onFloor) {
      this.body.setVelocityX(this.dir * s.speed);
      // Pula a parede da frente ou o buraco (se o jogador não estiver lá embaixo)
      const playerBelow = this.player.y > this.y + 40;
      if (this.hitWall || (this.edgeAhead && !playerBelow)) this.body.setVelocityY(-s.jump);
      const near = Math.abs(this.player.x - this.x) < CLAW_RANGE && Math.abs(this.player.y - this.y) < CLAW_RANGE;
      this.play(near ? 'ghoul-claw' : 'ghoul-run', true);
      this.snarlIn -= delta;
      if (near && this.snarlIn <= 0) {
        this.snarlIn = 900;
        this.cry('attack');
      }
    } else this.play('ghoul-leap', true);
  }

  /** Sem ninguém à vista: volta andando para onde estava e espera */
  private rest() {
    if (!this.onFloor) return;
    const back = this.homeX - this.x;
    const stuck = this.hitWall || this.edgeAhead || this.wardAhead;
    if (Math.abs(back) > 24) this.dir = back > 0 ? 1 : -1;
    const walk = Math.abs(back) > 24 && !stuck;
    this.body.setVelocityX(walk ? this.dir * MONSTERS.ghoul.speed * 0.4 : 0);
    this.play(walk ? 'ghoul-run' : 'ghoul-idle', true);
    this.anims.timeScale = walk ? 0.4 : 1;
  }

  protected onHurt(hit: Hit) {
    this.lostTimer = 2500; // apanhou: vai atrás de quem atirou
    this.body.velocity.x += hit.kx * 0.4;
  }
}

/** Cuspidor: anda devagar até ficar a uma distância boa e cospe ácido em arco. */
export class Spitter extends Enemy {
  private cooldown = 1000;
  private spitting = false;
  /** Boca aberta por um instante depois do disparo (ms) */
  private spat = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'spitter', ctx);
    this.play('spitter-idle');
  }

  protected think(_t: number, delta: number) {
    const s = MONSTERS.spitter;
    this.cooldown -= delta;
    this.spat -= delta;
    if (this.spitting) return;
    const sees = this.seesPlayer(s.range, 220);
    if (!sees) {
      this.patrol(s.speed);
      this.pose();
      return;
    }
    this.face();
    const dist = Math.abs(this.player.x - this.x);
    // Chega perto até ~260 px; mais perto que isso, fica parado cuspindo
    this.body.setVelocityX(dist > 260 && !this.edgeAhead ? this.dir * s.speed : 0);
    this.pose();
    // Só cospe de dentro da tela e na sua vez (no máximo 2 monstros atacando ao mesmo tempo)
    if (this.cooldown <= 0 && this.onScreen && this.claimAttack()) this.spit(dist);
  }

  private pose() {
    if (this.spat <= 0) this.play(this.body.velocity.x ? 'spitter-walk' : 'spitter-idle', true);
  }

  private spit(dist: number) {
    const s = MONSTERS.spitter;
    this.spitting = true;
    this.cooldown = s.cooldown;
    this.body.setVelocityX(0);
    this.play('spitter-swell');
    this.cry('windup');
    this.scene.time.delayedCall(280, () => {
      this.spitting = false;
      this.releaseAttack();
      if (this.dead) return;
      this.play('spitter-spit');
      this.cry('attack');
      this.spat = 220;
      // Arco de 45°: alcance d = v²/g → v = √(d·g)
      const speed = Phaser.Math.Clamp(Math.sqrt(dist * GRAVITY), 260, 560);
      const angle = this.dir > 0 ? -Math.PI / 4 : (-3 * Math.PI) / 4;
      this.ctx.combat.launch(this, MONSTER_ATTACKS.acid, this.x + this.dir * 18, this.y - 26, angle, speed);
    });
  }
}

/** Carcaça Alada: voa, se aproxima por cima, avisa (treme) e mergulha no jogador. */
export class Carcass extends Enemy {
  private mode: 'hover' | 'warn' | 'dive' | 'recover' = 'hover';
  private timer = 0;
  private cooldown = 800;
  private readonly home: Phaser.Math.Vector2;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y - 80, 'carcass', ctx);
    this.body.setAllowGravity(false);
    this.home = new Phaser.Math.Vector2(this.x, this.y);
    this.play('carcass-fly');
  }

  override afterGroup() {
    this.body.setAllowGravity(false);
  }

  protected think(time: number, delta: number) {
    const s = MONSTERS.carcass;
    const p = this.player;
    this.timer -= delta;
    this.cooldown -= delta;
    switch (this.mode) {
      case 'hover': {
        const sees = this.seesPlayer(s.sight, 260);
        // Paira sobre o jogador (ou em volta de casa), balançando
        const tx = sees ? p.x : this.home.x + Math.sin(time / 900) * 60;
        const ty = (sees ? p.y - 130 : this.home.y) + Math.sin(time / 300) * 8;
        const dx = tx - this.x;
        const dy = ty - this.y;
        const len = Math.hypot(dx, dy) || 1;
        const v = Math.min(s.speed * 1.6, len * 3);
        this.body.setVelocity((dx / len) * v, (dy / len) * v);
        if (Math.abs(dx) > 4) this.dir = dx > 0 ? 1 : -1;
        if (sees && this.cooldown <= 0 && Math.abs(p.x - this.x) < 180) {
          this.mode = 'warn';
          this.timer = 450;
          this.body.setVelocity(0, 0);
          this.setTint(0xff6a6a);
          this.cry('windup');
        }
        break;
      }
      case 'warn':
        this.x += Math.sin(time / 20) * 1.2; // treme antes de mergulhar
        if (this.timer <= 0) {
          this.restoreTint();
          this.mode = 'dive';
          this.timer = 900;
          this.face();
          const a = Math.atan2(p.body.center.y - this.y, p.x - this.x);
          this.body.setVelocity(Math.cos(a) * s.dive, Math.sin(a) * s.dive);
          this.play('carcass-dive');
          this.cry('attack');
        }
        break;
      case 'dive':
        if (this.timer <= 0 || this.body.blocked.down || this.body.blocked.left || this.body.blocked.right) {
          this.mode = 'recover';
          this.timer = 650;
          this.body.setVelocity(-this.dir * 40, -150);
          this.play('carcass-fly');
        }
        break;
      case 'recover':
        if (this.timer <= 0) {
          this.mode = 'hover';
          this.cooldown = 1500;
        }
        break;
    }
  }

  protected onHurt(hit: Hit) {
    this.body.velocity.x += hit.kx * 0.6;
    this.body.velocity.y += hit.ky * 0.6;
  }
}

/** Brutamontes: patrulha devagar; ao ver o jogador, prepara e investe. Batendo na parede, fica tonto. */
export class Brute extends Enemy {
  private mode: 'walk' | 'windup' | 'charge' | 'stun' = 'walk';
  private timer = 0;
  private cooldown = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'brute', ctx);
    this.play('brute-walk');
  }

  protected think(time: number, delta: number) {
    const s = MONSTERS.brute;
    this.timer -= delta;
    this.cooldown -= delta;
    switch (this.mode) {
      case 'walk':
        this.patrol(s.speed);
        this.play('brute-walk', true);
        if (this.cooldown <= 0 && this.seesPlayer(s.sight, 70)) {
          this.face();
          this.mode = 'windup';
          this.timer = 650;
          this.body.setVelocityX(0);
          this.play('brute-windup');
          this.cry('windup');
        }
        break;
      case 'windup':
        this.x += Math.sin(time / 25) * 0.8;
        if (this.timer <= 0) {
          this.mode = 'charge';
          this.timer = 1800;
          this.play('brute-charge');
          this.cry('attack');
          this.contactDamage = Math.round(s.damage * 1.25);
        }
        break;
      case 'charge':
        this.body.setVelocityX(this.dir * s.charge);
        if (this.hitWall) {
          // Pancada na parede: tonto (bom momento para atirar)
          this.mode = 'stun';
          this.timer = s.stun;
          this.body.setVelocityX(0);
          this.play('brute-stun');
          play('slam.1', this);
          this.scene.cameras.main.shake(220, 0.008);
        } else if (this.timer <= 0 || this.edgeAhead || this.wardAhead) this.endCharge();
        break;
      case 'stun':
        if (this.timer <= 0) this.endCharge();
        break;
    }
  }

  private endCharge() {
    this.mode = 'walk';
    this.cooldown = 1500;
    this.contactDamage = MONSTERS.brute.damage;
    this.body.setVelocityX(0);
  }
}
