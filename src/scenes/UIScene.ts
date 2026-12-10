import Phaser from 'phaser';
import { COLORS, UI_HEIGHT, UI_WIDTH } from '../config';
import { POWERS } from '../data/items';
import { weaponTexture } from '../art/sprites';
import { SLOT_ORDER, slotRank, weaponName, WEAPONS, type WeaponId } from '../data/weapons';
import { UI_CLICK } from '../systems/Input';
import { HUD_BOSS, type HudBoss } from '../entities/enemies/Abomination';
import { getMinimap } from '../systems/Minimap';
import { getSetting, MINIMAP_MODES, setSetting, type MinimapMode } from '../systems/Settings';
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
import { isTyping } from '../ui/typing';

/** Evento global para mostrar uma mensagem no HUD: `game.events.emit(TOAST, título, dica?)` */
export const TOAST = 'toast';

const BAR_W = 50;
/** Faixa de armas reduzida: um tracinho por arma, colado na borda de baixo (quase não ocupa tela) */
const TICK_W = 4;
const TICK_GAP = 6;
/** Ao trocar de arma, a selecionada aparece em cima dos tracinhos por este tempo e some */
const WEAPON_POP_MS = 1200;
/** Minimapa no canto superior direito: janela de blocos em volta do jogador (1 px por bloco) */
const MINI_W = 48;
const MINI_H = 28;
const MINI_X = UI_WIDTH - 6 - MINI_W;
const MINI_Y = 6;
/** Botão à esquerda do minimapa: alterna visível → parcial → invisível */
const BTN = 8;
const BTN_X = MINI_X - BTN - 3;
const BTN_Y = MINI_Y;
/** Transparência do minimapa no modo parcial */
const PARTIAL_ALPHA = 0.35;
/** Poderes ativos e lista de abates ficam abaixo do minimapa */
const RIGHT_COL_Y = MINI_Y + MINI_H + 5;
/** Mapa inteiro (M): área máxima na tela */
const FULL_W = 280;
const FULL_H = 140;

/** HUD desenhado por cima do jogo, em uma cena paralela. */
export class UIScene extends Phaser.Scene {
  private bars!: Phaser.GameObjects.Graphics;
  private hpText!: Phaser.GameObjects.Text;
  /** Contador de quadros por segundo (canto de baixo, à direita) */
  private fpsText!: Phaser.GameObjects.Text;
  private fpsTimer = 0;
  private armorText!: Phaser.GameObjects.Text;
  private weaponText!: Phaser.GameObjects.Text;
  private strip!: Phaser.GameObjects.Graphics;
  /** Arma selecionada que aparece ao trocar (ícone + tecla, nome e munição) */
  private pop!: Phaser.GameObjects.Container;
  private popIcon!: Phaser.GameObjects.Image;
  private popText!: Phaser.GameObjects.Text;
  private popTimer?: Phaser.Time.TimerEvent;
  private lastWeapon: WeaponId | null = null;
  private lastLevel = 0;
  private powersText!: Phaser.GameObjects.Text;
  private matchText!: Phaser.GameObjects.Text;
  private feedText!: Phaser.GameObjects.Text;
  private feed: { text: string; until: number }[] = [];
  private board!: Phaser.GameObjects.Text;
  private tab!: Phaser.Input.Keyboard.Key;
  private toastTitle!: Phaser.GameObjects.Text;
  private toastHint!: Phaser.GameObjects.Text;
  private toastTimer?: Phaser.Time.TimerEvent;
  private bossBar!: Phaser.GameObjects.Graphics;
  private bossName!: Phaser.GameObjects.Text;
  private miniFrame!: Phaser.GameObjects.Graphics;
  private mini!: Phaser.GameObjects.Image;
  private full!: Phaser.GameObjects.Container;
  private fullMap!: Phaser.GameObjects.Image;
  private fullFrame!: Phaser.GameObjects.Graphics;
  private miniBtn!: Phaser.GameObjects.Graphics;
  private miniBtnZone!: Phaser.GameObjects.Zone;
  private miniMode: MinimapMode = getSetting('minimap');
  private mapKey = '';
  private mapOpen = false;

  constructor() {
    super('UI');
  }

