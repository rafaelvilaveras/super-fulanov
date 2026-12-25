// DSL dos mapas: descreve um mapa por comandos (em tiles) e grava o JSON do Tiled.
// Coordenadas: x/y em tiles; pontos (spawn, inimigo, item...) ficam no centro da célula com os pés no fundo.
import { mkdirSync, writeFileSync } from 'node:fs';
import { GID, T, TILESET_JSON } from '../art/tileset.mjs';

const OUT = new URL('../../public/assets/maps/', import.meta.url);

// Células do chão
const EMPTY = ' ';
const SOLID = '#';
const BEAM = '=';
const GRATE = '|';
const CRACKED = 'x';
const SPIKES = '^';
const BLOCKS = new Set([SOLID, CRACKED]); // fecham a célula (sem fundo atrás)
const STANDABLE = new Set([SOLID, CRACKED, BEAM, GRATE]);
/** Pulo simples: ~114 px = 3,5 tiles. Viga mais alta que isso só com pulo duplo ou jump pad. */
const MAX_RISE = 3;
/**
 * Regra do usuário: o save é um lugar seguro. Nenhum inimigo nasce a menos de SAFE.any tiles dele, nem à vista dele (sem
 * parede no meio) a menos de SAFE.seen. No jogo, src/systems/Sanctuary.ts não deixa que cheguem perto.
 */
const SAFE = { any: 8, seen: 14 };

