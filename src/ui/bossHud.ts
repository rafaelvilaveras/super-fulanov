import Phaser from 'phaser';
import { HEAT, type Heat } from '../art/heat';
import { UI_HEIGHT, UI_WIDTH } from '../config';
import { HUD_BOSS, type HudBoss } from '../entities/enemies/FormBoss';
import { CARD, CINEMA, type Card } from '../systems/Cinema';
import { TEXT_STYLE } from './Menu';

// O que o chefe põe no HUD: a barra de vida embaixo, no meio (em cima, ela cobria a munição), as faixas de cinema das cenas
// dele e o cartão com o nome de cada forma. Medidas no espaço de UI (320x180).

const BAR = { w: 184, h: 4, y: 157 } as const;
/** O pedaço perdido fica claro por um instante (ms) e escorre (fração da barra por segundo) */
const LAG = { wait: 380, speed: 0.5 } as const;
/** Faixas de cinema: altura e tempo (ms) para entrar e sair */
const BAND = { h: 15, ms: 300 } as const;
/** Cartão: tempos (ms) para entrar, ficar e sair */
const CARD_MS = { rise: 320, stay: 1500, fall: 420 } as const;
const CARD_Y = 133;
/** Largura de cada filete ao lado do cartão */
const RULE = 74;

const { Clamp: clamp } = Phaser.Math;
const ease = (k: number) => 1 - (1 - k) ** 3;
const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
/** Cor da rampa de um calor: 1 = quase branca, 5 = quase preta */
const shade = (heat: Heat, i: number) => HEAT[heat][i][1];

export class BossHud {
  private bands: Phaser.GameObjects.Rectangle[];
  private bar: Phaser.GameObjects.Graphics;
  private name: Phaser.GameObjects.Text;
  private title: Phaser.GameObjects.Text;
  private line: Phaser.GameObjects.Text;
  private rules: Phaser.GameObjects.Graphics;
  private rolling = false;
  private open = 0;
  /** Fração da barra que ainda aparece clara, e há quanto tempo ela espera */
  private ghost = 0;
  private wait = 0;
  private card: (Card & { t: number }) | null = null;

  constructor(private scene: Phaser.Scene) {
    // As faixas ficam atrás do resto do HUD (quem chama cria isto primeiro)
    this.bands = [0, UI_HEIGHT].map((y, i) =>
      scene.add
        .rectangle(0, y, UI_WIDTH, BAND.h, 0x000000)
        .setOrigin(0, i ? 0 : 1)
        .setDepth(-1),
    );
    this.bar = scene.add.graphics();
    const text = (size: number, y: number) =>
      scene.add.text(UI_WIDTH / 2, y, '', { ...TEXT_STYLE, fontFamily: 'Georgia, "Times New Roman", serif', fontSize: `${size}px` }).setOrigin(0.5);
    this.name = text(7, BAR.y - 7);
    this.rules = scene.add.graphics().setDepth(2);
    this.title = text(13, CARD_Y).setDepth(2).setAlpha(0);
    this.line = text(7.5, CARD_Y + 13)
      .setDepth(2)
      .setColor('#d8d2c8')
      .setFontStyle('italic')
      .setAlpha(0);
    const { events } = scene.game;
    events.on(CINEMA, this.roll, this).on(CARD, this.deal, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => events.off(CINEMA, this.roll, this).off(CARD, this.deal, this));
  }

  /** Quanto as faixas já fecharam (0 a 1): o resto do HUD some na mesma medida */
  get closed() {
    return ease(this.open);
  }

  private roll(on: boolean) {
    this.rolling = on;
  }
  private deal(card: Card) {
    this.card = { ...card, t: 0 };
    this.title.setText(card.title).setColor(css(card.color));
    this.line.setText(card.line);
  }

