// Verificador de alcance dos mapas gerados (pnpm check:maps): simula a física do jogador (pulo, pulo duplo, jump
// pads, descer de viga, prender-se na parede com a Garra) e segue a progressão (chaves, alavancas, runas, paredes rachadas, armas, pulo duplo; na
// campanha o que as fases anteriores dão já vem junto, então dá para verificar uma só). Acusa: saída inalcançável, itens/segredos/armas/checkpoints
// fora de alcance, portão que nunca abre, parede rachada que só se abre gastando munição, lugar de onde não se chega à saída (preso) e queda
// para fora do mapa.
// Uso: pnpm check:maps [mapa ...] [--pulo=0.97]   (--pulo: fração do pulo real, para achar saltos no limite)
// Com mais de um mapa, cada um roda num processo próprio, vários ao mesmo tempo.
// A física vem de src/config.ts (PLAYER, GRAVITY, TILE_SIZE). Mapas do PvP rodam com pulo duplo e explosivos.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const ONLY = args.filter((a) => !a.startsWith('--'));
const JUMP_SCALE = Number(args.find((a) => a.startsWith('--pulo='))?.slice(7) ?? 1);

// Física lida de src/config.ts (fica em dia sozinha)
const config = fs.readFileSync(path.join(ROOT, 'src/config.ts'), 'utf8');
const constant = (name) => Number(config.match(new RegExp(`export const ${name} = ([\\d.]+)`))[1]);
const playerBlock = config.match(/export const PLAYER = \{([\s\S]*?)\}/)[1];
const PL = Object.fromEntries([...playerBlock.matchAll(/(\w+): ([\d.]+)/g)].map((m) => [m[1], Number(m[2])]));
const T = constant('TILE_SIZE');
const G = constant('GRAVITY');
const P = {
  w: PL.width, h: PL.height, max: PL.maxSpeed, gAcc: PL.groundAccel, gDec: PL.groundDecel, aAcc: PL.airAccel, aDec: PL.airDecel,
  jump: PL.jumpVelocity * JUMP_SCALE, cut: PL.jumpCutFactor, fall: PL.maxFallSpeed, coyote: PL.coyoteTime, dj: PL.doubleJumpFactor,
  // água (Ato 2): gravidade menor, queda e andar mais lentos, braçada repetível
  wGrav: PL.waterGravity, wFall: PL.waterFall, wSpeed: PL.waterSpeed, swim: PL.swimVelocity * JUMP_SCALE,
};
const DT = 1 / 60;
const SOLID = 1, BEAM = 5, GRATE = 6, CRACKED = 7, SPIKES = 8;
const BREAKERS = ['grenade', 'rocket', 'plasma', 'disintegrator', 'maul'];
/** Até onde se aciona uma alavanca ou um olho rúnico: um tiro no Ato 1; no 2, a garra (que mede até a borda do olho, não até o meio) */
const SHOT_REACH = 640;
const CLAW_REACH = Number(fs.readFileSync(path.join(ROOT, 'src/data/arm.ts'), 'utf8').match(/CLAW = \{ range: (\d+)/)[1]) + 14;
/** Pulo de quem está preso na parede (LEAP em src/entities/duel/flesh.ts); só conta na fase que o ensina: as outras têm de dar sem ele */
const [, LEAP_X, LEAP_Y] = fs.readFileSync(path.join(ROOT, 'src/entities/duel/flesh.ts'), 'utf8').match(/LEAP = \{ x: (\d+), y: (\d+)/).map(Number);
const rooms = fs.readFileSync(path.join(ROOT, 'src/data/rooms.ts'), 'utf8');
// Listas de src/data/rooms.ts: CAMPAIGN = ['cripta', ...]; ARENAS = [{ key: 'ruinas', ... }, ...]
const block = (name) => rooms.match(new RegExp(`export const ${name} = \\[([\\s\\S]*?)\\] as const`))[1];
const CAMPAIGN = [...block('CAMPAIGN').matchAll(/'([^']+)'/g)].map((m) => m[1]);
const ARENAS = [...block('ARENAS').matchAll(/key: '([^']+)'/g)].map((m) => m[1]);
// Fases do Ato 2: ao entrar na primeira, o Fulanov fica sem as armas de fogo
const ACT2 = [...(rooms.match(/export const ACT2[^=]*= \[([^\]]*)\]/)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);

function load(key) {
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/assets/maps', key + '.json'), 'utf8'));
  const ground = j.layers.find((l) => l.name === 'ground').data.map((g) => g & 0x1fffffff);
  const objs = j.layers.find((l) => l.type === 'objectgroup').objects.map((o) => {
    const p = {};
    for (const q of o.properties ?? []) p[q.name] = q.value;
    return { type: o.type, name: o.name, x: o.x, y: o.y, w: o.width, h: o.height, ...p };
  });
  return { key, W: j.width, H: j.height, ground, objs, walls: crackedWalls(ground, j.width, objs) };
}
/** Paredes rachadas: os blocos de cada uma (posição na grade) e a carga de pólvora encravada nela, se houver */
function crackedWalls(ground, W, objs) {
  const seen = new Set();
  const walls = [];
  ground.forEach((_, first) => {
    const cells = [];
    for (const queue = [first]; queue.length; ) {
      const i = queue.pop();
      if (ground[i] !== CRACKED || seen.has(i)) continue;
      seen.add(i);
      cells.push(i);
      queue.push(i + 1, i - 1, i + W, i - W);
    }
    const charge = objs.find((o) => o.type === 'charge' && cells.includes((o.y / T) * W + o.x / T));
    if (cells.length) walls.push({ cells, charge, at: `${first % W},${Math.floor(first / W)}` });
  });
  return walls;
}

/** Mundo para um estado de progressão: grade de colisão (0 livre, 1 sólido, 2 viga) */
function world(map, st) {
  const { W, H } = map;
  const grid = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const t = map.ground[i];
    if (t === 0 || t === SPIKES) grid[i] = 0;
    else if (t === BEAM) grid[i] = 2;
    else if (st.broken.has(i)) grid[i] = 0;
    else grid[i] = 1;
  }
  // paredes de coral: só a investida quebra
  if (st.dash) for (const f of map.objs.filter((o) => o.type === 'coral'))
    for (let cy = Math.floor(f.y / T); cy < Math.ceil((f.y + f.h) / T); cy++)
      for (let cx = Math.floor(f.x / T); cx < Math.ceil((f.x + f.w) / T); cx++) grid[cy * W + cx] = 0;
  // correntes fortes: barreira sem a investida (com ela, atravessa-se); as que esperam uma comporta (`until`), até ela abrir
  for (const f of map.objs.filter((o) => o.type === 'current' && (o.until ? !st.open.has(o.until) : !st.dash)))
    for (let cy = Math.floor(f.y / T); cy < Math.ceil((f.y + f.h) / T); cy++)
      for (let cx = Math.floor(f.x / T); cx < Math.ceil((f.x + f.w) / T); cx++) if (!grid[cy * W + cx]) grid[cy * W + cx] = 1;
  // paredes falsas se atravessam
  for (const f of map.objs.filter((o) => o.type === 'fakewall'))
    for (let cy = Math.floor(f.y / T); cy < Math.ceil((f.y + f.h) / T); cy++)
      for (let cx = Math.floor(f.x / T); cx < Math.ceil((f.x + f.w) / T); cx++) grid[cy * W + cx] = 0;
  for (const g of map.objs.filter((o) => o.type === 'gate')) {
    if (st.open.has(g.id)) continue;
    for (let cy = Math.floor(g.y / T); cy < Math.ceil((g.y + g.h) / T); cy++)
      for (let cx = Math.floor(g.x / T); cx < Math.ceil((g.x + g.w) / T); cx++) grid[cy * W + cx] = 1;
  }
  const hazards = map.objs.filter((o) => o.type === 'hazard');
  const pads = map.objs.filter((o) => o.type === 'jumppad');
  // água no nível desta etapa (comporta aberta = nível novo; a maré conta no nível de partida)
  const waters = map.objs.filter((o) => o.type === 'water').map((o) => {
    const top = o.id && !o.rise && st.open.has(o.id) ? o.to : o.y;
    return { x: o.x, y: top, w: o.w, h: o.y + o.h - top };
  });
  return { W, H, grid, hazards, pads, waters, dj: st.dj, claw: map.key === ACT2[0] && st.weapons.has('claw') };
}

const cell = (wd, cx, cy) => (cx < 0 || cx >= wd.W || cy < 0 ? 1 : cy >= wd.H ? 0 : wd.grid[cy * wd.W + cx]);
const overlap = (a, l, t, r, b) => l < a.x + a.w && r > a.x && t < a.y + a.h && b > a.y;

/** Simula um programa a partir de (x, y) parado no chão. Devolve { land:[x,y]|null, cells:Set, dead, events } */
function sim(wd, x0, y0, prog) {
  let x = x0, y = y0, vx = prog.vx0 ?? 0, vy = 0;
  let ground = true, coyote = P.coyote, jumping = false, airJumps = wd.dj ? 1 : 0, flying = false;
  let drop = prog.drop ? 12 : 0;
  const cells = new Set();
  let left = false;
  let lastStroke = -99;
  // Garra: saltos de parede em parede que ainda faltam; lado e quadro do último
  let clings = prog.clings ?? 0;
  let wall = 0;
  let leapt = 0;
  for (let f = 0; f < 240; f++) {
    const cy0 = y - P.h / 2;
    const inW = (py) => wd.waters.some((w) => x >= w.x && x <= w.x + w.w && py >= w.y && py <= w.y + w.h);
    const wet = inW(cy0);
    const surface = wet && !inW(y - P.h + 6);
    const vmax = wet ? P.max * P.wSpeed : P.max;
    const since = wall && !clings ? f - leapt : -1;
    const dir = wall ? (prog.back >= 0 && since >= prog.back ? wall : -wall) : f < prog.switchAt ? prog.dir : prog.dir2;
    const jumpHeld = f < prog.hold;
    const jumpPressed = (f === 0 && prog.hold > 0) || f === prog.djAt;
    // horizontal
    const target = dir * vmax;
    if (!(flying && !ground && (dir === 0 || dir === Math.sign(vx)))) {
      if (dir === 0) {
        const d = (ground ? P.gDec : P.aDec) * DT;
        vx = Math.abs(vx) <= d ? 0 : vx - Math.sign(vx) * d;
      } else {
        const turning = Math.sign(vx) !== 0 && Math.sign(vx) !== dir;
        const acc = (ground ? P.gAcc : P.aAcc) + (turning ? (ground ? P.gDec : P.aDec) : 0);
        const nx = vx + dir * acc * DT;
        vx = Math.abs(vx) > vmax && Math.sign(vx) === dir ? vx : dir > 0 ? Math.min(nx, target) : Math.max(nx, target);
      }
    }
    // pulo
    if (ground) coyote = P.coyote; else coyote -= DT * 1000;
    if (drop > 0) drop--;
    if (jumpPressed && f === 0 && coyote > 0 && !prog.drop) { vy = -P.jump; jumping = true; coyote = 0; }
    // braçada: na água, pulo repetido a cada prog.swim quadros (não gasta o pulo duplo)
    // (na superfície o jogador aperta na hora certa: salta assim que a cabeça sai)
    else if (wet && prog.swim && f < prog.swimUntil && (surface ? f - lastStroke >= 4 : f % prog.swim === 0)) { vy = surface ? -P.jump : -P.swim; jumping = false; airJumps = wd.dj ? 1 : 0; lastStroke = f; }
    else if (((jumpPressed && f > 0) || (since >= 0 && since === prog.again)) && coyote <= 0 && airJumps > 0) { airJumps--; vy = -P.jump * P.dj; jumping = true; }
    if (jumping && !(jumpHeld || (prog.djAt >= 0 && f >= prog.djAt && f < prog.djAt + 40)) && vy < 0) { vy *= P.cut; jumping = false; }
    vy += G * (wet ? P.wGrav : 1) * DT;
    if (vy > (wet ? P.wFall : P.fall)) vy = wet ? P.wFall : P.fall;
    // move x
    const nx = x + vx * DT;
    {
      const top = y - P.h, bot = y;
      const l = nx - P.w / 2, r = nx + P.w / 2;
      let blocked = false;
      for (let cy = Math.floor(top / T); cy <= Math.floor((bot - 0.01) / T); cy++) {
        const cxs = vx > 0 ? Math.floor((r - 0.01) / T) : Math.floor(l / T);
        if (cell(wd, cxs, cy) === 1) blocked = true;
      }
      if (blocked) {
        x = vx > 0 ? Math.floor((r - 0.01) / T) * T - P.w / 2 - 0.001 : (Math.floor(l / T) + 1) * T + P.w / 2 + 0.001;
        const side = Math.sign(vx);
        vx = 0;
        // No ar, contra a parede: se prende e salta para longe dela (o pulo duplo volta)
        if (clings && f > 6 && !wet && cell(wd, Math.floor((x + side * (P.w / 2 + 4)) / T), Math.floor((y - P.h / 2 - 12) / T)) === 1) {
          clings--;
          [wall, leapt, vx, vy] = [side, f, -side * LEAP_X, -LEAP_Y * JUMP_SCALE];
          [flying, jumping, airJumps] = [true, false, wd.dj ? 1 : 0];
        }
      } else x = nx;
    }
    // move y
    const ny = y + vy * DT;
    ground = false;
    {
      const l = x - P.w / 2, r = x + P.w / 2;
      const c0 = Math.floor(l / T), c1 = Math.floor((r - 0.01) / T);
      if (vy >= 0) {
        let land = null;
        for (let cy = Math.floor(y / T); cy <= Math.floor(ny / T); cy++) {
          const ty = cy * T;
          if (ty < y - 0.01 || ty > ny) continue;
          for (let cx = c0; cx <= c1; cx++) {
            const c = cell(wd, cx, cy);
            if (c === 1 || (c === 2 && drop === 0)) land = ty;
          }
          if (land !== null) break;
        }
        if (land !== null) { y = land; vy = 0; ground = true; flying = false; airJumps = wd.dj ? 1 : 0; }
        else y = ny;
      } else {
        const topN = ny - P.h;
        let hit = null;
        for (let cy = Math.floor((y - P.h) / T); cy >= Math.floor(topN / T); cy--) {
          for (let cx = c0; cx <= c1; cx++) if (cell(wd, cx, cy) === 1) hit = (cy + 1) * T;
          if (hit !== null) break;
        }
        if (hit !== null) { y = hit + P.h; vy = 0; } else y = ny;
      }
    }
    // células tocadas
    const l = x - P.w / 2, r = x + P.w / 2, top = y - P.h;
    for (let cy = Math.floor(top / T); cy <= Math.floor((y - 0.01) / T); cy++)
      for (let cx = Math.floor(l / T); cx <= Math.floor((r - 0.01) / T); cx++) cells.add(cy * 10000 + cx);
    if (y > wd.H * T - 2) return { land: null, cells, dead: true, void: true };
    for (const h of wd.hazards) if (overlap(h, l, top, r, y)) return { land: null, cells, dead: true };
    for (const p of wd.pads)
      if (overlap(p, l, top, r, y) && (f > 0 || !prog.onPad)) {
        vy = p.vy; if (p.vx) vx = p.vx; flying = p.vx !== 0; jumping = false; coyote = 0; airJumps = wd.dj ? 1 : 0; ground = false;
        y -= 1;
      }
    if (!ground) left = true;
    if (ground && left) return { land: [x, y], cells, dead: false };
    if (ground && f > 5 && prog.hold === 0 && prog.djAt < 0 && !left) return { land: [x, y], cells, dead: false };
  }
  return { land: ground ? [x, y] : null, cells, dead: false };
}

const PROGS = [];
for (const dir of [-1, 0, 1])
  for (const hold of [0, 4, 9, 14, 60])
    for (const switchAt of [0, 6, 14, 24, 36, 999])
      for (const dir2 of [-1, 0, 1]) {
        if (switchAt === 999 && dir2 !== 0) continue;
        for (const djAt of [-1, 12, 22, 32, 45]) {
          if (switchAt === 0 && dir !== 0) continue;
          PROGS.push({ dir: switchAt === 0 ? dir2 : dir, dir2: switchAt === 999 ? dir : dir2, switchAt, hold, djAt });
        }
      }
// Nado: braçadas a cada `swim` quadros até `swimUntil`, para um lado e depois para outro
const SWIM_PROGS = [];
for (const dir of [-1, 0, 1])
  for (const swim of [9, 15])
    for (const swimUntil of [12, 30, 60, 120, 240])
      for (const [switchAt, dir2] of [[999, dir], [30, 0], [30, -dir], [60, 0], [100, 0], [160, 0]]) {
        if (dir === 0 && switchAt !== 999 && dir2 === 0) continue;
        SWIM_PROGS.push({ dir, dir2: switchAt === 999 ? dir : dir2, switchAt, hold: 0, djAt: -1, swim, swimUntil });
      }
// Garra: pula para um lado e salta de parede em parede; do último salto segue reto ou volta depois de `back` quadros, com ou
// sem o pulo duplo, `again` quadros depois
const CLING_PROGS = [];
for (const dir of [-1, 1])
  for (const clings of [1, 2, 3])
    for (const back of [-1, 8, 20])
      for (const again of [-1, 20]) CLING_PROGS.push({ dir, dir2: dir, switchAt: 999, hold: 60, djAt: -1, clings, back, again });
const DROP_PROGS = [-1, 0, 1].map((d) => ({ dir: d, dir2: d, switchAt: 999, hold: 0, djAt: -1, drop: true }));
const DROP_PROGS_DJ = [-1, 0, 1].flatMap((d) => [20, 35].map((dj) => ({ dir: d, dir2: d, switchAt: 999, hold: 0, djAt: dj, drop: true })));

const q8 = (v) => Math.round(v / 8) * 8;
const nodeKey = (x, y) => `${q8(x)},${Math.round(y)}`;

/** Explora a partir dos spawns; devolve nós, células tocadas e arestas */
function explore(map, wd, starts) {
  const nodes = new Map(); const voids = new Set();
  const cellsAll = new Set();
  const queue = [];
  const add = (x, y, from) => {
    const k = nodeKey(x, y);
    if (!nodes.has(k)) { nodes.set(k, { x: q8(x), y: Math.round(y), out: new Set() }); queue.push(k); }
    if (from) nodes.get(from).out.add(k);
  };
  for (const [x, y] of starts) {
    // cai até o chão
    const r = sim(wd, x, y - 1, { dir: 0, dir2: 0, switchAt: 999, hold: 0, djAt: -1 });
    for (const c of r.cells) cellsAll.add(c);
    if (r.land) add(r.land[0], r.land[1]);
  }
  while (queue.length) {
    const k = queue.shift();
    const n = nodes.get(k);
    const onPad = wd.pads.some((p) => overlap(p, n.x - 7, n.y - 44, n.x + 7, n.y));
    const onBeam = [Math.floor((n.x - 7) / T), Math.floor((n.x + 6.99) / T)].some((cx) => cell(wd, cx, n.y / T) === 2);
    // andar: vizinhos ±8 px
    for (const dx of [-8, 8]) {
      const r = sim(wd, n.x, n.y, { dir: Math.sign(dx), dir2: 0, switchAt: 3, hold: 0, djAt: -1, onPad });
      for (const c of r.cells) cellsAll.add(c);
      if (r.land) add(r.land[0], r.land[1], k);
    }
    if (onPad) {
      for (const d of [-1, 0, 1]) for (const dj of [-1, 15, 30, 45]) {
        const r = sim(wd, n.x, n.y, { dir: d, dir2: d, switchAt: 999, hold: 0, djAt: dj });
        for (const c of r.cells) cellsAll.add(c);
        if (r.land) add(r.land[0], r.land[1], k);
      }
      continue;
    }
    const wet = wd.waters.some((w) => n.x >= w.x && n.x <= w.x + w.w && n.y - P.h / 2 >= w.y && n.y - P.h / 2 <= w.y + w.h);
    const progs = [...PROGS, ...(onBeam ? (wd.dj ? [...DROP_PROGS, ...DROP_PROGS_DJ] : DROP_PROGS) : []), ...(wet ? SWIM_PROGS : []), ...(wd.claw ? CLING_PROGS : [])];
    for (const p of progs) {
      if (!wd.dj && p.djAt >= 0) continue;
      const r = sim(wd, n.x, n.y, p);
      if (r.void) voids.add(`${Math.floor(n.x / T)},${n.y / T - 1}`);
      for (const c of r.cells) cellsAll.add(c);
      if (r.land) add(r.land[0], r.land[1], k);
    }
  }
  return { nodes, cellsAll, voids };
}

/** Células (x,linha) dos nós de onde não se chega a nenhum nó-meta pelas arestas */
function stuckIn(res, isGoal) {
  const rev = new Map();
  const good = new Set();
  for (const [k, n] of res.nodes) {
    for (const o of n.out) { if (!rev.has(o)) rev.set(o, []); rev.get(o).push(k); }
    if (isGoal(n)) good.add(k);
  }
  if (!good.size) return [];
  const q = [...good];
  while (q.length) { const k = q.pop(); for (const p of rev.get(k) ?? []) if (!good.has(p)) { good.add(p); q.push(p); } }
  return [...new Set([...res.nodes.entries()].filter(([k]) => !good.has(k)).map(([, n]) => `${Math.floor(n.x / T)},${n.y / T - 1}`))];
}

const objCell = (o) => Math.floor((o.y - 1) / T) * 10000 + Math.floor(o.x / T);
const areaHit = (a, cells) => {
  for (let cy = Math.floor(a.y / T); cy < Math.ceil((a.y + a.h) / T); cy++)
    for (let cx = Math.floor(a.x / T); cx < Math.ceil((a.x + a.w) / T); cx++) if (cells.has(cy * 10000 + cx)) return true;
  return false;
};

/** Linha de tiro livre (grades e vigas deixam passar); `into` = área do próprio alvo, encravado na parede */
function los(wd, x0, y0, x1, y1, into = null) {
  const d = Math.hypot(x1 - x0, y1 - y0);
  if (d > wd.reach) return false;
  const n = Math.ceil(d / 8);
  for (let i = 1; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
    const cx = Math.floor(x / T), cy = Math.floor(y / T);
    const t = wd.rawGround[cy * wd.W + cx];
    if (wd.grid[cy * wd.W + cx] === 1 && t !== GRATE && !(into && overlap(into, x, y, x, y))) return false;
  }
  return true;
}
/** Dali se acerta a carga desta parede? Com qualquer arma: a pistola não acaba, as granadas sim */
const hitsCharge = (wd, n, { charge }) => los(wd, n.x, n.y - 32, charge.x + charge.w / 2, charge.y + charge.h / 2, charge);

function check(map, carry) {
  const st = { open: new Set(), broken: new Set(), dj: carry.dj, dash: !!carry.dash, keys: new Set(), weapons: new Set(carry.weapons) };
  // portões de chefe: entrada aberta antes da luta; saída abre quando o chefe cai (alcançar a arena)
  const gates = map.objs.filter((o) => o.type === 'gate');
  for (const g of gates) if (g.boss === 'entry') st.open.add(g.id);
  const starts = map.objs.filter((o) => o.type === 'spawn' && (o.name === 'start' || !map.objs.some((s) => s.name === 'start'))).map((o) => [o.x, o.y]);
  let res;
  const log = [];
  const stuckSeen = new Map();
  for (let iter = 0; iter < 20; iter++) {
    const wd = world(map, st);
    wd.rawGround = map.ground;
    const act2 = ACT2.includes(map.key);
    wd.reach = act2 ? (st.weapons.has('claw') ? CLAW_REACH : 0) : st.weapons.size ? SHOT_REACH : 0;
    res = explore(map, wd, starts);
    const cells = res.cellsAll;
    // presos nesta etapa: nós de onde não se chega nem à saída nem a algo que faça a progressão andar
    {
      const near = (n, o) => Math.abs(n.x - o.x) < 28 && n.y >= o.y - 8 && n.y - 44 <= o.y + 8;
      const gatesShut = gates.filter((g) => !st.open.has(g.id));
      const goals = map.objs.filter((o) =>
        (o.type === 'key' && !st.keys.has(o.color)) || (o.type === 'weapon' && !st.weapons.has(o.id)) ||
        (o.type === 'powerup' && o.id === 'doubleJump' && !st.dj) || (o.type === 'powerup' && o.id === 'dash' && !st.dash) ||
        ((o.type === 'lever' || o.type === 'rune') && (gatesShut.some((g) => g.id === o.target) || map.objs.some((w) => w.type === 'water' && w.id === o.target && !st.open.has(w.id)))));
      const charged = map.walls.filter((w) => w.charge && !st.broken.has(w.cells[0]));
      const arena = gatesShut.some((g) => g.boss === 'exit') && map.objs.find((o) => o.type === 'bossArena' || o.type === 'boss');
      const exitsHere = map.objs.filter((o) => o.type === 'exit');
      // em cima de espinhos: morre aos poucos (não fica preso)
      const onSpikes = (n) => [n.x - 6, n.x, n.x + 6].some((x) => map.ground[(n.y / T - 1) * map.W + Math.floor(x / T)] === SPIKES);
      const isGoal = (n) => onSpikes(n) || goals.some((o) => near(n, o) || (o.type === 'rune' && los(wd, n.x, n.y - 32, o.x, o.y - 16))) ||
        charged.some((w) => hitsCharge(wd, n, w)) ||
        (arena && overlap(arena, n.x - 7, n.y - 44, n.x + 7, n.y)) ||
        exitsHere.some((e) => overlap(e, n.x - 7, n.y - 44, n.x + 7, n.y + 1) || (Math.abs(n.x - (e.x + e.w / 2)) < e.w / 2 + 40 && n.y > e.y && n.y <= e.y + e.h + 4));
      for (const c of stuckIn(res, isGoal)) if (!stuckSeen.has(c)) stuckSeen.set(c, log.length ? log[log.length - 1] : 'início');
    }
    let changed = false;
    for (const o of map.objs) {
      if (o.type === 'key' && cells.has(objCell(o)) && !st.keys.has(o.color)) { st.keys.add(o.color); changed = true; log.push(`chave ${o.color}`); }
      if (o.type === 'weapon' && cells.has(objCell(o)) && !st.weapons.has(o.id)) { st.weapons.add(o.id); changed = true; log.push(`arma ${o.id}`); }
      if (o.type === 'powerup' && o.id === 'doubleJump' && cells.has(objCell(o)) && !st.dj) { st.dj = true; changed = true; log.push('pulo duplo'); }
      if (o.type === 'powerup' && o.id === 'dash' && cells.has(objCell(o)) && !st.dash) { st.dash = true; changed = true; log.push('investida'); }
    }
    // comportas: alavanca/runa alcançada muda o nível da água
    for (const w of map.objs.filter((o) => o.type === 'water' && o.id && !o.rise)) {
      if (st.open.has(w.id)) continue;
      let open = false;
      for (const o of map.objs.filter((o) => (o.type === 'lever' || o.type === 'rune') && o.target === w.id)) {
        if (o.type === 'lever' && cells.has(objCell(o))) open = true;
        for (const n of res.nodes.values()) if (los(wd, n.x, n.y - 32, o.x, o.y - 16)) { open = true; break; }
      }
      if (open) { st.open.add(w.id); changed = true; log.push(`comporta ${w.id}`); }
    }
    for (const g of gates) {
      if (st.open.has(g.id)) continue;
      let open = false;
      if (g.key && st.keys.has(g.key)) open = true;
      for (const o of map.objs.filter((o) => (o.type === 'lever' || o.type === 'rune') && o.target === g.id)) {
        if (o.type === 'lever' && cells.has(objCell(o))) open = true;
        for (const n of res.nodes.values()) if (los(wd, n.x, n.y - 32, o.x, o.y - 16)) { open = true; break; }
      }
      if (g.boss === 'exit') {
        const arena = map.objs.find((o) => o.type === 'bossArena' || o.type === 'boss');
        if (!arena || areaHit(arena, cells)) open = true;
      }
      if (open) { st.open.add(g.id); changed = true; log.push(`portão ${g.id}`); }
    }
    for (const wall of map.walls.filter((w) => !st.broken.has(w.cells[0]))) {
      if (!(wall.charge ? [...res.nodes.values()].some((n) => hitsCharge(wd, n, wall)) : BREAKERS.some((w) => st.weapons.has(w)))) continue;
      wall.cells.forEach((i) => st.broken.add(i));
      changed = true;
      log.push(`parede rachada ${wall.at}`);
    }
    if (!changed) break;
  }
  // relatório
  const cells = res.cellsAll;
  const out = [];
  const exits = map.objs.filter((o) => o.type === 'exit');
  // No Ato 1 quem quebra parede gasta munição; no 2, o Malho não gasta nada
  if (!ACT2.includes(map.key)) for (const w of map.walls) if (!w.charge) out.push(`parede rachada sem carga de pólvora em ${w.at}: quem gasta as granadas fica preso`);
  for (const e of exits) if (!areaHit(e, cells)) out.push(`SAÍDA inalcançável (→ ${e.to}) em ${e.x / T},${e.y / T}`);
  for (const o of map.objs) {
    const at = `${Math.floor(o.x / T)},${Math.floor((o.y - 1) / T)}`;
    if (['key', 'weapon', 'powerup', 'item', 'save'].includes(o.type) && !cells.has(objCell(o))) out.push(`${o.type} ${o.id ?? o.color ?? o.name} inalcançável em ${at}`);
    if (o.type === 'secret' && !areaHit(o, cells)) out.push(`segredo inalcançável em ${at}`);
    if (o.type === 'gate' && !st.open.has(o.id)) out.push(`portão ${o.id} nunca abre (${at})`);
  }
  // presos em qualquer etapa da progressão
  if (exits.length && stuckSeen.size) {
    const byStage = new Map();
    for (const [c, stage] of stuckSeen) { if (!byStage.has(stage)) byStage.set(stage, []); byStage.get(stage).push(c); }
    for (const [stage, cs] of byStage) out.push(`PRESO (sem saída nem progresso; etapa: depois de ${stage}) em ${cs.length} células: ${cs.slice(0, 14).join(' ')}`);
  }
  if (res.voids.size) out.push(`CAI PARA FORA DO MAPA saindo de: ${[...res.voids].slice(0, 10).join(' ')}`);
  return { out, st, log, nodes: res.nodes.size };
}

/** O que o jogador já tem ao chegar a uma fase: tudo o que as anteriores dão (cada ato começa de mãos vazias; as habilidades ficam) */
function earned(key) {
  if (!CAMPAIGN.includes(key)) return { dj: true, dash: false, weapons: ['pistol', 'mg', 'grenade', 'rocket'] };
  const gear = { dj: false, dash: false, weapons: [] };
  for (const room of CAMPAIGN.slice(0, CAMPAIGN.indexOf(key) + 1)) {
    if (room === ACT2[0]) gear.weapons = [];
    if (room === key) break;
    for (const { type, id } of load(room).objs) {
      if (type === 'weapon' && !gear.weapons.includes(id)) gear.weapons.push(id);
      if (type === 'powerup' && id === 'doubleJump') gear.dj = true;
      if (type === 'powerup' && id === 'dash') gear.dash = true;
    }
  }
  return gear;
}

/** Verifica um mapa e devolve quantos problemas achou */
function report(key) {
  const map = load(key);
  const c = earned(key);
  const t0 = Date.now();
  const r = check(map, c);
  console.log(`\n== ${key} (${r.nodes} nós, ${Date.now() - t0} ms; pulo duplo ${c.dj ? "sim" : "não"}${c.dash ? ", investida" : ""}, armas ${[...c.weapons].join('/')})`);
  console.log('  progressão:', r.log.join(' → ') || '-');
  for (const l of r.out) console.log('  ! ' + l);
  if (!r.out.length) console.log('  ok');
  return r.out.length;
}

/** Um processo por mapa, deixando dois núcleos livres; a saída sai na ordem da lista. Devolve se houve problema */
async function reportAll(keys) {
  const flags = args.filter((a) => a.startsWith('--'));
  const run = (key) => new Promise((done) => execFile(process.execPath, [fileURLToPath(import.meta.url), key, ...flags], (error, out, err) => done({ error, text: out + err })));
  const jobs = keys.map((key) => ({ key }));
  for (const job of jobs) job.result = new Promise((done) => (job.finish = done));
  const queue = [...jobs];
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) job.finish(await run(job.key));
  };
  for (let i = 0; i < Math.max(1, availableParallelism() - 2); i++) worker();
  let failed = false;
  for (const { result } of jobs) {
    const { error, text } = await result;
    process.stdout.write(text);
    failed ||= Boolean(error);
  }
  return failed;
}

const keys = ONLY.length ? ONLY : [...CAMPAIGN, ...ARENAS];
if (keys.length > 1) {
  if (await reportAll(keys)) process.exitCode = 1;
} else {
  if (JUMP_SCALE !== 1) console.log(`pulo a ${Math.round(JUMP_SCALE * 100)}% do real`);
  const problems = report(keys[0]);
  if (problems) {
    console.log(`\n${problems} problema(s)`);
    process.exitCode = 1;
  }
}
