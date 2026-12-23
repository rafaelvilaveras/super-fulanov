import Phaser from 'phaser';
import { TILE_SIZE } from '../config';
import type { Fx } from './Fx';
import { GLOW_DEPTH, lightingOf } from './Lighting';

// A cara da água: superfície que ondula e responde a quem a cruza, respingos e bolhas. O que o fundo engole de cor, a luz
// que dança nas paredes e a névoa são da luz por pixel (systems/PixelLight.ts, `flood`); na luz simples, um véu mais forte.

export const WATER_DEPTH = 12;
const VEIL = 0x1e5a5a;
/** Opacidade do véu na frente dos personagens: com a luz por pixel e com a simples */
const VEIL_ALPHA = { full: 0.1, simple: 0.32 };
const CREST = 0xc8fff4;
/** Superfície em colunas de `STEP` px, presas umas às outras como molas */
const STEP = 4;
const SPRING = { pull: 0.022, damp: 0.035, spread: 0.2, limit: 13 };
const TICK_MS = 1000 / 60;
/** Bolhas soltas por segundo na largura da tela, e a velocidade delas (px/s) */
const BUBBLES = 5;
const BUBBLE_RISE = 46;
/** Respiradouro: uma bolha a cada tanto (ms) */
const VENT_MS = 70;
/** Quem nada na superfície deixa ondinhas a cada tanto (ms) */
const WAKE_MS = 90;
/** Queda d'água batendo na superfície: a cada tanto (ms), em volta (px) dela */
const POUR_MS = 60;
const POUR_REACH = 15;
const DROPS = [0xd8fff4, 0x5fa8a0];

/** Um corpo d'água: a superfície (`y`) pode mudar */
export interface Pool {
  x: number;
  w: number;
  y: number;
  bottom: number;
}
/** O que pode cruzar a superfície: jogador, inimigos, projéteis */
export interface Swimmer {
  x: number;
  y: number;
  active: boolean;
  body: { velocity: { x: number; y: number }; center: { x: number; y: number } } | null;
}

/** O ponto está debaixo d'água agora? */
export const submerged = (pools: readonly Pool[], x: number, y: number) => pools.some((p) => x >= p.x && x <= p.x + p.w && y > p.y && y <= p.bottom);

const { FloatBetween: between, Clamp: clamp } = Phaser.Math;

export class WaterLook {
  private veil: Phaser.GameObjects.Graphics;
  private shine: Phaser.GameObjects.Graphics;
  /** Altura e velocidade de cada coluna, por corpo d'água */
  private waves: { h: Float32Array; v: Float32Array }[];
  /** Trechos [x0, x1] em que há água de verdade: o resto da largura é rocha maciça de cima a baixo */
  private spans: [number, number][][];
  private spare = 0;
  private ventIn = 0;
  private wakeIn = 0;
  private pourIn = 0;
  /** Estava embaixo da superfície no quadro passado? */
  private below = new WeakMap<Swimmer, boolean>();

  constructor(
    private scene: Phaser.Scene,
    private fx: Fx,
    private pools: Pool[],
    private vents: { x: number; y: number }[],
    /** Rocha: ali a superfície não aparece e bolha não nasce */
    private solid: (x: number, y: number) => boolean,
    /** Altura da ondulação de sempre (px) */
    private swell = 1.3,
    /** Topo de cada queda d'água */
    private falls: { x: number; y: number }[] = [],
    /** Segredo ainda tapado: nem superfície nem bolha por cima da rocha que o esconde */
    private covered: (x: number, y: number) => boolean = () => false,
  ) {
    this.veil = scene.add.graphics().setDepth(WATER_DEPTH);
    this.shine = scene.add.graphics().setDepth(GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD);
    this.waves = pools.map((p) => {
      const n = Math.ceil(p.w / STEP) + 1;
      return { h: new Float32Array(n), v: new Float32Array(n) };
    });
    this.spans = pools.map((p) => {
      const list: [number, number][] = [];
      for (let x = p.x; x < p.x + p.w; x += TILE_SIZE) {
        let wet = false;
        for (let y = Math.min(p.y, p.bottom) + 16; y < p.bottom && !wet; y += TILE_SIZE) wet = !solid(x + 16, y);
        const last = list.at(-1);
        if (!wet) continue;
        if (last?.[1] === x) last[1] = x + TILE_SIZE;
        else list.push([x, x + TILE_SIZE]);
      }
      return list;
    });
    lightingOf(scene)?.flood?.(pools);
  }

  /** Corpo d'água que tem `x` e cuja superfície está perto de `y` */
  private near(x: number, y: number, reach: number) {
    return this.pools.findIndex((p) => x >= p.x && x <= p.x + p.w && p.bottom > p.y && Math.abs(y - p.y) <= reach);
  }

