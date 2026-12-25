import Phaser from 'phaser';
import {
  BLADE_DIRS,
  bladeTip,
  dirAngle,
  dirIndex,
  farShoulderOf,
  gunFrame,
  limbFrame,
  REACH_DIRS,
  reachFrame,
  REACHES,
  shoulderOf,
} from '../../art/rig';
import { RAD, type Pivot, type Spot } from './trails';

/** Do ombro ao punho do braço da Abominação (scripts/art/cursed.mjs) */
const FIST = 24;

type Body = Phaser.GameObjects.Sprite;

/**
 * Quem luta com lâmina, em camadas: braço de longe → corpo → lâmina → braço de perto; o da Abominação passa para a frente
 * de tudo quando ataca. Ângulos em graus, com o corpo olhando para a direita (0 = para a frente, positivo = para baixo);
 * cada peça tem um desenho por ângulo (art/rig.ts), então nada gira na tela.
 */
export class BladeRig {
  /** Ângulo da lâmina e da mão que a segura; `stretch`: braço esticado; `out`: quanto a lâmina se afasta da mão (px) */
  blade = 60;
  hand = 50;
  stretch: 0 | 1 = 0;
  out = 0;
  /** O outro braço: ângulo, qual dos desenhos dele e se está na frente do corpo */
  limb = 84;
  shape = 0;
  fore = false;
  /** Tem lâmina na mão (falsa: nenhuma ainda, ou voando) */
  armed = true;
  /** Desenho da lâmina em mãos (vazio: nenhuma) */
  steel = '';
  private flesh = '';
  /** A carne vira bocarra por um instante, seja qual for a forma (vazio: não) */
  mouth = '';
  readonly back: Phaser.GameObjects.Image;
  readonly weapon: Phaser.GameObjects.Image;
  readonly near: Phaser.GameObjects.Image;
  readonly front: Phaser.GameObjects.Image;

  constructor(
    private scene: Phaser.Scene,
    private sheet: string,
  ) {
    const part = () => scene.add.image(0, 0, 'pixel').setVisible(false);
    [this.back, this.weapon, this.near, this.front] = [part(), part(), part(), part()];
  }

  private get parts() {
    return [this.back, this.weapon, this.near, this.front];
  }
  /** Personagem inteiro na ordem em que as camadas se cobrem (para a luz por pixel) */
  around<T>(...body: T[]): (T | Phaser.GameObjects.Image)[] {
    return [this.back, ...body, this.weapon, this.near, this.front];
  }

  /** Roupa (folha do corpo) */
  setSheet(sheet: string) {
    this.sheet = sheet;
  }
  /** Desenhos da lâmina e da forma do braço (weaponTexture); vazio: nenhuma */
  wield(steel: string, flesh: string) {
    this.steel = steel;
    this.flesh = flesh;
  }

  setVisible(on: boolean) {
    for (const p of this.parts) p.setVisible(on);
  }
  setAlpha(alpha: number) {
    for (const p of this.parts) p.setAlpha(alpha);
  }

  /** Põe cada peça no lugar, em volta do corpo no quadro de agora */
  follow(body: Body) {
    const { steel } = this;
    const flesh = this.mouth || this.flesh;
    const flip = body.flipX;
    const place = (image: Phaser.GameObjects.Image, on: boolean, atlas: string, frame: string, at: Spot, depth: number) => {
      image.setVisible(on && body.visible);
      if (on)
        image
          .setTexture(atlas, frame)
          .setPosition(at.x, at.y)
          .setScale(body.scaleX, body.scaleY)
          .setFlipX(flip)
          .setAlpha(body.alpha)
          .setDepth(body.depth + depth);
    };
    const far = this.farShoulder(body);
    const limb = dirIndex(this.limb, REACH_DIRS);
    if (flesh) {
      const frame = limbFrame(flesh, this.shape, limb);
      place(this.back, !this.fore, 'cursed', frame, far, -0.1);
      place(this.front, this.fore, 'cursed', frame, far, 0.3);
    } else {
      // Ainda sem a carne: o braço dele
      place(this.back, !this.fore, 'arms-duel', reachFrame(this.sheet, 0, limb), far, -0.1);
      place(this.front, this.fore, 'arms-duel', reachFrame(this.sheet, 0, limb), far, 0.3);
    }
    place(this.near, true, 'arms-duel', reachFrame(this.sheet, this.stretch, dirIndex(this.hand, REACH_DIRS)), this.shoulder(body), 0.2);
    const armed = this.armed && !!steel;
    place(this.weapon, armed, 'blades', armed ? gunFrame(steel, dirIndex(this.blade, BLADE_DIRS)) : '', this.grip(body), 0.1);
  }

  // ---------- pontos, no mundo ----------
  /** Um ponto a `r` px de `from` neste ângulo, na escala e no lado do corpo */
  private away(body: Body, from: Spot, deg: number, r: number): Spot {
    const side = body.flipX ? -1 : 1;
    return { x: from.x + Math.round(Math.cos(deg * RAD) * r) * side * body.scaleX, y: from.y + Math.round(Math.sin(deg * RAD) * r) * body.scaleY };
  }
  private joint(body: Body, [x, y]: readonly [number, number]): Spot {
    return { x: body.x + (body.flipX ? -x : x) * body.scaleX, y: body.y + y * body.scaleY };
  }
  shoulder(body: Body) {
    return this.joint(body, shoulderOf(this.scene, this.sheet, Number(body.frame.name)));
  }
  farShoulder(body: Body) {
    return this.joint(body, farShoulderOf(this.scene, this.sheet, Number(body.frame.name)));
  }
  /** O cabo da lâmina (na mão, ou à frente dela na estocada) */
  grip(body: Body) {
    const hand = this.palm(body);
    return this.out ? this.away(body, hand, this.blade, this.out) : hand;
  }
  /** A mão de perto */
  palm(body: Body) {
    return this.away(body, this.shoulder(body), dirAngle(dirIndex(this.hand, REACH_DIRS), REACH_DIRS), REACHES[this.stretch]);
  }
  tip(body: Body) {
    return this.away(body, this.grip(body), this.blade, this.length);
  }
  /** Punho do braço da Abominação */
  fist(body: Body) {
    return this.away(body, this.farShoulder(body), dirAngle(dirIndex(this.limb, REACH_DIRS), REACH_DIRS), FIST);
  }
  /** Do cabo à ponta da lâmina em mãos (px) */
  get length() {
    return this.steel ? bladeTip(this.scene, this.steel) : 0;
  }
  /** O ombro de perto, para os rastros */
  pivot(body: Body): Pivot {
    return () => ({ ...this.shoulder(body), side: body.flipX ? -1 : 1 });
  }
  farPivot(body: Body): Pivot {
    return () => ({ ...this.farShoulder(body), side: body.flipX ? -1 : 1 });
  }

  destroy() {
    for (const p of this.parts) p.destroy();
  }
}
