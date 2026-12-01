import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { POWERS } from '../data/items';
import { weaponTexture } from '../art/sprites';
import { WEAPONS, type WeaponId } from '../data/weapons';
import { getMinimap } from '../systems/Minimap';
import { fixedCamera } from '../systems/View';
import {
  FEED,
  HUD_ARSENAL,
  HUD_MATCH,
  HUD_POWERS,
  HUD_VITALS,
  type HudArsenal,
  type HudMatch,
  type HudPowers,
  type HudVitals,
} from '../ui/hud';
import { TEXT_STYLE } from '../ui/Menu';

/** Evento global para mostrar uma mensagem no HUD: `game.events.emit(TOAST, título, dica?)` */
export const TOAST = 'toast';

const BAR_W = 50;
/** Faixa de armas: caixas de 18 px a cada 20 px, centralizada embaixo */
const SLOT_W = 18;
const SLOT_GAP = 20;
/** Minimapa no canto inferior direito: janela de blocos em volta do jogador (1 px por bloco) */
const MINI_W = 48;
const MINI_H = 28;
const MINI_X = GAME_WIDTH - 6 - MINI_W;
const MINI_Y = GAME_HEIGHT - 6 - MINI_H;
/** Mapa inteiro (M): área máxima na tela */
const FULL_W = 280;
const FULL_H = 140;

/** HUD desenhado por cima do jogo, em uma cena paralela. */
export class UIScene extends Phaser.Scene {
  private bars!: Phaser.GameObjects.Graphics;
  private hpText!: Phaser.GameObjects.Text;
  private armorText!: Phaser.GameObjects.Text;
  private weaponText!: Phaser.GameObjects.Text;
  private strip!: Phaser.GameObjects.Graphics;
  private slotTexts: Phaser.GameObjects.Text[] = [];
  private slotIcons: Phaser.GameObjects.Image[] = [];
  private powersText!: Phaser.GameObjects.Text;
  private matchText!: Phaser.GameObjects.Text;
  private feedText!: Phaser.GameObjects.Text;
  private feed: { text: string; until: number }[] = [];
  private board!: Phaser.GameObjects.Text;
  private tab!: Phaser.Input.Keyboard.Key;
  private toastTitle!: Phaser.GameObjects.Text;
  private toastHint!: Phaser.GameObjects.Text;
  private toastTimer?: Phaser.Time.TimerEvent;
  private miniFrame!: Phaser.GameObjects.Graphics;
  private mini!: Phaser.GameObjects.Image;
  private full!: Phaser.GameObjects.Container;
  private fullMap!: Phaser.GameObjects.Image;
  private fullFrame!: Phaser.GameObjects.Graphics;
  private mapKey = '';
  private mapOpen = false;

  constructor() {
    super('UI');
  }

