// Planta da fase (public/assets/maps/<fase>.json) nas medidas do cenário: o que é rocha, vigas, segredos, paredes que
// quebram e a distância de cada pixel até a borda da rocha.
import { readFileSync } from 'node:fs';
import { GID } from '../tileset.mjs';

export const TILE = 32;
const ROCK = new Set([GID.SOLID, GID.TOP]);
/** Distância "não há": bem maior que qualquer uma usada no desenho */
const NONE = 1e6;

export class Plan {
  /** `tombs`: blocos [x, y, largura] sólidos no jogo que são desenhados como objeto (não como rocha) */
  constructor(room, { tombs = [] } = {}) {
    const map = JSON.parse(readFileSync(new URL(`../../../public/assets/maps/${room}.json`, import.meta.url), 'utf8'));
    this.tw = map.width;
    this.th = map.height;
    this.w = map.width * TILE;
    this.h = map.height * TILE;
    this.ground = map.layers.find((l) => l.name === 'ground').data;
    this.objects = map.layers.find((l) => l.name === 'objects').objects;
    this.open = new Set(tombs.flatMap(([x, y, n]) => Array.from({ length: n }, (_, i) => `${x + i},${y}`)));
    this.filled = new Set();
    const [fakes, corals] = [this.areas('fakewall'), this.areas('coral')];
    /** Sólido no mapa, mas o cenário é pintado sem ele: quem tapa é o véu do segredo ou o remendo que se quebra */
    this.hollow = new Set([...fakes, ...corals].flatMap(cellsOf));
    this.beams = this.runs(GID.BEAM);
    /** Debaixo de lava ou ácido: o fundo da poça não tem piso */
    this.drowned = new Set(this.objects.filter((o) => o.type === 'hazard' && Plan.prop(o, 'kind') !== 'pit').flatMap(({ x, y, width: w, height: h }) => cellsOf({ x, y, w, h })));
    /** Corpos d'água (px): até onde a água sobe (`high`) e desce (`low`), e o fundo */
    this.waters = this.objects
      .filter((o) => o.type === 'water')
      .map((o) => {
        const to = Plan.prop(o, 'to') ?? o.y;
        return { x0: o.x, x1: o.x + o.width, high: Math.min(o.y, to), low: Math.max(o.y, to), bottom: o.y + o.height };
      });
    // O véu de um segredo tapa também a parede falsa encostada nele
    this.secrets = this.areas('secret').map((s) => ({ ...s, cells: [s, ...fakes.filter((f) => beside(f, s))].flatMap(cellsOf) }));
    const loose = fakes.find((f) => !this.areas('secret').some((s) => beside(f, s)));
    if (loose) throw new Error(`${room}: parede falsa sem segredo ao lado (${loose.x / TILE}, ${loose.y / TILE})`);
    this.patches = [
      ...this.groups(GID.CRACKED).map((cells) => ({ kind: 'cracked', cells })),
      ...corals.map((a) => ({ kind: 'coral', cells: cellsOf(a) })),
    ];
  }
  /** Objetos de um tipo como retângulos em px */
  areas(type) {
    return this.objects.filter((o) => o.type === type).map(({ x, y, width: w, height: h }) => ({ x, y, w, h }));
  }
  /** Valor de uma propriedade de um objeto do mapa */
  static prop(object, name) {
    return object.properties?.find((p) => p.name === name)?.value;
  }
  gid(tx, ty) {
    return tx < 0 || ty < 0 || tx >= this.tw || ty >= this.th ? GID.SOLID : this.ground[ty * this.tw + tx];
  }
  /** Rocha desenhada (em tiles) */
  rock(tx, ty) {
    const cell = `${tx},${ty}`;
    return this.filled.has(cell) || (ROCK.has(this.gid(tx, ty)) && !this.open.has(cell) && !this.hollow.has(cell));
  }
  /** A mesma planta com um segredo tapado como rocha: como ele fica até ser achado */
  sealed({ cells }) {
    return Object.assign(Object.create(this), { filled: new Set(cells) });
  }
  /** Grupos de tiles encostados de um tipo: listas de "x,y" */
  groups(gid) {
    const seen = new Set();
    const list = [];
    const grow = (x, y, cells) => {
      const cell = `${x},${y}`;
      if (this.gid(x, y) !== gid || seen.has(cell)) return cells;
      seen.add(cell);
      cells.push(cell);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) grow(x + dx, y + dy, cells);
      return cells;
    };
    for (let y = 0; y < this.th; y++) for (let x = 0; x < this.tw; x++) if (this.gid(x, y) === gid && !seen.has(`${x},${y}`)) list.push(grow(x, y, []));
    return list;
  }
  /** Trechos seguidos de um tipo de tile: [x, y, quantidade] */
  runs(gid) {
    const list = [];
    for (let y = 0; y < this.th; y++)
      for (let x = 0; x < this.tw; x++) {
        if (this.gid(x, y) !== gid || this.gid(x - 1, y) === gid) continue;
        let n = 1;
        while (this.gid(x + n, y) === gid) n++;
        list.push([x, y, n]);
      }
    return list;
  }
  /**
   * Trechos de piso (topo da rocha) entre x0 e x1 (px), com `over` px de beirada para fora das quinas; `kind(tx, ty)`
   * separa pisos diferentes: { x0, x1, y0, tx, ty, kind }
   */
  floors(over, kind = () => 0) {
    const list = [];
    const at = (tx, ty) => this.rock(tx, ty) && !this.rock(tx, ty - 1) && !this.drowned.has(`${tx},${ty - 1}`);
    for (let ty = 1; ty < this.th; ty++)
      for (let tx = 0; tx < this.tw; tx++) {
        const id = kind(tx, ty);
        if (!at(tx, ty) || (at(tx - 1, ty) && kind(tx - 1, ty) === id)) continue;
        let last = tx;
        while (at(last + 1, ty) && kind(last + 1, ty) === id) last++;
        list.push({ x0: tx * TILE - (this.rock(tx - 1, ty) ? 0 : over), x1: (last + 1) * TILE + (this.rock(last + 1, ty) ? 0 : over), y0: ty * TILE, tx, ty, kind: id });
      }
    return list;
  }
  /** Linha (px) do apoio abaixo (rocha ou viga), do piso abaixo (só rocha) e do teto acima de um ponto */
  standBelow(x, y) {
    const tx = Math.floor(x / TILE);
    let ty = Math.floor(y / TILE);
    while (ty < this.th && !this.rock(tx, ty) && this.gid(tx, ty) !== GID.BEAM) ty++;
    return ty * TILE;
  }
  floorBelow(x, y) {
    const tx = Math.floor(x / TILE);
    let ty = Math.floor(y / TILE);
    while (ty < this.th && !this.rock(tx, ty)) ty++;
    return ty * TILE;
  }
  ceilingAbove(x, y) {
    let ty = Math.floor(y / TILE);
    while (ty > 0 && !this.rock(Math.floor(x / TILE), ty)) ty--;
    return (ty + 1) * TILE;
  }

  /**
   * Distâncias de cada pixel da fase: `inside` = da rocha até o espaço livre; `outside` = do espaço livre até a rocha;
   * `top` = da rocha até o piso logo acima; `bottom` = da rocha até o vão logo abaixo; `above` e `under` = do espaço
   * livre até a rocha logo acima (o teto) e logo abaixo (o chão). `pool(x, y)`: ali é lava ou ácido.
   */
  fields() {
    if (Object.hasOwn(this, 'ready')) return this.ready; // a planta com um segredo tapado (`sealed`) tem as suas
    const { w, h, tw, th } = this;
    const stone = new Uint8Array(w * h);
    for (let ty = 0; ty < th; ty++)
      for (let tx = 0; tx < tw; tx++) {
        if (!this.rock(tx, ty)) continue;
        for (let y = 0; y < TILE; y++) stone.fill(1, (ty * TILE + y) * w + tx * TILE, (ty * TILE + y) * w + (tx + 1) * TILE);
      }

    const [top, bottom, above, under] = Array.from({ length: 4 }, () => new Float32Array(w * h).fill(NONE));
    for (let x = 0; x < w; x++) {
      let [depth, free] = [NONE, NONE]; // a rocha que começa na borda de cima não tem piso
      for (let y = 0; y < h; y++) {
        const i = y * w + x;
        if (!stone[i]) depth = 0;
        else if (depth < NONE) top[i] = depth++;
        if (stone[i]) free = 0;
        else if (free < NONE) above[i] = ++free;
      }
    }
    for (let i = w * (h - 1) - 1; i >= 0; i--) {
      if (stone[i]) bottom[i] = stone[i + w] ? bottom[i + w] + 1 : 1;
      else under[i] = stone[i + w] ? 1 : under[i + w] + 1;
    }
    const pool = (x, y) => this.drowned.has(`${Math.floor(x / TILE)},${Math.floor(y / TILE)}`);
    this.ready = { w, h, stone, inside: distance(stone, w, h, 0), outside: distance(stone, w, h, 1), top, bottom, above, under, pool };
    return this.ready;
  }
}

