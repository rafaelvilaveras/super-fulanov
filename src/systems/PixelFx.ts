import Phaser from 'phaser';
import { HEAT, type Heat } from '../art/heat';
import { GLOW_DEPTH } from './Lighting';

// Efeitos desenhados pixel a pixel, no mesmo tamanho de pixel da arte (1 ponto = 1 px do mundo): traçantes, feixes, anéis,
// faíscas, lascas e gotas. São duas folhas do tamanho da vista, repintadas a cada quadro: `glow` brilha por cima da
// escuridão; `matter` fica no mundo e recebe a luz dele.

/** Folga em volta da vista: a folha é pintada antes de a câmera andar */
const PAD = 32;
const SHADES = 64;
/** Fundo do mundo para as lascas: acima dos personagens, abaixo da água */
const MATTER_DEPTH = 9;
const MAX_MOTES = 700;

/** Cor 0xRRGGBB → pixel da textura (ABGR, já multiplicado pela opacidade) */
export function pixelColor(rgb: number, alpha = 1) {
  const ch = (shift: number) => Math.round(((rgb >> shift) & 255) * alpha);
  return ((Math.round(alpha * 255) << 24) | (ch(0) << 16) | (ch(8) << 8) | ch(16)) >>> 0;
}
/** Força de 0 a SHADES → pixel, em cada cor de calor */
const RAMPS = Object.fromEntries(
  Object.entries(HEAT).map(([name, steps]) => {
    const ramp = Uint32Array.from({ length: SHADES + 1 }, (_, i) => {
      const step = (steps as [number, number, number?][]).find(([from]) => i / SHADES >= from);
      return step ? pixelColor(step[1], step[2] ?? 1) : 0;
    });
    return [name, ramp];
  }),
) as Record<Heat, Uint32Array>;

/** Maior de cada canal: brilhos que se cruzam não estouram em branco */
const brighter = (a: number, b: number) =>
  (Math.max(a & 0xff, b & 0xff) | Math.max(a & 0xff00, b & 0xff00) | Math.max(a & 0xff0000, b & 0xff0000) | 0xff000000) >>> 0;

/** Uma folha de pixels presa ao mundo */
class Sheet {
  private image?: Phaser.GameObjects.Image;
  private px = new Uint32Array(0);
  private bytes = new Uint8Array(0);
  private w = 0;
  private h = 0;
  private x0 = 0;
  private y0 = 0;
  /** Linhas pintadas agora e as que ainda estão na placa de vídeo do quadro passado */
  private top = Infinity;
  private bottom = -1;
  private shown: [number, number] = [Infinity, -1];
  private key: string;

