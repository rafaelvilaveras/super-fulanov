import Phaser from 'phaser';
import type { Hit } from '../../../combat/types';
import type { Warrior as Stats } from '../../../data/bosses';
import { play } from '../../../systems/Audio';
import { fxOf } from '../../../systems/Fx';
import { during, FRAME, type Script } from '../../../systems/Script';
import { rules } from '../../../systems/Settings';
import { TELL_MS } from '../Enemy';
import type { FormBoss } from '../FormBoss';
import { Brain } from './Brain';

type Move = 'slash' | 'rise' | 'crescent' | 'toll' | 'rush' | 'leap' | 'wave';

/** Demora (ms) para se virar: quem passa para trás do escudo ganha um instante */
const TURN_MS = 320;
/** Com esta fração da vida ele se enfurece: emenda mais golpes e descansa menos */
const FURY = 0.5;
/** Salto: altura máxima e mínima (px), distância e velocidade lateral máximas */
const LEAP = { height: 160, min: 40, far: 420, vx: 560 } as const;
/** Pés do jogador tão acima dos dele (px): está no alto, o golpe largo não alcança */
const HIGH = 64;
/** Arrancada: aviso e duração máxima (ms) */
const RUSH = { warn: 560, max: 1700 } as const;
const TAU = Math.PI * 2;

/** Forma 1 dos chefes: guerreiro que avança atrás da defesa e escolhe o golpe por onde o jogador está */
export class Warrior extends Brain<Move> {
  /** Por onde a defesa segura: de frente, por todos os lados ou nada (atacando, tonto) */
  private cover: 'front' | 'all' | 'none' = 'front';
  private turning = 0;
  private furious = false;

  constructor(
    boss: FormBoss,
    private readonly stats: Stats,
  ) {
    super(boss);
  }

  protected perform(move: Move) {
    this.cover = 'none';
    this.boss.face();
    this.boss.body.setVelocityX(0);
    return this[move]();
  }
  protected override settle() {
    super.settle();
    this.rest = this.furious ? 380 : 650;
  }

  protected weights() {
    const { stats, gap } = this;
    const { dx, above } = gap;
    const high = above > HIGH;
    const near = dx < stats.slash.reach * 1.5;
    return {
      slash: high ? 0.05 : near ? 3 : 0.5,
      rise: stats.rise && high && above < stats.rise.height - 24 && dx < 110 ? 4 : 0,
      crescent: stats.crescent ? (high ? 2.4 : dx > 280 ? 1.5 : 0) : 0,
      toll: stats.toll ? (high ? 2.6 : 0.5) : 0,
      rush: high ? 0.15 : dx > 200 ? 2 : 0.4,
      // Sem espaço em cima (viga logo acima) não há salto
      leap: this.headroom() < LEAP.min ? 0 : high ? 0.5 : dx > 140 ? 1.6 : 0.7,
      wave: high ? 0.1 : dx > 130 ? 1.5 : 0.5,
    };
  }

  protected roam(_time: number, delta: number) {
    const { boss, stats } = this;
    this.cover = 'front';
    const behind = (boss.player.x - boss.x) * boss.dir < 0;
    this.turning = behind ? this.turning + delta : 0;
    if (this.turning > TURN_MS) boss.face();
    else if (behind) this.rest = Math.max(this.rest, 60); // só ataca depois de se virar
    const walk = !behind && this.gap.dx > stats.slash.reach * 0.7 && !boss.hitWall;
    boss.body.setVelocityX(walk ? boss.dir * stats.speed : 0);
    if (walk) boss.stride(`${stats.anim}-walk`, stats.speed);
    else boss.pose('guard');
  }

  override guard(hit: Hit) {
    const { boss, stats } = this;
    if (stats.weakTo && hit.weapon === stats.weakTo.weapon) hit.damage *= stats.weakTo.mult;
    else if (this.cover !== 'none' && !boss.exposed && !hit.splash && !hit.instakill && !hit.crush) {
      const front = hit.kx !== 0 && Math.sign(hit.kx) === -boss.dir;
      if (!front && this.cover === 'front') return hit;
      hit.damage *= stats.block;
      const side = front ? boss.dir : -boss.dir;
      boss.ctx.combat.show({ k: 'spark', x: Math.round(boss.x + side * 30), y: Math.round(boss.y - boss.body.height * 0.55), snd: stats.guard });
    }
    return hit;
  }

  override hurt() {
    if (this.furious || this.left > FURY + rules().fury) return;
    this.furious = true;
    this.rest = 0;
    const { boss } = this;
    boss.cry('alert', 0.8);
    boss.shock(90, 360);
  }
  override get tint() {
    return this.furious ? (this.stats.heat === 'fire' ? 0xffc8b8 : 0xc4fff2) : 0xffffff;
  }

