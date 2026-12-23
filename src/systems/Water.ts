import Phaser from 'phaser';
import { PLAYER } from '../config';
import type { Player } from '../entities/Player';
import { TOAST } from '../scenes/UIScene';
import { play, submerge } from './Audio';
import type { Area, WaterArea } from './Rooms';

// Água do Ato 2: corpos d'água com a superfície móvel (comporta por alavanca/runa, maré que sobe por gatilho),
// fôlego do jogador (cabeça embaixo d'água gasta; acabou, afoga aos poucos), respiradouros que enchem o fôlego
// e as bolhinhas de fôlego em cima da cabeça.

const WATER_COLOR = 0x1e5a5a;
const SURFACE_COLOR = 0xc8fff4;
export const WATER_DEPTH = 12;
/** Comporta: tempo para a água chegar ao nível novo */
const SLUICE_MS = 2200;
/** Fôlego volta este tanto mais rápido do que gasta */
const BREATH_REFILL = 4;
/** Afogando: dano (fração da vida máxima) a cada DROWN_TICK_MS */
const DROWN_DAMAGE = 0.1;
const DROWN_TICK_MS = 1000;
/** Bolhinhas do fôlego em cima da cabeça */
const BREATH_PIPS = 6;
/** Barulho de entrar e sair da água: folga (ms) para quem boia na superfície não espirrar sem parar */
const SPLASH_GAP_MS = 350;
/** Subiu com menos deste fôlego (fração): puxa o ar com força */
const GASP_BELOW = 0.4;
/** Respiradouro: largura (px) e altura da coluna de bolhas */
const VENT_W = 40;
const VENT_H = 112;

interface Body {
  area: WaterArea;
  /** Fundo (fixo) */
  bottom: number;
  fill: Phaser.GameObjects.Rectangle;
  surface: Phaser.GameObjects.Rectangle;
  /** Maré: subindo agora */
  rising: boolean;
}

const inside = (a: Area, x: number, y: number) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h;

export class Water {
  private bodies: Body[] = [];
  private vents: Area[] = [];
  private breath: number = PLAYER.breathMs;
  private drownTimer = DROWN_TICK_MS;
  private pips: Phaser.GameObjects.Graphics;
  private fired = new Set<string>();
  /** Corpo na água e cabeça embaixo dela no quadro anterior (null: ainda não se sabe) */
  private was: { wet: boolean; under: boolean } | null = null;
  private splashedAt = -Infinity;

  constructor(
    private scene: Phaser.Scene,
    private player: Player,
    waters: WaterArea[],
    vents: { x: number; y: number }[],
    private triggers: (Area & { target: string })[],
    /** Comportas já abertas nesta fase (ids) */
    opened: string[],
  ) {
    // Véu translúcido por cima dos personagens, linha da superfície e bolhas subindo do fundo
    for (const w of waters) {
      const area = { ...w };
      const bottom = w.y + w.h;
      const fill = scene.add.rectangle(w.x, w.y, w.w, w.h, WATER_COLOR, 0.32).setOrigin(0).setDepth(WATER_DEPTH);
      const surface = scene.add.rectangle(w.x, w.y, w.w, 2, SURFACE_COLOR, 0.35).setOrigin(0).setDepth(WATER_DEPTH);
      scene.tweens.add({ targets: surface, alpha: 0.15, duration: 1400, yoyo: true, repeat: -1 });
      const body: Body = { area, bottom, fill, surface, rising: false };
      scene.add
        .particles(0, 0, 'pixel', {
          x: { min: w.x, max: w.x + w.w },
          y: bottom,
          speedY: { min: -60, max: -25 },
          // vida da bolha = tempo até a superfície (que muda)
          lifespan: { onEmit: () => (Math.max(0, body.bottom - body.area.y) / 40) * 1000 },
          frequency: Math.max(60, 40000 / w.w),
          alpha: { start: 0.6, end: 0 },
          tint: SURFACE_COLOR,
          scale: { min: 0.6, max: 1.2 },
        })
        .setDepth(WATER_DEPTH);
      this.bodies.push(body);
      if (w.id && !w.rise && opened.includes(w.id)) this.setSurface(body, w.to);
    }
    // Respiradouros: coluna de bolhas grandes subindo de uma fenda no chão
    for (const v of vents) {
      const area = { x: v.x - VENT_W / 2, y: v.y - VENT_H, w: VENT_W, h: VENT_H };
      this.vents.push(area);
      scene.add
        .particles(0, 0, 'pixel', {
          x: { min: area.x + 8, max: area.x + area.w - 8 },
          y: v.y - 2,
          speedY: { min: -110, max: -70 },
          speedX: { min: -8, max: 8 },
          lifespan: 1300,
          frequency: 45,
          alpha: { start: 0.9, end: 0 },
          tint: SURFACE_COLOR,
          scale: { min: 1.2, max: 2.4 },
        })
        .setDepth(WATER_DEPTH);
    }
    this.pips = scene.add.graphics().setDepth(WATER_DEPTH + 1);
  }

  /** Há água com este id (alvo de alavanca/runa/gatilho) */
  has(id: string) {
    return this.bodies.some((b) => b.area.id === id);
  }

