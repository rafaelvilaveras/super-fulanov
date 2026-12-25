// O ícone do jogo, na aba do navegador e na Tela de Início do celular: o fuzileiro contra o eclipse, em pixel art de 64 px.
import { toFrame } from './atlas.mjs';
import { bust } from './busts.mjs';

export const ICON = 64;
const SUN = { x: 31.5, y: 26, r: 18.5 };
/** Do céu mais escuro ao clarão da coroa */
const SKY = [0x12060e, 0x240a14, 0x4a101a, 0x86201a, 0xc84c1c, 0xf49438, 0xffd880, 0xfff6d8];
/** Trama 4x4, para os tons passarem de um para outro sem degrau */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Quanto o céu brilha num ponto fora do disco (0 a 1): a coroa, com raios compridos e desiguais */
function glare(d, angle) {
  const ray = 0.5 + 0.5 * Math.cos(angle * 8 + 0.6) * Math.cos(angle * 3 - 0.8);
  return Math.min(1, 1.06 * Math.exp(-d / (3.4 + 9 * ray ** 2)) + 0.3 * Math.exp(-d / 26));
}

export function icon() {
  const px = new Uint32Array(ICON * ICON);
  const hero = toFrame(bust(0, { size: ICON, zoom: 3.45, drop: 13 })[0]);
  for (let y = 0; y < ICON; y++)
    for (let x = 0; x < ICON; x++) {
      const [dx, dy] = [x - SUN.x, y - SUN.y];
      const d = Math.hypot(dx, dy) - SUN.r;
      const tone = d < 0 ? -1 : glare(d, Math.atan2(dy, dx)) * (SKY.length - 1);
      const step = Math.min(SKY.length - 1, Math.floor(tone + (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16));
      const i = y * ICON + x;
      px[i] = hero.px[i] || (0xff000000 | (d < 0 ? 0x06030a : SKY[step])) >>> 0;
    }
  return { w: ICON, h: ICON, px };
}

/** Ampliado `k` vezes, com os pixels inteiros */
export function enlarge({ w, h, px }, k) {
  const out = new Uint32Array(w * h * k * k);
  for (let y = 0; y < h * k; y++) for (let x = 0; x < w * k; x++) out[y * w * k + x] = px[Math.floor(y / k) * w + Math.floor(x / k)];
  return { w: w * k, h: h * k, px: out };
}
