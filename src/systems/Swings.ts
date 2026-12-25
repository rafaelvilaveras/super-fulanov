import Phaser from 'phaser';
import { sceneTexture, type LooseFrame, type SceneData, type SwingKind, type SwingThing, type SwingVoice } from '../art/scenes';
import { inKey, play, type Touch } from './Audio';
import type { Backdrop } from './Backdrop';
import type { Fx } from './Fx';
import type { PixelLight } from './PixelLight';
import { Thing } from './Thing';

const { FloatBetween: between, Clamp: clamp, DegToRad: rad, RadToDeg: deg } = Phaser.Math;
const TAU = Math.PI * 2;

/** Depois de um golpe, tanto tempo sem responder a outro (ms) */
export const RING_AGAIN_MS = 30_000;
/** Na frente do cenário e atrás dos objetos que quebram; a sombra e o badalo ficam atrás do corpo, e as chamas, na frente */
const SWING_DEPTH = -27.8;
/** Quanto a sombra na parede sai do objeto (SHADE_AT em scripts/art/scene/loose.mjs) */
const SHADE_AT = [4, 3] as const;
/** Altura de cada pedaço da corrente em movimento (px): cada um anda um pouco mais que o de cima */
const LINK = 6;
/** Passo da conta do balanço (s) */
const STEP = 1 / 240;
/** Peso, em px/s²: quanto mais comprida a corrente, mais devagar ela balança */
const GRAVITY = 1500;
/** O que já conta como parado (rad, rad/s), e o atrito que faz parar de vez (rad/s²): fraco demais para segurá-lo fora do prumo */
const STILL = [0.006, 0.02] as const;
const DRY = 0.05;
const grip = (pull: number) => Math.min(DRY, pull * STILL[0] * 0.8);
/** Quem está preso no chão só treme (ms) */
const TREMBLE_MS = 260;

/** Sino: o maior (tamanho 1,55) leva isto para ir e voltar (s); a folga do badalo e o que sobra da velocidade dele em cada batida */
const BELL = { period: 1.75, size: 1.55, fade: 5.5, reach: 27, slack: rad(19), bounce: 0.2, lag: 1.22 };
/** A batida mais forte do badalo (rad/s), a mais fraca que se ouve, e desde quando ele conta: antes disso soa só o golpe (s) */
const TOLL = { full: 1.4, faint: 0.14, from: 0.42 };
/** Nota de um sino pelo tamanho (Hz), nas notas da música do Ato 1; a gravação é a da primeira */
const NOTES: [size: number, hz: number][] = [
  [1.2, 146.8],
  [0.9, 220],
  [1.1, 174.6],
  [1.5, 110],
];

/** Como cada um balança: até que ângulo a corrente (ou ele, sem corrente) vai, quanto dura (s) e quanto ele joga na ponta dela */
interface Sway {
  reach: number;
  fade: number;
  /** Ida e volta (s), quando não há corrente que diga */
  period?: number;
  /** Balanço próprio, em volta do gancho: ângulo, ida e volta e quanto dura (s) */
  toss?: [reach: number, period: number, fade: number];
  /** O que se ouve no fim de cada ida, com a força do balanço */
  turn?: string;
}
const SWAY: Record<SwingVoice, Sway> = {
  bell: { reach: BELL.reach, fade: BELL.fade },
  gong: { reach: 7, fade: 4, toss: [2, 1.1, 1.4], turn: 'chime.groan' },
  chandelier: { reach: 15, fade: 3.4, toss: [7, 0.8, 1.2], turn: 'chime.creak' },
  cage: { reach: 15, fade: 3.4, toss: [8, 0.7, 1.2], turn: 'chime.rattle' },
  censer: { reach: 20, fade: 3.8, toss: [9, 0.6, 1.2], turn: 'chime.creak' },
  lantern: { reach: 22, fade: 3.2, toss: [10, 0.55, 1], turn: 'chime.creak' },
  buoy: { reach: 15, fade: 3.2, period: 1.5, turn: 'chime.buoy' },
  horn: { reach: 0, fade: 0 },
  anvil: { reach: 0, fade: 0 },
  organ: { reach: 0, fade: 0 },
  clock: { reach: 0, fade: 0 },
};
/** Corrente comprida abre menos: o objeto anda no máximo tanto para cada lado (px) */
const WIDEST = 36;
/** O som do golpe em cada um (o do sino depende do tamanho) */
const STRUCK: Record<SwingVoice, string> = {
  bell: 'chime.bell',
  gong: 'chime.gong',
  chandelier: 'chime.iron',
  cage: 'chime.cage',
  censer: 'chime.brass',
  lantern: 'chime.lantern',
  buoy: 'chime.buoy',
  horn: 'chime.horn',
  anvil: 'chime.anvil',
  organ: 'chime.organ',
  clock: 'chime.clock',
};
/** Os que cantam numa nota: seguem o tom da música do lugar */
const TUNED: SwingVoice[] = ['bell', 'organ', 'clock'];

