// Planta da fase (public/assets/maps/<fase>.json) nas medidas do cenário: o que é rocha, vigas, espinhos, segredos e a
// distância de cada pixel até a borda da rocha.
import { readFileSync } from 'node:fs';
import { GID } from '../tileset.mjs';

export const TILE = 32;
const ROCK = new Set([GID.SOLID, GID.TOP, GID.CRACKED]);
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
    this.open = new Set(tombs.flatMap(([x, y, n]) => Array.from({ length: n }, (_, i) => `${x + i},${y}`)));
    this.filled = new Set();
    this.beams = this.runs(GID.BEAM);
    this.spikes = this.runs(GID.SPIKES);
    this.secrets = map.layers
      .find((l) => l.name === 'objects')
      .objects.filter((o) => o.type === 'secret')
      .map(({ x, y, width: w, height: h }) => ({ x, y, w, h }));
  }
  gid(tx, ty) {
    return tx < 0 || ty < 0 || tx >= this.tw || ty >= this.th ? GID.SOLID : this.ground[ty * this.tw + tx];
  }
  /** Rocha desenhada (em tiles) */
  rock(tx, ty) {
    return this.filled.has(`${tx},${ty}`) || (ROCK.has(this.gid(tx, ty)) && !this.open.has(`${tx},${ty}`));
  }
  /** A mesma planta com uma área (px) tapada como rocha: um segredo que ainda não foi achado */
  sealed({ x, y, w, h }) {
    const cells = [];
    for (let ty = y / TILE; ty < (y + h) / TILE; ty++) for (let tx = x / TILE; tx < (x + w) / TILE; tx++) cells.push(`${tx},${ty}`);
    return Object.assign(Object.create(this), { filled: new Set(cells) });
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
  /** Linha (px) do apoio abaixo (rocha ou viga) e do teto acima de um ponto */
  standBelow(x, y) {
    const tx = Math.floor(x / TILE);
    let ty = Math.floor(y / TILE);
    while (ty < this.th && !this.rock(tx, ty) && this.gid(tx, ty) !== GID.BEAM) ty++;
    return ty * TILE;
  }
  ceilingAbove(x, y) {
    let ty = Math.floor(y / TILE);
    while (ty > 0 && !this.rock(Math.floor(x / TILE), ty)) ty--;
    return (ty + 1) * TILE;
  }

  /**
   * Distâncias de cada pixel da fase: `inside` = da rocha até o espaço livre; `outside` = do espaço livre até a rocha;
   * `top` = da rocha até o piso logo acima; `bottom` = da rocha até o vão logo abaixo.
   */
  fields() {
    const { w, h, tw, th } = this;
    const stone = new Uint8Array(w * h);
    for (let ty = 0; ty < th; ty++)
      for (let tx = 0; tx < tw; tx++) {
        if (!this.rock(tx, ty)) continue;
        for (let y = 0; y < TILE; y++) stone.fill(1, (ty * TILE + y) * w + tx * TILE, (ty * TILE + y) * w + (tx + 1) * TILE);
      }

    const top = new Float32Array(w * h).fill(NONE);
    for (let x = 0; x < w; x++) {
      let depth = NONE; // a rocha que começa na borda de cima não tem piso
      for (let y = 0; y < h; y++) {
        const i = y * w + x;
        if (!stone[i]) depth = 0;
        else if (depth < NONE) top[i] = depth++;
      }
    }
    const bottom = new Float32Array(w * h).fill(NONE);
    for (let i = w * (h - 1) - 1; i >= 0; i--) if (stone[i]) bottom[i] = stone[i + w] ? bottom[i + w] + 1 : 1;
    return { w, h, stone, inside: distance(stone, w, h, 0), outside: distance(stone, w, h, 1), top, bottom };
  }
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
