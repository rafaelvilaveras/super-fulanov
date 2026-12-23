import Phaser from 'phaser';

/** Profundidade da escuridão: acima do mundo inteiro; os brilhos das tochas ficam logo acima dela */
export const LIGHT_DEPTH = 30;
export const GLOW_DEPTH = LIGHT_DEPTH + 1;
/** Projéteis, clarões e fogo: acesos por conta própria, acima da escuridão */
export const SHOT_DEPTH = LIGHT_DEPTH + 0.5;
/** Mira e avisos no mundo: acima de tudo, para a luz nunca os escurecer */
export const OVERLAY_DEPTH = GLOW_DEPTH + 10;
const DARK = 0x040308;
/** Opacidade da escuridão: campanha bem escura; treino e arena mais claros (combate a distância) */
export const DARKNESS = { campaign: 0.62, arena: 0.35 };
/** Halo pequeno em volta do jogador, para ele nunca sumir; centro na altura do peito */
const PLAYER_LIGHT_R = 70;
const PLAYER_LIGHT_DY = 22;
/** Raio da textura `light` (128 px) */
const TEX_R = 64;
/** Tremor das luzes fixas: raio × (1 ± FLICKER) */
const FLICKER = 0.04;

/** Luz presa a um objeto; raio e cor podem ser lidos a cada quadro */
export interface Follow {
  target: { x: number; y: number };
  r: number | (() => number);
  dy: number;
  color?: number | (() => number);
}

/** O que o jogo pede à iluminação (a cor só aparece na luz por pixel: systems/PixelLight.ts) */
export interface Lights {
  /** Luz fixa que tremula (tocha, lava); a cor só vale na luz por pixel */
  add(x: number, y: number, r: number, color?: [number, number, number]): void;
  /** Luz que acompanha um objeto (projéteis); `r` 0 = apagada; `dy` sobe o centro */
  follow(target: { x: number; y: number }, r: number | (() => number), dy?: number, color?: number | (() => number)): void;
  /** Halo do jogador (origem nos pés) */
  followPlayer(player: { x: number; y: number }): void;
  /** Clarão curto (disparo, explosão) que apaga sozinho */
  flash(x: number, y: number, r: number, life: number, color?: number): void;
  /** Só na luz por pixel: estas imagens passam a receber luz como quem está na frente do cenário */
  shade?(...images: (Phaser.GameObjects.Image | Phaser.GameObjects.Sprite)[]): void;
  /** Só na luz por pixel: estas brilham por conta própria (lava), nunca escurecem */
  shine?(...images: (Phaser.GameObjects.Image | Phaser.GameObjects.Sprite)[]): void;
  /** Só na luz por pixel: corpos d'água (a superfície `y` anda); ali a cor se perde com a profundidade e a luz dança */
  flood?(pools: { x: number; w: number; y: number; bottom: number }[]): void;
  /** A luz por pixel está cuidando da água agora? */
  flooded?(): boolean;
  /** Relâmpago (systems/Weather.ts): dispara os clarões, e a força deles agora (0 = nenhum) */
  lightning?(): void;
  bolt?(): number;
}

/** O que aparece mesmo na tela: a vista da câmera mais o tremor, que o worldView não conta */
export function shownView(cam: Phaser.Cameras.Scene2D.Camera) {
  const v = cam.worldView;
  const shake = cam.shakeEffect as unknown as { isRunning: boolean; _offsetX: number; _offsetY: number };
  const [dx, dy] = shake.isRunning ? [shake._offsetX, shake._offsetY] : [0, 0];
  return { x: Math.floor(v.x - dx), y: Math.floor(v.y - dy), w: Math.ceil(v.width), h: Math.ceil(v.height) };
}

interface Light {
  x: number;
  y: number;
  r: number;
  /** Fase do tremor, para as tochas não piscarem juntas */
  phase: number;
  /** Apagada */
  out?: boolean;
}

interface Flash {
  x: number;
  y: number;
  r: number;
  t: number;
  life: number;
}

