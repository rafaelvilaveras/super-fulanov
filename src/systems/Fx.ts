import Phaser from 'phaser';
import { aimed, effectOf, showEffect, type Effect } from '../art/effects';
import { HEAT, type Heat } from '../art/heat';
import { INK, type Face } from '../ui/type';
import { GLOW_DEPTH, OVERLAY_DEPTH, SHOT_DEPTH } from './Lighting';
import { PixelFx } from './PixelFx';

const { FloatBetween: between, RND } = Phaser.Math;
const TAU = Math.PI * 2;
/** Fumaça e poeira: no mundo, na frente dos personagens, e recebem a luz dele */
const SMOKE_DEPTH = 10;
/** Pedra lascada, da clara à escura */
export const STONE = [0xa89c8a, 0x5a5046];
const BRASS = [0xf4d078, 0x8c5c22];
const GHOST = { color: 0x4a7c88, alpha: 0.42, ms: 190 };
/** Baforadas que servem a cada cor de calor */
const PUFF: Record<Heat, string> = { fire: 'fire', arc: 'arc', tide: 'tide', hex: 'hex', acid: 'acid', coral: 'fire', gold: 'fire', laser: 'fire', blood: 'fire', steel: 'smoke', edge: 'smoke', moon: 'hex' };
/** Estalo de um golpe na cor de outra, para as que não têm um próprio */
const HIT: Partial<Record<Heat, Heat>> = { steel: 'fire', edge: 'fire', laser: 'fire', blood: 'coral', moon: 'hex' };

export interface Play {
  /** Rumo (radianos), nos efeitos com um desenho por ângulo ou por lado */
  angle?: number;
  depth?: number;
  alpha?: number;
  tint?: number;
  /** Deriva (px/s) */
  vx?: number;
  vy?: number;
  /** Espera antes de aparecer (ms) */
  delay?: number;
  /** Anda junto com alguém (a boca do cano de quem atirou) */
  follow?: () => { x: number; y: number };
  /** Vezes a velocidade normal da animação */
  speed?: number;
}
interface Flip extends Play {
  image: Phaser.GameObjects.Image;
  effect: Effect;
  variant: number;
  x: number;
  y: number;
  t: number;
}

const byScene = new WeakMap<Phaser.Scene, Fx>();
/** Efeitos da cena (se houver) */
export const fxOf = (scene: Phaser.Scene) => byScene.get(scene);

/** Efeitos visuais da cena: animações curtas das folhas de efeitos e pixels soltos (PixelFx). */
export class Fx {
  readonly pixels: PixelFx;
  private flips: Flip[] = [];
  private spare: Phaser.GameObjects.Image[] = [];

