import type Phaser from 'phaser';
import { GRAVITY, PLAYER, TILE_SIZE as TS } from '../config';
import { TILE } from '../data/tiles';
import type { Area } from './Rooms';

// Por onde os monstros vão: os lugares da fase em que dá para ficar de pé e as ligações entre eles (andar, cair da beirada,
// descer pela viga, pular), com cada queda e cada salto simulados na mesma física do jogo. As ligações são calculadas
// quando alguém precisa delas e ficam guardadas por tipo de corpo; um portão que abre ou uma parede que cai refaz só as
// de perto. Quem voa ou nada procura caminho pelas células livres (`soar`).

/** Corpo de quem anda: tamanho (px), impulso máximo do salto e velocidade máxima no ar (px/s) */
export interface Build {
  id: string;
  w: number;
  h: number;
  jump: number;
  leap: number;
}

/** Ligação de um lugar a outro */
export interface Link {
  kind: 'walk' | 'fall' | 'drop' | 'jump';
  from: number;
  to: number;
  /** Quanto se anda até sair (px) e quanto tempo se passa no ar (ms) */
  run: number;
  air: number;
  /** De onde sai (andando: aonde chega), com que velocidade, e onde pousa */
  x: number;
  vx: number;
  vy: number;
  landX: number;
}

/** Um corpo solto no mundo: os pés em (x, y) */
export interface Mover {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface Route {
  links: Link[];
  /** Lugar aonde o caminho leva */
  goal: number;
  /** Chegou a um lugar que servia? (falso: é só o mais perto que dá) */
  reached: boolean;
  cost: number;
}

/** O que muda na fase e o que a planta não diz */
export interface NavWorld {
  /** Portões fechados */
  barriers: Area[];
  /** Lava, ácido e abismos: quem cai morre */
  deadly: Area[];
  /** Onde monstro não entra: em volta dos saves e nos segredos que o jogador ainda não achou */
  forbidden: Area[];
}

export interface SeekOptions {
  /** Caminho mais longo que vale a pena (ms) */
  limit?: number;
  /** Sem lugar que sirva, vai ao mais perto deste ponto */
  toward?: { x: number; y: number };
  /** Peso a mais (ms) de passar por um lugar */
  shun?: (node: number) => number;
}

const SOLID = 1;
const BEAM = 2;
const SPIKES = 4;
const DEADLY = 8;
const FORBIDDEN = 16;
/** Rocha que para tiros e olhares (a grade só segura corpos) */
const WALL = 32;

/** A física do jogo anda em passos de 1/60 s */
export const DT = 1 / 60;
const FLY_STEPS = 130;
const EPS = 0.01;
/** Folga (px) acima do piso em que vai pousar */
const CLEAR = 13;
/** Salto baixo, para passar um buraco no mesmo piso */
const HOP = 20;
/** Quantos pisos (tiles) abaixo ainda vale pular em vez de cair */
const JUMP_DOWN = 7;
/** Velocidade com que se solta da viga (a mesma do jogador) */
const DROP_SPEED = 120;
/** Velocidades com que se sai de uma beirada */
const FALL_SPEEDS = [45, 120];
/** Pisar em espinhos e sair do chão custam (ms): só se for preciso */
const SPIKE_COST = 900;
const COST = { walk: 0, fall: 60, drop: 120, jump: 240 };
/** Até onde uma mudança na planta alcança as ligações em volta (tiles) */
const TOUCHED = 12;

/** O que já se sabe de um tipo de corpo */
interface Known {
  /** x (px) em que ele fica de pé em cada célula; NaN: não dá; -1: ainda não se sabe */
  spots: Float32Array;
  links: (Link[] | undefined)[];
  /** Por onde o preparo em segundo plano vai */
  warm: number;
}

/** Fila de prioridade: o de menor custo sai primeiro */
class Queue {
  private keys: number[] = [];
  private nodes: number[] = [];

  get size() {
    return this.nodes.length;
  }

  clear() {
    this.keys.length = this.nodes.length = 0;
  }

