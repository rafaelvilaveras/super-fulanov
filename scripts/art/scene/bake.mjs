// Tarefas do gerador de cenários (scripts/gen-scenes.mjs), rodadas em paralelo: cada função desenha uma parte de uma fase.
import { limitColors } from '../../lib/palette.mjs';
import { mat } from '../develop.mjs';
import { groupAt, paintVeil, paintWindow, propFlames } from './compose.mjs';
import cripta from './cripta.mjs';
import { moonlitNave, ruinedArcade } from './distance.mjs';
import { silhouette } from './front.mjs';
import { Plan } from './plan.mjs';
import { prop } from './props.mjs';

/** Fases que já têm cenário (as mesmas de SCENE_ROOMS em src/art/scenes.ts) */
export const SCENES = { cripta };
const planOf = (room) => new Plan(room, SCENES[room]);

/** Quanto cada pedaço enxerga dos vizinhos: o alcance das médias e sombras do relevo */
const PAD = 48;
/** Imagem com paleta: as normais só se juntam com outras do mesmo tipo de pixel (azul) */
const small = ({ color, normal, ...rest }) => ({ ...rest, color: limitColors(color), normal: limitColors(normal, 256, (c) => c & 255) });

/** Pedaço `i` da fase, linha por linha: { x, y, w, h, color, normal } */
export function chunk(room, i) {
  const scene = SCENES[room];
  const plan = planOf(room);
  const [cols, rows] = scene.chunks;
  const [w, h] = [plan.w / cols, plan.h / rows];
  const [x, y] = [(i % cols) * w, Math.floor(i / cols) * h];
  const [x0, y0] = [Math.max(0, x - PAD), Math.max(0, y - PAD)];
  const win = { x: x0, y: y0, w: Math.min(plan.w, x + w + PAD) - x0, h: Math.min(plan.h, y + h + PAD) - y0 };
  return small({ x, y, ...paintWindow(scene, plan, win).cut({ x, y, w, h }) });
}

/** Rocha que tapa o segredo `i`, com `at` = "x,y" dele */
export function veil(room, i) {
  const plan = planOf(room);
  const secret = plan.secrets[i];
  return { at: `${secret.x},${secret.y}`, ...small(paintVeil(SCENES[room], plan, secret)) };
}

export function far(room) {
  const { far: size, look } = SCENES[room];
  return moonlitNave(size.w, size.h, ...look.far);
}
export function mid(room) {
  const { mid: size, look } = SCENES[room];
  const stone = mat(0x808080, { cool: 0, warm: 0 });
  const s = prop('statue', [4], { pedraClara: stone, pedraUmida: stone, musgo: stone, breu: mat(0x202020) });
  const statue = { ox: s.ox, oy: s.oy, v: (x, y) => (s.color[y]?.[x] == null ? -1 : (s.color[y][x] & 255) / 255) };
  return ruinedArcade(size.w, size.h, ...look.mid, statue);
}
export const front = (room, name) => silhouette(name, SCENES[room].look.front);

/** O que o jogo precisa saber além das imagens (formato em src/art/scenes.ts) */
export function facts(room) {
  const scene = SCENES[room];
  const plan = planOf(room);
  const altar = scene.back.filter(([name]) => name === 'altar');
  const grouped = (x, y) => {
    const save = altar.find((a) => a[2] === x && y > a[3] - 64 && y < a[3]);
    return save ? groupAt(plan, save[2], save[3], 'altar') : groupAt(plan, x, y);
  };
  const lit = (item, x, y) => (grouped(x, y) ? [...item, grouped(x, y)] : item);
  return {
    look: scene.look.light,
    lights: scene.lights.map((l) => lit(l, l[0], l[1])),
    // A chama da tocha nasce um pouco abaixo do ponto de luz, dentro do cesto
    flames: [
      ...scene.torches.map(([x, y]) => lit([x, y - 6, 1], x, y)),
      ...propFlames(scene, plan).map(([x, y, kind, group]) => (group ? [x, y, kind, group] : [x, y, kind])),
    ],
    shafts: scene.shafts,
    front: scene.silhouettes,
    open: [...plan.open],
  };
}
