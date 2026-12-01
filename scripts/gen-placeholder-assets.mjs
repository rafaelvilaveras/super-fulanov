// Gera os assets provisórios: tileset PNG e as salas no formato JSON do Tiled.
// Uso: node scripts/gen-placeholder-assets.mjs
// Depois de gerados, os mapas podem ser abertos e editados normalmente no Tiled
// (atenção: rodar o script de novo sobrescreve as salas).
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';

const TILE = 16;
const ROOT = new URL('../public/assets/', import.meta.url);

// ---------- PNG mínimo (RGBA, sem dependências) ----------
function png(width, height, rgba) {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 6, 0, 0, 0], 8); // 8 bits, RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filtro "none"
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255, 255];

// Tileset: 1 = rocha, 2 = rocha com topo, 3 = parede de fundo, 4 = parede de fundo escura
const tileDrawers = [
  (x, y) => ((x + y * 3) % 7 === 0 ? 0x333c57 : 0x566c86),
  (x, y) => (y < 2 ? 0x94b0c2 : y < 3 ? 0x73839b : (x + y * 3) % 7 === 0 ? 0x333c57 : 0x566c86),
  (x, y) => (y % 8 === 7 || (x + (y >= 8 ? 8 : 0)) % 16 === 0 ? 0x1f2236 : 0x29324a),
  (x, y) => ((x * 5 + y * 3) % 11 === 0 ? 0x1f2236 : 0x232a3e),
];
const tsW = TILE * tileDrawers.length;
const tsPixels = Buffer.alloc(tsW * TILE * 4);
tileDrawers.forEach((draw, i) => {
  for (let y = 0; y < TILE; y++)
    for (let x = 0; x < TILE; x++) tsPixels.set(hex(draw(x, y)), (y * tsW + i * TILE + x) * 4);
});
mkdirSync(new URL('tiles/', ROOT), { recursive: true });
writeFileSync(new URL('tiles/tileset.png', ROOT), png(tsW, TILE, tsPixels));

// ---------- Salas ----------
// Coordenadas em tiles. Toda sala ganha parede em volta e 2 linhas de chão.
// solids: [x, y, w, h] blocos de rocha
// doors:  [x, y, w, h, salaDestino, spawnDestino] abertura na parede + gatilho de transição
// spawns: { nome: [x, y] } célula onde o jogador aparece (pés no fundo da célula)
// enemies: [x, y, tipo] célula onde o inimigo nasce (pés no fundo da célula)
// powerups: [x, y, id] item coletável (id em src/data/powerups.ts)
// saves: [x, y] estação de save; também cria o spawn "save" ali
// items: [x, y, id] item da arena (id em src/data/items.ts)
// carved: true → a sala começa toda em rocha e `open` ([x, y, w, h]) abre câmaras e passagens

/** Poço com degraus alternados (esquerda/direita) a cada 3 tiles, do chão (floorRow) até a borda de cima (topRow). */
function ladder(x, w, topRow, floorRow, size = 3) {
  const steps = [];
  let left = true;
  for (let y = floorRow - 3; y > topRow; y -= 3) {
    steps.push([left ? x : x + w - size, y, size, 1]);
    left = !left;
  }
  return steps;
}

