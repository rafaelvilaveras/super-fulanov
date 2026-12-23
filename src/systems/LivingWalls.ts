import Phaser from 'phaser';
import { sceneTexture, type SceneData } from '../art/scenes';
import { play } from './Audio';

// Partes vivas do cenário (Covil): olhos na parede, que se abrem quando o jogador chega perto, o seguem e piscam; e o
// coração, que bate mais depressa a cada forma do chefe e para quando ele morre. Desenho: scripts/art/scene/flesh.mjs.

/** Logo acima do cenário, atrás das chamas e dos personagens */
const DEPTH = -29.5;

/** Olho: a que distância (px) se abre e se fecha; de quanto em quanto muda de direção e pisca (ms); tempo de cada quadro da pálpebra */
const EYE = { opens: 280, closes: 420, look: [90, 260], blink: [1800, 6000], lid: 55 } as const;
/** Quadros do olho: as 9 direções (linha por linha), meio fechado e fechado */
const HALF_SHUT = 9;
const SHUT = 10;
/** Aberto, na conta de passos da pálpebra (0 = fechado, 1 = meio) */
const OPEN = 2;

/** Coração: ms por quadro, quanto cada um está contraído (BEAT em flesh.mjs) e em qual o som começa */
const HEART = { ms: 115, beat: [0, 0.4, 1, 0.5, 0.72, 0.36, 0.14, 0.04, 0, 0], thump: 1 } as const;
/** Pressa do coração em cada forma do chefe (antes da luta, a primeira) */
const PACE = [1, 1.2, 1.5];
/** Chefe morto: em quanto tempo (ms) o coração para e os olhos se fecham */
const DYING_MS = 3600;

const between = Phaser.Math.FloatBetween;
type Spot = { x: number; y: number };

/** Imagem com normais (um Slab do Backdrop) e quanto a luz dela está acesa (0 a pouco mais de 1) */
export interface LivingPart extends Spot {
  image: Phaser.GameObjects.Image;
  normals: string;
  glow: number;
}
abstract class Part implements LivingPart {
  glow = 0;
  constructor(
    readonly image: Phaser.GameObjects.Image,
    readonly normals: string,
    readonly x: number,
    readonly y: number,
  ) {}
  abstract update(delta: number, target?: Spot): void;
  /** O chefe morreu; `now` = já estava morto quando a fase começou */
  abstract calm(now: boolean): void;
}

class Eye extends Part {
  private awake = false;
  private dead = false;
  private lid = 0;
  private lidIn = 0;
  private lookIn = 0;
  private blinkIn = between(...EYE.blink);
  private gaze = 4;

  update(delta: number, target?: Spot) {
    if (target && !this.dead) {
      const [dx, dy] = [target.x - this.x, target.y - this.y];
      const d = Math.hypot(dx, dy);
      this.awake = d < (this.awake ? EYE.closes : EYE.opens);
      this.lookIn -= delta;
      if (this.lookIn < 0) {
        this.lookIn = between(...EYE.look);
        // Em cima do olho, ele olha para a frente
        const side = (v: number) => (d < this.image.width * 0.6 || Math.abs(v) < d * 0.38 ? 0 : Math.sign(v));
        this.gaze = (side(dy) + 1) * 3 + side(dx) + 1;
      }
    }
    this.blinkIn -= delta;
    this.lidIn -= delta;
    if (this.lidIn < 0) {
      this.lidIn = EYE.lid;
      const want = this.awake && this.blinkIn > 0 ? OPEN : 0;
      this.lid += Math.sign(want - this.lid);
      if (!this.lid && this.blinkIn <= 0) this.blinkIn = between(...EYE.blink);
    }
    this.image.setFrame(this.lid === OPEN ? this.gaze : this.lid ? HALF_SHUT : SHUT);
    this.glow = this.lid / OPEN;
  }

  calm(now: boolean) {
    const shut = () => ((this.dead = true), (this.awake = false));
    if (now) shut();
    else this.image.scene.time.delayedCall(between(0, DYING_MS), shut);
  }
}

class Heart extends Part {
  /** Quadros já batidos (com fração) */
  private phase = 0;
  pace = PACE[0];
  private dying = false;

  update(delta: number) {
    if (this.dying) this.pace = Math.max(0, this.pace - delta / DYING_MS);
    const n = HEART.beat.length;
    const before = Math.floor(this.phase);
    this.phase += (delta / HEART.ms) * this.pace;
    const now = Math.floor(this.phase);
    // Parando: só descansa quando chega ao fim da batida
    const frame = this.dying && this.pace < 0.12 ? 0 : now % n;
    if (now !== before && frame === HEART.thump) play('omen.pulse', this);
    this.image.setFrame(frame);
    // A luz acompanha a contração, sem degraus entre os quadros
    const next = HEART.beat[(now + 1) % n];
    const beat = HEART.beat[now % n] + (next - HEART.beat[now % n]) * (this.phase % 1);
    const life = this.dying ? Math.min(1, this.pace) : 1;
    this.glow = 0.14 + life * (0.34 + 0.78 * beat);
  }

  calm(now: boolean) {
    this.dying = true;
    if (now) this.pace = 0;
  }
}

/** Todas as partes vivas de uma fase */
export class LivingWalls {
  readonly parts: Part[];
  private target?: Spot;

  constructor(scene: Phaser.Scene, room: string, { living, livingSheets }: SceneData) {
    this.parts = living.map(([x, y, i]) => {
      const {
        kind,
        frame: [w, h],
      } = livingSheets[i];
      const image = scene.add
        .image(x - w / 2, y - h / 2, sceneTexture(room, `l${i}`), kind === 'eye' ? SHUT : 0)
        .setOrigin(0)
        .setDepth(DEPTH);
      return new (kind === 'eye' ? Eye : Heart)(image, sceneTexture(room, `ln${i}`), x, y);
    });
    if (!this.parts.length) return;
    const { UPDATE, SHUTDOWN } = Phaser.Scenes.Events;
    scene.events.on(UPDATE, this.update, this);
    scene.events.once(SHUTDOWN, () => scene.events.off(UPDATE, this.update, this));
  }

  /** A parte viva que ilumina a partir de (x, y) */
  at(x: number, y: number) {
    return this.parts.find((p) => p.x === x && p.y === y);
  }
  /** Quem os olhos seguem */
  watch(target: Spot) {
    this.target = target;
  }
  /** O chefe mudou para a forma `form` (1 a 3): o coração dispara */
  quicken(form: number) {
    for (const p of this.parts) if (p instanceof Heart) p.pace = PACE[form - 1];
  }
  /** O chefe morreu: o coração para e os olhos se fecham, um a um (`now` = de uma vez, se ele já estava morto) */
  calm(now = false) {
    for (const p of this.parts) p.calm(now);
  }

  private update(_time: number, delta: number) {
    for (const p of this.parts) p.update(delta, this.target);
  }
}
