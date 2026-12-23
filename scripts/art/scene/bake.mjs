// Tarefas do gerador de cenários (scripts/gen-scenes.mjs), rodadas em paralelo: cada função desenha uma parte de uma fase.
import { limitColors } from '../../lib/palette.mjs';
import { pngSmall } from '../../lib/png.mjs';
import { groupAt, paintLiving, paintPatch, paintVeil, paintWindow, propFlames } from './compose.mjs';
import { silhouette } from './front.mjs';
import { Plan } from './plan.mjs';
import { postcard } from './postcard.mjs';
import catedral from './rooms/catedral.mjs';
import claustro from './rooms/claustro.mjs';
import covil from './rooms/covil.mjs';
import cisternas from './rooms/cisternas.mjs';
import palacio from './rooms/palacio.mjs';
import cripta from './rooms/cripta.mjs';
import fosso from './rooms/fosso.mjs';
import fundicao from './rooms/fundicao.mjs';
import masmorras from './rooms/masmorras.mjs';
import anel from './rooms/anel.mjs';
import canais from './rooms/canais.mjs';
import farol from './rooms/farol.mjs';
import fenda from './rooms/fenda.mjs';
import mercado from './rooms/mercado.mjs';
import porto from './rooms/porto.mjs';
import profunda from './rooms/profunda.mjs';
import ruinas from './rooms/ruinas.mjs';
import treino from './rooms/treino.mjs';

/** Fases e arenas que têm cenário (as mesmas de SCENE_ROOMS em src/art/scenes.ts) */
export const SCENES = {
  // Ato 1, Ato 2, PvP e treino
  cripta, masmorras, catedral, fosso, fundicao, claustro, covil,
  porto, canais, mercado, farol, cisternas, palacio, fenda,
  ruinas, profunda, 'arena-01': anel,
  training: treino,
};
/** Planta da última fase pedida: os pedaços dela aproveitam as distâncias já medidas */
let last = null;
const planOf = (room) => {
  if (last?.room !== room) last = { room, plan: new Plan(room, SCENES[room]) };
  return last.plan;
};

/** Quanto cada pedaço enxerga dos vizinhos: o alcance das médias e sombras do relevo */
const PAD = 48;
/** Desenho pronto como arquivos PNG com paleta: as normais só se juntam com outras do mesmo tipo de pixel (azul) */
const small = ({ color, normal, w, h, ...rest }) => ({
  ...rest,
  color: pngSmall(w, h, limitColors(color)),
  normal: pngSmall(w, h, limitColors(normal, 256, (c) => c & 255)),
});
const picture = ({ w, h, px }) => pngSmall(w, h, px);

/** Pedaço `i` da fase, linha por linha: { x, y, color, normal } */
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
  return { at: `${secret.x},${secret.y}`, cells: secret.cells, ...small(paintVeil(SCENES[room], plan, secret)) };
}

/** Parede `i` que se quebra, com `cells` = "x,y" dos blocos dela */
export function patch(room, i) {
  const { glow, ...piece } = paintPatch(SCENES[room], planOf(room).patches[i]);
  return { ...small(piece), glow: glow && picture(glow) };
}

/** Folha com os quadros de uma parte viva (o que é e o raio, de Stage.living): { kind, frame, color, normal } */
export const living = (room, kind, r) => small(paintLiving(SCENES[room], kind, r));

export const far = (room) => picture(SCENES[room].far());
export const mid = (room) => picture(SCENES[room].mid());
export const deep = (room) => picture(SCENES[room].deep());
export const mist = (room, i) => picture(SCENES[room].mists[i].draw());
export const front = (room, name) => silhouette(name, SCENES[room].look.front);
/** Cartão-postal da arena, para o lobby (em cores cheias: numa paleta ele perde as luzes) */
export const card = (room) => picture(postcard(SCENES[room], planOf(room), SCENES[room].card));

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
    falls: scene.falls ?? [],
    front: scene.silhouettes,
    ...(scene.deep ? { deep: true } : {}),
    ...(scene.beacon ? { beacon: scene.beacon } : {}),
    ...(scene.flow ? { flow: scene.flow } : {}),
    ...(scene.mists?.length ? { mists: scene.mists.map((m) => m.place) } : {}),
    open: [...plan.open],
  };
}
