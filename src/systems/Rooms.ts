import Phaser from 'phaser';
import { setTileAct, TILE, tilesetImage } from '../data/tiles';
import { actOf } from '../data/rooms';
import type { SignDef } from './Signs';

const FADE_MS = 150;

export interface RoomTarget {
  room: string;
  spawn: string;
}

export interface Door extends RoomTarget {
  zone: Phaser.GameObjects.Zone;
}

/** Retângulo em px do mundo */
export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Mecânicas de nível vindas do Tiled (posições em px; pontos com os pés no fundo da célula) */
export interface LevelObjects {
  torches: { x: number; y: number }[];
  keys: { color: string; x: number; y: number }[];
  /** boss: papel na luta com o chefe ('entry' ou 'exit') */
  gates: (Area & { id: string; key: string; boss: string })[];
  levers: { target: string; x: number; y: number }[];
  runes: { target: string; x: number; y: number }[];
  jumppads: (Area & { vx: number; vy: number })[];
  hazards: (Area & { kind: string })[];
  exits: (Area & { to: string })[];
  /** Arena do chefe: entrar nela começa a luta */
  bossArenas: Area[];
  /** Áreas secretas (contam na tela de fim de fase) */
  secrets: Area[];
  /** Paredes falsas: parecem sólidas, mas se atravessam (entradas de segredos) */
  fakeWalls: Area[];
  /** Cargas de pólvora encravadas nas paredes rachadas: acertadas, derrubam a parede inteira */
  charges: Area[];
  /** Armas da campanha (dão a arma e munição) */
  weapons: { id: string; x: number; y: number }[];
  /** Comandos ensinados no lugar em que são precisos */
  signs: SignDef[];
  /** Ato 2: paredes de coral (a investida quebra), água e correntes (px/s) */
  corals: Area[];
  waters: WaterArea[];
  /** Gatilhos: entrar no retângulo aciona `target` (maré) */
  triggers: (Area & { target: string })[];
  /** Respiradouros: colunas de bolhas que enchem o fôlego */
  vents: { x: number; y: number }[];
  /** `until`: id da água cuja comporta faz a corrente parar ('' = nunca para) */
  currents: (Area & { vx: number; vy: number; until: string })[];
}

/**
 * Água: `y` = superfície no começo, fundo em y + h. Com `id`, a superfície pode ir para `to` (px): por
 * alavanca/runa (comporta) ou, com `rise` (px/s), subindo depois de um gatilho (maré).
 */
export interface WaterArea extends Area {
  id: string;
  to: number;
  rise: number;
}

export interface Room {
  map: Phaser.Tilemaps.Tilemap;
  ground: Phaser.Tilemaps.TilemapLayer;
  spawns: Map<string, Phaser.Math.Vector2>;
  doors: Door[];
  enemies: { kind: string; x: number; y: number }[];
  powerups: { id: string; x: number; y: number }[];
  /** Checkpoints: posição e o spawn onde o jogador volta */
  saves: { x: number; y: number; spawn: string }[];
  /** Itens da arena (id em src/data/items.ts) */
  items: { id: string; x: number; y: number }[];
  level: LevelObjects;
}

type TiledProps = { name: string; value: unknown }[] | undefined;

function prop(obj: Phaser.Types.Tilemaps.TiledObject, name: string) {
  return String((obj.properties as TiledProps)?.find((p) => p.name === name)?.value ?? '');
}
const numProp = (obj: Phaser.Types.Tilemaps.TiledObject, name: string) => Number(prop(obj, name)) || 0;

/**
 * Monta uma sala do Tiled: camadas, colisão, spawns, portas e mecânicas de nível. Com `painted`, a fase tem cenário
 * desenhado (systems/Backdrop.ts): os tiles ficam só para a colisão.
 */