  update(delta: number) {
    this.open = clamp(this.open + (this.rolling ? delta : -delta) / BAND.ms, 0, 1);
    const [top, bottom] = this.bands;
    const h = BAND.h * this.closed;
    top.setY(h).setVisible(h > 0);
    bottom.setY(UI_HEIGHT - h).setVisible(h > 0);
    this.drawCard(delta);
    this.drawBar(delta);
  }

  private drawCard(delta: number) {
    const { card, title, line } = this;
    const g = this.rules.clear();
    if (!card) return;
    card.t += delta;
    const { rise, stay, fall } = CARD_MS;
    if (card.t > rise + stay + fall) {
      this.card = null;
      title.setAlpha(0);
      line.setAlpha(0);
      return;
    }
    const inn = ease(clamp(card.t / rise, 0, 1));
    const late = ease(clamp((card.t - rise * 0.7) / rise, 0, 1));
    const out = clamp((card.t - rise - stay) / fall, 0, 1);
    title.setAlpha(inn * (1 - out)).setScale(0.94 + 0.06 * inn, 1);
    line.setAlpha(late * (1 - out));
    // Filetes que correm do meio para os lados e terminam em losango
    const y = CARD_Y + 7.5;
    g.setAlpha(1 - out).fillStyle(card.color, 0.9);
    for (const side of [-1, 1]) {
      const [from, to] = [UI_WIDTH / 2 + side * 5, UI_WIDTH / 2 + side * (5 + RULE * inn)];
      g.fillRect(Math.min(from, to), y, Math.abs(to - from), 0.5);
      diamond(g, to, y + 0.25, 1.5);
    }
    diamond(g, UI_WIDTH / 2, y + 0.25, 2);
  }

  private drawBar(delta: number) {
    const b = this.scene.registry.get(HUD_BOSS) as HudBoss | null | undefined;
    const g = this.bar.clear();
    // Com o cartão na tela, o nome já está nele
    this.name.setVisible(!!b && !this.card);
    if (!b) {
      this.ghost = 0;
      return;
    }
    const k = clamp(b.hp / b.max, 0, 1);
    if (k >= this.ghost) {
      this.ghost = k;
      this.wait = LAG.wait;
    } else if ((this.wait -= delta) < 0) this.ghost = Math.max(k, this.ghost - (LAG.speed * delta) / 1000);
    this.name.setText(b.name).setColor(css(shade(b.heat, 1)));

    const { w, h, y } = BAR;
    const x = (UI_WIDTH - w) / 2;
    const [light, main, dark] = [shade(b.heat, 2), shade(b.heat, 3), shade(b.heat, 5)];
    g.fillStyle(0x08060a, 0.85).fillRect(x - 2, y - 2, w + 4, h + 4);
    g.fillStyle(0x6a6070)
      .fillRect(x - 2, y - 2, w + 4, 0.5)
      .fillRect(x - 2, y + h + 1.5, w + 4, 0.5);
    g.fillStyle(0x241c26).fillRect(x, y, w, h);
    g.fillStyle(0xf2e6cc, 0.9).fillRect(x + w * k, y, w * (this.ghost - k), h);
    g.fillStyle(main).fillRect(x, y, w * k, h);
    g.fillStyle(light).fillRect(x, y, w * k, 1);
    g.fillStyle(dark, 0.7).fillRect(x, y + h - 1, w * k, 1);
    if (b.thirds) for (const at of [1 / 3, 2 / 3]) g.fillStyle(0x08060a).fillRect(x + w * at - 0.5, y - 1, 1, h + 2);
    // Pontas em losango
    for (const at of [x - 3.5, x + w + 3.5]) {
      g.fillStyle(0x08060a);
      diamond(g, at, y + h / 2, 5);
      g.fillStyle(light);
      diamond(g, at, y + h / 2, 3);
      g.fillStyle(dark);
      diamond(g, at, y + h / 2, 1.5);
    }
  }
}

function diamond(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number) {
  g.fillTriangle(x - r, y, x, y - r, x + r, y).fillTriangle(x - r, y, x, y + r, x + r, y);
}
