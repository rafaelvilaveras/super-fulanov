import Phaser from 'phaser';
import type { SceneData } from '../art/scenes';
import { GLOW_DEPTH, lightingOf } from './Lighting';

// Farol aceso (`beacon` no scene.json): a lente gira com dois fachos opostos, vistos de lado. Quando um deles aponta para
// quem olha, a lente estoura em clarão; enquanto varrem, a luz corre pelas paredes.

/** Raio da textura `glow` */
const GLOW_TEX_R = 64;
/** Uma volta (ms) */
const TURN_MS = 7600;
/** Comprimento do facho visto de lado e a meia largura no começo e no fim dele (px) */
const BEAM = { long: 900, near: 30, far: 150 };
/** O facho se apaga ao longe, em tantos degraus */
const STEPS = 9;
/** Faixas de brilho do facho, da borda ao miolo: fração da largura e transparência */
const BANDS = [
  [1, 0.16],
  [0.68, 0.16],
  [0.36, 0.18],
] as const;
const COLOR = 0xffe9b0;
/** Luz que corre pelas paredes: distância da lente, raio e cor */
const SWEEP = { reach: 330, r: 300, color: 0xffd890 };
/** Clarão da lente apontada para a tela: tamanho e força */
const GLARE = { r: 230, alpha: 0.5 };

export class Beacon {
  private beams: Phaser.GameObjects.Graphics;
  private glare: Phaser.GameObjects.Image;
  private spots: { x: number; y: number; side: number }[];
  private from: number;

  constructor(
    private scene: Phaser.Scene,
    data: SceneData,
  ) {
    const [x, y] = data.beacon!;
    this.from = scene.time.now;
    this.beams = scene.add.graphics().setPosition(x, y).setDepth(GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD);
    this.glare = scene.add
      .image(x, y, 'glow')
      .setDepth(GLOW_DEPTH)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(COLOR)
      .setScale(GLARE.r / GLOW_TEX_R);
    this.spots = [1, -1].map((side) => ({ x, y: y + 40, side }));
    for (const s of this.spots) lightingOf(scene)?.follow(s, () => SWEEP.r * (0.55 + 0.45 * Math.abs(this.across)) * this.power, 0, SWEEP.color);
    const { UPDATE, SHUTDOWN } = Phaser.Scenes.Events;
    scene.events.on(UPDATE, this.update, this);
    scene.events.once(SHUTDOWN, () => scene.events.off(UPDATE, this.update, this));
    this.update();
  }

  private get angle() {
    return ((this.scene.time.now - this.from) / TURN_MS) * Math.PI * 2;
  }
  /** O primeiro facho visto de lado: 1 = para a direita, 0 = para quem olha, -1 = para a esquerda */
  private get across() {
    return Math.cos(this.angle);
  }
  /** Acende aos poucos */
  private get power() {
    return Math.min(1, (this.scene.time.now - this.from) / 1400);
  }

  private update() {
    const { across, power, beams, glare } = this;
    const { x } = beams;
    const facing = Math.sqrt(1 - across * across);
    beams.clear();
    for (const side of [1, -1]) {
      const [end, wide] = [BEAM.long * across * side, BEAM.near + (BEAM.far - BEAM.near) * (0.6 + 0.4 * facing)];
      if (Math.abs(end) < 8) continue;
      for (const [k, alpha] of BANDS) {
        for (let i = 0; i < STEPS; i++) {
          const [a, b] = [i / STEPS, (i + 1) / STEPS];
          const [ha, hb] = [a, b].map((t) => (BEAM.near + (wide - BEAM.near) * t) * k);
          beams.fillStyle(COLOR, alpha * power * (0.45 + 0.55 * Math.abs(across)) * (1 - a) ** 1.4);
          const corners = [[end * a, -ha], [end * b, -hb], [end * b, hb], [end * a, ha]] as const;
          beams.fillPoints(corners.map(([px, py]) => new Phaser.Math.Vector2(px, py)), true);
        }
      }
    }
    glare.setAlpha(power * (0.1 + GLARE.alpha * facing ** 6));
    for (const s of this.spots) s.x = x + SWEEP.reach * across * s.side;
  }
}
