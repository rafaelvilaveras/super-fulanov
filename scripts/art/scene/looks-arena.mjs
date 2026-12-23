// Direções de arte das arenas do PvP e da sala de treino (formato em looks.mjs).
import { mat } from '../develop.mjs';
import { ABYSS, PALACE } from './looks-sea.mjs';
import { back, CAVERN, COMMON, FIRE, LIMESTONE, RUST } from './looks.mjs';

// ---------- Ruínas Suspensas: pedra lilás contra o entardecer, folhas vermelhas ----------
const duskProps = {
  ...COMMON,
  pedra: mat(0x66605f),
  pedraClara: mat(0x8c847c),
  pedraUmida: mat(0x4e4b56),
  junta: mat(0x38323c),
  ferro: mat(0x47444c, { spec: 0.4, gloss: 14, warm: 0.1 }),
  ferrugem: mat(0x5e4038),
  musgo: mat(0x75602e),
  pano: mat(0x7a1c2a),
  teia: mat(0x625a6a, { span: 0.4 }),
  casca: mat(0x4a3438),
  terra: mat(0x4a3840),
  hera: mat(0x8c3226),
  folha: mat(0xa02c20, { shadow: 0x2c0a20, light: 0xffa050, warm: 0.35 }),
  folhaClara: mat(0xd0602c, { shadow: 0x5a1420, light: 0xffd070, warm: 0.4 }),
  limo: mat(0x4c5a4c),
};
export const ALOFT = {
  seed: 29,
  open: true,
  moss: 0.05,
  deck: 'transom',
  wallStones: { hMin: 13, hMax: 20, wMin: 20, wMax: 46, split: 0.12 },
  baseStones: { hMin: 20, hMax: 27, wMin: 34, wMax: 66, split: 0.05 },
  rockStones: { hMin: 14, hMax: 22, wMin: 22, wMax: 50, split: 0.12, wobble: 1.7 },
  wallRelief: 0.95,
  paving: { min: 30, vary: 38 },
  mats: {
    props: duskProps,
    wall: {
      ...duskProps,
      pedra: back(0x4e494c),
      pedraClara: back(0x625c5c, 0.9),
      pedraUmida: back(0x3e3b48),
      junta: mat(0x2a2630, { gain: 0.6, span: 0.7 }),
    },
    rock: { ...duskProps, pedraClara: mat(0x978d82) },
  },
  /** Paisagem: violeta → lilás e, perto do sol, brasa → ouro */
  far: [
    [0x17122f, 0xe2b6c6],
    [0x561b2c, 0xffe3a4],
  ],
  mid: [
    [0x120e26, 0xdca6bc],
    [0x4a1626, 0xffd890],
  ],
  light: {
    tints: { ...FIRE, glass: [1.1, 0.42, 0.3], sun: [1.3, 0.72, 0.4], moon: [0.5, 0.5, 1] },
    ambient: [
      [0.44, 0.39, 0.58],
      [0.54, 0.47, 0.66],
      [0.72, 0.64, 0.78],
    ],
    far: [0.86, 0.8, 0.86],
    grade: [1.03, 0.98, 1.02],
    vignette: 0.45,
    wet: 0,
    shaft: [1, 0.66, 0.36],
    sunShaft: [1.1, 0.66, 0.34],
    fog: [0.7, 0.36, 0.4, 0.07],
    dust: [1.1, 0.72, 0.4],
    leaves: { count: 26, wind: 17, fall: 15, colors: [0xd0522a, 0x9c2a22, 0xe8904a] },
  },
};

