import Phaser from 'phaser';
import { sceneTexture, type LooseFrame, type LooseKind, type LooseThing, type SceneData, type Stuff } from '../art/scenes';
import { closestPoint, type Combat } from '../combat/Combat';
import type { Shape } from '../combat/types';
import { TILE_SIZE as TS } from '../config';
import { play } from './Audio';
import type { Backdrop } from './Backdrop';
import type { Fx } from './Fx';
import type { PixelLight } from './PixelLight';
import { submerged } from './WaterLook';

const { FloatBetween: between, Clamp: clamp } = Phaser.Math;

/** Na frente das chamas e das paredes que se quebram, atrás das manchas de sangue; os cacos, na frente delas */
const THING_DEPTH = -27;
const SHARD_DEPTH = -4;
/** Quanto a sombra na parede sai do objeto (SHADE_AT em scripts/art/scene/loose.mjs) */
const SHADE_AT = [4, 3] as const;
/** Só quebra o que aparece na tela, com esta folga (px): nada se perde longe dos olhos */
const MARGIN = 24;
/** Um golpe que dura (feixe, lâmina girando) só conta de novo no mesmo objeto depois disto (ms) */
const AGAIN_MS = 90;
/** Um corpo a mais que isto (px/s) leva embora o que estiver no caminho, com este dano */
const RUSH = { speed: 380, damage: 40 };
/** Dano de uma explosão num objeto: nenhum resiste */
const BLAST = 100;
/** Tremor de quem apanhou e ficou de pé (ms) */
const TREMBLE_MS = 150;
/** Queda dos cacos (px/s²; na água, bem mais devagar), quantos ficam no chão e quanto os mais antigos levam para sumir (ms) */
const FALL = 1100;
const SINK = { fall: 200, drag: 3.2, max: 60 };
const LITTER = 170;
const FADE_MS = 600;
/** Quem está em cima de um que quebrou cai logo depois (ms) */
const TOPPLE_MS = 110;

/** Como cada matéria se desfaz: quanto o caco pula de volta do chão, quantas lascas voam e quanto pó levanta */
const FEEL: Record<Stuff, { bounce: number; chips: number; dust: number }> = {
  wood: { bounce: 0.32, chips: 10, dust: 2 },
  clay: { bounce: 0.24, chips: 12, dust: 3 },
  iron: { bounce: 0.34, chips: 2, dust: 0 },
  glass: { bounce: 0.28, chips: 14, dust: 0 },
  wax: { bounce: 0.16, chips: 5, dust: 0 },
  bone: { bounce: 0.36, chips: 7, dust: 2 },
  stone: { bounce: 0.18, chips: 12, dust: 5 },
  cloth: { bounce: 0.05, chips: 4, dust: 4 },
  flesh: { bounce: 0.1, chips: 0, dust: 0 },
  plant: { bounce: 0.12, chips: 8, dust: 0 },
};

/** Objeto no lugar. O `body` tem a forma do corpo de um alvo: os golpes de perto o medem do mesmo jeito */
export class Thing {
  readonly body: Shape;
  whole = true;
  /** Dano que ainda aguenta */
  left: number;
  /** Último golpe que contou (ms) */
  struckAt = -Infinity;
  tremble = 0;
  /** Tempo até voltar (só no treino) */
  back = 0;

  constructor(
    readonly kind: LooseKind,
    readonly at: LooseThing,
    readonly image: Phaser.GameObjects.Image,
    readonly shade: Phaser.GameObjects.Image | null,
  ) {
    const [, , w, h, , oy] = kind.whole;
    const [left, top] = [image.x - image.displayOriginX, at.y - oy];
    this.body = {
      x: left,
      y: top,
      left,
      top,
      right: left + w,
      bottom: top + h,
      halfWidth: w / 2,
      center: new Phaser.Math.Vector2(left + w / 2, top + h / 2),
    };
    this.left = kind.tough ?? 0;
  }
}

/** Caco no ar ou no chão */
interface Shard {
  image: Phaser.GameObjects.Image;
  of: Thing;
  /** Desenho reto e girado 45°: os outros rumos saem deles, de 90 em 90 graus */
  frames: [string, string];
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Oitavos de volta, e quantos por segundo */
  turn: number;
  spin: number;
  w: number;
  h: number;
  hops: number;
}

