import Phaser from 'phaser';
import { GRAVITY } from '../../config';
import type { Link, Route } from '../../systems/Nav';
import type { Script } from '../../systems/Script';
import { Hunter, type Point } from './Hunter';

const { Between: int, Clamp: clamp, FloatBetween: between } = Phaser.Math;

/** Um destino para quem anda */
export interface Goal {
  /** Mudou a chave, mudou o destino */
  key: string | number;
  /** Quanto este lugar pesa (ms) ou null se não serve */
  want: (node: number, cost: number) => number | null;
  /** Sem chegar a nenhum, vai ao mais perto daqui (px, nos pés) */
  toward?: Point;
  /** Onde parar no último lugar (px) */
  x?: number;
  /** De quanto em quanto tempo escolhe de novo (ms) */
  every?: number;
  /** Peso a mais (ms) de passar por um lugar */
  shun?: (node: number) => number;
}
/** there: chegou a um lugar que serve; stuck: não há caminho (parou o mais perto que dá) */
export type Progress = 'going' | 'there' | 'stuck';

/** Passeia até esta distância de casa e para um pouco de vez em quando (px, ms) */
const STROLL = 170;
const PAUSE = [500, 1500] as const;
const STROLL_MS = [2200, 5200] as const;
/** Um caminho novo no máximo a cada tanto (ms) */
const RETHINK_MS = 220;
const REPLAN_MS = 1400;
/** Sem sair do lugar por este tempo (ms), o caminho não presta: evita-o um pouco */
const JAM_MS = 320;
const AVOID_MS = 3000;
const AVOID_COST = 4000;
/** Procurando, vira para o outro lado a cada tanto (ms) */
const LOOK_MS = 620;
/** Olho de quem está de pé, acima dos pés: fração da altura */
const EYE = 0.7;
/** Sem alcançar o jogador e levando tiro há menos que isto (ms), esconde-se por um tempo */
const STUNG_MS = 1500;
const HIDE_MS = [1500, 2600] as const;
/** Descansando ainda por mais que isto (ms), com o jogador à vista a menos de `x` px e noutro piso, espera em vez de segui-lo */
const WAIT = { ms: 200, x: 220, up: [40, 140] };
/** Sem caminho até o jogador por este tempo, espreita de onde o vê; e de quanto em quanto tempo confere se já dá (ms) */
const BAFFLED_MS = 450;
const LURK_MS = 900;
/** Espreitando, fica de lado a esta distância dele (px) */
const LURK = { from: 76, best: 92, to: 260 };
/** Quem atira, descansando ainda por mais que `rest` ms, fica num lugar por `ms` e vai para outro */
const LINGER = { ms: 450, rest: 500 };
/** Mudando de lugar: as alturas do salto (px); só no mais alto passa por cima do jogador; e o mínimo que se afasta dali */
const RISES = [30, 66, 108];
const OVER = 100;
const ASIDE = 44;
/** O bote que cai mais longe que isto do alvo, ou mais acima dele, foi parar noutro lugar (px) */
const STRAY = { x: 60, y: 40 };
/** Nadando, vai mais depressa que andando */
const SWIM = 1.7;

/**
 * Caçador que anda: vai aonde o jogador for pelos caminhos do Nav, andando, saltando, caindo das beiradas e descendo pelas
 * vigas, com a velocidade exata de cada salto. Alguns também nadam.
 */
export abstract class Walker extends Hunter {
  /** Pausa (ms) antes de saltar */
  protected spring = 70;
  /** Quão rápido ganha e perde velocidade (px/s²) */
  protected grip = 1500;
  protected swims = false;
  private route: Route | null = null;
  private leg = 0;
  /** A ligação que está cumprindo no ar */
  private flight: Link | null = null;
  private airTime = 0;
  private plan = { key: '' as Goal['key'], from: -1, revision: -1, at: -Infinity, every: REPLAN_MS };
  private avoid = new Map<number, number>();
  private crouch = 0;
  private jammed = 0;
  private wasX = 0;
  /** Altura (px) da viga da qual está descendo (0: nenhuma) */
  private slipping = 0;
  private swimming = false;
  private pause = 0;
  private stroll = 0;
  private turnBack = false;
  /** De onde atirou, ou onde parou, por último: o próximo lugar é outro */
  protected stand = NaN;
  private idle = 0;
  private hideUntil = 0;
  private baffled = 0;
  private lurkUntil = 0;

