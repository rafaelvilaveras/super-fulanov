import Phaser from 'phaser';
import { actOf } from '../data/rooms';

// Minimapa: canvas com 1 pixel por bloco, desenhado pela cena do jogo e mostrado pelo HUD.
// - Canto da tela: recorte da sala atual em volta do jogador.
// - M: mapa inteiro. Na campanha é o mundo todo (as salas encaixadas pelas portas); no PvP/treino, o próprio mapa.
// Campanha: tudo começa escuro e vai sendo descoberto pelo que já passou pela câmera.
// PvP/treino: aberto, com a posição dos jogadores.

const REDRAW_MS = 100;

type RGBA = readonly [number, number, number, number];
/** A planta: vazio, rocha e a beira dela, na cor de cada ato */
const ROCK: Record<number, { empty: RGBA; solid: RGBA; edge: RGBA }> = {
  1: { empty: [20, 15, 24, 225], solid: [62, 53, 68, 255], edge: [158, 143, 130, 255] },
  2: { empty: [6, 22, 30, 225], solid: [28, 62, 68, 255], edge: [128, 184, 168, 255] },
};
/** O que se marca nela (0xRRGGBB) */
export const MAP_COLORS = { exit: 0xf2c46a, save: 0x7ff0e0, gate: 0xe0484e, me: 0xffffff } as const;
const rgba = (color: number): RGBA => [color >> 16, (color >> 8) & 255, color & 255, 255];
const C_DOOR = rgba(MAP_COLORS.exit);
const C_SAVE = rgba(MAP_COLORS.save);
const C_WATER: RGBA = [16, 70, 84, 235];
const C_FOG: RGBA = [0, 0, 0, 235];

export interface MapDot {
  x: number;
  y: number;
  color: number;
  /** Jogador local: branco, pisca (a cor dele aparece entre as piscadas) */
  me?: boolean;
}

// ---------- Planta das salas (lida direto do JSON do Tiled, sem montar camadas) ----------

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface RoomPlan {
  key: string;
  w: number;
  h: number;
  tile: number;
  /** Cores de cada bloco (RGBA), já com portas e saves */
  pixels: Uint8ClampedArray;
  /** Portas em blocos */
  doors: (Rect & { to: string })[];
  /** Cor da rocha: a do que ainda está tapado */
  solid: RGBA;
}

interface TiledJSON {
  width: number;
  height: number;
  tilewidth: number;
  layers: {
    name: string;
    data?: number[];
    objects?: { type: string; x: number; y: number; width?: number; height?: number; properties?: { name: string; value: unknown }[] }[];
  }[];
}

const plans = new Map<string, RoomPlan>();

function roomPlan(scene: Phaser.Scene, key: string): RoomPlan {
  const cached = plans.get(key);
  if (cached) return cached;
  const json = (scene.cache.tilemap.get(key) as { data: TiledJSON }).data;
  const { width: w, height: h, tilewidth: t } = json;
  const ground = json.layers.find((l) => l.name === 'ground')?.data ?? [];
  const objects = json.layers.find((l) => l.name === 'objects')?.objects ?? [];

  const rock = ROCK[actOf(key)];
  const solid = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h || ground[y * w + x] > 0;
  const px = new Uint8ClampedArray(w * h * 4);
  const set = (x: number, y: number, c: RGBA) => {
    if (x >= 0 && y >= 0 && x < w && y < h) px.set(c, (y * w + x) * 4);
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!solid(x, y)) set(x, y, rock.empty);
      // Borda das paredes (sólido encostado em espaço livre) mais clara: o desenho da sala fica legível
      else if (!solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1)) set(x, y, rock.edge);
      else set(x, y, rock.solid);
    }
  }

  const doors: RoomPlan['doors'] = [];
  for (const o of objects) {
    if (o.type === 'water') {
      // Só o que é vazio se enche: a rocha e a beira dela continuam por cima
      for (let y = Math.round(o.y / t); y < Math.round((o.y + (o.height ?? 0)) / t); y++)
        for (let x = Math.round(o.x / t); x < Math.round((o.x + (o.width ?? 0)) / t); x++) if (!solid(x, y)) set(x, y, C_WATER);
    }
    if (o.type === 'door' || o.type === 'exit') {
      const d = {
        x: Math.round(o.x / t),
        y: Math.round(o.y / t),
        w: Math.max(1, Math.round((o.width ?? 0) / t)),
        h: Math.max(1, Math.round((o.height ?? 0) / t)),
        to: String(o.properties?.find((p) => p.name === 'to')?.value ?? ''),
      };
      if (o.type === 'door') doors.push(d);
      for (let y = d.y; y < d.y + d.h; y++) for (let x = d.x; x < d.x + d.w; x++) set(x, y, C_DOOR);
    } else if (o.type === 'save') {
      set(Math.floor(o.x / t), Math.floor((o.y - 1) / t), C_SAVE);
    }
  }

  const plan = { key, w, h, tile: t, pixels: px, doors, solid: rock.solid };
  plans.set(key, plan);
  return plan;
}

