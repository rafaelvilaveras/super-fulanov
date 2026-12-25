import Phaser from 'phaser';
import type { Hit } from '../../combat/types';
import { GRAVITY } from '../../config';
import { INSTINCTS, type HunterKind, type Instinct } from '../../data/instincts';
import { MONSTERS } from '../../data/monsters';
import { isGun, WEAPONS } from '../../data/weapons';
import { Scripts } from '../../systems/Script';
import { rules } from '../../systems/Settings';
import { Enemy, type EnemyContext } from './Enemy';

const { Clamp: clamp, FloatBetween: between } = Phaser.Math;

export interface Point {
  x: number;
  y: number;
}

/** calm: não sabe de nada; hunt: atrás do jogador; search: procurando; home: desistiu e volta para casa */
export type Mood = 'calm' | 'hunt' | 'search' | 'home';

/** Caçando, enxerga mais longe; distraído, só percebe pelas costas quem chega bem perto (px) */
const KEEN = 1.25;
const BLIND_SPOT = 110;
/** Tiro que tira esta fração da vida faz cambalear: larga o golpe que preparava. Depois fica firme por um tempo (ms) */
const REEL_SHARE = 0.3;
const REEL_MS = 300;
const FIRM_MS = 1700;
/** Empurrão que sobra num golpe comum e num que faz cambalear */
const PUSH = 0.25;
const REEL_PUSH = 0.5;
/** Lâmina e braço empurram mais que bala e seguram o próximo golpe dele por este tempo (ms) */
const STEEL_PUSH = 0.55;
const FLINCH_MS = 280;
/** Quem acabou de levar um corte não fere quem encosta por este tempo (ms) */
const SOFT_MS = 240;
/** Quem foi avisado por outro procura o jogador por este tempo sem vê-lo (fração do rastro) */
const TOLD_SHARE = 0.6;
/** Tempo de voo de um arremesso (s): do mais direto ao mais alto */
const LOB = { from: 0.5, to: 1.25, step: 0.08 };

/**
 * Monstro que caça: vê, ouve tiros, é avisado pelos outros, lembra onde viu o jogador, procura e volta para casa. Os golpes
 * são roteiros (`moves`); fora deles, cada quadro chama `live`.
 */
export abstract class Hunter extends Enemy {
  readonly instinct: Instinct;
  mood: Mood = 'calm';
  /** Está vendo o jogador agora */
  sees = false;
  protected readonly moves = new Scripts();
  /** Folga (ms) até poder atacar de novo */
  protected rest = between(200, 900);
  /** Onde acha que o jogador está (os pés dele) */
  protected readonly mark = new Phaser.Math.Vector2();
  protected readonly home: Phaser.Math.Vector2;
  /** Cada um tem o próprio passo: o bando não anda em bloco */
  private readonly gait = between(0.94, 1.08);
  /** Quanto ainda procura antes de desistir (ms) */
  protected searching = 0;
  /** Quando levou o último golpe do jogador (relógio da cena) */
  protected stung = -Infinity;
  private unseen = Infinity;
  private startle = 0;
  private reeling = 0;
  private cutAt = -Infinity;
  private firmUntil = 0;
  private flightPath: Point[] = [];
  private flightPlan = { x: 0, y: 0, until: 0 };

  constructor(scene: Phaser.Scene, x: number, y: number, kind: HunterKind, ctx: EnemyContext) {
    super(scene, x, y, kind, ctx);
    this.instinct = INSTINCTS[kind];
    this.home = new Phaser.Math.Vector2(this.x, this.y);
    this.mark.copy(this.home);
    ctx.pack.join(this);
  }

  /** O que faz quando não está no meio de um golpe */
  protected abstract live(time: number, delta: number): void;
  /** Parado, atento: o susto de quem acabou de ver o jogador */
  protected abstract stare(delta: number): void;
  /** Largou o golpe no meio (cambaleou ou foi aparado): guarda a mira, desfaz a pose */
  protected interrupted() {}

  /** Velocidade dele vezes isto */
  protected get pace() {
    return this.gait * rules().pace;
  }
  /** Um susto: quanto demora a reagir (ms) */
  private get fright() {
    return between(...this.instinct.startle) * rules().startle;
  }

  protected think(time: number, delta: number) {
    if (this.ctx.pack.doomed(this.body)) return this.die();
    this.sense(delta);
    if (this.reeling > 0) {
      this.reeling -= delta;
      this.body.velocity.x *= Math.exp(-delta / 90);
      if (!this.body.allowGravity) this.body.velocity.y *= Math.exp(-delta / 90);
      return;
    }
    this.moves.update(delta);
    // O golpe pode ter sido aparado agora mesmo: fica tonto já neste quadro
    if (this.moves.busy || this.dead || this.reeling > 0) return;
    this.rest -= delta;
    if (this.startle > 0 && (this.onFloor || !this.body.allowGravity)) {
      this.startle -= delta;
      this.face();
      return this.stare(delta);
    }
    this.live(time, delta);
  }