/** Pêndulo com atrito: ângulo (rad), velocidade, quanto o peso o puxa de volta e quanto o ar o freia */
interface Pendulum {
  a: number;
  v: number;
  pull: number;
  drag: number;
}
const pendulum = (period: number, fade: number): Pendulum => ({ a: 0, v: 0, pull: (TAU / period) ** 2, drag: 2 / fade });
function advance(p: Pendulum, dt: number) {
  p.v += (-p.pull * Math.sin(p.a) - p.drag * p.v) * dt;
  p.v -= Math.sign(p.v) * Math.min(Math.abs(p.v), grip(p.pull) * dt);
  p.a += p.v * dt;
}
/** Empurrão que o leva até `reach` graus */
const push = (p: Pendulum, reach: number) => (p.v = rad(reach) * Math.sqrt(p.pull));
const still = (p?: Pendulum) => !p || (Math.abs(p.a) < STILL[0] && Math.abs(p.v) < STILL[1]);

type Image = Phaser.GameObjects.Image;
/** As peças dele na tela, e as chamas e luzes que andam junto (medidas a partir do eixo) */
interface Rig {
  thing: SwingThing;
  kind: SwingKind;
  image: Image;
  shade: Image | null;
  clapper: Image | null;
  cord: Image | null;
  flames: { image: Phaser.GameObjects.Sprite; dx: number; dy: number }[];
  lamps: { id: number; dx: number; dy: number }[];
}

/** Objeto que responde a um golpe. Sem `kind`, é uma peça pintada na parede: só tem a voz */
export class Swinger extends Thing {
  /** Quanto falta para responder de novo (ms) */
  rest = 0;
  /** O balanço da corrente (ou o dele, sem corrente), o dele em volta do gancho e o do badalo */
  readonly sway?: Pendulum;
  readonly toss?: Pendulum;
  readonly tongue?: Pendulum;
  /** Tempo desde o golpe (s) e o que falta de tremor (ms) */
  since = 0;
  tremble = 0;
  moving = false;
  /** Para que lado ia, para saber quando volta */
  heading = 0;
  /** A corrente em pedaços, só enquanto balança */
  links: Image[] = [];

  constructor(
    readonly i: number,
    readonly voice: SwingVoice,
    [left, top, w, h]: [number, number, number, number],
    readonly at: { x: number; y: number },
    readonly own?: Rig,
  ) {
    super(left, top, w, h);
    const { reach, fade, period, toss } = SWAY[voice];
    if (!own || !reach || own.kind.tilts.length < 2) return;
    const big = own.kind.size ?? 1;
    const long = own.thing.cord ? own.thing.cord[4] + h * 0.6 : 0;
    this.sway = pendulum(long ? TAU * Math.sqrt(long / GRAVITY) : (period ?? BELL.period * Math.sqrt(big / BELL.size)), fade);
    if (toss) this.toss = pendulum(toss[1], toss[2]);
    if (own.clapper) this.tongue = pendulum((TAU / Math.sqrt(this.sway.pull)) * BELL.lag, fade);
  }

  /** Até onde a corrente (ou ele) vai num golpe em cheio (graus) */
  get reach() {
    const { thing } = this.own!;
    const wide = thing.cord ? deg(Math.asin(Math.min(1, WIDEST / thing.cord[4]))) : Infinity;
    return Math.min(SWAY[this.voice].reach, thing.most, wide);
  }
  /** Volume e altura da nota dele; o resto não tem nota */
  get tone(): Touch {
    if (!TUNED.includes(this.voice)) return {};
    const size = this.own?.kind.size;
    if (!size) return { pitch: inKey() };
    const [, hz] = NOTES.reduce((best, note) => (Math.abs(note[0] - size) < Math.abs(best[0] - size) ? note : best));
    return { pitch: (inKey() * hz) / NOTES[0][1] };
  }
}