  // ---------- golpes ----------
  /** Avança e corta largo; pode emendar outro */
  private *slash(): Script {
    const { boss, stats } = this;
    for (let n = this.furious ? 3 : Phaser.Math.Between(1, 2); n > 0; n--) {
      boss.face();
      boss.pose('windup', true);
      boss.cry('windup');
      yield this.ready(420) - TELL_MS;
      boss.tell(36, 66);
      yield TELL_MS;
      boss.pose('slash', true);
      boss.body.setVelocityX(boss.dir * 320);
      this.swipe();
      boss.cry('attack');
      boss.shake(150, 0.006);
      yield* during(
        130,
        () => !boss.strike({ reach: stats.slash.reach, high: boss.body.height + 16, damage: stats.slash.damage, kx: 520, ky: -380 }),
      );
      yield 130;
      boss.body.setVelocityX(0);
      yield 170;
      // Fugiu para longe ou para o alto: não adianta emendar
      if (this.gap.dx > stats.slash.reach * 2.4 || this.gap.above > HIGH) break;
    }
    yield 260;
  }

  /** Agacha e corta para o alto quem está logo acima; a lâmina ainda solta uma meia-lua */
  private *rise(): Script {
    const { boss, stats } = this;
    const { damage, height } = stats.rise!;
    boss.pose('crouch');
    boss.cry('windup');
    yield this.ready(340) - TELL_MS;
    boss.tell(18, 84);
    yield TELL_MS;
    boss.pose('rise', true);
    this.swipe(-30);
    boss.cry('attack');
    if (stats.crescent) this.throwMoon();
    yield* during(150, () => !boss.strike({ reach: 90, behind: 50, high: height, damage, kx: 160, ky: -560 }));
    yield 520;
  }

  /** Meias-luas miradas, uma atrás da outra: alcançam as vigas */
  private *crescent(): Script {
    const { boss } = this;
    for (let n = this.furious ? 3 : 2; n > 0; n--) {
      boss.face();
      boss.pose('windup', true);
      if (n > 1) boss.cry('windup');
      yield this.ready(380);
      boss.face();
      boss.pose(this.gap.above > HIGH ? 'rise' : 'slash', true);
      this.swipe(this.gap.above > HIGH ? -30 : 0);
      boss.cry('attack');
      this.throwMoon();
      yield 340;
    }
    yield 260;
  }
  private throwMoon() {
    const { boss } = this;
    const { x, y } = boss.player.body.center;
    const [fx, fy] = [boss.x + boss.dir * 30, boss.y - 62];
    boss.ctx.combat.launch(boss, this.stats.crescent!, fx, fy, Math.atan2(y - fy, x - fx));
  }

  /** Fecha-se e badala: cada batida é um anel de tiros, e o seguinte fecha os buracos do anterior */
  private *toll(): Script {
    const { boss, stats } = this;
    this.cover = 'all';
    boss.pose('brace');
    boss.cry('windup');
    yield this.ready(440);
    boss.pose('toll');
    const count = 10;
    for (let n = 0; n < (this.furious ? 4 : 3); n++) {
      const { x, y } = boss.body.center;
      play('toll', boss, { pitch: 0.82 });
      boss.shake(140, 0.005);
      fxOf(boss.scene)?.ripple(x, y, 150, stats.heat, 460);
      for (let i = 0; i < count; i++) boss.ctx.combat.launch(boss, stats.toll!, x, y, ((i + (n % 2) / 2) * TAU) / count);
      yield 640;
    }
    boss.pose('guard');
    yield 260;
  }

