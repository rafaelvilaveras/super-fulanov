// Direções de arte dos cenários: alvenaria, cores de cada plano e a luz do jogo (`light` vai para o scene.json; o formato
// está em src/art/scenes.ts). As fases de uma mesma direção dividem o look.
import { mat } from '../develop.mjs';

/** Pedra do fundo: menos contraste que a da frente, para os personagens se destacarem */
export const back = (color, gain = 0.8) => mat(color, { gain, span: gain });
export const glass = (color) => ({ ...mat(color, { glow: true }), glass: true });

/** Materiais iguais em todas as direções */
export const COMMON = {
  breu: mat(0x100e16, { bias: -0.2 }),
  osso: mat(0xa89a7c),
  ossada: mat(0x6c6858), // ossos de gigante, escuros para não disputar com os personagens
  madeira: mat(0x6b4e34),
  madeira2: mat(0x483526),
  ferro: mat(0x43454d, { spec: 0.4, gloss: 14, warm: 0.1 }),
  ferrugem: mat(0x7e4a28),
  sangue: mat(0x6e1418),
  cera: mat(0xcdbb90, { shadow: 0x5a3020 }),
  ouro: mat(0xac8036, { spec: 0.45 }),
  brasa: mat(0xf07a28, { glow: true, shadow: 0x601008, light: 0xffe0a0, warm: 0.6 }),
  barro: mat(0x7e523a),
  latao: mat(0xa07a3a, { spec: 0.4, gloss: 12 }),
  corda: mat(0x8a744c),
  couro: mat(0x553524),
  bronze: mat(0x5e4a30, { spec: 0.5, gloss: 14 }),
  azinhavre: mat(0x47604e, { spec: 0.25 }),
  estanho: mat(0x7c7a80, { spec: 0.5, gloss: 16 }),
  estanhoVelho: mat(0x565058, { spec: 0.35, gloss: 12 }),
  carvao: mat(0x26242a, { spec: 0.2 }),
  chapeu: mat(0x3d5a78, { spec: 0.25, gloss: 10 }),
  caule: mat(0x8f9c8c),
  esporo: mat(0x46d8ba, { glow: true, shadow: 0x0c4650, light: 0xdcfff2, warm: 0 }),
  casca: mat(0x4c423c),
  hera: mat(0x3c5230),
  terra: mat(0x4a3e34),
  carne: mat(0x6e2a30, { spec: 0.4, gloss: 12, shadow: 0x240a16 }),
  tendao: mat(0x9a6456, { spec: 0.3 }),
  carneEscura: mat(0x3a1620, { spec: 0.3, shadow: 0x12060e }),
  gengiva: mat(0x8a3a42, { spec: 0.5, gloss: 14, shadow: 0x2a0a18 }),
  gordura: mat(0xa07a58, { spec: 0.3 }),
  coracao: mat(0x7c222c, { spec: 0.6, gloss: 14, shadow: 0x240814 }),
  veia: mat(0x46284a, { spec: 0.3 }),
  veiaGrossa: mat(0x5a3a5e, { spec: 0.4 }),
  dentina: mat(0x7c6440),
  muco: mat(0x9a7a56, { spec: 0.6 }),
  membrana: mat(0x9a4f28, { glow: true, shadow: 0x3a0e10, light: 0xe0a45c, warm: 0.4 }),
  globo: mat(0xb8a684, { spec: 0.5, gloss: 20, shadow: 0x4a2028 }),
  iris: mat(0xe89a28, { glow: true, shadow: 0x7a1c08, light: 0xfff0b0, warm: 0.5 }),
  lume: mat(0xe0442c, { glow: true, shadow: 0x4a0a14, light: 0xffc890, warm: 0.5 }),
  ovo: mat(0x8e6a48, { spec: 0.6, gloss: 16, shadow: 0x34121a }),
  ovoAceso: mat(0xd89038, { glow: true, shadow: 0x7a2410, light: 0xfff0b8, warm: 0.4 }),
  reboco: mat(0x6c675f, { gain: 0.7, span: 0.7 }),
  tintaVermelha: mat(0x703a34, { gain: 0.7, span: 0.7 }),
  tintaAzul: mat(0x3a4c62, { gain: 0.7, span: 0.7 }),
  tintaOcre: mat(0x7c6844, { gain: 0.7, span: 0.7 }),
  vidroAzul: glass(0x2f5590),
  vidroVerde: glass(0x3a7a5a),
  vidroAmbar: glass(0xb07a2c),
  vidroVermelho: { ...mat(0x8c1f22, { glow: true, span: 1.1 }), glass: true },
};

