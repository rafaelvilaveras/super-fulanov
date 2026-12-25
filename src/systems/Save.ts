import { ACT2 } from '../data/rooms';
import { WEAPONS, type WeaponId } from '../data/weapons';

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
  /** Lições da fase (systems/Signs.ts): cumprida, ou ainda à espera no canto da tela */
  lessons?: Record<string, boolean>;
}

export interface SaveData {
  v: typeof SAVE_VERSION;
  room: string;
  /** Spawn do checkpoint onde salvou (ou 'start', ao começar uma fase nova) */
  spawn: string;
  maxHp: number;
  powerups: string[];
  /** Armas pegas na campanha, dos dois atos: id → munição (infinita vira null no JSON) */
  arsenal: Record<string, number | null>;
  levels: Record<string, LevelSave>;
  /** Blocos descobertos de cada sala (minimapa), codificados com encodeExplored */
  explored?: Record<string, string>;
  /** Volta do Novo Jogo+ (0 = primeira vez): inimigos mais fortes a cada volta */
  ngPlus?: number;
  /** Venceu o jogo nesta volta (libera o NOVO JOGO+ no título) */
  cleared?: boolean;
  /** Já é do tempo das lâminas; sem esta marca, o Ato 2 do save ainda tem magias (fromSpells) */
  blades?: true;
}

/** Magias do Ato 2 até a v0.13 (usavam os ids das armas de fogo) e o que ficou no lugar de cada uma nos mapas */
const SPELLS: Record<string, WeaponId> = {
  saw: 'greatsword', shotgun: 'claw', mg: 'twins', grenade: 'maul', lightning: 'tentacle', rail: 'partisan',
  dshotgun: 'scythe', rocket: 'maw', plasma: 'gland', disintegrator: 'roundel',
};
/** Save de antes das lâminas: as magias viram o que ficou no lugar delas, e as armas do Ato 1, que ele perdia ao mudar de ato, voltam */
function fromSpells(save: SaveData): SaveData {
  const inAct2 = ACT2.includes(save.room) && save.powerups.includes('act2');
  const arsenal: SaveData['arsenal'] = {};
  const give = (id: string | undefined, ammo: number | null = null) => {
    if (id && id in WEAPONS) arsenal[id] = ammo ?? arsenal[id] ?? (Number.isFinite(WEAPONS[id as WeaponId].startAmmo) ? WEAPONS[id as WeaponId].startAmmo : null);
  };
  for (const [room, level] of Object.entries(save.levels)) {
    const spells = ACT2.includes(room);
    level.taken = level.taken.map((taken) => {
      const [, id, at] = taken.match(/^weapon:(.+)@(.+)$/) ?? [];
      if (!id) return taken;
      give(spells ? SPELLS[id] : id);
      return spells ? `weapon:${SPELLS[id] ?? id}@${at}` : taken;
    });
  }
  for (const [id, ammo] of Object.entries(save.arsenal)) if (inAct2) give(SPELLS[id]); else give(id, ammo);
  return { ...save, arsenal, powerups: save.powerups.map((id) => (id.startsWith('mkm-') ? `mk-${SPELLS[id.slice(4)]}` : id)), blades: true };
}

/** Na v1.0, a quarta forma do braço era o Poder roubado: virou a Glândula, e quem cospe os golpes roubados é a Bocarra */
function fromStolen(save: SaveData): SaveData {
  const renamed = (id: string) => id.replace(/^(weapon:|mk-)stolen(?=@|$)/, '$1gland');
  const { stolen, ...arsenal } = save.arsenal;
  if (stolen !== undefined) arsenal.gland ??= stolen;
  for (const level of Object.values(save.levels)) level.taken = level.taken.map(renamed);
  return { ...save, arsenal, powerups: save.powerups.map(renamed) };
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
    const save = {
      ...data,
      spawn: typeof data.spawn === 'string' ? data.spawn : 'save',
      arsenal: data.arsenal ?? {},
      levels: data.levels ?? {},
    } as SaveData;
    return fromStolen(save.blades ? save : fromSpells(save));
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

export function writeSave(data: Omit<SaveData, 'v' | 'blades'>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...data, v: SAVE_VERSION, blades: true }));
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
