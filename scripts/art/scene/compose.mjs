// Monta uma janela da fase, do fundo para a frente: parede, enfeites, objetos, andaimes, rocha e piso. A fase (ex.:
// cripta.mjs) diz o que vai em cada lugar; aqui fica a ordem e a sombra que as coisas fazem na parede.
import { PLANE } from '../normals.mjs';
import { GID } from '../tileset.mjs';
import { Canvas } from './canvas.mjs';
import { scaffold } from './decks.mjs';
import { BEAT, EYE_FRAMES, eyeball, heart } from './flesh.mjs';
import { lattice } from './ironwork.mjs';
import { rock, slabs, weather } from './layers.mjs';
import { FRAGILE } from './loose.mjs';
import { seaGrowth } from './marine.mjs';
import { glowMask, PATCHES, patchBox } from './patches.mjs';
import { TILE } from './plan.mjs';
import { hinged, prop } from './props.mjs';
import { Relief, reveal } from './relief.mjs';
import { SWINGS } from './swings.mjs';
import { dressed } from './zones.mjs';

/** Luz do desenho em cada camada (a do jogo é somada depois) */
const WALL_TONE = { base: 0.13, amb: 0.44, key: 0.4 };
const ROCK_TONE = { base: 0.13, amb: 0.46, key: 0.42 };
/** Sombra na parede: deslocamento (objetos e madeira) e borrão */
const PROP_SHADOW = [4, 3];
const WOOD_SHADOW = [5, 5];
const SHADOW_BLUR = 3;

/** Até onde um objeto vai a partir do ponto de apoio */
const PROP_REACH = 200;

/** Objetos prontos de cada direção de arte: as cores são dela, e uma mesma thread pinta várias fases */
const ready = new WeakMap();
/** Objeto esculpido, guardado para as próximas vezes que aparecer */
function carved(look, name, args) {
  if (!ready.has(look)) ready.set(look, new Map());
  const known = ready.get(look);
  const key = `${name}${JSON.stringify(args)}`;
  if (!known.has(key)) known.set(key, prop(name, args, look.mats.props));
  return known.get(key);
}

/** O objeto sai da pintura e quebra no jogo (loose.mjs)? */
const isLoose = (scene, [name]) => scene.loose && name in FRAGILE;
/** Ele sai da pintura e balança (swings.mjs)? */
export const isSwing = ([name]) => name in SWINGS;
/** O que fica pintado de um que balança: nada ou, do sino, o cepo que o segura */
const fixture = ([name, args, ...place]) => (SWINGS[name].stays ? [[name, [...args, SWINGS[name].stays], ...place]] : []);

/** Máscara de sombra da janela: marca os objetos e borra; devolve (x, y) => 0 a 1 */
class ShadowMask {
  constructor(win) {
    this.win = win;
    this.px = new Float32Array(win.w * win.h);
  }
  mark(x, y) {
    const { win } = this;
    const [cx, cy] = [x - win.x, y - win.y];
    if (cx >= 0 && cy >= 0 && cx < win.w && cy < win.h) this.px[cy * win.w + cx] = 1;
  }
  blurred() {
    const { w, h, x: x0, y: y0 } = this.win;
    const r = SHADOW_BLUR;
    const pass = (src, stride, lines, across, length) => {
      const out = new Float32Array(w * h);
      for (let l = 0; l < lines; l++)
        for (let i = r; i < length - r; i++) {
          let s = 0;
          for (let d = -r; d <= r; d++) s += src[l * across + (i + d) * stride];
          out[l * across + i * stride] = s / (2 * r + 1);
        }
      return out;
    };
    const px = pass(pass(this.px, 1, h, w, w), w, w, 1, h);
    return (x, y) => px[(y - y0) * w + x - x0];
  }
}

