const KEY = 'super-fulanov:save';

export interface SaveData {
  room: string;
  maxHp: number;
  powerups: string[];
  /** Blocos descobertos de cada sala (minimapa), codificados com encodeExplored */
  explored?: Record<string, string>;
}

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<SaveData>;
    if (typeof data.room !== 'string' || typeof data.maxHp !== 'number' || !Array.isArray(data.powerups)) return null;
    return data as SaveData;
  } catch {
    return null; // save corrompido ou localStorage indisponível
  }
}

export function writeSave(data: SaveData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Sem localStorage (modo privado etc.): o jogo segue sem salvar
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // idem
  }
}