/** A planta de um mapa como imagem (1 px por bloco), para as telas */
export function planImage(scene: Phaser.Scene, room: string) {
  const { w, h, pixels } = roomPlan(scene, room);
  const key = `planta-${room}`;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, w, h)!;
    tex.getContext().putImageData(new ImageData(new Uint8ClampedArray(pixels), w, h), 0, 0);
    tex.refresh();
  }
  return { key, w, h };
}

// ---------- Mundo da campanha: cada sala encaixada na vizinha pela porta ----------

interface World {
  /** Canto de cada sala no mundo, em blocos */
  at: Map<string, { x: number; y: number }>;
  w: number;
  h: number;
}

let world: World | null = null;

/**
 * Posiciona as salas a partir de `start`: a sala do outro lado de uma porta na borda direita fica à direita,
 * com a porta de volta na mesma altura (idem esquerda, cima, baixo). Ligações que não fecham na geometria
 * (o circuito volta ao início indo sempre em frente) ficam só como porta: a sala já foi posicionada por outro caminho.
 */
function worldLayout(scene: Phaser.Scene, start: string): World {
  if (world) return world;
  const at = new Map<string, { x: number; y: number }>([[start, { x: 0, y: 0 }]]);
  const queue = [start];
  while (queue.length) {
    const key = queue.shift()!;
    const a = roomPlan(scene, key);
    const pa = at.get(key)!;
    for (const door of a.doors) {
      if (!door.to || at.has(door.to)) continue;
      const b = roomPlan(scene, door.to);
      const back = b.doors.find((d) => d.to === key) ?? { x: 0, y: 0, w: 1, h: 1 };
      let pos: { x: number; y: number };
      if (door.x + door.w >= a.w) pos = { x: pa.x + a.w, y: pa.y + door.y - back.y };
      else if (door.x <= 0) pos = { x: pa.x - b.w, y: pa.y + door.y - back.y };
      else if (door.y <= 0) pos = { x: pa.x + door.x - back.x, y: pa.y - b.h };
      else pos = { x: pa.x + door.x - back.x, y: pa.y + a.h };
      at.set(door.to, pos);
      queue.push(door.to);
    }
  }
  // Leva tudo para coordenadas positivas
  const xs = [...at].map(([k, p]) => [p.x, p.x + roomPlan(scene, k).w]).flat();
  const ys = [...at].map(([k, p]) => [p.y, p.y + roomPlan(scene, k).h]).flat();
  const ox = Math.min(...xs);
  const oy = Math.min(...ys);
  for (const p of at.values()) {
    p.x -= ox;
    p.y -= oy;
  }
  world = { at, w: Math.max(...xs) - ox, h: Math.max(...ys) - oy };
  return world;
}

// ---------- Minimapa ----------

