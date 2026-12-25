// Montador de cenários: a fase declara os salões em tiles (de onde até onde, teto e piso) e o que há em cada tramo entre
// as colunas; as peças se ajustam à planta (piso, teto, degraus), e as tochas, os altares e a tralha do chão acham lugar
// sozinhos. O jeito de cada peça vem do kit da direção de arte (kits/). O resultado é a cena que compose.mjs pinta.
import { wall as stoneWall } from './architecture.mjs';
import { caveWall } from './cavern.mjs';
import { fleshWall, socket, vessels } from './flesh.mjs';
import { wallVisible } from './layers.mjs';
import { hash } from './noise.mjs';
import { Plan, TILE as T } from './plan.mjs';
import { masonry } from './relief.mjs';
import { SWINGS } from './swings.mjs';
import { zonesOf } from './zones.mjs';

/** Vista da campanha: tamanho, e quanto o piso fica abaixo do topo dela */
const VIEW = { w: 640, h: 360, floor: 248 };
/** A maior das arenas e do treino (ARENA_ZOOM em src/config.ts) */
export const ARENA_VIEW = { w: 960, h: 540 };
/** Espaço livre em volta do que o jogador precisa enxergar (px para cada lado) */
const CLEARANCE = { save: 62, weapon: 34, powerup: 28, item: 20, key: 40, lever: 34, gate: 40, exit: 44, jumppad: 40, spawn: 26, vent: 40 };
/** Largura de uma faixa de nuvem, antes de se repetir (px) */
const MIST_W = 1536;
/** Distância mínima entre tochas do mesmo salão */
const TORCH_GAP = 270;

export class Stage {
  /**
   * `tombs`: blocos sólidos desenhados como objeto; `far` e `mid`: (largura, altura) => paisagem; `deep`: a de baixo
   * d'água, presa à superfície; `view` = a maior vista em que a sala aparece (nas arenas a câmera fica mais longe);
   * `loose` = os objetos frágeis (loose.mjs) saem da pintura e quebram no jogo
   */
  constructor(room, look, kit, { chunks = [6, 2], tombs = [], far, mid, deep, view = VIEW, loose = view === VIEW } = {}) {
    Object.assign(this, { room, look, kit, chunks, tombs, loose });
    /** Quem dá cada luz: objeto => índices em `lights` (fedBy) */
    this.lamps = new Map();
    /** A corrente de cada objeto que balança (swings.mjs): objeto => { x, top (do teto), foot (o gancho), draw } */
    this.cords = new Map();
    this.plan = new Plan(room, { tombs });
    this.painters = [];
    this.hangers = [];
    this.halls = [];
    this.solids = [];
    for (const list of ['back', 'front', 'torches', 'lights', 'shafts', 'silhouettes', 'falls', 'living', 'mists', 'chimes']) this[list] = [];
    const { w, h } = this.plan;
    if (w % chunks[0] || h % chunks[1]) throw new Error(`${room}: ${w}×${h} px não se divide em ${chunks.join(' × ')} pedaços iguais`);
    const layer = (draw, speed) => () => draw(Math.ceil((w - view.w) * speed + view.w), Math.ceil((h - view.h) * speed + view.h));
    this.far = layer(far, 0.25);
    this.mid = layer(mid, 0.5);
    if (deep) this.deep = () => deep(Math.ceil((w - view.w) * 0.3 + view.w), Math.max(...this.plan.waters.map((p) => p.bottom - p.high)));
    this.busy = this.plan.objects.flatMap((o) => {
      const reach = o.name === 'start' || o.type !== 'spawn' ? CLEARANCE[o.type] : 0;
      if (!reach) return [];
      return [{ x0: o.x - reach, x1: o.x + o.width + reach, y0: o.y - 90, y1: o.y + Math.max(o.height, 8) }];
    });
    for (const { x, y } of this.plan.objects.filter((o) => o.type === 'save')) {
      this.back.push(['altar', [], x, y]);
      this.lights.push([x, y - 52, 175, 'candle', 1.1]);
    }
    for (const { x, y } of this.plan.objects.filter((o) => o.type === 'vent')) {
      this.back.push(['vent', [Math.round(x / T)], x, y]);
      this.lights.push([x, y - 14, 120, 'spore', 0.8]);
    }
  }

  /** Cartão-postal da sala nas telas (postcard.mjs): canto da vista, em tiles, e quantas vezes ela é reduzida */
  postcard(tx, ty, k) {
    this.card = { x: Math.round(tx * T), y: Math.round(ty * T), k };
    return this;
  }