  create() {
    fixedCamera(this);
    const small = { ...TEXT_STYLE, fontSize: '8px' };

    this.bars = this.add.graphics();
    this.hpText = this.add.text(8 + BAR_W + 4, 4, '', small);
    this.armorText = this.add.text(8 + BAR_W + 4, 13, '', { ...small, color: '#73eff7' });
    this.weaponText = this.add.text(8, 22, '', small);
    this.strip = this.add.graphics();
    this.matchText = this.add.text(GAME_WIDTH / 2, 4, '', { ...small, align: 'center' }).setOrigin(0.5, 0);
    this.feedText = this.add.text(GAME_WIDTH - 6, 40, '', { ...small, fontSize: '7px', align: 'right' }).setOrigin(1, 0);
    this.board = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, '', { ...small, align: 'left', backgroundColor: '#1a1c2ccc', padding: { x: 8, y: 6 } })
      .setOrigin(0.5)
      .setVisible(false);
    this.tab = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.TAB);
    this.powersText = this.add.text(GAME_WIDTH - 6, 4, '', { ...small, align: 'right' }).setOrigin(1, 0);
    for (let slot = 1; slot <= 9; slot++) {
      const x = this.slotX(slot);
      this.slotIcons.push(this.add.image(x + SLOT_W / 2, GAME_HEIGHT - 11, 'pixel').setVisible(false));
      this.slotTexts.push(this.add.text(x + 1, GAME_HEIGHT - 16, String(slot), { ...small, fontSize: '5px', strokeThickness: 0 }));
    }

    // Minimapa (a textura é desenhada pela cena do jogo)
    this.miniFrame = this.add.graphics();
    this.mini = this.add.image(MINI_X, MINI_Y, 'pixel').setOrigin(0).setVisible(false);
    this.fullFrame = this.add.graphics();
    this.fullMap = this.add.image(0, 0, 'pixel').setOrigin(0);
    this.full = this.add
      .container(0, 0, [
        this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.7).setOrigin(0),
        this.fullFrame,
        this.fullMap,
        this.add.text(GAME_WIDTH / 2, 8, 'MAPA', { ...TEXT_STYLE, fontSize: '10px', color: '#ffcd75' }).setOrigin(0.5, 0),
        this.add.text(GAME_WIDTH / 2, GAME_HEIGHT - 8, 'M fecha', { ...small, fontSize: '6px', color: '#94b0c2' }).setOrigin(0.5, 1),
      ])
      .setVisible(false);
    this.input.keyboard!.on('keydown-M', () => {
      this.mapOpen = !this.mapOpen && !!getMinimap();
    });

    this.toastTitle = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 30, '', { ...TEXT_STYLE, fontSize: '12px', color: '#ffcd75' })
      .setOrigin(0.5);
    this.toastHint = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 16, '', small).setOrigin(0.5);

    const onVitals = () => this.drawVitals();
    const onArsenal = () => this.drawArsenal();
    const onPowers = () => this.drawPowers();
    const onMatch = () => this.drawMatch();
    const onFeed = (text: string) => this.feed.push({ text, until: this.time.now + 5000 });
    const onToast = (title: string, hint = '') => this.showToast(title, hint);
    this.registry.events.on(`changedata-${HUD_VITALS}`, onVitals);
    this.registry.events.on(`changedata-${HUD_ARSENAL}`, onArsenal);
    this.registry.events.on(`changedata-${HUD_POWERS}`, onPowers);
    this.registry.events.on(`changedata-${HUD_MATCH}`, onMatch);
    this.game.events.on(FEED, onFeed);
    this.game.events.on(TOAST, onToast);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.registry.events.off(`changedata-${HUD_VITALS}`, onVitals);
      this.registry.events.off(`changedata-${HUD_ARSENAL}`, onArsenal);
      this.registry.events.off(`changedata-${HUD_POWERS}`, onPowers);
      this.registry.events.off(`changedata-${HUD_MATCH}`, onMatch);
      this.game.events.off(FEED, onFeed);
      this.game.events.off(TOAST, onToast);
    });
    this.drawVitals();
    this.drawArsenal();
    this.drawPowers();
    this.drawMatch();
  }

  update() {
    // Lista de abates: some cada linha depois de 5 s (no máximo 4 na tela)
    const now = this.time.now;
    this.feed = this.feed.filter((f) => f.until > now).slice(-4);
    this.feedText.setText(this.feed.map((f) => f.text).join('\n'));
    this.board.setVisible(this.tab.isDown && !!this.registry.get(HUD_MATCH));
    this.drawMinimap();
  }

  private drawMinimap() {
    const mm = getMinimap();
    if (!mm) {
      this.mapKey = '';
      this.mapOpen = false;
      this.mini.setVisible(false);
      this.miniFrame.clear();
      this.full.setVisible(false);
      return;
    }
    if (mm.key !== this.mapKey) {
      this.mapKey = mm.key;
      this.mini.setTexture(mm.key);
      this.fullMap.setTexture(mm.fullKey);
      // Mapa inteiro (na campanha, o mundo todo): maior escala inteira que cabe, centralizado
      const { fullW: w, fullH: h } = mm;
      const scale = Math.max(1, Math.floor(Math.min(FULL_W / w, FULL_H / h)));
      const x = Math.round((GAME_WIDTH - w * scale) / 2);
      const y = Math.round((GAME_HEIGHT - h * scale) / 2);
      this.fullMap.setScale(scale).setPosition(x, y);
      this.fullFrame.clear().lineStyle(1, 0x94b0c2).strokeRect(x - 1.5, y - 1.5, w * scale + 3, h * scale + 3);
    }
    mm.wantFull = this.mapOpen;

    // Recorte em volta do jogador (a imagem se desloca para o recorte cair dentro da moldura)
    const cw = Math.min(MINI_W, mm.w);
    const ch = Math.min(MINI_H, mm.h);
    const cx = Phaser.Math.Clamp(Math.round(mm.focusX - cw / 2), 0, mm.w - cw);
    const cy = Phaser.Math.Clamp(Math.round(mm.focusY - ch / 2), 0, mm.h - ch);
    const ox = MINI_X + Math.floor((MINI_W - cw) / 2);
    const oy = MINI_Y + Math.floor((MINI_H - ch) / 2);
    this.mini.setCrop(cx, cy, cw, ch).setPosition(ox - cx, oy - cy).setVisible(!this.mapOpen);
    this.miniFrame
      .clear()
      .fillStyle(0x000000, 0.5)
      .fillRect(MINI_X, MINI_Y, MINI_W, MINI_H)
      .lineStyle(1, 0x94b0c2, 0.8)
      .strokeRect(MINI_X - 0.5, MINI_Y - 0.5, MINI_W + 1, MINI_H + 1)
      .setVisible(!this.mapOpen);
    this.full.setVisible(this.mapOpen);
  }

  private drawMatch() {
    const m = this.registry.get(HUD_MATCH) as HudMatch | null | undefined;
    if (!m) {
      this.matchText.setText('');
      this.board.setText('');
      return;
    }
    const mine = m.rows.find((r) => r.id === m.me);
    const time = `${Math.floor(m.timeLeft / 60)}:${String(m.timeLeft % 60).padStart(2, '0')}`;
    this.matchText.setText(`${time}   ${mine?.frags ?? 0}/${m.fragLimit} frags`);
    const rows = [...m.rows].sort((a, b) => b.frags - a.frags);
    const line = (r: HudMatch['rows'][number]) =>
      `${r.id === m.me ? '>' : ' '} ${r.name.padEnd(18)}${String(r.frags).padStart(5)}${String(r.deaths).padStart(8)}`;
    this.board.setText(['PLACAR              FRAGS  MORTES', ...rows.map(line)].join('\n'));
  }

  private drawPowers() {
    const powers = (this.registry.get(HUD_POWERS) as HudPowers | undefined) ?? [];
    this.powersText.setText(powers.map((p) => `${POWERS[p.id].name} ${p.seconds}`).join('\n'));
  }

  private slotX(slot: number) {
    return GAME_WIDTH / 2 - (9 * SLOT_GAP) / 2 + (slot - 1) * SLOT_GAP;
  }

  private drawVitals() {
    const v = this.registry.get(HUD_VITALS) as HudVitals | undefined;
    const g = this.bars.clear();
    if (!v) return;
    // Barra de vida: até 100 cheia; acima disso (mega-vida) a parte extra brilha por cima
    const bar = (y: number, value: number, color: number) => {
      g.fillStyle(0x000000, 0.6).fillRect(7, y - 1, BAR_W + 2, 6);
      g.fillStyle(COLORS.barEmpty).fillRect(8, y, BAR_W, 4);
      g.fillStyle(color).fillRect(8, y, (BAR_W * Math.min(100, value)) / 100, 4);
      if (value > 100) g.fillStyle(0xf4f4f4, 0.8).fillRect(8, y, (BAR_W * Math.min(100, value - 100)) / 100, 1);
    };
    bar(6, v.hp, COLORS.hp);
    this.hpText.setText(String(v.hp));
    this.armorText.setVisible(v.armor > 0);
    if (v.armor > 0) {
      bar(15, v.armor, COLORS.armor);
      this.armorText.setText(String(v.armor));
    }
  }

  private drawArsenal() {
    const a = this.registry.get(HUD_ARSENAL) as HudArsenal | undefined;
    const g = this.strip.clear();
    if (!a) return;
    const current = a.weapons.find((w) => w.id === a.current);
    const ammo = !current || current.ammo === Infinity ? '' : `  ${current.ammo}`;
    this.weaponText.setText(`${WEAPONS[a.current].name}${ammo}`);

    // Faixa de armas 1-9: só aparece quando há mais de uma arma
    const show = a.weapons.length > 1;
    this.slotTexts.forEach((t) => t.setVisible(show));
    this.slotIcons.forEach((i) => i.setVisible(false));
    if (!show) return;
    for (let slot = 1; slot <= 9; slot++) {
      const w = a.weapons.find((x) => WEAPONS[x.id].slot === slot);
      const x = this.slotX(slot);
      const y = GAME_HEIGHT - 17;
      g.fillStyle(0x000000, 0.6).fillRect(x, y, SLOT_W, 12);
      if (w) this.showIcon(slot, w.id, w.ammo > 0);
      if (w?.id === a.current) g.lineStyle(1, 0xffcd75).strokeRect(x - 0.5, y - 0.5, SLOT_W + 1, 13);
      this.slotTexts[slot - 1].setColor(w ? '#f4f4f4' : '#566c86');
    }
  }

  /** Ícone da arma na caixa */
  private showIcon(slot: number, id: WeaponId, hasAmmo: boolean) {
    const icon = this.slotIcons[slot - 1].setTexture(weaponTexture(id)).setVisible(true);
    icon.setAlpha(hasAmmo ? 1 : 0.3);
  }

  private showToast(title: string, hint: string) {
    this.toastTimer?.remove();
    this.toastTitle.setText(title).setAlpha(1);
    this.toastHint.setText(hint).setAlpha(1);
    this.toastTimer = this.time.delayedCall(2200, () => {
      this.tweens.add({ targets: [this.toastTitle, this.toastHint], alpha: 0, duration: 300 });
    });
  }
}
