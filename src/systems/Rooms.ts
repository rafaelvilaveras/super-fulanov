import Phaser from 'phaser';

const FADE_MS = 150;

export interface RoomTarget {
  room: string;
  spawn: string;
}

export interface Door extends RoomTarget {
  zone: Phaser.GameObjects.Zone;
}

export interface Room {
  map: Phaser.Tilemaps.Tilemap;
  ground: Phaser.Tilemaps.TilemapLayer;
  spawns: Map<string, Phaser.Math.Vector2>;
  doors: Door[];
  enemies: { kind: string; x: number; y: number }[];
  powerups: { id: string; x: number; y: number }[];
  saves: Phaser.Math.Vector2[];
  /** Itens da arena (id em src/data/items.ts) */
  items: { id: string; x: number; y: number }[];
}

type TiledProps = { name: string; value: unknown }[] | undefined;

function prop(obj: Phaser.Types.Tilemaps.TiledObject, name: string) {
  return String((obj.properties as TiledProps)?.find((p) => p.name === name)?.value ?? '');
}

/** Monta uma sala do Tiled: camadas, colisão, spawns e portas. */
export function buildRoom(scene: Phaser.Scene, key: string): Room {
  const map = scene.make.tilemap({ key });
  const tileset = map.addTilesetImage('tileset', 'tileset')!;
  map.createLayer('background', tileset);
  const ground = map.createLayer('ground', tileset) as Phaser.Tilemaps.TilemapLayer;
  ground.setCollisionByExclusion([-1]);

  const spawns = new Map<string, Phaser.Math.Vector2>();
  const doors: Door[] = [];
  const enemies: Room['enemies'] = [];
  const powerups: Room['powerups'] = [];
  const saves: Room['saves'] = [];
  const items: Room['items'] = [];

  for (const obj of map.getObjectLayer('objects')?.objects ?? []) {
    const x = obj.x ?? 0;
    const y = obj.y ?? 0;
    if (obj.type === 'spawn') {
      spawns.set(obj.name, new Phaser.Math.Vector2(x, y));
    } else if (obj.type === 'door') {
      const w = obj.width ?? 0;
      const h = obj.height ?? 0;
      const zone = scene.add.zone(x + w / 2, y + h / 2, w, h);
      scene.physics.add.existing(zone, true);
      doors.push({ zone, room: prop(obj, 'to'), spawn: prop(obj, 'spawn') });
    } else if (obj.type === 'enemy') {
      enemies.push({ kind: prop(obj, 'kind'), x, y });
    } else if (obj.type === 'powerup') {
      powerups.push({ id: prop(obj, 'id'), x, y });
    } else if (obj.type === 'item') {
      items.push({ id: prop(obj, 'id'), x, y });
    } else if (obj.type === 'save') {
      saves.push(new Phaser.Math.Vector2(x, y));
    }
  }

  return { map, ground, spawns, doors, enemies, powerups, saves, items };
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