// Arena PvP: 6 câmaras em anel (3 em cima, 3 embaixo) ligadas por passagens e por 3 poços
// com degraus (esquerda, centro, direita). Sem becos: de qualquer ponto dá para dar a volta.
const ARENA_01 = {
  w: 100, h: 60, carved: true,
  open: [
    [2, 2, 26, 16], [30, 2, 40, 16], [72, 2, 26, 16], // A, B, C (em cima)
    [2, 42, 26, 16], [30, 42, 40, 16], [72, 42, 26, 16], // F, E, D (embaixo)
    [28, 13, 2, 5], [70, 13, 2, 5], [28, 53, 2, 5], [70, 53, 2, 5], // passagens
    [4, 18, 8, 24], [46, 18, 8, 24], [88, 18, 8, 24], // poços
  ],
  solids: [
    ...ladder(4, 8, 18, 58), ...ladder(46, 8, 18, 58), ...ladder(88, 8, 18, 58),
    [14, 14, 6, 1], [21, 11, 5, 1], [13, 8, 6, 1], [4, 6, 5, 1], [22, 5, 4, 1], // A
    [32, 14, 6, 1], [62, 14, 6, 1], [39, 11, 6, 1], [55, 11, 6, 1], [44, 7, 12, 1], [33, 6, 5, 1], [62, 6, 5, 1], // B
    [74, 14, 6, 1], [81, 11, 5, 1], [74, 8, 5, 1], [89, 6, 6, 1], // C
    [15, 54, 6, 1], [21, 51, 5, 1], [14, 48, 6, 1], [21, 45, 5, 1], // F
    [33, 54, 6, 1], [61, 54, 6, 1], [38, 50, 6, 1], [56, 50, 6, 1], [32, 46, 5, 1], [63, 46, 5, 1], // E
    [74, 54, 6, 1], [80, 51, 5, 1], [74, 48, 5, 1], [81, 45, 5, 1], // D
  ],
  doors: [],
  spawns: {
    dm1: [24, 17], dm2: [6, 5], dm3: [32, 17], dm4: [67, 17], dm5: [74, 17],
    dm6: [96, 17], dm7: [96, 57], dm8: [44, 57], dm9: [26, 57],
  },
  // w-random: a arma é sorteada a cada vez que o item aparece (as mais fortes são mais raras)
  items: [
    [49, 6, 'mega'], [41, 10, 'quad'], [23, 4, 'haste'], [23, 44, 'regen'], [91, 5, 'invis'], [58, 49, 'shield'],
    [50, 57, 'armorHeavy'], [16, 13, 'armorVest'], [82, 50, 'armorVest'],
    [36, 17, 'armorShard'], [64, 17, 'armorShard'], [36, 57, 'armorShard'], [64, 57, 'armorShard'],
    [20, 17, 'health25'], [78, 17, 'health25'], [24, 57, 'health25'], [78, 57, 'health25'], [57, 10, 'health50'],
    [16, 47, 'health5'], [76, 47, 'health5'], [76, 7, 'health5'],
    [14, 17, 'w-random'], [15, 7, 'w-random'], [17, 53, 'w-random'], [83, 10, 'w-random'], [40, 49, 'w-random'],
    [64, 5, 'w-random'], [76, 53, 'w-random'], [35, 5, 'w-random'], [34, 45, 'w-random'],
    [76, 13, 'a-rocket'], [64, 13, 'a-rail'], [23, 10, 'a-shotgun'], [35, 53, 'a-lightning'],
    [83, 44, 'a-plasma'], [23, 50, 'a-grenade'], [34, 13, 'a-mg'], [65, 45, 'a-rocket'],
  ],
};