  /** Algo cruza a superfície em (x, y): `force` de 0 a 1; `up` = saindo dela */
  splash(x: number, y: number, force: number, up = false) {
    const i = this.near(x, y, 90);
    if (i < 0) return;
    const p = this.pools[i];
    this.push(i, x, (up ? -1 : 1) * (2 + force * 7), 6 + force * 22);
    const drop = (from: number, vx: number, vy: number, thick: number) =>
      this.fx.pixels.mote({
        kind: 'drop',
        colors: DROPS,
        size: Math.random() < thick ? 2 : 1,
        x: x + from,
        y: p.y - 2,
        vx,
        vy: -vy,
        gravity: 640,
        life: between(500, 1000),
      });
    // Coroa: um leque de gotas para cada lado, as de fora mais baixas
    const wide = 4 + force * 8;
    for (let n = 0; n < 8 + force * 34; n++) {
      const side = n % 2 ? 1 : -1;
      const out = Math.random();
      drop(side * wide * (0.4 + out * 0.6), side * (14 + out * 96) * (0.4 + force * 0.7), between(60, 190 - out * 90) * (0.55 + force * 0.6), 0.5);
    }
    if (force < 0.3) return;
    for (const side of [-1, 1]) this.fx.puff('p', 'dust', x + side * wide, p.y - 5, { tint: CREST, alpha: 0.5, vx: side * 26, vy: -14 });
    for (let n = 0; n < force * 14; n++) this.bubble(x + between(-14, 14), p.y + between(8, 40), p.y, between(1, 2.6));
    // Quem afunda abre um buraco, e a água que o fecha sobe num jato no meio
    if (!up && force > 0.45)
      this.scene.time.delayedCall(170, () => {
        this.push(i, x, -4 * force, 8);
        for (let n = 0; n < 14 * force; n++) drop(between(-2, 2), between(-12, 12), between(60, 230) * force, 0.7);
      });
  }
  /** A queda que nasce em (x, y) ferve a superfície onde bate e leva bolhas para baixo */
  private churn(x: number, y: number) {
    const i = this.pools.findIndex((p) => x >= p.x && x <= p.x + p.w && p.y > y);
    if (i < 0) return;
    const { y: top, bottom } = this.pools[i];
    this.push(i, x + between(-POUR_REACH, POUR_REACH), between(-1.1, 1.3), 7);
    if (Math.random() < 0.6) this.bubble(x + between(-12, 12), Math.min(bottom - 4, top + between(14, 54)), top, between(0.8, 2.2), 0.7);
    if (Math.random() < 0.18) this.fx.puff('p', 'dust', x + between(-14, 14), top - 4, { tint: CREST, alpha: 0.22, vx: between(-14, 14), vy: -10 });
  }
  /** Empurra as colunas em volta de x */
  private push(i: number, x: number, kick: number, reach: number) {
    const { v } = this.waves[i];
    const at = (x - this.pools[i].x) / STEP;
    const r = reach / STEP;
    for (let c = Math.max(0, Math.floor(at - r)); c <= Math.min(v.length - 1, at + r); c++) v[c] += kick * Math.cos(((c - at) / (r + 1)) * 1.57);
  }
  private bubble(x: number, y: number, top: number, size: number, force = 0.6, rise = BUBBLE_RISE) {
    if (y - top < 6 || this.solid(x, y) || this.covered(x, y)) return;
    const vy = -rise * between(0.7, 1.3);
    this.fx.pixels.mote({ kind: 'bubble', heat: 'tide', x, y, vx: between(-5, 5), vy, size, force, life: Math.min(4200, ((y - top) / -vy) * 1000) });
  }

  /** A cada quadro: `wader` = quem nada na superfície agora (ou null); `movers` = quem pode cruzá-la */
  update(delta: number, wader: Swimmer | null, movers: Iterable<Swimmer>) {
    const view = this.scene.cameras.main.worldView;
    for (const m of movers) this.cross(m);
    this.wakeIn -= delta;
    if (wader && this.wakeIn <= 0 && Math.abs(wader.body?.velocity.x ?? 0) > 30) {
      this.wakeIn = WAKE_MS;
      const i = this.near(wader.x, wader.y, 60);
      if (i >= 0) this.push(i, wader.x, between(0.5, 1.4), 8);
    }
    this.pourIn -= delta;
    if (this.pourIn <= 0) {
      this.pourIn = POUR_MS;
      for (const { x, y } of this.falls) if (x > view.x - 60 && x < view.right + 60) this.churn(x, y);
    }
    this.spare = Math.min(this.spare + delta, 100);
    for (; this.spare >= TICK_MS; this.spare -= TICK_MS) for (const w of this.waves) ripple(w.h, w.v);
    this.pools.forEach((p) => {
      const [x0, x1] = [Math.max(p.x, view.x), Math.min(p.x + p.w, view.right)];
      const [y0, y1] = [Math.max(p.y, view.y), Math.min(p.bottom, view.bottom)];
      if (x1 <= x0 || y1 - y0 < 24 || Math.random() > (delta / 1000) * BUBBLES * ((x1 - x0) / view.width)) return;
      this.bubble(between(x0, x1), between(y0 + 20, y1), p.y, Math.random() < 0.2 ? 2 : 1, 0.4);
    });
    this.ventIn -= delta;
    if (this.ventIn <= 0) {
      this.ventIn = VENT_MS;
      for (const v of this.vents) {
        if (v.x < view.x - 40 || v.x > view.right + 40 || v.y < view.y || v.y > view.bottom + 130) continue;
        const pool = this.pools.find((p) => v.x >= p.x && v.x <= p.x + p.w && v.y > p.y && v.y <= p.bottom + 1);
        this.bubble(v.x + between(-11, 11), v.y - 5, Math.max(pool?.y ?? 0, v.y - 150), between(1.2, 3.6), 0.95, 100);
      }
    }
    this.draw(view);
  }

