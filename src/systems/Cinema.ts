import Phaser from 'phaser';
import type { Heat } from '../art/heat';
import type { Player } from '../entities/Player';
import { heatColor } from './Fx';
import { OVERLAY_DEPTH } from './Lighting';

// Cenas no meio do jogo (o chefe acordando, trocando de forma, morrendo): a câmera enquadra quem está em cena sem perder o
// jogador, que continua livre; as faixas pretas e o cartão com o nome são desenhados pela UIScene.

/** Eventos globais (game.events) que a UIScene escuta: faixas de cinema (ligadas ou não) e cartão com o nome */
export const CINEMA = 'cinema';
export const CARD = 'card';
export interface Card {
  title: string;
  line: string;
  color: number;
  /** Nome de um lugar: em cima, no meio (o de um chefe fica embaixo, longe do corpo dele) */
  place?: boolean;
}

/** Tempo (ms) que a câmera leva para ir e para voltar */
const EASE_MS = 520;
/** Quanto a câmera vai do jogador até o astro da cena */
const LEAN = 0.6;
/** Folga (px) entre a borda da tela e cada um dos dois */
const ROOM = { player: [60, 58], star: [120, 116] } as const;
/** Altura do meio do astro, acima dos pés */
const CHEST = 60;
/** Na luta, com o jogador mais alto que isto (px) em relação aos pés do chefe, a câmera desce para o chefe aparecer */
const HIGH = { from: 120, share: 0.55, max: 110 };

const { Clamp: clamp, Linear: mix } = Phaser.Math;
const smooth = (k: number) => k * k * (3 - 2 * k);
/** `v` a no máximo `room` de `at` */
const keep = (v: number, at: number, room: number) => clamp(v, at - room, at + room);

export class Cinema {
  /** O chefe em luta */
  private star: Phaser.GameObjects.Sprite | null = null;
  private rolling = false;
  private weight = 0;
  private dip = 0;

  constructor(
    private scene: Phaser.Scene,
    private player: Player,
    /** Quanto a câmera olha acima dos pés do jogador */
    private lookUp: number,
    /** Congela o mundo por alguns ms (peso do golpe) */
    readonly freeze: (ms: number) => void,
  ) {
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.game.events.emit(CINEMA, false));
  }

  /** Começa uma cena com `star`; depois dela, a câmera ainda o acompanha na luta */
  begin(star: Phaser.GameObjects.Sprite) {
    this.star = star;
    this.rolling = true;
    this.scene.game.events.emit(CINEMA, true);
  }

  end() {
    this.rolling = false;
    this.scene.game.events.emit(CINEMA, false);
  }

  card(title: string, line: string, heat: Heat) {
    this.scene.game.events.emit(CARD, { title, line, color: heatColor(heat) } satisfies Card);
  }

  /** Clarão na tela inteira; `force` = opacidade no começo (abaixo de 1, a cena continua aparecendo por trás) */
  flash(color: number, force: number, ms: number) {
    const { centerX, centerY, width, height } = this.scene.cameras.main.worldView;
    const sheet = this.scene.add
      .rectangle(centerX, centerY, width + 240, height + 240, color, force)
      .setDepth(OVERLAY_DEPTH + 1)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({ targets: sheet, alpha: 0, duration: ms, ease: 'Quad.easeOut', onComplete: () => sheet.destroy() });
  }

  update(delta: number) {
    const { star, player } = this;
    const step = delta / EASE_MS;
    this.weight = clamp(this.weight + (this.rolling ? step : -step), 0, 1);
    const cam = this.scene.cameras.main;
    const [x, y] = [player.x, player.y - this.lookUp];
    if (!star?.active) {
      this.star = null;
      this.dip = 0;
      cam.setFollowOffset(0, this.lookUp);
      return;
    }
    const high = clamp((star.y - player.y - HIGH.from) * HIGH.share, 0, HIGH.max);
    this.dip += (high - this.dip) * Math.min(1, delta / 260);
    const k = smooth(this.weight);
    const [hw, hh] = [cam.width / 2 / cam.zoom, cam.height / 2 / cam.zoom];
    // Os dois na tela; se não couberem, fica o astro
    const wantX = keep(keep(mix(x, star.x, LEAN), player.x, hw - ROOM.player[0]), star.x, hw - ROOM.star[0]);
    const wantY = keep(keep(mix(y, star.y - CHEST, LEAN), player.y, hh - ROOM.player[1]), star.y - CHEST, hh - ROOM.star[1]);
    cam.setFollowOffset(player.x - mix(x, wantX, k), player.y - mix(y + this.dip, wantY, k));
  }
}