  // ---------- sentidos ----------
  private sense(delta: number) {
    if (this.playerGone) {
      this.sees = false;
      if (this.mood === 'hunt' || this.mood === 'search') this.giveUp();
      return;
    }
    const { player } = this;
    const { sight, high, track, search, leash } = this.instinct;
    const { senses } = rules();
    const behind = this.mood === 'calm' && (player.x - this.x) * this.dir < 0;
    this.sees = this.seesPlayer(behind ? BLIND_SPOT : sight * senses * (this.mood === 'calm' ? 1 : KEEN), high);
    if (this.sees) {
      this.unseen = 0;
      this.mark.set(player.x, player.y);
      if (this.mood !== 'hunt') {
        this.rouse(this.fright);
        this.ctx.pack.raise(this);
      }
      return;
    }
    this.unseen += delta;
    if (this.mood !== 'hunt') return;
    // Sem ver, ainda segue o rastro por um tempo; depois vai ao último lugar e procura
    if (this.unseen < track * senses) this.mark.set(player.x, player.y);
    else {
      this.mood = 'search';
      this.searching = search;
    }
    if (this.unseen > 700 && Math.hypot(this.x - this.home.x, this.y - this.home.y) > leash * senses) this.giveUp();
  }

  private rouse(startle: number) {
    if (this.mood === 'calm' || this.mood === 'home') this.startle = startle;
    this.mood = 'hunt';
  }

  protected giveUp() {
    this.mood = 'home';
    this.unseen = Infinity;
    this.ctx.pack.release(this);
  }

  /** Ouviu um tiro ou uma explosão em (x, y): vai ver o que é */
  hear(x: number, y: number) {
    if (this.dead || this.playerGone || this.mood === 'hunt') return;
    if (this.mood !== 'search') this.startle = this.fright + 80;
    this.mark.set(x, y);
    this.mood = 'search';
    this.searching = this.instinct.search;
  }

  /** Avisado: sabe onde o jogador está, mesmo sem vê-lo */
  told() {
    if (this.dead || this.playerGone || this.sees) return;
    this.rouse(this.fright + 120);
    this.mark.set(this.player.x, this.player.y);
    this.unseen = Math.min(this.unseen, this.instinct.track * (1 - TOLD_SHARE));
  }

  /** Cambaleando ou aberto depois de aparado */
  protected get dazed() {
    return this.reeling > 0;
  }

  /** Ainda sabe onde o jogador está, vendo ou pelo rastro */
  protected get tracking() {
    return this.mood === 'hunt';
  }

  /** Onde está o jogador: distância de lado, e quanto os pés dele estão acima dos seus (px) */
  protected get gap() {
    const { player } = this;
    return { dx: Math.abs(player.x - this.x), above: this.y - player.y };
  }

  // ---------- dor ----------
  protected override onHurt(hit: Hit) {
    const now = this.scene.time.now;
    // Apanhou: sabe de onde veio, e o susto é a metade
    if (hit.attacker === this.player && !this.playerGone) {
      this.stung = now;
      this.rouse((this.instinct.startle[0] / 2) * rules().startle);
      this.unseen = 0;
      this.mark.set(this.player.x, this.player.y);
    }
    if (this.puppet || hit.seep) return;
    const steel = hit.weapon in WEAPONS && !isGun(hit.weapon);
    if (steel) this.cutAt = now;
    if ((hit.stun || hit.damage >= this.maxHp * REEL_SHARE) && now > this.firmUntil) {
      this.firmUntil = now + FIRM_MS;
      if (!this.exposed) this.reel(hit.stun ?? REEL_MS);
      this.body.setVelocity(
        clamp(hit.kx * REEL_PUSH, -280, 280),
        this.body.allowGravity ? Math.min(this.body.velocity.y, -80) : clamp(hit.ky * REEL_PUSH, -200, 200),
      );
    } else if (steel) {
      this.rest = Math.max(this.rest, FLINCH_MS);
      this.body.velocity.x = clamp(hit.kx * STEEL_PUSH, -230, 230);
    } else this.body.velocity.x += clamp(hit.kx * PUSH, -160, 160);
  }

  /** Larga o que estiver fazendo e fica sem ação por um tempo */
  private reel(ms: number) {
    this.reeling = ms;
    this.abandon();
  }
  /** Larga o golpe no meio: cansa como se o tivesse dado */
  protected abandon() {
    const { rest } = MONSTERS[this.kind as HunterKind];
    if (this.moves.busy) this.rest = Math.max(this.rest, this.breather([rest[0], rest[0]]));
    this.moves.stop();
    this.ctx.pack.release(this);
    this.interrupted();
  }

  override get attacking() {
    return this.moves.busy;
  }
  override get harmless() {
    return super.harmless || this.reeling > 0 || this.scene.time.now - this.cutAt < SOFT_MS;
  }
  override stagger(ms: number) {
    this.reel(Math.max(ms, this.reeling));
  }
  override parried() {
    super.parried();
    this.body.setVelocity(-this.dir * 120, this.body.allowGravity ? -120 : 0);
  }

  protected override expire() {
    this.moves.stop();
    super.expire();
  }

