import Phaser from 'phaser';
import type { Hit } from '../../combat/types';
import { MONSTER_ATTACKS, MONSTERS } from '../../data/monsters';
import { fxOf } from '../../systems/Fx';
import { AimLine } from './aimLine';
import { Enemy, type EnemyContext } from './Enemy';

type ShooterKind = 'gunner' | 'sentry' | 'herald';
/** Altura da arma dos mortos armados (acima dos pés) */
const GUN_Y = 29;

/**
 * Morto armado (Atirador, Sentinela, Arauto): patrulha; vendo o jogador, chega até a distância dele,
 * para, mira e atira (rajada de `burst` tiros). Derruba munição ao morrer (Enemy.die).
 */
export class Shooter extends Enemy {
  private cooldown = 900;
  private busy = false;
  private readonly aim: AimLine;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext, kind: ShooterKind) {
    super(scene, x, y, kind, ctx);
    this.play(`${kind}-idle`);
    const range = (MONSTER_ATTACKS[kind] as { range?: number }).range ?? 640;
    this.aim = new AimLine(scene, () => ({ x: this.x, y: this.y - GUN_Y }), () => this.player.body.center, range);
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.aim.destroy());
  }

  protected override die() {
    this.aim.hide();
    super.die();
  }

  private get stats() {
    return MONSTERS[this.kind as ShooterKind];
  }

  protected think(_t: number, delta: number) {
    const s = this.stats;
    this.cooldown -= delta;
    if (this.busy) {
      this.body.setVelocityX(0);
      this.aim.update();
      return;
    }
    if (!this.seesPlayer(s.sight, 220)) {
      this.patrol(s.speed);
      this.anims.play(`${this.kind}-walk`, true);
      return;
    }
    this.face();
    const far = Math.abs(this.player.x - this.x) > s.keep;
    const walk = far && !this.edgeAhead && !this.hitWall;
    this.body.setVelocityX(walk ? this.dir * s.speed : 0);
    this.anims.play(`${this.kind}-${walk ? 'walk' : 'idle'}`, true);
    // Só atira de dentro da tela e na sua vez (no máximo 2 monstros atacando ao mesmo tempo)
    if (this.cooldown <= 0 && this.onScreen && this.claimAttack()) this.attack();
  }

  /** Prepara (pisca e mostra a linha de mira, que trava pouco antes) e atira na linha travada */
  private attack() {
    const s = this.stats;
    this.busy = true;
    this.body.setVelocityX(0);
    this.play(`${this.kind}-aim`);
    // Pisca antes de atirar: dá tempo de reagir
    this.setTint(0xffd24a);
    this.aim.start(s.windup);
    this.scene.time.delayedCall(s.windup, () => {
      if (this.dead) return;
      this.restoreTint();
      const angle = this.aim.angle;
      this.dir = Math.cos(angle) >= 0 ? 1 : -1;
      for (let i = 0; i < s.burst; i++) {
        this.scene.time.delayedCall(i * s.interval, () => {
          if (this.dead || this.playerGone) return;
          this.play(`${this.kind}-fire`);
          this.ctx.combat.fire(this, MONSTER_ATTACKS[this.kind as ShooterKind], this.x, this.y - GUN_Y, angle);
        });
      }
      this.scene.time.delayedCall(Math.max(250, s.burst * s.interval), () => {
        this.busy = false;
        this.cooldown = s.cooldown;
        this.aim.hide();
        this.releaseAttack();
        if (!this.dead) this.play(`${this.kind}-idle`);
      });
    });
  }
}

/** Fração da velocidade do Cavaleiro Caído na patrulha */
const PATROL = 0.6;

/**
 * Cavaleiro Caído: anda até o jogador e dá um golpe de espada (prepara, golpeia). O escudo bloqueia
 * quase todo o dano que vem de frente; explosões e golpes pelas costas passam inteiros. O Raio passa pela armadura
 * e faz o triplo de dano.
 */
