import Phaser from 'phaser';
import type { Hit } from '../../combat/types';
import { MONSTER_ATTACKS, MONSTERS } from '../../data/monsters';
import { fxOf } from '../../systems/Fx';
import { during, type Script } from '../../systems/Script';
import { AIM_LOCK_MS, AimLine } from './aimLine';
import { TELL_MS, type EnemyContext } from './Enemy';
import { Hunter } from './Hunter';
import { Walker } from './Walker';

const { FloatBetween: between } = Phaser.Math;

type ShooterKind = 'gunner' | 'sentry' | 'herald';
/** Altura da arma dos mortos armados (acima dos pés) */
const GUN_Y = 29;
/** Saltos para outro lugar: velocidade (px/s), folga entre dois (ms) e a chance de um depois de atirar */
const HOP = { reach: 250, every: [3400, 5600] as const, after: 0.3 };

/**
 * Morto armado (Atirador, Sentinela, Arauto): procura um lugar de onde se vê o jogador, para, mira, atira, troca de lugar e
 * descansa; com o jogador em cima ou ferido, de vez em quando salta para longe ou por cima dele. Derruba munição ao morrer
 * (Enemy.expire).
 */
export class Shooter extends Walker {
  private readonly aim: AimLine;
  /** Não há lugar bom ao alcance: atira de onde der */
  private cornered = false;
  private hopIn = between(...HOP.every);

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext, kind: ShooterKind) {
    super(scene, x, y, kind, ctx);
    this.play(`${kind}-idle`);
    const { range = 640, speed } = MONSTER_ATTACKS[kind];
    // Bala não demora a chegar: quanto conta a corrida dele enquanto a mira está travada, só a dificuldade diz
    const target = () => (speed ? this.landingSpot(speed) : ctx.pack.lead(AIM_LOCK_MS, 0));
    this.aim = new AimLine(scene, () => ({ x: this.x, y: this.y - GUN_Y }), target, range);
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.aim.hide());
  }

  private get stats() {
    return MONSTERS[this.kind as ShooterKind];
  }

  /** O foguete vai no chão onde o jogador vai pisar: a explosão pega quem pulou por cima */
  private landingSpot(speed: number) {
    const { player } = this;
    const c = player.body.center;
    const to = this.ctx.pack.lead((Math.hypot(c.x - this.x, c.y - this.y) / speed) * 1000, 0.45);
    const feet = { x: to.x, y: to.y + player.body.height / 2 - 5 };
    return this.ctx.pack.nav.clear(this.x, this.y - GUN_Y, feet.x, feet.y) ? feet : to;
  }

  protected override interrupted() {
    super.interrupted();
    this.aim.hide();
    this.restoreTint();
    this.play(`${this.kind}-idle`, true);
  }

  protected override expire() {
    this.aim.hide();
    super.expire();
  }

  protected stare(delta: number) {
    this.halt(delta);
    this.pose();
  }

  protected live(_t: number, delta: number) {
    const s = this.stats;
    this.hopIn -= delta;
    if (!this.tracking) this.prowl(delta, s.speed, s.rush);
    else {
      const [min, , max] = s.keep;
      const c = this.player.body.center;
      const d = Math.hypot(c.x - this.x, c.y - this.y);
      const reach = this.cornered ? Math.max(max + 20, (MONSTER_ATTACKS[this.kind as ShooterKind].range ?? 420) - 12) : max + 20;
      // Só atira de dentro da tela e na sua vez
      if (this.steady && this.rest <= 0 && this.sees && this.onScreen && d < reach && this.turn('shot')) return this.moves.run(this.attack());
      if (this.steady && this.hopIn <= 0 && this.sees && (d < min || this.scene.time.now - this.stung < 180)) return this.moves.run(this.hop());
      const at = this.pursue(this.toVantage(s.keep), s.rush * (d < min ? 1.25 : 1) * this.pace, delta, this.sees);
      this.cornered = at === 'stuck';
      this.linger(at, delta);
      if (this.sees && this.onFloor) this.face();
    }
    this.pose();
  }

  private pose() {
    if (!this.onFloor) this.play(`${this.kind}-leap`, true);
    else if (Math.abs(this.body.velocity.x) > 6) this.stride(`${this.kind}-walk`, this.stats.speed);
    else this.play(`${this.kind}-idle`, true);
  }

  /** Salta para outro lugar */
  private *hop(): Script {
    this.body.setVelocityX(0);
    yield 80;
    const away = this.dodge(this.stats.keep[1], HOP.reach);
    this.hopIn = away ? between(...HOP.every) : 500;
    if (!away) return;
    this.play(`${this.kind}-leap`);
    yield* this.landing();
    this.body.setVelocityX(0);
    this.face();
  }

  /** Prepara (pisca e mostra a linha de mira, que trava pouco antes) e atira na linha travada */
  private *attack(): Script {
    const s = this.stats;
    this.body.setVelocityX(0);
    this.play(`${this.kind}-aim`);
    this.setTint(0xffd24a);
    yield* this.aim.aiming(this.ready(s.windup), () => this.face());
    this.restoreTint();
    for (let i = 0; i < s.burst && !this.playerGone; i++) {
      if (i) {
        yield s.interval;
        this.aim.nudge(s.track);
      }
      const { angle } = this.aim;
      this.dir = Math.cos(angle) >= 0 ? 1 : -1;
      this.play(`${this.kind}-fire`);
      this.ctx.combat.fire(this, MONSTER_ATTACKS[this.kind as ShooterKind], this.x, this.y - GUN_Y, angle);
    }
    this.aim.hide();
    yield 220;
    this.stand = this.x;
    this.spent(s.rest);
    if (this.hopIn <= 0 && Math.random() < HOP.after) yield* this.hop();
  }
}

