import Phaser from 'phaser';
import { ARM_SEG, SHOULDER_TO_GRIP, weaponHold, weaponTexture } from '../art/sprites';
import type { WeaponId } from '../data/weapons';

/** Tom do braço de longe (fica atrás do corpo, na sombra) */
const FAR_TINT = 0xa8a8b0;

/**
 * Braços e arma de um personagem. A coronha/cabo fica junto ao ombro e a arma gira com a mira;
 * cada braço (braço + antebraço) é resolvido por cinemática inversa: a mão de perto vai ao cabo e
 * a de longe à telha (pistola: as duas no cabo). O braço de longe fica atrás do corpo; o de perto, por
 * cima da arma. `scale` serve para usar o mesmo rig nas telas de menu (espaço de UI).
 */
export class ArmRig {
  private farUpper: Phaser.GameObjects.Image;
  private farFore: Phaser.GameObjects.Image;
  private gun: Phaser.GameObjects.Image;
  private nearUpper: Phaser.GameObjects.Image;
  private nearFore: Phaser.GameObjects.Image;
  /** Textura em uso (muda com a arma, o nível e o ato: no treino, T troca o ato com a mesma arma na mão) */
  private texture: string | null = null;
  private weapon: WeaponId | null = null;

  constructor(
    private scene: Phaser.Scene,
    sheet: string,
    private scale = 1,
  ) {
    const seg = (part: 'upper' | 'fore') =>
      scene.add.image(0, 0, `${sheet}-arm-${part}`).setOrigin(ARM_SEG.ox / ARM_SEG.w, ARM_SEG.oy / ARM_SEG.h).setScale(scale);
    this.farUpper = seg('upper').setTint(FAR_TINT);
    this.farFore = seg('fore').setTint(FAR_TINT);
    this.gun = scene.add.image(0, 0, weaponTexture('pistol')).setScale(scale);
    this.nearUpper = seg('upper');
    this.nearFore = seg('fore');
  }

  /** Troca a folha dos braços (armadura nova) */
  setSheet(sheet: string) {
    for (const part of [this.farUpper, this.nearUpper]) part.setTexture(`${sheet}-arm-upper`);
    for (const part of [this.farFore, this.nearFore]) part.setTexture(`${sheet}-arm-fore`);
  }

  private get parts() {
    return [this.farUpper, this.farFore, this.gun, this.nearUpper, this.nearFore];
  }

  /** Coloca o rig em volta da profundidade do corpo: braço de longe atrás, arma e braço de perto na frente */
  setDepth(body: number) {
    this.farUpper.setDepth(body - 0.2);
    this.farFore.setDepth(body - 0.1);
    this.gun.setDepth(body + 0.1);
    this.nearUpper.setDepth(body + 0.2);
    this.nearFore.setDepth(body + 0.3);
    return this;
  }

  /** `level`: nível de upgrade (muda só o desenho; o cabo fica no mesmo lugar) */
  setWeapon(id: WeaponId, level = 0) {
    const texture = weaponTexture(id, level);
    if (this.texture === texture) return;
    this.texture = texture;
    this.weapon = id;
    const hold = weaponHold(this.scene, id);
    this.gun.setTexture(texture).setOrigin(hold.pivot[0] / hold.width, hold.pivot[1] / hold.height);
  }

  setVisible(v: boolean) {
    for (const p of this.parts) p.setVisible(v);
  }

  /**
   * Posiciona tudo. (x, shoulderY): centro do corpo na altura do ombro; facing: 1 direita, -1 esquerda;
   * aim: ângulo da mira em radianos.
   */
  update(x: number, shoulderY: number, facing: 1 | -1, aim: number, alpha = 1) {
    if (!this.weapon) return;
    const s = this.scale;
    const f = facing;
    const cos = Math.cos(aim);
    const sin = Math.sin(aim);
    /** Ponto local da arma (x ao longo do cano, y "para baixo" do lado certo) → mundo */
    const along = (ox: number, oy: number, lx: number, ly: number): [number, number] => [
      ox + (cos * lx - sin * ly * f) * s,
      oy + (sin * lx + cos * ly * f) * s,
    ];
    const near: [number, number] = [x + f * 1.5 * s, shoulderY + 0.5 * s];
    const far: [number, number] = [x - f * 1 * s, shoulderY - 0.5 * s];
    const grip = along(near[0], near[1], SHOULDER_TO_GRIP[0], SHOULDER_TO_GRIP[1]);
    const hold = weaponHold(this.scene, this.weapon);
    const forend = along(grip[0], grip[1], hold.forend[0] - hold.pivot[0], hold.forend[1] - hold.pivot[1]);

    this.gun.setPosition(grip[0], grip[1]).setRotation(aim).setFlipY(f < 0).setAlpha(alpha);
    this.limb(this.farUpper, this.farFore, far, forend, f, alpha);
    this.limb(this.nearUpper, this.nearFore, near, grip, f, alpha);
  }

  /** Braço + antebraço do ombro até a mão, cotovelo pela lei dos cossenos (o mais baixo dos dois) */
  private limb(upper: Phaser.GameObjects.Image, fore: Phaser.GameObjects.Image, sh: [number, number], hand: [number, number], f: number, alpha: number) {
    const L = ARM_SEG.len * this.scale;
    const dx = hand[0] - sh[0];
    const dy = hand[1] - sh[1];
    const d = Phaser.Math.Clamp(Math.hypot(dx, dy), 0.5, 2 * L - 0.01);
    const base = Math.atan2(dy, dx);
    const a = Math.acos(d / (2 * L));
    const e1: [number, number] = [sh[0] + Math.cos(base + a) * L, sh[1] + Math.sin(base + a) * L];
    const e2: [number, number] = [sh[0] + Math.cos(base - a) * L, sh[1] + Math.sin(base - a) * L];
    const elbow = e1[1] >= e2[1] ? e1 : e2;
    const r1 = Math.atan2(elbow[1] - sh[1], elbow[0] - sh[0]);
    const r2 = Math.atan2(hand[1] - elbow[1], hand[0] - elbow[0]);
    upper.setPosition(sh[0], sh[1]).setRotation(r1).setFlipY(f < 0).setAlpha(alpha);
    fore.setPosition(elbow[0], elbow[1]).setRotation(r2).setFlipY(f < 0).setAlpha(alpha);
  }

  destroy() {
    for (const p of this.parts) p.destroy();
  }
}