  constructor(
    private scene: Phaser.Scene,
    ground?: Phaser.Tilemaps.TilemapLayer,
  ) {
    byScene.set(scene, this);
    this.pixels = new PixelFx(scene, (x, y) => !!ground?.getTileAtWorldXY(x, y)?.collides);
    const update = (_t: number, delta: number) => this.update(delta);
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, update);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.POST_UPDATE, update);
      byScene.delete(scene);
    });
  }

  /** Toca uma animação das folhas de efeitos, uma vez, com o centro em (x, y) */
  play(key: string, x: number, y: number, opts: Play = {}) {
    const effect = effectOf(key);
    const image = this.spare.pop() ?? this.scene.add.image(0, 0, effect.sheet);
    let variant = Phaser.Math.Between(0, effect.variants - 1);
    let mirrored = effect.turns === 'still' && Math.random() < 0.5;
    if (effect.turns === 'aim') [variant, mirrored] = aimed(opts.angle ?? 0);
    if (effect.turns === 'side') mirrored = Math.cos(opts.angle ?? 0) < 0;
    image.setDepth(opts.depth ?? SHOT_DEPTH).setAlpha(opts.alpha ?? 1).setTint(opts.tint ?? 0xffffff).setFlipX(mirrored).setVisible(false);
    const flip = { ...opts, image, effect, variant, x, y, t: -(opts.delay ?? 0) };
    this.flips.push(flip);
    this.pose(flip);
  }

  private pose(f: Flip) {
    if (f.t < 0) return;
    const at = f.follow?.() ?? f;
    showEffect(f.image, f.effect, f.variant, Math.min(f.effect.frames - 1, Math.floor((f.t / 1000) * f.effect.fps * (f.speed ?? 1))));
    f.image.setPosition(Math.round(at.x), Math.round(at.y)).setVisible(true);
  }

  private update(delta: number) {
    this.flips = this.flips.filter((f) => {
      f.t += delta;
      if (f.t > (f.effect.frames / (f.effect.fps * (f.speed ?? 1))) * 1000) {
        this.spare.push(f.image.setVisible(false));
        return false;
      }
      if (f.t > 0) {
        f.x += ((f.vx ?? 0) * delta) / 1000;
        f.y += ((f.vy ?? 0) * delta) / 1000;
      }
      this.pose(f);
      return true;
    });
  }

  /** Vulto que fica para trás num arranque: as camadas do corpo como estão agora, em luz, sumindo */
  ghost(layers: (Phaser.GameObjects.Image | Phaser.GameObjects.Sprite)[], color: number = GHOST.color) {
    for (const { visible, x, y, texture, frame, originX, originY, flipX, rotation } of layers) {
      if (!visible) continue;
      const copy = this.scene.add.image(x, y, texture.key, frame.name).setOrigin(originX, originY).setFlipX(flipX).setRotation(rotation);
      copy.setTint(color).setTintMode(Phaser.TintModes.FILL).setBlendMode(Phaser.BlendModes.ADD).setAlpha(GHOST.alpha).setDepth(GLOW_DEPTH);
      this.scene.tweens.add({ targets: copy, alpha: 0, duration: GHOST.ms, onComplete: () => copy.destroy() });
    }
  }

  // ---------- peças ----------
  /** Baforada de fogo, energia, água, fumaça ou poeira: x (~124 px, só energia e água), g (~66), m (~36) ou p (~17) */
  puff(size: 'x' | 'g' | 'm' | 'p', matter: Heat | 'smoke' | 'dust', x: number, y: number, opts: Play = {}) {
    const world = matter === 'smoke' || matter === 'dust';
    this.play(`puff-${size}-${world ? matter : PUFF[matter]}`, x, y, { depth: world ? SMOKE_DEPTH : SHOT_DEPTH + 0.1, ...opts });
  }

  /** Fagulhas em volta de `angle`, abertas em `spread` (radianos para cada lado) */
  sparks(x: number, y: number, heat: Heat, count: number, { angle = 0, spread = Math.PI, speed = [80, 240], life = [160, 380], gravity = 420, force = 1 } = {}) {
    for (let i = 0; i < count; i++) {
      const a = angle + between(-spread, spread);
      const v = between(speed[0], speed[1]);
      this.pixels.mote({ kind: 'spark', heat, force, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity, bounce: 0.35, life: between(life[0], life[1]) });
    }
  }

  /** Lascas que voam, quicam e ficam um instante no chão */
  chips(x: number, y: number, colors: number[], count: number, { angle = -Math.PI / 2, spread = 1.4, speed = [70, 230], size = [1, 2] } = {}) {
    for (let i = 0; i < count; i++) {
      const a = angle + between(-spread, spread);
      const v = between(speed[0], speed[1]);
      this.pixels.mote({
        kind: 'chip', colors, size: Phaser.Math.Between(size[0], size[1]), x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity: 760, bounce: 0.32, life: between(500, 1200),
      });
    }
  }

  /** Pontos de luz soltos ao longo de uma reta */
  motesAlong(x1: number, y1: number, x2: number, y2: number, step: number, heat: Heat, force = 0.8) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    for (let d = between(0, step); d < dist; d += step * between(0.6, 1.4)) {
      const k = d / dist;
      this.pixels.mote({ kind: 'mote', heat, force, x: x1 + (x2 - x1) * k + between(-2, 2), y: y1 + (y2 - y1) * k + between(-2, 2), vx: between(-14, 14), vy: between(-26, -4), life: between(260, 620) });
    }
  }

  /** Brilho de quatro pontas que abre e fecha num ponto que anda: um golpe está para sair */
  glint(at: () => { x: number; y: number }, heat: Heat = 'steel', r = 9, life = 230) {
    this.pixels.paint('glow', life, (pen, k) => {
      const { x, y } = at();
      const [cx, cy] = [Math.round(x), Math.round(y)];
      const open = Math.sin(Math.PI * Math.sqrt(k));
      const reach = r * open;
      const fade = (d: number) => (1 - Math.abs(d - reach) / (reach + 1)) * (0.45 + 0.55 * open);
      pen.line(cx - reach, cy, cx + reach, cy, fade, heat);
      pen.line(cx, cy - reach, cx, cy + reach, fade, heat);
      if (reach > 3) for (const s of [-1, 1]) pen.line(cx - reach * 0.3, cy - reach * 0.3 * s, cx + reach * 0.3, cy + reach * 0.3 * s, 0.5 * open, heat);
    });
  }

  // ---------- acontecimentos ----------
  /** Tiro batendo em algo duro; `dx, dy` = de onde ele veio (as fagulhas voltam) */
  spark(x: number, y: number, heat: Heat = 'fire', dx = 0, dy = 0) {
    this.play(`hit-${HIT[heat] ?? heat}`, x, y, { depth: SHOT_DEPTH + 0.2 });
    const back = dx || dy ? Math.atan2(-dy, -dx) : -Math.PI / 2;
    this.sparks(x, y, heat, 4, { angle: back, spread: dx || dy ? 1.1 : Math.PI, speed: [60, 210], life: [120, 300] });
    if (heat === 'fire' || heat === 'arc' || heat === 'steel') {
      this.chips(x, y, STONE, 2, { angle: back, spread: 1, speed: [40, 130], size: [1, 1] });
      if (Math.random() < 0.5) this.puff('p', 'dust', x - dx * 4, y - dy * 4, { vy: -10, alpha: 0.7 });
    }
  }

  /** Cápsula ejetada da arma */
  casing(x: number, y: number, dx: number) {
    const side = dx >= 0 ? -1 : 1;
    this.pixels.mote({ kind: 'chip', colors: BRASS, size: 2, x, y, vx: side * between(30, 90), vy: between(-210, -120), gravity: 760, bounce: 0.42, life: between(900, 1500) });
  }

  /** Poeira nos pés (pouso e pulo duplo) */
  dust(x: number, y: number, count = 6) {
    const n = Math.max(2, Math.round(count / 2));
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      this.puff('p', 'dust', x + side * between(3, 12), y - between(2, 5), { vx: side * between(14, 46), vy: between(-14, -4), alpha: 0.8, delay: i * 14 });
    }
  }

  /** Algo se partiu (parede, coral, inimigo que não sangra): cacos na cor dele e poeira */
  burst(x: number, y: number, tint: number) {
    const color = Phaser.Display.Color.ValueToColor(tint);
    this.chips(x, y, [color.clone().lighten(28).color, color.clone().darken(35).color], 14, { spread: 2.4, speed: [70, 280], size: [2, 3] });
    this.puff('m', 'dust', x, y, { vy: -8 });
    for (let i = 0; i < 3; i++) this.puff('p', 'dust', x + between(-14, 14), y + between(-12, 12), { vx: between(-24, 24), vy: between(-26, -6), delay: i * 40 });
  }

  /** Tiro de monstro que se desfaz na borda do lugar seguro */
  ward(x: number, y: number) {
    this.play('hit-gold', x, y, { depth: SHOT_DEPTH + 0.2 });
    for (let i = 0; i < 10; i++) this.pixels.mote({ kind: 'mote', heat: 'gold', x: x + between(-5, 5), y: y + between(-5, 5), vx: between(-26, 26), vy: between(-60, -12), life: between(350, 800) });
  }

  /** Descarga em área: raios tortos do centro até a borda do alcance */
  discharge(x: number, y: number, r: number, heat: Heat) {
    this.play(heat === 'arc' ? 'bighit-arc' : 'bighit-tide', x, y, { depth: SHOT_DEPTH + 0.3 });
    const turn = between(0, TAU);
    let bolts: [number, number][][] = [];
    let drawn = -1;
    this.pixels.paint('glow', 260, (pen, k, ms) => {
      // Os raios mudam de caminho a cada 45 ms
      if (Math.floor(ms / 45) !== drawn) {
        drawn = Math.floor(ms / 45);
        bolts = Array.from({ length: 8 }, (_, i) => {
          const a = turn + (i / 8) * TAU + between(-0.2, 0.2);
          const steps = Math.ceil(r / 9);
          return Array.from({ length: steps + 1 }, (_, n): [number, number] => {
            const d = (n / steps) * r;
            const off = n && n < steps ? between(-5, 5) : 0;
            return [x + Math.cos(a) * d - Math.sin(a) * off, y + Math.sin(a) * d + Math.cos(a) * off];
          });
        });
      }
      const force = 1 - k * 0.7;
      for (const b of bolts) pen.path(b, force, heat);
      pen.ring(x, y, r, 2, (dx, dy) => ((dx * 3 + dy * 5) & 7 ? 0.5 : 1) * force * 0.8, heat);
    });
    this.sparks(x, y, heat, 14, { speed: [120, 340] });
  }

  /** Círculos finos que abrem e somem (grito) */
  ripple(x: number, y: number, r: number, heat: Heat, life: number) {
    this.pixels.paint('glow', life, (pen, k) => {
      for (const lag of [0, 0.22, 0.44]) if (k > lag) pen.ring(x, y, r * ((k - lag) / (1 - lag)), 1, 0.75 * (1 - k), heat);
    });
  }

  /** Fio de poeira que escapa devagar por uma fresta, para o lado (dx, dy); fraco, mas visível no escuro. Devolve quem o apaga */
  leak(x: number, y: number, dx: number, dy: number) {
    const grains = Array.from({ length: 9 }, () => ({ off: between(-14, 14), phase: Math.random(), sway: between(0, TAU), reach: between(16, 34) }));
    return this.pixels.paint('glow', Infinity, (pen, _k, ms) => {
      if (!pen.sees({ x: x - 40, y: y - 40, w: 80, h: 80 })) return;
      for (const g of grains) {
        const t = (ms / 2600 + g.phase) % 1;
        const d = t * g.reach;
        const side = g.off + Math.sin(ms / 700 + g.sway) * 3;
        pen.dot(x + dx * d - dy * side, y + dy * d + dx * side - t * 4, 0.36 * Math.sin(Math.PI * t), 'steel');
      }
    });
  }

  /** Riscos que correm por uma área no sentido (vx, vy) px/s: correnteza */
  stream(area: { x: number; y: number; w: number; h: number; vx: number; vy: number }, heat: Heat) {
    const { x, y, w, h, vx, vy } = area;
    const speed = Math.hypot(vx, vy) || 1;
    const [ux, uy] = [vx / speed, vy / speed];
    const streaks = Array.from({ length: Phaser.Math.Clamp(Math.round((w * h) / 2200), 8, 90) }, () => ({
      px: between(0, w), py: between(0, h), len: between(5, 16), fast: between(0.6, 1), v: between(0.2, 0.5), sway: between(0, TAU),
    }));
    const wrap = (v: number, size: number) => ((v % size) + size) % size;
    return this.pixels.paint('glow', Infinity, (pen, _k, ms) => {
      if (!pen.sees(area)) return;
      for (const s of streaks) {
        const t = (ms / 1000) * 0.8 * s.fast;
        const sway = Math.sin(ms / 420 + s.sway) * 2;
        const hx = x + wrap(s.px + vx * t, w) - uy * sway;
        const hy = y + wrap(s.py + vy * t, h) + ux * sway;
        pen.line(hx - ux * s.len, hy - uy * s.len, hx, hy, (d) => s.v * (d / s.len), heat);
      }
    });
  }

  /** Brasas que se soltam de uma superfície quente (o topo da área) e sobem balançando */
  embers({ x, y, w }: { x: number; y: number; w: number }, heat: 'fire' | 'acid') {
    const RISE = heat === 'fire' ? 150 : 70;
    const sparks = Array.from({ length: Math.ceil(w / 26) }, () => ({ at: between(4, w - 4), phase: Math.random(), rise: between(0.4, 1) * RISE, period: between(2200, 4200), sway: between(0, TAU) }));
    this.pixels.paint('glow', Infinity, (pen, _k, ms) => {
      if (!pen.sees({ x, y: y - RISE, w, h: RISE })) return;
      for (const s of sparks) {
        const t = (ms / s.period + s.phase) % 1;
        pen.dot(x + s.at + Math.sin(t * 9 + s.sway) * (3 + t * 9), y - t * s.rise, (1 - t) * (0.75 + 0.25 * Math.sin(ms / 60 + s.sway)), heat);
      }
    });
  }

  /** Clarão na tela inteira; `force` = opacidade no começo (abaixo de 1, a cena continua aparecendo por trás) */
  veil(color: number, force: number, ms: number) {
    const { centerX, centerY, width, height } = this.scene.cameras.main.worldView;
    const sheet = this.scene.add
      .rectangle(centerX, centerY, width + 240, height + 240, color, force)
      .setDepth(OVERLAY_DEPTH + 1)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({ targets: sheet, alpha: 0, duration: ms, ease: 'Quad.easeOut', onComplete: () => sheet.destroy() });
  }

  /** Texto curto subindo e sumindo (item pego, dano) */
  popText(x: number, y: number, text: string, color: number = INK.bone, face: Face = 'texto') {
    const t = this.scene.add.bitmapText(x, y, face, text).setOrigin(0.5).setDepth(OVERLAY_DEPTH).setTint(color);
    this.scene.tweens.add({ targets: t, y: y - 24, duration: 900, ease: 'Cubic.easeOut' });
    this.scene.tweens.add({ targets: t, alpha: 0, delay: 500, duration: 400, onComplete: () => t.destroy() });
  }
}

/** Cor média de um calor: tinge a luz que ele solta */
export const heatColor = (heat: Heat) => HEAT[heat][2][1];
/** Um item ao acaso */
export const pick = <T>(list: readonly T[]) => RND.pick(list as T[]);