// ---------- Masmorra Profunda: a prisão de ferro, o ossário e a gruta, um embaixo do outro ----------
/** Ossário: calcário seco, cor de osso */
const ossuary = {
  moss: 0.03,
  wallStones: LIMESTONE.wallStones,
  rockStones: LIMESTONE.rockStones,
  wallRelief: LIMESTONE.wallRelief,
  paving: undefined,
  mats: {
    props: LIMESTONE.mats.props,
    wall: { ...RUST.mats.wall, ...LIMESTONE.mats.wall, pedra: back(0x625a4e), pedraClara: back(0x7e735f, 0.85), pedraUmida: back(0x4b453e), junta: mat(0x2c2826, { gain: 0.6, span: 0.7 }) },
    rock: { ...RUST.mats.rock, ...LIMESTONE.mats.rock, pedra: mat(0x7a705f), pedraClara: mat(0xa29478), pedraUmida: mat(0x58514a), junta: mat(0x2a2626, { bias: -0.05 }) },
  },
};
/** Gruta: pedra bruta e molhada, com limo */
const grotto = {
  natural: true,
  moss: 0.24,
  turf: 0.4,
  wallRelief: CAVERN.wallRelief,
  mats: {
    props: LIMESTONE.mats.props,
    wall: { ...RUST.mats.wall, ...CAVERN.mats.wall },
    rock: { ...RUST.mats.rock, ...CAVERN.mats.rock },
  },
};
export const DEPTHS = {
  ...RUST,
  seed: 83,
  deck: (_tx, ty) => (ty < 14 ? 'gantry' : ty < 26 ? 'stone' : 'rope'),
  zones: [
    { from: 14, look: ossuary },
    { from: 26, ragged: 20, look: grotto },
  ],
  /** Tijolo mais cinzento que o das Masmorras: quatro cores de jogador têm de se destacar dele */
  mats: {
    props: { ...LIMESTONE.mats.props, ferro: RUST.mats.props.ferro, ferrugem: RUST.mats.props.ferrugem },
    wall: { ...RUST.mats.wall, pedra: back(0x524843), pedraClara: back(0x695c54, 0.85), pedraUmida: back(0x3c3638), junta: mat(0x262024, { gain: 0.6, span: 0.7 }) },
    rock: { ...RUST.mats.rock, pedra: mat(0x64544b), pedraClara: mat(0x8c7a6a), pedraUmida: mat(0x4a4040), junta: mat(0x272024, { bias: -0.05 }) },
  },
  /** Paisagem: o poço da prisão, que desce até a claridade dos cogumelos */
  far: [
    [0x0b0f17, 0x647886],
    [0x062420, 0x74f0cc],
  ],
  mid: [
    [0x07090f, 0x46545e],
    [0x04201e, 0x48d0b0],
  ],
  light: {
    ...RUST.light,
    tints: { ...FIRE, glass: [0.34, 0.92, 0.82] },
    ambient: [
      [0.48, 0.46, 0.52],
      [0.56, 0.54, 0.59],
      [0.66, 0.63, 0.68],
    ],
    far: [1.05, 1.1, 1.12],
    grade: [1.02, 1, 0.99],
    vignette: 0.48,
    wet: 0.16,
    shaft: [0.42, 0.95, 0.84],
    fog: [0.3, 0.5, 0.46, 0.15],
    dust: [0.95, 0.85, 0.65],
  },
};

// ---------- Anel de Câmaras: um palácio do mar, cada câmara com a sua pedra e a sua luz ----------
const ringProps = {
  ...ABYSS.mats.props,
  ...PALACE.mats.props,
  aco: mat(0x2f3c58, { spec: 0.6, gloss: 16, shadow: 0x0c1226, light: 0xa8c0ec }),
  esmalte: mat(0xb4b0a2, { spec: 0.4, gloss: 16, shadow: 0x4c4a58 }),
  bronze: mat(0x7a5c34, { spec: 0.5, gloss: 14, shadow: 0x241610, light: 0xf8dc9c }),
  latao: mat(0xa8803c, { spec: 0.5, gloss: 14, shadow: 0x34200f, light: 0xffeeb0 }),
  cobre: mat(0x9a5636, { spec: 0.5, gloss: 14, shadow: 0x2e1210, light: 0xffc898 }),
  ferro: mat(0x4a4a54, { spec: 0.4, gloss: 14, warm: 0.1 }),
  ferrugem: mat(0x7c4c30),
  prata: mat(0x74808e, { spec: 0.3, gloss: 14 }),
  prataClara: mat(0x98a4ae, { spec: 0.3, gloss: 14 }),
  ameixa: mat(0x5e4e68, { spec: 0.2 }),
  ameixaClara: mat(0x7e6c86, { spec: 0.2 }),
  cofre: mat(0x62503e),
  cofreClaro: mat(0x86705a),
  lojaVinho: mat(0x2c333c, { spec: 0.35, gloss: 14 }), // o ladrilho escuro do xadrez
};
export const RING = {
  ...PALACE,
  seed: 541,
  sea: undefined,
  railShade: 0.2,
  mats: {
    props: ringProps,
    wall: {
      ...ringProps,
      ...PALACE.mats.wall,
      tijolo: back(0x74564a, 0.9),
      tijoloEscuro: back(0x5a484c, 0.9),
      prata: back(0x66717f, 0.8),
      prataClara: back(0x818c98, 0.9),
      ameixa: back(0x51445c, 0.85),
      ameixaClara: back(0x6b5b74, 0.9),
      cofre: back(0x54463a, 0.9),
      cofreClaro: back(0x6e5c4a, 0.9),
    },
    rock: ringProps,
  },
  light: {
    ...PALACE.light,
    water: undefined,
    /** glass = o mar pelas janelas; moon = a prata dos espelhos; polyp = os vitrais da capela; sun = o ouro do cofre; magma = as fornalhas */
    tints: {
      ...FIRE,
      candle: [1.28, 0.86, 0.48],
      glass: [0.42, 0.68, 1.04],
      moon: [0.66, 0.84, 1.14],
      spore: [0.3, 1, 0.72],
      polyp: [1.08, 0.44, 0.92],
      sun: [1.34, 0.92, 0.38],
      magma: [1.36, 0.56, 0.2],
    },
    ambient: [
      [0.44, 0.48, 0.6],
      [0.52, 0.56, 0.68],
      [0.64, 0.67, 0.77],
    ],
    vignette: 0.46,
    wet: 0.5,
    /** O facho "de sol" aqui é o dos vitrais */
    sunShaft: [1, 0.4, 0.7],
    fog: [0.28, 0.42, 0.62, 0.18],
  },
};