export class Fallen extends Enemy {
  private cooldown = 0;
  private busy = false;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'fallen', ctx);
    this.play('fallen-walk');
  }

  override takeHit(hit: Hit) {
    const s = MONSTERS.fallen;
    // Raio na armadura de metal: dano multiplicado e o escudo não segura
    if (hit.weapon === 'lightning') return super.takeHit({ ...hit, damage: hit.damage * s.lightningMult });
    // kx empurra para longe de quem bateu: vindo da frente, empurra para trás
    const fromFront = hit.kx !== 0 && Math.sign(hit.kx) === -this.dir;
    if (!this.dead && fromFront && !hit.splash && !hit.instakill && !this.busy) {
      this.ctx.combat.show({ k: 'spark', x: Math.round(this.x + this.dir * 12), y: Math.round(this.y - 24), snd: 'shield' });
      return super.takeHit({ ...hit, damage: hit.damage * s.block, kx: hit.kx * 0.3 });
    }
    return super.takeHit(hit);
  }

  protected think(_t: number, delta: number) {
    const s = MONSTERS.fallen;
    this.cooldown -= delta;
    if (this.busy) return;
    if (!this.seesPlayer(s.sight, 120)) {
      this.patrol(s.speed * PATROL);
      this.stride('fallen-walk', s.speed);
      return;
    }
    this.face();
    const dist = Math.abs(this.player.x - this.x);
    if (dist <= s.reach && this.cooldown <= 0) return this.slash();
    const walk = dist > s.reach * 0.7 && !this.edgeAhead && !this.hitWall;
    this.body.setVelocityX(walk ? this.dir * s.speed : 0);
    if (walk) this.stride('fallen-walk', s.speed);
    else this.play('fallen-guard', true); // parado, protege-se com o escudo
  }

  private slash() {
    const s = MONSTERS.fallen;
    this.busy = true;
    this.body.setVelocityX(0);
    this.play('fallen-windup');
    this.cry('windup');
    this.scene.time.delayedCall(s.windup, () => {
      if (this.dead) return;
      this.play('fallen-slash');
      this.cry('attack');
      this.body.setVelocityX(this.dir * 120); // passo à frente no golpe
      fxOf(this.scene)?.play('swipe-blade-steel', 0, 0, { angle: this.dir > 0 ? 0 : Math.PI, follow: () => ({ x: this.x, y: this.y - 26 }) });
      const p = this.player;
      const ahead = (p.x - this.x) * this.dir;
      if (!this.playerGone && ahead > -8 && ahead <= s.reach + 10 && Math.abs(p.y - this.y) < 48) p.contactHit(this.x, s.slash);
      this.scene.time.delayedCall(320, () => {
        this.busy = false;
        this.cooldown = s.cooldown;
        if (!this.dead) this.body.setVelocityX(0);
      });
    });
  }
}

/** Espectro: flutua a uma distância do jogador, por cima, e lança orbes arcanos em linha reta. */
export class Wraith extends Enemy {
  private cooldown = 1200;
  private casting = false;
  private readonly aim: AimLine;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y - 60, 'wraith', ctx);
    this.body.setAllowGravity(false);
    this.play('wraith-float');
    this.aim = new AimLine(scene, () => ({ x: this.x + this.dir * 18, y: this.y - 30 }), () => this.player.body.center, 640);
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.aim.destroy());
  }

  protected override die() {
    this.aim.hide();
    super.die();
  }

  override afterGroup() {
    this.body.setAllowGravity(false);
  }

  protected think(time: number, delta: number) {
    const s = MONSTERS.wraith;
    const p = this.player;
    this.cooldown -= delta;
    const dist = Math.hypot(p.x - this.x, p.y - this.y);
    const sees = !this.playerGone && dist < s.sight && this.ctx.combat.clearLine(this.x, this.y - 20, p.x, p.body.center.y);
    if (sees) this.notice();
    if (this.casting) {
      this.body.setVelocity(0, 0);
      this.aim.update();
      return;
    }
    // Fica de lado e por cima do jogador, balançando; sem ver, só balança no lugar
    const side = this.x < p.x ? -1 : 1;
    const tx = sees ? p.x + side * 200 : this.x;
    const ty = (sees ? p.y - 120 : this.y) + Math.sin(time / 400) * 10;
    const dx = tx - this.x;
    const dy = ty - this.y;
    const len = Math.hypot(dx, dy) || 1;
    const v = Math.min(s.speed, len * 2);
    this.body.setVelocity((dx / len) * v, (dy / len) * v);
    if (sees) this.face();
    if (sees && this.cooldown <= 0 && this.onScreen && this.claimAttack()) this.cast();
  }

  private cast() {
    const s = MONSTERS.wraith;
    this.casting = true;
    this.play('wraith-cast');
    this.cry('windup');
    this.aim.start(s.windup);
    this.scene.time.delayedCall(s.windup, () => {
      this.casting = false;
      this.cooldown = s.cooldown;
      this.aim.hide();
      this.releaseAttack();
      if (this.dead) return;
      this.play('wraith-float');
      if (this.playerGone) return;
      this.cry('attack');
      // Sai na linha travada
      this.ctx.combat.launch(this, MONSTER_ATTACKS.orb, this.x + this.dir * 18, this.y - 30, this.aim.angle);
    });
  }
}