  constructor(
    private scene: Phaser.Scene,
    name: string,
    private depth: number,
    private add: boolean,
  ) {
    this.key = `pixels-${scene.sys.settings.key}-${name}`;
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.image?.destroy();
      if (this.image) scene.textures.remove(this.key);
      this.image = undefined;
      this.w = 0;
    });
  }

  /** Prepara a folha limpa para a vista atual */
  begin() {
    const view = this.scene.cameras.main.worldView;
    const w = Math.ceil(view.width) + PAD * 2;
    const h = Math.ceil(view.height) + PAD * 2;
    if (w !== this.w || h !== this.h) this.resize(w, h);
    this.x0 = Math.floor(view.x) - PAD;
    this.y0 = Math.floor(view.y) - PAD;
    if (this.bottom >= this.top) this.px.fill(0, this.top * w, (this.bottom + 1) * w);
    this.top = Infinity;
    this.bottom = -1;
  }

  private resize(w: number, h: number) {
    const { scene, key } = this;
    if (this.image) {
      this.image.destroy();
      scene.textures.remove(key);
    }
    this.w = w;
    this.h = h;
    this.px = new Uint32Array(w * h);
    this.bytes = new Uint8Array(this.px.buffer);
    scene.textures.addUint8Array(key, this.bytes, w, h);
    this.image = scene.add.image(0, 0, key).setOrigin(0).setDepth(this.depth).setVisible(false);
    if (this.add) this.image.setBlendMode(Phaser.BlendModes.ADD);
    this.shown = [Infinity, -1];
  }

  /** Pinta um ponto do mundo com um pixel pronto (pixelColor ou RAMPS) */
  put(x: number, y: number, color: number) {
    const c = Math.floor(x) - this.x0;
    // A textura tem a primeira linha embaixo
    const r = this.h - 1 - (Math.floor(y) - this.y0);
    if (!color || c < 0 || r < 0 || c >= this.w || r >= this.h) return;
    const i = r * this.w + c;
    const under = this.px[i];
    if (this.add) this.px[i] = under ? brighter(under, color) : color;
    else {
      const a = color >>> 24;
      if (a === 255 || !under) this.px[i] = color;
      else {
        const keep = 1 - a / 255;
        const ch = (s: number) => Math.min(255, ((color >>> s) & 255) + Math.round(((under >>> s) & 255) * keep)) << s;
        this.px[i] = (ch(0) | ch(8) | ch(16) | ch(24)) >>> 0;
      }
    }
    if (r < this.top) this.top = r;
    if (r > this.bottom) this.bottom = r;
  }

  /** Colunas e linhas do mundo que cabem na folha */
  get bounds() {
    return { left: this.x0, top: this.y0, right: this.x0 + this.w - 1, bottom: this.y0 + this.h - 1 };
  }

  /** Manda para a placa de vídeo só as linhas que mudaram */
  end() {
    if (!this.image) return;
    const from = Math.min(this.top, this.shown[0]);
    const to = Math.max(this.bottom, this.shown[1]);
    this.image.setVisible(this.bottom >= this.top).setPosition(this.x0, this.y0);
    this.shown = [this.top, this.bottom];
    if (to < from) return;
    const { gl, glTextureUnits, glWrapper } = this.scene.renderer as unknown as GlRenderer;
    glTextureUnits.bind(this.image.texture.source[0].glTexture, 0);
    glWrapper.updateTexturing({ texturing: { flipY: false, premultiplyAlpha: false } });
    const row = this.w * 4;
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, from, this.w, to - from + 1, gl.RGBA, gl.UNSIGNED_BYTE, this.bytes.subarray(from * row, (to + 1) * row));
  }
}
/** Partes do WebGLRenderer que os tipos do Phaser não mostram */
interface GlRenderer {
  gl: WebGLRenderingContext;
  glTextureUnits: { bind(texture: unknown, unit: number): void };
  glWrapper: { updateTexturing(state: { texturing: { flipY: boolean; premultiplyAlpha: boolean } }): void };
}

/** Força (0 a 1) num ponto: `along` = px desde o começo, `off` = px para o lado */
type Field = (along: number, off: number) => number;

/** Lápis de uma folha: tudo em px do mundo; `v` = força, `heat` = cor */
export class Pen {
  constructor(private sheet: Sheet) {}

  dot(x: number, y: number, v: number, heat: Heat) {
    if (v > 0) this.sheet.put(x, y, RAMPS[heat][Math.min(SHADES, Math.round(v * SHADES))]);
  }
  color(x: number, y: number, pixel: number) {
    this.sheet.put(x, y, pixel);
  }

  /** O retângulo do mundo aparece na folha? */
  sees({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
    const { left, top, right, bottom } = this.sheet.bounds;
    return x <= right && y <= bottom && x + w >= left && y + h >= top;
  }

  /** Reta de 1 px; `v` = força fixa ou por distância andada */
  line(x1: number, y1: number, x2: number, y2: number, v: number | ((d: number) => number), heat: Heat) {
    const [dx, dy] = [x2 - x1, y2 - y1];
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
    const len = Math.hypot(dx, dy);
    for (let i = 0; i <= n; i++) this.dot(x1 + (dx * i) / n, y1 + (dy * i) / n, typeof v === 'number' ? v : v((len * i) / n), heat);
  }

  /** Linha quebrada de 1 px por uma lista de pontos */
  path(points: [number, number][], v: number, heat: Heat) {
    for (let i = 1; i < points.length; i++) this.line(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1], v, heat);
  }