// ---------- Sala de treino: a sala de armas da fortaleza, com o sol da manhã entrando pelos janelões ----------
const drillProps = {
  ...LIMESTONE.mats.props,
  pedra: mat(0x7a746a),
  pedraClara: mat(0x9d9584),
  pedraUmida: mat(0x635f5a),
  junta: mat(0x35313a),
  madeira: mat(0x7c5838, { shadow: 0x24140f }),
  madeira2: mat(0x553a28, { shadow: 0x1a0f0e }),
  ferro: mat(0x50525c, { spec: 0.45, gloss: 14, warm: 0.1 }),
  pano: mat(0x8c2a2c, { shadow: 0x2c0c16, light: 0xf09a80 }),
  linho: mat(0xc4b896, { gain: 0.95 }),
  dourado: mat(0xb88c38, { spec: 0.4, gloss: 12 }),
  palha: mat(0xb0904a, { shadow: 0x3c2a18, light: 0xffe8a0 }),
  azulOrdem: mat(0x2f5490, { spec: 0.3, shadow: 0x0c1838 }),
  rubroOrdem: mat(0x98302c, { spec: 0.3, shadow: 0x300c14 }),
  verdeOrdem: mat(0x3a7042, { spec: 0.3, shadow: 0x0e2418 }),
  ouroOrdem: mat(0xb8902e, { spec: 0.3, shadow: 0x3c2410 }),
};
export const DRILL = {
  ...LIMESTONE,
  seed: 97,
  moss: 0,
  deck: 'wood',
  wallPale: 0.24,
  mats: {
    props: drillProps,
    wall: {
      ...drillProps,
      pedra: back(0x6c675f, 0.85),
      pedraClara: back(0x857e70, 0.9),
      pedraUmida: back(0x5a5752, 0.85),
      junta: mat(0x37343a, { gain: 0.6, span: 0.7 }),
    },
    rock: drillProps,
  },
  /** Paisagem: azul da manhã e o ouro do sol; nas muralhas, a pedra na névoa e as flâmulas */
  far: [
    [0x3a5c8c, 0xeaf2f8],
    [0xa06c4c, 0xfff2cc],
  ],
  mid: [
    [0x2e4264, 0xe4ebf0],
    [0x7a2a24, 0xf0a860],
  ],
  light: {
    ...LIMESTONE.light,
    tints: { ...FIRE, sun: [1.16, 0.96, 0.66], glass: [0.72, 0.86, 1.04] },
    ambient: [
      [0.68, 0.66, 0.69],
      [0.78, 0.75, 0.77],
      [0.92, 0.88, 0.87],
    ],
    far: [1.02, 1.02, 1.02],
    grade: [1.02, 1, 0.98],
    vignette: 0.36,
    wet: 0,
    shaft: [0.7, 0.84, 1],
    sunShaft: [1, 0.82, 0.5],
    fog: [0.9, 0.8, 0.6, 0.08],
    dust: [1.1, 0.96, 0.7],
  },
};
