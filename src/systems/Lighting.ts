import Phaser from 'phaser';

/** Profundidade da escuridão: acima do mundo inteiro; os brilhos das tochas ficam logo acima dela */
export const LIGHT_DEPTH = 30;
export const GLOW_DEPTH = LIGHT_DEPTH + 1;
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

interface Light {
  x: number;
  y: number;
  r: number;
  /** Fase do tremor, para as tochas não piscarem juntas */
  phase: number;
}

interface Flash {
  x: number;
  y: number;
  r: number;
  t: number;
  life: number;
}

const byScene = new WeakMap<Phaser.Scene, Lighting>();

/** Iluminação da cena (se houver): usada pelos efeitos para acender clarões */
export function lightingOf(scene: Phaser.Scene) {
  return byScene.get(scene);
}

/**
 * Escuridão sobre o mundo com buracos de luz suaves (tochas, jogador, clarões de tiro).
 * Uma RenderTexture do tamanho da vista, redesenhada depois que a câmera calcula o quadro
 * (evento de follow), para a luz não atrasar quando o jogador anda.
 */
export class Lighting {
  private rt?: Phaser.GameObjects.RenderTexture;
  private lights: Light[] = [];
  private followers: { target: { x: number; y: number }; r: number | (() => number); dy: number }[] = [];
  private flashes: Flash[] = [];
  private cam: Phaser.Cameras.Scene2D.Camera;

  constructor(
    private scene: Phaser.Scene,
    private darkness: number,
  ) {
    byScene.set(scene, this);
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

  /** Luz fixa que tremula (tocha) */
  add(x: number, y: number, r: number) {
    this.lights.push({ x, y, r, phase: Math.random() * Math.PI * 2 });
  }

  /** Luz que acompanha um objeto (halo do jogador, projéteis); `r` pode ser lido a cada quadro (0 = apagada); `dy` sobe o centro */
  follow(target: { x: number; y: number }, r: number | (() => number), dy = 0) {
    this.followers.push({ target, r, dy });
  }

  /** Halo do jogador (origem nos pés) */
  followPlayer(player: { x: number; y: number }) {
    this.follow(player, PLAYER_LIGHT_R, PLAYER_LIGHT_DY);
  }

  /** Clarão curto (disparo, explosão) que apaga sozinho */
  flash(x: number, y: number, r: number, life: number) {
    this.flashes.push({ x, y, r, t: this.scene.time.now, life });
  }

  private drawUnfollowed() {
    if (!(this.cam as unknown as { _follow: unknown })._follow) this.draw();
  }

  private draw() {
    const v = this.cam.worldView;
    const w = Math.ceil(v.width) + 2;
    const h = Math.ceil(v.height) + 2;
    if (!this.rt || this.rt.width !== w || this.rt.height !== h) {
      this.rt?.destroy();
      this.rt = this.scene.add.renderTexture(0, 0, w, h).setOrigin(0).setDepth(LIGHT_DEPTH).setRenderMode('all');
    }
    const ox = Math.floor(v.x);
    const oy = Math.floor(v.y);
    const rt = this.rt.setPosition(ox, oy);
    const now = this.scene.time.now;
    rt.clear().fill(DARK, this.darkness);

    const hole = (x: number, y: number, r: number, alpha = 1) => {
      if (x + r < ox || x - r > ox + w || y + r < oy || y - r > oy + h) return;
      rt.stamp('light', undefined, x - ox, y - oy, { scale: r / TEX_R, alpha, blendMode: Phaser.BlendModes.ERASE });
    };
    for (const l of this.lights) hole(l.x, l.y, l.r * (1 + Math.sin(now / 90 + l.phase) * FLICKER));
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
