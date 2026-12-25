import Phaser from 'phaser';
import { angleIndex, armsOf, farFrame, gunFrame, gunOf, gunPoint, nearFrame, relativeAim, shoulderOf } from '../art/rig';
import { weaponTexture } from '../art/sprites';
import type { WeaponId } from '../data/weapons';

/** De mãos vazias, os braços pendem: o desenho deles com a mira a pino para baixo */
const HANGING = 18;
/** Coice: recuo da arma ao atirar (px) e em quanto tempo ela volta (ms) */
const KICK_PX = 2.4;
const KICK_MS = 90;

/**
 * Braços e arma de um personagem, em camadas em volta do corpo: braço de longe → corpo → arma → braço de perto.
 * Cada peça tem um desenho por ângulo de mira (art/rig.ts), preso no ombro do quadro atual do corpo: nada gira na
 * tela, então os pixels ficam sempre retos. Serve também nas telas de menu (segue a escala do corpo).
 */
export class ArmRig {
  private far: Phaser.GameObjects.Image;
  private gun: Phaser.GameObjects.Image;
  private near: Phaser.GameObjects.Image;
  /** Desenho da arma em mãos (muda com a arma, o nível, o ato e a skin) */
  private weapon = '';
  private kickedAt = -Infinity;

  constructor(
    private scene: Phaser.Scene,
    private sheet: string,
  ) {
    [this.far, this.gun, this.near] = [0, 1, 2].map(() => scene.add.image(0, 0, 'pixel').setVisible(false));
  }

  private get parts() {
    return [this.far, this.gun, this.near];
  }

  /** Personagem inteiro na ordem em que as camadas se cobrem (para a luz por pixel) */
  around<T>(body: T): (T | Phaser.GameObjects.Image)[] {
    return [this.far, body, this.gun, this.near];
  }

  /** Troca a roupa dos braços (a folha do corpo) */
  setSheet(sheet: string) {
    this.sheet = sheet;
    return this;
  }

  /** `level`: nível de upgrade (muda só o desenho) */
  setWeapon(id: WeaponId, level = 0) {
    return this.hold(weaponTexture(id, level));
  }
  /** A arma pelo nome do desenho (art/sprites.ts: weaponTexture); vazio = nenhuma */
  hold(weapon: string) {
    this.weapon = weapon;
    return this;
  }

  /** Camadas em volta da profundidade do corpo */
  setDepth(body: number) {
    this.far.setDepth(body - 0.1);
    this.gun.setDepth(body + 0.1);
    this.near.setDepth(body + 0.2);
    return this;
  }

  setVisible(v: boolean) {
    for (const p of this.parts) p.setVisible(v);
    return this;
  }

  /** Atirou: a arma dá um coice para trás e volta */
  kick() {
    this.kickedAt = this.scene.time.now;
  }

  /** Acompanha o corpo: ombro do quadro atual, lado, escala, transparência e a mira (radianos) */
  follow(body: Phaser.GameObjects.Sprite, aim: number) {
    const gun = gunOf(this.scene, this.weapon);
    const arms = armsOf(this.scene, this.sheet);
    if (!arms || (this.weapon && !gun)) return this.setVisible(false);
    const facing = body.flipX ? -1 : 1;
    const a = gun ? angleIndex(relativeAim(aim, facing)) : HANGING;
    this.far.setTexture(arms.atlas, farFrame(this.sheet, gun?.hold ?? 0, a));
    if (gun) this.gun.setTexture(gun.atlas, gunFrame(this.weapon, a));
    else this.gun.setVisible(false);
    this.near.setTexture(arms.atlas, nearFrame(this.sheet, a));
    const [x, y] = this.shoulder(body);
    // Passos inteiros: a arma recua junto com os pixels do corpo
    const back = KICK_PX * Math.max(0, 1 - (this.scene.time.now - this.kickedAt) / KICK_MS);
    const kx = -Math.round(Math.cos(aim) * back) * body.scaleX;
    const ky = -Math.round(Math.sin(aim) * back) * body.scaleY;
    for (const p of this.parts) p.setPosition(x + kx, y + ky).setScale(body.scaleX, body.scaleY).setFlipX(facing < 0).setAlpha(body.alpha);
    return this;
  }

  /** Boca do cano desenhada (clarão e começo do traçante), no mundo */
  tip(body: Phaser.GameObjects.Sprite, aim: number) {
    const facing = body.flipX ? -1 : 1;
    const [x, y] = this.shoulder(body);
    const [tx, ty] = gunPoint(angleIndex(relativeAim(aim, facing)), gunOf(this.scene, this.weapon)?.tip ?? [0, 0]);
    return { x: x + tx * facing * body.scaleX, y: y + ty * body.scaleY };
  }

  /** Ombro de perto no quadro atual do corpo, no mundo (a origem do corpo fica nos pés) */
  private shoulder(body: Phaser.GameObjects.Sprite): [number, number] {
    const [x, y] = shoulderOf(this.scene, this.sheet, Number(body.frame.name));
    return [body.x + (body.flipX ? -x : x) * body.scaleX, body.y + y * body.scaleY];
  }

  destroy() {
    for (const p of this.parts) p.destroy();
  }
}