/** A parte da fase que cabe na janela `win` { x, y, w, h }, com cor e normais; `whole` = também o que balança no jogo */
export function paintWindow(scene, plan, win, whole = false) {
  const { look } = scene;
  const canvas = new Canvas(win);
  const relief = () => new Relief(win);
  const fields = plan.fields();

  const near = ([, , x, y]) => x + PROP_REACH > win.x && x - PROP_REACH < win.x + win.w && y + PROP_REACH > win.y && y - PROP_REACH < win.y + win.h;
  const painted = (item) => {
    if (!near(item) || isLoose(scene, item)) return [];
    return whole || !isSwing(item) ? [item] : fixture(item);
  };
  const [back, front] = [scene.back.flatMap(painted), scene.front.flatMap(painted)];
  const [planks, frame] = [relief(), relief()];
  scaffold(planks, frame, plan, look);
  for (const { box, draw } of scene.solids ?? []) if (planks.touches(...box)) draw(planks);

  // Sombra na parede de tudo que fica na frente dela
  const shadow = new ShadowMask(win);
  for (const [name, args, x, y, flip] of [...back, ...front]) {
    const o = carved(look, name, args);
    const [dx, dy] = [Math.round(flip ? x + o.ox : x - o.ox) + PROP_SHADOW[0], Math.round(y - o.oy) + PROP_SHADOW[1]];
    o.color.forEach((row, j) => row.forEach((c, i) => c != null && shadow.mark(dx + (flip ? -i : i), dy + j)));
  }
  for (const R of [planks, frame])
    R.mat.forEach((m, i) => m && shadow.mark(win.x + (i % win.w) + WOOD_SHADOW[0], win.y + Math.floor(i / win.w) + WOOD_SHADOW[1]));

  const stamp = (list, plane) => list.forEach(([name, args, x, y, flip]) => canvas.stamp(carved(look, name, args), x, y, plane, flip));
  const lay = (R, kind, plane, tone) => canvas.paint(reveal(R, dressed(R, look, kind), tone), plane);
  const layer = (paint, kind, plane, tone) => {
    const R = relief();
    paint(R);
    lay(R, kind, plane, tone);
  };
  layer(
    (R) => {
      scene.wall(R, fields);
      weather(R, fields, shadow.blurred());
      grow(R, look, plan, 1);
    },
    'wall',
    PLANE.wall,
    WALL_TONE,
  );
  layer((R) => scene.hung(R, whole), 'wall', PLANE.mid);
  stamp(back, PLANE.mid);
  grow(frame, look, plan, 2);
  lay(frame, 'rock', PLANE.mid);
  paintRock(canvas, look, plan, fields);
  stamp(front, PLANE.ground);
  layer((R) => lattice(R, plan, GID.GRATE, TILE), 'rock', PLANE.ground);
  lay(planks, 'rock', PLANE.ground);
  return canvas;
}

/** Limo, cracas e sal perto da linha d'água (`look.sea`) */
const grow = (R, look, plan, seed, depth) => look.sea && seaGrowth(R, plan.waters, look.sea, look.seed + seed * 40, depth);

function paintRock(canvas, look, plan, fields) {
  const R = new Relief(canvas.win);
  rock(R, look, fields);
  slabs(R, look, plan);
  grow(R, look, plan, 3, (x, y) => fields.inside[y * fields.w + x] ?? 0);
  canvas.paint(reveal(R, dressed(R, look, 'rock'), ROCK_TONE), PLANE.ground);
}

/** Folga em volta de um remendo: o alcance das sombras do relevo */
const PATCH_PAD = 26;
/** Parede que se quebra (Plan.patches), pronta: { x, y, w, h, color, normal, cells, glow (o brilho das fendas ou null) } */
export function paintPatch({ look }, { kind, cells }) {
  const { paint, glow } = PATCHES[kind];
  const box = patchBox(cells);
  const win = { x: box.x - PATCH_PAD, y: box.y - PATCH_PAD, w: box.w + PATCH_PAD * 2, h: box.h + PATCH_PAD * 2 };
  const canvas = new Canvas(win);
  const R = new Relief(win);
  paint(R, look, cells);
  canvas.paint(reveal(R, look.mats.rock, ROCK_TONE), PLANE.ground);
  return { ...box, ...canvas.cut(box), cells, glow: glow ? glowMask(R, glow, box) : null };
}