  override get slips() {
    if (this.slipping && this.y > this.slipping + 17) this.slipping = 0;
    return this.swimming || this.slipping > 0;
  }

  /** Pisando firme (e não saindo do chão agora) */
  protected get grounded() {
    return this.onFloor && this.body.velocity.y >= 0;
  }
  /** Nadando ou no meio de um salto: não é hora de golpe de chão */
  protected get steady() {
    return this.grounded && !this.flight && !this.crouch;
  }
  protected get afloat() {
    return this.swimming;
  }

  /** Voltou ao chão cumprindo o caminho */
  protected landed(_link: Link) {}

  protected override interrupted() {
    this.forget();
  }
  /** Larga o caminho, o salto ou o nado em que estava */
  private forget() {
    this.route = null;
    this.flight = null;
    this.crouch = 0;
    this.swimming = false;
    this.body.setAllowGravity(true);
  }

  protected override giveUp() {
    super.giveUp();
    this.ctx.pack.take(this, null);
  }

  // ---------- pernas ----------
  /** Para onde estiver (na água, vai parando; no ar, primeiro termina o salto) */
  protected halt(delta: number) {
    if (this.swimming) return this.hover(delta);
    if (this.aloft(delta)) return;
    this.crouch = 0;
    this.run(0, delta);
  }

  /** Leva a velocidade até `v`; `look`: vira para onde anda */
  protected run(v: number, delta: number, look = true) {
    const { velocity } = this.body;
    const step = (this.grip * delta) / 1000;
    velocity.x += clamp(v - velocity.x, -step, step);
    if (v && look) this.turnTo(v > 0 ? 1 : -1);
  }

  /** Está no ar? Quem saltou mantém a velocidade do salto até pousar */
  private aloft(delta: number) {
    const { body } = this;
    const down = this.grounded;
    if (!this.flight) {
      if (down) return false;
      const link = this.route?.links[this.leg];
      if (link?.kind !== 'fall') return true;
      this.flight = link;
      this.airTime = 0;
    }
    const { flight } = this;
    this.airTime += delta;
    if (down && this.airTime > 50 && !this.slipping) {
      this.flight = null;
      const at = this.route?.links.indexOf(flight) ?? -1;
      if (at >= 0 && this.footing === flight.to) this.leg = at + 1;
      else this.route = null;
      this.landed(flight);
      return false;
    }
    body.setVelocityX(flight.vx);
    if (this.airTime > 3000) this.forget();
    return true;
  }

  /** O lugar em que está pisando */
  protected get footing() {
    return this.ctx.pack.nav.under(this.instinct.build, this.x, this.y, 1);
  }

