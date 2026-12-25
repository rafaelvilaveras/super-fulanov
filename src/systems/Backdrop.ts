import Phaser from 'phaser';
import { FALL, sceneTexture, type SceneData } from '../art/scenes';
import { TILE_SIZE as TS } from '../config';
import { pulseRed } from '../entities/LevelProps';
import { blendMode } from './blend';
import { Cataract } from './Cataract';
import { CloudSea } from './CloudSea';
import { LivingWalls } from './LivingWalls';
import type { Area } from './Rooms';
import { submerged, type Pool } from './WaterLook';

/** Profundidades: paisagem, arcos ao longe, o fundo do mar e o cenário (atrás das manchas de sangue e dos personagens) */
export const FAR_DEPTH = -40;
const DEEP_DEPTH = -38;
const SCENE_DEPTH = -30;
/** Líquido que cai lá atrás (só aparece pelos vãos abertos do cenário) ou escorrendo na frente da parede */
const FALL_DEPTH = [-31, -29] as const;
const FLAME_DEPTH = -29;
/** Paredes que se quebram: por cima do vão que já está pintado no cenário */
const BLOCK_DEPTH = -28;
/** Quanto o desenho delas passa da borda do bloco (PATCH_MARGIN em scripts/art/scene/patches.mjs) */
const BLOCK_MARGIN = 5;
/** Pulso vermelho das fendas e do halo em volta da parede: opacidade no forte e no fraco */
const CRACK_PULSE = [1, 0.4] as const;
const HALO_PULSE = [0.3, 0.12] as const;
/** Raio da textura `glow`, e quanto o halo passa da parede (px) */
const GLOW_TEX_R = 64;
const HALO_SPILL = 44;
/** Silhuetas do primeiro plano: na frente dos personagens, embaixo da luz */
const FRONT_DEPTH = 28;
/** Quanto cada camada anda em relação à câmera */
export const FAR_SPEED = 0.25;
const MID_SPEED = 0.5;
const DEEP_SPEED = 0.3;
const FRONT_SPEED = 1.3;
/** Quanto a câmera pode se afastar do andar de uma silhueta, para o lado de dentro, antes de ela sair (px já com a velocidade) */
const FRONT_SLACK = 40;
/** Rocha que tapa um segredo: por cima dos personagens */
const VEIL_DEPTH = 16;
const VEIL_FADE_MS = 700;

/** Chama animada: de vela ou de tocha, com o pé em (x, y) */
export function addFlame(scene: Phaser.Scene, x: number, y: number, kind: 'candle' | 'flame') {
  const flame = scene.add.sprite(x, y, kind).setOrigin(0.5, 1);
  return flame.play({ key: `${kind}-burn`, startFrame: Phaser.Math.Between(0, 5) });
}

/** Pedaço do cenário com normais: a imagem na tela e a textura de normais (mesmo quadro), que entra no mapa da vista */
interface Slab {
  image: Phaser.GameObjects.Image;
  normals: string;
}
type Box = [x: number, y: number, w: number, h: number];
/** Líquido que cai de `top` até `base` (ou até a água, se ela subir): a área serve ao som; coberta, a altura é negativa */
interface Fall extends Area {
  base: number;
  pieces: Phaser.GameObjects.Sprite[];
  splash: Phaser.GameObjects.Sprite;
}

const byScene = new WeakMap<Phaser.Scene, Backdrop>();
/** Cenário desenhado da cena (se a fase tiver) */
export const backdropOf = (scene: Phaser.Scene) => byScene.get(scene);

/**
 * Cenário desenhado da fase (art/scenes.ts): paisagem em duas distâncias, a fase em pedaços, chamas, as paredes que se
 * quebram, a rocha que tapa os segredos e as silhuetas da frente. Quem acompanha a câmera é posicionado em px inteiros a
 * cada quadro.
 */