/** Partes vivas do cenário: os quadros, o tamanho (meia largura e meia altura em raios) e como se pinta cada um */
const LIVING = {
  eye: { frames: EYE_FRAMES, reach: [1.1, 1.1], draw: (R, x, y, r, frame) => eyeball(R, x, y, r, { ...frame, seed: r }) },
  heart: { frames: BEAT, reach: [1.2, 1.5], draw: (R, x, y, r, beat) => heart(R, x, y, r, beat, 2) },
};
/** Folha horizontal com todos os quadros: { w, h (da folha), kind, frame: [largura, altura], color, normal } */
export function paintLiving({ look }, kind, r) {
  const { frames, reach, draw } = LIVING[kind];
  const [w, h] = reach.map((k) => Math.ceil(r * k + 2) * 2);
  const sheet = { kind, frame: [w, h], w: w * frames.length, h, color: new Uint32Array(w * frames.length * h), normal: new Uint32Array(w * frames.length * h) };
  frames.forEach((frame, i) => {
    const win = { x: 0, y: 0, w: w + PATCH_PAD * 2, h: h + PATCH_PAD * 2 };
    const canvas = new Canvas(win);
    const R = new Relief(win);
    draw(R, win.w / 2, win.h / 2, r, frame);
    canvas.paint(reveal(R, look.mats.rock, ROCK_TONE), PLANE.mid);
    const cut = canvas.cut({ x: PATCH_PAD, y: PATCH_PAD, w, h });
    for (let y = 0; y < h; y++)
      for (const part of ['color', 'normal']) sheet[part].set(cut[part].subarray(y * w, (y + 1) * w), y * sheet.w + i * w);
  });
  return sheet;
}

/** Até onde a rocha em volta de uma câmara muda de cor quando ela é tapada */
const VEIL_REACH = 96;
/**
 * Rocha que tapa um segredo: o que muda no desenho dela quando a câmara está fechada. Devolve { x, y, w, h, color,
 * normal }, recortado ao que muda.
 */
export function paintVeil({ look }, plan, secret) {
  const pad = VEIL_REACH + 48; // a folga é para as médias e sombras do relevo
  const [x0, y0] = [Math.max(0, secret.x - pad), Math.max(0, secret.y - pad)];
  const win = { x: x0, y: y0, w: Math.min(plan.w, secret.x + secret.w + pad) - x0, h: Math.min(plan.h, secret.y + secret.h + pad) - y0 };
  const [open, closed] = [plan, plan.sealed(secret)].map((p) => {
    const canvas = new Canvas(win);
    paintRock(canvas, look, p, p.fields());
    return canvas;
  });
  let [ax, ay, bx, by] = [win.w, win.h, 0, 0];
  for (let y = 0; y < win.h; y++)
    for (let x = 0; x < win.w; x++) {
      const i = y * win.w + x;
      const [wx, wy] = [win.x + x, win.y + y];
      const away = Math.max(secret.x - wx, wx - secret.x - secret.w, secret.y - wy, wy - secret.y - secret.h);
      if (away > VEIL_REACH || (closed.color[i] === open.color[i] && closed.normal[i] === open.normal[i])) {
        closed.color[i] = closed.normal[i] = 0;
        continue;
      }
      [ax, ay, bx, by] = [Math.min(ax, x), Math.min(ay, y), Math.max(bx, x + 1), Math.max(by, y + 1)];
    }
  const box = { x: win.x + ax, y: win.y + ay, w: bx - ax, h: by - ay };
  return { ...box, ...closed.cut(box) };
}

/**
 * Chamas dos objetos com velas: { item, at: [x, y da base, 0, grupo] }. O grupo diz quando elas acendem: o altar, ao
 * salvar ("cp-<coluna>-<linha>", o ponto de volta dele); dentro de um segredo, quando ele é achado ("x,y").
 */
