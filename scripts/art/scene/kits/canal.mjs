// Kit dos Canais: galerias de tijolo com pilastras de cunhais de pedra e abóbada de arcos, túneis gradeados, bocas de
// esgoto, adufas, canos e respiros da rua. `S` = Stage; `H` = salão; `b` = tramo entre duas pilastras.
import { cornice, ogive } from '../architecture.mjs';
import { cellDoor } from '../ironwork.mjs';
import { brickArch, corbels, culvert, lunette, outfall, pilaster, rungs, sluice, tideGauge } from '../waterworks.mjs';
import { IRON } from './iron.mjs';
import { stoneKit } from './stone.mjs';

const T = 32;
const stone = stoneKit({ flutes: 0 });

export const CANAL_KIT = {
  ...stone,
  /** Sem abóbada: cornija com modilhões de tijolo */
  crown(S, { x0, x1, top, tall, vault, seed }) {
    if (vault) return Math.round(vault + 16);
    const drop = tall > 210 ? 20 : 8;
    S.paint([x0, top + drop, x1, top + drop + 22], (R) => {
      cornice(R, x0, x1, top + drop, 9, { seed });
      corbels(R, x0, x1, top + drop + 9, { seed });
    });
    return drop + 20;
  },
  /** Arco de tijolo da abóbada, com o pano da parede mais fundo dentro dele */
  span(S, xa, xb, { crown, vault, r }) {
    if (!vault) return;
    const [cx, half] = [Math.round((xa + xb) / 2), (xb - xa) / 2 - r * 0.7];
    const rise = Math.min(vault, half * 0.98);
    S.paint([cx - half - 40, crown - rise - 34, cx + half + 40, crown + 2], (R) => {
      const gap = ogive(cx, crown, half, rise);
      R.area(cx - half, crown - rise, cx + half, crown + 2, (x, y) => {
        const q = gap(x + 0.5, y + 0.5);
        if (q > 0) R.touch(x, y, { sink: 2.5, tone: q < 9 ? -0.16 : -0.05 });
      });
      brickArch(R, cx, half, crown, rise, crown + 1, { seed: S.look.seed + cx, rings: 1, h0: 2, quoin: 4 });
    });
  },
  pier(S, x, y0, y1, r, { seed = x } = {}) {
    S.paint([x - r - 10, y0, x + r + 11, y1], (R) => pilaster(R, x, y0, y1, r, { seed }));
  },
  bays: {
    ...stone.bays,
    pipes: IRON.bays.pipes,
    plates: IRON.bays.plates,
    louver: IRON.bays.louver,
    /** Túnel aberto para o vazio debaixo da cidade; `barred` = com grade */
    tunnel(
      S,
      b,
      { half = Math.min(66, b.w / 2 - 24), tall = 92, sill = 0, barred = false, broken = 0.4, beam = 0.2, rings = 2, bottom = b.floor } = {},
    ) {
      const spring = b.floor - tall;
      S.paint([b.cx - half - 40, spring - half - 36, b.cx + half + 40, bottom], (R) =>
        culvert(R, b.cx, half, spring, half * 0.98, bottom, { seed: b.seed, rings, sill, barred, broken, depth: 11 }),
      );
      S.light(b.cx, spring + 14, half * 2.2, 'glass', 0.7);
      if (beam) S.beam(b.cx, half * 0.9, spring - half * 0.5, b.floor, beam);
    },
    /** Boca de esgoto; `pour` = a água cai até a vala (ou o piso) */
    outfall(S, b, { r = 21, y = b.top + r + 24, pour = false, at = 0, grate = true } = {}) {
      const cx = b.cx + at;
      S.paint([cx - r * 2.2, y - r * 2, cx + r * 2.2, y + r * 2 + 44], (R) => outfall(R, cx, y, r, { seed: b.seed, grate, spout: pour }));
      if (pour) S.pour(cx, y + r + 1, 'water', { front: true });
    },
    /** Adufa com volante */
    sluice(S, b, { at = 0, half = 25, tall = 62 } = {}) {
      const cx = b.cx + at;
      S.paint([cx - 40, b.floor - tall - 70, cx + 40, b.floor], (R) => sluice(R, cx, b.floor, { half, tall, seed: b.seed }));
    },
    /** Porta de serviço de ferro */
    door(S, b, { at = 0, ajar = false } = {}) {
      const cx = b.cx + at;
      S.paint([cx - 30, b.floor - 90, cx + 30, b.floor], (R) => cellDoor(R, cx, b.floor, { seed: b.seed, ajar }));
    },
    gauge(S, b, { at = 0, top = b.top + 10, bottom = b.floor } = {}) {
      const cx = b.cx + at;
      S.paint([cx - 12, top, cx + 12, bottom], (R) => tideGauge(R, cx, top, bottom, { seed: b.seed }));
    },
    ladder(S, b, { at = 0, top = b.hall.top, bottom = b.floor } = {}) {
      const cx = b.cx + at;
      S.paint([cx - 14, top, cx + 14, bottom], (R) => rungs(R, cx, top, bottom, { seed: b.seed }));
    },
    /** Respiro da rua: meia-lua gradeada no alto, com o luar que cai dela */
    skylight(S, b, { half = Math.min(46, b.w / 2 - 22), y = b.hall.top + half + 30, force = 0.42 } = {}) {
      S.paint([b.cx - half - 30, y - half - 30, b.cx + half + 30, y + 14], (R) => lunette(R, b.cx, half, y, { seed: b.seed }));
      S.beam(b.cx, half * 0.86, y - half * 0.6, b.floor, force);
      S.light(b.cx, y - 8, 150, 'moon', 0.9).light(b.cx + (b.floor - y) * 0.3, b.floor - 20, 120, 'moon', 0.5);
    },
  },
};
/** Vala com água no piso entre as colunas x0 e x1 (tiles): muros de pedra com limo e a boca por onde ela segue */
export function ditch(S, x0, x1, row, bottom, { seed = x0 } = {}) {
  const cx = ((x0 + x1) / 2) * T;
  S.paint([x0 * T, row * T, x1 * T, bottom * T], (R) =>
    culvert(R, cx, 34, row * T + 52, 33, bottom * T, { seed, rings: 1, depth: 8, barred: true, broken: 0.25, quoin: 12 }),
  );
}