  /** Um passo na direção do destino. `backwards`: recua sem dar as costas */
  protected travel(goal: Goal, speed: number, delta: number, backwards = false): Progress {
    this.float(false);
    if (this.aloft(delta)) return 'going';
    const { nav } = this.ctx.pack;
    const now = this.scene.time.now;
    const here = this.footing;
    const { plan } = this;
    const link = this.route?.links[this.leg];
    const age = now - plan.at;
    const lost = !this.route || (!!link && here !== link.from && here !== link.to);
    const stale = age > plan.every || (goal.key !== plan.key && age > RETHINK_MS) || plan.revision !== nav.revision;
    if ((lost && (here !== plan.from || age > RETHINK_MS)) || (stale && !this.crouch)) this.choose(goal, here, speed, now);
    const { route } = this;
    if (!route) {
      this.grope(goal.toward, speed, delta);
      return 'stuck';
    }
    // O trecho reto de uma vez: até a próxima vez em que sai do chão
    const { links } = route;
    let end = this.leg;
    while (links[end]?.kind === 'walk') {
      end++;
      if (links[end - 1].to === here) this.leg = end;
    }
    const next = links[end] as Link | undefined;
    const last = end ? links[end - 1].landX : nav.spot(this.instinct.build, here);
    const stop = next ? next.x : goal.x === undefined ? last : clamp(goal.x, last - 14, last + 14);
    const dx = stop - this.x;
    const side = Math.sign(dx);
    if (next?.kind === 'fall') {
      const out = Math.sign(next.vx);
      if (here === next.from) this.leg = end;
      if ((this.x - next.x) * out > -14) {
        this.body.setVelocityX(next.vx);
        this.turnTo(out > 0 ? 1 : -1);
      } else this.run(out * speed, delta, !backwards);
      this.watch(delta, out * speed, next.to, now);
      return 'going';
    }
    // Com a parede encostada no lugar em que ia parar, já chegou
    const walled = !next && (side < 0 ? this.body.blocked.left : this.body.blocked.right);
    if (Math.abs(dx) > (next ? 3 : 6) && !walled) {
      const v = Math.min(this.tailing ? speed * 0.5 : speed, Math.abs(dx) * 11 + 26);
      if (Math.abs(dx) < 36 && Math.abs(this.body.velocity.x) > v) this.body.velocity.x = side * v;
      this.run(side * v, delta, !backwards);
      this.crouch = 0;
      this.watch(delta, side * v, links[this.leg]?.to ?? -1, now);
      return 'going';
    }
    this.jammed = 0;
    if (!next) {
      this.halt(delta);
      return route.reached ? 'there' : 'stuck';
    }
    this.body.setVelocityX(0);
    if (next.vx) this.turnTo(next.vx > 0 ? 1 : -1);
    this.crouch += delta;
    if (this.crouch >= this.spring) {
      this.leg = end;
      this.takeOff(next);
    }
    return 'going';
  }

  /** Escolhe um caminho */
  private choose(goal: Goal, here: number, speed: number, now: number) {
    const { pack } = this.ctx;
    this.plan = { key: goal.key, from: here, revision: pack.nav.revision, at: now, every: (goal.every ?? REPLAN_MS) * this.pace };
    this.leg = 0;
    this.crouch = 0;
    const crowd = pack.crowd(this);
    const shun = (n: number) => crowd(n) + (goal.shun?.(n) ?? 0) + ((this.avoid.get(n) ?? 0) > now ? AVOID_COST : 0);
    this.route = pack.nav.seek(this.instinct.build, here, speed, goal.want, { toward: goal.toward, shun });
    pack.take(this, this.route && this.mood === 'hunt' ? this.route.links.map((l) => l.to) : null);
  }

  private takeOff(link: Link) {
    this.crouch = 0;
    this.airTime = 0;
    this.flight = link;
    // Desconta o que faltou para o ponto exato da saída
    this.body.setVelocity(link.vx && link.vx + ((link.x - this.x) * 1000) / link.air, link.vy);
    if (link.kind === 'drop') this.slipping = this.y;
  }

  /** Quer andar e não sai do lugar: esquece este caminho por um tempo */
  private watch(delta: number, want: number, node: number, now: number) {
    this.jammed = Math.abs(this.x - this.wasX) < (Math.abs(want) * delta) / 4000 ? this.jammed + delta : 0;
    this.wasX = this.x;
    if (this.jammed < JAM_MS) return;
    this.jammed = 0;
    if (node >= 0) this.avoid.set(node, now + AVOID_MS);
    this.route = null;
  }

  /** Não dá para seguir em frente: parede, beirada, lugar seguro ou espinhos */
  protected get barred() {
    if (this.hitWall || this.edgeAhead || this.wardAhead) return true;
    const { nav } = this.ctx.pack;
    const ahead = nav.under(this.instinct.build, this.x + this.dir * (this.body.width / 2 + 10), this.y, 1);
    return ahead >= 0 && nav.spiked(ahead);
  }

