import Phaser from 'phaser';
import { MONSTER_ATTACKS, MONSTERS } from '../../data/monsters';
import { play } from '../../systems/Audio';
import { fxOf, STONE } from '../../systems/Fx';
import { type EnemyContext } from './Enemy';
import { FormBoss, type KnightForm, type SpecterForm } from './FormBoss';
export { HUD_BOSS, type HudBoss } from './FormBoss';

type Attack = 'slam' | 'vomit' | 'charge' | 'summon' | 'rain';

/**
 * A Abominação, chefe da campanha. Dorme até `wake` (gatilho da arena).
 * Fase 1 (vida > 66%): pancada com onda de choque no chão, vômito de ácido em leque, investida.
 * Fase 2 (> 33%): mais rápida e invoca larvas. Fase 3: enfurecida, faz desabar pedras do teto.
 * Ao zerar a vida vira o Espectro (forma 2) e depois o Cavaleiro (forma 3), cada um com a barra cheia (FormBoss).
 */
export class Abomination extends FormBoss {
  private last: Attack | null = null;
  private phase = 1;
  private charging = false;
  protected readonly bossName = MONSTERS.abomination.name;
  protected readonly specter: SpecterForm = {
    name: 'O ESPECTRO DA ABOMINAÇÃO',
    anim: 'abomspecter',
    body: [44, 80],
    tint: 0xffffff,
    hp: 1000,
    damage: 30,
    shot: MONSTER_ATTACKS.orb,
    ringShot: { ...MONSTER_ATTACKS.orb, speed: 220 },
    color: 0x9a6aff,
    heat: 'hex',
  };
  protected readonly knight: KnightForm = {
    name: 'O CAVALEIRO DA ABOMINAÇÃO',
    anim: 'abomknight',
    body: [34, 88],
    tint: 0xffffff,
    hp: 1300,
    damage: 30,
    slashDamage: 40,
    reach: 100,
    speed: 130,
    wave: MONSTER_ATTACKS.shock,
    block: 0.35,
    // A armadura conduz o Raio, como a do Cavaleiro Caído (aqui x2)
    weakTo: { weapon: 'lightning', mult: 2 },
    color: 0xff5040,
    heat: 'fire',
    matter: 'metal',
    guard: 'shield',
  };

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'abomination', ctx);
    this.play('abomination-sleep');
  }

  /** Morreu ou já virou outra forma: os ataques agendados da forma 1 param */
  private get gone() {
    return this.dead || this.form !== 1;
  }

  protected onWake() {
    this.roar();
  }

  protected thinkBase(_t: number, delta: number) {
    if (!this.busy) {
      this.face();
      // Entre os ataques, anda devagar na direção do jogador
      const { speed } = MONSTERS.abomination;
      const far = this.held <= 0 && Math.abs(this.player.x - this.x) > 220;
      this.body.setVelocityX(far ? this.dir * speed * (1 + (this.phase - 1) * 0.3) : 0);
      if (far) this.stride('abomination-walk', speed);
      else if (this.held <= 0) this.play('abomination-idle', true);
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
        if (this.gone) return;
        this.busy = false;
        this.cooldown = [1300, 1000, 750][this.phase - 1];
      });

    switch (kind) {
      // Ergue o tentáculo e bate: duas ondas de choque correm pelo chão (pule por cima)
      case 'slam':
        this.play('abomination-raise');
        this.cry('windup');
        t.delayedCall(650 * fast, () => {
          if (this.gone) return;
          this.play('abomination-slam');
          this.scene.cameras.main.shake(300, 0.012);
          play('slam.2', this);
          this.cry('attack');
          const y = this.y - 13;
          this.ctx.combat.launch(this, MONSTER_ATTACKS.shock, this.x + 60, y, 0);
          this.ctx.combat.launch(this, MONSTER_ATTACKS.shock, this.x - 60, y, Math.PI);
          if (this.phase >= 3) {
            // fase 3: segunda pancada, atrasada
            t.delayedCall(500, () => {
              if (this.gone) return;
              play('slam.1', this);
              this.ctx.combat.launch(this, MONSTER_ATTACKS.shock, this.x + 60, y, 0);
              this.ctx.combat.launch(this, MONSTER_ATTACKS.shock, this.x - 60, y, Math.PI);
            });
          }
          done(500);
        });
        break;
      // Abre a bocarra e vomita ácido em leque
      case 'vomit':
        this.play('abomination-retch');
        this.cry('windup');
        t.delayedCall(500 * fast, () => {
          if (this.gone) return;
          this.play('abomination-vomit');
          const n = this.phase >= 2 ? 7 : 5;
          for (let i = 0; i < n; i++) {
            const deg = -80 + (i * 70) / (n - 1); // de quase vertical até 10° acima do horizonte
            const a = Phaser.Math.DegToRad(this.dir > 0 ? deg : -180 - deg);
            this.ctx.combat.launch(this, MONSTER_ATTACKS.acid, this.x + this.dir * 30, this.y - 40, a, 300 + (i % 3) * 90);
          }
          this.cry('attack');
          play('blast.acid.1', this, { vol: 0.6 });
          done(700);
        });
        break;
      // Treme vermelha e investe até bater na parede
      case 'charge':
        this.setTint(0xff5050);
        this.play('abomination-brace');
        this.cry('windup');
        t.delayedCall(700 * fast, () => {
          if (this.gone) return;
          this.restoreTint();
          this.play('abomination-charge');
          this.charging = true;
          this.cry('attack');
          this.contactDamage = Math.round(MONSTERS.abomination.damage * 1.3);
          t.delayedCall(2200, () => this.charging && !this.gone && this.endCharge(false));
        });
        break;
      // Invoca larvas dos lados da arena
      case 'summon': {
        this.roar();
        this.play('abomination-roar');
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
        play('slam.1', this);
        play('quake', this, { delay: 0.1 });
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
    this.play(hitWall ? 'abomination-stun' : 'abomination-idle');
    if (hitWall) {
      this.scene.cameras.main.shake(350, 0.014);
      play('slam.2', this);
      play('collapse', this, { vol: 0.6 });
    }
    // Atordoada um instante depois da investida: janela para punir
    this.scene.time.delayedCall(hitWall ? 1100 : 400, () => {
      if (this.gone) return;
      this.busy = false;
      this.cooldown = 600;
    });
  }

  /** Terra que escorre do teto onde a pedra vai cair */
  private dustWarning(x: number, y: number) {
    const fx = fxOf(this.scene);
    this.scene.time.addEvent({
      delay: 70,
      repeat: 5,
      callback: () => {
        fx?.puff('p', 'dust', x + Phaser.Math.Between(-10, 10), y + 4, { vy: 44 });
        fx?.chips(x + Phaser.Math.Between(-10, 10), y + 2, STONE, 2, { angle: Math.PI / 2, spread: 0.4, speed: [30, 110] });
      },
    });
  }

  private roar() {
    this.bellow('abomination-roar');
  }

  protected onBaseDamaged() {
    const ratio = this.hp / this.maxHp;
    const phase = ratio > 2 / 3 ? 1 : ratio > 1 / 3 ? 2 : 3;
    if (phase !== this.phase) {
      this.phase = phase;
      this.roar();
      if (phase === 3) this.setTint(0xff9090);
    }
  }

  protected baseTint() {
    if (this.phase >= 3) this.setTint(0xff9090).setTintMode(Phaser.TintModes.MULTIPLY);
    else super.baseTint();
  }

  protected resetBase() {
    this.charging = false;
    this.clearTint();
  }
}
