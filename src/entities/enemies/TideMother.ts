import Phaser from 'phaser';
import { MONSTER_ATTACKS, MONSTERS } from '../../data/monsters';
import { duckMusic, hold, play } from '../../systems/Audio';
import { fxOf } from '../../systems/Fx';
import { type EnemyContext } from './Enemy';
import { FormBoss, type KnightForm, type SpecterForm } from './FormBoss';

type Attack = 'wave' | 'spines' | 'whirl' | 'summon' | 'geysers';

/** Força com que o redemoinho puxa (mesma conta das correntes do Level) */
const WHIRL_PULL = 5;
const TIDE = 0x7ff0e0;

/**
 * A Mãe das Marés, chefe do Ato 2. Dorme até `wake` (gatilho da arena).
 * Fase 1 (vida > 66%): onda dos dois lados pelo chão, leque de espinhos, redemoinho que puxa para perto dela.
 * Fase 2 (> 33%): mais rápida e chama afogados. Fase 3: gêiseres sobem do chão onde as bolhas avisam.
 * A investida escapa do redemoinho.
 * Ao zerar a vida vira o Lamento (forma 2, carpideira gigante) e depois a Carapaça (forma 3, caranguejo-sino
 * gigante), cada um com a barra cheia (FormBoss).
 */