/** Cor das luzes, igual em todas; só `glass` (vitral e frestas) muda com a direção */
export const FIRE = { torch: [1.25, 0.7, 0.34], candle: [1.1, 0.74, 0.42], ember: [1.3, 0.5, 0.16], spore: [0.22, 1.02, 0.84], moon: [0.5, 0.68, 1] };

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
    tints: { ...FIRE, glass: [0.42, 0.72, 1.05] },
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

/** O Claustro: a mesma pedra da cripta sob a lua cheia. Sombras azuis, hera nas ruínas e um jardim de terra */
export const CLOISTER = {
  ...LIMESTONE,
  seed: 43,
  moss: 0.2,
  ground: 'terra',
  turf: 0.8,
  mats: {
    props: limestoneProps,
    wall: { ...LIMESTONE.mats.wall, pedra: back(0x525862), pedraClara: back(0x6a6e74, 0.85), pedraUmida: back(0x3a4450), junta: mat(0x252a33, { gain: 0.6, span: 0.7 }), hera: mat(0x33492f, { gain: 0.9 }), casca: mat(0x443d3e) },
    rock: { ...LIMESTONE.mats.rock, pedra: mat(0x696868), pedraClara: mat(0x8d8a82), pedraUmida: mat(0x495156) },
  },
  /** Noite: rampa azul e, para a lua e as janelas acesas, marfim */
  far: [[0x070d1a, 0x8ea8c4], [0x2a3448, 0xfff3d2]],
  mid: [0x04070f, 0x5a7692],
  front: { ...LIMESTONE.front, pedra: 0x262f3a, casca: 0x262a32, musgo: 0x26342e },
  light: {
    ...LIMESTONE.light,
    tints: { ...FIRE, glass: [0.44, 0.7, 1.08] },
    ambient: [
      [0.4, 0.5, 0.67],
      [0.48, 0.58, 0.73],
      [0.56, 0.65, 0.79],
    ],
    far: [1, 1.04, 1.1],
    grade: [0.96, 1, 1.06],
    vignette: 0.5,
    wet: 0.16,
    shaft: [0.52, 0.74, 1.05],
    fog: [0.36, 0.52, 0.72, 0.22],
    dust: [0.7, 0.88, 1.05],
  },
};

