import Phaser from 'phaser';
import type { LightKind, Rgb, SceneData, WaterLight } from '../art/scenes';
import { GLOW_FRAGMENT, LIGHT_FRAGMENT, MAX_LIGHTS, MAX_POOLS, MAX_SHAFTS, MIRROR_TINT, PLANE } from '../art/lightShaders';
import { normalsOf } from '../art/sprites';
import type { SetUniform } from '../ui/shaderSheet';
import type { Backdrop } from './Backdrop';
import { blendMode } from './blend';
import type { LivingPart } from './LivingWalls';
import { GLOW_DEPTH, LIGHT_DEPTH, Lighting, shownView, useLights, type Follow, type Lights } from './Lighting';
import { rockField } from './rockField';
import { getSetting } from './Settings';
import { submerged, type Pool } from './WaterLook';

/** Cor padrão dos clarões (tiros, explosões) */
const FLASH_COLOR: Rgb = [1.5, 1.2, 0.75];
/** As luzes daqui caem mais depressa que os buracos da luz simples: o raio pedido pelo jogo cresce */
const FLASH_REACH = 2.3;
const FOLLOW_REACH = 2.4;
/** Claridade fraca em volta do jogador, para ele nunca sumir no breu */
const LANTERN = { r: 120, color: [0.3, 0.32, 0.36] as Rgb, z: 34, ahead: 14, up: 34 };
/** Altura das luzes em relação à parede: quanto maior, mais de frente elas batem */
const FIRE_Z = 10;
const GLASS_Z = 40;
const SPARK_Z = 8;
/** Halo no ar em volta de cada luz: fração do raio e força */
const HALO_REACH = 0.55;
const HALO = { torch: 0.2, candle: 0.13, glass: 0.07, flash: 0.22 };
/** Na luz simples, que não tem cor, cada luz do cenário ganha um brilho somado: raio (fração do dela) e opacidade */
const WARM_REACH = 0.5;
const WARM_ALPHA = 0.42;
/** Raio da textura `glow` */
const GLOW_TEX_R = 64;
/** Clarão de boca de cano: até este raio. Em rajada ele fica aceso, mais fraco, em vez de piscar a cada tiro */
const MUZZLE_R = 60;
const BURST = { near: 40, force: 0.6, life: 2 };
/** Água de um cenário que não diz a cor dela */
const WATER: WaterLight = { deep: [0.36, 0.72, 0.74], caustic: [0.34, 0.62, 0.56], haze: [0.012, 0.05, 0.055] };
/** Relâmpago: quando cada clarão começa (ms), a força e quanto dura */
const BOLT = [
  [0, 0.7, 70],
  [110, 1, 420],
];
const BOLT_LIGHT: Rgb = [1.5, 1.9, 2.4];
/** Cores planas do mapa de normais: superfície de frente (128, 128) e o tipo de pixel */
const flat = (plane: number) => 0x808000 | plane;

/** Luz pronta para o shader; as de `rank` maior ficam com as vagas quando há luz demais */
interface Spot {
  x: number;
  y: number;
  z: number;
  r: number;
  color: Rgb;
  shadow: boolean;
  halo: number;
  rank: number;
}

/** Luz parada do cenário ou de um objeto do mapa */
interface Lamp extends Spot {
  /** Fase do tremor: não muda quando ela anda com o objeto que a dá */
  phase: number;
  /** Qual é em SceneData.lights */
  id?: number;
  part?: LivingPart;
  /** Fogo: apaga quando a água o cobre */
  fire: boolean;
  /** Na luz simples: o buraco na escuridão e o brilho somado */
  hole: { x: number; y: number; out?: boolean };
  warm: Phaser.GameObjects.Image;
}
const FIRES: LightKind[] = ['torch', 'candle', 'ember'];