  push(node: number, key: number) {
    const { keys, nodes } = this;
    let i = nodes.length;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (keys[up] <= key) break;
      keys[i] = keys[up];
      nodes[i] = nodes[up];
      i = up;
    }
    keys[i] = key;
    nodes[i] = node;
  }

  pop() {
    const { keys, nodes } = this;
    const top = nodes[0];
    const key = keys.pop()!;
    const node = nodes.pop()!;
    const n = nodes.length;
    if (!n) return top;
    let i = 0;
    for (;;) {
      let kid = i * 2 + 1;
      if (kid >= n) break;
      if (kid + 1 < n && keys[kid + 1] < keys[kid]) kid++;
      if (keys[kid] >= key) break;
      keys[i] = keys[kid];
      nodes[i] = nodes[kid];
      i = kid;
    }
    keys[i] = key;
    nodes[i] = node;
    return top;
  }
}

export class Nav {
  readonly w: number;
  readonly h: number;
  /** Muda quando a fase muda: os caminhos guardados não valem mais */
  revision = 0;
  private cells: Uint8Array;
  /** Pisos de cada linha: [primeira, última] coluna */
  private floors: [number, number][][] = [];
  private known = new Map<Build, Known>();
  // Rascunho das buscas (`mark` evita limpar tudo a cada uma)
  private queue = new Queue();
  private mark = 0;
  private seen: Uint32Array;
  private closed: Uint32Array;
  private cost: Float32Array;
  private via: (Link | null)[];
  private prev: Int32Array;

  constructor(
    private ground: Phaser.Tilemaps.TilemapLayer,
    world: NavWorld,
  ) {
    this.w = ground.layer.width;
    this.h = ground.layer.height;
    const n = this.w * this.h;
    this.seen = new Uint32Array(n);
    this.closed = new Uint32Array(n);
    this.cost = new Float32Array(n);
    this.prev = new Int32Array(n);
    this.via = new Array(n).fill(null);
    this.cells = this.survey(world);
    this.findFloors();
  }

  // ---------- a planta ----------
  private survey({ barriers, deadly, forbidden }: NavWorld) {
    const { w, h } = this;
    const cells = new Uint8Array(w * h);
    for (let ty = 0; ty < h; ty++) {
      for (let tx = 0; tx < w; tx++) {
        const t = this.ground.getTileAt(tx, ty);
        if (!t) continue;
        if (t.index === TILE.BEAM) cells[ty * w + tx] = BEAM;
        else if (t.index === TILE.SPIKES) cells[ty * w + tx] = SPIKES;
        else if (t.collides) cells[ty * w + tx] = t.index === TILE.GRATE ? SOLID : SOLID | WALL;
      }
    }
    const paint = (areas: Area[], flag: number) => {
      for (const a of areas) {
        for (let ty = Math.max(0, Math.floor(a.y / TS)); ty < Math.min(h, Math.ceil((a.y + a.h) / TS)); ty++)
          for (let tx = Math.max(0, Math.floor(a.x / TS)); tx < Math.min(w, Math.ceil((a.x + a.w) / TS)); tx++) cells[ty * w + tx] |= flag;
      }
    };
    paint(barriers, SOLID);
    paint(deadly, DEADLY);
    paint(forbidden, FORBIDDEN);
    return cells;
  }

  /** A fase mudou (portão, parede, segredo): esquece o que se sabia em volta da mudança */
  refresh(world: NavWorld) {
    const { w } = this;
    const before = this.cells;
    const now = this.survey(world);
    const changed: number[] = [];
    for (let n = 0; n < now.length; n++) if (now[n] !== before[n]) changed.push(n);
    if (!changed.length) return;
    this.cells = now;
    this.findFloors();
    this.revision++;
    const near = new Uint8Array(now.length);
    for (const n of changed) {
      const tx = n % w;
      const ty = Math.floor(n / w);
      for (let y = Math.max(0, ty - TOUCHED); y <= Math.min(this.h - 1, ty + TOUCHED); y++)
        near.fill(1, y * w + Math.max(0, tx - TOUCHED), y * w + Math.min(w, tx + TOUCHED + 1));
    }
    for (const k of this.known.values()) {
      for (let n = 0; n < near.length; n++) {
        if (!near[n]) continue;
        k.spots[n] = -1;
        k.links[n] = undefined;
      }
      k.warm = 0;
    }
  }

