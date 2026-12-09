import Phaser from 'phaser';
import { MONSTER_ATTACKS, MONSTERS } from '../../data/monsters';
import { sfx } from '../../systems/Audio';
import type { Area } from '../../systems/Rooms';
import { Enemy, type EnemyContext } from './Enemy';

/** HUD do chefe (registry): nome e vida; null quando não há luta */
export const HUD_BOSS = 'hudBoss';
export interface HudBoss {
  name: string;
  hp: number;
  max: number;
}

type Attack = 'slam' | 'vomit' | 'charge' | 'summon' | 'rain';

/**
 * A Abominação, chefe da campanha. Dorme até `wake` (gatilho da arena).
 * Fase 1 (vida > 66%): pancada com onda de choque no chão, vômito de ácido em leque, investida.
 * Fase 2 (> 33%): mais rápida e invoca larvas. Fase 3: enfurecida, faz desabar pedras do teto.
 */
export class Abomination extends Enemy {
  protected instakillImmune = true;
  private awake = false;
  private busy = false;
  private cooldown = 1500;
  private last: Attack | null = null;
  private phase = 1;
  private charging = false;
  private arena: Area | null = null;
  private minions: Enemy[] = [];

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'abomination', ctx);
    this.play('abomination-idle');
  }

  /** Começa a luta (o gatilho da arena chama) */
  wake(arena: Area) {
    if (this.awake) return;
    this.awake = true;
    this.arena = arena;
    this.roar();
    this.updateHud();
  }

  protected think(_t: number, delta: number) {
    if (!this.awake) return;
    if (!this.busy) {
      this.face();
      // Entre os ataques, anda devagar na direção do jogador
      const far = Math.abs(this.player.x - this.x) > 220;
      this.body.setVelocityX(far ? this.dir * MONSTERS.abomination.speed * (1 + (this.phase - 1) * 0.3) : 0);
      this.cooldown -= delta;
      if (this.cooldown <= 0 && !this.player.dead) this.attack(this.pick());
    }
    if (this.charging) {
      this.body.setVelocityX(this.dir * MONSTERS.abomination.charge);
      if (this.hitWall) this.endCharge(true);
    }
  }

  private pick(): Attack {
    const options: Attack[] = ['slam', 'vomit', 'charge'];
    if (this.phase >= 2 && this.minions.filter((m) => m.alive).length < 3) options.push('summon');
    if (this.phase >= 3) options.push('rain', 'rain');
    const fresh = options.filter((a) => a !== this.last);
    return fresh[Math.floor(Math.random() * fresh.length)];
  }

  private attack(kind: Attack) {
    this.busy = true;
    this.last = kind;
    this.body.setVelocityX(0);
    const t = this.scene.time;
    const fast = 1 - (this.phase - 1) * 0.18; // fases seguintes avisam menos
    const done = (rest: number) =>
      t.delayedCall(rest, () => {
        if (this.dead) return;
        this.busy = false;
        this.cooldown = [1300, 1000, 750][this.phase - 1];
        this.play('abomination-idle');
      });

    switch (kind) {
      // Ergue o tentáculo e bate: duas ondas de choque correm pelo chão (pule por cima)
      case 'slam':
        this.play('abomination-raise');
        t.delayedCall(650 * fast, () => {
          if (this.dead) return;
          this.play('abomination-slam');
          this.scene.cameras.main.shake(300, 0.012);
          sfx.explode(true);
          const y = this.y - 13;
          this.ctx.combat.launch(this, MONSTER_ATTACKS.shock, this.x + 60, y, 0);
          this.ctx.combat.launch(this, MONSTER_ATTACKS.shock, this.x - 60, y, Math.PI);
          if (this.phase >= 3) {
            // fase 3: segunda pancada, atrasada
            t.delayedCall(500, () => {
              if (this.dead) return;
              this.ctx.combat.launch(this, MONSTER_ATTACKS.shock, this.x + 60, y, 0);
              this.ctx.combat.launch(this, MONSTER_ATTACKS.shock, this.x - 60, y, Math.PI);
            });
          }
          done(500);
        });
        break;
      // Abre a bocarra e vomita ácido em leque
      case 'vomit':
        this.play('abomination-vomit');
        t.delayedCall(500 * fast, () => {
          if (this.dead) return;
          const n = this.phase >= 2 ? 7 : 5;
          for (let i = 0; i < n; i++) {
            const deg = -80 + (i * 70) / (n - 1); // de quase vertical até 10° acima do horizonte
            const a = Phaser.Math.DegToRad(this.dir > 0 ? deg : -180 - deg);
            this.ctx.combat.launch(this, MONSTER_ATTACKS.acid, this.x + this.dir * 30, this.y - 40, a, 300 + (i % 3) * 90);
          }
          sfx.weapon('grenade');
          done(700);
        });
        break;
      // Treme vermelha e investe até bater na parede
      case 'charge':
        this.setTint(0xff5050);
        t.delayedCall(700 * fast, () => {
          if (this.dead) return;
          this.restoreTint();
          this.charging = true;
          this.contactDamage = Math.round(MONSTERS.abomination.damage * 1.3);
          t.delayedCall(2200, () => this.charging && this.endCharge(false));
        });
        break;
      // Invoca larvas dos lados da arena
      case 'summon': {
        this.roar();
        const a = this.arena;
        if (a) {
          for (const x of [a.x + 64, a.x + a.w - 64]) {
            const m = this.ctx.spawn('larva', x, a.y + a.h);
            if (m) this.minions.push(m);
          }
        }
        done(900);
        break;
      }
      // Pancada no teto: pedras desabam perto do jogador (o pó cai antes, avisando onde)
      case 'rain': {
        this.play('abomination-slam');
        this.scene.cameras.main.shake(500, 0.01);
        const a = this.arena;
        if (a) {
          for (let i = 0; i < 7; i++) {
            const x = Phaser.Math.Clamp(this.player.x + Phaser.Math.Between(-240, 240), a.x + 32, a.x + a.w - 32);
            const top = a.y + 8;
            t.delayedCall(i * 180, () => {
              this.dustWarning(x, top);
              t.delayedCall(450, () => this.ctx.combat.launch(this, MONSTER_ATTACKS.rock, x, top, Math.PI / 2));
            });
          }
        }
        done(1600);
        break;
      }
    }
  }

  private endCharge(hitWall: boolean) {
    this.charging = false;
    this.contactDamage = MONSTERS.abomination.damage;
    this.body.setVelocityX(0);
    if (hitWall) {
      this.scene.cameras.main.shake(350, 0.014);
      sfx.crumble();
    }
    // Atordoada um instante depois da investida: janela para punir
    this.scene.time.delayedCall(hitWall ? 1100 : 400, () => {
      if (this.dead) return;
      this.busy = false;
      this.cooldown = 600;
    });
  }

  private dustWarning(x: number, y: number) {
    const dust = this.scene.add.particles(x, y, 'pixel', {
      speedY: { min: 40, max: 120 },
      speedX: { min: -20, max: 20 },
      lifespan: 500,
      quantity: 2,
      frequency: 40,
      tint: 0x7a6a5e,
      alpha: { start: 0.9, end: 0 },
    });
    this.scene.time.delayedCall(420, () => dust.destroy());
  }

  private roar() {
    this.scene.cameras.main.shake(600, 0.01);
    sfx.death();
  }

  takeHit(hit: Parameters<Enemy['takeHit']>[0]) {
    if (!this.awake || this.dead) return false; // dormindo: não leva dano
    const died = super.takeHit(hit);
    this.updateHud();
    const ratio = this.hp / this.maxHp;
    const phase = ratio > 2 / 3 ? 1 : ratio > 1 / 3 ? 2 : 3;
    if (!died && phase !== this.phase) {
      this.phase = phase;
      this.roar();
      if (phase === 3) this.setTint(0xff9090);
    }
    return died;
  }

  protected restoreTint() {
    if (this.phase >= 3) this.setTint(0xff9090).setTintMode(Phaser.TintModes.MULTIPLY);
    else super.restoreTint();
  }

  protected die() {
    this.charging = false;
    for (const m of this.minions) if (m.alive) m.takeHit({ damage: 0, instakill: true, kx: 0, ky: 0, attacker: null, weapon: 'contact' });
    this.scene.registry.set(HUD_BOSS, null);
    this.scene.cameras.main.shake(900, 0.016);
    super.die();
  }

  private updateHud() {
    this.scene.registry.set(HUD_BOSS, { name: MONSTERS.abomination.name, hp: Math.max(0, Math.ceil(this.hp)), max: this.maxHp } satisfies HudBoss);
  }
}