export function buildRoom(scene: Phaser.Scene, key: string, painted = false): Room {
  const map = scene.make.tilemap({ key });
  setTileAct(actOf(key));
  const tileset = map.addTilesetImage('tileset', tilesetImage())!;
  // Camadas atrás de tudo (as manchas de sangue ficam entre o chão e os personagens: Decals.DECAL_DEPTH)
  map.createLayer('background', tileset)?.setDepth(-30).setVisible(!painted);
  if (map.getLayer('decor')) map.createLayer('decor', tileset)?.setDepth(-20).setVisible(!painted);
  const ground = (map.createLayer('ground', tileset) as Phaser.Tilemaps.TilemapLayer).setDepth(-10).setVisible(!painted);
  // Espinhos não seguram o corpo (machucam); vigas só seguram por cima (sobe-se por baixo)
  ground.setCollisionByExclusion([-1, TILE.SPIKES]);
  ground.forEachTile((t) => {
    if (t.index === TILE.BEAM) t.setCollision(false, false, true, false);
  });

  const spawns = new Map<string, Phaser.Math.Vector2>();
  const doors: Door[] = [];
  const enemies: Room['enemies'] = [];
  const powerups: Room['powerups'] = [];
  const saves: Room['saves'] = [];
  const items: Room['items'] = [];
  const level: LevelObjects = { torches: [], keys: [], gates: [], levers: [], runes: [], jumppads: [], hazards: [], exits: [], bossArenas: [], secrets: [], fakeWalls: [], charges: [], weapons: [], signs: [], corals: [], waters: [], currents: [], triggers: [], vents: [] };

  for (const obj of map.getObjectLayer('objects')?.objects ?? []) {
    const x = obj.x ?? 0;
    const y = obj.y ?? 0;
    const area = { x, y, w: obj.width ?? 0, h: obj.height ?? 0 };
    switch (obj.type) {
      case 'spawn':
        spawns.set(obj.name, new Phaser.Math.Vector2(x, y));
        break;
      case 'door': {
        const zone = scene.add.zone(x + area.w / 2, y + area.h / 2, area.w, area.h);
        scene.physics.add.existing(zone, true);
        doors.push({ zone, room: prop(obj, 'to'), spawn: prop(obj, 'spawn') });
        break;
      }
      case 'enemy':
        enemies.push({ kind: prop(obj, 'kind'), x, y });
        break;
      case 'powerup':
        powerups.push({ id: prop(obj, 'id'), x, y });
        break;
      case 'item':
        items.push({ id: prop(obj, 'id'), x, y });
        break;
      case 'save':
        saves.push({ x, y, spawn: prop(obj, 'spawn') || 'save' });
        break;
      case 'torch':
        level.torches.push({ x, y });
        break;
      case 'key':
        level.keys.push({ color: prop(obj, 'color'), x, y });
        break;
      case 'gate':
        level.gates.push({ ...area, id: prop(obj, 'id'), key: prop(obj, 'key'), boss: prop(obj, 'boss') });
        break;
      case 'lever':
        level.levers.push({ target: prop(obj, 'target'), x, y });
        break;
      case 'rune':
        level.runes.push({ target: prop(obj, 'target'), x, y });
        break;
      case 'jumppad':
        level.jumppads.push({ ...area, vx: numProp(obj, 'vx'), vy: numProp(obj, 'vy') });
        break;
      case 'hazard':
        level.hazards.push({ ...area, kind: prop(obj, 'kind') });
        break;
      case 'exit':
        level.exits.push({ ...area, to: prop(obj, 'to') });
        break;
      case 'secret':
        level.secrets.push(area);
        break;
      case 'coral':
        level.corals.push(area);
        break;
      case 'water':
        level.waters.push({ ...area, id: prop(obj, 'id'), to: numProp(obj, 'to'), rise: numProp(obj, 'rise') });
        break;
      case 'trigger':
        level.triggers.push({ ...area, target: prop(obj, 'target') });
        break;
      case 'vent':
        level.vents.push({ x, y });
        break;
      case 'current':
        level.currents.push({ ...area, vx: numProp(obj, 'vx'), vy: numProp(obj, 'vy'), until: prop(obj, 'until') });
        break;
      case 'fakewall':
        level.fakeWalls.push(area);
        break;
      case 'charge':
        level.charges.push(area);
        break;
      case 'boss':
        level.bossArenas.push(area);
        break;
      case 'sign':
        level.signs.push({ deed: obj.name, keys: prop(obj, 'keys'), verb: prop(obj, 'verb'), more: prop(obj, 'more'), here: !!prop(obj, 'here'), x, y: y - map.tileHeight / 2 });
        break;
      case 'weapon':
        level.weapons.push({ id: prop(obj, 'id'), x, y });
        break;
    }
  }

  return { map, ground, spawns, doors, enemies, powerups, saves, items, level };
}

/** Escurece a tela e reinicia a cena do jogo na sala de destino. */
export function goToRoom(scene: Phaser.Scene, target: RoomTarget) {
  const cam = scene.cameras.main;
  cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => scene.scene.restart(target));
  cam.fadeOut(FADE_MS, 0, 0, 0);
}

export function fadeInRoom(scene: Phaser.Scene) {
  scene.cameras.main.fadeIn(FADE_MS, 0, 0, 0);
}