/** O Campo Santo, onde o jogo começa: a pedra da cripta a céu aberto, na luz do eclipse. Sombra roxa, brasa nas beiras e capim seco */
const churchyard = {
  ...limestoneProps,
  pedra: mat(0x6b6163),
  pedraClara: mat(0x8e8178),
  pedraUmida: mat(0x4f4751),
  junta: mat(0x292228),
  musgo: mat(0x5f5236),
  terra: mat(0x5c4537),
  terraEscura: mat(0x3a2b2c),
  farda: mat(0x4b5049),
  fardaEscura: mat(0x33363a),
  placa: mat(0x5c6066, { spec: 0.35, gloss: 12 }),
  coturno: mat(0x2c2627, { spec: 0.25 }),
  forro: mat(0x6e2830),
  lonaOcre: mat(0x8a6c42),
  papel: mat(0xa89878),
  livroVinho: mat(0x6a2a30),
  livroAzul: mat(0x34485c),
  livroVerde: mat(0x3e523c),
  livroOcre: mat(0x8c6a3c),
  vela: mat(0x9a8a72, { gain: 0.9 }),
  vidroClaro: mat(0xb8a07a, { spec: 0.5 }),
  telha: mat(0x54403c),
  janela: { ...mat(0xd08a34, { glow: true, shadow: 0x5a2410, light: 0xffe6a0, warm: 0.5 }), glass: true },
  tabua: mat(0x5f4d3e),
  tabuaEscura: mat(0x41342e),
};
export const GRAVEYARD = {
  ...CLOISTER,
  seed: 29,
  open: true,
  moss: 0.16,
  turf: 0.9,
  mats: {
    props: churchyard,
    wall: {
      ...churchyard,
      pedra: back(0x564d54),
      pedraClara: back(0x70656a, 0.85),
      pedraUmida: back(0x3f3843),
      junta: mat(0x282129, { gain: 0.6, span: 0.7 }),
      musgo: mat(0x544628, { gain: 0.9 }),
      hera: mat(0x4a3a2c, { gain: 0.9 }),
      casca: mat(0x40343a),
      terra: back(0x443431, 0.9),
      terraEscura: back(0x2f2427, 0.9),
      reboco: back(0x665850, 0.8),
      madeira: back(0x5a4334, 0.9),
      madeira2: back(0x3c2d28, 0.9),
      tabua: back(0x4e3e34, 0.9),
      tabuaEscura: back(0x352a27, 0.9),
    },
    rock: churchyard,
  },
  /** O céu do título: do breu ao vinho e, na segunda rampa, da brasa ao ouro */
  far: [
    [0x08050c, 0x190a18, 0x3c1428, 0x6a2a38, 0x8a4a4c],
    [0x14060e, 0x5c161e, 0xb8421c, 0xf2a040, 0xfff0c4],
  ],
  mid: [0x08050b, 0x1c0f1a, 0x4a2632, 0x7a4642],
  front: { ...LIMESTONE.front, pedra: 0x2a2028, casca: 0x241a20, musgo: 0x2c2220, ferro: 0x2c2630, junta: 0x120c12, breu: 0x0b070c },
  light: {
    ...LIMESTONE.light,
    /** `moon` = a luz do eclipse, que bate de cima em tudo */
    tints: { ...FIRE, glass: [1.1, 0.54, 0.28], moon: [1.22, 0.52, 0.32] },
    ambient: [
      [0.5, 0.4, 0.5],
      [0.58, 0.48, 0.57],
      [0.66, 0.56, 0.64],
    ],
    far: [1.05, 1, 1],
    grade: [1.04, 0.98, 1],
    vignette: 0.46,
    wet: 0.06,
    shaft: [1, 0.46, 0.24],
    fog: [0.6, 0.28, 0.28, 0.24],
    dust: [1, 0.56, 0.3],
    leaves: { count: 18, wind: -62, fall: 24, colors: [0x7a3c22, 0x5c2a20, 0x8e5428, 0x46242a] },
  },
};

/** O Fosso: a caverna embaixo da cripta. Pedra bruta, escuridão azul e cogumelos que brilham */
export const CAVERN = {
  ...LIMESTONE,
  seed: 71,
  natural: true,
  deck: 'rope',
  moss: 0.16,
  wallRelief: 0.9,
  mats: {
    props: limestoneProps,
    wall: { ...LIMESTONE.mats.wall, pedra: back(0x48535a), pedraClara: back(0x5c6a6e, 0.85), pedraUmida: back(0x334147), junta: mat(0x20272e, { gain: 0.6, span: 0.7 }), musgo: mat(0x35523e, { gain: 0.9 }), ossada: back(0x66675c, 0.9) },
    rock: { ...LIMESTONE.mats.rock, pedra: mat(0x625f5c), pedraClara: mat(0x86806f), pedraUmida: mat(0x444c4d), junta: mat(0x1f2025, { bias: -0.05 }), musgo: mat(0x4b6a3e) },
  },
  far: [[0x070f18, 0x86aab4], [0x052522, 0x66f0cc]],
  mid: [[0x050a11, 0x46626e], [0x04201e, 0x48d0b0]],
  front: { ...LIMESTONE.front, pedra: 0x27313a, chapeu: 0x24343e, caule: 0x2c3838, esporo: 0x2c9684 },
  light: {
    ...LIMESTONE.light,
    ambient: [
      [0.36, 0.48, 0.62],
      [0.44, 0.57, 0.69],
      [0.52, 0.64, 0.75],
    ],
    far: [0.95, 1.08, 1.14],
    grade: [0.95, 1.02, 1.05],
    vignette: 0.56,
    wet: 0.22,
    fog: [0.3, 0.56, 0.62, 0.24],
    dust: [0.5, 1, 0.9],
  },
};