const byScene = new WeakMap<Phaser.Scene, Lights>();

/** Iluminação da cena (se houver): usada pelos efeitos para acender clarões */
export function lightingOf(scene: Phaser.Scene) {
  return byScene.get(scene);
}
/** Passa a ser a iluminação da cena */
export function useLights(scene: Phaser.Scene, lights: Lights) {
  byScene.set(scene, lights);
}

/**
 * Escuridão sobre o mundo com buracos de luz suaves (tochas, jogador, clarões de tiro).
 * Uma RenderTexture do tamanho da vista, redesenhada depois que a câmera calcula o quadro
 * (evento de follow), para a luz não atrasar quando o jogador anda.
 */
export class Lighting implements Lights {
  private rt?: Phaser.GameObjects.RenderTexture;
  private lights: Light[] = [];
  private followers: Follow[] = [];
  private flashes: Flash[] = [];
  private cam: Phaser.Cameras.Scene2D.Camera;
  private visible = true;

  constructor(
    private scene: Phaser.Scene,
    private darkness: number,
  ) {
    useLights(scene, this);
    this.cam = scene.cameras.main;
    this.cam.on(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, this.draw, this);
    // Sem follow (câmera parada) a vista não muda no preRender: dá para desenhar antes
    scene.events.on(Phaser.Scenes.Events.PRE_RENDER, this.drawUnfollowed, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.cam.off(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, this.draw, this);
      scene.events.off(Phaser.Scenes.Events.PRE_RENDER, this.drawUnfollowed, this);
      byScene.delete(scene);
    });
  }

  add(x: number, y: number, r: number): Light {
    const light = { x, y, r, phase: Math.random() * Math.PI * 2 };
    this.lights.push(light);
    return light;
  }

  follow(target: { x: number; y: number }, r: number | (() => number), dy = 0) {
    this.followers.push({ target, r, dy });
  }

  followPlayer(player: { x: number; y: number }) {
    this.follow(player, PLAYER_LIGHT_R, PLAYER_LIGHT_DY);
  }

  flash(x: number, y: number, r: number, life: number) {
    if (this.visible) this.flashes.push({ x, y, r, t: this.scene.time.now, life });
  }

  /** Desligada quando a luz por pixel está no lugar dela */
  setVisible(on: boolean) {
    this.visible = on;
    this.rt?.setVisible(on);
  }

  private drawUnfollowed() {
    if (!(this.cam as unknown as { _follow: unknown })._follow) this.draw();
  }

  private draw() {
    if (!this.visible) return;
    const { x: ox, y: oy, ...size } = shownView(this.cam);
    const w = size.w + 2;
    const h = size.h + 2;
    if (!this.rt || this.rt.width !== w || this.rt.height !== h) {
      this.rt?.destroy();
      this.rt = this.scene.add.renderTexture(0, 0, w, h).setOrigin(0).setDepth(LIGHT_DEPTH).setRenderMode('all');
    }
    const rt = this.rt.setPosition(ox, oy);
    const now = this.scene.time.now;
    rt.clear().fill(DARK, this.darkness);

    const hole = (x: number, y: number, r: number, alpha = 1) => {
      if (x + r < ox || x - r > ox + w || y + r < oy || y - r > oy + h) return;
      rt.stamp('light', undefined, x - ox, y - oy, { scale: r / TEX_R, alpha, blendMode: Phaser.BlendModes.ERASE });
    };
    for (const l of this.lights) if (!l.out) hole(l.x, l.y, l.r * (1 + Math.sin(now / 90 + l.phase) * FLICKER));
    for (const f of this.followers) {
      const r = typeof f.r === 'number' ? f.r : f.r();
      if (r > 0) hole(f.target.x, f.target.y - f.dy, r);
    }
    this.flashes = this.flashes.filter((f) => {
      const k = (now - f.t) / f.life;
      if (k >= 1) return false;
      hole(f.x, f.y, f.r, 1 - k);
      return true;
    });
  }
}