export interface ClutterOptions {
  /** Um objeto se quebrou em (x, y) (o apoio dele) */
  onBreak?: (x: number, y: number) => void;
  /** Volta ao lugar depois de tanto tempo (ms): só no treino */
  regrow?: number;
}

/**
 * Objetos do cenário que quebram: barris, caixotes, vasos, velas, ossos... Não são alvos (não atrapalham a mira, a garra nem
 * a fúria): os golpes só avisam por onde passaram, atravessam e os deixam em cacos.
 */
export class Clutter {
  private things: Thing[];
  /** Os inteiros que estão à vista, a cada quadro */
  private shown: Thing[] = [];
  private flying: Shard[] = [];
  private litter: Shard[] = [];
  /** Quantos objetos inteiros ainda dão cada luz */
  private holders = new Map<number, number>();
  /** Quantos se quebraram neste quadro: os sons se dividem */
  private crashes = 0;
  private atlas: string;

  constructor(
    private scene: Phaser.Scene,
    room: string,
    data: NonNullable<SceneData['objects']>,
    private backdrop: Backdrop,
    private light: PixelLight,
    private combat: Combat,
    private fx: Fx,
    private opts: ClutterOptions = {},
  ) {
    this.atlas = sceneTexture(room, 'objects');
    this.cut(data.kinds);
    this.things = data.things.map((at, i) => this.stand(data.kinds[at.kind], at, i));
    for (const { at } of this.things) for (const l of at.lights ?? []) this.holders.set(l, (this.holders.get(l) ?? 0) + 1);
    combat.on('explode', (x: number, y: number, r: number) => this.blast(x, y, r));
  }

  /** Marca na folha cada desenho e cada caco */
  private cut(kinds: LooseKind[]) {
    for (const key of [this.atlas, `${this.atlas}-n`]) {
      const sheet = this.scene.textures.get(key);
      const mark = (name: string, x: number, y: number, w: number, h: number) => sheet.has(name) || sheet.add(name, 0, x, y, w, h);
      kinds.forEach(({ whole, shade, shards }, k) => {
        mark(`${k}`, whole[0], whole[1], whole[2], whole[3]);
        if (shade) mark(`${k}-shade`, shade[0], shade[1], shade[2], shade[3]);
        shards?.forEach(([, , x, y, w, h, tx, ty, tw, th], i) => {
          mark(`${k}-${i}`, x, y, w, h);
          mark(`${k}-${i}t`, tx, ty, tw, th);
        });
      });
    }
  }

  private stand(kind: LooseKind, at: LooseThing, i: number) {
    const put = (frame: string, [, , w, h, ox, oy]: LooseFrame, dx: number, dy: number) =>
      this.scene.add
        .image(at.x + dx, at.y + dy, this.atlas, frame)
        // Espelhado, o apoio cai um pixel depois
        .setOrigin((at.flip ? w - ox - 1 : ox) / w, oy / h)
        .setFlipX(!!at.flip)
        .setDepth(THING_DEPTH);
    const shade = at.wall && kind.shade ? put(`${at.kind}-shade`, kind.shade, ...SHADE_AT).setDepth(THING_DEPTH - 0.5) : null;
    const image = put(`${at.kind}`, kind.whole, 0, 0).setDepth(THING_DEPTH + i / 1e4);
    this.light.furnish(image);
    for (const f of at.flames ?? []) this.backdrop.flames[f].setDepth(THING_DEPTH + 0.2);
    return new Thing(kind, at, image, shade);
  }

  /** Os sons que eles podem fazer, para deixar prontos (SoundCast) */
  get sounds() {
    const kinds = new Set(this.things.map(({ kind }) => kind));
    return [...new Set([...kinds].flatMap(({ stuff, strings }) => [...(stuff ? [`break.${stuff}`] : []), ...(strings ? ['break.strings'] : [])]))];
  }

  // ---------- golpes ----------
  /** Os que podem ser atingidos agora */
  get standing(): readonly Thing[] {
    return this.shown;
  }

  /** Os que estão no caminho de um ponto a outro, do mais perto ao mais longe */
  along(x0: number, y0: number, x1: number, y1: number) {
    return this.shown
      .map((t): [Thing, number] => [t, entry(t.body, x0, y0, x1, y1)])
      .filter(([, k]) => k <= 1)
      .sort((a, b) => a[1] - b[1])
      .map(([t]) => t);
  }
  /** Algo passou reto de um ponto a outro: pega os `count` primeiros do caminho */
  line(x0: number, y0: number, x1: number, y1: number, damage: number, count = Infinity, force = 150) {
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    for (const t of this.along(x0, y0, x1, y1).slice(0, count)) this.hit(t, damage, (x1 - x0) / len, (y1 - y0) / len, force);
  }