export class TideMother extends FormBoss {
  private last: Attack | null = null;
  private phase = 1;
  private whirlTimer = 0;
  protected readonly bossName = MONSTERS.tidemother.name;
  protected readonly specter: SpecterForm = {
    name: 'O LAMENTO DA MÃE DAS MARÉS',
    anim: 'tidelament',
    cast: 'scream',
    scale: 1,
    body: [36, 84],
    tint: 0xffffff,
    hp: 1300,
    damage: 30,
    shot: MONSTER_ATTACKS.spine,
    ringShot: { ...MONSTER_ATTACKS.shriek, speed: 220 },
    color: TIDE,
    heat: 'tide',
  };
  protected readonly knight: KnightForm = {
    name: 'A CARAPAÇA DA MÃE DAS MARÉS',
    anim: 'tidecarapace',
    walk: 'walk',
    windup: 'open',
    slash: 'snap',
    scale: 1,
    body: [84, 56],
    tint: 0xffffff,
    hp: 1700,
    damage: 30,
    slashDamage: 40,
    reach: 110,
    speed: 150,
    wave: MONSTER_ATTACKS.wave,
    // O sino segura quase tudo de frente
    block: 0.25,
    color: TIDE,
    heat: 'tide',
    matter: 'shell',
    guard: 'bronze',
  };

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'tidemother', ctx);
    this.play('tidemother-idle');
  }

  /** Morreu ou já virou outra forma: os ataques agendados da forma 1 param */
  private get gone() {
    return this.dead || this.form !== 1;
  }

  protected onWake() {
    this.scream();
  }

  protected thinkBase(_t: number, delta: number) {
    const s = MONSTERS.tidemother;
    if (!this.busy) {
      this.face();
      const far = Math.abs(this.player.x - this.x) > 240;
      this.body.setVelocityX(far ? this.dir * s.speed * (1 + (this.phase - 1) * 0.3) : 0);
      this.cooldown -= delta;
      if (this.cooldown <= 0 && !this.player.dead) this.attack(this.pick());
    }
    // Redemoinho: puxa o jogador para ela (a investida escapa)
    if (this.whirlTimer > 0) {
      this.whirlTimer -= delta;
      const p = this.player;
      if (!p.dead && !p.dashing) {
        const b = p.body;
        const k = Math.min(1, (WHIRL_PULL * delta) / 1000);
        const toward = Math.sign(this.x - p.x) * s.pull * (1 + (this.phase - 1) * 0.25);
        b.velocity.x += (toward - b.velocity.x) * k;
      }
      hold('whirl', 'near.current', this, { vol: 3, pitch: 0.7, rise: 0.5, fall: 0.4 });
      if (Math.random() < delta / 60) this.bubble(this.x + Phaser.Math.Between(-160, 160), this.y - Phaser.Math.Between(0, 60));
    }
  }

  private pick(): Attack {
    const options: Attack[] = ['wave', 'spines', 'whirl'];
    if (this.phase >= 2 && this.minions.filter((m) => m.alive).length < 2) options.push('summon');
    if (this.phase >= 3) options.push('geysers', 'geysers');
    const fresh = options.filter((a) => a !== this.last);
    return fresh[Math.floor(Math.random() * fresh.length)];
  }

  private attack(kind: Attack) {
    this.busy = true;
    this.last = kind;
    this.body.setVelocityX(0);
    const t = this.scene.time;
    const fast = 1 - (this.phase - 1) * 0.18;
    const done = (rest: number) =>
      t.delayedCall(rest, () => {
        if (this.gone) return;
        this.busy = false;
        this.cooldown = [1300, 1000, 750][this.phase - 1];
        this.play('tidemother-idle');
      });

    switch (kind) {
      // Ergue os braços e bate na água: uma onda corre para cada lado (pule por cima)
      case 'wave':
        this.play('tidemother-raise');
        this.cry('windup');
        t.delayedCall(650 * fast, () => {
          if (this.gone) return;
          this.play('tidemother-slam');
          this.scene.cameras.main.shake(300, 0.012);
          this.cry('attack');
          const y = this.y - 13;
          const both = () => {
            play('slam.2', this);
            play('blast.tide.1', this, { vol: 0.8 });
            this.ctx.combat.launch(this, MONSTER_ATTACKS.wave, this.x + 60, y, 0);
            this.ctx.combat.launch(this, MONSTER_ATTACKS.wave, this.x - 60, y, Math.PI);
          };
          both();
          if (this.phase >= 2) t.delayedCall(550, () => !this.gone && both());
          done(this.phase >= 2 ? 900 : 500);
        });
        break;
      // Grita e solta um leque de espinhos de coral
      case 'spines':
        this.play('tidemother-scream');
        this.setTint(0xb0fff4);
        this.cry('windup');
        t.delayedCall(500 * fast, () => {
          if (this.gone) return;
          this.restoreTint();
          const n = this.phase >= 2 ? 9 : 7;
          for (let i = 0; i < n; i++) {
            const deg = -70 + (i * 60) / (n - 1);
            const a = Phaser.Math.DegToRad(this.dir > 0 ? deg : -180 - deg);
            this.ctx.combat.launch(this, MONSTER_ATTACKS.spine, this.x + this.dir * 20, this.y - 70, a);
          }
          this.cry('attack');
          play('blast.coral.0', this);
          done(700);
        });
        break;
      // Redemoinho: puxa o jogador para perto e solta uma descarga em volta no fim
      case 'whirl': {
        this.play('tidemother-scream');
        const ms = 1800;
        this.whirlTimer = ms;
        this.cry('windup');
        fxOf(this.scene)?.ripple(this.x, this.y - 50, 220, 'tide', 600);
        t.delayedCall(ms, () => {
          if (this.gone) return;
          const r = 120;
          fxOf(this.scene)?.ripple(this.x, this.y - 40, r, 'tide', 300);
          play('discharge', this);
          play('blast.tide.1', this, { vol: 0.8 });
          this.scene.cameras.main.shake(250, 0.01);
          const p = this.player;
          if (!p.dead && Phaser.Math.Distance.Between(p.x, p.body.center.y, this.x, this.y - 40) < r + 20) {
            p.takeHit({ damage: MONSTERS.tidemother.damage, kx: Math.sign(p.x - this.x) * 500, ky: -400, attacker: null, weapon: 'contact' });
          }
          done(500);
        });
        break;
      }
      // Chama afogados dos lados da arena
      case 'summon': {
        this.scream();
        const a = this.arena;
        if (a) {
          for (const x of [a.x + 64, a.x + a.w - 64]) {
            const m = this.ctx.spawn('drowned', x, a.y + a.h);
            if (m) this.minions.push(m);
          }
        }
        done(900);
        break;
      }
      // Gêiseres: bolhas sobem do chão perto do jogador e, logo depois, o jato
      case 'geysers': {
        this.play('tidemother-raise');
        this.cry('windup');
        const a = this.arena;
        if (a) {
          const floor = a.y + a.h - 4;
          for (let i = 0; i < 6; i++) {
            const x = Phaser.Math.Clamp(this.player.x + Phaser.Math.Between(-220, 220), a.x + 32, a.x + a.w - 32);
            t.delayedCall(i * 200, () => {
              if (this.gone) return;
              for (let k = 0; k < 4; k++) t.delayedCall(k * 90, () => this.bubble(x + Phaser.Math.Between(-8, 8), floor));
              play('vent', { x, y: floor });
              t.delayedCall(500, () => {
                if (this.gone) return;
                this.ctx.combat.launch(this, MONSTER_ATTACKS.geyser, x, floor, -Math.PI / 2);
                play('blast.tide.0', { x, y: floor });
              });
            });
          }
        }
        done(1700);
        break;
      }
    }
  }

  /** Bolha que sobe e some (aviso e enfeite) */
  private bubble(x: number, y: number) {
    fxOf(this.scene)?.pixels.mote({ kind: 'bubble', heat: 'tide', x, y, vx: 0, vy: -Phaser.Math.Between(70, 130), size: Phaser.Math.Between(2, 4), life: 500 });
  }

  private scream() {
    this.play('tidemother-scream');
    this.scene.cameras.main.shake(600, 0.01);
    this.cry('alert');
    duckMusic(0.4, 1.6);
  }

  protected onBaseDamaged() {
    const ratio = this.hp / this.maxHp;
    const phase = ratio > 2 / 3 ? 1 : ratio > 1 / 3 ? 2 : 3;
    if (phase !== this.phase) {
      this.phase = phase;
      this.scream();
      if (phase === 3) this.setTint(0x9affef);
    }
  }

  protected baseTint() {
    if (this.phase >= 3) this.setTint(0x9affef).setTintMode(Phaser.TintModes.MULTIPLY);
    else super.baseTint();
  }

  protected resetBase() {
    this.whirlTimer = 0;
    this.clearTint();
  }
}