/** Fogo treme: quanto da força a luz de fase `x` tem no instante `t` (s) */
const flicker = (t: number, x: number) => 0.88 + 0.12 * Math.sin(t * 9 + x) * Math.sin(t * 5.3 + x * 0.7) + 0.05 * Math.sin(t * 23 + x);
/** A luz de uma parte viva do cenário (olho, coração) segue o que ela faz */
const strength = (part: LivingPart | undefined, t: number, x: number) => (part ? part.glow : flicker(t, x));

type Drawable = Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;

/**
 * Luz por pixel de uma fase com cenário pronto. A cada quadro: junta num mapa as normais do cenário e dos personagens,
 * calcula quanto cada pixel recebe das luzes (com a sombra da rocha) e multiplica o mundo por isso; por cima, soma
 * halos, fachos, névoa e poeira. Com a opção LUZ: SIMPLES, quem desenha é a Lighting de sempre, com as mesmas luzes.
 */
export class PixelLight implements Lights {
  private simple: Lighting;
  private cam: Phaser.Cameras.Scene2D.Camera;
  private lamps: Lamp[] = [];
  /** Grupos já acesos */
  private kindled = new Set<string>();
  /** Luzes que se apagaram com o objeto que as dava (SceneData.lights) */
  private spent = new Set<number>();
  /** Objetos soltos e cacos: recebem luz como o cenário, atrás dos personagens */
  private furniture: Drawable[] = [];
  private followers: Follow[] = [];
  private flashes: { x: number; y: number; r: number; color: Rgb; t: number; life: number }[] = [];
  private player?: { x: number; y: number; flipX?: boolean };
  /** Quem recebe luz como personagem, na ordem em que se cobrem */
  private actors: { image: Drawable; kind: 'actor' | 'glow' }[] = [];
  private twins: Phaser.GameObjects.Image[] = [];
  private spots: Spot[] = [];
  private normals?: Phaser.Textures.DynamicTexture;
  private lightPass?: Phaser.GameObjects.Shader;
  private glowPass?: Phaser.GameObjects.Shader;
  private screens: Phaser.GameObjects.Image[] = [];
  private pos = new Float32Array(MAX_LIGHTS * 4);
  private color = new Float32Array(MAX_LIGHTS * 4);
  private halo = new Float32Array(MAX_LIGHTS * 4);
  private shaftBox = new Float32Array(MAX_SHAFTS * 4);
  private shaftLook = new Float32Array(MAX_SHAFTS * 4);
  private shafts = 0;
  pools: readonly Pool[] = [];
  private pool = new Float32Array(MAX_POOLS * 4);
  private poolsShown = 0;
  /** Último relâmpago (ms) */
  private boltAt = -Infinity;
  private view = { x: 0, y: 0, w: 0, h: 0 };
  /** Luz completa ligada (a opção pode mudar no meio da fase) */
  private full = false;
  private rock: Phaser.Textures.CanvasTexture;