/** Fortaleza enferrujada (Masmorras e Fundição): tijolo miúdo cor de ferrugem, ferro rebitado e brilho de fornalha */
const rustProps = {
  ...COMMON,
  pedra: mat(0x6a5044),
  pedraClara: mat(0x8a6e5c),
  pedraUmida: mat(0x54403c),
  junta: mat(0x2a1c1e),
  musgo: mat(0x7e4a28),
  pano: mat(0x3e4438),
  ferro: mat(0x4a4849, { spec: 0.35, gloss: 14, warm: 0.12, cool: 0.18 }),
  ferrugem: mat(0x70452e),
  teia: mat(0x5c5450, { span: 0.4 }),
};
export const RUST = {
  seed: 11,
  wallStones: { hMin: 8, hMax: 11, wMin: 16, wMax: 27, split: 0, wobble: 0.9 },
  baseStones: { hMin: 17, hMax: 23, wMin: 30, wMax: 56, split: 0.05 },
  rockStones: { hMin: 13, hMax: 19, wMin: 22, wMax: 46, split: 0.08, wobble: 1.5 },
  wallRelief: 0.8,
  /** Lajes mais curtas, uma em cada três presa por uma cinta de ferro */
  paving: { min: 20, vary: 40, strap: 3 },
  mats: {
    props: rustProps,
    wall: {
      ...rustProps,
      pedra: back(0x573a31),
      pedraClara: back(0x6b5046, 0.85),
      pedraUmida: back(0x40302f),
      junta: mat(0x2b1f20, { gain: 0.6, span: 0.7 }),
      musgo: mat(0x4a4a30, { gain: 0.8 }),
    },
    rock: {
      ...rustProps,
      pedra: mat(0x6d4a3b),
      pedraClara: mat(0x92725c),
      pedraUmida: mat(0x52383a),
      junta: mat(0x2a1c1e, { bias: -0.05 }),
      musgo: mat(0x5a5434),
    },
  },
  /** Paisagem: rampa fria (pedra e fumaça) e quente (fogo) */
  far: [[0x120c12, 0x6a5a58], [0x2a0c08, 0xffc060]],
  mid: [[0x08070b, 0x5a4644], [0x180806, 0xb05a24]],
  front: { pedra: 0x3a2c2a, junta: 0x14121a, madeira2: 0x2e241e, ferro: 0x34343a, ferrugem: 0x4a3024, osso: 0x40382e, breu: 0x0c0a10, latao: 0x4a3a20 },
  light: {
    tints: { ...FIRE, glass: [1.1, 0.62, 0.24] },
    ambient: [
      [0.46, 0.39, 0.45],
      [0.54, 0.46, 0.5],
      [0.63, 0.55, 0.57],
    ],
    far: [1.35, 1.15, 1.02],
    grade: [1.06, 1, 0.95],
    vignette: 0.55,
    wet: 0.1,
    shaft: [1, 0.62, 0.3],
    fog: [0.5, 0.3, 0.18, 0.14],
    dust: [1, 0.7, 0.4],
  },
};

/** Catedral carmesim (Catedral e Covil): pedra violeta quase negra, vitrais vermelhos, ouro velho e panos de sangue */
const crimsonProps = {
  ...COMMON,
  pedra: mat(0x4a4652),
  pedraClara: mat(0x6a6270),
  pedraUmida: mat(0x363542),
  junta: mat(0x201e28),
  musgo: mat(0x5a1c22),
  pano: mat(0x8c1a24),
  ferro: mat(0x3a3a44, { spec: 0.5, gloss: 14 }),
  madeira: mat(0x4e362c),
  madeira2: mat(0x35252a),
  teia: mat(0x565060, { span: 0.4 }),
};
export const CRIMSON = {
  seed: 37,
  moss: 0.05,
  deck: 'rope',
  wallStones: { hMin: 17, hMax: 25, wMin: 30, wMax: 62, split: 0.06, wobble: 0.9 },
  baseStones: { hMin: 24, hMax: 30, wMin: 44, wMax: 80, split: 0 },
  rockStones: { hMin: 20, hMax: 28, wMin: 34, wMax: 70, split: 0.06, wobble: 1.2 },
  wallRelief: 0.85,
  mats: {
    props: crimsonProps,
    wall: {
      ...crimsonProps,
      pedra: mat(0x504e5e, { gain: 0.8, span: 0.8, bias: 0.05 }),
      pedraClara: mat(0x686272, { gain: 0.85, span: 0.85, bias: 0.05 }),
      pedraUmida: mat(0x3c3e50, { gain: 0.8, span: 0.8, bias: 0.05 }),
      junta: mat(0x201e28, { gain: 0.7, span: 0.7 }),
    },
    rock: {
      ...crimsonProps,
      pedra: mat(0x4a4652),
      pedraClara: mat(0x6e6670),
      pedraUmida: mat(0x343441),
      junta: mat(0x17151d, { bias: -0.05 }),
      musgo: mat(0x641c22),
    },
  },
  /** Paisagem: rampa violeta (pedra) e a do fogo dos vitrais */
  far: [[0x0c0912, 0x6a5870], [0x1c060c, 0xff6a48]],
  mid: [[0x07060b, 0x4c4456], [0x1a0408, 0xa82430]],
  front: { pedra: 0x2c2832, junta: 0x14121a, madeira2: 0x2e241e, ferro: 0x34343a, pano: 0x4a141c, ouro: 0x5a4424, osso: 0x403a40, breu: 0x0c0a10, musgo: 0x3a1a20 },
  light: {
    tints: { ...FIRE, glass: [1.15, 0.26, 0.22], moon: [1, 0.36, 0.32] },
    ambient: [
      [0.4, 0.36, 0.5],
      [0.46, 0.42, 0.56],
      [0.54, 0.48, 0.62],
    ],
    far: [1.05, 0.92, 0.95],
    grade: [1.05, 0.97, 1.02],
    vignette: 0.6,
    wet: 0.5,
    shaft: [1, 0.24, 0.2],
    fog: [0.44, 0.16, 0.22, 0.16],
    dust: [1, 0.5, 0.4],
  },
};