export class Backdrop {
  private far: Phaser.GameObjects.Image;
  private mid: Phaser.GameObjects.Image;
  private cataract?: Cataract | null;
  private clouds: CloudSea;
  /** Paisagem de baixo d'água: uma imagem para cada corpo d'água, cortada no contorno dele */
  private deep: Phaser.GameObjects.Image[] = [];
  private slabs: Slab[];
  /** Paredes que se quebram, bloco por bloco ("x,y" em tiles), com o brilho que some junto */
  private blocks = new Map<string, Slab & { glow?: Phaser.GameObjects.Image }>();
  private veils = new Map<string, Slab & { cells: string[] }>();
  /** Blocos ainda tapados por algum véu */
  private covered: Set<string>;
  private front: { image: Phaser.GameObjects.Image; normals: Phaser.GameObjects.Image; x: number; y: number; top: boolean }[];
  /** Chamas: brilham sozinhas no mapa de normais */
  readonly flames: Phaser.GameObjects.Sprite[];
  /** Chamas de grupos que ainda não acenderam, e as que se apagaram com o objeto delas */
  private unlit = new Set<Phaser.GameObjects.Sprite>();
  private spent = new Set<Phaser.GameObjects.Sprite>();
  /** Metal derretido que cai atrás dos vãos: também brilha */
  readonly molten: Phaser.GameObjects.Sprite[] = [];
  private falls: Fall[] = [];
  /** As quedas d'água, com a altura de agora */
  readonly cascades: readonly Area[];
  /** Olhos e coração (Covil) */
  readonly living: LivingWalls;