  create() {
    // A cena é reaproveitada entre partidas: os campos não voltam ao valor inicial sozinhos
    this.lastWeapon = null;
    this.lastLevel = 0;
    this.popTimer = undefined;
    this.feed = [];
    this.mapKey = '';
    this.mapOpen = false;
    fixedCamera(this);
    const small = { ...TEXT_STYLE, fontSize: '8px' };

    this.bars = this.add.graphics();
    this.hpText = this.add.text(8 + BAR_W + 4, 4, '', small);
    this.armorText = this.add.text(8 + BAR_W + 4, 13, '', { ...small, color: '#73eff7' });
    this.weaponText = this.add.text(8, 22, '', small);
    this.strip = this.add.graphics();
    this.matchText = this.add.text(UI_WIDTH / 2, 4, '', { ...small, align: 'center' }).setOrigin(0.5, 0);
    this.fpsText = this.add.text(UI_WIDTH - 3, UI_HEIGHT - 2, '', { ...small, fontSize: '6px', strokeThickness: 2 }).setOrigin(1, 1);
    this.feedText = this.add.text(UI_WIDTH - 6, RIGHT_COL_Y + 48, '', { ...small, fontSize: '7px', align: 'right' }).setOrigin(1, 0);
    this.board = this.add
      .text(UI_WIDTH / 2, UI_HEIGHT / 2, '', { ...small, align: 'left', backgroundColor: '#1a1c2ccc', padding: { x: 8, y: 6 } })
      .setOrigin(0.5)
      .setVisible(false);
    this.tab = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.TAB);
    this.powersText = this.add.text(UI_WIDTH - 6, RIGHT_COL_Y, '', { ...small, align: 'right' }).setOrigin(1, 0);
    // Arma selecionada (aparece só ao trocar): fundo, ícone e texto, logo acima dos tracinhos
    const popBg = this.add.graphics().fillStyle(0x000000, 0.55).fillRoundedRect(-44, -9, 88, 13, 3);
    this.popIcon = this.add.image(-30, -2.5, 'pixel');
    this.popText = this.add.text(-16, -2.5, '', { ...small, fontSize: '6px', strokeThickness: 2 }).setOrigin(0, 0.5);
    this.pop = this.add.container(UI_WIDTH / 2, UI_HEIGHT - 8, [popBg, this.popIcon, this.popText]).setAlpha(0);

