// Direções de arte dos cenários: alvenaria, cores de cada plano e a luz do jogo (`light` vai para o scene.json; o formato
// está em src/art/scenes.ts). As fases de uma mesma direção dividem o look.
import { mat } from '../develop.mjs';

/** Pedra do fundo: menos contraste que a da frente, para os personagens se destacarem */
const back = (color, gain = 0.8) => mat(color, { gain, span: gain });
const glass = (color) => ({ ...mat(color, { glow: true }), glass: true });

/** Materiais iguais em todas as direções */
const COMMON = {
  breu: mat(0x100e16, { bias: -0.2 }),
  osso: mat(0xa89a7c),
  madeira: mat(0x6b4e34),
  madeira2: mat(0x483526),
  ferro: mat(0x43454d, { spec: 0.4, gloss: 14, warm: 0.1 }),
  ferrugem: mat(0x7e4a28),
  sangue: mat(0x6e1418),
  cera: mat(0xcdbb90, { shadow: 0x5a3020 }),
  ouro: mat(0xac8036, { spec: 0.45 }),
  brasa: mat(0xf07a28, { glow: true, shadow: 0x601008, light: 0xffe0a0, warm: 0.6 }),
  barro: mat(0x7e523a),
  vidroAzul: glass(0x2f5590),
  vidroVerde: glass(0x3a7a5a),
  vidroAmbar: glass(0xb07a2c),
};

/** Cripta de calcário (Cripta, Fosso e Claustro): pedra clara e úmida, musgo, raízes e luar azulado */
const limestoneProps = {
  ...COMMON,
  pedra: mat(0x6b6860),
  pedraClara: mat(0x8a8474),
  pedraUmida: mat(0x545a56),
  junta: mat(0x2a2a2c),
  musgo: mat(0x5c7034),
  pano: mat(0x6a2a2c),
  teia: mat(0x5c6064, { span: 0.4 }),
};
export const LIMESTONE = {
  seed: 23,
  moss: 0.17,
  wallStones: { hMin: 13, hMax: 20, wMin: 20, wMax: 46, split: 0.14 },
  baseStones: { hMin: 20, hMax: 27, wMin: 34, wMax: 66, split: 0.05 },
  rockStones: { hMin: 17, hMax: 27, wMin: 26, wMax: 62, split: 0.12, wobble: 1.8 },
  wallRelief: 0.82,
  mats: {
    props: limestoneProps,
    wall: {
      ...limestoneProps,
      pedra: back(0x565a5a),
      pedraClara: back(0x6c6e69, 0.85),
      pedraUmida: back(0x3f4a4c),
      junta: mat(0x292e33, { gain: 0.6, span: 0.7 }),
      musgo: mat(0x46582f, { gain: 0.9 }),
    },
    rock: {
      ...limestoneProps,
      pedra: mat(0x716c62),
      pedraClara: mat(0x958c7a),
      pedraUmida: mat(0x4f5450),
      junta: mat(0x26262a, { bias: -0.05 }),
    },
  },
  /** Cores das paisagens: do breu à névoa */
  far: [0x0b1720, 0xa6c8cc],
  mid: [0x070d13, 0x5c7c84],
  /** Silhuetas da frente: quase pretas, só a borda pega luz */
  front: { pedra: 0x2c363c, junta: 0x14121a, madeira2: 0x2e2c24, musgo: 0x2c3a24, ferro: 0x34343a, osso: 0x3c3a34, breu: 0x0c0a10 },
  light: {
    tints: { torch: [1.25, 0.7, 0.34], candle: [1.1, 0.74, 0.42], ember: [1.3, 0.5, 0.16], glass: [0.42, 0.72, 1.05] },
    ambient: [
      [0.42, 0.52, 0.64],
      [0.5, 0.6, 0.7],
      [0.58, 0.66, 0.76],
    ],
    far: [0.95, 1.05, 1.1],
    grade: [0.97, 1.01, 1.04],
    vignette: 0.5,
    wet: 0.12,
    shaft: [0.55, 0.8, 1],
    fog: [0.42, 0.6, 0.68, 0.2],
    dust: [0.75, 0.9, 1],
  },
};
