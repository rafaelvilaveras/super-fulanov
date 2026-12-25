import Phaser from 'phaser';
import { ARENAS } from '../data/rooms';

// Cenários prontos das fases, das arenas e do treino: pedra, objetos e madeira desenhados por inteiro (não por tiles), com o mapa
// de normais que a luz por pixel usa. Gerados por scripts/gen-scenes.mjs em public/assets/scenes/<fase>/. As imagens são
// carregadas ao entrar na fase, e as da fase anterior saem da memória.

export type Rgb = [number, number, number];
/** Tipo de luz do cenário (a cor de cada um vem em `look.tints`; a fase só traz a dos que usa) */
export type LightKind = 'torch' | 'candle' | 'ember' | 'spore' | 'glass' | 'moon' | 'heart' | 'sun' | 'magma' | 'polyp';

/** Folhas animadas de líquido (scripts/art/scene/liquids.mjs): lava (e ácido) e quedas, que se empilham e acabam num respingo */
export const LAVA = { w: 128, h: 74, frames: 16, surface: 10 };
export const FALL = { w: 28, h: 64, frames: 8 };
export const SPLASH = { w: 56, h: 26, frames: 8 };
export const FALL_KINDS = ['metal', 'water', 'blood'] as const;
export type FallKind = (typeof FALL_KINDS)[number];

export interface SceneLook {
  /** Cor de cada tipo de luz */
  tints: Record<LightKind, Rgb>;
  /** Luz ambiente em cada plano: parede do fundo, meio, chão e personagens */
  ambient: [Rgb, Rgb, Rgb];
  /** Tom da paisagem atrás do cenário */
  far: Rgb;
  /** Correção de cor e escurecimento das bordas da tela */
  grade: Rgb;
  vignette: number;
  /** Brilho de pedra molhada (0 = seca) */
  wet: number;
  shaft: Rgb;
  /** Cor dos fachos de sol (os marcados em `SceneData.shafts`) */
  sunShaft?: Rgb;
  /** Névoa rasteira: cor e força */
  fog: [number, number, number, number];
  dust: Rgb;
  /** Fases com água */
  water?: WaterLight;
  /** Fases ao ar livre com tempo ruim (systems/Weather.ts) */
  weather?: WeatherLook;
  /** Folhas soltas no vento (systems/Leaves.ts) */
  leaves?: LeafLook;
}

export interface LeafLook {
  /** Quantas em volta da vista */
  count: number;
  /** Para o lado (positivo = para a direita) e para baixo, em px/s */
  wind: number;
  fall: number;
  colors: number[];
}

export interface WeatherLook {
  /** Quantidade de chuva (1 = chuva forte) */
  rain: number;
  /** Quanto a chuva anda para o lado a cada px que cai (negativo = para a esquerda) */
  wind: number;
  /** Entre um relâmpago e outro (s); sem isto, não relampeja */
  storm?: [number, number];
  /** Linha do horizonte na imagem `far`: o raio cai até ali */
  horizon: number;
  /** Linha do mundo até onde também se vê a chuva ao longe, por trás do cenário (vidraças) */
  behind?: number;
}

/** Luz debaixo d'água */
export interface WaterLight {
  /** O que sobra de cada cor no fundo */
  deep: Rgb;
  /** Rede de luz que dança nas paredes perto da superfície */
  caustic: Rgb;
  /** Cor da água contra a luz, somada por cima */
  haze: Rgb;
  /** Altura da ondulação de sempre (px) */
  swell?: number;
}

/** Do que é feito um objeto solto: como se parte e como soa */
export type Stuff = 'wood' | 'clay' | 'iron' | 'glass' | 'wax' | 'bone' | 'stone' | 'cloth' | 'flesh' | 'plant';
/** Desenho na folha <fase>/objects (cor) e <fase>/objects-n (normais): x, y, largura, altura e o ponto de apoio nele */
export type LooseFrame = [x: number, y: number, w: number, h: number, ox: number, oy: number];
export interface LooseKind {
  whole: LooseFrame;
  /** Sem matéria: não quebra (só foi pintado na frente de um que quebra) */
  stuff?: Stuff;
  /** Dano que aguenta; sem isto, qualquer golpe basta */
  tough?: number;
  /** Harpa, cravo: as cordas cantam a cada golpe */
  strings?: 1;
  /** Cores das lascas, da mais clara à mais escura */
  tones?: number[];
  /** Sombra na parede */
  shade?: LooseFrame;
  /** Cacos: o meio, a partir do apoio, e o lugar na folha (x, y, w, h) do desenho reto e do girado 45° */
  shards?: [dx: number, dy: number, x: number, y: number, w: number, h: number, tx: number, ty: number, tw: number, th: number][];
}
/** Um objeto no lugar: `x, y` = o apoio dele no mundo */
export interface LooseThing {
  kind: number;
  x: number;
  y: number;
  flip?: 1;
  /** Há parede atrás: faz sombra nela */
  wall?: 1;
  /** Está em cima deste outro e cai com ele */
  on?: number;
  /** As luzes e as chamas dele, em `lights` e `flames` */
  lights?: number[];
  flames?: number[];
}