  /** Fora de qualquer caminho: anda para o lado do destino, sem cair */
  private grope(to: Point | undefined, speed: number, delta: number) {
    const dx = (to?.x ?? this.home.x) - this.x;
    if (Math.abs(dx) > 8) this.turnTo(dx > 0 ? 1 : -1);
    this.run(Math.abs(dx) > 8 && !this.barred ? this.dir * speed : 0, delta);
  }

  /** Outro caçador logo à frente, no mesmo rumo: abre espaço entre os dois */
  private get tailing() {
    if (this.mood !== 'hunt') return false;
    for (const h of this.ctx.pack.near(this.x + this.dir * 14, this.y, 13, this)) if ((h.x - this.x) * this.dir > 1) return true;
    return false;
  }

  // ---------- saltos de ataque ----------
  /**
   * Bote: salta até um ponto (px, nos pés), subindo uns `rise` px, a no máximo `reach` px/s. Se o arco for parar noutro piso
   * (uma viga no caminho), tenta outros mais baixos; `sure`: se nenhum chega ao piso certo, desiste. Devolve se saltou (não
   * salta se é alto demais ou se cairia num perigo).
   */
  protected pounce(to: Point, rise: number, reach: number, sure = false) {
    const { build } = this.instinct;
    const { nav } = this.ctx.pack;
    const climb = this.y - to.y;
    const lowest = Math.max(16, climb + 14);
    const highest = build.jump ** 2 / (2 * GRAVITY);
    let way: [number, number] | null = null;
    for (const top of [rise, rise * 0.7, rise * 0.45].map((r) => Math.max(r, lowest))) {
      if (top > highest) return false;
      const air = Math.sqrt((2 * top) / GRAVITY) + Math.sqrt((2 * Math.max(6, top - climb)) / GRAVITY);
      const vx = clamp((to.x - this.x) / air, -reach, reach);
      const vy = -Math.sqrt(2 * GRAVITY * top);
      const at = nav.hop(build, this.x, this.y, vx, vy);
      if (!at) continue;
      const good = Math.abs(at.x - to.x) < STRAY.x && nav.feet(at.node) > to.y - STRAY.y;
      if (good || !(way || sure)) way = [vx, vy];
      if (good) break;
    }
    if (!way) return false;
    this.forget();
    this.body.setVelocity(...way);
    if (way[0]) this.turnTo(way[0] > 0 ? 1 : -1);
    return true;
  }

  /**
   * Salta para o melhor lugar ao alcance: `worth` diz quanto vale pousar com os pés em (x, feet) subindo `rise` px, ou null
   * se não serve. A no máximo `reach` px/s; devolve se saltou.
   */
  protected bound(worth: (x: number, feet: number, rise: number) => number | null, reach: number, rises: readonly number[]) {
    const { nav } = this.ctx.pack;
    let best = 0;
    let way: [number, number] | null = null;
    for (const rise of rises) {
      const vy = -Math.sqrt(2 * GRAVITY * rise);
      for (const vx of [1, 0.65, 0.35, -0.35, -0.65, -1].map((k) => k * reach)) {
        const at = nav.hop(this.instinct.build, this.x, this.y, vx, vy);
        const w = at && worth(at.x, nav.feet(at.node), rise);
        if (w && w > best) [way, best] = [[vx, vy], w];
      }
    }
    if (!way) return false;
    this.forget();
    this.body.setVelocity(...way);
    this.turnTo(way[0] > 0 ? 1 : -1);
    return true;
  }

  /** Salta para outro lugar à vista do jogador, a uns `best` px dele, a no máximo `reach` px/s; devolve se saltou */
  protected dodge(best: number, reach: number) {
    const { nav } = this.ctx.pack;
    const { x: px, y: py } = this.player.body.center;
    const side = Math.sign(this.x - px);
    const eye = this.instinct.build.h * EYE;
    const worth = (x: number, feet: number, rise: number) => {
      if (Math.abs(x - this.x) < ASIDE || (Math.sign(x - px) !== side && rise < OVER)) return null;
      return 500 - Math.abs(Math.hypot(x - px, feet - py) - best) + (nav.clear(x, feet - eye, px, py) ? 160 : 0) + between(0, 50);
    };
    return this.bound(worth, reach, RISES);
  }

