import Phaser from 'phaser';
import { aimed, effectOf, hasEffect, showEffect, type Effect } from '../art/effects';
import type { Heat } from '../art/heat';
import { hold, play } from '../systems/Audio';
import { fxOf, heatColor, STONE, type Fx } from '../systems/Fx';
import { GLOW_DEPTH, lightingOf, SHOT_DEPTH } from '../systems/Lighting';

const { FloatBetween: between, Between: int } = Phaser.Math;

/** Onde o projétil está e para onde vai: `back(d)` = ponto `d` px atrás dele */
interface Flight {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  heat: Heat;
  level: number;
  back(d: number): [number, number];
}
/** O que fica para trás, a cada `every` ms */
interface Trail {
  every: number;
  drop(fx: Fx, f: Flight): void;
}
interface Style {
  /** Cor de calor em cada nível (Mk I a III); a última vale para os que faltam. Também é a cor da explosão */
  heat: Heat[];
  /** Brilho macio em volta: raio e opacidade */
  glow?: [number, number];
  /** Luz que ele faz no cenário (raio) */
  light?: number;
  trail?: Trail;
  /** Som enquanto voa (`fly.*`; `levels`: um por nível) e ao quicar */
  hum?: string;
  levels?: boolean;
  bounce?: string;
}

const mote = (fx: Fx, heat: Heat, x: number, y: number, vx: number, vy: number, life: number, force = 0.8, size = 1) =>
  fx.pixels.mote({ kind: 'mote', heat, x, y, vx, vy, life, force, size });

const TRAILS = {
  /** Foguete: fumaça e fagulhas do escape */
  exhaust: {
    every: 26,
    drop(fx, f) {
      const [x, y] = f.back(13);
      fx.puff('p', 'smoke', x + between(-1, 1), y + between(-1, 1), { vx: between(-6, 6) - f.vx * 0.04, vy: between(-20, -6), alpha: 0.7, speed: 0.8 });
      fx.sparks(x, y, f.heat, 1, { angle: f.angle + Math.PI, spread: 0.5, speed: [60, 200], life: [120, 260], gravity: 200 });
      if (f.level === 2) mote(fx, f.heat, x, y, between(-16, 16), between(-16, 16), 360);
    },
  },
  /** Granada: pavio que chispa; as de upgrade deixam um fio de luz */
  fuse: {
    every: 36,
    drop(fx, f) {
      if (f.level) mote(fx, 'arc', f.x, f.y, 0, 0, 200 + f.level * 80, 0.7);
      else fx.sparks(f.x, f.y - 5, 'fire', 1, { angle: -Math.PI / 2, spread: 0.9, speed: [40, 110], life: [90, 220] });
    },
  },
  /** Energia: pontos que ficam no caminho */
  wake: {
    every: 20,
    drop(fx, f) {
      const [x, y] = f.back(6);
      mote(fx, f.heat, x + between(-2, 2), y + between(-2, 2), f.vx * 0.06, f.vy * 0.06 - 6, 260 + f.level * 90, 0.75, f.level === 2 && Math.random() < 0.3 ? 2 : 1);
    },
  },
  /** Esfera pesada: grãos que giram em volta e são engolidos */
  orbit: {
    every: 24,
    drop(fx, f) {
      const a = between(0, Math.PI * 2);
      const r = between(16, 28);
      const spin = 90;
      fx.pixels.mote({
        kind: 'mote', heat: f.heat, x: f.x + Math.cos(a) * r, y: f.y + Math.sin(a) * r, vx: f.vx * 0.8 - Math.sin(a) * spin, vy: f.vy * 0.8 + Math.cos(a) * spin,
        life: between(220, 460), size: Math.random() < 0.3 ? 2 : 1, pull: { x: f.x + f.vx * 0.2, y: f.y + f.vy * 0.2, force: 700 },
      });
    },
  },
  /** Fogo-fátuo: brasas frias que sobem */
  wisp: {
    every: 30,
    drop(fx, f) {
      const [x, y] = f.back(8);
      mote(fx, f.heat, x + between(-4, 4), y + between(-4, 4), between(-10, 10), between(-40, -10), 520, 0.75, Math.random() < 0.25 ? 2 : 1);
    },
  },
  drip: {
    every: 60,
    drop: (fx, f) => fx.pixels.mote({ kind: 'drop', colors: [0xd6f474, 0x5e9c1e], size: 1, x: f.x + between(-4, 4), y: f.y + 5, vx: f.vx * 0.2, vy: 20, gravity: 620, life: 900 }),
  },
  grit: {
    every: 60,
    drop: (fx, f) => fx.chips(f.x + between(-6, 6), f.y - 6, STONE, 1, { speed: [5, 30], size: [1, 1] }),
  },
  /** Onda de choque: brasas que saltam do chão */
  embers: {
    every: 26,
    drop(fx, f) {
      fx.sparks(f.x + between(-13, 13), f.y + 11, 'fire', 1, { angle: -Math.PI / 2, spread: 0.6, speed: [60, 190], life: [180, 420], gravity: 300 });
      if (Math.random() < 0.4) fx.puff('p', 'dust', f.x - Math.sign(f.vx) * 14, f.y + 9, { vy: -14, alpha: 0.7 });
    },
  },
  spray: {
    every: 26,
    drop: (fx, f) =>
      fx.pixels.mote({ kind: 'drop', colors: [0xeafffb, 0x68dace], size: int(1, 2), x: f.x + between(-10, 10), y: f.y - between(0, 12), vx: f.vx * 0.3 + between(-50, 50), vy: between(-150, -40), gravity: 620, life: 900 }),
  },
  bubbles: {
    every: 80,
    drop(fx, f) {
      const [x, y] = f.back(6);
      fx.pixels.mote({ kind: 'bubble', heat: f.heat, x, y, vx: between(-14, 14), vy: between(-46, -18), size: between(1, 2.4), life: between(420, 900) });
    },
  },
  /** Tinta: nuvem escura que fica na água */
  ink: {
    every: 34,
    drop(fx, f) {
      const [x, y] = f.back(10);
      fx.puff('p', 'hex', x + between(-2, 2), y + between(-2, 2), { depth: 10, vx: between(-8, 8), vy: between(-10, 6), alpha: 0.8, speed: 0.8 });
      if (f.level === 2) mote(fx, 'hex', x, y, between(-20, 20), between(-20, 20), 420, 0.85, 2);
    },
  },
} satisfies Record<string, Trail>;