/** A voz (e o jeito de balançar) de um objeto grande que responde a um golpe */
export type SwingVoice = 'bell' | 'gong' | 'chandelier' | 'cage' | 'censer' | 'lantern' | 'buoy' | 'horn' | 'anvil' | 'organ' | 'clock';
/** Desenhos na folha <fase>/swings: um quadro para cada inclinação, com o apoio no eixo em que ele balança */
export interface SwingKind {
  voice: SwingVoice;
  /** Sino: o tamanho (dá a nota e o ritmo) */
  size?: number;
  /** Graus de cada quadro (positivo = a parte de baixo vai para a direita); um só: não balança */
  tilts: number[];
  frames: LooseFrame[];
  /** Sombra de cada um na parede */
  shades: LooseFrame[];
  clapper?: { tilts: number[]; frames: LooseFrame[] };
}
/** Um deles no lugar: `x, y` = o eixo no mundo */
export interface SwingThing {
  kind: number;
  x: number;
  y: number;
  /** Até onde balança sem entrar na rocha (graus) */
  most: number;
  flip?: 1;
  wall?: 1;
  /** A corrente: lugar na folha e o comprimento, do teto ao eixo */
  cord?: [x: number, y: number, w: number, h: number, long: number];
  lights?: number[];
  flames?: number[];
}

export interface SceneData {
  look: SceneLook;
  /** Pedaços do cenário: [x, y] do canto; texturas <fase>/c<i> (cor) e <fase>/n<i> (normais) */
  chunks: [number, number][];
  /**
   * Luzes (x, y, raio, tipo, força) e chamas animadas (x, y da base, 0 = vela ou 1 = tocha). As que têm grupo no fim
   * começam apagadas: "cp-…" é o altar desse ponto de salvar; "x,y", o segredo que fica ali; outro nome, um portão.
   */
  lights: [number, number, number, LightKind, number, string?][];
  flames: [number, number, number, string?][];
  /** Quedas de líquido: x do meio, topo, base e o que cai; atrás dos vãos ou, com 1 no fim, na frente da parede */
  falls: [number, number, number, FallKind, 1?][];
  /** Fachos de luz: x, y, largura, altura, inclinação (px até embaixo), força; com 1 no fim, de sol */
  shafts: [number, number, number, number, number, number, 1?][];
  /** Silhuetas na frente de tudo: quadro, x no mundo, y da vista em que encostam na borda da tela */
  front: [string, number, number][];
  /** Lugar de cada quadro da folha <fase>/front: [x, y, w, h] e a borda em que se apoia */
  frontFrames: Record<string, { box: [number, number, number, number]; edge: 'top' | 'bottom' }>;
  /** Blocos sólidos que não fazem sombra (túmulos, céu): "x,y" em tiles */
  open: string[];
  /** Farol que se acende (systems/Beacon.ts): centro da lente e o portão que o acende ao abrir */
  beacon?: [x: number, y: number, group: string];
  /** Trecho da paisagem do meio (px dela: x0, y0, x1, y1) em que a água pintada desce (systems/Cataract.ts) */
  flow?: [number, number, number, number];
  /** Há a paisagem de baixo d'água (<fase>/deep) */
  deep?: boolean;
  /**
   * Faixas de nuvem que andam (systems/CloudSea.ts), <fase>/m<i>: linha de cima com a câmera no alto, quanto anda com ela (1 =
   * como o chão), vento (px/s) e, com 1 no fim, na frente dos personagens
   */
  mists?: [top: number, speed: number, wind: number, ahead?: 1][];
  /**
   * Rocha que tapa cada segredo: canto do desenho; texturas <fase>/v<i> e <fase>/vn<i>; `at` = "x,y" do segredo; `cells` =
   * blocos cobertos ("x,y" em tiles), com as paredes falsas da entrada.
   */
  veils: { at: string; x: number; y: number; cells: string[] }[];
  /**
   * Paredes que se quebram (rachada, coral), por cima do vão já aberto: texturas <fase>/k<i> e <fase>/kn<i>; com `glow`,
   * <fase>/kg<i> é o brilho das fendas.
   */
  patches: { x: number; y: number; cells: string[]; glow: boolean }[];
  /** Partes vivas (systems/LivingWalls.ts): x, y do centro e a folha de quadros, <fase>/l<i> e <fase>/ln<i> (normais) */
  living: [number, number, number][];
  livingSheets: { kind: 'eye' | 'heart'; frame: [number, number] }[];
  /** Objetos que quebram (systems/Clutter.ts), na ordem em que se cobrem */
  objects?: { kinds: LooseKind[]; things: LooseThing[] };
  /** Objetos grandes que respondem a um golpe (systems/Swings.ts) e as peças pintadas na parede que só têm voz: x, y, w, h */
  swings?: { kinds: SwingKind[]; things: SwingThing[] };
  chimes?: [voice: SwingVoice, x: number, y: number, w: number, h: number][];
}

