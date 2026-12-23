// Andares com direção de arte própria na mesma sala (`look.zones`: [{ from, ragged, look }], de cima para baixo): da linha
// `from` (em tiles) para baixo, a parede, a rocha, o piso e as cores são os de `look`, somados aos da sala. `ragged` = o
// quanto (px) a divisa sobe e desce na parede do fundo.
import { fbm } from './noise.mjs';
import { TILE as T } from './plan.mjs';

const known = new WeakMap();

/** Os trechos da sala: { look, y0, y1 (px), at(x, y) = o ponto da parede é dele }; sem `zones`, um só */
export function zonesOf(look) {
  if (!known.has(look)) known.set(look, split(look));
  return known.get(look);
}
function split(look) {
  const { zones = [], ...base } = look;
  const edge = (i) => {
    const zone = zones[i];
    if (!zone) return () => (i < 0 ? -Infinity : Infinity);
    const { from, ragged = 0 } = zone;
    return (x) => from * T + (ragged && (fbm(x, i * 50, 44, look.seed + 5) - 0.5) * 2 * ragged);
  };
  return [{}, ...zones].map((zone, i) => {
    const [above, below] = [edge(i - 1), edge(i)];
    return {
      look: { ...base, ...zone.look },
      y0: zone.from === undefined ? -Infinity : zone.from * T,
      y1: zones[i] ? zones[i].from * T : Infinity,
      at: (x, y) => y >= above(x) && y < below(x),
    };
  });
}
/** A direção de arte da linha `y` (px) */
export const lookAt = (look, y) => zonesOf(look).find((z) => y >= z.y0 && y < z.y1).look;

/** Os materiais do plano `plane` (props, wall, rock) para o relevo pintado: cada ponto passa a usar as cores do andar dele */
export function dressed(R, look, plane) {
  const zones = zonesOf(look);
  if (zones.length === 1) return look.mats[plane];
  const { win, mat, names } = R;
  const own = [...names];
  const mats = { ...look.mats[plane] };
  const ids = zones.map((zone, z) =>
    own.map((name) => {
      if (name === null) return 0;
      mats[`${name}/${z}`] = zone.look.mats[plane][name];
      return R.id(`${name}/${z}`);
    }),
  );
  for (let y = 0; y < win.h; y++)
    for (let x = 0; x < win.w; x++) {
      const i = y * win.w + x;
      if (mat[i]) mat[i] = ids[zones.findIndex((zone) => zone.at(win.x + x, win.y + y))][mat[i]];
    }
  return mats;
}
