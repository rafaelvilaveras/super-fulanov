import type Phaser from 'phaser';
import { loadScene, sceneData } from '../art/scenes';
import type { Combat } from '../combat/Combat';
import { TILE } from '../data/tiles';
import { Ambience } from './Ambience';
import { Backdrop } from './Backdrop';
import { Clutter, type ClutterOptions } from './Clutter';
import type { Fx } from './Fx';
import { Leaves } from './Leaves';
import { Lighting, type Lights } from './Lighting';
import { PixelLight } from './PixelLight';
import { buildRoom, type Room } from './Rooms';
import { Swings } from './Swings';
import { loadingBar } from './View';
import { Weather } from './Weather';

/** Quanto o cenário pode demorar a carregar antes de aparecer a barra */
const LOADING_BAR_MS = 300;
/** Tiles que barram a luz (viga e grade deixam passar) */
const STONE: number[] = [TILE.SOLID, TILE.TOP, TILE.CRACKED];

/** No `preload` da cena: as imagens do cenário do mapa */
export function loadPlace(scene: Phaser.Scene, key: string) {
  loadScene(scene, key);
  if (scene.load.list.size) loadingBar(scene, LOADING_BAR_MS);
}

/**
 * O lugar onde se joga, montado do mesmo jeito na campanha, nas arenas e no treino: a sala do mapa, com o cenário desenhado
 * e a luz por pixel; nos mapas sem cenário, os tiles e a luz simples. `darkness` = o quanto a luz simples escurece.
 */
export class Place {
  readonly room: Room;
  readonly backdrop: Backdrop | null;
  readonly pixelLight: PixelLight | null;
  readonly lighting: Lights;
  private swings: Swings | null = null;

  constructor(
    private scene: Phaser.Scene,
    private key: string,
    darkness: number,
  ) {
    const scenery = sceneData(scene, key);
    this.room = buildRoom(scene, key, !!scenery);
    const { map, ground } = this.room;
    // Antes de tudo que acende luz ou recebe luz (tochas, itens, personagens)
    const backdrop = (this.backdrop = scenery ? new Backdrop(scene, key, scenery) : null);
    // O que faz sombra: a rocha (túmulos não) e os segredos ainda tapados
    const solid = (x: number, y: number) => {
      const cell = `${x},${y}`;
      return !!backdrop?.veiled(cell) || (STONE.includes(ground.getTileAt(x, y)?.index ?? 0) && !scenery?.open.includes(cell));
    };
    const world = { tilesW: map.width, tilesH: map.height, tile: map.tileWidth, solid };
    this.pixelLight = backdrop && new PixelLight(scene, backdrop, world, darkness);
    this.lighting = this.pixelLight ?? new Lighting(scene, darkness);
  }

  /** Sinos, lustres e outros grandes, nos lugares com cenário: também na tela de quem só assiste à partida do host */
  swing(fx: Fx) {
    const { backdrop, pixelLight } = this;
    return (this.swings = backdrop && new Swings(this.scene, this.key, backdrop.data, backdrop, pixelLight!, fx));
  }

  /** Os objetos do cenário diante dos golpes do `combat`: os que quebram e os que balançam (`swing` vem antes) */
  clutter(fx: Fx, combat: Combat, opts?: ClutterOptions) {
    const { backdrop, pixelLight, swings } = this;
    return (combat.clutter = swings && new Clutter(this.scene, this.key, backdrop!.data.objects, swings, backdrop!, pixelLight!, combat, fx, opts));
  }

  /** O que o vento traz, nos lugares ao ar livre: chuva e raios, ou folhas */
  sky(fx: Fx) {
    const { scene, backdrop, pixelLight, room } = this;
    if (!backdrop) return;
    const { look, open } = backdrop.data;
    if (look.weather) new Weather(scene, fx, look.weather, room.ground, open, () => pixelLight?.pools ?? []);
    if (look.leaves) new Leaves(scene, fx, look.leaves);
  }

  /** O ar do lugar, ouvido de onde `ear` está; as tochas e as quedas d'água do cenário soam no lugar delas */
  air(ear: () => { x: number; y: number }) {
    const { scene, key, room, backdrop } = this;
    const flames = backdrop?.data.flames.filter(([, , kind]) => kind === 1).map(([x, y]) => ({ x, y }));
    return new Ambience(scene, key, room, ear, { flames, falls: backdrop?.cascades });
  }
}