  private findFloors() {
    const { w, h, cells } = this;
    this.floors = Array.from({ length: h }, (_, ty) => {
      const runs: [number, number][] = [];
      if (ty >= h - 1) return runs;
      let start = -1;
      for (let tx = 0; tx <= w; tx++) {
        const n = ty * w + tx;
        const stands = tx < w && !(cells[n] & (SOLID | DEADLY | FORBIDDEN)) && !!(cells[n + w] & (SOLID | BEAM));
        if (stands && start < 0) start = tx;
        if (!stands && start >= 0) {
          runs.push([start, tx - 1]);
          start = -1;
        }
      }
      return runs;
    });
  }

  /** Há algo deste tipo dentro do retângulo (px)? Fora do mapa é rocha dos lados e em cima, e abismo embaixo */
  private any(l: number, t: number, r: number, b: number, flags: number) {
    const { w, h, cells } = this;
    if (flags & SOLID && (l < 0 || t < 0 || r > w * TS)) return true;
    if (b > h * TS) return !!(flags & DEADLY);
    for (let ty = Math.max(0, Math.floor(t / TS)); ty <= Math.floor((b - EPS) / TS); ty++)
      for (let tx = Math.max(0, Math.floor(l / TS)); tx <= Math.min(w - 1, Math.floor((r - EPS) / TS)); tx++)
        if (cells[ty * w + tx] & flags) return true;
    return false;
  }

  private ways(b: Build) {
    let k = this.known.get(b);
    if (!k) {
      const n = this.cells.length;
      k = { spots: new Float32Array(n).fill(-1), links: new Array(n), warm: 0 };
      this.known.set(b, k);
    }
    return k;
  }

  /** x (px) em que este corpo fica de pé na célula (o largo encosta para o lado); NaN: não dá */
  spot(b: Build, n: number) {
    const { spots } = this.ways(b);
    if (spots[n] !== -1) return spots[n];
    return (spots[n] = this.findSpot(b, n));
  }

  private findSpot(b: Build, n: number) {
    const { w, cells } = this;
    const below = cells[n + w];
    if (n < 0 || below === undefined || cells[n] & (SOLID | DEADLY | FORBIDDEN) || !(below & (SOLID | BEAM))) return NaN;
    const cx = ((n % w) + 0.5) * TS;
    const feet = (Math.floor(n / w) + 1) * TS;
    const lean = Math.max(0, (b.w - TS) / 2);
    for (const off of lean ? [0, lean, -lean] : [0]) {
      const x = cx + off;
      if (!this.any(x - b.w / 2, feet - b.h, x + b.w / 2, feet, SOLID | DEADLY | FORBIDDEN)) return x;
    }
    return NaN;
  }

  /** Altura do piso deste lugar (px): onde ficam os pés */
  feet(n: number) {
    return (Math.floor(n / this.w) + 1) * TS;
  }

  spiked(n: number) {
    return !!(this.cells[n] & SPIKES);
  }

  /** Quantos px dá para correr reto deste lugar (`dir`: 1 ou -1), até `max`, sem perder o piso nem pisar em espinhos */
  runway(b: Build, n: number, dir: number, max: number) {
    let px = 0;
    for (let at = n + dir; px < max && at % this.w && !Number.isNaN(this.spot(b, at)) && !this.spiked(at); at += dir) px += TS;
    return px;
  }

  /** Indo reto deste lugar, o piso acaba num buraco ou em espinhos (e não numa parede) antes de `max` px? */
  perilous(n: number, dir: number, max: number) {
    const { w, cells } = this;
    for (let i = 1; i * TS <= max; i++) {
      const at = n + dir * i;
      if (Math.floor(at / w) !== Math.floor(n / w) || cells[at] & SOLID) return false;
      if (cells[at] & (SPIKES | DEADLY) || !(cells[at + w] & (SOLID | BEAM))) return true;
    }
    return false;
  }