  // ---------- pintura ----------
  /** Peça da parede: `box` (px) = onde ela pode pintar; `draw(R, where)` */
  paint(box, draw) {
    this.painters.push({ box, draw });
    return this;
  }
  /** Pendurado na frente da parede */
  hang(box, draw) {
    this.hangers.push({ box, draw });
    return this;
  }
  /** Bloco sólido da planta (um dos `tombs`) desenhado em relevo, na frente da parede */
  block(box, draw) {
    this.solids.push({ box, draw });
    return this;
  }
  /** Parede do fundo inteira (chamado por compose.mjs) */
  wall = (R, fields) => {
    const { look } = this;
    this.wallStones ??= masonry(look.seed, look.wallStones);
    this.baseStones ??= masonry(look.seed + 18, look.baseStones);
    const where = wallVisible(fields);
    const zones = zonesOf(look);
    for (const { look: own, at } of zones) {
      const face = { seed: look.seed, moss: (own.moss ?? 0) * 0.8, relief: own.wallRelief, pale: own.wallPale, where: zones.length > 1 ? (x, y) => at(x, y) && where(x, y) : where };
      // Ao ar livre (`open`) só há parede onde uma peça a levanta
      if (own.natural) caveWall(R, 0, 0, fields.w, fields.h, face);
      else if (!own.open) stoneWall(R, 0, 0, fields.w, fields.h, this.stonesOf(own), { ...face, gone: own.wallGone ?? 0.02 });
      if (own.flesh) fleshWall(R, own.flesh, { ...face, relief: 0.9 });
    }
    for (const { box, draw } of this.painters) if (R.touches(...box)) draw(R, where);
  };
  /** Alvenaria da parede de um andar (a da sala, se ele não tiver a sua) */
  stonesOf({ seed, wallStones }) {
    if (wallStones === this.look.wallStones) return this.wallStones;
    this.masonries ??= new Map();
    if (!this.masonries.has(wallStones)) this.masonries.set(wallStones, masonry(seed, wallStones));
    return this.masonries.get(wallStones);
  }
  /** `whole` = também as correntes que balançam */
  hung = (R, whole) => {
    for (const { box, draw } of this.hangers) if (R.touches(...box)) draw(R);
    if (whole) for (const { x, top, foot, draw } of this.cords.values()) if (R.touches(x - 12, top, x + 12, foot)) draw(R);
  };

  /** Faixa de nuvem que anda (systems/CloudSea.ts): `place` = SceneData.mists (vento positivo = para a direita); `draw(largura)` => o desenho, que se repete */
  mist(place, draw) {
    this.mists.push({ place, draw: () => draw(MIST_W) });
    return this;
  }

  // ---------- planta ----------
  /** Linha (px) do piso na coluna `tx`, procurando a partir da linha `row` (sobe se ela estiver dentro da rocha) */
  ground(tx, row) {
    const { plan } = this;
    let [x, y] = [Math.floor(tx), Math.floor(row)];
    while (y > 0 && plan.rock(x, y - 1)) y--;
    while (y < plan.th && !plan.rock(x, y)) y++;
    return y * T;
  }
  /** O piso é plano e livre de coisas importantes entre x0 e x1 (px), na linha `y`? */
  clear(x0, x1, y) {
    const { plan } = this;
    if (this.busy.some((b) => b.x0 < x1 && b.x1 > x0 && b.y0 < y && b.y1 >= y - 40)) return false;
    for (let x = Math.floor(x0 / T); x <= Math.floor((x1 - 1) / T); x++)
      if (!plan.rock(x, y / T) || plan.rock(x, y / T - 1) || plan.gid(x, y / T - 1)) return false;
    return true;
  }