/** Jeito de cada projétil; o desenho vem das folhas de efeitos (scripts/art/shots.mjs e tideShots.mjs) */
const STYLES: Record<string, Style> = {
  // Armas do Ato 1
  tgrenade: { heat: ['fire', 'fire', 'arc'], glow: [12, 0.2], light: 15, trail: TRAILS.fuse, bounce: 'bounce.steel' },
  trocket: { heat: ['fire', 'fire', 'arc'], glow: [20, 0.3], light: 35, trail: TRAILS.exhaust, hum: 'fly.rocket', levels: true },
  tplasma: { heat: ['arc'], glow: [24, 0.32], light: 40, trail: TRAILS.wake },
  tglob: { heat: ['arc'], glow: [44, 0.36], light: 60, trail: TRAILS.orbit, hum: 'fly.orb' },
  // Monstros
  rocket: { heat: ['fire'], glow: [20, 0.3], light: 35, trail: TRAILS.exhaust, hum: 'fly.rocket', levels: true },
  plasma: { heat: ['hex'], glow: [26, 0.36], light: 40, trail: TRAILS.wisp },
  acid: { heat: ['acid'], glow: [16, 0.24], light: 25, trail: TRAILS.drip },
  rock: { heat: ['steel'], trail: TRAILS.grit },
  shock: { heat: ['fire'], glow: [38, 0.3], light: 60, trail: TRAILS.embers },
  crescent: { heat: ['fire'], glow: [34, 0.3], light: 55, trail: TRAILS.embers },
  spine: { heat: ['coral'], glow: [10, 0.16], light: 16 },
  shriek: { heat: ['tide'], glow: [26, 0.2], light: 30 },
  wave: { heat: ['tide'], glow: [38, 0.28], light: 60, trail: TRAILS.spray },
  geyser: { heat: ['tide'], glow: [30, 0.28], light: 50, trail: TRAILS.spray },
  // Magias do Ato 2
  bubble: { heat: ['tide', 'tide', 'acid'], glow: [18, 0.24], light: 25, trail: TRAILS.bubbles, bounce: 'bounce.bubble' },
  ink: { heat: ['hex'], glow: [20, 0.28], light: 30, trail: TRAILS.ink, hum: 'fly.ink' },
  orb: { heat: ['tide', 'tide', 'gold'], glow: [26, 0.34], light: 40, trail: TRAILS.wake },
  vortex: { heat: ['tide'], glow: [44, 0.36], light: 60, trail: TRAILS.orbit, hum: 'fly.vortex' },
};
/** "trocket-mk2" → ['trocket', 1] */
function split(texture: string): [base: string, level: number] {
  const [base, mk] = texture.split('-mk');
  return [base, mk ? Number(mk) - 1 : 0];
}
const heatAt = (style: Style, level: number) => style.heat[Math.min(level, style.heat.length - 1)];
/** Cor de calor de um projétil: rastro, luz e explosão */
export function shotHeat(texture: string | undefined): Heat {
  const [base, level] = split(texture ?? '');
  return STYLES[base] ? heatAt(STYLES[base], level) : 'fire';
}

/** O que passa voando muda de altura: velocidade do som de mentira (px/s), bem menor, para dar para ouvir */
const SOUND_SPEED = 3000;
/** Queda (px/s) mínima para o quique fazer barulho */
const BOUNCE_FROM = 70;
let shots = 0;