  /** Um tiro passa em linha reta entre dois pontos? (o mesmo que o Combat acha, sem consultar o mapa) */
  clear(x1: number, y1: number, x2: number, y2: number) {
    const { w, cells } = this;
    const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 8);
    for (let i = 1; i < n; i++) {
      const tx = Math.floor((x1 + ((x2 - x1) * i) / n) / TS);
      const ty = Math.floor((y1 + ((y2 - y1) * i) / n) / TS);
      if (cells[ty * w + tx] & WALL) return false;
    }
    return true;
  }

  /** O lugar em que está (ou em que vai cair) um corpo com os pés em (x, y); -1: nenhum por perto */
  under(b: Build, x: number, y: number, maxDrop = 14) {
    const { w, h, cells } = this;
    const tx = Math.floor(x / TS);
    const ty = Math.floor((y - 1) / TS);
    let best = -1;
    let bestAt = Infinity;
    for (const d of x % TS < TS / 2 ? [0, -1, 1] : [0, 1, -1]) {
      const cx = tx + d;
      if (cx < 0 || cx >= w) continue;
      for (let row = Math.max(0, ty); row < Math.min(h - 1, ty + maxDrop); row++) {
        const n = row * w + cx;
        if (cells[n] & SOLID) break;
        if (!(cells[n + w] & (SOLID | BEAM))) continue;
        // Do lado só vale o piso em que o corpo se apoia, e não o que está mais abaixo
        const at = (row - ty) * 4 + Math.abs(d) * 3;
        if (at < bestAt && !Number.isNaN(this.spot(b, n))) [best, bestAt] = [n, at];
        break;
      }
    }
    return best;
  }

  // ---------- as ligações ----------
  /** Para onde dá para ir deste lugar */
  links(b: Build, n: number) {
    const { links } = this.ways(b);
    return (links[n] ??= this.findLinks(b, n));
  }

  /** Vai calculando em segundo plano: devolve se já acabou */
  warm(b: Build, budgetMs: number) {
    const k = this.ways(b);
    const end = performance.now() + budgetMs;
    while (k.warm < this.cells.length) {
      const n = k.warm++;
      if (k.links[n] || Number.isNaN(this.spot(b, n))) continue;
      k.links[n] = this.findLinks(b, n);
      if (performance.now() > end) return false;
    }
    return true;
  }

  private findLinks(b: Build, n: number) {
    const { w, cells } = this;
    const x = this.spot(b, n);
    if (Number.isNaN(x)) return [];
    const out: Link[] = [];
    const tx = n % w;
    const y = this.feet(n);
    const half = b.w / 2;
    const add = (kind: Link['kind'], to: number, run: number, air: number, from: number, vx: number, vy: number, landX: number) => {
      if (to !== n) out.push({ kind, from: n, to, run, air, x: from, vx, vy, landX });
    };

    // Andar para o lado; sem piso ao lado, cair da beirada
    for (const d of [-1, 1]) {
      const side = tx + d < 0 || tx + d >= w ? -1 : n + d;
      const next = side < 0 ? NaN : this.spot(b, side);
      if (!Number.isNaN(next)) add('walk', side, Math.abs(next - x), 0, next, 0, 0, next);
      else if (side >= 0 && !(cells[side] & SOLID) && !(cells[side + w] & (SOLID | BEAM))) {
        const edge = d > 0 ? (tx + 1) * TS + half : tx * TS - half;
        if (this.any(edge - half, y - b.h, edge + half, y, SOLID)) continue; // o vão é mais estreito que ele
        for (const v of FALL_SPEEDS) {
          const at = this.fly(b, edge, y, v * d, 0);
          if (at) add('fall', at.node, Math.abs(edge - x), at.ms, edge, v * d, 0, at.x);
        }
      }
    }

    // Descer pela viga (se é só viga que segura o corpo)
    if (cells[n + w] & BEAM && !this.any(x - half, y, x + half, y + 1, SOLID)) {
      const at = this.fly(b, x, y, 0, DROP_SPEED, y);
      if (at) add('drop', at.node, 0, at.ms, x, 0, DROP_SPEED, at.x);
    }

    this.findJumps(b, n, x, y, add);
    return out;
  }

  /** Saltos para o ponto mais perto de cada piso ao alcance */
  private findJumps(
    b: Build,
    n: number,
    x: number,
    y: number,
    add: (kind: Link['kind'], to: number, run: number, air: number, from: number, vx: number, vy: number, landX: number) => void,
  ) {
    const { w } = this;
    const tx = n % w;
    const ty = Math.floor(n / w);
    const top = b.jump ** 2 / (2 * GRAVITY);
    for (let row = Math.max(0, ty - Math.floor((top - CLEAR) / TS)); row <= Math.min(this.h - 2, ty + JUMP_DOWN); row++) {
      for (const [a, z] of this.floors[row]) {
        if (row === ty && tx >= a && tx <= z) continue;
        const near = Math.min(z, Math.max(a, tx));
        if (Math.abs(near - tx) * TS > b.leap * 1.4) continue;
        const inward = Math.sign(near - tx) || (tx === a ? 1 : -1);
        for (const cell of [near, near + inward]) {
          if (cell < a || cell > z) continue;
          const to = this.leap(b, x, y, row * w + cell, top);
          if (!to) continue;
          add('jump', to.node, 0, to.ms, x, to.vx, to.vy, to.x);
          break;
        }
      }
    }
  }

  /** O salto mais baixo que leva de (x, y) ao lugar `goal`; null: nenhum chega */
  private leap(b: Build, x: number, y: number, goal: number, top: number) {
    const gx = this.spot(b, goal);
    if (Number.isNaN(gx)) return null;
    const climb = y - this.feet(goal);
    const low = Math.max(climb + CLEAR, HOP);
    if (low > top) return null;
    const row = Math.floor(goal / this.w);
    for (const rise of [low, (low + top) / 2, top]) {
      const vy = -Math.sqrt(2 * GRAVITY * rise);
      const t = -vy / GRAVITY + Math.sqrt((2 * (rise - climb)) / GRAVITY);
      const vx = (gx - x) / t;
      if (Math.abs(vx) > b.leap) continue;
      const at = this.fly(b, x, y, vx, vy);
      if (at && Math.floor(at.node / this.w) === row && Math.abs((at.node % this.w) - (goal % this.w)) <= 1) return { ...at, vx, vy };
    }
    return null;
  }

  /** Um salto qualquer, com os pés em (x, y): onde pousa, ou null se cai num perigo (ou em lugar proibido) */
  hop(b: Build, x: number, y: number, vx: number, vy: number) {
    return this.fly(b, x, y, vx, vy);
  }

  /**
   * Solta o corpo no ar com os pés em (x, y) e devolve onde ele pousa. Encostado numa parede, continua empurrando (é assim
   * que se sobe num degrau). `through`: a altura (px) da viga da qual está descendo. null: cai num perigo ou some.
   */
  private fly(b: Build, x: number, y: number, vx: number, vy: number, through = -1) {
    const half = b.w / 2;
    const p = { x, y, vx, vy };
    for (let i = 1; i <= FLY_STEPS; i++) {
      if (this.step(b, p, through)) {
        const node = this.landing(b, p.x, p.y);
        return node < 0 ? null : { node, x: p.x, ms: i * DT * 1000 };
      }
      if (this.any(p.x - half, p.y - b.h, p.x + half, p.y, DEADLY | FORBIDDEN)) return null;
    }
    return null;
  }

  /**
   * Leva um corpo solto por um passo da física: cai, encosta na rocha, bate a cabeça e pousa. Devolve se está no chão.
   * `through`: a altura (px) da viga da qual está descendo.
   */
  step(b: { w: number; h: number }, p: Mover, through = -1) {
    const half = b.w / 2;
    p.vy = Math.min(p.vy + GRAVITY * DT, PLAYER.maxFallSpeed);
    const nx = p.x + p.vx * DT;
    if (p.vx && !this.any(nx - half, p.y - b.h, nx + half, p.y, SOLID)) p.x = nx;
    let ny = p.y + p.vy * DT;
    if (p.vy < 0) {
      if (this.any(p.x - half, ny - b.h, p.x + half, p.y, SOLID)) {
        ny = (Math.floor((ny - b.h) / TS) + 1) * TS + b.h;
        p.vy = 0;
      }
    } else {
      const line = Math.ceil((p.y - EPS) / TS) * TS;
      if (ny >= line && line !== through && this.any(p.x - half, line, p.x + half, line + 1, SOLID | BEAM)) {
        p.y = line;
        p.vy = 0;
        return true;
      }
    }
    p.y = ny;
    return false;
  }

  /** Um tiro deste tamanho (px) bate na rocha aqui? */
  blocks(x: number, y: number, size: number) {
    const r = size / 2;
    return this.any(x - r, y - r, x + r, y + r, WALL);
  }

  /** O lugar de quem pousou em x no piso de altura `line` */
  private landing(b: Build, x: number, line: number) {
    const row = line / TS - 1;
    const tx = Math.floor(x / TS);
    for (const d of x % TS < TS / 2 ? [0, -1, 1] : [0, 1, -1]) {
      const cx = tx + d;
      if (cx < 0 || cx >= this.w) continue;
      const n = row * this.w + cx;
      if (!Number.isNaN(this.spot(b, n))) return n;
    }
    return -1;
  }

  // ---------- as buscas ----------
  /**
   * O caminho mais rápido até um lugar que sirva: `want` diz quanto o lugar pesa (ms, somado ao tempo de chegar lá) ou null
   * se não serve. Sem nenhum, com `toward`, vai até o mais perto daquele ponto.
   */
  seek(
    b: Build,
    from: number,
    speed: number,
    want: (node: number, cost: number) => number | null,
    { limit = 9000, toward, shun }: SeekOptions = {},
  ): Route | null {
    if (from < 0) return null;
    const { queue, cost, seen, closed, prev, via, w } = this;
    const mark = ++this.mark;
    queue.clear();
    cost[from] = 0;
    seen[from] = mark;
    via[from] = null;
    queue.push(from, 0);
    let best = -1;
    let bestCost = Infinity;
    let near = from;
    let nearAt = Infinity;
    while (queue.size) {
      const n = queue.pop();
      if (closed[n] === mark) continue;
      closed[n] = mark;
      const g = cost[n];
      if (g >= bestCost) break;
      const weight = want(n, g);
      if (weight !== null && g + weight < bestCost) [best, bestCost] = [n, g + weight];
      if (toward) {
        const at = Math.abs(((n % w) + 0.5) * TS - toward.x) + 1.5 * Math.abs((Math.floor(n / w) + 1) * TS - toward.y) + g * 0.004;
        if (at < nearAt) [near, nearAt] = [n, at];
      }
      for (const l of this.links(b, n)) {
        if (closed[l.to] === mark) continue;
        const c = g + (l.run / speed) * 1000 + l.air + COST[l.kind] + (this.cells[l.to] & SPIKES ? SPIKE_COST : 0) + (shun?.(l.to) ?? 0);
        if (c > limit || (seen[l.to] === mark && c >= cost[l.to])) continue;
        seen[l.to] = mark;
        cost[l.to] = c;
        prev[l.to] = n;
        via[l.to] = l;
        queue.push(l.to, c);
      }
    }
    const reached = best >= 0;
    const goal = reached ? best : toward ? near : -1;
    if (goal < 0) return null;
    const links: Link[] = [];
    for (let n = goal; n !== from; n = prev[n]) links.push(via[n]!);
    return { links: links.reverse(), goal, reached, cost: cost[goal] };
  }

  /** O corpo (w x h, pelo centro) passa em linha reta entre dois pontos? */
  sweep(w: number, h: number, x1: number, y1: number, x2: number, y2: number, flags = SOLID | DEADLY | FORBIDDEN) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 8));
    for (let i = 0; i <= steps; i++) {
      const x = x1 + ((x2 - x1) * i) / steps;
      const y = y1 + ((y2 - y1) * i) / steps;
      if (this.any(x - w / 2, y - h / 2, x + w / 2, y + h / 2, flags)) return false;
    }
    return true;
  }

  /** Cabe um corpo no ar com o centro aqui? (também não é lugar proibido nem perigo) */
  open(w: number, h: number, x: number, y: number) {
    return !this.any(x - w / 2, y - h / 2, x + w / 2, y + h / 2, SOLID | DEADLY | FORBIDDEN);
  }

  /**
   * Caminho pelo ar (ou pela água, com `medium`) de um centro a outro, em pontos (px). null: não há. O corpo alto se ajeita
   * na célula, como quem anda.
   */
  soar(w: number, h: number, from: { x: number; y: number }, to: { x: number; y: number }, medium?: (x: number, y: number) => boolean, limit = 60) {
    const { queue, cost, seen, closed, prev, w: cols, h: rows } = this;
    const lean = Math.max(0, (h - TS) / 2);
    const hold = (n: number): number => {
      // y do centro em que o corpo cabe nesta célula
      const x = ((n % cols) + 0.5) * TS;
      const y = (Math.floor(n / cols) + 0.5) * TS;
      for (const off of lean ? [0, lean, -lean] : [0]) if (this.open(w, h, x, y + off) && (!medium || medium(x, y + off))) return y + off;
      return NaN;
    };
    const cellOf = (p: { x: number; y: number }) => Math.floor(p.y / TS) * cols + Math.floor(p.x / TS);
    const start = cellOf(from);
    const goal = cellOf(to);
    if (start < 0 || goal < 0 || start >= cols * rows || goal >= cols * rows) return null;
    const mark = ++this.mark;
    const far = (n: number) => Math.hypot((n % cols) - (goal % cols), Math.floor(n / cols) - Math.floor(goal / cols));
    queue.clear();
    cost[start] = 0;
    seen[start] = mark;
    queue.push(start, far(start));
    let near = start;
    let nearAt = far(start);
    let count = 0;
    while (queue.size && count++ < 900) {
      const n = queue.pop();
      if (closed[n] === mark) continue;
      closed[n] = mark;
      const d = far(n);
      if (d < nearAt) [near, nearAt] = [n, d];
      if (n === goal) break;
      const tx = n % cols;
      const ty = Math.floor(n / cols);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if ((!dx && !dy) || tx + dx < 0 || tx + dx >= cols || ty + dy < 0 || ty + dy >= rows) continue;
          const m = n + dy * cols + dx;
          if (closed[m] === mark || Number.isNaN(hold(m))) continue;
          // Na diagonal, os dois cantos precisam estar livres
          if (dx && dy && (Number.isNaN(hold(n + dx)) || Number.isNaN(hold(n + dy * cols)))) continue;
          const c = cost[n] + (dx && dy ? 1.42 : 1);
          if (c > limit || (seen[m] === mark && c >= cost[m])) continue;
          seen[m] = mark;
          cost[m] = c;
          prev[m] = n;
          queue.push(m, c + far(m));
        }
      }
    }
    if (near === start) return null;
    const cells: number[] = [];
    for (let n = near; n !== start; n = prev[n]) cells.push(n);
    const points = cells.reverse().map((n) => ({ x: ((n % cols) + 0.5) * TS, y: hold(n) }));
    if (near === goal && this.open(w, h, to.x, to.y)) points.push({ x: to.x, y: to.y });
    // Estica o fio: pula os pontos que uma linha reta já alcança
    const taut: { x: number; y: number }[] = [];
    let at = from;
    for (let i = 0; i < points.length;) {
      let j = i;
      while (j + 1 < points.length && this.sweep(w, h, at.x, at.y, points[j + 1].x, points[j + 1].y)) j++;
      taut.push(points[j]);
      at = points[j];
      i = j + 1;
    }
    return taut;
  }
}