const ROOMS = {
  // Sala inicial: escalada de plataformas, saída à direita; a porta da esquerda fecha o circuito (room-06)
  'room-01': {
    w: 40, h: 22,
    solids: [
      [28, 3, 5, 1], [19, 5, 4, 1], [8, 7, 4, 1], [26, 7, 7, 1], [36, 8, 4, 1],
      [3, 10, 4, 1], [17, 10, 5, 1], [13, 13, 4, 1], [24, 15, 6, 1], [4, 17, 4, 1],
      [19, 18, 2, 1], [18, 19, 4, 1],
    ],
    doors: [
      [39, 17, 1, 3, 'room-02', 'A'],
      [0, 17, 1, 3, 'room-06', 'B'],
    ],
    spawns: { start: [2, 19], A: [37, 19], B: [2, 19] },
    enemies: [[12, 19, 'crawler'], [26, 14, 'crawler']],
    saves: [[5, 19]],
  },
  // Corredor horizontal com obstáculos
  'room-02': {
    w: 60, h: 12,
    solids: [
      [31, 4, 4, 1], [21, 6, 4, 1], [39, 6, 6, 1],
      [11, 8, 2, 1], [10, 9, 4, 1], [31, 9, 2, 1], [46, 8, 3, 2],
    ],
    doors: [
      [0, 7, 1, 3, 'room-01', 'A'],
      [59, 7, 1, 3, 'room-03', 'A'],
    ],
    spawns: { A: [2, 9], B: [57, 9] },
    enemies: [[25, 9, 'crawler'], [40, 9, 'crawler'], [41, 5, 'crawler']],
  },
  // Poço vertical: entra por baixo, sai pelo alto.
  // A porta alta da esquerda (room-05) fica 5 tiles acima da plataforma mais próxima: só com pulo duplo.
  'room-03': {
    w: 20, h: 36,
    solids: [
      [5, 31, 4, 1], [11, 28, 4, 1], [5, 25, 4, 1], [11, 22, 4, 1], [5, 19, 4, 1],
      [11, 16, 4, 1], [5, 13, 4, 1], [8, 10, 4, 1], [13, 7, 6, 1], [1, 5, 3, 1],
    ],
    doors: [
      [0, 31, 1, 3, 'room-02', 'B'],
      [19, 4, 1, 3, 'room-04', 'A'],
      [0, 2, 1, 3, 'room-05', 'A'],
    ],
    spawns: { A: [2, 33], B: [17, 6], C: [3, 4] },
    enemies: [[12, 21, 'crawler']],
  },
  // Sala do pulo duplo; a saída da direita segue o circuito (room-06)
  'room-04': {
    w: 30, h: 12,
    solids: [[20, 9, 4, 1], [12, 6, 3, 1]],
    doors: [
      [0, 7, 1, 3, 'room-03', 'B'],
      [29, 7, 1, 3, 'room-06', 'A'],
    ],
    spawns: { A: [2, 9], B: [27, 9] },
    powerups: [[21, 8, 'doubleJump']],
  },
  // Área secreta (só com pulo duplo): estação de save e tanque de vida
  'room-05': {
    w: 24, h: 12,
    solids: [[4, 6, 3, 1], [9, 3, 2, 1]],
    doors: [[23, 7, 1, 3, 'room-03', 'C']],
    spawns: { A: [21, 9] },
    powerups: [[5, 5, 'hpUp1']],
    saves: [[13, 9]],
  },
  // Descida que fecha o circuito: entra no alto (room-04) e sai embaixo, de volta à room-01.
  // Degraus de no máximo 3 tiles: dá para fazer o caminho nos dois sentidos sem pulo duplo.
  'room-06': {
    w: 30, h: 24,
    solids: [[1, 7, 6, 1], [9, 10, 4, 1], [15, 13, 4, 1], [9, 16, 4, 1], [16, 19, 4, 1]],
    doors: [
      [0, 4, 1, 3, 'room-04', 'B'],
      [29, 19, 1, 3, 'room-01', 'B'],
    ],
    spawns: { A: [2, 6], B: [27, 21] },
    enemies: [[16, 12, 'crawler'], [10, 21, 'crawler']],
  },
  'arena-01': ARENA_01,
  // Sala de treino: alvos parados (alguns com armadura 100), cobertura e plataformas para testar as armas
  training: {
    w: 60, h: 24,
    solids: [
      [6, 11, 6, 1], [8, 18, 6, 1], [20, 15, 6, 1], [28, 10, 8, 1], [30, 19, 2, 3],
      [34, 18, 6, 1], [44, 14, 6, 1],
    ],
    doors: [],
    spawns: { start: [3, 21] },
    enemies: [
      [14, 21, 'dummy'], [24, 21, 'dummy-armor'], [40, 21, 'dummy'], [52, 21, 'dummy'],
      [22, 14, 'dummy'], [46, 13, 'dummy-armor'], [31, 9, 'dummy'],
    ],
  },
};

const prop = (name, value) => ({ name, type: 'string', value });

