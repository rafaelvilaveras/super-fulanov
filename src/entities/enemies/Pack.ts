import Phaser from 'phaser';
import type { Combat } from '../../combat/Combat';
import type { Hit, Target } from '../../combat/types';
import { GRAVITY, PLAYER } from '../../config';
import { MONSTER_ATTACKS } from '../../data/monsters';
import type { WeaponDef } from '../../data/weapons';
import type { Level } from '../../systems/Level';
import { Nav, type Build } from '../../systems/Nav';
import type { Area } from '../../systems/Rooms';
import type { Sanctuary } from '../../systems/Sanctuary';
import type { Player } from '../Player';
import type { Enemy } from './Enemy';
import { Habits } from './Habits';
import type { Hunter } from './Hunter';

/** Quantos atacam ao mesmo tempo, de longe (`shot`), de perto (`strike`) e ao todo: os outros encostam e esperam a vez */
const TURNS = { shot: 2, strike: 2 };
const MOST = 3;
/** Entre o começo de um ataque e o de outro monstro passa ao menos isto (ms): vêm em sequência, não num bolo só */
const BEAT_MS = { shot: 900, strike: 450 };
export type Turn = keyof typeof TURNS;
/** Ninguém segura a vez por mais que isto (ms) */
const TURN_MS = 5000;
/** Quem está perto de um monstro que viu o jogador fica sabendo (px) */
const CALL = { x: 420, y: 170 };
/** Uma explosão se ouve de mais longe que um tiro; o som quase não muda de andar (px) */
const BLAST = 1.35;
const FLOOR_HEIGHT = 230;
/** Pulando, o jogador ainda conta no lugar de onde saiu por este tempo (ms) */
const HANG_MS = 420;
/** Quanto pesa (ms) passar por onde outro já vai: o bando dá a volta em vez de fazer fila */
const QUEUE_COST = 260;
/** Preparo dos caminhos em segundo plano (ms por quadro) */
const WARM_MS = 2.5;
/** O lugar seguro começa um pouco antes para quem é largo */
const WARD_MARGIN = 12;
/** Para a música: quem caça de perto, quem ainda conta de longe e quem está à vista (px para cada lado) */
const CLOSE = { x: 420, y: 240 };
const AROUND = { x: 900, y: 460 };
const VIEW = { x: 320, y: 190 };
/** A câmera só anda quando o jogador sai de uma zona no meio da tela: a vista pode estar deslocada até isto (px) */
const FRAME_PAD = { x: 40, y: 34 };
/** O corpo do jogador: para saber onde ele vai pousar */
const PREY: Build = { id: 'prey', w: PLAYER.width, h: PLAYER.height, jump: 0, leap: 0 };

/** O que os monstros de uma fase dividem: os caminhos, a vez de atacar, o alarme e o que sabem do jogador */
export class Pack {
  readonly nav: Nav;
  /** O que eles aprenderam do jeito de jogar dele */
  readonly habits: Habits;
  private hunters = new Set<Hunter>();
  private turns: Record<Turn, Map<Enemy, number>> = { shot: new Map(), strike: new Map() };
  /** Quem está dando um golpe pesado: até ele acabar, ninguém atira */
  private heavy: Enemy | null = null;
  /** Quando começou o último ataque de cada tipo */
  private began: Record<Turn, number> = { shot: -Infinity, strike: -Infinity };
  /** Por onde cada um vai */
  private routes = new Map<Hunter, Set<number>>();
  private builds = new Set<Build>();
  private footing = new Map<Build, { node: number; tick: number }>();
  /** Lava, ácido e abismos */
  private deadly: Area[] = [];
  private hang = 0;
  private tick = 0;
  private seen: number;

