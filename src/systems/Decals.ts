import Phaser from 'phaser';
import { effectOf } from '../art/effects';
import { backdropOf } from './Backdrop';

/** Marcas ficam em texturas de 512×512, criadas sob demanda */
const CHUNK = 512;
/** Logo acima dos tiles do chão, abaixo de personagens e objetos */
export const DECAL_DEPTH = -5;

/** Marcas permanentes da fase (sangue, fuligem), carimbadas no cenário */
export class Decals {
  private chunks = new Map<string, Phaser.GameObjects.RenderTexture>();
  private dirty = new Set<Phaser.GameObjects.RenderTexture>();

  constructor(private scene: Phaser.Scene) {
    const { events } = scene;
    events.on(Phaser.Scenes.Events.POST_UPDATE, this.flush, this);
    events.once(Phaser.Scenes.Events.SHUTDOWN, () => events.off(Phaser.Scenes.Events.POST_UPDATE, this.flush, this));
  }

  /** Um dos desenhos de `key`, ao acaso, em quartos de volta (os pixels continuam quadrados) */
  stamp(key: string, x: number, y: number, tint = 0xffffff, alpha = 1, turn = Phaser.Math.Between(0, 3)) {
    const { sheet, size, variants, frames } = effectOf(key);
    const frame = `${key}/${Phaser.Math.Between(0, variants * frames - 1)}`;
    // Na emenda de dois pedaços, a marca sai nos dois
    const r = size / 2;
    for (let cy = Math.floor((y - r) / CHUNK); cy <= Math.floor((y + r) / CHUNK); cy++)
      for (let cx = Math.floor((x - r) / CHUNK); cx <= Math.floor((x + r) / CHUNK); cx++) {
        const rt = this.chunk(cx, cy);
        rt.stamp(sheet, frame, Math.round(x) - cx * CHUNK, Math.round(y) - cy * CHUNK, { tint, alpha, angle: turn * 90 });
        this.dirty.add(rt);
      }
  }

  private chunk(cx: number, cy: number) {
    const key = `${cx},${cy}`;
    let rt = this.chunks.get(key);
    if (!rt) {
      rt = this.scene.add.renderTexture(cx * CHUNK, cy * CHUNK, CHUNK, CHUNK).setOrigin(0).setDepth(DECAL_DEPTH);
      this.chunks.set(key, rt);
    }
    return rt;
  }

  private flush() {
    // No cenário desenhado, a marca só pega na pedra: nada fica solto no vão de uma janela aberta
    const backdrop = backdropOf(this.scene);
    for (const rt of this.dirty) {
      backdrop?.trim(rt, rt.x, rt.y, CHUNK, CHUNK);
      rt.render();
    }
    this.dirty.clear();
  }
}
