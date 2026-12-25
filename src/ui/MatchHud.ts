import type Phaser from 'phaser';
import { weaponTexture } from '../art/sprites';
import { UI_WIDTH } from '../config';
import type { WeaponId } from '../data/weapons';
import type { FeedLine, HudMatch } from './hud';
import { panel } from './panel';
import { scoreTable } from './scoreTable';
import { INK, piece, PX, write } from './type';

const FEED_MS = 5000;
const FEED_MAX = 4;
/** Com menos tempo que isto (s), o relógio avisa */
const LAST = 30;

/** Partida do PvP: relógio e frags no alto, quem abateu quem à direita e o placar (TAB, ou o dedo no relógio) */
export class MatchHud {
  private top: Phaser.GameObjects.Container;
  private time: Phaser.GameObjects.BitmapText;
  private frags: Phaser.GameObjects.BitmapText;
  private feed: { row: Phaser.GameObjects.Container; left: number }[] = [];
  private board: Phaser.GameObjects.Container | null = null;
  private match: HudMatch | null = null;
  private t = 0;
  /** O dedo está no relógio */
  private pressed = false;

  constructor(
    private scene: Phaser.Scene,
    private hud: Phaser.GameObjects.Layer,
    /** Onde começa a lista de abates (acaba à direita, em x) */
    private at: { x: number; y: number },
  ) {
    const cx = UI_WIDTH / 2;
    const back = scene.add.graphics();
    for (let d = 0; d < 56; d += 2)
      back
        .fillStyle(0x040206, 0.6 * (1 - d / 56))
        .fillRect(cx + d, 2, 2, 14)
        .fillRect(cx - d - 2, 2, 2, 14);
    this.time = write(scene, cx - 6, 9, '', { face: 'menu', align: 1 });
    this.frags = write(scene, cx + 18, 9, '', { face: 'menu', color: INK.gold });
    this.top = scene.add
      .container(0, 0, [back, piece(scene, cx - 40, 9, 'ampulheta'), this.time, piece(scene, cx + 9, 9, 'caveira'), this.frags])
      .setVisible(false);
    hud.add(this.top);
    const letGo = () => (this.pressed = false);
    scene.add
      .zone(cx, 10, 104, 24)
      .setInteractive()
      .on('pointerdown', (p: Phaser.Input.Pointer) => (this.pressed = p.wasTouch))
      .on('pointerup', letGo)
      .on('pointerout', letGo);
  }

  show(m: HudMatch | null | undefined) {
    this.match = m ?? null;
    this.top.setVisible(!!m);
    if (m) {
      this.time.setText(`${Math.floor(m.timeLeft / 60)}:${String(m.timeLeft % 60).padStart(2, '0')}`);
      this.frags.setText(`${m.rows.find((r) => r.id === m.me)?.frags ?? 0}/${m.fragLimit}`);
    }
    if (this.board) this.table(true);
  }

  /** Mais uma linha na lista de abates */
  tell(line: FeedLine) {
    const { scene } = this;
    const row = scene.add.container();
    if (typeof line === 'string') row.add(write(scene, 0, 0, line, { color: INK.dim, align: 1 }));
    else {
      const victim = write(scene, 0, 0, line.victim, { color: line.mine === 'death' ? 0xff6a5a : INK.bone, align: 1 });
      const icon = scene.add.image(0, 0, weaponTexture(line.weapon as WeaponId, 0, ''));
      icon.setScale(Math.min(PX, 20 / icon.width, 8 / icon.height));
      icon.setX(Math.round(-victim.width - 5 - icon.displayWidth / 2));
      const killer = write(scene, icon.x - icon.displayWidth / 2 - 5, 0, line.killer, {
        color: line.mine === 'kill' ? INK.gold : INK.bone,
        align: 1,
      });
      row.add([killer, icon, victim]);
    }
    this.hud.add(row);
    this.feed.push({ row, left: FEED_MS });
    while (this.feed.length > FEED_MAX) this.feed.shift()!.row.destroy();
  }

  /** Devolve se o placar está aberto */
  update(delta: number, wantBoard: boolean) {
    this.t += delta;
    const m = this.match;
    const board = (wantBoard || this.pressed) && !!m;
    if (m) this.time.setTint(m.timeLeft <= LAST && Math.sin(this.t / 120) > 0 ? 0xff6a5a : INK.bone);
    this.feed = this.feed.filter((f) => {
      f.left -= delta;
      if (f.left <= 0) f.row.destroy();
      return f.left > 0;
    });
    this.feed.forEach(({ row, left }, i) => row.setPosition(this.at.x, this.at.y + i * 10).setAlpha(this.board ? 0 : Math.min(1, left / 400)));
    if (!!this.board !== board) this.table(board);
    return !!this.board;
  }

  private table(on: boolean) {
    this.board?.destroy();
    this.board = null;
    if (!on || !this.match) return;
    const { rows, me } = this.match;
    const h = 34 + rows.length * 17;
    const y = Math.round(90 - h / 2);
    this.board = this.scene.add
      .container(0, 0, [panel(this.scene, 52, y, 216, h), scoreTable(this.scene, UI_WIDTH / 2, y + 12, rows, me)])
      .setDepth(4);
  }
}
