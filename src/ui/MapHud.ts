import Phaser from 'phaser';
import { UI_HEIGHT, UI_WIDTH } from '../config';
import { device } from '../controls/device';
import { actOf, mapName } from '../data/rooms';
import { UI_CLICK } from '../systems/Input';
import { getMinimap, MAP_COLORS } from '../systems/Minimap';
import { getSetting, MINIMAP_MODES, setSetting, type MinimapMode } from '../systems/Settings';
import { HUD_PHASE, type HudPhase } from './hud';
import { diamond } from './ornaments';
import { accentOf, dim, panel } from './panel';
import { clock } from './PhaseMap';
import { INK, piece, write } from './type';
import { isTyping } from './typing';

/** Janela de blocos em volta do jogador, no canto (um bloco por unidade) */
const MINI = { w: 48, h: 28, x: UI_WIDTH - 7 - 48, y: 7 } as const;
const EYE = { x: MINI.x - 9, y: MINI.y + 4 } as const;
/** O que fica embaixo do minimapa começa aqui */
export const RIGHT_COLUMN = { x: UI_WIDTH - 6, y: MINI.y + MINI.h + 9 } as const;
/** Transparência no modo parcial */
const PARTIAL = 0.35;
/** Mapa inteiro (M): área máxima */
const FULL = { w: 288, h: 112, y: 88 } as const;

/** Minimapa no canto, o botão que o esmaece e o mapa inteiro da fase (M) */
export class MapHud {
  private frame: Phaser.GameObjects.Graphics;
  private mini: Phaser.GameObjects.Image;
  private eye: Phaser.GameObjects.Image;
  private zone: Phaser.GameObjects.Zone;
  /** O minimapa como botão: com o dedo, abre o mapa inteiro */
  private window: Phaser.GameObjects.Zone;
  private mode: MinimapMode = getSetting('minimap');
  private key = '';
  private full: Phaser.GameObjects.Container | null = null;
  private open = false;
  /** O ponteiro está em cima do botão (a mira some) */
  hover = false;
  /** O mapa inteiro está aberto (o resto do HUD some) */
  get whole() {
    return this.open;
  }