    // Minimapa (a textura é desenhada pela cena do jogo)
    this.miniFrame = this.add.graphics();
    this.mini = this.add.image(MINI_X, MINI_Y, 'pixel').setOrigin(0).setVisible(false);
    this.miniBtn = this.add.graphics();
    this.miniBtnZone = this.add
      .zone(BTN_X - 1, BTN_Y - 1, BTN + 2, BTN + 2)
      .setOrigin(0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        this.game.events.emit(UI_CLICK); // o clique não vira tiro
        this.miniMode = MINIMAP_MODES[(MINIMAP_MODES.indexOf(this.miniMode) + 1) % MINIMAP_MODES.length];
        setSetting('minimap', this.miniMode);
      });
    this.fullFrame = this.add.graphics();
    this.fullMap = this.add.image(0, 0, 'pixel').setOrigin(0);
    this.full = this.add
      .container(0, 0, [
        this.add.rectangle(0, 0, UI_WIDTH, UI_HEIGHT, 0x000000, 0.7).setOrigin(0),
        this.fullFrame,
        this.fullMap,
        this.add.text(UI_WIDTH / 2, 8, 'MAPA', { ...TEXT_STYLE, fontSize: '10px', color: '#ffcd75' }).setOrigin(0.5, 0),
        this.add.text(UI_WIDTH / 2, UI_HEIGHT - 8, 'M fecha', { ...small, fontSize: '6px', color: '#94b0c2' }).setOrigin(0.5, 1),
      ])
      .setVisible(false);
    this.input.keyboard!.on('keydown-M', () => {
      if (isTyping()) return;
      this.mapOpen = !this.mapOpen && !!getMinimap();
    });

    this.toastTitle = this.add
      .text(UI_WIDTH / 2, UI_HEIGHT / 2 - 30, '', { ...TEXT_STYLE, fontSize: '12px', color: '#ffcd75' })
      .setOrigin(0.5);
    this.toastHint = this.add.text(UI_WIDTH / 2, UI_HEIGHT / 2 - 16, '', small).setOrigin(0.5);

    const onVitals = () => this.drawVitals();
    const onArsenal = () => this.drawArsenal();
    const onPowers = () => this.drawPowers();
    const onMatch = () => this.drawMatch();
    const onBoss = () => this.drawBoss();
    const onFeed = (text: string) => this.feed.push({ text, until: this.time.now + 5000 });
    const onToast = (title: string, hint = '') => this.showToast(title, hint);
    this.registry.events.on(`changedata-${HUD_VITALS}`, onVitals);
    this.registry.events.on(`changedata-${HUD_ARSENAL}`, onArsenal);
    this.registry.events.on(`changedata-${HUD_POWERS}`, onPowers);
    this.registry.events.on(`changedata-${HUD_MATCH}`, onMatch);
    this.registry.events.on(`changedata-${HUD_BOSS}`, onBoss);
    this.game.events.on(FEED, onFeed);
    this.game.events.on(TOAST, onToast);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.registry.events.off(`changedata-${HUD_VITALS}`, onVitals);
      this.registry.events.off(`changedata-${HUD_ARSENAL}`, onArsenal);
      this.registry.events.off(`changedata-${HUD_POWERS}`, onPowers);
      this.registry.events.off(`changedata-${HUD_MATCH}`, onMatch);
      this.registry.events.off(`changedata-${HUD_BOSS}`, onBoss);
      this.game.events.off(FEED, onFeed);
      this.game.events.off(TOAST, onToast);
    });
    // Barra do chefe: topo, no meio
    this.bossBar = this.add.graphics();
    this.bossName = this.add.text(UI_WIDTH / 2, 16, '', { ...small, color: '#e0646a' }).setOrigin(0.5, 0);
    this.drawVitals();
    this.drawArsenal();
    this.drawPowers();
    this.drawMatch();
    this.drawBoss();
  }

  private drawBoss() {
    const b = this.registry.get(HUD_BOSS) as HudBoss | null | undefined;
    const g = this.bossBar.clear();
    this.bossName.setVisible(!!b);
    if (!b) return;
    this.bossName.setText(b.name);
    const w = 160;
    const x = (UI_WIDTH - w) / 2;
    const y = 27;
    g.fillStyle(0x000000, 0.7).fillRect(x - 1, y - 1, w + 2, 6);
    g.fillStyle(COLORS.barEmpty).fillRect(x, y, w, 4);
    g.fillStyle(0xa8323a).fillRect(x, y, (w * b.hp) / b.max, 4);
    g.fillStyle(0xe0646a).fillRect(x, y, (w * b.hp) / b.max, 1);
    // marcas das fases (2/3 e 1/3)
    g.fillStyle(0x000000, 0.8).fillRect(x + w / 3, y, 1, 4).fillRect(x + (2 * w) / 3, y, 1, 4);
  }

  update(_time: number, delta: number) {
    // FPS: atualiza 4 vezes por segundo (verde ≥ 55, amarelo ≥ 30, vermelho abaixo)
    this.fpsTimer -= delta;
    if (this.fpsTimer <= 0) {
      this.fpsTimer = 250;
      const fps = Math.round(this.game.loop.actualFps);
      this.fpsText.setText(`${fps} FPS`).setColor(fps >= 55 ? '#38b764' : fps >= 30 ? '#ffcd75' : '#b13e53');
    }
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
      this.miniBtn.clear();
      this.miniBtnZone.setVisible(false).disableInteractive();
      this.full.setVisible(false);
      return;
    }
    this.miniBtnZone.setVisible(true).setInteractive({ useHandCursor: true });
    this.drawMiniButton();
    if (mm.key !== this.mapKey) {
      this.mapKey = mm.key;
      this.mini.setTexture(mm.key);
      this.fullMap.setTexture(mm.fullKey);
      // Mapa inteiro (na campanha, o mundo todo): maior escala inteira que cabe, centralizado
      const { fullW: w, fullH: h } = mm;
      const scale = Math.max(1, Math.floor(Math.min(FULL_W / w, FULL_H / h)));
      const x = Math.round((UI_WIDTH - w * scale) / 2);
      const y = Math.round((UI_HEIGHT - h * scale) / 2);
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
    const show = !this.mapOpen && this.miniMode !== 'hidden';
    const alpha = this.miniMode === 'partial' ? PARTIAL_ALPHA : 1;
    this.mini.setCrop(cx, cy, cw, ch).setPosition(ox - cx, oy - cy).setVisible(show).setAlpha(alpha);
    this.miniFrame
      .clear()
      .fillStyle(0x000000, 0.5)
      .fillRect(MINI_X, MINI_Y, MINI_W, MINI_H)
      .lineStyle(1, 0x94b0c2, 0.8)
      .strokeRect(MINI_X - 0.5, MINI_Y - 0.5, MINI_W + 1, MINI_H + 1)
      .setVisible(show)
      .setAlpha(alpha);
    this.full.setVisible(this.mapOpen);
  }

  /** Ícone do botão do minimapa: quadrado cheio (visível), metade (parcial) ou só a borda (invisível) */
  private drawMiniButton() {
    const g = this.miniBtn.clear().setVisible(!this.mapOpen);
    g.fillStyle(0x000000, 0.6).fillRect(BTN_X, BTN_Y, BTN, BTN);
    g.lineStyle(1, 0x94b0c2, 0.9).strokeRect(BTN_X + 0.5, BTN_Y + 0.5, BTN - 1, BTN - 1);
    const inner = BTN - 4;
    if (this.miniMode === 'visible') g.fillStyle(0x94b0c2).fillRect(BTN_X + 2, BTN_Y + 2, inner, inner);
    else if (this.miniMode === 'partial') g.fillStyle(0x94b0c2, 0.45).fillRect(BTN_X + 2, BTN_Y + 2, inner, inner);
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

  private tickX(slot: number) {
    return UI_WIDTH / 2 - (SLOT_ORDER.length * TICK_GAP) / 2 + (slotRank(slot) - 1) * TICK_GAP;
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
    this.weaponText.setText(`${weaponName(a.current, current?.level)}${ammo}`);

    // Faixa reduzida: um tracinho por arma (dourado e mais alto = em mãos; apagado = sem munição; quase invisível = não tem)
    if (a.weapons.length > 1) {
      for (const slot of SLOT_ORDER) {
        // Tecla com duas armas (Pistola e Serra): mostra a que está em mãos
        const w = a.weapons.find((x) => WEAPONS[x.id].slot === slot && x.id === a.current) ?? a.weapons.find((x) => WEAPONS[x.id].slot === slot);
        const x = this.tickX(slot);
        if (w?.id === a.current) g.fillStyle(0xffcd75, 0.95).fillRect(x, UI_HEIGHT - 4, TICK_W, 3);
        else if (w) g.fillStyle(w.ammo > 0 ? 0x94b0c2 : 0x566c86, 0.7).fillRect(x, UI_HEIGHT - 3, TICK_W, 2);
        else g.fillStyle(0x333c57, 0.45).fillRect(x, UI_HEIGHT - 2, TICK_W, 1);
      }
    }

    // Trocou de arma: mostra a selecionada um instante (na primeira vez, ao entrar no mapa, não)
    // (subir de nível também mostra: o desenho mudou)
    const level = current?.level ?? 0;
    if (this.lastWeapon !== null && (this.lastWeapon !== a.current || this.lastLevel !== level)) this.popWeapon(a.current, current?.ammo ?? 0, level);
    else if (this.lastWeapon === a.current && this.pop.alpha > 0) this.popText.setText(this.popLabel(a.current, current?.ammo ?? 0, level));
    this.lastWeapon = a.current;
    this.lastLevel = level;
  }

  private popLabel(id: WeaponId, ammo: number, level: number) {
    const def = WEAPONS[id];
    return `${def.slot} ${weaponName(id, level).toUpperCase()}${ammo === Infinity ? '' : `  ${ammo}`}`;
  }

  /** A arma selecionada aparece em cima dos tracinhos e some depois de WEAPON_POP_MS */
  private popWeapon(id: WeaponId, ammo: number, level: number) {
    this.popIcon.setTexture(weaponTexture(id, level));
    this.popIcon.setScale(Math.min(0.5, 22 / this.popIcon.width, 10 / this.popIcon.height));
    this.popText.setText(this.popLabel(id, ammo, level));
    this.tweens.killTweensOf(this.pop);
    this.pop.setAlpha(1);
    this.popTimer?.remove();
    this.popTimer = this.time.delayedCall(WEAPON_POP_MS, () => {
      this.tweens.add({ targets: this.pop, alpha: 0, duration: 300 });
    });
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
