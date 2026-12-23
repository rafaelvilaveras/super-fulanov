// Direções de arte do Ato 2, a Cidade afogada. Todas têm mar: limo e cracas na linha d'água (`sea`, de marine.mjs), corais
// e a paisagem de baixo d'água (`deep`). O formato é o mesmo de looks.mjs.
import { mat } from '../develop.mjs';
import { back, COMMON, FIRE, glass } from './looks.mjs';

/** Materiais do mar, iguais em todas as fases do ato */
const SEA = {
  ...COMMON,
  limo: mat(0x42573a, { spec: 0.3, gloss: 12, shadow: 0x0e1c18 }),
  sal: mat(0x7d8a80, { gain: 0.8 }),
  craca: mat(0x7c7c70, { shadow: 0x2a3034 }),
  mexilhao: mat(0x2f3548, { spec: 0.5, gloss: 16 }),
  alga: mat(0x4f6a34, { shadow: 0x10241c, light: 0xb0b85a }),
  algaEscura: mat(0x384a30, { shadow: 0x0a1a18 }),
  algaRubra: mat(0x74323a, { shadow: 0x240f1c }),
  coral: mat(0xc4583c, { shadow: 0x4a1424, light: 0xf0b088 }),
  coralRosa: mat(0xb8587c, { shadow: 0x42163a, light: 0xf0b0c0 }),
  coralRoxo: mat(0x6c4a94, { shadow: 0x221440, light: 0xb8a0e0 }),
  coralAmarelo: mat(0xc09038, { shadow: 0x4a2a18, light: 0xf0d890 }),
  coralMorto: mat(0x8f9088, { shadow: 0x34383c }),
  polipo: mat(0x52e0c4, { glow: true, shadow: 0x0c4a52, light: 0xe0fff6, warm: 0 }),
  polipoRosa: mat(0xf070b0, { glow: true, shadow: 0x5a1444, light: 0xffe0f0, warm: 0.2 }),
  concha: mat(0xb9a99c, { spec: 0.4, gloss: 14, shadow: 0x4a3a48 }),
  perola: mat(0xd6dce0, { spec: 0.7, gloss: 22, shadow: 0x5a5f78 }),
  areia: mat(0x8a7a5c, { shadow: 0x2c2c30 }),
  vela: mat(0x8c8570, { gain: 0.9, shadow: 0x2c3038 }),
  rede: mat(0x6d6448, { shadow: 0x20241f }),
  tabua: mat(0x5f584c, { shadow: 0x1c2024 }),
  tabuaEscura: mat(0x423c36, { shadow: 0x12161a }),
  piche: mat(0x2a2a2c, { spec: 0.35, gloss: 12 }),
  telha: mat(0x5a4640, { shadow: 0x1a1418 }),
  lona: mat(0x8e3a32, { shadow: 0x2c1018 }),
  lonaOcre: mat(0xb08848, { shadow: 0x3a2618 }),
  lonaAzul: mat(0x35606c, { shadow: 0x10202c }),
  janela: { ...mat(0xd08a34, { glow: true, shadow: 0x5a2410, light: 0xffe6a0, warm: 0.5 }), glass: true },
};
/** Silhuetas da frente de todas as fases */
const FRONT = {
  pedra: 0x24302f, junta: 0x101418, breu: 0x0a0c10, osso: 0x3c3a34, musgo: 0x22362a,
  madeira: 0x2e2a24, madeira2: 0x26221e, tabua: 0x2a2822, tabuaEscura: 0x201e1c, corda: 0x3a3426, rede: 0x2e2c22, ferro: 0x2c3036,
  alga: 0x223a2c, algaEscura: 0x1a2c26, algaRubra: 0x2a1c24, coral: 0x4a2430, coralRosa: 0x442438, coralRoxo: 0x302448, coralAmarelo: 0x40341e, coralMorto: 0x2e3236, polipo: 0x2a6a66, polipoRosa: 0x6a2c50,
};

/** Porto: cais de pedra verde e madeira gasta pelo sal, numa noite de tempestade; lampiões quentes contra a lua fria */
const harborProps = {
  ...SEA,
  pedra: mat(0x53625a),
  pedraClara: mat(0x7b8a7a),
  pedraUmida: mat(0x3b4c4a),
  junta: mat(0x1b2527),
  musgo: mat(0x46643a, { spec: 0.25 }),
  madeira: mat(0x6a5a48),
  madeira2: mat(0x463c34),
  pano: mat(0x35505a),
  teia: mat(0x5c6864, { span: 0.4 }),
  reboco: mat(0x7c7a6a, { gain: 0.85, span: 0.8 }),
};
export const HARBOR = {
  seed: 83,
  sea: { growth: 0.5 },
  moss: 0.12,
  deck: 'pier',
  wallStones: { hMin: 14, hMax: 21, wMin: 24, wMax: 52, split: 0.08, wobble: 1.3 },
  baseStones: { hMin: 22, hMax: 30, wMin: 40, wMax: 78, split: 0.03 },
  rockStones: { hMin: 20, hMax: 29, wMin: 32, wMax: 72, split: 0.08, wobble: 1.6 },
  wallRelief: 0.85,
  mats: {
    props: harborProps,
    wall: {
      ...harborProps,
      pedra: back(0x44534f),
      pedraClara: back(0x5f6f66, 0.85),
      pedraUmida: back(0x30403f),
      junta: mat(0x1c2629, { gain: 0.6, span: 0.7 }),
      musgo: mat(0x3a5434, { gain: 0.9 }),
      madeira: back(0x57493c, 0.9),
      madeira2: back(0x3a322c, 0.9),
      tabua: back(0x4d483f, 0.9),
      tabuaEscura: back(0x353230, 0.9),
      reboco: back(0x636456, 0.8),
      telha: back(0x4a3c38, 0.9),
    },
    rock: harborProps,
  },
  /** Noite de tempestade: rampa azul e, para a lua, os raios e as janelas acesas, marfim */
  far: [[0x060b14, 0x8ea6ba], [0x1e2636, 0xfff0c4]],
  mid: [[0x04070d, 0x40586a], [0x1a140e, 0xe0a040]],
  deep: [[0x030d15, 0x2a5c66], [0x06202a, 0x7cc8bc]],
  front: FRONT,
  light: {
    tints: { ...FIRE, candle: [1.2, 0.78, 0.4], glass: [1.15, 0.72, 0.32], moon: [0.46, 0.66, 1] },
    ambient: [
      [0.38, 0.5, 0.62],
      [0.46, 0.58, 0.7],
      [0.55, 0.66, 0.77],
    ],
    far: [1, 1.06, 1.14],
    grade: [0.95, 1.01, 1.06],
    vignette: 0.5,
    wet: 0.5,
    shaft: [0.5, 0.72, 1],
    fog: [0.34, 0.5, 0.6, 0.3],
    dust: [0.3, 0.42, 0.5],
    water: { deep: [0.34, 0.7, 0.76], caustic: [0.36, 0.62, 0.58], haze: [0.008, 0.036, 0.046], swell: 2 },
  },
};
