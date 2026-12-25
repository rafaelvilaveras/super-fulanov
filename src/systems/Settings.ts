import { DIFFICULTIES, RULES, type Difficulty } from '../data/difficulty';

// Preferências do jogador (guardadas no navegador), separadas do save da campanha e do perfil do PvP.
const KEY = 'super-fulanov:config';

/** Minimapa: inteiro, semitransparente ou escondido (só o botão fica na tela) */
export type MinimapMode = 'visible' | 'partial' | 'hidden';
export const MINIMAP_MODES: MinimapMode[] = ['visible', 'partial', 'hidden'];

interface Settings {
  minimap: MinimapMode;
  /** Sangue, manchas e pedaços; desligado, os acertos viram faíscas */
  blood: boolean;
  /** Luz completa (por pixel, com sombras) nas fases com cenário novo; desligada, a luz simples */
  light: boolean;
  /** O jogo já trocou a luz sozinho uma vez, num celular lento: dali em diante, só quem joga a muda */
  eased: boolean;
  /** Da campanha: vale na hora, também no meio da fase */
  difficulty: Difficulty;
  /** No controle e na tela do celular, a mira procura sozinha o inimigo mais perto; desligada, só o analógico direito mira */
  autoAim: boolean;
  /** Volumes de 0 a VOLUME_MAX (VOLUME_DEFAULT = o volume original do jogo) */
  volMaster: number;
  volMusic: number;
  volSfx: number;
}

export const VOLUME_MAX = 10;
/** Volume de referência: 8 = o volume original do jogo (o ganho é (v/8)²) */
export const VOLUME_DEFAULT = 8;
/** Música começa baixa (2); geral e efeitos no volume original */
const MUSIC_DEFAULT = 2;
export type VolumeKey = 'volMaster' | 'volMusic' | 'volSfx';

const DEFAULTS: Settings = {
  minimap: 'visible', blood: true, light: true, eased: false, difficulty: 'easy', autoAim: true, volMaster: VOLUME_DEFAULT, volMusic: MUSIC_DEFAULT, volSfx: VOLUME_DEFAULT,
};

const volume = (v: unknown, fallback = VOLUME_DEFAULT) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(VOLUME_MAX, Math.max(0, v))) : fallback;

function load(): Settings {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    return {
      minimap: MINIMAP_MODES.includes(data.minimap as MinimapMode) ? (data.minimap as MinimapMode) : DEFAULTS.minimap,
      blood: typeof data.blood === 'boolean' ? data.blood : DEFAULTS.blood,
      light: typeof data.light === 'boolean' ? data.light : DEFAULTS.light,
      eased: data.eased === true,
      difficulty: DIFFICULTIES.includes(data.difficulty as Difficulty) ? (data.difficulty as Difficulty) : DEFAULTS.difficulty,
      autoAim: typeof data.autoAim === 'boolean' ? data.autoAim : DEFAULTS.autoAim,
      volMaster: volume(data.volMaster),
      volMusic: volume(data.volMusic, MUSIC_DEFAULT),
      volSfx: volume(data.volSfx),
    };
  } catch {
    return { ...DEFAULTS };
  }
}

const settings = load();

export const getSetting = <K extends keyof Settings>(key: K): Settings[K] => settings[key];
/** O que muda na dificuldade escolhida */
export const rules = () => RULES[settings.difficulty];

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  settings[key] = value;
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Sem localStorage: vale só nesta sessão
  }
}