/** Raio da textura 'glow' */
const GLOW_TEX_R = 64;

/**
 * Desenho, brilho, luz e rastro de um projétil (Missile no host/solo, fantasma no cliente). O sprite não gira: cada
 * rumo tem o seu desenho. Chamar `start` ao disparar, `update` a cada quadro e `stop` quando some.
 */
export class ProjectileLook {
  private glow?: Phaser.GameObjects.Image;
  private key = '';
  private effect?: Effect;
  private style: Style = STYLES.tplasma;
  private level = 0;
  private heat: Heat = 'arc';
  private time = 0;
  private trailIn = 0;
  private lit = false;
  private readonly id = shots++;
  /** Velocidade no quadro anterior */
  private was = { vx: 0, vy: 0 };
  private flying = false;

  constructor(private sprite: Phaser.GameObjects.Sprite) {}

  /** `texture` = nome do projétil (WeaponDef.texture) */
  start(texture: string, vx: number, vy: number) {
    const s = this.sprite;
    if (texture !== this.key) {
      this.key = texture;
      const [base, level] = split(texture);
      this.level = level;
      this.style = STYLES[base] ?? STYLES.tplasma;
      this.heat = heatAt(this.style, level);
      this.effect = effectOf(hasEffect(texture) ? texture : 'tplasma');
      this.trailIn = 0;
      this.flying = false;
    }
    this.time = Math.random() * 1000;
    if (!this.flying) this.was = { vx, vy };
    this.flying = true;
    const { scene } = s;
    s.setDepth(SHOT_DEPTH).setRotation(0);
    const [r, alpha] = this.style.glow ?? [0, 0];
    if (r && !this.glow) this.glow = scene.add.image(s.x, s.y, 'glow').setDepth(GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD);
    const big = 1 + this.level * 0.2;
    this.glow?.setVisible(!!r).setTint(heatColor(this.heat)).setAlpha(alpha).setScale((r * big) / GLOW_TEX_R);
    if (!this.lit) {
      // Registra uma vez: o raio é lido a cada quadro (0 quando o projétil não está voando)
      this.lit = true;
      const radius = () => (s.active && s.visible ? (this.style.light ?? 0) * (1 + this.level * 0.2) : 0);
      lightingOf(scene)?.follow(s, radius, 0, () => heatColor(this.heat));
    }
    this.pose(vx, vy);
  }

  update(delta: number, vx: number, vy: number) {
    this.time += delta;
    this.pose(vx, vy);
    this.sound(vx, vy);
    const s = this.sprite;
    const { trail } = this.style;
    this.trailIn -= delta;
    if (!trail || this.trailIn > 0) return;
    this.trailIn = trail.every;
    const fx = fxOf(s.scene);
    const angle = Math.atan2(vy, vx);
    const back = (d: number): [number, number] => [s.x - Math.cos(angle) * d, s.y - Math.sin(angle) * d];
    if (fx) trail.drop(fx, { x: s.x, y: s.y, vx, vy, angle, heat: this.heat, level: this.level, back });
  }

  private pose(vx: number, vy: number) {
    const s = this.sprite;
    const e = this.effect;
    if (!e) return;
    const frame = Math.floor((this.time / 1000) * e.fps) % e.frames;
    if (e.turns === 'aim') {
      const [variant, mirrored] = aimed(Math.atan2(vy, vx));
      showEffect(s, e, variant, frame);
      s.setFlipX(mirrored);
    } else {
      // O giro acompanha o lado para onde ele vai
      showEffect(s, e, 0, e.turns === 'spin' && vx < 0 ? e.frames - 1 - frame : frame);
      s.setFlipX(e.turns === 'still' && vx < 0);
    }
    this.glow?.setPosition(s.x, s.y);
  }

  /** Zumbido do voo (mais agudo vindo, mais grave indo embora) e batida do quique */
  private sound(vx: number, vy: number) {
    const s = this.sprite;
    const { hum, levels, bounce } = this.style;
    if (hum) {
      const { centerX, centerY } = s.scene.cameras.main.worldView;
      const [dx, dy] = [centerX - s.x, centerY - s.y];
      const coming = (dx * vx + dy * vy) / (Math.hypot(dx, dy) + 60);
      hold(`shot${this.id}`, levels ? `${hum}.${this.level}` : hum, s, { pitch: 1 + coming / SOUND_SPEED });
    }
    const { was } = this;
    if (bounce && ((was.vy > BOUNCE_FROM && vy <= 0) || (Math.abs(was.vx) > BOUNCE_FROM && was.vx * vx < 0))) {
      play(bounce, s, { vol: Math.min(1, 0.35 + Math.hypot(was.vx, was.vy) / 600) });
    }
    this.was = { vx, vy };
  }

  stop() {
    this.flying = false;
    this.glow?.setVisible(false);
  }

  destroy() {
    this.glow?.destroy();
  }
}