/** Células "x,y" (tiles) de um retângulo em px */
function cellsOf({ x, y, w, h }) {
  const cells = [];
  for (let ty = Math.floor(y / TILE); ty < Math.ceil((y + h) / TILE); ty++)
    for (let tx = Math.floor(x / TILE); tx < Math.ceil((x + w) / TILE); tx++) cells.push(`${tx},${ty}`);
  return cells;
}
/** Dois retângulos encostados (lado a lado, não só pela quina)? */
function beside(a, b) {
  const overlap = (from, size, other, otherSize) => Math.min(from + size, other + otherSize) - Math.max(from, other);
  const [ox, oy] = [overlap(a.x, a.w, b.x, b.w), overlap(a.y, a.h, b.y, b.h)];
  return ox >= 0 && oy >= 0 && ox + oy > 0;
}

/** Distância (px) até o pixel mais próximo com `value`, em duas passadas */
function distance(grid, w, h, value) {
  const d = new Float32Array(w * h).fill(NONE);
  for (let i = 0; i < d.length; i++) if (grid[i] === value) d[i] = 0;
  const DIAGONAL = 1.414;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let v = d[i];
      if (x) v = Math.min(v, d[i - 1] + 1);
      if (y) {
        v = Math.min(v, d[i - w] + 1);
        if (x) v = Math.min(v, d[i - w - 1] + DIAGONAL);
        if (x < w - 1) v = Math.min(v, d[i - w + 1] + DIAGONAL);
      }
      d[i] = v;
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      let v = d[i];
      if (x < w - 1) v = Math.min(v, d[i + 1] + 1);
      if (y < h - 1) {
        v = Math.min(v, d[i + w] + 1);
        if (x) v = Math.min(v, d[i + w - 1] + DIAGONAL);
        if (x < w - 1) v = Math.min(v, d[i + w + 1] + DIAGONAL);
      }
      d[i] = v;
    }
  return d;
}