  /** Espera pousar */
  protected *landing(): Script {
    yield 60;
    yield () => this.grounded;
  }

  // ---------- água ----------
  private float(on: boolean) {
    if (on === this.swimming) return;
    this.forget();
    this.swimming = on;
    this.body.setAllowGravity(!on);
  }

  /** Os dois dentro d'água: nada direto até ele */
  private swim(speed: number, delta: number) {
    const { pack } = this.ctx;
    const me = this.body.center;
    const prey = this.player.body.center;
    const wet = (x: number, y: number) => pack.wet(x, y);
    this.float(this.swims && this.tracking && wet(me.x, me.y) && wet(prey.x, prey.y));
    if (!this.swimming) return false;
    this.glide(prey, speed * SWIM, delta, wet);
    this.face();
    return true;
  }

  // ---------- destinos ----------
  /**
   * Vai até o jogador, andando ou nadando. Descansando, não o segue de piso em piso. Sem caminho, não fica colado na parede
   * embaixo dele: recua até onde o vê e espera ali, até haver como chegar.
   */
  protected stalk(speed: number, delta: number): Progress {
    if (this.swim(speed, delta)) return 'going';
    if (this.waiting) {
      this.halt(delta);
      this.face();
      return 'stuck';
    }
    const goal = this.toPrey;
    const now = this.scene.time.now;
    if (this.lurkUntil && now >= this.lurkUntil) this.lurkUntil = this.reaches(goal, speed) ? 0 : now + LURK_MS;
    if (this.lurkUntil) {
      const at = this.pursue(this.toLookout, speed, delta);
      if (at === 'going') return at;
      this.face();
      return 'stuck';
    }
    const at = this.pursue(goal, speed, delta);
    this.baffled = this.route?.reached === false && this.player.onGround ? this.baffled + delta : 0;
    if (this.baffled > BAFFLED_MS) {
      this.baffled = 0;
      this.lurkUntil = now + LURK_MS;
    }
    return at;
  }

  /** Descansando, com o jogador à vista e perto, mas noutro piso: encara-o dali */
  private get waiting() {
    if (this.rest < WAIT.ms || !this.sees || !this.steady || this.gap.dx > WAIT.x) return false;
    const { pack } = this.ctx;
    const node = pack.prey(this.instinct.build);
    const up = node < 0 ? 0 : Math.abs(pack.nav.feet(node) - this.y);
    return up > WAIT.up[0] && up < WAIT.up[1];
  }

  /** Há caminho daqui até lá? */
  private reaches({ want }: Goal, speed: number) {
    return !!this.ctx.pack.nav.seek(this.instinct.build, this.footing, speed, want)?.reached;
  }

  /** Como `travel`; mas, sem como chegar e levando tiro, esconde-se por um tempo */
  protected pursue(goal: Goal, speed: number, delta: number, backwards = false): Progress {
    const now = this.scene.time.now;
    if (now < this.hideUntil) {
      if (this.travel(this.toCover, speed, delta) !== 'going') this.halt(delta);
      return 'stuck';
    }
    const at = this.travel(goal, speed, delta, backwards);
    if (at === 'stuck' && now - this.stung < STUNG_MS) this.hideUntil = now + between(...HIDE_MS);
    return at;
  }

  /** Atrás do jogador, ou de onde o viu por último */
  protected get toPrey(): Goal {
    const { pack } = this.ctx;
    const { build } = this.instinct;
    const node = this.tracking ? pack.prey(build) : pack.nav.under(build, this.mark.x, this.mark.y);
    return { key: node, want: (n) => (n === node ? 0 : null), toward: this.mark, x: this.mark.x };
  }

  protected get toHome(): Goal {
    const { pack } = this.ctx;
    const node = pack.nav.under(this.instinct.build, this.home.x, this.home.y);
    return { key: `home${node}`, want: (n) => (n === node ? 0 : null), toward: this.home };
  }

