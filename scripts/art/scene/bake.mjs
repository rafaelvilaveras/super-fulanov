// Tarefas do gerador de cenários (scripts/gen-scenes.mjs), rodadas em paralelo: cada função desenha uma parte de uma fase.
import { limitColors } from '../../lib/palette.mjs';
import { pngSmall } from '../../lib/png.mjs';
import { pack, toFrame } from '../atlas.mjs';
import { PLANE } from '../normals.mjs';
import { groupAt, isSwing, looseThings, paintCord, paintLiving, paintPatch, paintVeil, paintWindow, propFlames } from './compose.mjs';
import { silhouette } from './front.mjs';
import { shatter } from './loose.mjs';
import { swingFrames, swingKind, swingRoom } from './swings.mjs';
import { Plan } from './plan.mjs';
import { postcard } from './postcard.mjs';
import { hinged } from './props.mjs';
import campo from './rooms/campo.mjs';
import ressaca from './rooms/ressaca.mjs';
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
  campo, cripta, masmorras, catedral, fosso, fundicao, claustro, covil,
  ressaca, porto, canais, mercado, farol, cisternas, palacio, fenda,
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
  color: pngSmall(w, h, limitColors(color, 256, (c) => c >>> 24)),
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
  const cut = paintWindow(scene, plan, win).cut({ x, y, w, h });
  return { ...small({ x, y, ...cut }), wall: wallMask(cut) };
}

/** Um ponto a cada tantos px, na máscara de onde há parede do fundo */
const MASK_STEP = 4;
function wallMask({ color, normal, w, h }) {
  const [mw, mh] = [Math.ceil(w / MASK_STEP), Math.ceil(h / MASK_STEP)];
  const px = new Uint8Array(mw * mh);
  for (let y = 0; y < mh; y++)
    for (let x = 0; x < mw; x++) {
      const i = y * MASK_STEP * w + x * MASK_STEP;
      px[y * mw + x] = color[i] && (normal[i] & 255) === PLANE.wall ? 1 : 0;
    }
  return { mw, mh, px };
}
/** Quanto de uma caixa do mundo [x, y, w, h] tem parede atrás (0 a 1); `chunks` = os pedaços prontos da fase */
export function walled(chunks, [left, top, w, h]) {
  let [wall, all] = [0, 0];
  for (const { x, y, wall: { mw, mh, px } } of chunks)
    for (let my = Math.max(0, Math.ceil((top - y) / MASK_STEP)); my < mh && y + my * MASK_STEP < top + h; my++)
      for (let mx = Math.max(0, Math.ceil((left - x) / MASK_STEP)); mx < mw && x + mx * MASK_STEP < left + w; mx++) {
        all++;
        wall += px[my * mw + mx];
      }
  return all ? wall / all : 0;
}

/** Largura da folha dos objetos soltos (px) */
const LOOSE_W = 1024;
/**
 * Objetos que quebram: a folha com os desenhos e os cacos, e os dados deles (formato em src/art/scenes.ts). `boxes` = a
 * caixa de cada um no mundo
 */
export function loose(room) {
  const scene = SCENES[room];
  const things = looseThings(scene, planOf(room));
  const flames = propFlames(scene, planOf(room));
  const kinds = new Map();
  const frames = [];
  for (const it of things) {
    const [name, args] = it.item;
    it.key = `${name}${JSON.stringify(args)}${it.plane}`;
    if (kinds.has(it.key)) continue;
    const whole = toFrame(it.o, it.plane);
    const { frames: own, ...kind } = it.cover ? { frames: [whole] } : shatter(whole, name, args);
    kinds.set(it.key, { ...kind, at: frames.length, i: kinds.size });
    frames.push(...own);
  }
  const sheet = pack(frames, LOOSE_W);
  return {
    ...small({ w: sheet.w, h: sheet.h, color: sheet.px, normal: sheet.nor }),
    boxes: things.map(({ left, top, o }) => [left, top, o.w, o.h]),
    objects: {
      kinds: [...kinds.values()].map(({ shards, at, i, ...kind }) => {
        const box = (k) => sheet.places[at + k];
        if (!shards) return { whole: box(0) };
        const cut = (k) => box(k).slice(0, 4);
        return { ...kind, whole: box(0), shade: box(1), shards: shards.map((mid, k) => [...mid, ...cut(2 + k), ...cut(2 + k + shards.length)]) };
      }),
      things: things.map(({ item, key, on }) => {
        const [, , x, y, flip] = item;
        const lights = scene.lamps.get(item);
        const lit = flames.flatMap((f, k) => (f.item === item ? [scene.torches.length + k] : []));
        return {
          kind: kinds.get(key).i, x: Math.round(x), y: Math.round(y),
          ...(flip ? { flip: 1 } : {}), ...(on === undefined ? {} : { on }), ...(lights ? { lights } : {}), ...(lit.length ? { flames: lit } : {}),
        };
      }),
    },
  };
}
/** Os objetos da fase que balançam, e os tipos deles ([nome, argumentos]), sem repetir */
const swinging = (room) => [...SCENES[room].back, ...SCENES[room].front].filter(isSwing);
const kindOf = ([name, args]) => JSON.stringify([name, args]);
export const swingKinds = (room) => [...new Set(swinging(room).map(kindOf))].map((kind) => JSON.parse(kind));
/** Parte dos quadros de um tipo (swings.mjs) */
export const swing = (room, name, args, part, angles) => swingFrames(SCENES[room].look, name, args, part, angles);

