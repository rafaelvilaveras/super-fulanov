import Phaser from 'phaser';
import { FIGHTER_ORIGIN } from '../art/sprites';
import { BLADES } from '../data/blades';
import { isBlade } from '../data/weapons';
import { ArmRig } from '../entities/ArmRig';
import { BladeRig } from '../entities/duel/BladeRig';
import { play } from '../systems/Audio';

/** Quadros da corrida e px andados em cada um; um pé toca o chão no 1º e o outro no 5º (art/anims.ts) */
const RUN = [2, 3, 4, 5, 6, 7, 8, 9];
const RUN_STEP = 11.2;
const FOOTFALL = 4;
const IDLE = [0, 1];
const IDLE_MS = 500;

export interface HeroLook {
  /** Folha do corpo (art/sprites.ts: armorKey...) e desenho da arma (weaponTexture) */
  sheet: string;
  weapon: string;
  /** Ato 2: a forma do braço (weaponTexture); aí `weapon` é a lâmina. Vazio: ainda não tem */
  arm?: string;
}

/** Braços e arma da figura, do jeito de cada ato */
function equip(scene: Phaser.Scene, { sheet, weapon, arm }: HeroLook) {
  if (arm === undefined) return new ArmRig(scene, sheet).hold(weapon).setVisible(true);
  const rig = new BladeRig(scene, sheet);
  rig.wield(weapon, arm);
  const id = weapon.split('-')[1] ?? '';
  if (isBlade(id)) [rig.blade, rig.hand] = BLADES[id].rest;
  return rig;
}

/**
 * O herói contra a luz, nas telas: corpo escurecido e um fio claro do lado de onde ela vem. Vai dentro de um recipiente em
 * px do mundo; (x, y) = os pés.
 */
export class BacklitHero {
  /** O fio de luz (deslocado) e o corpo, cada um com os braços e a arma dele */
  private figures: { body: Phaser.GameObjects.Sprite; rig: ArmRig | BladeRig; dx: number; dy: number }[];
  private walked = 0;
  private stood = 0;

  constructor(
    scene: Phaser.Scene,
    into: Phaser.GameObjects.Container,
    look: HeroLook,
    /** Cor do fio de luz, a que escurece o corpo e o lado da luz */
    { rim, shade, from = [-1, -1] }: { rim: number; shade: number; from?: [number, number] },
    private wet = false,
  ) {
    this.figures = [true, false].map((edge) => {
      const body = scene.add.sprite(0, 0, look.sheet, 0).setOrigin(...FIGHTER_ORIGIN);
      const rig = equip(scene, look);
      const layers = rig.around<Phaser.GameObjects.Sprite>(body);
      for (const part of layers) part.setTint(edge ? rim : shade).setTintMode(edge ? Phaser.TintModes.FILL : Phaser.TintModes.MULTIPLY);
      into.add(layers);
      return { body, rig, dx: edge ? from[0] : 0, dy: edge ? from[1] : 0 };
    });
  }

  /** Um quadro fixo do corpo (scripts/art/skeleton.mjs) */
  pose(frame: number) {
    for (const { body } of this.figures) body.setFrame(frame);
    return this;
  }

  /** Corre `speed` px/s no lugar (ou espera, parado); os passos soam */
  move(speed: number, delta: number) {
    if (speed < 20) {
      this.stood += delta;
      return this.pose(IDLE[Math.floor(this.stood / IDLE_MS) % IDLE.length]);
    }
    const before = Math.floor(this.walked / RUN_STEP);
    this.walked += (speed * delta) / 1000;
    const now = Math.floor(this.walked / RUN_STEP);
    if (Math.floor(now / FOOTFALL) !== Math.floor(before / FOOTFALL)) play(this.wet ? 'step.wet' : 'step.dry', null, { vol: 0.8 });
    return this.pose(RUN[now % RUN.length]);
  }

  /** Põe os pés em (x, y); `aim` = para onde a arma aponta (radianos) */
  place(x: number, y: number, aim = 0.12) {
    for (const { body, rig, dx, dy } of this.figures) {
      body.setPosition(Math.round(x) + dx, Math.round(y) + dy);
      rig.follow(body, aim);
    }
    return this;
  }
}
