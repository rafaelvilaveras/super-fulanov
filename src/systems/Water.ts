import Phaser from 'phaser';
import type { Combat } from '../combat/Combat';
import type { Target } from '../combat/types';
import { PLAYER } from '../config';
import type { Missile } from '../entities/Missile';
import type { Player } from '../entities/Player';
import { TOAST } from '../scenes/UIScene';
import { play, submerge } from './Audio';
import type { Fx } from './Fx';
import type { Area, WaterArea } from './Rooms';
import { WATER_DEPTH, WaterLook, type Pool, type Swimmer } from './WaterLook';

// Água do Ato 2: corpos d'água com a superfície móvel (comporta por alavanca/runa, maré que sobe por gatilho),
// fôlego do jogador (cabeça embaixo d'água gasta; acabou, afoga aos poucos), respiradouros que enchem o fôlego
// e as bolhinhas de fôlego em cima da cabeça. O desenho dela fica em WaterLook.ts.

const SURFACE_COLOR = 0xc8fff4;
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

/** Corpo d'água: a superfície (`y`) anda; `area` diz para onde e quando */
interface Body extends Pool {
  area: WaterArea;
  /** Maré: subindo agora */
  rising: boolean;
}

export interface WaterScenery {
  swell?: number;
  falls?: { x: number; y: number }[];
  /** O ponto (px) ainda está atrás da rocha que tapa um segredo? */
  covered?: (x: number, y: number) => boolean;
}

const inside = (a: Area, x: number, y: number) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h;
const wet = (b: Body, x: number, y: number) => b.bottom > b.y && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.bottom;

export class Water {
  private bodies: Body[] = [];
  private vents: Area[] = [];
  private look: WaterLook;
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
    private combat: Combat,
    fx: Fx,
    ground: Phaser.Tilemaps.TilemapLayer,
    waters: WaterArea[],
    vents: { x: number; y: number }[],
    private triggers: (Area & { target: string })[],
    /** Comportas já abertas nesta fase (ids) */
    opened: string[],
    /** O que o cenário desenhado diz da água: altura da ondulação de sempre (px), o topo de cada queda e o que está tapado */
    { swell, falls, covered }: WaterScenery = {},
  ) {
    for (const area of waters) {
      const { x, y, w, h, id, rise, to } = area;
      const shut = !(id && !rise && opened.includes(id));
      this.bodies.push({ area, x, w, y: shut ? y : to, bottom: y + h, rising: false });
    }
    // Respiradouros: a coluna de bolhas que enche o fôlego
    this.vents = vents.map((v) => ({ x: v.x - VENT_W / 2, y: v.y - VENT_H, w: VENT_W, h: VENT_H }));
    this.look = new WaterLook(scene, fx, this.bodies, vents, (x, y) => !!ground.getTileAtWorldXY(x, y)?.collides, swell, falls, covered);
    const onExplode = (x: number, y: number, radius: number) => this.look.splash(x, y, Math.min(1, radius / 70));
    combat.on('explode', onExplode);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => combat.off('explode', onExplode));
    this.pips = scene.add.graphics().setDepth(WATER_DEPTH + 1);
  }

  /** Há água com este id (alvo de alavanca/runa/gatilho) */
  has(id: string) {
    return this.bodies.some((b) => b.area.id === id);
  }

  /** Meio da superfície (para a câmera mostrar a comporta abrindo) */
  centerOf(id: string) {
    const b = this.bodies.find((b) => b.area.id === id)!;
    return { x: b.x + b.w / 2, y: Math.min(b.y, b.area.to) };
  }

  /** Comporta: leva a superfície da água `id` ao nível novo (devagar) */
  sluice(id: string) {
    const moved = this.bodies.filter((b) => b.area.id === id && !b.area.rise);
    if (!moved.length) return;
    for (const b of moved) this.scene.tweens.add({ targets: b, y: b.area.to, duration: SLUICE_MS, ease: 'Sine.inOut' });
    play('sluice', this.centerOf(id));
    this.scene.cameras.main.shake(SLUICE_MS, 0.002);
  }

  /** O jogador está com o corpo na água (física de nado) */
  private any(x: number, y: number) {
    return this.bodies.some((b) => wet(b, x, y));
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
      b.y = Math.max(b.area.to, b.y - (b.area.rise * delta) / 1000);
      if (b.y <= b.area.to) b.rising = false;
    }

    // Fôlego: a cabeça embaixo d'água gasta; fora (ou no respiradouro) enche
    const head = body.top + 6;
    const under = this.any(body.center.x, head);
    p.atSurface = p.inWater && !under;
    this.sound(p.inWater, under);
    this.look.update(delta, p.atSurface ? p : null, this.movers());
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

  /** Quem levanta água ao cruzar a superfície */
  private *movers(): Generator<Swimmer> {
    yield* this.combat.targets as Set<Target & Swimmer>;
    yield* this.combat.missiles.getChildren() as Missile[];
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
