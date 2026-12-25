// A estante da música: os trechos gravados (public/assets/music/, feitos por pnpm gen:music) são baixados e abertos aqui, na
// ordem em que fazem falta, até o limite de memória. Funciona antes de o navegador liberar o áudio.

import { HANDHELD } from '../controls/device';
import { RATE } from './baker';

const DIR = 'assets/music/';
/** Memória para os trechos abertos (uma fase inteira ocupa uns 80 MB); menos no celular e em computador com pouca */
const LIMIT = HANDHELD || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4 ? 52 << 20 : 112 << 20;
/** Por quantos segundos, no máximo, um trecho ainda soa depois do último compasso */
export const TAIL = 5.2;
/** Trechos sendo abertos ao mesmo tempo */
const HANDS = 2;

interface Theme {
  act: 1 | 2;
  /** Semitons acima de Ré menor */
  key: number;
  /** Amostras por tempo, tempos por compasso e compassos de cada trecho */
  parts: Record<string, [beat: number, beats: number, bars: number]>;
}
/** Um trecho de uma música */
export type Cut = [theme: string, part: string];

let catalog: Record<string, Theme> | null = null;
let asked = false;
/** Abertos e a caminho (null) */
const shelf = new Map<string, AudioBuffer | null>();
let wanted: string[] = [];
let busy = 0;
const decoder = new OfflineAudioContext(2, 1, RATE);

export const themeOf = (name: string): Theme | undefined => catalog?.[name];

/** Segundos de um tempo, de um compasso e do trecho inteiro, sem a cauda */
export function measure([theme, part]: Cut) {
  const [samples, beats, bars] = catalog![theme].parts[part];
  const beat = samples / RATE;
  return { beat, bar: beat * beats, length: beat * beats * bars };
}

/** O trecho, se já estiver aberto */
export const cutOf = (cut: Cut) => shelf.get(cut.join('-')) ?? null;

/** O que fica na estante, do mais urgente para o menos; o resto sai */
export function stock(list: Cut[]) {
  if (!catalog) return void openCatalog();
  let room = LIMIT;
  wanted = [];
  for (const cut of list) {
    if (!catalog[cut[0]]?.parts[cut[1]]) continue;
    room -= (measure(cut).length + TAIL) * RATE * 8;
    if (room < 0) break;
    wanted.push(cut.join('-'));
  }
  for (const name of shelf.keys()) if (!wanted.includes(name)) shelf.delete(name);
  for (let i = busy; i < HANDS; i++) void bring();
}

async function openCatalog() {
  if (asked) return;
  asked = true;
  try {
    catalog = await (await fetch(`${DIR}music.json`)).json();
  } catch (e) {
    console.warn('[música] sem catálogo, o jogo segue calado:', e);
  }
}

/** Uma mão: abre o que falta, na ordem, até não faltar nada */
async function bring() {
  busy++;
  for (let name; (name = wanted.find((n) => !shelf.has(n)));) {
    shelf.set(name, null);
    try {
      const file = await fetch(`${DIR}${name}.ogg`);
      const sound = await decoder.decodeAudioData(await file.arrayBuffer());
      // Enquanto vinha, pode ter deixado de fazer falta
      if (shelf.has(name)) shelf.set(name, sound);
    } catch (e) {
      // Continua marcado como a caminho, para não tentar sem parar
      console.warn(`[música] ${name} não abriu:`, e);
    }
  }
  busy--;
}

/** Para medir: o que está aberto, o que está a caminho e quanto ocupa (MB) */
export function shelfReport() {
  const names = (open: boolean) => [...shelf].filter(([, sound]) => !!sound === open).map(([name]) => name);
  const bytes = [...shelf.values()].reduce((sum, s) => sum + (s ? s.length * s.numberOfChannels * 4 : 0), 0);
  return { open: names(true), coming: names(false), mb: Math.round(bytes / 1048576) };
}