  /** Explosão (ou golpe em volta) em (x, y); parede no meio protege */
  blast(x: number, y: number, r: number, damage = BLAST, force = 340) {
    for (const t of [...this.shown]) {
      const { center } = t.body;
      const near = closestPoint(t.body, x, y);
      const d = Math.hypot(near.x - x, near.y - y);
      if (d > r || !this.combat.clearLine(x, y, center.x, center.y)) continue;
      const [ox, oy] = [center.x - x, center.y - y];
      const len = Math.hypot(ox, oy) || 1;
      this.hit(t, damage, ox / len, oy / len, force * (1 - (0.5 * d) / r));
    }
  }

  /** Uma área em movimento no rumo (dx, dy) passou por aqui */
  sweep({ x, y, right, bottom }: Pick<Shape, 'x' | 'y' | 'right' | 'bottom'>, dx: number, dy: number, damage: number, force = 200, count = Infinity) {
    let n = 0;
    for (const t of [...this.shown]) {
      const b = t.body;
      if (b.left >= right || b.right <= x || b.top >= bottom || b.bottom <= y) continue;
      if (++n > count) break;
      this.hit(t, damage, dx, dy, force);
    }
    return n;
  }

  /** Golpe num objeto, no rumo (dx, dy): os grandes aguentam alguns */
  hit(t: Thing, damage: number, dx: number, dy: number, force = 180) {
    if (!t.whole) return;
    const { now } = this.scene.time;
    // Chumbos do mesmo tiro somam; um golpe que dura conta de tempos em tempos
    if (now !== t.struckAt && now - t.struckAt < AGAIN_MS) return;
    t.struckAt = now;
    t.left -= damage;
    if (t.left <= 0) return this.shatter(t, dx, dy, force);
    t.tremble = TREMBLE_MS;
    const { center } = t.body;
    const back = Math.atan2(-dy, -dx);
    this.fx.chips(center.x, center.y, t.kind.tones!, 5, { angle: back, spread: 1.1, speed: [50, 170] });
    play(t.kind.stuff === 'stone' ? 'hit.stone' : 'hit.wood', center);
    if (t.kind.strings) play('break.strings', center, { vol: 0.55 });
  }

  private shatter(t: Thing, dx: number, dy: number, force: number) {
    const { kind, at, body } = t;
    const { x, y } = body.center;
    t.whole = false;
    t.back = this.opts.regrow ?? 0;
    this.shown = this.shown.filter((other) => other !== t);
    for (const image of [t.image, t.shade]) image?.setVisible(false);
    this.snuff(t);
    this.burst(t, dx, dy, force);
    kind.shards!.forEach((_, i) => this.throwShard(t, i, dx, dy, force));

    const size = Math.sqrt(kind.whole[2] * kind.whole[3]);
    play(`break.${kind.stuff!}`, body.center, {
      pitch: clamp(1.28 - size / 150, 0.72, 1.2) * between(0.95, 1.05),
      vol: clamp(0.65 + size / 130, 0.7, 1.25) / Math.sqrt(++this.crashes),
    });
    if (kind.strings) play('break.strings', body.center);
    const mine = this.things.indexOf(t);
    this.scene.time.delayedCall(TOPPLE_MS, () => {
      for (const up of this.things) if (up.at.on === mine && up.whole) this.shatter(up, dx * 0.4, 0.3, 90);
    });
    this.opts.onBreak?.(x, Math.max(y, at.y - 4));
  }

