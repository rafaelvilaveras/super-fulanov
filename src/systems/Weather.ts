import Phaser from 'phaser';
import type { SceneData, WeatherLook } from '../art/scenes';
import { TILE_SIZE as TS } from '../config';
import { play } from './Audio';
import { FAR_DEPTH, FAR_SPEED } from './Backdrop';
import type { Fx } from './Fx';
import { LIGHT_DEPTH, lightingOf } from './Lighting';
import { pixelColor, type Pen } from './PixelFx';
import type { Pool } from './WaterLook';

// Tempo ruim das fases ao ar livre (`weather` no scene.json): chuva que para no primeiro telhado, viga ou superfície da
// água, com o pingo que salta; e relâmpagos, com o raio no céu, o clarão em tudo e o trovão que chega depois.

/** Gotas na tela com chuva forte (rain = 1) e a velocidade delas (px/s), da mais longe à mais perto */
const DROPS = 280;
const FALL_SPEED = [430, 720] as const;
const RAIN = 0xa9cbe0;
/** Chuva ao longe, vista pelas vidraças (`behind`): riscos na tela, velocidade (px/s) e quanto acompanham a câmera */
const DISTANT = { drops: 150, speed: 520, alpha: 0.3, follow: 0.6 };
/** Folga em volta da vista onde a chuva também cai: o fim dela não aparece quando a câmera anda */
const PAD = 40;
/** Pingo ao bater: quadros de alguns pontos, em volta de onde caiu */
const SPLASH_MS = 42;
const SPLASH: [dx: number, up: number, alpha: number][][] = [
  [[0, 1, 0.75]],
  [
    [-1, 2, 0.6],
    [1, 2, 0.6],
    [0, 1, 0.3],
  ],
  [
    [-2, 2, 0.4],
    [2, 3, 0.4],
  ],
  [
    [-3, 1, 0.25],
    [3, 1, 0.25],
  ],
];
/** Na água, o pingo abre um risco na superfície */
const RIPPLE: typeof SPLASH = [
  [
    [0, 1, 0.7],
    [0, 2, 0.4],
  ],
  [
    [-1, 0, 0.5],
    [0, 0, 0.5],
    [1, 0, 0.5],
  ],
  [
    [-3, 0, 0.35],
    [-2, 0, 0.35],
    [2, 0, 0.35],
    [3, 0, 0.35],
  ],
];
const BOLT_COLOR = [0xf4fbff, 0x9fc6ff] as const;
/** O trovão chega depois do clarão (ms) */
const THUNDER_MS = [260, 1300] as const;
/** Clarão na luz simples, que não tem relâmpago próprio */
const FLASH_ALPHA = 0.26;

const { FloatBetween: between, Between: int } = Phaser.Math;
const wrap = (v: number, size: number) => v - Math.floor(v / size) * size;

interface Drop {
  /** Lugar na folha que se repete, de 0 a 1 */
  x: number;
  y: number;
  /** 0 = longe, 1 = perto */
  near: number;
  /** Onde estava no quadro passado (px do mundo) */
  last: number;
}

export class Weather {
  private drops: Drop[];
  private splashes: { x: number; y: number; t: number; wet: boolean }[] = [];
  /** Linha (px) onde a chuva para em cada coluna de tiles; -1 = sem céu */
  private stops: number[];
  private bolt?: Phaser.GameObjects.Graphics;
  private flash?: Phaser.GameObjects.Rectangle;
  private stormIn: number;
  private distant?: Phaser.GameObjects.Graphics;

  constructor(
    private scene: Phaser.Scene,
    fx: Fx,
    private look: WeatherLook,
    ground: Phaser.Tilemaps.TilemapLayer,
    open: SceneData['open'],
    private pools: () => readonly Pool[],
  ) {
    const sky = new Set(open);
    this.stops = Array.from({ length: ground.layer.width }, (_, tx) => {
      if (!sky.has(`${tx},0`)) return -1;
      let ty = 0;
      while (ty < ground.layer.height && (sky.has(`${tx},${ty}`) || !ground.getTileAt(tx, ty))) ty++;
      return ty * TS;
    });
    this.drops = Array.from({ length: Math.round(DROPS * look.rain) }, () => ({
      x: Math.random(),
      y: Math.random(),
      near: Math.random() ** 1.4,
      last: Infinity,
    }));
    if (look.behind) this.distant = scene.add.graphics().setDepth(FAR_DEPTH + 0.3);
    this.stormIn = look.storm ? between(...look.storm) * 500 : Infinity;
    fx.pixels.paint('matter', Infinity, (pen, _k, ms) => this.rain(pen, ms));
    const { UPDATE, SHUTDOWN } = Phaser.Scenes.Events;
    scene.events.on(UPDATE, this.update, this);
    scene.events.once(SHUTDOWN, () => scene.events.off(UPDATE, this.update, this));
  }

  /** Onde a chuva para na coluna de `x`, e se ali é água */
  private stopAt(x: number): [y: number, wet: boolean] {
    const y = this.stops[Math.floor(x / TS)] ?? -1;
    if (y < 0) return [-1, false];
    const pool = this.pools().find((p) => x >= p.x && x < p.x + p.w && p.y < y && p.bottom > p.y);
    return pool ? [Math.round(pool.y), true] : [y, false];
  }

