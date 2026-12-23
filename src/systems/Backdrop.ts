import Phaser from 'phaser';
import { sceneTexture, type SceneData } from '../art/scenes';

/** Profundidades: paisagem, arcos ao longe e o cenário (atrás das manchas de sangue e dos personagens) */
const FAR_DEPTH = -40;
const SCENE_DEPTH = -30;
const FLAME_DEPTH = -29;
/** Silhuetas do primeiro plano: na frente dos personagens, embaixo da luz */
const FRONT_DEPTH = 28;
/** Quanto cada camada anda em relação à câmera */
const FAR_SPEED = 0.25;
const MID_SPEED = 0.5;
const FRONT_SPEED = 1.3;
/** Rocha que tapa um segredo: por cima dos personagens */
const VEIL_DEPTH = 16;
const VEIL_FADE_MS = 700;

/** Chama animada: de vela ou de tocha, com o pé em (x, y) */
export function addFlame(scene: Phaser.Scene, x: number, y: number, kind: 'candle' | 'flame') {
  const flame = scene.add.sprite(x, y, kind).setOrigin(0.5, 1);
  return flame.play({ key: `${kind}-burn`, startFrame: Phaser.Math.Between(0, 5) });
}

/** Pedaço do cenário com normais: textura de cor na tela e a de normais, que entra no mapa da vista */
interface Slab {
  image: Phaser.GameObjects.Image;
  normals: string;
}

/**
 * Cenário desenhado da fase (art/scenes.ts): paisagem em duas distâncias, a fase em pedaços, chamas, a rocha que tapa
 * os segredos e as silhuetas da frente. Quem acompanha a câmera é posicionado em px inteiros a cada quadro.
 */
export class Backdrop {
  private far: Phaser.GameObjects.Image;
  private mid: Phaser.GameObjects.Image;
  private slabs: Slab[];
  private veils = new Map<string, Slab>();
  private front: { image: Phaser.GameObjects.Image; normals: Phaser.GameObjects.Image; x: number; y: number; top: boolean }[];
  /** Chamas: brilham sozinhas no mapa de normais */
  readonly flames: Phaser.GameObjects.Sprite[];

  constructor(
    private scene: Phaser.Scene,
    room: string,
    readonly data: SceneData,
  ) {
    const tex = (name: string) => sceneTexture(room, name);
    const add = (x: number, y: number, name: string, depth: number) => scene.add.image(x, y, tex(name)).setOrigin(0).setDepth(depth);
    this.far = add(0, 0, 'far', FAR_DEPTH);
    this.mid = add(0, 0, 'mid', FAR_DEPTH + 1);
    this.slabs = data.chunks.map(([x, y], i) => ({ image: add(x, y, `c${i}`, SCENE_DEPTH), normals: tex(`n${i}`) }));
    data.veils.forEach((v, i) => this.veils.set(v.at, { image: add(v.x, v.y, `v${i}`, VEIL_DEPTH), normals: tex(`vn${i}`) }));
    this.flames = data.flames.map(([x, y, kind, group]) =>
      addFlame(scene, x, y, kind ? 'flame' : 'candle').setDepth(FLAME_DEPTH).setVisible(!group),
    );
    for (const [name, { box }] of Object.entries(data.frontFrames))
      for (const key of ['front', 'front-n']) if (!scene.textures.get(tex(key)).has(name)) scene.textures.get(tex(key)).add(name, 0, ...box);
    this.front = data.front.map(([name, x, y]) => {
      const top = data.frontFrames[name].edge === 'top';
      const image = scene.add
        .image(0, 0, tex('front'), name)
        .setOrigin(0.5, top ? 0 : 1)
        .setDepth(FRONT_DEPTH);
      const normals = new Phaser.GameObjects.Image(scene, 0, 0, tex('front-n'), name).setOrigin(0.5, top ? 0 : 1);
      return { image, normals, x, y, top };
    });
  }

  /** O segredo em "x,y" ainda está tapado? */
  veiled(at: string) {
    return this.veils.has(at);
  }

  /** Segredo achado: a rocha some aos poucos (ou de uma vez, se já tinha sido achado antes) */
  unveil(at: string, instant = false) {
    const veil = this.veils.get(at);
    if (!veil) return;
    this.veils.delete(at);
    if (instant) veil.image.destroy();
    else this.scene.tweens.add({ targets: veil.image, alpha: 0, duration: VEIL_FADE_MS, ease: 'Sine.out', onComplete: () => veil.image.destroy() });
  }

  /** Acende as chamas de um grupo (SceneData.flames) */
  kindle(group: string) {
    this.data.flames.forEach((f, i) => f[3] === group && this.flames[i].setVisible(true));
  }

  /** Acompanha a câmera: (x, y) = canto da vista em px inteiros */
  place(x: number, y: number, w: number, h: number) {
    this.far.setPosition(x - Math.floor(x * FAR_SPEED), y - Math.floor(y * FAR_SPEED));
    this.mid.setPosition(x - Math.floor(x * MID_SPEED), y - Math.floor(y * MID_SPEED));
    for (const f of this.front) {
      const sx = Math.round(w / 2 + (f.x - x - w / 2) * FRONT_SPEED);
      // Preso à borda da tela; quando a câmera sobe ou desce, desliza para fora
      const dy = Math.round((f.y - y) * (FRONT_SPEED - 1));
      const away = Math.max(0, f.top ? -dy : dy);
      const visible = away < 60 && sx > -140 && sx < w + 140;
      f.image.setVisible(visible).setPosition(x + sx, y + (f.top ? -26 - away : h + 14 + away));
    }
  }

  /** Desenha as normais do cenário no mapa da vista (o canto do mapa fica em (x, y)) */
  stampNormals(map: Phaser.Textures.DynamicTexture, x: number, y: number, w: number, h: number) {
    for (const { image, normals } of [...this.slabs, ...this.veils.values()]) {
      if (image.x > x + w || image.y > y + h || image.x + image.width < x || image.y + image.height < y) continue;
      map.stamp(normals, undefined, image.x - x, image.y - y, { originX: 0, originY: 0 });
    }
  }

  /** Silhuetas por cima de tudo, também no mapa de normais */
  stampFront(map: Phaser.Textures.DynamicTexture, x: number, y: number) {
    for (const f of this.front) if (f.image.visible) map.draw(f.normals.setPosition(f.image.x - x, f.image.y - y));
  }
}