  /** Faixa em volta da reta, até `r` px para cada lado, pintada por um campo de força */
  band(x1: number, y1: number, x2: number, y2: number, r: number, field: Field, heat: Heat) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 0.5) return;
    const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len];
    const { left, top, right, bottom } = this.sheet.bounds;
    // Anda pelo eixo mais comprido e varre a grossura no outro
    const wide = Math.abs(ux) >= Math.abs(uy);
    const [u, w] = wide ? [ux, uy] : [uy, ux];
    const [a1, a2, b1] = wide ? [x1, x2, y1] : [y1, y2, x1];
    const [amin, amax, bmin, bmax] = wide ? [left, right, top, bottom] : [top, bottom, left, right];
    const reach = r / Math.abs(u);
    const from = Math.max(amin, Math.floor(Math.min(a1, a2) - r));
    const to = Math.min(amax, Math.ceil(Math.max(a1, a2) + r));
    for (let a = from; a <= to; a++) {
      const mid = b1 + ((a + 0.5 - a1) * w) / u;
      const lo = Math.max(bmin, Math.floor(mid - reach));
      const hi = Math.min(bmax, Math.ceil(mid + reach));
      for (let b = lo; b <= hi; b++) {
        const [x, y] = wide ? [a, b] : [b, a];
        const [px, py] = [x + 0.5 - x1, y + 0.5 - y1];
        const along = px * ux + py * uy;
        const off = py * ux - px * uy;
        if (along < 0 || along > len || Math.abs(off) > r) continue;
        this.dot(x, y, field(along, off), heat);
      }
    }
  }

  /** Anel de raio `r` e grossura `e`; `v` = força fixa ou por ponto (px a partir do centro; `q` = 0 na borda de dentro, 1 na de fora) */
  ring(x: number, y: number, r: number, e: number, v: number | ((dx: number, dy: number, q: number) => number), heat: Heat) {
    const out = r + e / 2;
    const inner = Math.max(0, r - e / 2);
    const put = (dx: number, dy: number) => this.dot(x + dx, y + dy, typeof v === 'number' ? v : v(dx, dy, (Math.sqrt(dx * dx + dy * dy) - inner) / e), heat);
    for (let dy = -Math.floor(out); dy <= out; dy++) {
      const from = Math.abs(dy) < inner ? Math.ceil(Math.sqrt(inner * inner - dy * dy)) : 0;
      const to = Math.floor(Math.sqrt(out * out - dy * dy));
      for (let dx = from; dx <= to; dx++) {
        put(dx, dy);
        if (dx) put(-dx, dy);
      }
    }
  }

  /** Disco com a força dada pela distância ao centro (0 a 1) */
  disc(x: number, y: number, r: number, field: (q: number, dx: number, dy: number) => number, heat: Heat) {
    for (let dy = -Math.floor(r); dy <= r; dy++) {
      const wide = Math.floor(Math.sqrt(r * r - dy * dy));
      for (let dx = -wide; dx <= wide; dx++) this.dot(x + dx, y + dy, field(Math.sqrt(dx * dx + dy * dy) / r, dx, dy), heat);
    }
  }
}

/** Quadro a quadro de um efeito: `k` vai de 0 a 1; `ms` desde o começo */
export type Paint = (pen: Pen, k: number, ms: number) => void;

/** Grão solto: risco de faísca, ponto de luz, bolha, lasca ou gota */
export interface Mote {
  kind: 'spark' | 'mote' | 'bubble' | 'chip' | 'drop';
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Duração (ms) */
  life: number;
  /** Faísca, ponto e bolha */
  heat?: Heat;
  /** Força no começo (faísca, ponto) */
  force?: number;
  /** Lasca e gota: cores 0xRRGGBB, da clara à escura */
  colors?: number[];
  /** Lado em px (lasca, gota) ou raio (bolha) */
  size?: number;
  gravity?: number;
  /** Quanto da velocidade se perde por segundo */
  drag?: number;
  /** Quica na rocha com esta fração da velocidade (sem isto, some ao bater) */
  bounce?: number;
  /** Puxa para um ponto, girando em volta (px/s²) */
  pull?: { x: number; y: number; force: number };
  /** Bateu na rocha e acabou */
  onHit?: (x: number, y: number) => void;
}
interface LiveMote extends Mote {
  t: number;
  seed: number;
  resting?: boolean;
}

export class PixelFx {
  private glow: Sheet;
  private matter: Sheet;
  private pens: { glow: Pen; matter: Pen };
  private paints: { draw: Paint; layer: 'glow' | 'matter'; life: number; t: number }[] = [];
  private motes: LiveMote[] = [];
  private enabled: boolean;