  // ---------- salões ----------
  /**
   * Salão entre as colunas x0 e x1 (tiles; x1 fica de fora), com teto na linha `top` e piso em `floor`. `piers`: quantas
   * colunas (repartidas por igual) ou onde elas ficam (tiles); `bays`: o que há entre elas, na ordem: nome da peça do
   * kit, [nome, opções] ou função (stage, tramo). `vault` = altura (px) dos arcos entre as colunas (0 = teto reto); `kit` =
   * outro que não o da fase, para um salão diferente dos demais; `wells: false` = os vãos do piso levam a outro andar, e o
   * fundo deles não é deste salão.
   */
  hall(
    x0,
    x1,
    top,
    floor,
    { piers = 2, r = 14, bays = [], base = 46, crown = true, torches = true, pier = {}, vault = 0, kit = this.kit, wells = true, seed = x0 * 7 + top } = {},
  ) {
    const box = { x0: x0 * T, x1: x1 * T, top: top * T, floor: floor * T };
    const tall = box.floor - box.top;
    const H = { ...box, r, seed, tall, vault, kit };
    this.halls.push(H);
    if (kit.base) this.bases(x0, x1, floor, base, seed, kit, wells);
    /** Linha em que as colunas e os tramos começam */
    H.crown = box.top + (crown ? kit.crown(this, H) : 18);
    /** Piso de uma coluna; num buraco que leva a outro andar, vale o piso do salão */
    const foot = (tx) => {
      const y = this.ground(tx, floor);
      return y > (floor + 3) * T ? floor * T : y;
    };
    const at = Array.isArray(piers)
      ? piers.map((x) => Math.round(x * T))
      : Array.from({ length: piers }, (_, i) => box.x0 + r + 6 + ((box.x1 - box.x0 - 2 * r - 12) * i) / Math.max(1, piers - 1)).map(Math.round);
    at.slice(1).forEach((x, i) => {
      const [a, b] = [at[i] + r + 7, x - r - 7];
      const cx = Math.round((a + b) / 2);
      const down = foot(cx / T);
      const bay = { i, x0: a, x1: b, cx, w: b - a, top: H.crown, floor: down, base: down - (base ? base + 8 : 0), seed: seed + i * 13, hall: H };
      const spec = bays[i % Math.max(1, bays.length)];
      // Um tramo pode juntar várias peças ([[nome, opções], [nome, opções]]) ou ficar vazio (null)
      for (const piece of !spec ? [] : Array.isArray(spec[0]) ? spec : [spec]) this.fill(bay, piece);
    });
    if (kit.span) at.slice(1).forEach((x, i) => kit.span(this, at[i], x, H, [foot(at[i] / T), foot(x / T)]));
    if (kit.pier) for (const x of at) kit.pier(this, x, H.crown, foot(x / T), r, { seed: x, ...pier });
    if (torches) this.lightPiers(at, H, Array.isArray(torches) ? torches : null);
    return H;
  }
  fill(bay, piece) {
    const [kind, opts = {}] = Array.isArray(piece) ? piece : [piece];
    const { bays } = bay.hall.kit;
    if (typeof kind === 'function') kind(this, bay);
    else if (bays[kind]) bays[kind](this, bay, opts);
    else throw new Error(`${this.room}: tramo desconhecido: ${kind}`);
  }
  /** Barrado no pé da parede, trecho por trecho de piso da mesma altura (fossos estreitos ficam sem) */
  bases(x0, x1, floor, height, seed, kit = this.kit, wells = true) {
    if (!height) return;
    const columns = Array.from({ length: Math.ceil(x1) - Math.floor(x0) }, (_, i) => this.ground(Math.floor(x0) + i, floor));
    for (let i = 0; i < columns.length;) {
      let n = 1;
      while (columns[i + n] === columns[i]) n++;
      const [a, y] = [(Math.floor(x0) + i) * T, columns[i]];
      if ((n > 3 && wells) || y <= floor * T) kit.base(this, a, a + n * T, y, height, seed + i);
      i += n;
    }
  }
  /** Tochas nas colunas, espaçadas; `only` = índices das colunas escolhidas */
  lightPiers(xs, H, only) {
    let last = -Infinity;
    xs.forEach((x, i) => {
      if (only ? !only.includes(i) : x - last < TORCH_GAP) return;
      const foot = this.ground(x / T, H.floor / T);
      const y = Math.round(foot - Math.min(132, (foot - H.top) * 0.56));
      if (this.busy.some((b) => b.x0 < x && b.x1 > x && b.y1 - b.y0 < 200 && Math.abs(b.y1 - foot) < 20)) return;
      this.torch(x, y);
      last = x;
    });
  }