  constructor(
    private scene: Phaser.Scene,
    hud: Phaser.GameObjects.Layer,
  ) {
    this.frame = scene.add.graphics();
    this.mini = scene.add.image(0, 0, 'pixel').setOrigin(0).setVisible(false);
    this.eye = piece(scene, EYE.x, EYE.y, 'olho-visible').setVisible(false);
    hud.add([this.frame, this.mini, this.eye]);
    this.zone = scene.add
      .zone(EYE.x, EYE.y, 13, 12)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => (this.hover = true))
      .on('pointerout', () => (this.hover = false))
      .on('pointerdown', () => {
        scene.game.events.emit(UI_CLICK); // o clique não vira tiro
        this.mode = MINIMAP_MODES[(MINIMAP_MODES.indexOf(this.mode) + 1) % MINIMAP_MODES.length];
        setSetting('minimap', this.mode);
      });
    this.window = scene.add
      .zone(MINI.x + MINI.w / 2, MINI.y + MINI.h / 2, MINI.w + 6, MINI.h + 8)
      .setInteractive()
      .on('pointerdown', (p: Phaser.Input.Pointer) => p.wasTouch && this.mini.visible && this.toggle(true));
    scene.input.keyboard!.on('keydown-M', () => {
      if (isTyping() || !scene.scene.isVisible()) return;
      this.toggle();
    });
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => (this.full = null));
  }

  /** Abre ou fecha o mapa inteiro */
  toggle(on = !this.open) {
    const mm = getMinimap();
    this.open = on && !!mm;
    this.full?.destroy();
    this.full = this.open ? this.spread() : null;
    if (mm) mm.wantFull = this.open;
  }

  update() {
    const mm = getMinimap();
    const { frame, mini, eye, zone } = this;
    if (!mm) {
      if (this.open) this.toggle(false);
      this.key = '';
      this.hover = false;
      mini.setVisible(false);
      eye.setVisible(false);
      frame.clear();
      zone.disableInteractive();
      this.window.disableInteractive();
      return;
    }
    if (mm.key !== this.key) {
      this.key = mm.key;
      mini.setTexture(mm.key);
      zone.setInteractive({ useHandCursor: true });
      this.window.setInteractive();
      // A fase mudou com o mapa aberto
      if (this.open) this.toggle(true);
    }
    // Recorte em volta do jogador (a imagem se desloca para o recorte cair dentro da moldura)
    const [cw, ch] = [Math.min(MINI.w, mm.w), Math.min(MINI.h, mm.h)];
    const cx = Phaser.Math.Clamp(Math.round(mm.focusX - cw / 2), 0, mm.w - cw);
    const cy = Phaser.Math.Clamp(Math.round(mm.focusY - ch / 2), 0, mm.h - ch);
    const [ox, oy] = [MINI.x + Math.floor((MINI.w - cw) / 2), MINI.y + Math.floor((MINI.h - ch) / 2)];
    const show = !this.open && this.mode !== 'hidden';
    const alpha = this.mode === 'partial' ? PARTIAL : 1;
    mini
      .setCrop(cx, cy, cw, ch)
      .setPosition(ox - cx, oy - cy)
      .setVisible(show)
      .setAlpha(alpha);
    eye
      .setFrame(`olho-${this.mode}`)
      .setVisible(!this.open)
      .setAlpha(this.hover ? 1 : 0.7);
    frame.clear().setVisible(show).setAlpha(alpha);
    const { x, y, w, h } = MINI;
    frame.fillStyle(0x07050a, 0.6).fillRect(x - 1.5, y - 1.5, w + 3, h + 3);
    frame.fillStyle(INK.iron);
    frame.fillRect(x - 1.5, y - 2, w + 3, 0.5).fillRect(x - 1.5, y + h + 1.5, w + 3, 0.5);
    frame.fillRect(x - 2, y - 1.5, 0.5, h + 3).fillRect(x + w + 1.5, y - 1.5, 0.5, h + 3);
    for (const [dx, dy] of [
      [x - 1.75, y - 1.75],
      [x + w + 1.75, y - 1.75],
      [x - 1.75, y + h + 1.75],
      [x + w + 1.75, y + h + 1.75],
    ]) {
      frame.fillStyle(0x08060a);
      diamond(frame, dx, dy, 2.75);
      frame.fillStyle(0x9a8f86);
      diamond(frame, dx, dy, 1.5);
    }
  }

  /** O mapa inteiro, com o nome da fase, os números dela e o que cada cor quer dizer */
  private spread() {
    const { scene } = this;
    const mm = getMinimap()!;
    const phase = scene.registry.get(HUD_PHASE) as HudPhase | null | undefined;
    const act = phase ? actOf(phase.room) : 1;
    const accent = accentOf(act);
    const scale = Math.max(1, Math.floor(Math.min(FULL.w / mm.fullW, FULL.h / mm.fullH) * 2) / 2);
    const [w, h] = [mm.fullW * scale, mm.fullH * scale];
    const [x, y] = [Math.round(UI_WIDTH - w) / 2, Math.round(FULL.y * 2 - h) / 2];
    const parts: Phaser.GameObjects.GameObject[] = [
      dim(scene, 0.72),
      panel(scene, x - 7, y - 7, w + 14, h + 14, act, 0.9),
      scene.add.image(x, y, mm.fullKey).setOrigin(0).setScale(scale),
      write(scene, UI_WIDTH / 2, 13, phase ? mapName(phase.room).toUpperCase() : 'MAPA', { face: 'titulo', color: accent, align: 0.5 }),
    ];
    if (phase) {
      const s = phase.stats();
      const rows: [string, string, boolean][] = [
        ['ampulheta', clock(s.timeMs), false],
        ['caveira', `${s.kills}/${s.enemies}`, s.kills >= s.enemies],
        ['segredo', `${s.secrets}/${s.totalSecrets}`, s.secrets >= s.totalSecrets],
      ];
      let at = 20;
      for (const [icon, text, full] of rows) {
        const label = write(scene, at + 8, 167, text, { color: full ? accent : INK.bone });
        parts.push(piece(scene, at, 167, icon), label);
        at += label.width + 22;
      }
    }
    const legend = scene.add.graphics();
    parts.push(legend);
    let right = UI_WIDTH - 16;
    const marks: [string, number][] = phase
      ? [
          ['saída', MAP_COLORS.exit],
          ['portão', MAP_COLORS.gate],
          ['altar', MAP_COLORS.save],
          ['você', MAP_COLORS.me],
        ]
      : [['você', MAP_COLORS.me]];
    for (const [text, color] of marks) {
      const label = write(scene, right, 167, text, { color: INK.dim, align: 1 });
      parts.push(label);
      right -= label.width + 5;
      legend.fillStyle(0x08060a).fillRect(right - 1.5, 165, 4, 4);
      legend.fillStyle(color).fillRect(right - 1, 165.5, 3, 3);
      right -= 9;
    }
    // Com o dedo, tocar em qualquer lugar fecha
    if (device() === 'touch') {
      const all = scene.add.zone(0, 0, UI_WIDTH, UI_HEIGHT).setOrigin(0).setInteractive();
      parts.push(all.on('pointerdown', () => this.toggle(false)));
    }
    return scene.add.container(0, 0, parts).setDepth(5);
  }
}