export function propFlames(scene, plan) {
  return [...scene.back, ...scene.front].flatMap((item) => {
    const [name, args, x, y, flip] = item;
    const { ox, oy, fire = [] } = hinged(name, args);
    return fire.map(([fx, fy]) => ({ item, at: [Math.round(x + (fx - ox) * (flip ? -1 : 1)), Math.round(y + fy - oy), 0, groupAt(plan, x, y, name)] }));
  });
}

/** Corrente de um objeto que balança (Stage.cords), pronta: { x, y (canto no mundo), color, normal } */
export function paintCord({ look }, { x, top, foot, draw }) {
  const win = { x: x - 12 - PATCH_PAD, y: top - PATCH_PAD, w: 24 + PATCH_PAD * 2, h: foot - top + PATCH_PAD * 2 };
  const canvas = new Canvas(win);
  const R = new Relief(win);
  draw(R);
  canvas.paint(reveal(R, dressed(R, look, 'wall')), PLANE.mid);
  const box = { x: x - 12, y: top, w: 24, h: foot - top };
  return { ...box, ...canvas.cut(box) };
}

/** Folga entre o pé de um objeto e o tampo do que o segura (px) */
const PERCH = 8;
/**
 * Objetos soltos da fase, na ordem em que se cobrem: { item, plane, o (o desenho), left, top, cover, on }. `cover` = não
 * quebra, mas foi pintado por cima de um que quebra e por isso é desenhado de novo na frente dele; `on` = está em cima
 * deste outro da lista e cai com ele.
 */
export function looseThings(scene, plan) {
  const still = (list, plane) => list.filter((item) => !isSwing(item)).map((item) => [item, plane]);
  const all = [...still(scene.back, PLANE.mid), ...still(scene.front, PLANE.ground)].map(([item, plane]) => {
    const [name, args, x, y, flip] = item;
    const o = carved(scene.look, name, args);
    return { item, plane, o, left: flip ? Math.round(x + o.ox) - o.w + 1 : Math.round(x - o.ox), top: Math.round(y - o.oy), loose: isLoose(scene, item) };
  });
  /** O objeto tem cor neste ponto do mundo? */
  const solid = ({ item, o, left, top }, x, y) => o.color[y - top]?.[item[4] ? o.w - 1 - (x - left) : x - left] != null;
  const touching = (a, b) => {
    const [x0, x1] = [Math.max(a.left, b.left), Math.min(a.left + a.o.w, b.left + b.o.w)];
    const [y0, y1] = [Math.max(a.top, b.top), Math.min(a.top + a.o.h, b.top + b.o.h)];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (solid(a, x, y) && solid(b, x, y)) return true;
    return false;
  };
  const things = [];
  for (const it of all) {
    if (!it.loose && !things.some((below) => touching(below, it))) continue;
    things.push({ ...it, cover: !it.loose });
  }
  for (const it of things) {
    const [, , x, y] = it.item;
    if (it.cover || plan.rock(Math.floor(x / TILE), Math.floor(y / TILE)) || plan.gid(Math.floor(x / TILE), Math.floor(y / TILE))) continue;
    const under = things.findIndex((b) => b !== it && !b.cover && x > b.left && x < b.left + b.o.w && Math.abs(topAt(b, x, solid) - y) <= PERCH);
    if (under >= 0) it.on = under;
  }
  return things;
}
/** Linha do tampo do objeto na coluna `x` do mundo */
function topAt(it, x, solid) {
  let y = it.top;
  while (y < it.top + it.o.h && !solid(it, x, y)) y++;
  return y;
}
export function groupAt(plan, x, y, name = '') {
  if (name === 'altar') return `cp-${Math.floor(x / 32)}-${y / 32 - 1}`;
  const s = plan.secrets.find((a) => x >= a.x && x < a.x + a.w && y > a.y && y <= a.y + a.h);
  return s ? `${s.x},${s.y}` : '';
}