  constructor(
    private scene: Phaser.Scene,
    private backdrop: Backdrop,
    private world: { tilesW: number; tilesH: number; tile: number; solid: (x: number, y: number) => boolean },
    darkness: number,
  ) {
    this.simple = new Lighting(scene, darkness);
    useLights(scene, this);
    backdrop.data.lights.forEach((l, i) => !l[5] && this.light(l, i));
    for (const f of backdrop.flames) this.actors.push({ image: f, kind: 'glow' });
    this.rock = scene.textures.createCanvas('light-rock', 4, 4)!;
    this.refreshRock();

    // Desenha logo depois que a câmera calcula a vista: a luz não atrasa nem durante os passeios da câmera
    this.cam = scene.cameras.main;
    const preRender = this.cam.preRender.bind(this.cam);
    this.cam.preRender = () => {
      preRender();
      this.draw();
    };
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  // ---------- cenário ----------
  private light([x, y, r, kind, force]: SceneData['lights'][0], id: number) {
    const sky = kind === 'moon' || kind === 'sun';
    const glass = kind === 'glass' || sky;
    const color = this.backdrop.data.look.tints[kind].map((v) => v * force) as Rgb;
    const part = this.backdrop.living.at(x, y);
    this.lamps.push({
      id,
      phase: x,
      part,
      fire: FIRES.includes(kind),
      hole: this.simple.add(x, y, r * 0.7),
      warm: this.warmth(x, y, r, color),
      x,
      y,
      r,
      color,
      shadow: !glass,
      z: glass ? GLASS_Z : FIRE_Z,
      rank: r,
      halo: sky ? 0 : glass ? HALO.glass : r < 120 ? HALO.candle : HALO.torch,
    });
  }
  private warmth(x: number, y: number, r: number, color: Rgb) {
    const glow = this.scene.add.image(x, y, 'glow').setDepth(GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    return glow.setScale((r * WARM_REACH) / GLOW_TEX_R).setTint(rgbTint(color));
  }

  /** Acende o que estava apagado: as velas do altar onde se salvou ou de um segredo achado (grupo de SceneData.lights) */
  kindle(group: string) {
    if (this.kindled.has(group)) return;
    this.kindled.add(group);
    this.backdrop.kindle(group);
    this.backdrop.data.lights.forEach((l, i) => l[5] === group && this.light(l, i));
  }
  /** Um objeto se quebrou (ou voltou): apaga as luzes e as chamas que eram dele */
  snuff(lights: number[], flames: number[], out = true) {
    for (const i of lights) this.spent[out ? 'add' : 'delete'](i);
    for (const i of flames) this.backdrop.snuff(i, out);
  }

  /** A luz `id` (SceneData.lights) anda com o objeto que a dá */
  carry(id: number, x: number, y: number) {
    const lamp = this.lamps.find((l) => l.id === id);
    if (lamp) for (const part of [lamp, lamp.hole, lamp.warm]) Object.assign(part, { x, y });
  }

  // ---------- luzes (mesma interface da Lighting) ----------
  add(x: number, y: number, r: number, color = this.backdrop.data.look.tints.torch) {
    const [hole, warm] = [this.simple.add(x, y, r), this.warmth(x, y, r * 1.4, color)];
    this.lamps.push({ x, y, phase: x, r: r * 1.4, color, shadow: true, z: FIRE_Z, halo: HALO.torch, rank: r, fire: true, hole, warm });
  }

  follow(target: { x: number; y: number }, r: number | (() => number), dy = 0, color?: number | (() => number)) {
    this.simple.follow(target, r, dy);
    this.followers.push({ target, r, dy, color });
  }

  followPlayer(player: { x: number; y: number; flipX?: boolean }) {
    this.simple.followPlayer(player);
    this.player = player;
  }

  flash(x: number, y: number, r: number, life: number, color?: number) {
    this.simple.flash(x, y, r, life);
    if (!this.full) return;
    const flash = { x, y, r, t: this.scene.time.now, life, color: color === undefined ? FLASH_COLOR : tintRgb(color, 1.5) };
    if (r > MUZZLE_R) return void this.flashes.push(flash);
    flash.life *= 1.5;
    const lit = this.flashes.find((f) => f.r === r && Math.hypot(f.x - x, f.y - y) < BURST.near);
    if (lit) Object.assign(lit, flash, { life: life * BURST.life, color: flash.color.map((c) => c * BURST.force) });
    else this.flashes.push(flash);
  }

  /** Com volume, se a textura tiver a folha de normais (art/sprites.ts); na ordem em que se cobrem */
  shade(...images: Drawable[]) {
    for (const image of images) this.actors.push({ image, kind: 'actor' });
  }
  shine(...images: Drawable[]) {
    for (const image of images) this.actors.push({ image, kind: 'glow' });
  }
  /** Objetos soltos do cenário, com as normais na folha deles */
  furnish(...images: Drawable[]) {
    this.furniture.push(...images);
  }

  /** Corpos d'água: a mesma lista é lida a cada quadro (a superfície anda) */
  flood(pools: Pool[]) {
    this.pools = pools;
  }
  flooded() {
    return this.full;
  }

  /** Relâmpago: o céu e tudo em volta clareiam duas vezes */
  lightning() {
    this.boltAt = this.scene.time.now;
  }
  bolt() {
    const t = this.scene.time.now - this.boltAt;
    return BOLT.reduce((sum, [from, force, life]) => sum + (t >= from && t < from + life ? force * (1 - (t - from) / life) : 0), 0);
  }

  /** A rocha mudou (parede quebrada, segredo achado): refaz as sombras */
  refreshRock() {
    const { tilesW, tilesH, tile, solid } = this.world;
    const { w, h, rgba } = rockField(tilesW, tilesH, tile, solid);
    this.rock.setSize(w, h);
    this.rock.context.putImageData(new ImageData(rgba, w, h), 0, 0);
    this.rock.refresh();
    this.rock.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }

  // ---------- a cada quadro ----------
  private draw() {
    const { x, y, w, h } = shownView(this.cam);
    const { scene } = this;
    Object.assign(this.view, { x, y });
    // Sem WebGL não há shader: fica a luz simples
    const full = (this.full = getSetting('light') && scene.renderer.type === Phaser.WEBGL);
    if (full && !this.normals) this.build(w + 2, h + 2);
    this.backdrop.place(x, y, w, h, this.pools);
    this.simple.setVisible(!full);
    for (const { id, x: lx, y: ly, phase, fire, hole, warm, part } of this.lamps) {
      hole.out = (id !== undefined && this.spent.has(id)) || (fire && submerged(this.pools, lx, ly));
      warm.setVisible(!full && !hole.out).setAlpha(WARM_ALPHA * strength(part, scene.time.now / 1000, phase));
    }
    for (const s of this.screens) s.setVisible(full).setPosition(x, y);
    if (!full) return;
    this.gather();
    this.drawNormals();
    this.lightPass!.renderImmediate();
    this.glowPass!.renderImmediate();
  }

  private build(w: number, h: number) {
    const { scene } = this;
    const { look } = this.backdrop.data;
    const { tilesW, tilesH, tile } = this.world;
    this.normals = scene.textures.addDynamicTexture('light-normals', w, h)!;
    const { width, height } = this.normals;
    Object.assign(this.view, { w: width, h: height });
    const common = (set: SetUniform) => {
      set('uSize', [width, height]);
      set('uCam', [this.view.x, this.view.y]);
      set('uTime', (scene.time.now / 1000) % 1000);
      set('uVignette', look.vignette);
      set('uCount', this.spots.length);
      set('uPos[0]', this.pos);
      set('uWorld', [tilesW * tile, tilesH * tile]);
      set('uPools', this.poolsShown);
      set('uPool[0]', this.pool);
    };
    const water = look.water ?? WATER;
    const shader = (name: string, fragmentSource: string, textures: string[], setup: (set: SetUniform) => void) => {
      const setupUniforms = (set: SetUniform) => {
        common(set);
        setup(set);
      };
      const config = { name, fragmentSource, setupUniforms } as Phaser.Types.GameObjects.Shader.ShaderQuadConfig;
      return new Phaser.GameObjects.Shader(scene, config, 0, 0, width, height, textures).setRenderToTexture(`light-${name}`);
    };
    this.lightPass = shader('screen', LIGHT_FRAGMENT, ['light-normals', 'light-rock'], (set) => {
      set('uNormals', 0);
      set('uRock', 1);
      set('uColor[0]', this.color);
      const flash = this.bolt();
      set('uAmbient[0]', look.ambient.flat().map((v, i) => v + BOLT_LIGHT[i % 3] * flash * 0.32));
      set('uFar', look.far.map((v, i) => v + BOLT_LIGHT[i] * flash));
      set('uGrade', look.grade);
      set('uWet', look.wet);
      set('uDeep', water.deep);
      set('uCaustic', water.caustic);
    });
    this.glowPass = shader('glow', GLOW_FRAGMENT, ['light-screen', 'light-normals', 'light-rock'], (set) => {
      set('uLight', 0);
      set('uNormals', 1);
      set('uRock', 2);
      set('uHalo[0]', this.halo);
      set('uShafts', this.shafts);
      set('uShaftBox[0]', this.shaftBox);
      set('uShaftLook[0]', this.shaftLook);
      set('uShaftColor', look.shaft);
      set('uSunShaft', look.sunShaft ?? look.shaft);
      set('uFog', look.fog);
      set('uDust', look.dust);
      set('uHaze', water.haze);
    });
    this.screens = [
      scene.add.image(0, 0, 'light-screen').setOrigin(0).setDepth(LIGHT_DEPTH).setBlendMode(blendMode(scene, 'doubleMultiply')),
      scene.add.image(0, 0, 'light-glow').setOrigin(0).setDepth(GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD),
    ];
  }

  /** Escolhe as luzes que alcançam a vista e preenche os vetores dos shaders */
  private gather() {
    const { x: vx, y: vy, w, h } = this.view;
    const now = this.scene.time.now;
    const t = now / 1000;
    const spots: Spot[] = [];
    const put = (s: Spot) => {
      if (s.r > 0 && s.x + s.r > vx && s.x - s.r < vx + w && s.y + s.r > vy && s.y - s.r < vy + h) spots.push(s);
    };
    for (const s of this.lamps) {
      if (s.hole.out) continue;
      // Fogo treme; vitral não
      const k = s.shadow ? strength(s.part, t, s.phase) : 1;
      put({ ...s, color: s.color.map((c) => c * k) as Rgb });
    }
    if (this.player) {
      const p = this.player;
      put({
        x: p.x + (p.flipX ? -1 : 1) * LANTERN.ahead,
        y: p.y - LANTERN.up,
        z: LANTERN.z,
        r: LANTERN.r,
        color: LANTERN.color,
        shadow: false,
        halo: 0,
        rank: 1e4,
      });
    }
    for (const f of this.followers) {
      const r = typeof f.r === 'number' ? f.r : f.r();
      const color = typeof f.color === 'function' ? f.color() : f.color;
      put({
        x: f.target.x,
        y: f.target.y - f.dy,
        z: SPARK_Z,
        r: r * FOLLOW_REACH,
        color: tintRgb(color ?? 0xffffff, 1.05),
        shadow: true,
        halo: 0,
        rank: 900 + r,
      });
    }
    this.flashes = this.flashes.filter((f) => {
      const k = (now - f.t) / f.life;
      if (k >= 1) return false;
      put({
        x: f.x,
        y: f.y,
        z: SPARK_Z,
        r: f.r * FLASH_REACH,
        color: f.color.map((c) => c * (1 - k * k)) as Rgb,
        shadow: true,
        halo: HALO.flash * (1 - k),
        rank: 1000 + f.r,
      });
      return true;
    });
    this.spots = spots.sort((a, b) => b.rank - a.rank).slice(0, MAX_LIGHTS);
    this.spots.forEach((s, i) => {
      this.pos.set([s.x, s.y, s.z, s.r], i * 4);
      this.color.set([...s.color, s.shadow ? 1 : 0], i * 4);
      this.halo.set([...s.color.map((c) => c * s.halo), Math.max(1, s.r * HALO_REACH)], i * 4);
    });
    this.shafts = 0;
    for (const [x, y, sw, sh, slope, force, sun = 0] of this.backdrop.data.shafts) {
      if (this.shafts >= MAX_SHAFTS || x + Math.min(0, slope) > vx + w || x + sw + Math.max(0, slope) < vx || y > vy + h || y + sh < vy) continue;
      this.shaftBox.set([x, y, sw, sh], this.shafts * 4);
      this.shaftLook.set([slope, force * (0.9 + 0.1 * Math.sin(t * 0.4 + x)), sun, 0], this.shafts * 4);
      this.shafts++;
    }
    this.poolsShown = 0;
    for (const { x, w: wide, y, bottom } of this.pools) {
      if (this.poolsShown >= MAX_POOLS || x > vx + w || x + wide < vx || y > vy + h || bottom < vy) continue;
      this.pool.set([x, x + wide, y, bottom], this.poolsShown++ * 4);
    }
  }

  /** Mapa de normais da vista: cenário, personagens e silhuetas da frente */
  private drawNormals() {
    const map = this.normals!;
    const { x, y, w, h } = this.view;
    map.clear();
    map.fill(flat(PLANE.far));
    let used = 0;
    const put = (image: Drawable, kind: 'actor' | 'glow') => {
      if (!image.visible || image.alpha < 0.5) return;
      if (Math.abs(image.x - x - w / 2) > w / 2 + image.displayWidth || Math.abs(image.y - y - h / 2) > h / 2 + image.displayHeight) return;
      map.draw(this.twin(used++, image, kind).setPosition(Math.round(image.x) - x, Math.round(image.y) - y));
    };
    for (const image of this.backdrop.molten) put(image, 'glow'); // fica atrás do cenário: só aparece pelos vãos
    this.backdrop.stampBehind(map, x, y, w, h);
    this.furniture = this.furniture.filter((image) => image.scene);
    for (const image of this.furniture) put(image, 'actor');
    this.actors = this.actors.filter((a) => a.image.scene);
    for (const { image, kind } of this.actors) put(image, kind);
    this.backdrop.stampOver(map, x, y, w, h);
    map.render();
  }

  /** Cópia do sprite com as normais no lugar das cores (uma por personagem: o mapa só as lê no fim) */
  private twin(i: number, image: Drawable, kind: 'actor' | 'glow') {
    const twin = (this.twins[i] ??= new Phaser.GameObjects.Image(this.scene, 0, 0, 'pixel'));
    const key = normalsOf(image.texture.key);
    const lit = kind === 'actor' && image.tintMode !== Phaser.TintModes.FILL; // piscando de dano: brilha inteiro
    const volume = lit && this.scene.textures.exists(key);
    twin.setTexture(volume ? key : image.texture.key, image.frame.name).setOrigin(image.originX, image.originY);
    twin.setFlip(image.flipX, image.flipY).setScale(image.scaleX, image.scaleY).setRotation(image.rotation);
    const { x, y, width, height } = (image as unknown as { _crop: Phaser.Geom.Rectangle })._crop;
    if (image.isCropped) twin.setCrop(x, y, width, height);
    else twin.setCrop();
    if (volume) twin.setTint(image.flipX ? MIRROR_TINT : 0xffffff).setTintMode(Phaser.TintModes.MULTIPLY);
    else twin.setTint(flat(lit ? PLANE.actor : PLANE.glow)).setTintMode(Phaser.TintModes.FILL);
    return twin;
  }

  private destroy() {
    this.lightPass?.destroy();
    this.glowPass?.destroy();
    for (const t of this.twins) t.destroy();
    const { textures } = this.scene;
    for (const key of ['light-normals', 'light-rock']) if (textures.exists(key)) textures.remove(key);
  }
}

/** Luz → cor 0xRRGGBB com o canal mais forte no máximo */
function rgbTint(rgb: Rgb) {
  const top = Math.max(...rgb);
  const [r, g, b] = rgb.map((c) => Math.round((c / top) * 255));
  return (r << 16) | (g << 8) | b;
}

/** Cor 0xRRGGBB → luz com o canal mais forte em `peak` */
function tintRgb(color: number, peak: number): Rgb {
  const rgb = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
  const top = Math.max(...rgb, 1);
  return rgb.map((c) => (c / top) * peak) as Rgb;
}
