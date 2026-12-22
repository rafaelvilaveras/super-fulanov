// Tela do cenário: cor e normais (art/normals.mjs) por pixel, juntadas do fundo para a frente.
import { normalColor, PLANE } from '../normals.mjs';

export class Canvas {
  /** Janela do mundo { x, y, w, h } */
  constructor(win) {
    this.win = win;
    this.color = new Uint32Array(win.w * win.h);
    this.normal = new Uint32Array(win.w * win.h);
  }
  put(x, y, color, nx, ny, plane) {
    const { win } = this;
    const [cx, cy] = [x - win.x, y - win.y];
    if (cx < 0 || cy < 0 || cx >= win.w || cy >= win.h) return;
    const i = cy * win.w + cx;
    this.color[i] = (0xff000000 | color) >>> 0;
    this.normal[i] = normalColor(nx, ny, plane);
  }
  /** Relevo revelado (relief.mjs) */
  paint(p, plane) {
    if (!p) return;
    for (let y = 0; y < p.h; y++)
      for (let x = 0; x < p.w; x++) {
        const i = y * p.w + x;
        if (!p.color[i]) continue;
        const kind = p.glow[i] === 2 ? PLANE.glass : p.glow[i] ? PLANE.glow : plane;
        this.put(p.x + x, p.y + y, p.color[i], p.nx[i], p.ny[i], kind);
      }
  }
  /** Objeto esculpido (props.mjs) com o ponto de apoio em (x, y); `flip` espelha */
  stamp(o, x, y, plane, flip = false) {
    const top = Math.round(y - o.oy);
    for (let j = 0; j < o.h; j++)
      for (let i = 0; i < o.w; i++) {
        const c = o.color[j][i];
        if (c == null) continue;
        const [nx, ny] = o.normal[j][i] ?? [0, 0];
        const X = flip ? Math.round(x + o.ox) - i : Math.round(x - o.ox) + i;
        this.put(X, top + j, c, flip ? -nx : nx, ny, o.glow[j][i] != null ? PLANE.glow : plane);
      }
  }
  /** Recorte { x, y, w, h } do mundo: { w, h, color, normal } */
  cut({ x, y, w, h }) {
    const out = { w, h, color: new Uint32Array(w * h), normal: new Uint32Array(w * h) };
    for (let j = 0; j < h; j++) {
      const from = (y - this.win.y + j) * this.win.w + x - this.win.x;
      out.color.set(this.color.subarray(from, from + w), j * w);
      out.normal.set(this.normal.subarray(from, from + w), j * w);
    }
    return out;
  }
}
