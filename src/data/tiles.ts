// Índices do tileset no Tiled (gid). Precisam bater com a ordem de TILES em scripts/art/tileset.mjs.
export const TILE = {
  SOLID: 1,
  TOP: 2,
  BG: 3,
  BG_CRACK: 4,
  /** Viga: plataforma que se atravessa por baixo */
  BEAM: 5,
  /** Grade fixa: bloqueia o corpo, deixa passar tiros */
  GRATE: 6,
  /** Parede rachada: quebra com explosão */
  CRACKED: 7,
  /** Espinhos: não colidem, machucam quem pisa */
  SPIKES: 8,
  ALCOVE: 9,
  CHAIN: 10,
  SKULL: 11,
  BLOOD: 12,
  TORCH: 13,
  TORCH_2: 14,
} as const;

/** Frame da folha 'tiles' (o tileset carregado como spritesheet) = gid − 1 */
export const tileFrame = (gid: number) => gid - 1;

// Cada ato tem o seu tileset (mesma ordem de peças): Ato 1 = Fortaleza enferrujada, Ato 2 = Cais de pedra verde.
// Chaves: imagem 'tileset' / 'tileset-ato2'; folha de quadros 'tiles' / 'tiles-ato2'; tocha 'torch-burn' / 'torch-burn-ato2'.
let sheetAct = 1;
const suffix = () => (sheetAct === 2 ? '-ato2' : '');
/** Escolhe o tileset do ato (chamado ao montar a sala) */
export const setTileAct = (act: number) => (sheetAct = act);
/** Imagem do tileset do ato atual (camadas do mapa) */
export const tilesetImage = () => `tileset${suffix()}`;
/** Folha de quadros do tileset do ato atual (peças usadas como sprites: tocha, portão, véu...) */
export const tileSheet = () => `tiles${suffix()}`;
/** Animação da tocha no tileset do ato atual */
export const torchAnim = () => `torch-burn${suffix()}`;