const byScene = new WeakMap<Phaser.Scene, Swings>();
/** O que balança na cena (se houver) */
export const swingsOf = (scene: Phaser.Scene) => byScene.get(scene);

/**
 * Objetos grandes que respondem a um golpe: o sino bate e balança, o lustre range na corrente, a bigorna tine, o órgão
 * geme. Cada um só responde de novo depois de 30 s. Aqui ficam o desenho e o som; quem percebe os golpes é o Clutter, que
 * avisa por um efeito de combate (`sway`, combat/visuals.ts), e assim o convidado de uma partida vê o mesmo balanço.
 */
export class Swings {
  readonly things: readonly Swinger[];
  private atlas: string;

  constructor(
    private scene: Phaser.Scene,
    room: string,
    private data: SceneData,
    private backdrop: Backdrop,
    private light: PixelLight,
    private fx: Fx,
  ) {
    byScene.set(scene, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => byScene.delete(scene));
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this));
    this.atlas = sceneTexture(room, 'swings');
    const { kinds, things } = data.swings ?? { kinds: [], things: [] };
    kinds.forEach((kind, k) => this.cut(kind, k));
    const hung = things.map((thing, i) => this.hangUp(kinds[thing.kind], thing, i));
    this.things = [
      ...hung,
      ...(data.chimes ?? []).map(([voice, x, y, w, h], i) => new Swinger(hung.length + i, voice, [x, y, w, h], { x: x + w / 2, y: y + h / 2 })),
    ];
  }

  // ---------- montagem ----------
  /** Marca um quadro nas duas folhas (cor e normais) */
  private mark(name: string, [x, y, w, h]: readonly number[]) {
    for (const key of [this.atlas, `${this.atlas}-n`]) {
      const sheet = this.scene.textures.get(key);
      if (!sheet.has(name)) sheet.add(name, 0, x, y, w, h);
    }
  }
  private cut({ frames, shades, clapper }: SwingKind, k: number) {
    frames.forEach((f, n) => this.mark(`${k}-${n}`, f));
    shades.forEach((f, n) => this.mark(`${k}-${n}s`, f));
    clapper?.frames.forEach((f, n) => this.mark(`${k}-${n}c`, f));
  }

  private hangUp(kind: SwingKind, thing: SwingThing, i: number) {
    const { x, y, cord } = thing;
    const add = (depth: number) =>
      this.scene.add
        .image(x, y, this.atlas)
        .setDepth(SWING_DEPTH + depth)
        .setFlipX(!!thing.flip);
    const shade = thing.wall ? add(-0.04) : null;
    let rope: Image | null = null;
    if (cord) {
      const [cx, cy, w, h, long] = cord;
      this.mark(`corda-${i}`, [cx, cy, w, h]);
      rope = this.scene.add
        .image(x - Math.round(w / 2), y - long, this.atlas, `corda-${i}`)
        .setOrigin(0)
        .setDepth(SWING_DEPTH - 0.03);
      this.light.furnish(rope);
    }
    const clapper = kind.clapper ? add(-0.02) : null;
    const image = add(0);
    this.light.furnish(...(clapper ? [clapper] : []), image);
    const flames = (thing.flames ?? []).map((f) => {
      const flame = this.backdrop.flames[f].setDepth(SWING_DEPTH + 0.02);
      return { image: flame, dx: flame.x - x, dy: flame.y - y };
    });
    const lamps = (thing.lights ?? []).map((id) => ({ id, dx: this.data.lights[id][0] - x, dy: this.data.lights[id][1] - y }));
    const [, , w, h, ox, oy] = kind.frames[kind.tilts.indexOf(0)];
    const box: [number, number, number, number] = [thing.flip ? x + ox - w + 1 : x - ox, y - oy, w, h];
    const s = new Swinger(i, kind.voice, box, { x, y }, { thing, kind, image, shade, clapper, cord: rope, flames, lamps });
    this.pose(s);
    return s;
  }

  /** Os sons que eles podem fazer, para deixar prontos (SoundCast) */
  get sounds() {
    return [...new Set(this.things.flatMap(({ voice }) => [STRUCK[voice], ...(SWAY[voice].turn ? [SWAY[voice].turn!] : [])]))];
  }

  // ---------- golpe ----------
  /** O objeto `i` foi atingido, no rumo `side` (−1 a 1): bate, balança e descansa */
  start(i: number, side: number) {
    const s = this.things[i];
    if (!s) return;
    const way = side < 0 ? -1 : 1;
    s.rest = RING_AGAIN_MS;
    s.since = 0;
    play(STRUCK[s.voice], s.body.center, s.tone);
    this.burst(s, way);
    if (!s.sway) {
      s.tremble = s.own ? TREMBLE_MS : 0;
      return;
    }
    // Quem está preso por baixo (a boia) tomba para o lado do tiro: a parte de baixo vai para o outro
    const [, , , h, , oy] = s.own!.kind.frames[0];
    const lean = oy > h / 2 ? -way : way;
    push(s.sway, s.reach * lean);
    s.heading = lean;
    const { toss } = SWAY[s.voice];
    if (toss) push(s.toss!, -toss[0] * lean);
    s.moving = true;
    this.unlink(s);
  }

  /** Faíscas, poeira e o que mais o golpe solta */
  private burst({ voice, body, at, own }: Swinger, way: number) {
    const { fx } = this;
    const { x, y } = body.center;
    const [w, h] = [body.right - body.left, body.bottom - body.top];
    const angle = way > 0 ? Math.PI : 0;
    const edge = x - (way * w) / 3;
    const dust = (px: number, py: number, n: number, wide: number) => {
      for (let i = 0; i < n; i++)
        fx.puff('p', 'dust', px + between(-wide, wide), py + between(-3, 3), { vx: between(-10, 10), vy: between(6, 26), delay: i * 45, alpha: 0.7 });
    };
    if (voice === 'organ') {
      // O ar preso nos tubos sai com o pó de muitos anos
      for (let i = 0; i < 9; i++)
        fx.puff(i % 3 ? 'p' : 'm', 'dust', body.left + (w * (i + 0.5)) / 9, y - h * 0.3 + between(-20, 20), {
          vx: between(-6, 6),
          vy: between(-46, -18),
          delay: i * 60,
          alpha: 0.6,
        });
      return;
    }
    if (voice === 'clock') return dust(x, body.top + 8, 7, w * 0.3);
    fx.sparks(edge, y, 'steel', voice === 'anvil' ? 16 : 8, { angle, spread: 1.5, speed: [60, 230] });
    if (voice === 'horn') {
      const mouth = body.right - 6;
      for (let i = 0; i < 9; i++)
        fx.puff(i % 2 ? 'm' : 'p', 'dust', mouth, body.top + h * 0.3 + between(-5, 5), {
          vx: between(50, 150),
          vy: between(-16, 8),
          delay: 120 + i * 70,
          alpha: 0.55,
        });
      return;
    }
    if (voice === 'anvil') return;
    // O pó que estava em cima dele, ou no teto, cai
    const cord = own?.thing.cord;
    dust(at.x, cord ? at.y - cord[4] + 4 : body.top + 4, voice === 'bell' || voice === 'gong' ? 7 : 3, cord ? 8 : w * 0.3);
    for (const { image } of own?.flames ?? [])
      if (image.visible) fx.sparks(image.x, image.y - 3, 'fire', 2, { angle: -Math.PI / 2, spread: 2, speed: [20, 90] });
  }

  // ---------- a cada quadro ----------
  private update(_time: number, delta: number) {
    // O mundo parado (o peso de um golpe) segura o balanço também
    if (this.scene.physics.world.isPaused) return;
    for (const s of this.things) {
      s.rest = Math.max(0, s.rest - delta);
      if (s.tremble > 0) {
        s.tremble -= delta;
        s.own!.image.x = s.at.x + (s.tremble > 0 ? (Math.floor(s.tremble / 34) % 2 ? 1 : -1) : 0);
      }
      if (!s.moving) continue;
      const dt = Math.min(delta, 50) / 1000;
      for (let left = dt; left > 0; left -= STEP) this.swing(s, Math.min(left, STEP));
      if (still(s.sway) && still(s.toss) && still(s.tongue)) {
        s.moving = false;
        for (const p of [s.sway!, s.toss, s.tongue]) if (p) p.a = p.v = 0;
      }
      this.pose(s);
    }
  }

  private swing(s: Swinger, dt: number) {
    const { sway, toss, tongue } = s;
    s.since += dt;
    advance(sway!, dt);
    if (toss) advance(toss, dt);
    if (tongue) {
      advance(tongue, dt);
      const off = tongue.a - sway!.a;
      const side = Math.sign(off);
      if (Math.abs(off) > BELL.slack) {
        // O badalo bate no sino e volta com pouca força
        tongue.a = sway!.a + side * BELL.slack;
        const hit = (tongue.v - sway!.v) * side;
        if (hit > 0) tongue.v = sway!.v - side * hit * BELL.bounce;
        if (hit > TOLL.faint && s.since > TOLL.from) play(STRUCK.bell, s.body.center, { ...s.tone, vol: Math.min(1, hit / TOLL.full) ** 0.8 });
      }
    }
    const heading = Math.sign(sway!.v);
    if (!heading || heading === s.heading) return;
    s.heading = heading;
    const { turn } = SWAY[s.voice];
    const force = Math.abs(sway!.a) / rad(s.reach || 1);
    if (turn && force > 0.12)
      play(turn, s.body.center, { vol: clamp(force, 0, 1) * (turn === STRUCK[s.voice] ? 0.8 : 0.6), pitch: between(0.96, 1.05) });
  }

  // ---------- desenho ----------
  private pose(s: Swinger) {
    const { thing, kind, image, shade, clapper, flames, lamps } = s.own!;
    const sway = s.sway?.a ?? 0;
    const lean = sway + (s.toss?.a ?? 0);
    const long = thing.cord?.[4] ?? 0;
    const x = Math.round(thing.x + Math.sin(sway) * long);
    const y = Math.round(thing.y + (Math.cos(sway) - 1) * long);
    const show = (to: Image | null, list: { tilts: number[]; frames: LooseFrame[] }, a: number, suffix = '', dx = 0, dy = 0) => {
      if (!to) return;
      // Espelhado, o quadro que serve é o do outro lado, e o apoio cai um pixel depois
      const n = nearest(list.tilts, deg(thing.flip ? -a : a));
      const [, , w, h, ox, oy] = list.frames[n];
      to.setFrame(`${thing.kind}-${n}${suffix}`)
        .setOrigin((thing.flip ? w - ox - 1 : ox) / w, oy / h)
        .setPosition(x + dx, y + dy);
    };
    show(shade, { tilts: kind.tilts, frames: kind.shades }, lean, 's', ...SHADE_AT);
    if (kind.clapper) show(clapper, kind.clapper, s.tongue!.a, 'c');
    show(image, kind, lean);
    const [sin, cos] = [Math.sin(lean), Math.cos(lean)];
    const follow = (dx: number, dy: number) => [x + dx * cos + dy * sin, y + dy * cos - dx * sin] as const;
    for (const f of flames) f.image.setPosition(...(follow(f.dx, f.dy).map(Math.round) as [number, number]));
    for (const l of lamps) this.light.carry(l.id, ...follow(l.dx, l.dy));
    if (!thing.cord) return;
    s.own!.cord!.setVisible(!s.moving);
    const [, , w] = thing.cord;
    s.links.forEach((link, n) =>
      link
        .setVisible(s.moving)
        .setPosition(
          Math.round(thing.x + Math.sin(sway) * (n + 0.5) * LINK) - Math.round(w / 2),
          Math.round(thing.y - long + Math.cos(sway) * n * LINK),
        ),
    );
  }

  /** Parte a corrente em pedaços, na primeira vez que ela balança */
  private unlink(s: Swinger) {
    const { cord } = s.own!.thing;
    if (!cord || s.links.length) return;
    const [x, y, w, h] = cord;
    for (let n = 0; n * LINK < h; n++) {
      const name = `corda-${s.i}-${n}`;
      this.mark(name, [x, y + n * LINK, w, Math.min(LINK, h - n * LINK)]);
      s.links.push(
        this.scene.add
          .image(0, 0, this.atlas, name)
          .setOrigin(0)
          .setDepth(SWING_DEPTH - 0.03),
      );
    }
    this.light.furnish(...s.links);
  }
}

/** Índice da inclinação desenhada mais perto de `a` */
function nearest(tilts: number[], a: number) {
  let best = 0;
  for (let n = 1; n < tilts.length; n++) if (Math.abs(tilts[n] - a) < Math.abs(tilts[best] - a)) best = n;
  return best;
}