export interface MinimapOptions {
  /** Campanha: blocos descobertos de cada sala (o array é alterado no lugar). Sem isto o mapa fica aberto. */
  explored?: (room: string, size: number) => Uint8Array;
  /** Campanha: sala de início do mundo (o M mostra todas as salas ligadas a ela) */
  worldStart?: string;
  /** Este bloco ("x,y") ainda está atrás da rocha que tapa um segredo? (aparece como rocha) */
  veiled?: (cell: string) => boolean;
  /** Portões ainda fechados (px do mundo) */
  gates?: () => { x: number; y: number; w: number; h: number }[];
}

let active: Minimap | null = null;
let serial = 0;

/** Minimapa da cena atual (o HUD lê daqui), ou null */
export const getMinimap = () => active;

export class Minimap {
  readonly key = `minimap-${++serial}`;
  readonly w: number;
  readonly h: number;
  /** Ponto em foco (jogador), em blocos da sala */
  focusX = 0;
  focusY = 0;
  /** O HUD está mostrando o mapa inteiro (só então o mundo é redesenhado) */
  wantFull = false;
  private plan: RoomPlan;
  private tex: Phaser.Textures.CanvasTexture;
  private view: ImageData;
  private explored: Uint8Array | null;
  private timer = REDRAW_MS;
  private dots: MapDot[] = [];
  private world: { tex: Phaser.Textures.CanvasTexture; data: World; image: ImageData; key: string } | null = null;
  private fullDrawn = false;