  constructor(
    private scene: Phaser.Scene,
    private player: Player,
    combat: Combat,
    private level: Level,
    ground: Phaser.Tilemaps.TilemapLayer,
    private sanctuary: Sanctuary,
  ) {
    this.nav = new Nav(ground, this.survey());
    this.habits = new Habits(this.nav, player);
    this.seen = level.revision;
    const heard = (shooter: Target, _def: WeaponDef, x: number, y: number) => {
      if (shooter === player) this.noise(x, y);
    };
    const blast = (x: number, y: number) => this.noise(x, y, BLAST);
    const struck = (target: Target, { attacker, damage, weapon }: Hit) => {
      if (target === player && damage > 0 && weapon === MONSTER_ATTACKS.spit.id && attacker?.team === 'monster') this.habits.hit();
    };
    combat.on('fired', heard).on('explode', blast).on('hit', struck);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => combat.off('fired', heard).off('explode', blast).off('hit', struck));
  }

  /** O que muda na fase, para os caminhos */
  private survey() {
    const { barriers, deadly, hidden } = this.level.obstacles;
    this.deadly = deadly;
    const safe = this.sanctuary.zones.map((z) => ({ x: z.x - WARD_MARGIN, y: z.y, w: z.w + WARD_MARGIN * 2, h: z.h }));
    return { barriers, deadly, forbidden: [...hidden, ...safe] };
  }

  join(h: Hunter) {
    this.hunters.add(h);
    this.builds.add(h.instinct.build);
    h.once('died', () => this.leave(h));
    h.once(Phaser.GameObjects.Events.DESTROY, () => this.leave(h));
  }

  private leave(h: Hunter) {
    this.hunters.delete(h);
    this.routes.delete(h);
    this.release(h);
  }

  /** A cada quadro, antes dos monstros */
  update(delta: number) {
    this.tick++;
    this.hang = this.player.onGround ? 0 : this.hang + delta;
    this.habits.update(delta);
    if (this.level.revision !== this.seen) {
      this.seen = this.level.revision;
      this.nav.refresh(this.survey());
    }
    for (const b of this.builds) if (!this.nav.warm(b, WARM_MS)) break;
  }

  // ---------- a vez de atacar ----------
  /** `heavy`: golpe que não se mistura com tiros (a investida do Brutamontes): um espera o outro */
  claim(turn: Turn, who: Enemy, heavy = false) {
    const held = this.turns[turn];
    const now = this.scene.time.now;
    for (const list of Object.values(this.turns)) for (const [e, until] of list) if (!e.alive || now > until) list.delete(e);
    if (this.heavy && !this.turns.strike.has(this.heavy)) this.heavy = null;
    const busy = this.turns.shot.size + this.turns.strike.size;
    if (!held.has(who) && (held.size >= TURNS[turn] || busy >= MOST || now - this.began[turn] < BEAT_MS[turn])) return false;
    if (heavy ? this.turns.shot.size : turn === 'shot' && this.heavy && this.heavy !== who) return false;
    if (heavy) this.heavy = who;
    if (!held.has(who)) this.began[turn] = now;
    held.set(who, now + TURN_MS);
    return true;
  }

  release(who: Enemy) {
    if (this.heavy === who) this.heavy = null;
    this.turns.shot.delete(who);
    this.turns.strike.delete(who);
  }

  // ---------- alarme ----------
  private noise(x: number, y: number, loud = 1) {
    for (const h of this.hunters) if (Math.abs(h.y - y) < FLOOR_HEIGHT && Math.hypot(h.x - x, h.y - y) < h.instinct.hears * loud) h.hear(x, y);
  }

  /** Um deles viu o jogador: os de perto ficam sabendo */
  raise(by: Hunter) {
    for (const h of this.hunters) if (h !== by && Math.abs(h.x - by.x) < CALL.x && Math.abs(h.y - by.y) < CALL.y) h.told();
  }

  /** O perigo em volta, para a música: 2 = alguém caça o jogador de perto; 1 = caça de longe, procura ou está à vista */
  get threat(): 0 | 1 | 2 {
    const { x, y } = this.player;
    let worst: 0 | 1 = 0;
    for (const h of this.hunters) {
      const within = (box: { x: number; y: number }) => Math.abs(h.x - x) < box.x && Math.abs(h.y - y) < box.y;
      if (h.mood === 'hunt' && within(CLOSE)) return 2;
      if (worst || !within(AROUND)) continue;
      if (h.mood === 'hunt' || h.mood === 'search' || (within(VIEW) && this.nav.clear(h.x, h.y - 16, x, y - 16))) worst = 1;
    }
    return worst;
  }

  // ---------- rotas ----------
  take(h: Hunter, nodes: Iterable<number> | null) {
    if (nodes) this.routes.set(h, new Set(nodes));
    else this.routes.delete(h);
  }

  /** Peso (ms) de passar por cada lugar para este monstro */
  crowd(h: Hunter) {
    const others = [...this.routes].filter(([o]) => o !== h).map(([, nodes]) => nodes);
    return (n: number) => {
      let cost = 0;
      for (const nodes of others) if (nodes.has(n)) cost += QUEUE_COST;
      return Math.min(cost, QUEUE_COST * 3);
    };
  }

  /** Outros caçadores vivos perto deste ponto */
  *near(x: number, y: number, r: number, except?: Hunter) {
    for (const h of this.hunters) if (h !== except && Math.abs(h.x - x) < r && Math.abs(h.y - y) < r) yield h;
  }

  // ---------- o jogador ----------
  /** O lugar em que o jogador pisa, para um corpo deste tamanho (-1: nenhum em que ele caiba) */
  prey(b: Build) {
    const known = this.footing.get(b) ?? { node: -1, tick: -1 };
    if (known.tick === this.tick) return known.node;
    known.tick = this.tick;
    const { player } = this;
    if (!this.hang || this.hang > HANG_MS || known.node < 0) known.node = this.nav.under(b, player.x, player.y);
    this.footing.set(b, known);
    return known.node;
  }

  /** Onde o centro do jogador vai estar daqui a `ms` se ele continuar como vai (`share`: quanto disso o monstro adivinha) */
  lead(ms: number, share = 1) {
    const { body } = this.player;
    const { x, y } = body.center;
    const t = (ms / 1000) * share;
    let tx = x + body.velocity.x * t;
    let ty = y;
    if (this.hang) {
      const floor = this.nav.under(PREY, x, body.bottom);
      const land = floor < 0 ? Infinity : this.nav.feet(floor) - body.height / 2;
      ty = Math.min(land, y + body.velocity.y * t + (GRAVITY * t * t) / 2);
    }
    // Uma parede no caminho segura o jogador
    for (let i = 0; i < 4 && !this.nav.clear(x, y, tx, ty); i++) [tx, ty] = [x + (tx - x) * 0.6, y + (ty - y) * 0.6];
    return { x: tx, y: ty };
  }

  /** O que a câmera mostra quando está assentada no jogador, com folga: só dali se ataca de longe */
  get frame() {
    const cam = this.scene.cameras.main;
    const { width: w, height: h } = cam.worldView;
    const b = cam.getBounds();
    const seat = (at: number, size: number, from: number, long: number) => Phaser.Math.Clamp(at - size / 2, from, Math.max(from, from + long - size));
    const x = seat(this.player.x - cam.followOffset.x, w, b.x, b.width);
    const y = seat(this.player.y - cam.followOffset.y, h, b.y, b.height);
    return { left: x + FRAME_PAD.x, right: x + w - FRAME_PAD.x, top: y + FRAME_PAD.y, bottom: y + h - FRAME_PAD.y };
  }

  // ---------- o lugar ----------
  wet(x: number, y: number) {
    return this.level.wet(x, y);
  }

  /** Caiu na lava, no ácido ou no abismo */
  doomed(b: { x: number; y: number; right: number; bottom: number }) {
    return this.deadly.some((h) => b.right > h.x && b.x < h.x + h.w && b.bottom > h.y + 6 && b.y < h.y + h.h);
  }
}