/** Ponta da espada erguida (à frente e acima dos pés, px) */
const BLADE = [-8, 68] as const;

/** Um golpe em seguida do outro, no máximo tantos */
const FLURRY = 3;

/**
 * Cavaleiro Caído: avança atrás do escudo, que bloqueia quase todo o dano que vem de frente (explosões e golpes pelas costas
 * passam inteiros). De longe, corre de escudo erguido e chega golpeando. O golpe de espada avança, às vezes vêm outros em
 * seguida, e depois ele fica aberto. Demora a se virar. O Raio passa pela armadura e faz o triplo de dano.
 */
export class Fallen extends Walker {
  private turnAt = 0;
  /** Correndo de escudo erguido */
  private charging = false;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y, 'fallen', ctx);
    this.play('fallen-walk');
  }

  protected override interrupted() {
    super.interrupted();
    this.charging = false;
    this.play('fallen-spent', true);
  }

  /** Escudo erguido: só quando não está golpeando nem tonto */
  private get guarding() {
    return !this.dead && (this.charging || !this.moves.busy) && !this.dazed;
  }

  override takeHit(hit: Hit) {
    const s = MONSTERS.fallen;
    // Raio na armadura de metal: dano multiplicado e o escudo não segura
    if (hit.weapon === 'lightning') return super.takeHit({ ...hit, damage: hit.damage * s.lightningMult });
    // kx empurra para longe de quem bateu: vindo da frente, empurra para trás
    const fromFront = hit.kx !== 0 && Math.sign(hit.kx) === -this.dir;
    if (this.guarding && fromFront && !hit.splash && !hit.instakill) {
      this.ctx.combat.show({ k: 'spark', x: Math.round(this.x + this.dir * 12), y: Math.round(this.y - 24), snd: 'shield' });
      return super.takeHit({ ...hit, damage: hit.damage * s.block, kx: hit.kx * 0.3 });
    }
    return super.takeHit(hit);
  }

  /** De armadura, demora a se virar: quem passa por trás tem uma abertura */
  protected override turnTo(dir: 1 | -1) {
    const { now } = this.scene.time;
    if (dir === this.dir) this.turnAt = 0;
    else if (!this.turnAt) this.turnAt = now + MONSTERS.fallen.turnMs;
    else if (now >= this.turnAt) {
      this.dir = dir;
      this.turnAt = 0;
    }
  }

  protected stare(delta: number) {
    this.halt(delta);
    this.play('fallen-guard', true);
  }

  protected live(_t: number, delta: number) {
    const s = MONSTERS.fallen;
    if (!this.tracking) this.prowl(delta, s.speed * 0.6, s.speed);
    else {
      const { dx, above } = this.gap;
      const level = this.sees && Math.abs(above) < 48;
      const facing = (this.player.x - this.x) * this.dir > 0;
      const mine = level && dx < s.bashRange && this.rest <= 0 && this.bites(100) && this.turn('strike');
      if (mine && facing && this.steady) {
        if (dx < s.reach + 34) return this.moves.run(this.slash());
        const run = this.ctx.pack.nav.runway(this.instinct.build, this.footing, this.dir, dx);
        if (dx > s.reach + 50 && run >= dx - 40) return this.moves.run(this.bash());
      }
      // Descansando ou sem a vez, encosta de escudo erguido e o encara
      if (level && dx < s.reach * (this.rest > 0 || !mine ? 1.1 : 0.7)) {
        this.halt(delta);
        this.face();
      } else this.stalk(s.rush * this.pace, delta);
    }
    if (!this.onFloor) this.play('fallen-leap', true);
    else if (Math.abs(this.body.velocity.x) > 6) this.stride('fallen-walk', s.speed);
    else this.play('fallen-guard', true); // parado, protege-se com o escudo
  }

  /** Corre atrás do escudo até o alcance da espada */
  private *bash(): Script {
    const s = MONSTERS.fallen;
    this.body.setVelocityX(0);
    this.play('fallen-guard');
    this.charging = true;
    this.cry('windup');
    this.warn(14, 30, 'gold', 10);
    yield this.ready(s.bashUp);
    this.play('fallen-walk');
    this.anims.timeScale = 2.4;
    const { dir } = this;
    yield* during(900, () => {
      this.body.setVelocityX(dir * s.bash);
      const ahead = (this.player.x - this.x) * dir;
      return !this.hitWall && !this.edgeAhead && !this.wardAhead && (ahead > s.reach - 4 || ahead < -60);
    });
    this.charging = false;
    yield* this.slash(s.againUp);
  }

  private *slash(windup: number = MONSTERS.fallen.windup): Script {
    const s = MONSTERS.fallen;
    this.play('fallen-windup');
    this.cry('windup');
    yield* this.cut(windup);
    for (let i = 1; i < FLURRY && this.again(s.again) && !this.playerGone && this.gap.dx < s.reach + 60; i++) {
      this.play(i % 2 ? 'fallen-back' : 'fallen-windup');
      yield* this.cut(s.againUp);
    }
    // Cansado, com o escudo baixo: a hora de acertá-lo
    this.play('fallen-spent');
    yield s.open;
    this.spent(s.rest);
  }

  private *cut(windup: number): Script {
    const s = MONSTERS.fallen;
    this.body.setVelocityX(0);
    yield* during(this.ready(windup) - TELL_MS, () => this.face());
    this.warn(...BLADE);
    yield TELL_MS;
    this.play('fallen-slash');
    this.cry('attack');
    fxOf(this.scene)?.play('swipe-blade-steel', 0, 0, { angle: this.dir > 0 ? 0 : Math.PI, follow: () => ({ x: this.x, y: this.y - 26 }) });
    let hit = false;
    yield* during(150, () => {
      this.body.setVelocityX(this.edgeAhead || this.wardAhead ? 0 : this.dir * s.stride);
      hit ||= this.blow(s.slash, s.reach);
    });
    this.body.setVelocityX(0);
    yield 110;
  }
}