  /** Arrancada até a parede: quem pula por cima o vê bater e ficar tonto, sem defesa */
  private *rush(): Script {
    const { boss, stats } = this;
    const { speed, damage, stun, shut } = stats.rush;
    const fx = fxOf(boss.scene);
    this.cover = shut ? 'all' : 'front';
    boss.pose('brace');
    boss.cry('windup');
    // Treme no lugar, arranhando o chão
    let told = false;
    const warn = this.ready(RUSH.warn);
    yield* during(warn, (k, dt) => {
      boss.tremble(1 + k);
      if (!told && (1 - k) * warn <= TELL_MS) {
        told = true;
        boss.tell(30, 40);
      }
      if (Math.random() < dt / 60) {
        fx?.puff('p', 'dust', boss.x - boss.dir * Phaser.Math.Between(6, 26), boss.y - 4, { vx: -boss.dir * Phaser.Math.Between(20, 70), vy: -14 });
        fx?.sparks(boss.x + boss.dir * 14, boss.y - 2, stats.heat, 1, { angle: boss.dir > 0 ? Math.PI : 0, spread: 0.6, speed: [60, 180] });
      }
    });
    boss.still();
    boss.pose('charge');
    boss.cry('attack');
    boss.contactDamage = damage;
    let left = stats.rush.bounces + (this.furious && shut ? 1 : 0);
    let hit = false;
    for (let t = 0; t < RUSH.max && !hit;) {
      boss.body.setVelocityX(boss.dir * speed);
      t += yield FRAME;
      if (t < 60 || !boss.hitWall) continue;
      boss.thud();
      if (left-- > 0) {
        boss.dir = boss.dir > 0 ? -1 : 1;
        t = 0;
      } else hit = true;
    }
    boss.contactDamage = stats.damage;
    this.cover = 'none';
    if (hit) {
      play('collapse', boss, { vol: 0.5 });
      boss.body.setVelocity(-boss.dir * 90, -170);
      boss.pose('stun');
      yield 260;
      boss.body.setVelocityX(0);
      yield stun - 260;
    } else {
      // Freia arrastando os pés
      boss.pose(shut ? 'land' : 'guard');
      yield* during(260, (k) => void boss.body.setVelocityX(boss.dir * speed * (1 - k)));
      yield 120;
    }
  }

  /** Salta onde o jogador está; ao cair, uma onda corre para cada lado */
  private *leap(): Script {
    const { boss } = this;
    boss.pose('windup', true);
    boss.cry('windup');
    yield this.ready(380);
    const dx = this.reach();
    // A cabeça para alguns px antes da viga ou do teto
    const h = Math.max(LEAP.min, this.headroom() - 6);
    const g = boss.scene.physics.world.gravity.y;
    const vy = Math.sqrt(2 * g * h);
    boss.body.setVelocity(Phaser.Math.Clamp((dx * g) / (2 * vy), -LEAP.vx, LEAP.vx), -vy);
    play('stomp.2', boss);
    boss.pose('leap');
    for (let t = 0; t < 200 || (!boss.onFloor && t < 3000);) {
      t += yield FRAME;
      boss.pose(boss.body.velocity.y < 0 ? 'leap' : 'fall');
    }
    boss.body.setVelocityX(0);
    boss.pose('land');
    boss.thud();
    for (const side of [1, -1] as const) this.send(side);
    yield 520;
  }

  /** Bate no chão: ondas correm para a frente, uma atrás da outra */
  private *wave(): Script {
    const { boss } = this;
    boss.pose('windup', true);
    boss.cry('windup');
    yield this.ready(450);
    for (let n = this.furious ? 3 : 2; n > 0; n--) {
      boss.pose('wave', true);
      boss.shake(250, 0.01);
      if (n > 1) boss.cry('attack');
      play('slam.1', boss);
      this.send(boss.dir);
      yield 460;
    }
    yield 200;
  }

  // ---------- peças ----------
  /** Onda rente ao chão, para um lado */
  private send(side: 1 | -1) {
    const { boss } = this;
    boss.ctx.combat.launch(boss, this.stats.wave, boss.x + side * 50, boss.y - 13, side > 0 ? 0 : Math.PI);
  }

  /** Rastro da lâmina ou da pinça; `up` = quanto ele sobe (px, negativo = para cima) */
  private swipe(up = 0) {
    const { boss } = this;
    fxOf(boss.scene)?.play(`swipe-great-${this.stats.heat}`, 0, 0, {
      angle: boss.dir > 0 ? 0 : Math.PI,
      follow: () => ({ x: boss.x - boss.dir * 6, y: boss.y - 54 + up }),
    });
  }

  /** Até onde ele salta para chegar ao jogador (px, com sinal) */
  private reach() {
    return Phaser.Math.Clamp(this.boss.player.x - this.boss.x, -LEAP.far, LEAP.far);
  }

  /**
   * Altura livre para o salto (px acima da cabeça) ao longo do caminho até o jogador: o corpo grande não pode atravessar
   * vigas nem teto por baixo (parecia entrar no chão da plataforma).
   */
  private headroom() {
    const { ctx, body } = this.boss;
    const dx = this.reach();
    let room: number = LEAP.height;
    for (let i = 0; i <= 6; i++) {
      const cx = body.center.x + (dx * i) / 6;
      for (const ox of [1 - body.width / 2, 0, body.width / 2 - 1])
        for (let d = 0; d < room; d += 4)
          if (ctx.ground.getTileAtWorldXY(cx + ox, body.top - d - 1)?.collides) {
            room = d;
            break;
          }
    }
    return room;
  }
}
