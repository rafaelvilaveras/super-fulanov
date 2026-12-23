// Kit do Mercado: ruas cobertas de tijolo com lojas de madeira pintada, painéis de azulejo e janelões de ferro para o mar.
// `S` = Stage; `H` = salão; `b` = tramo entre duas pilastras.
import { azulejos, hangingSign, millWindow, shopfront } from '../arcade.mjs';
import { CANAL_KIT } from './canal.mjs';

export const MARKET_KIT = {
  ...CANAL_KIT,
  bays: {
    ...CANAL_KIT.bays,
    /** Loja de madeira, encostada na parede; acesa, ilumina a calçada */
    shop(S, b, { tall = 122, at = 0, wide = b.w - 2, ...opts } = {}) {
      const [x0, x1] = [Math.round(b.cx + at - wide / 2), Math.round(b.cx + at + wide / 2)];
      S.paint([x0 - 8, b.floor - tall - 12, x1 + 8, b.floor], (R) => shopfront(R, x0, x1, b.floor, { tall, seed: b.seed, ...opts }));
      if (opts.state === 'lit') S.light(b.cx + at, b.floor - 50, 150, 'candle', 0.9);
    },
    /** Painel de azulejos; `picture` = a cena azul do meio, `y` = linha de cima (px acima do piso) */
    panel(S, b, { cols = Math.floor((b.w - 8) / 12), rows = 8, y = 128, picture, gone } = {}) {
      const x0 = Math.round(b.cx - cols * 6);
      S.paint([x0 - 6, b.floor - y - 6, x0 + cols * 12 + 6, b.floor - y + rows * 12 + 6], (R) =>
        azulejos(R, x0, b.floor - y, cols, rows, { seed: b.seed, picture, gone }),
      );
    },
    /** Janelão de ferro em arco, com a luz de fora */
    mill(S, b, { half = Math.min(64, b.w / 2 - 22), spring = b.top + half + 40, bottom = b.floor - 60, beam = 0.26, light = 'moon', ...opts } = {}) {
      S.paint([b.cx - half - 40, spring - half - 40, b.cx + half + 40, bottom + 16], (R) =>
        millWindow(R, b.cx, half, spring, bottom, { seed: b.seed, ...opts }),
      );
      S.light(b.cx, spring + 10, half * 2.2, light, 0.7);
      if (beam) S.beam(b.cx, half * 0.86, spring - half * 0.6, b.floor, beam);
    },
    /** Tabuleta num braço de ferro */
    sign(S, b, { at = 0, y = b.floor - 150, side = 1, ...opts } = {}) {
      const x = b.cx + at;
      S.paint([x - 60, y - 10, x + 60, y + 60], (R) => hangingSign(R, x, y, side, opts.sign, { seed: b.seed, ...opts }));
    },
  },
};
