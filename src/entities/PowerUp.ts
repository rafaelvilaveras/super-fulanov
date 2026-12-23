import type Phaser from 'phaser';
import type { PowerUpDef } from '../data/powerups';
import { Floating } from './Floating';

/** Melhoria da campanha: habilidade, tanque de vida, armadura ou nível de arma. */
export class PowerUp extends Floating {
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    readonly id: string,
    readonly def: PowerUpDef,
  ) {
    super(scene, x, y, def.look, def.color);
    if (def.kind === 'armorUp') this.body.setSize(48, 48); // a roupa é estreita: área de coleta folgada
  }
}
