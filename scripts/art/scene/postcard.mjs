// Cartão-postal de um cenário: uma vista já iluminada (a mesma conta de luz do jogo, em src/art/lightShaders.ts, parada no
// tempo) e reduzida para caber num quadro das telas.
import { paintWindow } from './compose.mjs';
import { noise } from './noise.mjs';

const range = (n) => Array.from({ length: n }, (_, i) => i);
const FIRES = ['torch', 'candle', 'ember'];
/** Luz de janela: bate de frente e não faz sombra na parede */
const DAYLIGHT = ['glass', 'moon', 'sun'];
/** Tipo de pixel (azul das normais): paisagem, vidro e o que brilha sozinho */
const PLANE = { far: 252, glass: 253, glow: 255 };
/** Quanto o desenho enxerga além da vista (sombras e médias do relevo) */
const PAD = 48;
/** Tamanho do cartão (px): o miolo do quadro de src/ui/arenaCard.ts */
const CARD = { w: 208, h: 84 };

/** Vista do mundo com o canto em (x, y), em px, reduzida `k` vezes: { w, h, px } */
export function postcard(scene, plan, { x, y, k, w = CARD.w * k, h = CARD.h * k }) {
  const L = scene.look.light;
  const [x0, y0] = [Math.max(0, x - PAD), Math.max(0, y - PAD)];
  const win = { x: x0, y: y0, w: Math.min(plan.w, x + w + PAD) - x0, h: Math.min(plan.h, y + h + PAD) - y0 };
  const cut = paintWindow(scene, plan, win, true).cut({ x, y, w, h });
  const sky = backdrop(scene, plan, { x, y, w, h });
  const lights = scene.lights.filter(([lx, ly, r]) => lx + r > x && lx - r < x + w && ly + r > y && ly - r < y + h);
  const { inside, outside } = plan.fields();
  /** Distância até a rocha: positiva no espaço livre */
  const rock = (px, py) => {
    const i = Math.min(plan.h - 1, Math.max(0, Math.floor(py))) * plan.w + Math.min(plan.w - 1, Math.max(0, Math.floor(px)));
    return outside[i] - inside[i];
  };
  /** Caminha do ponto até a luz; quanto mais perto da rocha passa, mais escura a penumbra */
  const shadow = (px, py, lx, ly, start) => {
    const len = Math.hypot(lx - px, ly - py);
    const [dx, dy] = [(lx - px) / len, (ly - py) / len];
    let lit = 1;
    for (let t = start, i = 0; i < 22 && t < len - 5 && lit > 0; i++) {
      const d = rock(px + dx * t, py + dy * t);
      lit = Math.min(lit, 0.5 + (d * 5) / t);
      t += Math.max(3, Math.abs(d) * 0.8);
    }
    const v = Math.min(1, Math.max(0, lit));
    return v * v * (3 - 2 * v);
  };
  const [cols, rows] = [Math.floor(w / k), Math.floor(h / k)];
  const px = new Uint32Array(cols * rows);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      // Sombras e halos mudam devagar: uma conta só para o quadrado inteiro
      const [cx, cy] = [x + (i + 0.5) * k, y + (j + 0.5) * k];
      const deep = rock(cx, cy);
      const surface = Math.min(1, Math.max(0, (deep + 40) / 37));
      const near = lights
        .map(([lx, ly, r, kind, force]) => {
          const len = Math.hypot(lx - cx, ly - cy);
          if (len > r) return null;
          const day = DAYLIGHT.includes(kind);
          const fall = (1 - len / r) ** 2 * (1.4 - 0.4 * (1 - len / r));
          const lit = fall * force * (day ? 1 : shadow(cx, cy, lx, ly, deep < 0 ? Math.min(18, 6 - deep) : 5));
          return { lx, ly, z: day ? 40 : 10, color: L.tints[kind].map((c) => c * lit) };
        })
        .filter(Boolean);
      const air = [0, 0, 0];
      for (const [lx, ly, r, kind, force] of lights) {
        const a = Math.max(0, 1 - Math.hypot(lx - cx, ly - cy) / (r * 0.55)) ** 2 * force * (FIRES.includes(kind) ? 0.17 : 0.07);
        for (let q = 0; q < 3; q++) air[q] += L.tints[kind][q] * a;
      }
      for (const [sx, sy, sw, sh, lean, force, sun] of scene.shafts) {
        const v = (cy - sy) / sh;
        const u = (cx - sx - v * lean) / sw;
        if (v < 0 || v > 1 || u < 0 || u > 1) continue;
        const a = (1 - (u * 2 - 1) ** 2) * (1 - v ** 1.6 * 0.85) * Math.min(1, v / 0.05) * (0.7 + 0.45 * noise(u * 7 + sx, 1, 1, 5)) * force;
        for (let q = 0; q < 3; q++) air[q] += (sun ? L.sunShaft : L.shaft)[q] * a;
      }
      const sum = [0, 0, 0];
      for (let b = 0; b < k; b++)
        for (let a = 0; a < k; a++) {
          const [ix, iy] = [i * k + a, j * k + b];
          const at = iy * w + ix;
          let [c, m] = [cut.color[at], L.far];
          if (!c) c = sky(ix, iy);
          else {
            const n = cut.normal[at];
            const plane = n & 255;
            if (plane >= PLANE.glass) m = plane === PLANE.glass ? [0.95, 0.95, 0.95] : [1.1, 1.1, 1.1];
            else if (plane < PLANE.far) {
              const [dx, dy] = [((n >> 16) & 255) / 127.5 - 1, ((n >> 8) & 255) / 127.5 - 1];
              const dz = Math.sqrt(Math.max(0.02, 1 - dx * dx - dy * dy));
              const depth = plane < 0.5 ? 30 : plane < 1.5 ? 22 : 16;
              const got = [0, 0, 0];
              for (const { lx, ly, z, color } of near) {
                const [vx, vy, vz] = [lx - x - ix - 0.5, ly - y - iy - 0.5, z + depth];
                const face = Math.max(0, ((dx * vx + dy * vy + dz * vz) / Math.hypot(vx, vy, vz)) * 0.86 + 0.14) * surface;
                for (let q = 0; q < 3; q++) got[q] += color[q] * face;
              }
              const top = Math.max(...got);
              const soft = top > 0.001 ? 1 / (1 + 0.28 * top * top) : 0;
              const ambient = L.ambient[plane < 0.5 ? 0 : plane < 1.5 ? 1 : 2];
              m = ambient.map((v, q) => v * (0.78 - 0.3 * dy) * (plane > 1.5 ? 0.5 + 0.5 * surface : 1) + got[q] * soft * 1.5);
            }
          }
          for (let q = 0; q < 3; q++) {
            const v = ((c >>> (16 - q * 8)) & 255) / 255;
            sum[q] += Math.min(1, v * m[q] * (0.5 + L.grade[q] * 0.5) + air[q]) ** 2;
          }
        }
      const [r, g, b] = sum.map((v) => Math.round(Math.sqrt(v / (k * k)) * 255));
      px[j * cols + i] = ((0xff << 24) | (r << 16) | (g << 8) | b) >>> 0;
    }
  return { w: cols, h: rows, px };
}

