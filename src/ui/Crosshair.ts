import Phaser from 'phaser';
import { INK, piece } from './type';

/** Quanto a arma em mãos espalha os tiros (graus); no registry: `{ spread(): number }` ou null */
export const HUD_AIM = 'hudAim';
/** Evento global: o jogador atirou */
export const SHOT = 'aim-shot';
/** Evento global: o tiro do jogador acertou alguém: `{ died?: boolean; head?: boolean }` */
export const HIT_MARK = 'aim-hit';

export interface Aim {
  spread(): number;
}
export interface HitMark {
  died?: boolean;
  head?: boolean;
}

/** Folga (no espaço das telas) do ponto do meio até cada traço: parada, por grau de espalhamento e no coice */
const GAP = { base: 3, perDegree: 0.62, kick: 3.4 } as const;
const MARK_MS = { hit: 170, died: 340 } as const;

/** A mira, no lugar do cursor: abre com o coice e o espalhamento da arma e marca os acertos */
export class Crosshair {
  private box: Phaser.GameObjects.Container;
  private lines: Phaser.GameObjects.Image[];
  private marks: Phaser.GameObjects.Image[];
  private kick = 0;
  private open: number = GAP.base;
  private mark = { left: 0, ms: 1, died: false };

  constructor(private scene: Phaser.Scene) {
    this.lines = [0, 90, 180, 270].map((a) => piece(scene, 0, 0, 'mira-traco').setAngle(a));
    this.marks = [0, 90, 180, 270].map((a) => piece(scene, 0, 0, 'mira-acerto').setAngle(a));
    this.box = scene.add.container(0, 0, [...this.lines, ...this.marks, piece(scene, 0, 0, 'mira-ponto')]).setVisible(false);
    const { events } = scene.game;
    const onShot = () => (this.kick = 1);
    const onHit = ({ died = false, head = false }: HitMark) => {
      this.mark = { left: died ? MARK_MS.died : MARK_MS.hit, ms: died ? MARK_MS.died : MARK_MS.hit, died };
      for (const m of this.marks) m.setTint(died ? 0xff4a40 : head ? INK.gold : 0xffffff);
    };
    events.on(SHOT, onShot).on(HIT_MARK, onHit);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => events.off(SHOT, onShot).off(HIT_MARK, onHit));
  }

  update(delta: number, on: boolean) {
    const { scene, box } = this;
    const p = scene.input.activePointer;
    // Antes de o mouse se mexer não se sabe onde ele está
    on = on && p.moveTime > 0;
    box.setVisible(on);
    this.kick *= Math.exp(-delta / 75);
    this.mark.left = Math.max(0, this.mark.left - delta);
    if (!on) return;
    const { zoom } = scene.cameras.main;
    box.setPosition(p.x / zoom, p.y / zoom);
    const spread = (scene.registry.get(HUD_AIM) as Aim | null | undefined)?.spread() ?? 0;
    const want = GAP.base + spread * GAP.perDegree;
    this.open += (want - this.open) * (1 - Math.exp(-delta / 60));
    const gap = this.open + this.kick * GAP.kick;
    // O traço vem de pé e aponta para o meio; os outros três são ele, virado
    this.lines.forEach((line, i) => line.setPosition([0, 1, 0, -1][i] * gap, [-1, 0, 1, 0][i] * gap));
    const k = this.mark.left / this.mark.ms;
    const reach = (this.mark.died ? 6.5 : 5) + (1 - k) * 2;
    this.marks.forEach((m, i) => {
      const [sx, sy] = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ][i];
      m.setVisible(k > 0)
        .setPosition(sx * reach, sy * reach)
        .setAlpha(Math.min(1, k * 2.2));
    });
  }
}