  // ---------- golpes ----------
  /** Pede a vez de atacar de longe ou de perto; quem termina o golpe a devolve com `spent` */
  protected turn(kind: 'shot' | 'strike', heavy = false) {
    return this.ctx.pack.claim(kind, this, heavy);
  }
  /** Recém-ferido, o jogador fica um instante a salvo: falta no máximo `ms` para acabar? (Antes disso, golpe novo é desperdício) */
  protected bites(ms: number) {
    return this.player.sparedNear <= ms;
  }
  /** Fim do golpe: devolve a vez e descansa entre estes tempos (ms) */
  protected spent(rest: readonly [number, number]) {
    this.rest = this.breather(rest);
    this.ctx.pack.release(this);
  }

  /** Arremesso em arco de um ponto a outro sem bater na rocha, do mais direto ao mais alto; null: não há */
  protected lob(from: Point, to: Point, topSpeed: number) {
    const { nav } = this.ctx.pack;
    for (let t = Math.max(LOB.from, Math.abs(to.x - from.x) / topSpeed); t <= LOB.to; t += LOB.step) {
      const vx = (to.x - from.x) / t;
      const vy = (to.y - from.y) / t - (GRAVITY * t) / 2;
      const speed = Math.hypot(vx, vy);
      if (speed > topSpeed) continue;
      const at = (s: number) => ({ x: from.x + vx * s, y: from.y + vy * s + (GRAVITY * s * s) / 2 });
      const steps = Math.ceil(t / 0.05);
      let free = true;
      for (let i = 1; i <= steps && free; i++) {
        const [a, b] = [at((t * (i - 1)) / steps), at((t * i) / steps)];
        free = nav.clear(a.x, a.y, b.x, b.y);
      }
      if (free) return { angle: Math.atan2(vy, vx), speed, ms: t * 1000 };
    }
    return null;
  }

  // ---------- voar e nadar ----------
  /**
   * Voa (ou nada, com `medium`) para um ponto do centro do corpo, contornando a rocha. Devolve a distância que falta em linha
   * reta.
   */
  protected glide(to: Point, speed: number, delta: number, medium?: (x: number, y: number) => boolean) {
    const { nav } = this.ctx.pack;
    const { body } = this;
    const { x, y } = body.center;
    const [w, h] = [body.width, body.height];
    const now = this.scene.time.now;
    let next = to;
    if (nav.sweep(w, h, x, y, to.x, to.y)) this.flightPath = [];
    else {
      const plan = this.flightPlan;
      if (now > plan.until || Math.hypot(plan.x - to.x, plan.y - to.y) > 56) {
        this.flightPlan = { x: to.x, y: to.y, until: now + 700 };
        this.flightPath = nav.soar(w, h, { x, y }, to, medium) ?? [];
      }
      const path = this.flightPath;
      while (path.length && (Math.hypot(path[0].x - x, path[0].y - y) < 12 || (path[1] && nav.sweep(w, h, x, y, path[1].x, path[1].y)))) path.shift();
      if (path.length) next = path[0];
    }
    const dx = next.x - x;
    const dy = next.y - y;
    const len = Math.hypot(dx, dy) || 1;
    const v = next === to ? Math.min(speed, len * 4) : speed;
    const k = 1 - Math.exp(-delta / 130);
    body.velocity.x += ((dx / len) * v - body.velocity.x) * k;
    body.velocity.y += ((dy / len) * v - body.velocity.y) * k;
    return Math.hypot(to.x - x, to.y - y);
  }

  /** Quem voa, sem o jogador à mão: flutua em volta de casa, procura onde ele sumiu ou volta para casa */
  protected roam(time: number, delta: number, speed: number) {
    const bob = Math.sin(time / 300) * 8;
    if (this.mood === 'search') {
      const left = this.glide({ x: this.mark.x + Math.sin(time / 500) * 50, y: this.mark.y - 84 + bob }, speed, delta);
      this.searching -= left < 90 ? delta : delta * 0.35;
      if (this.searching <= 0) this.giveUp();
    } else {
      const left = this.glide({ x: this.home.x + Math.sin(time / 900) * 60, y: this.home.y - this.body.height / 2 + bob }, speed, delta);
      if (this.mood === 'home' && left < 90) this.mood = 'calm';
    }
    if (Math.abs(this.body.velocity.x) > 6) this.turnTo(this.body.velocity.x > 0 ? 1 : -1);
  }

  /** Vai parando no ar */
  protected hover(delta: number) {
    const k = Math.exp(-delta / 90);
    this.body.setVelocity(this.body.velocity.x * k, this.body.velocity.y * k);
  }

  /** O primeiro destes pontos em que o corpo cabe e de onde se vê o jogador (ou, se nenhum, em que ele cabe) */
  protected perch(spots: Point[]) {
    const { nav } = this.ctx.pack;
    const { width: w, height: h } = this.body;
    const c = this.player.body.center;
    const free = spots.filter((s) => nav.open(w, h, s.x, s.y));
    return free.find((s) => nav.clear(s.x, s.y, c.x, c.y)) ?? free[0] ?? null;
  }
}
