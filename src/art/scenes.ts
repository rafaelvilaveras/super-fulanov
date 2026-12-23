import Phaser from 'phaser';

// Cenários prontos das fases da campanha: pedra, objetos e madeira desenhados por inteiro (não por tiles), com o mapa
// de normais que a luz por pixel usa. Gerados por scripts/gen-scenes.mjs em public/assets/scenes/<fase>/. As imagens são
// carregadas ao entrar na fase, e as da fase anterior saem da memória.

export type Rgb = [number, number, number];
/** Tipo de luz do cenário (a cor de cada um vem em `look.tints`) */
export type LightKind = 'torch' | 'candle' | 'ember' | 'glass';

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
  /** Névoa rasteira: cor e força */
  fog: [number, number, number, number];
  dust: Rgb;
}

export interface SceneData {
  look: SceneLook;
  /** Pedaços do cenário: [x, y] do canto; texturas <fase>/c<i> (cor) e <fase>/n<i> (normais) */
  chunks: [number, number][];
  /**
   * Luzes (x, y, raio, tipo, força) e chamas animadas (x, y da base, 0 = vela ou 1 = tocha). As que têm grupo no fim
   * começam apagadas: "cp-…" é o altar desse ponto de salvar; "x,y", o segredo que fica ali.
   */
  lights: [number, number, number, LightKind, number, string?][];
  flames: [number, number, number, string?][];
  /** Fachos de luz: x, y, largura, altura, inclinação (px até embaixo), força */
  shafts: [number, number, number, number, number, number][];
  /** Silhuetas na frente de tudo: quadro, x no mundo, y da vista em que encostam na borda da tela */
  front: [string, number, number][];
  /** Lugar de cada quadro da folha <fase>/front: [x, y, w, h] e a borda em que se apoia */
  frontFrames: Record<string, { box: [number, number, number, number]; edge: 'top' | 'bottom' }>;
  /** Blocos sólidos que não fazem sombra (túmulos): "x,y" em tiles */
  open: string[];
  /** Rocha que tapa cada segredo: canto do desenho; texturas <fase>/v<i> e <fase>/vn<i>; `at` = "x,y" do segredo */
  veils: { at: string; x: number; y: number }[];
}

/** Fases que já têm cenário pronto (as outras seguem com os tiles) */
const SCENE_ROOMS = ['cripta'];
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

/** O que serve a todos os cenários e a lista de peças de cada um (no carregamento do jogo) */
export function loadSceneBasics(scene: Phaser.Scene) {
  for (const key of [FITTINGS, `${FITTINGS}-n`]) scene.load.atlas(key, `assets/scenes/${key}.png`, `assets/scenes/${FITTINGS}.json`);
  for (const room of SCENE_ROOMS) scene.load.json(jsonKey(room), `assets/scenes/${room}/scene.json`);
}

/** Enfileira as imagens do cenário da fase (chamar no preload da cena) e tira da memória as das outras */
export function loadScene(scene: Phaser.Scene, room: string) {
  for (const other of SCENE_ROOMS) if (other !== room) dropScene(scene, other);
  const data = sceneData(scene, room);
  if (!data) return;
  const pieces = data.chunks.flatMap((_, i) => [`c${i}`, `n${i}`]);
  const veils = data.veils.flatMap((_, i) => [`v${i}`, `vn${i}`]);
  for (const name of ['far', 'mid', 'front', 'front-n', ...pieces, ...veils]) {
    const key = sceneTexture(room, name);
    if (!scene.textures.exists(key)) scene.load.image(key, `assets/scenes/${room}/${name}.png`);
  }
}

function dropScene(scene: Phaser.Scene, room: string) {
  const prefix = sceneTexture(room, '');
  for (const key of scene.textures.getTextureKeys()) if (key.startsWith(prefix)) scene.textures.remove(key);
}
