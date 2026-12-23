// Prancheta de silhuetas: brilho (e calor) por pixel, desenhado com retas, polígonos, discos e cordas. Serve às paisagens
// de distance.mjs: `ink.read(x, y)` devolve o que `paint` espera.
import { clamp } from './noise.mjs';

export class Ink {
  constructor(w, h) {
    Object.assign(this, { w, h });
    this.v = new Float32Array(w * h).fill(NaN);
    this.heat = new Float32Array(w * h);
  }
  /** `v` = brilho, ou (x, y, o que havia) => brilho (null = não pinta) */
  dot(x, y, v, heat = 0) {
    const [cx, cy] = [Math.floor(x), Math.floor(y)];
    if (cx < 0 || cy < 0 || cx >= this.w || cy >= this.h) return;
    const i = cy * this.w + cx;
    const out = typeof v === 'function' ? v(cx, cy, this.v[i]) : v;
    if (out === null || out === undefined) return;
    this.v[i] = out;
    this.heat[i] = heat;
  }
  rect(x0, y0, x1, y1, v, heat) {
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(this.h, y1); y++)
      for (let x = Math.max(0, Math.floor(x0)); x < Math.min(this.w, x1); x++) this.dot(x, y, v, heat);
    return this;
  }
  /** Reta de meia grossura `r` (0,5 = 1 px), que pode afinar até `end` */
  line(xa, ya, xb, yb, r, v, { end = r, heat = 0 } = {}) {
    const long = Math.hypot(xb - xa, yb - ya) || 1;
    const [ux, uy] = [(xb - xa) / long, (yb - ya) / long];
    const wide = Math.max(r, end);
    if (wide <= 0.6) {
      for (let i = 0; i <= long; i += 0.5) this.dot(xa + ux * i, ya + uy * i, v, heat);
      return this;
    }
    for (let y = Math.floor(Math.min(ya, yb) - wide); y <= Math.max(ya, yb) + wide; y++)
      for (let x = Math.floor(Math.min(xa, xb) - wide); x <= Math.max(xa, xb) + wide; x++) {
        const p = clamp((x + 0.5 - xa) * ux + (y + 0.5 - ya) * uy, 0, long);
        if (Math.hypot(x + 0.5 - xa - ux * p, y + 0.5 - ya - uy * p) <= r + (end - r) * (p / long)) this.dot(x, y, v, heat);
      }
    return this;
  }
  /** Polígono cheio */
  poly(points, v, heat) {
    const ys = points.map(([, y]) => y);
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < Math.min(this.h, Math.max(...ys)); y++) {
      const cuts = [];
      points.forEach(([xa, ya], i) => {
        const [xb, yb] = points[(i + 1) % points.length];
        const at = y + 0.5;
        if (ya > at !== yb > at) cuts.push(xa + ((at - ya) / (yb - ya)) * (xb - xa));
      });
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) for (let x = Math.ceil(cuts[i] - 0.5); x + 0.5 < cuts[i + 1]; x++) this.dot(x, y, v, heat);
    }
    return this;
  }
  disc(cx, cy, r, v, heat) {
    return this.oval(cx, cy, r, r, v, heat);
  }
  oval(cx, cy, rx, ry, v, heat) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) this.dot(x, y, v, heat);
    return this;
  }
  /** Corda de 1 px entre dois pontos, com barriga de `drop` px */
  sag(xa, ya, xb, yb, drop, v) {
    const n = Math.ceil(Math.hypot(xb - xa, yb - ya) * 1.3);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      this.dot(xa + (xb - xa) * t, ya + (yb - ya) * t + Math.sin(t * Math.PI) * drop, v);
    }
    return this;
  }
  read(x, y) {
    const i = y * this.w + x;
    return Number.isNaN(this.v[i]) ? null : [this.v[i], this.heat[i]];
  }
}