/**
 * Junta os objetos que balançam: a folha com os quadros de cada tipo (`pieces` = as partes de `swing`, na ordem de
 * `swingKinds`) e as correntes, e os dados deles (formato em src/art/scenes.ts). `boxes` = a caixa de cada um no mundo, parado
 */
export function swings(room, pieces) {
  const scene = SCENES[room];
  const plan = planOf(room);
  const names = swingKinds(room).map(kindOf);
  const kinds = swingKinds(room).map(([name], k) => swingKind(name, pieces[k]));
  const flames = propFlames(scene, plan);
  const frames = [];
  /** Põe quadros na folha: devolve em que posições ficaram */
  const add = (list) => list.map((f) => frames.push(f) - 1);
  const parts = kinds.map(({ frames: own, shades, clapper }) => ({ frames: add(own), shades: add(shades), clapper: clapper && add(clapper.frames) }));
  const things = swinging(room).map((item) => {
    const [name, args, x, y, flip] = item;
    const kind = names.indexOf(kindOf(item));
    const { axis, ox, oy } = hinged(name, args);
    const at = { x: Math.round(x + (axis[0] - ox) * (flip ? -1 : 1)), y: Math.round(y + axis[1] - oy) };
    const cord = scene.cords.get(item);
    const long = cord ? at.y - cord.top : 0;
    return { item, kind, at, long, most: swingRoom(plan, kinds[kind], at, long, flip), cord: cord && add([cordFrame(scene, cord)])[0] };
  });
  const sheet = pack(frames, LOOSE_W);
  const box = (k) => sheet.places[k];
  return {
    ...small({ w: sheet.w, h: sheet.h, color: sheet.px, normal: sheet.nor }),
    boxes: things.map(({ kind, at, item: [, , , , flip] }) => {
      const [, , w, h, ox, oy] = box(parts[kind].frames[kinds[kind].tilts.indexOf(0)]);
      return [flip ? at.x + ox - w + 1 : at.x - ox, at.y - oy, w, h];
    }),
    swings: {
      kinds: kinds.map(({ voice, tilts, clapper }, k) => {
        const [, args] = swingKinds(room)[k];
        const { frames: own, shades } = parts[k];
        const beat = clapper && { clapper: { tilts: clapper.tilts, frames: parts[k].clapper.map(box) } };
        return { voice, ...(voice === 'bell' ? { size: args[0] } : {}), tilts, frames: own.map(box), shades: shades.map(box), ...beat };
      }),
      things: things.map(({ item, kind, at, long, most, cord }) => {
        const lights = scene.lamps.get(item);
        const lit = flames.flatMap((f, k) => (f.item === item ? [scene.torches.length + k] : []));
        return {
          kind, ...at, most, ...(item[4] ? { flip: 1 } : {}), ...(cord === undefined ? {} : { cord: [...box(cord).slice(0, 4), long] }),
          ...(lights ? { lights } : {}), ...(lit.length ? { flames: lit } : {}),
        };
      }),
    },
  };
}
/** A corrente como quadro da folha, do teto para baixo, com o apoio no meio do topo (o recorte só tira dos lados) */
function cordFrame(scene, cord) {
  const { w, h, color, normal } = paintCord(scene, cord);
  return { w, h, ox: w / 2, oy: 0, px: color, nor: normal };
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

/** O que o jogo precisa saber além das imagens (formato em src/art/scenes.ts); `loose` conta com a ordem das chamas daqui */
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
      ...propFlames(scene, plan).map(({ at: [x, y, kind, group] }) => (group ? [x, y, kind, group] : [x, y, kind])),
    ],
    shafts: scene.shafts,
    falls: scene.falls ?? [],
    front: scene.silhouettes,
    ...(scene.chimes?.length ? { chimes: scene.chimes } : {}),
    ...(scene.deep ? { deep: true } : {}),
    ...(scene.beacon ? { beacon: scene.beacon } : {}),
    ...(scene.flow ? { flow: scene.flow } : {}),
    ...(scene.mists?.length ? { mists: scene.mists.map((m) => m.place) } : {}),
    open: [...plan.open],
  };
}
