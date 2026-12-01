import { SKINS } from '../art/sprites';

const KEY = 'super-fulanov:perfil';
export const NAME_MAX = 10;

/** Nome e cor do jogador no PvP (guardados no navegador) */
export interface Profile {
  name: string;
  /** Índice em SKINS */
  skin: number;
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

export const validSkin = (skin: unknown): skin is number =>
  typeof skin === 'number' && Number.isInteger(skin) && skin >= 0 && skin < SKINS.length;

export function loadProfile(): Profile {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Profile>;
    return { name: cleanName(data.name) || 'JOGADOR', skin: validSkin(data.skin) ? data.skin : 0 };
  } catch {
    return { name: 'JOGADOR', skin: 0 };
  }
}

export function saveProfile(profile: Profile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    // Sem localStorage: vale só nesta sessão
  }
}
