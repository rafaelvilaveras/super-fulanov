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