/** O Covil: a catedral carmesim engolida por carne viva. Os trechos tomados (`flesh`) são da fase (rooms/covil.mjs) */
export const LAIR = {
  ...CRIMSON,
  seed: 61,
  mats: {
    props: crimsonProps,
    wall: {
      ...CRIMSON.mats.wall,
      carne: mat(0x552630, { gain: 0.85, span: 0.85, shadow: 0x1a0812 }),
      carneEscura: mat(0x2e121c, { gain: 0.8, span: 0.8, shadow: 0x10060c }),
      tendao: mat(0x7c4c48, { gain: 0.85, span: 0.85, shadow: 0x240e18 }),
      gengiva: mat(0x6c3038, { gain: 0.9, span: 0.9, shadow: 0x220a16 }),
      gordura: mat(0x7e5c48, { gain: 0.8, span: 0.8, shadow: 0x2c141a }),
      veia: mat(0x3a2140, { gain: 0.9 }),
    },
    rock: {
      ...CRIMSON.mats.rock,
      carne: mat(0x642831, { shadow: 0x1e0812 }),
      carneEscura: mat(0x34131d, { shadow: 0x10060c }),
      tendao: mat(0x965e52, { shadow: 0x2a101a }),
      gengiva: mat(0x9a4a4c, { shadow: 0x2a0c18 }),
      gordura: mat(0x9a7456, { shadow: 0x30161c }),
      veia: mat(0x432646),
    },
  },
  front: { ...CRIMSON.front, carne: 0x3a161e, gengiva: 0x4a1e26, tendao: 0x4a2c2c, osso: 0x40343a, dentina: 0x33262a },
  light: {
    ...CRIMSON.light,
    tints: { ...FIRE, glass: [1.15, 0.26, 0.22], moon: [0.5, 0.68, 1], spore: [1.15, 0.72, 0.24], heart: [1.35, 0.24, 0.18] },
    ambient: [
      [0.44, 0.35, 0.44],
      [0.5, 0.41, 0.49],
      [0.58, 0.48, 0.56],
    ],
    wet: 0.85,
    fog: [0.5, 0.16, 0.16, 0.18],
    dust: [1, 0.55, 0.4],
  },
};

/** A Fundição: a mesma fortaleza, coberta de fuligem, com piso de chapas, passarelas de ferro e luz que vem de baixo */
export const FOUNDRY = {
  ...RUST,
  seed: 53,
  deck: 'iron',
  paving: { iron: true, min: 56, vary: 24 },
  wallGone: 0.035,
  mats: {
    props: rustProps,
    wall: { ...RUST.mats.wall, pedra: back(0x4a3430), pedraClara: back(0x5f4a44, 0.85), pedraUmida: back(0x352a2e) },
    rock: { ...RUST.mats.rock, pedra: mat(0x5c4238), pedraClara: mat(0x7e6658), pedraUmida: mat(0x443238) },
  },
  light: {
    ...RUST.light,
    ambient: [
      [0.5, 0.38, 0.4],
      [0.58, 0.45, 0.46],
      [0.66, 0.54, 0.54],
    ],
    fog: [0.62, 0.28, 0.12, 0.2],
    dust: [1.1, 0.6, 0.26],
  },
};
