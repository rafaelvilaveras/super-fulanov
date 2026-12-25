// Barricadas das arenas: os blocos baixos que servem de cobertura, desenhados como objeto. Todas cabem no retângulo dado
// (x0, y0, x1, y1, em px) e têm o topo reto, porque é onde se pisa.
import { hash, fbm, smooth } from './noise.mjs';
import { scallop } from './manueline.mjs';
import { boneWall } from './ossuary.mjs';

/** Laje deitada em cima ou embaixo do bloco */
export function ledge(R, x0, x1, y, thick, seed, tone = 0) {
  R.area(x0, y, x1, y + thick, (x, yy) => {
    const v = yy - y;
    const edge = Math.min(x - x0, x1 - 1 - x);
    if (v === 0 && edge < 1) return;
    const chip = fbm(x, yy, 6, seed) > 0.66 && v > thick - 4 ? 1.6 : 0;
    R.set(x, yy, 11 + Math.min(v, 3) * 0.8 - (v > thick - 3 ? 1.6 : 0) - (edge < 2 ? 1.4 : 0) - chip + (fbm(x, yy, 8, seed + 1) - 0.5) * 1.2, 'pedraClara', tone + (v < 2 ? 0.12 : 0));
  });
}

/** Cofre de ferro: chapas rebitadas numa armação de cantoneiras, com escoras em cruz */
export function strongbox(R, x0, y0, x1, y1, seed = 1) {
  const [w, h] = [x1 - x0, y1 - y0];
  const FRAME = 9;
  const slope = h / w;
  R.area(x0, y0, x1, y1, (x, y) => {
    const [u, v] = [x - x0, y - y0];
    const edge = Math.min(u, v, w - 1 - u, h - 1 - v);
    const rust = fbm(x, y * 1.3, 12, seed) > 0.56 ? 'ferrugem' : 'ferro';
    const grain = (fbm(x, y, 7, seed + 1) - 0.5) * 0.9;
    if (edge < FRAME) {
      const along = Math.min(u, w - 1 - u) < Math.min(v, h - 1 - v) ? v : u;
      const rivet = edge > 2 && edge < 6 && (along + 5) % 12 < 3 ? 1.8 : 0;
      return R.set(x, y, 9 + rivet - (edge < 1 ? 2 : 0) - (edge > FRAME - 2 ? 1.2 : 0) + grain, rust, v < 2 ? 0.16 : 0.02);
    }
    const brace = Math.min(Math.abs(v - u * slope), Math.abs(v - (w - u) * slope)) / Math.hypot(1, slope);
    if (brace < 4.4) return R.set(x, y, 7 + (brace < 3 ? 0.8 : 0) + grain, rust, -0.02);
    const seam = Math.abs(v - Math.round(h * 0.5)) < 1;
    const bolt = (u + 3) % 14 < 2 && Math.abs(Math.abs(v - h * 0.5) - 5) < 1.2 ? 1.3 : 0;
    R.set(x, y, 3 - (seam ? 1.6 : 0) + bolt + grain, rust, -0.1 - 0.08 * smooth(4, 9, brace) + (hash(v > h * 0.5 ? 1 : 0, 3, seed) - 0.5) * 0.08);
  });
}

/** Jazigo aberto: caixa de pedra com as laterais à mostra, cheia de ossos empilhados até a tampa */
export function charnel(R, x0, y0, x1, y1, seed = 1) {
  const [LID, SILL, POST] = [11, 9, 8];
  boneWall(R, x0 + POST - 1, x1 - POST + 1, y0 + LID - 1, y1 - SILL + 1, seed);
  R.area(x0 + POST - 1, y0 + LID - 1, x1 - POST + 1, y1 - SILL + 1, (x, y) => R.touch(x, y, { tone: -0.12 * smooth(16, 0, y - y0 - LID) - 0.02 }));
  for (const from of [x0 + 2, x1 - POST - 2])
    R.area(from, y0 + LID, from + POST, y1 - SILL, (x, y) => {
      const u = (x + 0.5 - from) / POST - 0.5;
      const ring = [4, 5, y1 - y0 - LID - SILL - 5].includes(y - y0 - LID) ? 1.4 : 0;
      R.set(x, y, 9 + Math.sqrt(1 - (u * 1.9) ** 2) * 3 + ring + (fbm(x, y, 6, seed + 3) - 0.5) * 1.3, 'pedraClara', -0.02);
    });
  ledge(R, x0, x1, y0, LID, seed + 5);
  ledge(R, x0, x1, y1 - SILL, SILL, seed + 9, -0.06);
}

/** Pedestal de coluna do palácio: soco e cornija de mármore e, no meio, um painel de lápis-lazúli com uma concha de ouro */
export function pedestal(R, x0, y0, x1, y1, seed = 1) {
  const [CAP, SOLE, FRAME] = [10, 9, 8];
  R.area(x0 + 2, y0 + CAP - 1, x1 - 2, y1 - SOLE + 1, (x, y) => {
    const edge = Math.min(x - x0 - 2, x1 - 3 - x, y - y0 - CAP + 1, y1 - SOLE - y);
    const grain = (fbm(x, y, 8, seed) - 0.5) * 1.1;
    if (edge < FRAME) return R.set(x, y, 8 - (edge < 1 ? 1.6 : 0) - smooth(FRAME - 3, FRAME, edge) * 2 + grain, 'pedraClara', -0.03);
    if (edge < FRAME + 2) return R.set(x, y, 6.6, 'dourado', edge === FRAME ? 0.05 : -0.08);
    R.set(x, y, 3.4 + grain * 0.6, 'lapis', -0.04 - 0.1 * smooth(8, 0, edge - FRAME - 2));
  });
  scallop(R, (x0 + x1) / 2, y1 - SOLE - FRAME - 4, Math.min(14, (y1 - y0) * 0.24), { h0: 5, mat: 'dourado' });
  ledge(R, x0, x1, y0, CAP, seed + 5);
  ledge(R, x0, x1, y1 - SOLE, SOLE, seed + 9, -0.06);
}