  private cross(m: Swimmer) {
    const i = m.active && m.body ? this.near(m.x, m.body.center.y, 70) : -1;
    if (i < 0 || !m.body) return void this.below.delete(m);
    const under = m.body.center.y > this.pools[i].y;
    const was = this.below.get(m);
    this.below.set(m, under);
    if (was === undefined || was === under || this.solid(m.x, this.pools[i].y + 2)) return;
    const { x: vx, y: vy } = m.body.velocity;
    this.splash(m.x, this.pools[i].y, clamp((Math.abs(vy) + Math.abs(vx) * 0.2) / 560, 0.12, 1), !under);
  }

  /** Véu na frente dos personagens e as linhas claras da superfície, em px inteiros e só onde não há rocha */
  private draw(view: Phaser.Geom.Rectangle) {
    const { veil, shine } = this;
    veil.clear();
    shine.clear();
    const alpha = lightingOf(this.scene)?.flooded?.() ? VEIL_ALPHA.full : VEIL_ALPHA.simple;
    const t = this.scene.time.now / 1000;
    this.pools.forEach((p, i) => {
      const [x0, x1] = [Math.max(p.x, Math.floor(view.x)), Math.min(p.x + p.w, Math.ceil(view.right))];
      if (x1 <= x0 || p.bottom - p.y < 2 || p.y > view.bottom + 20 || p.bottom < view.y) return;
      const { h, v } = this.waves[i];
      const low = Math.round(p.y) + SPRING.limit;
      for (const [a, b] of this.spans[i]) {
        const [xa, xb] = [Math.max(a, x0), Math.min(b, x1)];
        if (xb > xa) veil.fillStyle(VEIL, alpha).fillRect(xa, Math.min(low, p.bottom), xb - xa, Math.max(0, p.bottom - low));
      }
      let from = x0;
      let was = NaN;
      let rough = false;
      const flush = (x: number) => {
        if (x <= from || Number.isNaN(was)) return;
        const wide = x - from;
        if (this.solid(from + 1, p.y + 3) || this.covered(from + 1, p.y + 3)) return;
        veil.fillStyle(VEIL, alpha).fillRect(from, was, wide, Math.max(0, Math.min(low, p.bottom) - was));
        veil.fillStyle(CREST, 0.6).fillRect(from, was, wide, 1);
        veil.fillStyle(CREST, 0.24).fillRect(from, was + 1, wide, rough ? 3 : 1);
        if (Math.sin(from * 0.09 + t * 1.7) + Math.sin(from * 0.031 - t) > 0.7) veil.fillStyle(CREST, 0.2).fillRect(from, was + 4, wide, 1);
        shine.fillStyle(0x5fd8c8, rough ? 0.5 : 0.2).fillRect(from, was, wide, 1);
      };
      for (let x = x0 - (x0 % STEP); x < x1; x += STEP) {
        const c = clamp(Math.floor((x - p.x) / STEP), 0, h.length - 1);
        const swell = (Math.sin(x * 0.034 + t * 1.25) + 0.6 * Math.sin(x * 0.079 - t * 1.9)) * this.swell;
        const y = Math.round(p.y + clamp(h[c] + swell, -SPRING.limit, SPRING.limit));
        const wild = Math.abs(v[c]) > 0.5;
        // O bloco em que a superfície encosta na rocha começa outro trecho
        if (y === was && wild === rough && x % 32) continue;
        flush(Math.max(x, x0));
        [from, was, rough] = [Math.max(x, x0), y, wild];
      }
      flush(x1);
    });
  }
}

/** Um passo das molas: cada coluna volta ao lugar e puxa as vizinhas */
function ripple(h: Float32Array, v: Float32Array) {
  const n = h.length;
  for (let i = 0; i < n; i++) {
    const [left, right] = [h[Math.max(0, i - 1)], h[Math.min(n - 1, i + 1)]];
    v[i] += SPRING.spread * (left + right - 2 * h[i]) - SPRING.pull * h[i] - SPRING.damp * v[i];
  }
  for (let i = 0; i < n; i++) h[i] = clamp(h[i] + v[i], -SPRING.limit, SPRING.limit);
}
