import Phaser from 'phaser';
import { aimed, effectOf, showEffect, type Effect } from '../art/effects';
import { fxOf, heatColor } from '../systems/Fx';
import { GLOW_DEPTH, lightingOf } from '../systems/Lighting';

/** Duração do golpe (ms): sai, estala na ponta e volta */
const LASH_MS = 260;
/** Fração do golpe em que o chicote está todo esticado (o estalo) */
const PEAK = 0.4;
/** Distância entre as vértebras (px) */
const GAP = 6;
/** Pontos da curva do chicote */
const POINTS = 24;
/** Quadro da ponta (0 a 2 = vértebra grossa, média e fina) */
const TIP = 3;
/** Efeito do chicote em cada nível (scripts/art/whip.mjs) */
const whipEffect = (level: number) => effectOf(`whip${level ? `-mk${level + 1}` : ''}`);

/**
 * Desenho do Chicote de Maré (Ato 2): uma corrente de vértebras que se desenrola da mão até o alcance,
 * estala na ponta e volta, seguindo o jogador. O dano é do Combat (na hora do golpe); isto é só o visual.
 */
export class WhipLash {
  private parts: Phaser.GameObjects.Image[] = [];
  private tip: Phaser.GameObjects.Image;
  private glow: Phaser.GameObjects.Image;
  private effect: Effect = whipEffect(0);
  private t = -1;
  private reach = 112;
  private level = 0;
  private angle = 0;
  private cracked = false;
  private pts: [number, number][] = Array.from({ length: POINTS + 1 }, () => [0, 0]);

  constructor(private scene: Phaser.Scene) {
    this.tip = this.piece();
    this.glow = scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(heatColor('tide')).setDepth(GLOW_DEPTH).setVisible(false);
  }

  private piece() {
    return this.scene.add.image(0, 0, this.effect.sheet).setVisible(false);
  }

  get active() {
    return this.t >= 0;
  }

  start(level: number, reach: number, angle: number) {
    this.t = 0;
    this.level = level;
    this.effect = whipEffect(level);
    this.reach = reach;
    this.angle = angle;
    this.cracked = false;
    const n = Math.ceil(reach / GAP);
    while (this.parts.length < n) this.parts.push(this.piece());
  }

  /** (x, y): mão do jogador; `depth`: na frente do jogador */
  update(delta: number, x: number, y: number, depth: number) {
    if (this.t < 0) return;
    this.t += delta / LASH_MS;
    if (this.t >= 1) return this.stop();
    const p = this.t;
    // Sai rápido, estica, volta mais devagar; no caminho de ida a curva sobe (o braço joga por cima)
    const ext = p < PEAK ? 1 - (1 - p / PEAK) ** 3 : 1 - ((p - PEAK) / (1 - PEAK)) ** 2;
    const len = Math.max(8, this.reach * ext);
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    const side = cos >= 0 ? 1 : -1; // "para cima" da curva, olhando para a esquerda ou para a direita
    for (let i = 0; i <= POINTS; i++) {
      const s = i / POINTS;
      const curl = (p < PEAK ? -1 : 0.5) * Math.sin(Math.PI * s) * (1 - ext) * this.reach * 0.3;
      const wave = Math.sin(s * 7 - p * 22) * 2.5 * s * ext;
      const u = s * len;
      const v = (curl + wave) * side;
      this.pts[i][0] = x + cos * u - sin * v;
      this.pts[i][1] = y + sin * u + cos * v;
    }
    // Vértebras ao longo da curva: grossas perto da mão, finas perto da ponta
    const total = this.length();
    const shown = Math.max(1, Math.floor((total - 8) / GAP));
    this.parts.forEach((part, i) => {
      if (i >= shown) return part.setVisible(false);
      const s = i / shown;
      this.place(part, this.along(i * GAP), s < 0.35 ? 0 : s < 0.7 ? 1 : 2, depth);
    });
    const end = this.along(Math.max(0, total - 8));
    this.place(this.tip, end, TIP, depth);
    const [tx, ty, ta] = end;
    const ahead = (d: number): [number, number] => [tx + Math.cos(ta) * d, ty + Math.sin(ta) * d];
    const fx = fxOf(this.scene);
    // Brilho na ponta (Mk II e III) e estalo quando estica
    if (this.level) this.glow.setPosition(...ahead(8)).setScale(this.level === 2 ? 0.55 : 0.35).setAlpha(this.level === 2 ? 0.5 : 0.35).setVisible(true);
    if (!this.cracked && p >= PEAK) {
      this.cracked = true;
      const [cx, cy] = ahead(15);
      fx?.play(this.level === 2 ? 'bighit-tide' : 'hit-tide', cx, cy);
      fx?.sparks(cx, cy, 'tide', 5 + this.level * 4, { angle: ta, spread: 1.3, speed: [60, 220], life: [120, 320] });
      lightingOf(this.scene)?.flash(cx, cy, 40 + this.level * 20, 120, heatColor('tide'));
    }
    // Mk III: faíscas soltas ao longo do chicote
    if (this.level === 2 && Math.random() < 0.6) {
      const [sx, sy] = this.along(Math.random() * total);
      fx?.pixels.mote({ kind: 'mote', heat: 'tide', x: sx, y: sy - 3, vx: 0, vy: -24, life: 320 });
    }
  }

  private place(part: Phaser.GameObjects.Image, [x, y, angle]: [number, number, number], frame: number, depth: number) {
    const [aim, mirrored] = aimed(angle);
    showEffect(part, this.effect, aim, frame);
    part.setPosition(Math.round(x), Math.round(y)).setFlipX(mirrored).setDepth(depth).setVisible(true);
  }

  stop() {
    this.t = -1;
    for (const p of this.parts) p.setVisible(false);
    this.tip.setVisible(false);
    this.glow.setVisible(false);
  }

  destroy() {
    for (const p of this.parts) p.destroy();
    this.tip.destroy();
    this.glow.destroy();
  }

  private length() {
    let l = 0;
    for (let i = 1; i <= POINTS; i++) l += Math.hypot(this.pts[i][0] - this.pts[i - 1][0], this.pts[i][1] - this.pts[i - 1][1]);
    return l;
  }

  /** Ponto e ângulo a uma distância `d` ao longo da curva */
  private along(d: number): [number, number, number] {
    for (let i = 1; i <= POINTS; i++) {
      const [ax, ay] = this.pts[i - 1];
      const [bx, by] = this.pts[i];
      const l = Math.hypot(bx - ax, by - ay);
      if (d <= l && l > 0) {
        const t = d / l;
        return [ax + (bx - ax) * t, ay + (by - ay) * t, Math.atan2(by - ay, bx - ax)];
      }
      d -= l;
    }
    const [ax, ay] = this.pts[POINTS - 1];
    const [bx, by] = this.pts[POINTS];
    return [bx, by, Math.atan2(by - ay, bx - ax)];
  }
}