  /** Lascas, pó, e o que mais houver dentro */
  private burst({ kind, at, body }: Thing, dx: number, dy: number, force: number) {
    const { fx } = this;
    const { x, y } = body.center;
    const stuff = kind.stuff!;
    const tones = kind.tones!;
    const { chips, dust } = FEEL[stuff];
    const [w, h] = [body.right - body.left, body.bottom - body.top];
    const angle = Math.atan2(dy - 0.45, dx);
    const spot = () => [x + between(-0.35, 0.35) * w, y + between(-0.35, 0.35) * h] as const;
    const many = clamp((w * h) / 1500, 0.6, 2.4);
    for (let i = 0; i < Math.round(chips * many); i++)
      fx.chips(...spot(), tones, 1, { angle, spread: 1.7, speed: [50, 90 + force], size: [1, stuff === 'wood' ? 3 : 2] });
    for (let i = 0; i < Math.round(dust * many); i++) {
      const [px, py] = spot();
      fx.puff(i ? 'p' : 'm', 'dust', px, py, { vx: dx * 26 + between(-24, 24), vy: between(-24, -6), delay: i * 26, alpha: 0.85 });
    }
    if (stuff === 'iron') fx.sparks(x, y, 'steel', 9, { angle, spread: 1.6, speed: [60, 220] });
    if (stuff === 'glass') fx.sparks(x, y, 'fire', 14, { angle, spread: 2, speed: [40, 200] });
    if (stuff === 'plant') for (let k = 0; k < 3; k++) fx.motesAlong(body.left, y + between(-8, 8), body.right, y + between(-8, 8), 5, 'tide', 0.75);
    if (stuff === 'flesh') {
      const show = { x: Math.round(x), y: Math.round(y), c: tones[Math.min(1, tones.length - 1)] };
      this.combat.show({ k: 'blood', ...show, dx: Math.round(dx * 100) / 100, dy: Math.round((dy - 0.5) * 100) / 100, n: Math.round(12 * many) });
    }
    // As velas apagam com um fio de fumaça
    for (const f of at.flames ?? []) {
      const flame = this.backdrop.flames[f];
      fx.puff('p', 'smoke', flame.x, flame.y - 4, { vx: between(-6, 6), vy: -18, alpha: 0.6, delay: between(0, 90) });
    }
  }

  private snuff({ at, whole }: Thing) {
    const step = whole ? 1 : -1;
    for (const l of at.lights ?? []) {
      const left = this.holders.get(l)! + step;
      this.holders.set(l, left);
      this.light.snuff([l], [], left === 0);
    }
    this.light.snuff([], at.flames ?? [], !whole);
  }

  // ---------- cacos ----------
  private throwShard(t: Thing, i: number, dx: number, dy: number, force: number) {
    const { kind, at, body } = t;
    const [sx, sy, , , w, h] = kind.shards![i];
    const [x, y] = [at.x + (at.flip ? 1 - sx : sx), at.y + sy];
    if (this.combat.solid(x, y)) return;
    const name = `${at.kind}-${i}`;
    const image = this.scene.add.image(x, y, this.atlas, name).setDepth(SHARD_DEPTH).setFlipX(!!at.flip);
    this.light.furnish(image);
    // Quem está em cima voa mais; o pé quase não sai do lugar
    const high = clamp((body.bottom - y) / (body.bottom - body.top), 0, 1);
    const go = 0.3 + 0.7 * high;
    const push = force * between(0.35, 1.05) * go;
    this.flying.push({
      image,
      of: t,
      frames: [name, `${name}t`],
      x,
      y,
      w,
      h,
      hops: 0,
      turn: 0,
      vx: dx * push + (x - body.center.x) * between(2, 5) + between(-30, 30),
      vy: Math.min(dy, 0.2) * push - between(50, 190) * go,
      spin: (Math.sign(dx) || 1) * between(2, 15) * go * (kind.stuff === 'cloth' ? 0.3 : 1),
    });
  }

  private fly(s: Shard, dt: number) {
    const wet = submerged(this.light.pools, s.x, s.y);
    const r = Math.min(s.w, s.h) / 2;
    const rock = (x: number, y: number, beams = false) => this.combat.solid(x, y, beams);
    s.vy += (wet ? SINK.fall : FALL) * dt;
    if (wet) {
      s.vx *= Math.max(0, 1 - SINK.drag * dt);
      s.vy = Math.min(s.vy, SINK.max);
      s.spin *= Math.max(0, 1 - SINK.drag * dt);
    }
    s.turn += s.spin * dt;
    const from = s.x;
    s.x += s.vx * dt;
    if (rock(s.x + Math.sign(s.vx) * r, s.y)) {
      s.x = from;
      s.vx *= -0.35;
    }
    const under = s.y + r;
    s.y += s.vy * dt;
    if (s.vy < 0) {
      if (rock(s.x, s.y - r)) s.vy = 0;
      return true;
    }
    if (!rock(s.x, s.y + r, true)) return s.y < this.scene.physics.world.bounds.bottom + 40;
    const floor = Math.floor((s.y + r) / TS) * TS;
    // Viga só segura quem cai de cima dela
    if (under > floor + 8 && !rock(s.x, s.y + r)) return true;
    const { bounce } = FEEL[s.of.kind.stuff!];
    if (s.vy < 90 || s.hops > 2 || wet) {
      this.settle(s, floor);
      return false;
    }
    s.y = floor - r;
    s.hops++;
    s.vy *= -bounce * between(0.8, 1.2);
    s.vx *= 0.62;
    s.spin *= 0.6;
    return true;
  }