const hash = (x, y, s) => {
  let n = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const str = (name, value) => ({ name, type: 'string', value: String(value) });
const num = (name, value) => ({ name, type: 'float', value });

/**
 * Cria um mapa w×h. `carved: true` começa tudo sólido (cavar com carve/room);
 * senão começa vazio com borda sólida. `doubleJump: true` = mapa jogado sempre com pulo duplo (PvP, treino):
 * as vigas podem subir até 6 tiles e ficar até 5 colunas de lado.
 */
export function createMap(key, w, h, { carved = false, doubleJump = false } = {}) {
  const grid = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => (carved || x === 0 || y === 0 || x === w - 1 || y === h - 1 ? SOLID : EMPTY)),
  );
  const decor = Array.from({ length: h }, () => Array(w).fill(0));
  const alcoves = new Set();
  const objects = [];
  const checks = [];
  let shafts = 0;
  /** Vigas que podem ficar fora do pulo simples (pulo duplo, jump pad), por "x,y" */
  const highOk = new Set();
  /** Células dos portões: ficam vazias no mapa (quem bloqueia é o portão, que some ao abrir) */
  const gateCells = [];
  /** Água no nível mais alto que alcança [x, y, w, h] (tiles): para o alcance das vigas */
  const waterRects = [];
  /** Segredos sem o pacote de munição (quando ainda não há munição para dar) */
  const bareSecrets = new Set();

  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const fill = (x, y, cw, ch, v) => {
    for (let j = y; j < y + ch; j++) for (let i = x; i < x + cw; i++) if (inside(i, j)) grid[j][i] = v;
  };
  const at = (x, y) => (inside(x, y) ? grid[y][x] : SOLID);
  const px = (x) => x * T + T / 2;
  const feet = (y) => (y + 1) * T;
  const point = (type, name, x, y, properties = []) => objects.push({ type, name, point: true, x: px(x), y: feet(y), width: 0, height: 0, properties, cell: [x, y] });
  const rect = (type, name, x, y, cw, ch, properties = []) =>
    objects.push({ type, name, x: x * T, y: y * T, width: cw * T, height: ch * T, properties, cell: [x, y, cw, ch] });
  /** O ponto precisa estar livre e (se `floor`) apoiado em algo */
  const needs = (what, x, y, floor = true) =>
    checks.push(() => {
      if (BLOCKS.has(at(x, y))) throw new Error(`${key}: ${what} em (${x}, ${y}) está dentro da parede`);
      if (floor && !STANDABLE.has(at(x, y + 1))) throw new Error(`${key}: ${what} em (${x}, ${y}) está flutuando`);
    });

  /**
   * Toda viga precisa de um chão (ou outra viga) a no máximo MAX_RISE tiles abaixo, na própria largura
   * ou até 3 colunas ao lado; senão fica fora do pulo simples. Vigas com `high` (pulo duplo/jump pad) passam.
   */
  const reachCheck = () => {
    const bad = [];
    for (let y = 1; y < h - 1; y++)
      for (let x = 0; x < w; x++) {
        if (grid[y][x] !== BEAM || grid[y][x - 1] === BEAM) continue;
        let x1 = x;
        while (grid[y][x1 + 1] === BEAM) x1++;
        if (highOk.has(`${x},${y}`)) continue;
        // Viga sobre a água (em qualquer nível que ela chegue), até 2 tiles acima: sobe-se saltando da superfície
        if (waterRects.some(([wx, wy, ww, wh]) => x1 >= wx && x <= wx + ww - 1 && y + 2 >= wy && y < wy + wh)) continue;
        let best = Infinity;
        const side = doubleJump ? 5 : 3;
        for (let i = x - side; i <= x1 + side; i++) {
          const beside = i < x || i > x1;
          for (let j = beside ? y - 2 : y + 1; j < h; j++) {
            if (j === y && !beside) continue;
            if (beside && j <= y && at(i, j) === BEAM) continue; // viga vizinha na mesma altura ou acima não ajuda
            if (STANDABLE.has(at(i, j)) && !BLOCKS.has(at(i, j - 1))) {
              best = Math.min(best, j - y);
              break;
            }
          }
        }
        if (best > (doubleJump ? 6 : MAX_RISE)) bad.push(`(${x}..${x1}, ${y}) sobe ${best}`);
      }
    if (bad.length) throw new Error(`${key}: vigas fora do alcance do pulo (abaixar ou marcar { high: true }): ${bad.join('; ')}`);
  };

  /** Nenhuma parede entre duas células (grade e viga deixam ver) */
  const sees = ([ax, ay], [bx, by]) => {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 4);
    for (let i = 0; i <= n; i++) if (BLOCKS.has(at(Math.floor(ax + 0.5 + ((bx - ax) * i) / n), Math.floor(ay + ((by - ay) * i) / n)))) return false;
    return true;
  };
  /** Inimigos (os alvos do treino não contam) perto demais de onde se salva: as estações e o começo da fase */
  const safeCheck = () => {
    const bad = [];
    for (const save of objects.filter((o) => o.type === 'save' || (o.type === 'spawn' && o.name === 'start')))
      for (const foe of objects.filter((o) => o.type === 'enemy' && !o.name.startsWith('dummy'))) {
        const d = Math.hypot(foe.cell[0] - save.cell[0], foe.cell[1] - save.cell[1]);
        if (d < SAFE.any || (d < SAFE.seen && sees(save.cell, foe.cell))) bad.push(`${foe.name} (${foe.cell}) a ${d.toFixed(0)} do save (${save.cell})`);
      }
    if (bad.length) throw new Error(`${key}: inimigo perto do save (mínimo ${SAFE.any} tiles; à vista, ${SAFE.seen}): ${bad.join('; ')}`);
  };

  const m = {
    key, w, h,
    // ---------- geometria ----------
    solid(x, y, cw, ch) { fill(x, y, cw, ch, SOLID); return m; },
    carve(x, y, cw, ch) { fill(x, y, cw, ch, EMPTY); return m; },
    /**
     * Caverna natural: perfil de pontos [coluna, teto, piso]. O teto vai de um ponto ao outro em degraus tortos (`rough` =
     * quanto varia); o piso é o do ponto até o ponto seguinte. O último ponto só diz onde acaba.
     */
    cavern(points, { rough = 1 } = {}) {
      points.slice(0, -1).forEach(([x0, t0, floor], k) => {
        const [x1, t1] = points[k + 1];
        for (let x = x0; x < x1; x++) {
          const top = Math.round(t0 + ((t1 - t0) * (x - x0)) / (x1 - x0) + (hash(x >> 1, k, 31) - 0.5) * 2 * rough);
          fill(x, Math.max(1, top), 1, floor - Math.max(1, top), EMPTY);
        }
      });
      return m;
    },
    /** Plataforma de viga: dá para subir por baixo */
    beam(x, y, cw, { high = false } = {}) {
      fill(x, y, cw, 1, BEAM);
      if (high) for (let i = x; i < x + cw; i++) highOk.add(`${i},${y}`);
      return m;
    },
    /** Grade fixa: bloqueia o corpo, deixa passar tiros */
    grate(x, y, ch = 3, cw = 1) { fill(x, y, cw, ch, GRATE); return m; },
    /** Parede rachada: quebra onde uma explosão a alcança (no Ato 1, precisa de uma carga: `charge`) */
    cracked(x, y, cw, ch) { fill(x, y, cw, ch, CRACKED); return m; },
    /**
     * Carga de pólvora encravada numa parede rachada, com o canto em (x, y): 2 x 2 blocos ou, em parede fina, 1. Um tiro de
     * qualquer arma nela derruba a parede inteira: assim ninguém fica preso sem granadas (o check:maps cobra).
     */
    charge(x, y, size = 2) {
      checks.push(() => {
        for (let j = y; j < y + size; j++) for (let i = x; i < x + size; i++) if (at(i, j) !== CRACKED) throw new Error(`${key}: carga em (${x}, ${y}) fora da parede rachada`);
      });
      rect('charge', 'charge', x, y, size, size);
      return m;
    },
    /** Espinhos apoiados no chão */
    spikes(x, y, cw) { fill(x, y, cw, 1, SPIKES); return m; },
    /** Escada de degraus alternados num poço (só um por mapa: a regra do fluxo horizontal) */
    shaft(x, cw, topRow, floorRow, step = 3) {
      if (++shafts > 1) throw new Error(`${key}: mais de um poço vertical`);
      let left = true;
      // floorRow = linha em que se fica de pé (o piso é a de baixo)
      for (let y = floorRow + 1 - step; y > topRow; y -= step) {
        fill(left ? x : x + cw - 3, y, 3, 1, BEAM);
        left = !left;
      }
      return m;
    },
    // ---------- decoração ----------
    chain(x, y, len = 3) { for (let j = 0; j < len; j++) decor[y + j][x] = GID.CHAIN; return m; },
    skull(x, y) { decor[y][x] = GID.SKULL; return m; },
    blood(x, y) { decor[y][x] = GID.BLOOD; return m; },
    alcove(x, y) { alcoves.add(`${x},${y}`); return m; },
    torch(x, y) { point('torch', 'torch', x, y); return m; },
    // ---------- objetos ----------
    spawn(name, x, y) { needs(`spawn ${name}`, x, y); point('spawn', name, x, y); return m; },
    enemy(kind, x, y, { air = false } = {}) { needs(`inimigo ${kind}`, x, y, !air); point('enemy', kind, x, y, [str('kind', kind)]); return m; },
    powerup(id, x, y) { needs(`power-up ${id}`, x, y, false); point('powerup', id, x, y, [str('id', id)]); return m; },
    /** Arma (campanha): dá a arma e munição */
    weapon(id, x, y) { needs(`arma ${id}`, x, y); point('weapon', id, x, y, [str('id', id)]); return m; },
    /** Item da arena (id em src/data/items.ts) */
    item(id, x, y) { needs(`item ${id}`, x, y); point('item', id, x, y, [str('id', id)]); return m; },
    /** Ponto de controle: salva, recupera a vida e é onde se volta ao morrer */
    checkpoint(x, y) {
      needs('checkpoint', x, y);
      const spawn = `cp-${x}-${y}`; // cada checkpoint tem o seu spawn (o save guarda qual)
      point('save', 'save-station', x, y, [str('spawn', spawn)]);
      point('spawn', spawn, x, y);
      return m;
    },
    /** Área secreta: entrar nela conta um segredo encontrado; ganha um pacote de munição (menos com `pack: false`) */
    secret(x, y, cw, ch, { pack = true } = {}) {
      rect('secret', 'secret', x, y, cw, ch);
      if (!pack) bareSecrets.add(`${x},${y}`);
      return m;
    },
    /**
     * Placa: um comando mostrado no lugar em que se precisa dele (src/systems/Signs.ts). `keys` = as teclas, escritas como em
     * src/ui/keycaps.ts; `deed` = o feito que a cumpre, em qualquer lugar da fase ou, com `here`, só depois de a placa aparecer.
     * Quem segue sem a cumprir a leva para o canto da tela; `more` = o resto da frase, que ali faz falta ("Puxar" + "quem está longe").
     */
    sign(keys, verb, x, y, deed, { here = false, more = '' } = {}) {
      point('sign', deed, x, y, [str('keys', keys), str('verb', verb), str('more', more), str('here', here ? 1 : '')]);
      return m;
    },
    /** Parede falsa: desenhada como parede, mas atravessável (entrada de segredo) */
    fakewall(x, y, cw, ch) { fill(x, y, cw, ch, SOLID); rect('fakewall', 'fakewall', x, y, cw, ch); return m; },
    // ---------- Ato 2 (Cidade afogada) ----------
    /** Parede de coral: bloco sólido que só a investida quebra (bloqueio de vai e volta do Ato 2) */
    coral(x, y, cw, ch) { fill(x, y, cw, ch, SOLID); rect('coral', 'coral', x, y, cw, ch); return m; },
    /**
     * Água: dentro dela a queda é lenta e dá para nadar (pulos seguidos); com a cabeça embaixo, gasta o fôlego.
     * `y` = superfície no começo; o fundo fica em y + ch. Com `id` e `to` (linha), a superfície vai para `to`:
     * por alavanca/runa com esse id (comporta: fica assim) ou, com `rise` (tiles/s), por gatilho (maré que sobe
     * atrás do jogador; volta ao começo quando ele morre).
     */
    water(x, y, cw, ch, { id = '', to = y, rise = 0 } = {}) {
      if (id && to === y) throw new Error(`${key}: água ${id} sem nível novo (to)`);
      waterRects.push([x, Math.min(y, to), cw, y + ch - Math.min(y, to)]);
      rect('water', id || 'water', x, y, cw, ch, id ? [str('id', id), num('to', to * T), num('rise', rise * T)] : []);
      return m;
    },
    /** Gatilho: entrar no retângulo aciona `target` (a maré com esse id começa a subir) */
    trigger(target, x, y, cw, ch) { rect('trigger', target, x, y, cw, ch, [str('target', target)]); return m; },
    /** Respiradouro: coluna de bolhas que enche o fôlego de quem passa nela */
    vent(x, y) { needs('respiradouro', x, y); point('vent', 'vent', x, y); return m; },
    /**
     * Corrente forte (px/s): empurra o jogador; só a investida atravessa contra ela. Com `until` (id de uma água), ela é
     * comprida demais até para a investida e para quando a comporta dessa água abre.
     */
    current(x, y, cw, ch, { vx = 0, vy = 0, until = '' } = {}) {
      rect('current', 'current', x, y, cw, ch, [num('vx', vx), num('vy', vy), ...(until ? [str('until', until)] : [])]);
      return m;
    },
    /** Chave: abre portões que pedem esta cor */
    key(color, x, y) { needs(`chave ${color}`, x, y, false); point('key', color, x, y, [str('color', color)]); return m; },
    /**
     * Portão (grade de ferro que sobe): abre com a chave `key`, ou por alavanca/runa com o mesmo id.
     * `boss`: 'entry' (aberto; fecha quando a luta começa) ou 'exit' (abre quando o chefe morre).
     */
    gate(id, x, y, ch = 3, { key: k, boss } = {}) {
      gateCells.push([x, y, ch]);
      rect('gate', id, x, y, 1, ch, [str('id', id), ...(k ? [str('key', k)] : []), ...(boss ? [str('boss', boss)] : [])]);
      return m;
    },
    /** Arena do chefe: entrar no retângulo começa a luta (fecha os portões 'entry') */
    bossArena(x, y, cw, ch) { rect('boss', 'boss', x, y, cw, ch); return m; },
    /** Alavanca: abre o portão `target` ao encostar ou atirar */
    lever(target, x, y) { needs(`alavanca ${target}`, x, y); point('lever', target, x, y, [str('target', target)]); return m; },
    /** Olho rúnico: abre o portão `target` quando leva tiro */
    rune(target, x, y) { needs(`runa ${target}`, x, y, false); point('rune', target, x, y, [str('target', target)]); return m; },
    /** Plataforma de salto: lança com (vx, vy) em px/s (vy negativo = para cima) */
    jumppad(x, y, cw = 1, { vx = 0, vy = -1100 } = {}) {
      checks.push(() => {
        for (let i = x; i < x + cw; i++) if (!STANDABLE.has(at(i, y + 1))) throw new Error(`${key}: jump pad em (${i}, ${y}) sem chão`);
      });
      rect('jumppad', 'jumppad', x, y, cw, 1, [num('vx', vx), num('vy', vy)]);
      return m;
    },
    /** Perigo: 'pit' (abismo, morte), 'lava' (morte) */
    hazard(kind, x, y, cw, ch) { rect('hazard', kind, x, y, cw, ch, [str('kind', kind)]); return m; },
    /** Fim da fase: `to` = próxima fase (vazio = fim do jogo) */
    exit(x, y, cw = 1, ch = 3, { to = '' } = {}) { rect('exit', 'exit', x, y, cw, ch, [str('to', to)]); return m; },

    /** Confere tudo e devolve o JSON do Tiled (sem gravar: prévias e comparações) */
    build() {
      // Parede desenhada no lugar do portão (antes ou depois dele) seguraria o jogador com o portão aberto
      for (const [x, y, ch] of gateCells) fill(x, y, 1, ch, EMPTY);
      // Pacote de munição geral em toda sala secreta: no chão livre mais perto do prêmio (sem espaço, fica sem)
      for (const s of objects.filter((o) => o.type === 'secret')) {
        const [sx, sy, sw, sh] = s.cell;
        if (bareSecrets.has(`${sx},${sy}`)) continue;
        const inRect = (o) => o.point && o.cell[0] >= sx && o.cell[0] < sx + sw && o.cell[1] >= sy && o.cell[1] < sy + sh;
        if (objects.some((o) => inRect(o) && o.name === 'ammoPack')) continue; // build() chamado de novo
        const used = new Set(objects.filter((o) => o.point).map((o) => `${o.cell[0]},${o.cell[1]}`));
        const prize = objects.find((o) => inRect(o) && o.type === 'powerup');
        const spots = [];
        for (let y = sy; y < sy + sh; y++)
          for (let x = sx; x < sx + sw; x++)
            if (!STANDABLE.has(at(x, y)) && STANDABLE.has(at(x, y + 1)) && !used.has(`${x},${y}`)) spots.push([x, y]);
        if (!spots.length) continue;
        const d = ([x, y]) => (prize ? Math.abs(x - prize.cell[0]) + Math.abs(y - prize.cell[1]) : 0);
        spots.sort((a, b) => d(a) - d(b));
        const [x, y] = spots[0];
        point('item', 'ammoPack', x, y, [str('id', 'ammoPack')]);
      }
      checks.forEach((c) => c());
      const has = (type, fn) => objects.some((o) => o.type === type && fn(o));
      const prop = (o, name) => o.properties.find((p) => p.name === name)?.value;
      for (const g of objects.filter((o) => o.type === 'gate')) {
        const id = prop(g, 'id');
        const k = prop(g, 'key');
        if (k && !has('key', (o) => prop(o, 'color') === k)) throw new Error(`${key}: portão ${id} pede a chave ${k}, que não existe`);
        if (!k && !prop(g, 'boss') && !has('lever', (o) => prop(o, 'target') === id) && !has('rune', (o) => prop(o, 'target') === id))
          throw new Error(`${key}: portão ${id} não abre (sem chave, alavanca ou runa)`);
      }
      for (const o of objects.filter((o) => o.type === 'lever' || o.type === 'rune')) {
        const target = prop(o, 'target');
        if (!has('gate', (g) => prop(g, 'id') === target) && !has('water', (g) => prop(g, 'id') === target)) throw new Error(`${key}: ${o.type} aponta para ${target}, que não existe (portão ou água)`);
      }
      for (const o of objects.filter((o) => o.type === 'trigger')) {
        const target = prop(o, 'target');
        if (!has('water', (g) => prop(g, 'id') === target && prop(g, 'rise') > 0)) throw new Error(`${key}: gatilho aponta para a maré ${target}, que não existe`);
      }
      for (const o of objects.filter((o) => o.type === 'current' && prop(o, 'until')))
        if (!has('water', (g) => prop(g, 'id') === prop(o, 'until'))) throw new Error(`${key}: corrente espera a água ${prop(o, 'until')}, que não existe`);
      if (!objects.some((o) => o.type === 'spawn')) throw new Error(`${key}: sem spawn`);
      const bossGates = objects.some((o) => o.type === 'gate' && prop(o, 'boss'));
      const bossArena = objects.some((o) => o.type === 'boss');
      if (bossGates !== bossArena) throw new Error(`${key}: arena do chefe e portões do chefe precisam vir juntos`);

      reachCheck();
      safeCheck();
      // Viga com bloco logo embaixo: descer por ela (baixo + pulo) enfiaria o corpo na parede
      const buried = [];
      for (let y = 0; y < h - 1; y++)
        for (let x = 0; x < w; x++) if (grid[y][x] === BEAM && BLOCKS.has(at(x, y + 1))) buried.push(`(${x}, ${y})`);
      if (buried.length) throw new Error(`${key}: viga com parede logo embaixo (usar chão sólido): ${buried.join(' ')}`);

      const ground = [];
      const background = [];
      const decorLayer = [];
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const c = grid[y][x];
          const top = !BLOCKS.has(at(x, y - 1)) && y > 0;
          ground.push(
            c === SOLID ? (top ? GID.TOP : GID.SOLID) : c === CRACKED ? GID.CRACKED : c === BEAM ? GID.BEAM : c === GRATE ? GID.GRATE : c === SPIKES ? GID.SPIKES : 0,
          );
          background.push(c === SOLID ? 0 : alcoves.has(`${x},${y}`) ? GID.ALCOVE : hash(x, y, 7) < 0.12 ? GID.BG_CRACK : GID.BG);
          decorLayer.push(decor[y][x]);
        }

      const layer = (id, name, data) => ({ id, name, type: 'tilelayer', width: w, height: h, x: 0, y: 0, opacity: 1, visible: true, data });
      let nextId = 1;
      const json = {
        compressionlevel: -1, width: w, height: h, tilewidth: T, tileheight: T,
        infinite: false, orientation: 'orthogonal', renderorder: 'right-down',
        tiledversion: '1.11.2', type: 'map', version: '1.10', nextlayerid: 5,
        layers: [
          layer(1, 'background', background),
          layer(2, 'decor', decorLayer),
          layer(3, 'ground', ground),
          {
            id: 4, name: 'objects', type: 'objectgroup', draworder: 'topdown', opacity: 1, visible: true, x: 0, y: 0,
            objects: objects.map(({ cell: _cell, ...o }) => ({ id: nextId++, rotation: 0, visible: true, ...o })),
          },
        ],
        tilesets: [TILESET_JSON],
      };
      json.nextobjectid = nextId;
      return json;
    },

    /** Confere tudo e grava public/assets/maps/<key>.json */
    write() {
      const json = m.build();
      mkdirSync(OUT, { recursive: true });
      writeFileSync(new URL(`${key}.json`, OUT), JSON.stringify(json, null, 2));
      return key;
    },
  };
  return m;
}