  private rain(pen: Pen, ms: number) {
    const view = this.scene.cameras.main.worldView;
    const [w, h] = [Math.ceil(view.width) + PAD * 2, Math.ceil(view.height) + PAD * 2];
    const [left, top] = [Math.floor(view.x) - PAD, Math.floor(view.y) - PAD];
    const { wind } = this.look;
    for (const d of this.drops) {
      const fallen = (ms / 1000) * (FALL_SPEED[0] + (FALL_SPEED[1] - FALL_SPEED[0]) * d.near);
      const y = top + wrap(d.y * h + fallen - top, h);
      const x = left + wrap(d.x * w + fallen * wind - left, w);
      const [stop, wet] = this.stopAt(x);
      const before = d.last;
      d.last = y;
      if (before < stop && y >= stop && y - before < 60) this.splashes.push({ x: Math.floor(x), y: stop, t: ms, wet });
      const long = 5 + Math.round(d.near * 8);
      const color = pixelColor(RAIN, 0.2 + d.near * 0.42);
      for (let k = 0; k < long; k++) {
        const [px, py] = [x - wind * k, y - k];
        if (py < this.stopAt(px)[0]) pen.color(px, py, color);
      }
    }
    this.splashes = this.splashes.filter((s) => {
      const frame = (s.wet ? RIPPLE : SPLASH)[Math.floor((ms - s.t) / SPLASH_MS)];
      frame?.forEach(([dx, up, alpha]) => pen.color(s.x + dx, s.y - up, pixelColor(RAIN, alpha)));
      return !!frame;
    });
  }

  /** Atrás do cenário, até a linha `behind` */
  private far(end: number) {
    const g = this.distant!;
    const { x, y, width, height } = this.scene.cameras.main.worldView;
    g.clear().setVisible(y < end);
    if (!g.visible) return;
    g.setPosition(Math.floor(x), Math.floor(y)).fillStyle(RAIN, DISTANT.alpha);
    const [w, h, t] = [width + PAD, height + PAD, this.scene.time.now / 1000];
    for (let i = 0; i < DISTANT.drops; i++) {
      const fallen = t * DISTANT.speed * (0.8 + ((i * 7) % 10) / 25);
      const py = Math.floor(wrap(((i * 0.618) % 1) * h + fallen - y * DISTANT.follow, h));
      const px = Math.floor(wrap(((i * 0.382 + (i % 9) * 0.1) % 1) * w + fallen * this.look.wind - x * DISTANT.follow, w));
      for (let k = 0; k < 6; k += 2) if (y + py + k < end) g.fillRect(Math.round(px + this.look.wind * k), py + k, 1, 2);
    }
  }

  private update(_time: number, delta: number) {
    if (this.look.behind) this.far(this.look.behind);
    this.stormIn -= delta;
    if (this.stormIn <= 0) this.strike();
    const lights = lightingOf(this.scene);
    const force = lights?.bolt?.() ?? 0;
    const view = this.scene.cameras.main.worldView;
    const [x, y] = [Math.floor(view.x), Math.floor(view.y)];
    this.bolt
      ?.setVisible(force > 0)
      .setPosition(x, y - Math.floor(y * FAR_SPEED))
      .setAlpha(Math.min(1, force * 1.6));
    this.flash
      ?.setVisible(force > 0 && !lights?.flooded?.())
      .setPosition(x - 2, y - 2)
      .setSize(view.width + 4, view.height + 4)
      .setAlpha(FLASH_ALPHA * force);
  }

  /** Relâmpago: o raio, o clarão e, depois, o trovão */
  private strike() {
    const { scene, look } = this;
    this.stormIn = between(...look.storm!) * 1000;
    lightingOf(scene)?.lightning?.();
    this.bolt ??= scene.add.graphics().setDepth(FAR_DEPTH + 0.5);
    this.flash ??= scene.add
      .rectangle(0, 0, 4, 4, 0xbcd8ff)
      .setOrigin(0)
      .setDepth(LIGHT_DEPTH + 0.1)
      .setBlendMode(Phaser.BlendModes.ADD);
    const { width } = scene.cameras.main.worldView;
    this.bolt.clear();
    const x = between(width * 0.12, width * 0.88);
    drawBolt(this.bolt, x, -20, look.horizon, 2);
    const { centerX, centerY } = scene.cameras.main.worldView;
    scene.time.delayedCall(int(...THUNDER_MS), () => play('omen.thunder', { x: centerX + (x - width / 2) * 1.6, y: centerY - 160, afar: true }));
  }
}

/** Raio em zigue-zague de (x, y) até a linha `end`, ponto a ponto; de vez em quando solta um galho mais fino */
function drawBolt(g: Phaser.GameObjects.Graphics, x: number, y: number, end: number, thick: number) {
  while (y < end) {
    const [dx, dy] = [between(-13, 13), between(7, 22)];
    const steps = Math.ceil(Math.max(Math.abs(dx), dy));
    for (let i = 0; i < steps; i++) {
      const [px, py] = [Math.round(x + (dx * i) / steps), Math.round(y + (dy * i) / steps)];
      if (thick > 1) g.fillStyle(BOLT_COLOR[1], 0.45).fillRect(px - 1, py, 4, 1);
      g.fillStyle(BOLT_COLOR[thick > 1 ? 0 : 1], thick > 1 ? 1 : 0.8).fillRect(px, py, thick, 1);
    }
    [x, y] = [x + dx, y + dy];
    if (thick > 1 && Math.random() < 0.28) branch(g, x, y, Math.min(end, y + between(40, 120)));
  }
}
function branch(g: Phaser.GameObjects.Graphics, x: number, y: number, end: number) {
  const lean = Phaser.Math.RND.sign() * between(0.5, 1.3);
  while (y < end) {
    const [dx, dy] = [lean * between(4, 14), between(5, 14)];
    const steps = Math.ceil(Math.max(Math.abs(dx), dy));
    g.fillStyle(BOLT_COLOR[1], 0.75);
    for (let i = 0; i < steps; i++) g.fillRect(Math.round(x + (dx * i) / steps), Math.round(y + (dy * i) / steps), 1, 1);
    [x, y] = [x + dx, y + dy];
  }
}