  constructor(
    private scene: Phaser.Scene,
    private room: string,
    readonly data: SceneData,
  ) {
    byScene.set(scene, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => byScene.delete(scene));
    const tex = (name: string) => sceneTexture(room, name);
    const add = (x: number, y: number, name: string, depth: number) => scene.add.image(x, y, tex(name)).setOrigin(0).setDepth(depth);
    /** Marca o quadro `name` nessas texturas */
    const cut = (textures: string[], name: string, box: Box) => {
      for (const texture of textures.map((key) => scene.textures.get(tex(key)))) if (!texture.has(name)) texture.add(name, 0, ...box);
    };
    this.far = add(0, 0, 'far', FAR_DEPTH);
    this.mid = add(0, 0, 'mid', FAR_DEPTH + 1);
    this.clouds = new CloudSea(scene, room, data);
    this.slabs = data.chunks.map(([x, y], i) => ({ image: add(x, y, `c${i}`, SCENE_DEPTH), normals: tex(`n${i}`) }));
    data.patches.forEach(({ x, y, cells, glow }, i) => {
      for (const [cell, [bx, by, w, h]] of blockBoxes(cells)) {
        cut([`k${i}`, `kn${i}`, ...(glow ? [`kg${i}`] : [])], cell, [bx - x, by - y, w, h]);
        const piece = (name: string) => add(bx, by, name, BLOCK_DEPTH).setFrame(cell);
        this.blocks.set(cell, { image: piece(`k${i}`), normals: tex(`kn${i}`), glow: glow ? piece(`kg${i}`) : undefined });
      }
      if (glow) this.highlight(cells);
    });
    data.veils.forEach(({ at, x, y, cells }, i) => this.veils.set(at, { image: add(x, y, `v${i}`, VEIL_DEPTH), normals: tex(`vn${i}`), cells }));
    this.covered = new Set(data.veils.flatMap((v) => v.cells));
    this.flames = data.flames.map(([x, y, kind, group]) => {
      const flame = addFlame(scene, x, y, kind ? 'flame' : 'candle').setDepth(FLAME_DEPTH);
      if (group) this.unlit.add(flame.setVisible(false));
      return flame;
    });
    this.living = new LivingWalls(scene, room, data);
    for (const [x, y0, y1, kind, front = 0] of data.falls) {
      const depth = FALL_DEPTH[front];
      const pieces: Phaser.GameObjects.Sprite[] = [];
      for (let y = y0; y < y1; y += FALL.h) pieces.push(scene.add.sprite(x, y, `fall-${kind}`).setOrigin(0.5, 0).setDepth(depth).play(`fall-${kind}-run`));
      const splash = scene.add.sprite(x, y1, `splash-${kind}`).setOrigin(0.5, 1).setDepth(depth).play(`splash-${kind}-run`);
      const fall: Fall = { x, w: 0, y: y0, h: NaN, base: y1, pieces, splash };
      this.falls.push(fall);
      reach(fall, y1);
      if (kind === 'metal') this.molten.push(...pieces, splash);
    }
    this.cascades = this.falls.filter((_, i) => data.falls[i][3] === 'water');
    for (const [name, { box }] of Object.entries(data.frontFrames)) cut(['front', 'front-n'], name, box);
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

  /** Parede à espera de uma explosão: as fendas pulsam em vermelho, com um halo que some quando o último bloco cai */
  private highlight(cells: string[]) {
    const { scene } = this;
    const blocks = cells.map((c) => this.blocks.get(c)!);
    const [left, top] = [Math.min(...blocks.map((b) => b.image.x)), Math.min(...blocks.map((b) => b.image.y))];
    const [right, bottom] = [Math.max(...blocks.map((b) => b.image.x + b.image.width)), Math.max(...blocks.map((b) => b.image.y + b.image.height))];
    const halo = scene.add.image((left + right) / 2, (top + bottom) / 2, 'glow');
    halo.setScale(((right - left) / 2 + HALO_SPILL) / GLOW_TEX_R, ((bottom - top) / 2 + HALO_SPILL) / GLOW_TEX_R);
    pulseRed(
      scene,
      blocks.map((b) => b.glow!),
      ...CRACK_PULSE,
    );
    pulseRed(scene, [halo], ...HALO_PULSE);
    let standing = blocks.length;
    for (const { image } of blocks) image.once(Phaser.GameObjects.Events.DESTROY, () => --standing || halo.destroy());
  }

  /** O bloco "x,y" (em tiles) ainda está tapado por um segredo fechado? */
  veiled(cell: string) {
    return this.covered.has(cell);
  }

  /** Segredo achado: a rocha some aos poucos (ou de uma vez, se já tinha sido achado antes) */
  unveil(at: string, instant = false) {
    const veil = this.veils.get(at);
    if (!veil) return;
    this.veils.delete(at);
    for (const cell of veil.cells) this.covered.delete(cell);
    if (instant) veil.image.destroy();
    else this.scene.tweens.add({ targets: veil.image, alpha: 0, duration: VEIL_FADE_MS, ease: 'Sine.out', onComplete: () => veil.image.destroy() });
  }

  /** Parede quebrada: some o desenho desses blocos ("x,y" em tiles) */
  crumble(cells: string[]) {
    for (const cell of cells) {
      const block = this.blocks.get(cell);
      block?.image.destroy();
      block?.glow?.destroy();
      this.blocks.delete(cell);
    }
  }

  /** Acende as chamas de um grupo (SceneData.flames) */
  kindle(group: string) {
    this.data.flames.forEach((f, i) => f[3] === group && this.unlit.delete(this.flames[i].setVisible(!this.spent.has(this.flames[i]))));
  }
  /** O objeto desta chama se quebrou (ou voltou) */
  snuff(i: number, out: boolean) {
    const flame = this.flames[i];
    this.spent[out ? 'add' : 'delete'](flame);
    flame.setVisible(!out && !this.unlit.has(flame));
  }

  /** Acompanha a câmera: (x, y) = canto da vista em px inteiros; `pools` = os corpos d'água (a superfície anda) */
  place(x: number, y: number, w: number, h: number, pools: readonly Pool[] = []) {
    this.far.setPosition(x - Math.floor(x * FAR_SPEED), y - Math.floor(y * FAR_SPEED));
    this.mid.setPosition(x - Math.floor(x * MID_SPEED), y - Math.floor(y * MID_SPEED));
    if (this.cataract === undefined) {
      this.cataract = Cataract.over(this.scene, this.room, this.data, w + 2, h + 2);
      this.cataract?.image.setDepth(FAR_DEPTH + 1.1);
    }
    this.cataract?.image.setPosition(x, y);
    this.cataract?.paint(x - this.mid.x, y - this.mid.y);
    this.clouds.place(x, y, w + 2);
    if (this.data.deep) this.sink(x, y, w, h, pools);
    if (pools.length) this.flood(pools);
    for (const f of this.front) {
      const sx = Math.round(w / 2 + (f.x - x - w / 2) * FRONT_SPEED);
      // Preso à borda da tela; quando a câmera sobe ou desce, desliza para fora (mais tarde do lado em que ainda caberia)
      const dy = Math.round((f.y - y) * (FRONT_SPEED - 1)) * (f.top ? -1 : 1);
      const away = Math.max(0, dy, -dy - FRONT_SLACK);
      const visible = away < 60 && sx > -140 && sx < w + 140;
      f.image.setVisible(visible).setPosition(x + sx, y + (f.top ? -26 - away : h + 14 + away));
    }
  }

  /** A água que sobe apaga as chamas que cobre e encurta as quedas */
  private flood(pools: readonly Pool[]) {
    for (const f of this.flames) if (!this.unlit.has(f) && !this.spent.has(f)) f.setVisible(!submerged(pools, f.x, f.y - 2));
    for (const f of this.falls) {
      const pool = pools.find((p) => f.x >= p.x && f.x <= p.x + p.w && f.base >= Math.floor(p.y) && f.y < p.bottom);
      reach(f, pool ? Math.round(pool.y) : f.base);
    }
  }

  /** O fundo do mar: anda pouco para os lados e sobe e desce junto com a superfície */
  private sink(x: number, y: number, w: number, h: number, pools: readonly Pool[]) {
    const left = x - Math.floor(x * DEEP_SPEED);
    pools.forEach((p, i) => {
      const image = (this.deep[i] ??= this.scene.add.image(0, 0, sceneTexture(this.room, 'deep')).setOrigin(0).setDepth(DEEP_DEPTH));
      const top = Math.round(p.y);
      const [x0, x1] = [Math.max(x, p.x), Math.min(x + w, p.x + p.w)];
      const [y0, y1] = [Math.max(y, top), Math.min(y + h, p.bottom)];
      image.setVisible(x1 > x0 && y1 > y0);
      if (image.visible) image.setPosition(left, top).setCrop(x0 - left, y0 - top, x1 - x0, y1 - y0);
    });
  }

  /** Desenha no mapa de normais da vista (canto em (x, y)) o que fica atrás dos personagens */
  stampBehind(map: Phaser.Textures.DynamicTexture, x: number, y: number, w: number, h: number) {
    for (const slab of [...this.slabs, ...this.living.parts, ...this.blocks.values()])
      if (touches(slab, x, y, w, h)) stampAt(map, slab.normals, slab.image, x, y);
  }

  /** E o que fica na frente deles: a rocha dos segredos (que não deixa adivinhar o que há dentro) e as silhuetas */
  stampOver(map: Phaser.Textures.DynamicTexture, x: number, y: number, w: number, h: number) {
    for (const slab of this.veils.values()) if (touches(slab, x, y, w, h)) stampAt(map, slab.normals, slab.image, x, y);
    for (const f of this.front) if (f.image.visible) map.draw(f.normals.setPosition(f.image.x - x, f.image.y - y));
  }

  /** Apaga de uma textura do mundo (canto em (x, y)) o que ficaria solto no ar, nos vãos abertos do cenário */
  trim(map: Phaser.GameObjects.RenderTexture, x: number, y: number, w: number, h: number) {
    if (this.scene.renderer.type !== Phaser.WEBGL) return;
    const mode = blendMode(this.scene, 'keepCovered');
    for (const slab of this.slabs) if (touches(slab, x, y, w, h)) stampAt(map, slab.image.texture.key, slab.image, x, y, mode);
  }
}

/** A queda passa a acabar na linha `end` (px) */
function reach(fall: Fall, end: number) {
  const tall = end - fall.y;
  if (tall === fall.h) return;
  fall.h = tall;
  fall.pieces.forEach((p, i) => {
    const h = Math.min(FALL.h, tall - i * FALL.h);
    p.setVisible(h > 0).setCrop(0, 0, FALL.w, Math.max(0, h));
  });
  fall.splash.setVisible(tall > 0).setY(end + 2);
}

const touches = ({ image }: Slab, x: number, y: number, w: number, h: number) =>
  image.x < x + w && image.y < y + h && image.x + image.width > x && image.y + image.height > y;

/** Carimba `key` no lugar de `image`, numa textura do mundo com o canto em (x, y) */
function stampAt(
  map: Phaser.Textures.DynamicTexture | Phaser.GameObjects.RenderTexture,
  key: string,
  image: Phaser.GameObjects.Image,
  x: number,
  y: number,
  blend = Phaser.BlendModes.NORMAL as number,
) {
  map.stamp(key, image.frame.name, image.x - x, image.y - y, { originX: 0, originY: 0, blendMode: blend });
}

/** Retângulo (px do mundo) de cada bloco de uma parede: a sobra do desenho fica com o bloco da beirada */
function blockBoxes(cells: string[]) {
  const wall = new Set(cells);
  return cells.map((cell): [string, Box] => {
    const [cx, cy] = cell.split(',').map(Number);
    const spare = (dx: number, dy: number) => (wall.has(`${cx + dx},${cy + dy}`) ? 0 : BLOCK_MARGIN);
    const [left, top] = [spare(-1, 0), spare(0, -1)];
    return [cell, [cx * TS - left, cy * TS - top, TS + left + spare(1, 0), TS + top + spare(0, 1)]];
  });
}
