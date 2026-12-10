const KEY = 'super-fulanov:save';
/** Versão do formato. Saves de outra versão são descartados (com aviso no título). */
export const SAVE_VERSION = 3;

/** O que já mudou numa fase (e as estatísticas dela) */
export interface LevelSave {
  /** Portões abertos */
  opened: string[];
  /** Paredes rachadas quebradas ("x,y" em tiles) */
  broken: string[];
  /** Coisas pegas (chaves, armas, "boss" = chefe vencido) */
  taken: string[];
  /** Cores das chaves em mãos */
  keys: string[];
  /** Segredos encontrados (ids) */
  secrets: string[];
  kills: number;
  /** Monstros do mapa já mortos ao menos uma vez ("x,y" do ponto); conta para os 100% */
  killed?: string[];
  /** Fechou 100% da fase (segredos + monstros): as armas dela subiram um nível */
  complete?: boolean;
  /** Tempo jogado na fase (ms) */
  timeMs: number;
}

export interface SaveData {
  v: typeof SAVE_VERSION;
  room: string;
  /** Spawn do checkpoint onde salvou (ou 'start', ao começar uma fase nova) */
  spawn: string;
  maxHp: number;
  powerups: string[];
  /** Armas pegas na campanha: id → munição */
  arsenal: Record<string, number>;
  levels: Record<string, LevelSave>;
  /** Blocos descobertos de cada sala (minimapa), codificados com encodeExplored */
  explored?: Record<string, string>;
  /** Volta do Novo Jogo+ (0 = primeira vez): inimigos mais fortes a cada volta */
  ngPlus?: number;
  /** Venceu o jogo nesta volta (libera o NOVO JOGO+ no título) */
  cleared?: boolean;
}

let discardedOld = false;

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<SaveData>;
    if (data.v !== SAVE_VERSION || typeof data.room !== 'string' || typeof data.maxHp !== 'number' || !Array.isArray(data.powerups)) {
      discardedOld = true; // de outra versão (ou corrompido): vale como jogo novo
      return null;
    }
    return {
      ...data,
      spawn: typeof data.spawn === 'string' ? data.spawn : 'save',
      arsenal: data.arsenal ?? {},
      levels: data.levels ?? {},
    } as SaveData;
  } catch {
    return null; // save corrompido ou localStorage indisponível
  }
}

/** Havia um save de versão antiga que foi ignorado? (o título avisa uma vez) */
export function takeDiscardNotice() {
  loadSave();
  const was = discardedOld;
  discardedOld = false;
  return was;
}

export function writeSave(data: Omit<SaveData, 'v'>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: SAVE_VERSION, ...data }));
  } catch {
    // Sem localStorage (modo privado etc.): o jogo segue sem salvar
  }
}

/**
 * Fases já alcançadas no save: todas até a mais adiantada em que o jogador entrou (as fases ficam em `levels`
 * ao entrar; a sala do save também conta). O cheat LIBERARFASES libera todas.
 */
export function unlockedPhases(campaign: readonly string[]): Set<string> {
  if (allPhasesUnlocked()) return new Set(campaign);
  const save = loadSave();
  // Sem save: só a primeira fase
  if (!save) return new Set(campaign.slice(0, 1));
  const reached = [save.room, ...Object.keys(save.levels)].map((k) => campaign.indexOf(k));
  const last = Math.max(-1, ...reached);
  return new Set(campaign.slice(0, last + 1));
}

/** Cheat LIBERARFASES: fica gravado à parte (não some com NOVO JOGO; NOCHEAT desliga) */
const UNLOCK_KEY = 'super-fulanov:unlock-all';
export function allPhasesUnlocked() {
  try {
    return localStorage.getItem(UNLOCK_KEY) === '1';
  } catch {
    return false;
  }
}
export function setAllPhasesUnlocked(on: boolean) {
  try {
    if (on) localStorage.setItem(UNLOCK_KEY, '1');
    else localStorage.removeItem(UNLOCK_KEY);
  } catch {
    // sem localStorage: o cheat não fica
  }
}

export function clearSave() {
  discardedOld = false;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // idem
  }
}
