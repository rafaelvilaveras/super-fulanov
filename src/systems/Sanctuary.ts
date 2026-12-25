import type { Area } from './Rooms';

/**
 * Regra do usuário: o save é um lugar seguro. Em volta de cada ponto de salvar (e do começo da fase, onde o jogo grava ao
 * chegar), monstro não entra, não enxerga quem está dentro e o tiro dele se desfaz na borda. Os mapas também não podem pôr
 * inimigo por perto (scripts/maps/lib.mjs).
 */
const REACH = { side: 176, up: 144, down: 40 };

export class Sanctuary {
  readonly zones: Area[];

  constructor(saves: { x: number; y: number }[]) {
    this.zones = saves.map(({ x, y }) => ({ x: x - REACH.side, y: y - REACH.up, w: REACH.side * 2, h: REACH.up + REACH.down }));
  }

  contains(x: number, y: number) {
    return this.zones.some((z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h);
  }

  /** O lugar seguro que este corpo toca, contando mais `pad` px em volta */
  touching(b: { x: number; y: number; width: number; height: number }, pad = 0) {
    return this.zones.find((z) => b.x + b.width > z.x - pad && b.x < z.x + z.w + pad && b.y + b.height > z.y - pad && b.y < z.y + z.h + pad);
  }
}
