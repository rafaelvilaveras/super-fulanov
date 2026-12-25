// Cores de calor dos efeitos (projéteis, clarões, feixes, faíscas), da mais quente à mais fria:
// [a partir de que força (0 a 1), cor, opacidade]. O gerador de sprites usa esta mesma tabela (scripts/art/glow.mjs).
type Step = [from: number, color: number, alpha?: number];

export const HEAT = {
  /** Fogo: pólvora, foguetes, tochas */
  fire: [
    [0.84, 0xfffbe6],
    [0.64, 0xffe27a],
    [0.46, 0xffab32],
    [0.31, 0xee6a1c],
    [0.18, 0xb8340f, 0.92],
    [0.08, 0x6e1c0c, 0.6],
  ],
  /** Energia das armas modernas do Ato 1 */
  arc: [
    [0.84, 0xffffff],
    [0.64, 0xc8f8ff],
    [0.44, 0x5ae8ff],
    [0.29, 0x2a9ae8],
    [0.17, 0x2456b8, 0.88],
    [0.08, 0x1c2f7a, 0.5],
  ],
  /** Água */
  tide: [
    [0.84, 0xffffff],
    [0.64, 0xd2fff4],
    [0.44, 0x7ff0e0],
    [0.29, 0x2ab0a0],
    [0.17, 0x1a7078, 0.85],
    [0.08, 0x123f4e, 0.5],
  ],
  /** Fogo-fátuo e tinta */
  hex: [
    [0.84, 0xfff4ff],
    [0.64, 0xe2c8ff],
    [0.44, 0xb07aff],
    [0.29, 0x7a40d8],
    [0.17, 0x4a2292, 0.88],
    [0.08, 0x281450, 0.55],
  ],
  acid: [
    [0.84, 0xfbffd8],
    [0.64, 0xdcf57a],
    [0.44, 0xa0dc38],
    [0.29, 0x5ea81e],
    [0.17, 0x356c18, 0.92],
    [0.08, 0x1c3c12, 0.6],
  ],
  coral: [
    [0.84, 0xfff8ec],
    [0.64, 0xffd6b4],
    [0.44, 0xff9a74],
    [0.29, 0xe0604a],
    [0.17, 0x98302e, 0.88],
    [0.08, 0x501a24, 0.5],
  ],
  gold: [
    [0.84, 0xffffff],
    [0.64, 0xfff6c0],
    [0.44, 0xffdc6a],
    [0.29, 0xe8a030],
    [0.17, 0xa0601a, 0.88],
    [0.08, 0x543010, 0.5],
  ],
  /** Rastro das lâminas: só o fio é branco */
  edge: [
    [0.9, 0xffffff],
    [0.7, 0xbcc8d6],
    [0.48, 0x74849a],
    [0.28, 0x3e4a62, 0.9],
    [0.14, 0x202838, 0.6],
  ],
  /** Lâminas e carne do Ato 2 */
  blood: [
    [0.86, 0xfff2e6],
    [0.66, 0xffb09a],
    [0.46, 0xf0503e],
    [0.28, 0xa81e28, 0.9],
    [0.14, 0x560e1c, 0.6],
  ],
  /** Luar: o rastro da Ceifadeira */
  moon: [
    [0.84, 0xffffff],
    [0.64, 0xdfe6ff],
    [0.44, 0x9fb4ff],
    [0.29, 0x5a6ae0],
    [0.17, 0x2c2f8c, 0.88],
    [0.08, 0x161848, 0.5],
  ],
  /** Mira dos inimigos armados */
  laser: [
    [0.84, 0xffffff],
    [0.64, 0xffb8a8],
    [0.44, 0xff4a38],
    [0.29, 0xe01c1c],
    [0.17, 0x8a1014, 0.85],
    [0.08, 0x4a080c, 0.5],
  ],
  /** Bala traçante comum: aço claro */
  steel: [
    [0.84, 0xffffff],
    [0.64, 0xeef2f6],
    [0.44, 0xc8d0d8],
    [0.29, 0x8a96a4],
    [0.17, 0x56606e, 0.88],
    [0.08, 0x2c343e, 0.5],
  ],
} satisfies Record<string, Step[]>;

export type Heat = keyof typeof HEAT;