  /** Quem atira não vira alvo parado: chegou a um bom lugar (`at`) e ainda descansa? Fica um pouco e vai andando para outro */
  protected linger(at: Progress, delta: number) {
    this.idle = at === 'there' ? this.idle + delta : 0;
    if (this.idle < LINGER.ms || this.rest < LINGER.rest) return;
    this.idle = 0;
    this.stand = this.x;
  }

  /**
   * De onde se vê o jogador, a uma distância entre `min` e `max` (de preferência `best`) e dentro da tela; se der, longe de
   * `stand`.
   */
  protected toVantage([min, best, max]: readonly [number, number, number]): Goal {
    const { stand } = this;
    const { nav } = this.ctx.pack;
    const { build } = this.instinct;
    const { x: px, y: py } = this.player.body.center;
    const { left, right, top, bottom } = this.ctx.pack.frame;
    const others = [...this.ctx.pack.near(px, py, 460, this)].map((h) => h.x);
    return {
      key: `vantage${Math.round(stand)}`,
      every: 900,
      toward: this.mark,
      want: (n) => {
        const x = nav.spot(build, n);
        const y = nav.feet(n) - build.h * EYE;
        const d = Math.hypot(x - px, y - py);
        if (d < min || d > max || x < left || x > right || y < top || y > bottom || !nav.clear(x, y, px, py)) return null;
        return Math.abs(d - best) * 3 + (others.some((o) => Math.abs(o - x) < 40) ? 400 : 0) + (Math.abs(x - stand) < 70 ? 700 : 0);
      },
    };
  }

  /** Espreita: à vista do jogador, nem embaixo dele nem longe */
  private get toLookout(): Goal {
    const { nav } = this.ctx.pack;
    const { build } = this.instinct;
    const { x: px, y: py } = this.player.body.center;
    return {
      key: 'lookout',
      every: 900,
      toward: this.mark,
      want: (n) => {
        const x = nav.spot(build, n);
        const d = Math.abs(x - px);
        return d < LURK.from || d > LURK.to || !nav.clear(x, nav.feet(n) - build.h * EYE, px, py) ? null : Math.abs(d - LURK.best) * 18;
      },
    };
  }

  /** Fora da vista do jogador */
  protected get toCover(): Goal {
    const { nav } = this.ctx.pack;
    const { build } = this.instinct;
    const { x: px, y: py } = this.player.body.center;
    return { key: 'cover', every: 1200, want: (n) => (nav.clear(nav.spot(build, n), nav.feet(n) - build.h * EYE, px, py) ? null : 0) };
  }

  // ---------- sem o jogador ----------
  /** Passeia perto de casa, procura onde o jogador sumiu, ou volta para casa */
  protected prowl(delta: number, slow: number, quick: number) {
    if (this.mood === 'calm') return this.wander(slow, delta);
    if (this.mood === 'home') {
      const at = this.travel(this.toHome, quick, delta);
      if (at === 'going') return;
      // Sem caminho de volta, a casa passa a ser aqui
      if (at === 'stuck') this.home.set(this.x, this.y);
      this.mood = 'calm';
      return;
    }
    if (this.searching === this.instinct.search && this.travel(this.toPrey, quick, delta) === 'going') return;
    const before = Math.ceil(this.searching / LOOK_MS);
    this.searching -= delta;
    this.halt(delta);
    if (Math.ceil(this.searching / LOOK_MS) < before) this.turnTo(this.dir > 0 ? -1 : 1);
    if (this.searching <= 0) this.giveUp();
  }

  private wander(speed: number, delta: number) {
    this.float(false);
    if (this.aloft(delta)) return;
    const back = this.home.x - this.x;
    if (this.pause > 0) {
      this.pause -= delta;
      this.halt(delta);
      if (this.pause > 0) return;
      this.stroll = int(...STROLL_MS);
      if (this.turnBack) this.turnTo(this.dir > 0 ? -1 : 1);
      return;
    }
    this.stroll -= delta;
    this.run(this.dir * speed, delta);
    // Parado, a parede deixa de contar como encostada: a decisão de dar meia-volta é tomada agora
    this.turnBack = this.barred || back * this.dir < -STROLL;
    if (this.turnBack || this.stroll <= 0) this.pause = int(...PAUSE);
  }
}