  constructor(
    scene: Phaser.Scene,
    /** Rocha: as lascas quicam nela */
    private solid: (x: number, y: number) => boolean = () => false,
  ) {
    this.enabled = scene.renderer.type === Phaser.WEBGL;
    this.glow = new Sheet(scene, 'glow', GLOW_DEPTH, true);
    this.matter = new Sheet(scene, 'matter', MATTER_DEPTH, false);
    this.pens = { glow: new Pen(this.glow), matter: new Pen(this.matter) };
    const update = (_t: number, delta: number) => this.update(delta);
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, update);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.POST_UPDATE, update));
  }

  /** Desenho com vida própria; `life` Infinity = até a cena acabar. Devolve quem o apaga antes da hora */
  paint(layer: 'glow' | 'matter', life: number, draw: Paint) {
    const p = { draw, layer, life, t: 0 };
    this.paints.push(p);
    return () => void (p.life = 0);
  }

  mote(m: Mote) {
    if (this.motes.length >= MAX_MOTES) this.motes.shift();
    this.motes.push({ ...m, t: 0, seed: Math.random() });
  }

  private update(delta: number) {
    if (!this.enabled) return;
    this.glow.begin();
    this.matter.begin();
    // Por índice: um desenho ou grão pode criar outros enquanto roda, e eles entram na mesma volta
    for (let i = 0; i < this.paints.length; i++) {
      const p = this.paints[i];
      if (p.t >= p.life) continue;
      p.draw(this.pens[p.layer], p.life === Infinity ? 0 : p.t / p.life, p.t);
      p.t += delta;
    }
    this.paints = this.paints.filter((p) => p.t < p.life);
    const dt = Math.min(delta, 50) / 1000;
    const alive: LiveMote[] = [];
    for (let i = 0; i < this.motes.length; i++) if (this.step(this.motes[i], dt, delta)) alive.push(this.motes[i]);
    this.motes = alive;
    this.glow.end();
    this.matter.end();
  }

  private step(m: LiveMote, dt: number, delta: number) {
    m.t += delta;
    if (m.t >= m.life) return false;
    if (!m.resting) {
      m.vy += (m.gravity ?? 0) * dt;
      if (m.drag) {
        const keep = Math.max(0, 1 - m.drag * dt);
        m.vx *= keep;
        m.vy *= keep;
      }
      if (m.pull) {
        const [dx, dy] = [m.pull.x - m.x, m.pull.y - m.y];
        const d = Math.hypot(dx, dy) || 1;
        m.vx += (dx / d) * m.pull.force * dt;
        m.vy += (dy / d) * m.pull.force * dt;
      }
      const nx = m.x + m.vx * dt;
      const ny = m.y + m.vy * dt;
      const checks = m.kind === 'chip' || m.kind === 'drop' || m.bounce !== undefined;
      if (checks && this.solid(nx, ny)) {
        if (m.bounce === undefined) {
          m.onHit?.(m.x, m.y);
          return false;
        }
        if (this.solid(m.x, ny)) {
          m.vy *= -m.bounce;
          m.vx *= 0.7;
          if (Math.abs(m.vy) < 30) m.resting = true;
        } else m.vx *= -m.bounce;
      } else {
        m.x = nx;
        m.y = ny;
      }
    }
    this.draw(m);
    return true;
  }

  private draw(m: LiveMote) {
    const k = m.t / m.life;
    const { glow, matter } = this.pens;
    const heat = m.heat ?? 'fire';
    const force = (m.force ?? 1) * (1 - k * k * 0.85);
    switch (m.kind) {
      case 'spark': {
        // Risco no rumo do voo, mais quente na ponta
        const tail = Math.min(0.03, m.t / 1000);
        glow.line(m.x - m.vx * tail, m.y - m.vy * tail, m.x, m.y, (d) => force * (0.35 + 0.65 * Math.min(1, d / 6)), heat);
        glow.dot(m.x, m.y, force, heat);
        break;
      }
      case 'mote': {
        const v = force * (0.75 + 0.25 * Math.sin(m.t * 0.02 + m.seed * 20));
        glow.dot(m.x, m.y, v, heat);
        if ((m.size ?? 1) > 1) for (const [dx, dy] of CROSS) glow.dot(m.x + dx, m.y + dy, v * 0.5, heat);
        break;
      }
      case 'bubble': {
        const r = m.size ?? 1.5;
        const x = m.x + Math.sin(m.t * 0.008 + m.seed * 9) * 1.5;
        glow.ring(x, m.y, r, 1, 0.5 * force, heat);
        glow.dot(x - r * 0.4, m.y - r * 0.5, 0.95 * force, heat);
        break;
      }
      case 'chip':
      case 'drop': {
        if (k > 0.8 && (Math.floor(m.t / 40) & 1)) break; // pisca antes de sumir
        const [light, dark = light] = m.colors ?? [0x808080];
        const size = m.size ?? 1;
        // A lasca gira: a forma muda enquanto voa
        const turn = m.kind === 'drop' || m.resting ? 0 : Math.floor(m.t / 45 + m.seed * 4) & 3;
        const [w, h] = m.kind === 'drop' ? [size, m.vy > 160 ? size + 1 : size] : turn === 1 ? [size, Math.max(1, size - 1)] : turn === 3 ? [Math.max(1, size - 1), size] : [size, size];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) matter.color(m.x + x - w / 2, m.y + y - h, pixelColor(y === 0 && (x > 0 || w === 1) ? light : dark));
        break;
      }
    }
  }
}
const CROSS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