  /** Fica deitado no chão; passando da conta, os mais antigos somem */
  private settle(s: Shard, floor: number) {
    const flat = s.w >= s.h ? 0 : 2;
    s.turn = flat + 4 * Math.round((s.turn - flat) / 4);
    s.y = floor - Math.min(s.w, s.h) / 2;
    pose(s);
    this.litter.push(s);
    while (this.litter.length > LITTER) this.fade(this.litter.shift()!);
  }
  private fade({ image }: Shard) {
    this.scene.tweens.add({ targets: image, alpha: 0, duration: FADE_MS, onComplete: () => image.destroy() });
  }

  // ---------- a cada quadro ----------
  update(delta: number) {
    // O mundo parado (o peso de um golpe) segura os cacos também
    if (this.scene.physics.world.isPaused) return;
    this.crashes = 0;
    const view = this.scene.cameras.main.worldView;
    const cell = (v: number) => Math.floor(v / TS);
    this.shown = this.things.filter(({ whole, kind, body: b }) => {
      if (!whole || !kind.stuff) return false;
      if (b.right < view.x - MARGIN || b.left > view.right + MARGIN || b.bottom < view.y - MARGIN || b.top > view.bottom + MARGIN) return false;
      return !this.backdrop.veiled(`${cell(b.center.x)},${cell(b.center.y)}`);
    });
    // Quem passa voando (investida, carga, monstro arremessado) leva tudo
    for (const { alive, body } of this.combat.targets) {
      const { x: vx, y: vy } = body.velocity;
      if (alive && body.enable && Math.abs(vx) > RUSH.speed) this.sweep(body, Math.sign(vx), clamp(vy / 600, -1, 0.4) - 0.2, RUSH.damage, 220);
    }
    const dt = Math.min(delta, 34) / 1000;
    this.flying = this.flying.filter((s) => {
      const going = this.fly(s, dt);
      if (going) pose(s);
      else if (!this.litter.includes(s)) s.image.destroy();
      return going;
    });
    for (const t of this.things) {
      if (t.tremble > 0) {
        t.tremble -= delta;
        t.image.x = t.at.x + (t.tremble > 0 ? (Math.floor(t.tremble / 34) % 2 ? 1 : -1) : 0);
      }
      if (t.back > 0 && (t.back -= delta) <= 0) this.mend(t);
    }
  }

  /** De volta ao lugar, inteiro */
  private mend(t: Thing) {
    t.whole = true;
    t.left = t.kind.tough ?? 0;
    this.litter = this.litter.filter((s) => s.of !== t || void this.fade(s));
    for (const image of [t.image, t.shade]) image?.setVisible(true).setAlpha(0);
    this.scene.tweens.add({ targets: [t.image, t.shade].filter(Boolean), alpha: 1, duration: 260 });
    this.fx.puff('m', 'dust', t.body.center.x, t.body.center.y, { vy: -8 });
    this.snuff(t);
  }
}

/** Mostra o caco no lugar e no giro de agora */
function pose(s: Shard) {
  const turn = ((Math.round(s.turn) % 8) + 8) % 8;
  s.image
    .setFrame(s.frames[turn & 1])
    .setAngle((turn >> 1) * 90)
    .setPosition(Math.round(s.x), Math.round(s.y));
}

/** Em que ponto do caminho (0 a 1) a reta entra na caixa (Infinity: não entra) */
function entry({ left, right, top, bottom }: Shape, x0: number, y0: number, x1: number, y1: number) {
  let [from, to] = [0, 1];
  for (const [p, d, lo, hi] of [
    [x0, x1 - x0, left, right],
    [y0, y1 - y0, top, bottom],
  ]) {
    if (Math.abs(d) < 1e-6) {
      if (p < lo || p > hi) return Infinity;
      continue;
    }
    const [a, b] = [(lo - p) / d, (hi - p) / d];
    from = Math.max(from, Math.min(a, b));
    to = Math.min(to, Math.max(a, b));
  }
  return from <= to ? from : Infinity;
}