  // ---------- objetos e luz (px) ----------
  /** Tocha na parede ou, com `look.sconces`, lampião */
  torch(tx, ty) {
    const [x, y] = [Math.round(tx), Math.round(ty)];
    if (this.look.sconces) {
      this.back.push(['sconce', [x % 7], x, y + 18]);
      return this.light(x, y - 8, 225, 'candle', 1.15);
    }
    this.torches.push([x, y]);
    this.back.push(['torch', [], x, y + 18]);
    this.lights.push([x, y - 10, 215, 'torch', 1]);
    return this;
  }
  /** `group` = só acende quando ele acender: "x,y" de um segredo ou o nome de um portão que se abriu */
  light(x, y, r, kind = 'candle', force = 1, group = undefined) {
    this.lights.push([Math.round(x), Math.round(y), Math.round(r), kind, force, ...(group ? [group] : [])]);
    return this;
  }
  /** A última luz vem destes objetos: apaga quando o último deles se quebrar */
  fedBy(...items) {
    for (const item of items) this.lamps.set(item, [...(this.lamps.get(item) ?? []), this.lights.length - 1]);
    return this;
  }
  /**
   * Objeto no chão da coluna `tx` (tiles, com fração), perto da linha `row`. Vai atrás (`front: false`) ou na frente dos
   * outros; `lift` = px acima do piso (prateleira, tampo); `deck` = em cima da viga dessa coluna, em vez do piso.
   */
  put(name, args, tx, row, { front = true, flip = false, lift = 0, deck = false } = {}) {
    const [x, y] = [Math.round(tx * T), (deck ? this.plan.standBelow(tx * T, row * T) : this.ground(tx, row)) - lift];
    const item = (this.last = [name, args, x, y, flip]);
    this[front ? 'front' : 'back'].push(item);
    const lit = this.lights.length;
    if (name === 'candles' || name === 'table') this.light(x, y - (name === 'table' ? 38 : 16), 90, 'candle', 0.75);
    if (name === 'candelabra') this.light(x, y - 78, 150, 'candle', 1);
    if (name === 'fieldLamp') this.light(x, y - 9, 140, 'candle', 1);
    if (name === 'dockLamp') this.light(x + (flip ? -16 : 16), y - args[0] + 12, 210, 'candle', 1.15);
    if (name === 'brazier') this.light(x, y - 36, 150, 'ember', 1);
    if (name === 'crucible') this.light(x, y - 46, 130, 'ember', 0.9);
    if (name === 'eggs') this.light(x, y - 16, 110, 'spore', 0.8);
    return this.lights.length > lit ? this.fedBy(item) : this;
  }
  /** Túmulo no lugar de um bloco baixo do mapa ([coluna, linha, largura], um dos `tombs`) */
  tomb([tx, ty, n], lid = 'plain', seed = tx) {
    this.front.push(['tomb', [lid, seed], (tx + n / 2) * T, ty * T]);
    return this;
  }
  /** Boiando na superfície da água que passa pela coluna `tx`; `dip` = quanto afunda nela (px) */
  afloat(name, args, tx, { front = false, flip = false, dip = 6 } = {}) {
    const x = Math.round(tx * T);
    const pool = this.plan.waters.find((p) => x >= p.x0 && x < p.x1);
    this[front ? 'front' : 'back'].push([name, args, x, pool.low + dip, flip]);
    return this;
  }
  /** Pendurado do teto por corrente (a de `kit`) até a linha `row`: gaiola, lanterna, lustre */
  dangle(name, args, tx, row, { flip = false, kit = this.kit } = {}) {
    const [x, y] = [Math.round(tx * T), Math.round(row * T)];
    return this.dangling([name, args, x, y, flip], this.plan.ceilingAbove(x, y), (R, top, foot) => kit.chain(R, x, top, foot));
  }
  /** Objeto pendurado (`item`) por uma corrente que vem da linha `top`; `chain(R, topo, pé)` a desenha */
  dangling(item, top, chain) {
    const [name, , x, y] = item;
    const foot = y + 4;
    const draw = (R) => chain(R, top, foot);
    this.back.push(item);
    if (name in SWINGS) this.cords.set(item, { x, top, foot, draw });
    else this.hang([x - 12, top, x + 12, foot], draw);
    const lit = this.lights.length;
    if (name === 'lantern') this.light(x, y + 22, 130, 'candle', 1);
    if (name === 'censer') this.light(x, y + 38, 90, 'ember', 0.8);
    if (name === 'chandelier') this.light(x, y + 46, 210, 'candle', 1);
    if (name === 'hungBell') this.light(x, y + 52, 230, 'candle', 1.1);
    return this.lights.length > lit ? this.fedBy(item) : this;
  }
  /** Peça pintada na parede que responde a um golpe com a voz dela (órgão, relógio): `box` em px */
  chime(voice, [x0, y0, x1, y1]) {
    this.chimes.push([voice, Math.round(x0), Math.round(y0), Math.round(x1 - x0), Math.round(y1 - y0)]);
    return this;
  }
  /** Corrente solta, do teto até a linha `row` */
  chain(tx, row) {
    const x = Math.round(tx * T);
    const top = this.plan.ceilingAbove(x, row * T - 8);
    return this.hang([x - 5, top, x + 5, row * T], (R) => this.kit.chain(R, x, top, Math.round(row * T)));
  }
  /** Olho na parede, de raio `r`, que segue o jogador e pisca (medidas em tiles; o raio em px) */
  eye(tx, ty, r) {
    const [x, y] = [Math.round(tx * T), Math.round(ty * T)];
    this.paint([x - r * 2 - 12, y - r * 2 - 12, x + r * 2 + 12, y + r * 2 + 12], (R) => socket(R, x, y, r, x + y));
    this.living.push(['eye', x, y, r]);
    return this.light(x, y, r * 2.4 + 34, 'spore', 0.35);
  }
  /** Coração que bate, de raio `r`, com os vasos até o teto e as paredes; a luz dele pulsa junto */
  heart(tx, ty, r, opts) {
    const [x, y] = [Math.round(tx * T), Math.round(ty * T)];
    const top = this.plan.ceilingAbove(x, y) - 20;
    const wide = r * (opts?.reach ?? 3.4) + r;
    this.paint([x - wide, top, x + wide, y + r * 2.6], (R) => vessels(R, x, y, r, top, opts));
    this.living.push(['heart', x, y, r]);
    return this.light(x, y, r * 5.4, 'heart', 1.1);
  }
  /**
   * Líquido que cai de `top` até a lava ou a água embaixo (ou o piso; com `land`, o piso vale mesmo que haja água abaixo
   * dele): atrás dos vãos ou, com `front`, escorrendo na frente da parede
   */
  pour(x, top, kind, { front = false, land = false } = {}) {
    const pool = this.plan.objects.find((o) => ['hazard', 'water'].includes(o.type) && x >= o.x && x < o.x + o.width && o.y > top);
    const floor = this.plan.floorBelow(x, top);
    const end = pool && !(land && floor < pool.y) ? pool.y : floor;
    this.falls.push([Math.round(x), Math.round(top), end, kind, ...(front ? [1] : [])]);
    if (kind === 'metal') this.light(x, end - 8, 190, 'ember', 1.1).light(x, (top + end) / 2, 130, 'ember', 0.7);
    return this;
  }
  /** Facho de luz que entra por um vão e cai até o piso, inclinado (`lean`: negativo = para a esquerda); `sun` = de sol */
  beam(cx, half, top, floor, force = 0.28, { sun = false, lean = 0.38 } = {}) {
    const h = floor - top;
    const shaft = [Math.round(cx - half * 0.6), Math.round(top), Math.round(half * 1.25), Math.round(h), Math.round(h * lean), force];
    this.shafts.push(sun ? [...shaft, 1] : shaft);
    return this;
  }
  /**
   * Tralha no chão entre as colunas x0 e x1: um objeto de `list` ([nome, argumentos, meia largura]) a cada `every` px, só
   * onde há chão plano e livre.
   */
  scatter(x0, x1, row, list, { every = 130, seed = 1, front = true } = {}) {
    for (let x = x0 * T + 20, i = 0; x < x1 * T - 20; i++) {
      const [name, args, half] = list[Math.floor(hash(i, 1, seed + x0) * list.length)];
      const at = Math.round(x + hash(i, 2, seed) * 30);
      const y = this.ground(at / T, row);
      if (this.clear(at - half, at + half, y)) {
        this.put(name, args, at / T, y / T - 0.5, { front, flip: hash(i, 3, seed) < 0.5 });
        this.busy.push({ x0: at - half, x1: at + half, y0: y - 40, y1: y });
      }
      x += half + every * (0.6 + hash(i, 4, seed) * 0.8);
    }
    return this;
  }
  /**
   * Silhuetas do primeiro plano ao longo dos salões: `tops` presas em cima da tela, `bottoms` embaixo (ou as do kit do
   * salão, se ele tiver as suas: `kit.front` = [tops, bottoms])
   */
  foreground(tops, bottoms, { every = 430, seed = 1 } = {}) {
    for (const H of this.halls) {
      const y = Math.max(0, Math.min(this.plan.h - VIEW.h, H.floor - VIEW.floor));
      for (let x = H.x0 + 90 + hash(H.x0, H.top, seed) * 160, i = 0; x < H.x1 - 60; x += every * (0.75 + hash(H.x0, i, seed + 1) * 0.5), i++) {
        const [above, below] = H.kit?.front ?? [tops, bottoms];
        const list = (i + H.seed) % 2 ? above : below;
        this.silhouettes.push([list[Math.floor(hash(i, H.x0, seed + 2) * list.length)], Math.round(x), y]);
      }
    }
    return this;
  }
}
