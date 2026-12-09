import { MODELS, SKINS } from '../art/sprites';
import { ARENAS } from '../data/rooms';

const KEY = 'super-fulanov:perfil';
export const NAME_MAX = 10;

/** Nome, modelo e cor do jogador no PvP (guardados no navegador) */
export interface Profile {
  name: string;
  /** Índice em SKINS */
  skin: number;
  /** Índice em MODELS */
  model: number;
  /** Índice em ARENAS (mapa escolhido ao criar partida ou jogar solo) */
  arena: number;
}

/** Só letras, números e espaço; maiúsculas; no máximo NAME_MAX caracteres */
export function cleanName(name: unknown) {
  const s = typeof name === 'string' ? name : '';
  return s
    .toUpperCase()
    .replace(/[^A-Z0-9À-Ú ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NAME_MAX);
}

const validIndex = (n: unknown, length: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < length;

export const validSkin = (skin: unknown): skin is number => validIndex(skin, SKINS.length);
export const validModel = (model: unknown): model is number => validIndex(model, MODELS.length);

export function loadProfile(): Profile {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Profile>;
    return {
      name: cleanName(data.name) || 'JOGADOR',
      skin: validSkin(data.skin) ? data.skin : 0,
      model: validModel(data.model) ? data.model : 0,
      arena: validIndex(data.arena, ARENAS.length) ? data.arena : 0,
    };
  } catch {
    return { name: 'JOGADOR', skin: 0, model: 0, arena: 0 };
  }
}

export function saveProfile(profile: Profile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    // Sem localStorage: vale só nesta sessão
  }
}