/** Fases e arenas com cenário pronto (os outros mapas são desenhados com os tiles) */
const SCENE_ROOMS = [
  ...['campo', 'cripta', 'masmorras', 'catedral', 'fosso', 'fundicao', 'claustro', 'covil'],
  ...['ressaca', 'porto', 'canais', 'mercado', 'farol', 'cisternas', 'palacio', 'fenda'],
  ...['ruinas', 'profunda', 'arena-01', 'training'],
];
export const hasScene = (room: string) => SCENE_ROOMS.includes(room);

const jsonKey = (room: string) => `cena-${room}`;
/** Texturas de um cenário (mesma chave do arquivo) */
export const sceneTexture = (room: string, name: string) => `cena/${room}/${name}`;
export const sceneData = (scene: Phaser.Scene, room: string) =>
  hasScene(room) ? (scene.cache.json.get(jsonKey(room)) as SceneData | undefined) : undefined;

/** Portão, alavanca, olho rúnico, chave, plataforma de salto e altar (scripts/art/scene/fittings.mjs) */
export const FITTINGS = 'fittings';
/** Onde ficam as velas do altar, a partir do apoio dele */
export const altarCandles = (scene: Phaser.Scene) => (scene.textures.get(FITTINGS).customData as { candles: [number, number][] }).candles;

/** Cartão-postal de uma arena (scripts/art/scene/postcard.mjs) */
export const postcardOf = (arena: string) => `postal-${arena}`;

/** O que serve a todos os cenários e a lista de peças de cada um (no carregamento do jogo) */
export function loadSceneBasics(scene: Phaser.Scene) {
  for (const key of [FITTINGS, `${FITTINGS}-n`]) scene.load.atlas(key, `assets/scenes/${key}.png`, `assets/scenes/${FITTINGS}.json`);
  for (const room of SCENE_ROOMS) scene.load.json(jsonKey(room), `assets/scenes/${room}/scene.json`);
  for (const { key } of ARENAS) scene.load.image(postcardOf(key), `assets/scenes/${key}/card.png`);
}

/** Imagens de um cenário; nas folhas animadas, com o tamanho do quadro */
function sceneFiles(room: string, data: SceneData) {
  const pairs = (list: unknown[], color: string, normals: string) => list.flatMap((_, i) => [`${color}${i}`, `${normals}${i}`]);
  const names = ['far', 'mid', ...pairs(data.chunks, 'c', 'n'), ...pairs(data.veils, 'v', 'vn'), ...pairs(data.patches, 'k', 'kn')];
  data.patches.forEach((p, i) => p.glow && names.push(`kg${i}`));
  data.mists?.forEach((_, i) => names.push(`m${i}`));
  if (data.deep) names.push('deep');
  if (data.objects) names.push('objects', 'objects-n');
  if (data.swings) names.push('swings', 'swings-n');
  if (data.front.length) names.push('front', 'front-n');
  const file = (name: string, frame?: [number, number]) => ({ key: sceneTexture(room, name), url: `assets/scenes/${room}/${name}.png`, frame });
  const sheets = data.livingSheets.flatMap(({ frame }, i) => [file(`l${i}`, frame), file(`ln${i}`, frame)]);
  return [...names.map((name) => file(name)), ...sheets];
}

/** Enfileira as imagens do cenário da fase (chamar no preload da cena) e tira da memória as das outras */
export function loadScene(scene: Phaser.Scene, room: string) {
  for (const other of SCENE_ROOMS) if (other !== room) dropScene(scene, other);
  const data = sceneData(scene, room);
  if (!data) return;
  for (const { key, url, frame } of sceneFiles(room, data)) {
    if (scene.textures.exists(key)) continue;
    if (frame) scene.load.spritesheet(key, url, { frameWidth: frame[0], frameHeight: frame[1] });
    else scene.load.image(key, url);
  }
}

/** Só baixa os arquivos do cenário, sem criar texturas: quando a partida começar, o navegador já os tem */
export function warmScene(scene: Phaser.Scene, room: string) {
  const data = sceneData(scene, room);
  if (!data) return;
  for (const { url } of sceneFiles(room, data))
    void fetch(url, { priority: 'low' })
      .then((answer) => answer.blob())
      .catch(() => undefined);
}

function dropScene(scene: Phaser.Scene, room: string) {
  const prefix = sceneTexture(room, '');
  for (const key of scene.textures.getTextureKeys()) if (key.startsWith(prefix)) scene.textures.remove(key);
}