/** De onde o Espectro lança os orbes: para o lado e acima do jogador (px) */
const HAUNTS = [[190, 96], [150, 132], [220, 40], [-190, 96], [-150, 132], [120, 60]];

/** Depois de lançar, a chance de se desfazer; e de longe assim (px) do ponto que quer, desfaz-se para chegar logo */
const VANISH = 0.4;
const FAR = 230;

/**
 * Espectro: flutua de um lado para o outro do jogador, contornando a rocha, e lança orbes arcanos em linha reta. Atingido,
 * longe dele ou depois de atacar, se desfaz e reaparece em outro ponto.
 */
export class Wraith extends Hunter {
  override floats = true;
  private side: 1 | -1 = Math.random() < 0.5 ? -1 : 1;
  private blinkIn = 0;
  private readonly aim: AimLine;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: EnemyContext) {
    super(scene, x, y - 60, 'wraith', ctx);
    this.body.setAllowGravity(false);
    this.play('wraith-float');
    const { speed } = MONSTER_ATTACKS.orb;
    this.aim = new AimLine(
      scene,
      () => this.hand,
      () => ctx.pack.lead((Math.hypot(this.player.x - this.x, this.player.y - this.y) / speed!) * 1000, 0.4),
      640,
    );
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.aim.hide());
  }

  private get hand() {
    return { x: this.x + this.dir * 18, y: this.y - 30 };
  }

  override afterGroup() {
    this.body.setAllowGravity(false);
  }

  protected override interrupted() {
    this.aim.hide();
    this.setAlpha(1);
    this.play('wraith-float', true);
  }

  protected override expire() {
    this.aim.hide();
    super.expire();
  }

  protected override onHurt(hit: Hit) {
    super.onHurt(hit);
    if (hit.seep || this.blinkIn > 0 || this.dazed || !this.tracking) return;
    this.abandon();
    this.vanish();
  }

  protected stare(delta: number) {
    this.hover(delta);
  }

  /** Um bom lugar para lançar, do lado escolhido se der */
  private haunt() {
    const c = this.player.body.center;
    return this.perch(HAUNTS.map(([x, up]) => ({ x: c.x + x * this.side, y: c.y - up })));
  }

  protected live(time: number, delta: number) {
    const s = MONSTERS.wraith;
    this.blinkIn -= delta;
    if (!this.tracking) return this.roam(time, delta, this.mood === 'calm' ? s.speed : s.rush);
    const c = this.player.body.center;
    const spot = this.haunt() ?? { x: c.x + this.side * 60, y: c.y - 60 };
    const left = this.glide({ x: spot.x, y: spot.y + Math.sin(time / 400) * 10 }, s.rush * this.pace, delta);
    this.face();
    if (this.rest <= 0 && this.sees && this.onScreen && left < 130 && this.turn('shot')) this.moves.run(this.cast());
    else if (left > FAR && this.blinkIn <= 0) this.vanish();
  }

  private vanish() {
    this.blinkIn = MONSTERS.wraith.blink;
    this.moves.run(this.blink());
  }

  private *cast(): Script {
    const s = MONSTERS.wraith;
    this.play('wraith-cast');
    this.cry('windup');
    const orbs = this.again(s.double) ? 2 : 1;
    yield* this.aim.aiming(this.ready(s.windup), () => {
      this.hover(16);
      this.face();
    });
    for (let i = 0; i < orbs && !this.playerGone; i++) {
      if (i) {
        yield 260;
        this.aim.nudge(0.35);
      }
      this.cry('attack');
      this.ctx.combat.launch(this, MONSTER_ATTACKS.orb, this.hand.x, this.hand.y, this.aim.angle);
    }
    this.aim.hide();
    this.side = this.side > 0 ? -1 : 1;
    yield 180;
    this.play('wraith-float');
    this.spent(s.rest);
    if (this.blinkIn > 0 || Math.random() > VANISH) return;
    this.blinkIn = s.blink;
    this.side = this.side > 0 ? -1 : 1; // `blink` troca de lado: volta ao que acabou de ser escolhido
    yield* this.blink();
  }

  /** Desfaz-se em sombra e reaparece do outro lado */
  private *blink(): Script {
    const fx = fxOf(this.scene);
    const smoke = () => fx?.puff('m', 'hex', this.x, this.y - 22, { alpha: 0.8 });
    smoke();
    yield* during(130, (k, dt) => {
      this.hover(dt);
      this.setAlpha(1 - k);
    });
    this.side = this.side > 0 ? -1 : 1;
    const spot = this.haunt();
    if (spot) this.body.reset(spot.x, spot.y + this.body.height / 2);
    this.body.setVelocity(0, 0);
    this.face();
    smoke();
    yield* during(170, (k) => void this.setAlpha(k));
    this.setAlpha(1);
    this.rest = Math.max(this.rest, 380);
  }
}
