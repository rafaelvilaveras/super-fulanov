import Phaser from 'phaser';
import { CURTAIN_FRAGMENT } from '../art/screenShaders';
import { UI_HEIGHT, UI_WIDTH } from '../config';
import { shaderSheet, type ShaderSheet } from './shaderSheet';

const { Clamp: clamp } = Phaser.Math;

/**
 * Cortina entre uma fase e outra, por cima de tudo na cena: fogo no Ato 1, água no Ato 2. Sem WebGL, a tela só escurece.
 * Chamar `update` a cada quadro.
 */
export class Curtain {
  private pass: ShaderSheet | null;
  private sheet: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle;
  private moving: { from: number; to: number; ms: number; t: number; done?: () => void } | null = null;

  constructor(
    scene: Phaser.Scene,
    private water: boolean,
    /** Lado por onde ela entra: 1 = direita, -1 = esquerda */
    private side: 1 | -1,
    /** 0 = aberta, 1 = fechada */
    private closed = 0,
  ) {
    this.pass = shaderSheet(scene, 'curtain', CURTAIN_FRAGMENT, (set) => {
      set('uClose', this.closed);
      set('uSide', this.side);
      set('uTime', (scene.time.now / 1000) % 600);
      set('uWater', this.water ? 1 : 0);
    });
    this.sheet = this.pass?.image ?? scene.add.rectangle(0, 0, UI_WIDTH, UI_HEIGHT, 0x000000).setOrigin(0).setAlpha(closed);
    this.sheet.setDepth(1000).setVisible(closed > 0);
  }

  /** Muda o jeito e o lado (com a cortina toda aberta ou toda fechada) */
  dress(water: boolean, side: 1 | -1) {
    this.water = water;
    this.side = side;
  }

  close(ms: number, done?: () => void) {
    this.moving = { from: this.closed, to: 1, ms, t: 0, done };
  }
  open(ms: number, done?: () => void) {
    this.moving = { from: this.closed, to: 0, ms, t: 0, done };
  }

  update(delta: number) {
    const { moving: m } = this;
    if (!m) return;
    m.t += delta;
    const k = clamp(m.t / m.ms, 0, 1);
    // Arranca devagar e assenta no fim
    this.closed = k < 1 ? m.from + (m.to - m.from) * Phaser.Math.Easing.Sine.InOut(k) : m.to;
    this.sheet.setVisible(this.closed > 0);
    if (!this.pass) this.sheet.setAlpha(this.closed);
    else if (this.closed > 0) this.pass.paint();
    if (k < 1) return;
    this.moving = null;
    m.done?.();
  }
}
