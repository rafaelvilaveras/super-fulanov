import Phaser from 'phaser';
import { TITLE_FRAGMENT } from '../art/screenShaders';
import { UI_HEIGHT, UI_WIDTH } from '../config';
import { shaderSheet, type ShaderSheet } from './shaderSheet';
import { piece, PX } from './type';

/** Quanto as camadas sobram de cada lado e onde fica cada coisa (px da tela; scripts/art/cover.mjs) */
const MARGIN = [16, 8];
const HERO = [534, 185];
const SCARF = { at: [540, 221], frames: 8, ms: 105 };
/** Janelas da fortaleza que tremulam: x, y e tamanho do clarão */
const FIRES = [
  [352, 193, 0.3],
  [352, 215, 0.2],
  [322, 214, 0.14],
  [384, 218, 0.14],
];
/** Quanto cada camada anda com o mouse (px, na horizontal e na vertical); o céu quase nada */
const SWAY = { sky: 3, far: [6, 2], near: [13, 5] };
const BIRDS = { every: [7, 15], many: [4, 8] } as const;

const { FloatBetween: between, Between: whole, Linear: mix } = Phaser.Math;
const snap = (px: number) => Math.round(px) * PX;

interface Bird {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  v: number;
  phase: number;
}

/**
 * A cena do título: o eclipse sobre a cidade afogada, a fortaleza no penhasco e o herói de costas, na rocha da frente. Para
 * quem venceu o jogo, amanhece. Chamar `update` a cada quadro.
 */
export class Cover {
  private sky: ShaderSheet | null;
  private far: Phaser.GameObjects.Container;
  private near: Phaser.GameObjects.Container;
  private scarf: Phaser.GameObjects.Image;
  private fires: Phaser.GameObjects.Image[];
  private sparks: Phaser.GameObjects.Graphics;
  private live: { x: number; y: number; v: number; phase: number; size: number }[];
  private birds: Bird[] = [];
  private flock = 2.5;
  /** Para onde a vista se inclina (-1 a 1) */
  private lean = [0, 0];
  private t = 0;

  constructor(
    private scene: Phaser.Scene,
    private dawn: boolean,
  ) {
    this.sky = shaderSheet(scene, 'capa', TITLE_FRAGMENT, (set) => {
      set('uTime', this.t % 3000);
      set('uDawn', dawn ? 1 : 0);
      set('uShift', this.lean[0] * SWAY.sky);
    });
    if (!this.sky) scene.add.rectangle(0, 0, UI_WIDTH, UI_HEIGHT, dawn ? 0x9a5a5c : 0x2c0a12).setOrigin(0);
    const layer = (name: string) =>
      scene.add
        .image(-MARGIN[0] * PX, -MARGIN[1] * PX, `titulo-${name}`)
        .setOrigin(0)
        .setScale(PX);
    this.fires = FIRES.map(([x, y, size]) =>
      scene.add
        .image(x * PX, y * PX, 'glow')
        .setScale(size)
        .setTint(0xff7a30)
        .setBlendMode(Phaser.BlendModes.ADD),
    );
    this.far = scene.add.container(0, 0, [layer(dawn ? 'amanhecer' : 'longe'), ...this.fires]);
    this.scarf = piece(scene, SCARF.at[0] * PX, SCARF.at[1] * PX, 'lenco-0');
    this.sparks = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    this.live = Array.from({ length: dawn ? 14 : 34 }, () => this.spark(between(0, 360)));
    this.near = scene.add.container(0, 0, [layer(dawn ? 'perto-amanhecer' : 'perto'), piece(scene, HERO[0] * PX, HERO[1] * PX, 'heroi'), this.scarf]);
  }

  /** Uma brasa que sobe do mar e das janelas (ou o pó da manhã) */
  private spark(y: number) {
    return { x: between(-10, 660), y, v: between(9, 30), phase: between(0, 6), size: Math.random() < 0.25 ? 2 : 1 };
  }

  update(delta: number) {
    const dt = Math.min(delta, 60);
    this.t += dt / 1000;
    const { t, scene } = this;
    // A vista segue o mouse devagar e nunca fica de todo parada
    const p = scene.input.activePointer;
    const aim = [(p.x / scene.scale.width) * 2 - 1, (p.y / scene.scale.height) * 2 - 1];
    aim.forEach((to, i) => {
      const drift = Math.sin(t * (i ? 0.17 : 0.11)) * 0.25;
      this.lean[i] = mix(this.lean[i], Phaser.Math.Clamp(to * 0.75, -0.75, 0.75) + drift, 1 - Math.exp(-dt / 500));
    });
    const [lx, ly] = this.lean;
    this.far.setPosition(snap(-lx * SWAY.far[0]), snap(-ly * SWAY.far[1]));
    this.near.setPosition(snap(-lx * SWAY.near[0]), snap(-ly * SWAY.near[1]));
    this.sky?.paint();
    this.scarf.setFrame(`lenco-${Math.floor((t * 1000) / SCARF.ms) % SCARF.frames}`);
    this.fires.forEach((f, i) => {
      const flicker = 0.75 + 0.15 * Math.sin(t * 7.3 + i * 2) + 0.1 * Math.sin(t * 17.1 + i * 5);
      f.setAlpha(flicker * (this.dawn ? 0.12 : 0.42));
    });
    this.drawSparks(dt);
    this.fly(dt);
  }

  private drawSparks(delta: number) {
    const { sparks: g, live, t } = this;
    g.clear();
    live.forEach((s, i) => {
      s.y -= (s.v * delta) / 1000;
      s.x -= (s.v * 0.35 * delta) / 1000;
      if (s.y < -6) live[i] = this.spark(366);
      const x = snap(s.x + Math.sin(t * 0.8 + s.phase) * 9);
      const color = this.dawn ? 0xffe0a8 : s.phase < 2.4 ? 0xffc060 : 0xe05a20;
      g.fillStyle(color, 0.36 + 0.34 * Math.sin(t * 2.6 + s.phase * 3)).fillRect(x, snap(s.y), s.size * PX, s.size * PX);
    });
  }

  /** De tempos em tempos um bando passa na frente do sol */
  private fly(delta: number) {
    if ((this.flock -= delta / 1000) < 0) {
      this.flock = between(...BIRDS.every);
      const y = between(70, 150);
      for (let i = whole(...BIRDS.many); i > 0; i--) {
        const image = piece(this.scene, 0, 0, 'corvo-0');
        if (this.dawn) image.setTint(0xfff0dc).setTintMode(Phaser.TintModes.FILL);
        this.scene.children.moveBelow(image as never, this.near as never);
        this.birds.push({ image, x: 660 + between(0, 110), y: y + between(-22, 22), v: between(34, 44), phase: between(0, 6) });
      }
    }
    this.birds = this.birds.filter((b) => {
      b.x -= (b.v * delta) / 1000;
      if (b.x < -20) {
        b.image.destroy();
        return false;
      }
      // Batem asas em rajadas e planam no meio delas
      const beat = Math.sin(this.t * 0.6 + b.phase) > -0.1 ? [0, 1, 2, 1][Math.floor(this.t * 9 + b.phase) % 4] : 1;
      b.image.setFrame(`corvo-${beat}`).setPosition(snap(b.x - this.lean[0] * 4), snap(b.y + Math.sin(this.t * 0.9 + b.phase) * 7));
      return true;
    });
  }
}