  /** Meio da superfície (para a câmera mostrar a comporta abrindo) */
  centerOf(id: string) {
    const b = this.bodies.find((b) => b.area.id === id)!;
    return { x: b.area.x + b.area.w / 2, y: Math.min(b.area.y, b.area.to) };
  }

  /** Comporta: leva a superfície da água `id` ao nível novo (devagar) */
  sluice(id: string) {
    for (const b of this.bodies) {
      if (b.area.id !== id || b.area.rise) continue;
      const from = { y: b.area.y };
      this.scene.tweens.add({ targets: from, y: b.area.to, duration: SLUICE_MS, ease: 'Sine.inOut', onUpdate: () => this.setSurface(b, from.y) });
      play('sluice', this.centerOf(id));
      this.scene.cameras.main.shake(SLUICE_MS, 0.002);
    }
  }

  private setSurface(b: Body, y: number) {
    b.area.y = y;
    b.area.h = Math.max(0, b.bottom - y);
    b.fill.setPosition(b.area.x, y).setSize(b.area.w, b.area.h);
    b.surface.setY(y);
  }

  /** O jogador está com o corpo na água (física de nado) */
  private any(x: number, y: number) {
    return this.bodies.some((b) => b.area.h > 0 && inside(b.area, x, y));
  }

  /** A cada quadro: física de nado, gatilhos de maré, maré subindo, fôlego */
  update(delta: number) {
    const p = this.player;
    const body = p.body;
    p.inWater = this.any(body.center.x, body.center.y);

    // Gatilhos: a maré começa a subir
    for (const t of this.triggers) {
      if (this.fired.has(t.target) || !inside(t, body.center.x, body.center.y)) continue;
      this.fired.add(t.target);
      for (const b of this.bodies) if (b.area.id === t.target && b.area.rise) b.rising = true;
      this.scene.cameras.main.shake(700, 0.006);
      play('quake');
      play('sluice');
      this.scene.game.events.emit(TOAST, 'A MARÉ ESTÁ SUBINDO', 'Suba antes que a água o alcance');
    }
    for (const b of this.bodies) {
      if (!b.rising) continue;
      const y = Math.max(b.area.to, b.area.y - (b.area.rise * delta) / 1000);
      this.setSurface(b, y);
      if (y <= b.area.to) b.rising = false;
    }

    // Fôlego: a cabeça embaixo d'água gasta; fora (ou no respiradouro) enche
    const head = body.top + 6;
    const under = this.any(body.center.x, head);
    p.atSurface = p.inWater && !under;
    this.sound(p.inWater, under);
    const vent = this.vents.some((v) => body.right > v.x && body.left < v.x + v.w && body.bottom > v.y && body.top < v.y + v.h);
    if (vent && this.breath < PLAYER.breathMs) {
      if (this.breath < PLAYER.breathMs * 0.9) play('vent');
      this.breath = PLAYER.breathMs;
    }
    if (under && !vent && !p.god && !p.dead) {
      this.breath = Math.max(0, this.breath - delta);
      if (this.breath <= 0) {
        this.drownTimer -= delta;
        if (this.drownTimer <= 0) {
          this.drownTimer = DROWN_TICK_MS;
          play('choke');
          p.takeHit({ damage: Math.ceil(p.vitals.maxHp * DROWN_DAMAGE), kx: 0, ky: 0, attacker: null, weapon: 'fall' });
        }
      }
    } else {
      this.breath = Math.min(PLAYER.breathMs, this.breath + delta * BREATH_REFILL);
      this.drownTimer = DROWN_TICK_MS;
    }
    this.drawPips();
  }

  /** Mergulho, saída da água e o ouvido debaixo dela */
  private sound(wet: boolean, under: boolean) {
    const { was } = this;
    this.was = { wet, under };
    if (was?.under !== under) submerge(under);
    if (!was) return;
    if (was.under && !under && this.breath < PLAYER.breathMs * GASP_BELOW) play('gasp');
    const now = this.scene.time.now;
    if (wet === was.wet || now - this.splashedAt < SPLASH_GAP_MS) return;
    this.splashedAt = now;
    play(wet ? 'plunge' : 'surface', null, { vol: Math.min(1, 0.3 + Math.abs(this.player.body.velocity.y) / 500) });
  }

  /** Bolhinhas em cima da cabeça enquanto o fôlego não está cheio; piscam vermelhas no fim */
  private drawPips() {
    const g = this.pips.clear();
    if (this.breath >= PLAYER.breathMs || this.player.dead) return;
    const ratio = this.breath / PLAYER.breathMs;
    const full = Math.ceil(ratio * BREATH_PIPS);
    const low = ratio < 0.34;
    const blink = low && Math.floor(this.scene.time.now / 200) % 2 === 0;
    const x0 = this.player.x - ((BREATH_PIPS - 1) * 7) / 2;
    const y = this.player.body.top - 12;
    for (let i = 0; i < BREATH_PIPS; i++) {
      const on = i < full;
      const color = low ? (blink ? 0xff5050 : 0xffb0a0) : SURFACE_COLOR;
      g.lineStyle(1, color, on ? 0.95 : 0.35).strokeCircle(x0 + i * 7, y, 2.6);
      if (on) g.fillStyle(color, 0.55).fillCircle(x0 + i * 7, y, 1.6);
    }
  }
}