/** O que se vê pelos vãos: paisagem de longe, faixas de nuvem e paisagem do meio, cada uma no seu passo */
function backdrop(scene, plan, { x, y, w, h }) {
  const layer = ({ w: lw, h: lh, px }, left, top, loop) => ({ lw, lh, px, left: Math.floor(left), top: Math.floor(top), loop });
  /** A paisagem vai de ponta a ponta do mapa, como no jogo, seja qual for o tamanho da vista */
  const vista = (image) => layer(image, (x * (image.w - w)) / Math.max(1, plan.w - w), (y * (image.h - h)) / Math.max(1, plan.h - h));
  const clouds = (scene.mists ?? []).map(({ draw, place: [top, speed, , ahead] }) => ({
    ahead,
    ...layer(draw(), x * speed, Math.floor(y * speed) - top, true),
  }));
  const layers = [...clouds.filter((c) => c.ahead), vista(scene.mid()), ...clouds.filter((c) => !c.ahead), vista(scene.far())];
  const seen = range(layers.length);
  return (ix, iy) => {
    for (const i of seen) {
      const { lw, lh, px, left, top, loop } = layers[i];
      const [u, v] = [loop ? (((ix + left) % lw) + lw) % lw : ix + left, iy + top];
      if (u < 0 || v < 0 || u >= lw || v >= lh) continue;
      const c = px[v * lw + u];
      if (c >>> 24) return c;
    }
    return 0xff000000;
  };
}