  constructor(
    private scene: Phaser.Scene,
    roomKey: string,
    private opts: MinimapOptions = {},
  ) {
    this.plan = roomPlan(scene, roomKey);
    this.w = this.plan.w;
    this.h = this.plan.h;
    this.explored = opts.explored?.(roomKey, this.w * this.h) ?? null;
    this.tex = scene.textures.createCanvas(this.key, this.w, this.h)!;
    this.view = this.tex.getContext().createImageData(this.w, this.h);
    for (let i = 0; i < this.w * this.h; i++) this.paint(i, !this.explored || !!this.explored[i]);

    if (opts.worldStart && opts.explored) {
      const data = worldLayout(scene, opts.worldStart);
      if (data.at.has(roomKey)) {
        const key = `${this.key}-mundo`;
        const tex = scene.textures.createCanvas(key, data.w, data.h)!;
        this.world = { tex, data, image: tex.getContext().createImageData(data.w, data.h), key };
      }
    }

    active = this;
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  /** Textura e tamanho do mapa inteiro (M) */
  get fullKey() {
    return this.world?.key ?? this.key;
  }
  get fullW() {
    return this.world?.data.w ?? this.w;
  }
  get fullH() {
    return this.world?.data.h ?? this.h;
  }

  /** Copia o bloco i da planta (ou a névoa) para a imagem da sala */
  private paint(i: number, visible: boolean) {
    const { data } = this.view;
    if (!visible) data.set(C_FOG, i * 4);
    else if (this.opts.veiled?.(`${i % this.w},${Math.floor(i / this.w)}`)) data.set(this.plan.solid, i * 4);
    else data.set(this.plan.pixels.subarray(i * 4, i * 4 + 4), i * 4);
  }
  /** Um segredo foi achado: o que ele tapava aparece */
  repaint() {
    for (let i = 0; i < this.w * this.h; i++) this.paint(i, !this.explored || !!this.explored[i]);
  }

  /** Marca como descoberto o que a câmera está vendo */
  private explore(cam: Phaser.Cameras.Scene2D.Camera) {
    const ex = this.explored;
    if (!ex) return;
    const v = cam.worldView;
    if (!v.width) return; // antes do primeiro quadro, a câmera ainda não olha para nada
    const t = this.plan.tile;
    const x0 = Math.max(0, Math.floor(v.x / t));
    const y0 = Math.max(0, Math.floor(v.y / t));
    const x1 = Math.min(this.w - 1, Math.floor(v.right / t));
    const y1 = Math.min(this.h - 1, Math.floor(v.bottom / t));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * this.w + x;
        if (ex[i]) continue;
        ex[i] = 1;
        this.paint(i, true);
      }
    }
  }

  /** Chamar no update da cena: descobre, redesenha (10x por segundo) e põe os pontos */
  update(delta: number, focus: { x: number; y: number }, dots: MapDot[]) {
    const t = this.plan.tile;
    this.focusX = focus.x / t;
    this.focusY = focus.y / t;
    this.dots = dots;
    this.timer += delta;
    // Abriu o mapa agora: desenha o mundo já, sem esperar o próximo ciclo
    const openedNow = this.wantFull && !this.fullDrawn;
    if (this.timer < REDRAW_MS && !openedNow) return;
    this.timer = 0;
    this.explore(this.scene.cameras.main);

    const ctx = this.tex.getContext();
    ctx.putImageData(this.view, 0, 0);
    this.drawGates(ctx, 0, 0);
    this.drawDots(ctx, 0, 0);
    this.tex.refresh();

    this.fullDrawn = this.wantFull;
    if (this.wantFull && this.world) this.drawWorld();
  }

  /** Portões fechados já vistos */
  private drawGates(ctx: CanvasRenderingContext2D, ox: number, oy: number) {
    const t = this.plan.tile;
    ctx.fillStyle = `#${MAP_COLORS.gate.toString(16)}`;
    for (const g of this.opts.gates?.() ?? []) {
      const [x, y] = [Math.round(g.x / t), Math.round(g.y / t)];
      if (this.explored && !this.explored[y * this.w + x]) continue;
      ctx.fillRect(ox + x, oy + y, Math.max(1, Math.round(g.w / t)), Math.max(1, Math.round(g.h / t)));
    }
  }

  private drawDots(ctx: CanvasRenderingContext2D, ox: number, oy: number) {
    const t = this.plan.tile;
    const blink = Math.floor(this.scene.time.now / 300) % 2 === 0;
    for (const d of this.dots) {
      ctx.fillStyle = d.me && blink ? '#ffffff' : `#${d.color.toString(16).padStart(6, '0')}`;
      ctx.fillRect(ox + Math.floor(d.x / t) - 1, oy + Math.floor((d.y - 1) / t) - 1, 2, 2);
    }
  }

  /** Mundo inteiro: só os blocos já descobertos de cada sala (o resto fica transparente) */
  private drawWorld() {
    const { tex, data, image } = this.world!;
    const out = image.data;
    out.fill(0);
    for (const [key, pos] of data.at) {
      const plan = roomPlan(this.scene, key);
      const seen = this.opts.explored!(key, plan.w * plan.h);
      for (let y = 0; y < plan.h; y++) {
        for (let x = 0; x < plan.w; x++) {
          const i = y * plan.w + x;
          if (!seen[i]) continue;
          // A sala de agora como ela está (com o que ainda tapa os segredos)
          const from = key === this.plan.key ? this.view.data : plan.pixels;
          out.set(from.subarray(i * 4, i * 4 + 4), ((pos.y + y) * data.w + pos.x + x) * 4);
        }
      }
    }
    const ctx = tex.getContext();
    ctx.putImageData(image, 0, 0);
    const here = data.at.get(this.plan.key)!;
    this.drawGates(ctx, here.x, here.y);
    this.drawDots(ctx, here.x, here.y);
    tex.refresh();
  }

  private destroy() {
    if (active === this) active = null;
    // O HUD pode ainda estar desenhando a textura neste frame: remove no seguinte
    const textures = this.scene.textures;
    const keys = [this.key, this.world?.key].filter((k): k is string => !!k);
    setTimeout(() => keys.forEach((k) => textures.remove(k)), 0);
  }
}

// ---------- Descoberto na campanha: por sala, em bits, para caber no save ----------

export function encodeExplored(bits: Uint8Array) {
  const bytes = new Uint8Array(Math.ceil(bits.length / 8));
  bits.forEach((b, i) => {
    if (b) bytes[i >> 3] |= 1 << (i & 7);
  });
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s);
}

export function decodeExplored(text: string, length: number) {
  const bits = new Uint8Array(length);
  try {
    const s = atob(text);
    for (let i = 0; i < length; i++) bits[i] = (s.charCodeAt(i >> 3) >> (i & 7)) & 1;
  } catch {
    // Save corrompido: sala volta a ficar escura
  }
  return bits;
}