function buildRoom(key, room) {
  const { w: W, h: H } = room;
  const grid = Array.from({ length: H }, (_, y) =>
    Array.from({ length: W }, (_, x) => x === 0 || x === W - 1 || y === 0 || y >= H - 2),
  );
  const fill = ([x, y, w, h], v) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) grid[j][i] = v;
  };
  if (room.carved) {
    grid.forEach((row) => row.fill(true));
    room.open.forEach((r) => fill(r, false));
  }
  room.solids.forEach((r) => fill(r, true));
  room.doors.forEach((d) => fill(d, false));

  const solid = (x, y) => grid[y]?.[x] === true;
  const points = [
    ...Object.entries(room.spawns).map(([n, [x, y]]) => [x, y, `spawn ${n}`]),
    ...(room.items ?? []).map(([x, y, id]) => [x, y, `item ${id}`]),
  ];
  for (const [x, y, what] of points) {
    if (solid(x, y)) throw new Error(`${key}: ${what} (${x}, ${y}) está dentro da rocha`);
    if (!solid(x, y + 1)) throw new Error(`${key}: ${what} (${x}, ${y}) está flutuando`);
  }
  const ground = [];
  const background = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      // Autotile simples: rocha com espaço livre acima recebe o tile de topo
      ground.push(solid(x, y) ? (y > 0 && !solid(x, y - 1) ? 2 : 1) : 0);
      background.push(solid(x, y) ? 0 : (x * 7 + y * 13) % 9 === 0 ? 4 : 3);
    }

  let nextId = 1;
  const objects = [
    ...Object.entries(room.spawns).map(([name, [x, y]]) => ({
      id: nextId++, name, type: 'spawn', point: true,
      x: x * TILE + TILE / 2, y: (y + 1) * TILE, width: 0, height: 0, rotation: 0, visible: true,
    })),
    ...room.doors.map(([x, y, w, h, to, spawn]) => ({
      id: nextId++, name: `door-${to}`, type: 'door',
      x: x * TILE, y: y * TILE, width: w * TILE, height: h * TILE, rotation: 0, visible: true,
      properties: [prop('to', to), prop('spawn', spawn)],
    })),
    ...(room.enemies ?? []).map(([x, y, kind]) => ({
      id: nextId++, name: kind, type: 'enemy', point: true,
      x: x * TILE + TILE / 2, y: (y + 1) * TILE, width: 0, height: 0, rotation: 0, visible: true,
      properties: [prop('kind', kind)],
    })),
    ...(room.powerups ?? []).map(([x, y, id]) => ({
      id: nextId++, name: id, type: 'powerup', point: true,
      x: x * TILE + TILE / 2, y: (y + 1) * TILE, width: 0, height: 0, rotation: 0, visible: true,
      properties: [prop('id', id)],
    })),
    ...(room.items ?? []).map(([x, y, id]) => ({
      id: nextId++, name: id, type: 'item', point: true,
      x: x * TILE + TILE / 2, y: (y + 1) * TILE, width: 0, height: 0, rotation: 0, visible: true,
      properties: [prop('id', id)],
    })),
    ...(room.saves ?? []).flatMap(([x, y]) => [
      {
        id: nextId++, name: 'save-station', type: 'save', point: true,
        x: x * TILE + TILE / 2, y: (y + 1) * TILE, width: 0, height: 0, rotation: 0, visible: true,
      },
      {
        id: nextId++, name: 'save', type: 'spawn', point: true,
        x: x * TILE + TILE / 2, y: (y + 1) * TILE, width: 0, height: 0, rotation: 0, visible: true,
      },
    ]),
  ];

  const tileLayer = (id, name, data) => ({
    id, name, type: 'tilelayer', width: W, height: H, x: 0, y: 0, opacity: 1, visible: true, data,
  });

  return {
    compressionlevel: -1, width: W, height: H, tilewidth: TILE, tileheight: TILE,
    infinite: false, orientation: 'orthogonal', renderorder: 'right-down',
    tiledversion: '1.11.2', type: 'map', version: '1.10',
    nextlayerid: 4, nextobjectid: nextId,
    layers: [
      tileLayer(1, 'background', background),
      tileLayer(2, 'ground', ground),
      { id: 3, name: 'objects', type: 'objectgroup', draworder: 'topdown', opacity: 1, visible: true, x: 0, y: 0, objects },
    ],
    tilesets: [
      {
        firstgid: 1, name: 'tileset', image: '../tiles/tileset.png', imagewidth: tsW, imageheight: TILE,
        tilewidth: TILE, tileheight: TILE, tilecount: tileDrawers.length, columns: tileDrawers.length, margin: 0, spacing: 0,
      },
    ],
  };
}

mkdirSync(new URL('maps/', ROOT), { recursive: true });
for (const [key, room] of Object.entries(ROOMS)) {
  // Confere se toda porta aponta para uma sala e um spawn que existem
  for (const [, , , , to, spawn] of room.doors)
    if (!ROOMS[to]?.spawns[spawn]) throw new Error(`${key}: porta para ${to}/${spawn} inválida`);
  writeFileSync(new URL(`maps/${key}.json`, ROOT), JSON.stringify(buildRoom(key, room), null, 2));
}
console.log(`tileset.png e ${Object.keys(ROOMS).length} salas geradas: ${Object.keys(ROOMS).join(', ')}`);
