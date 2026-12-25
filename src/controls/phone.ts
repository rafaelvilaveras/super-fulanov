import type Phaser from 'phaser';
import { hushAudio } from '../systems/Mixer';
import { getSetting, setSetting } from '../systems/Settings';
import { stampText } from '../ui/type';
import { sendCommand } from './commands';
import { HANDHELD } from './device';

// O jogo num celular ou tablet: tela cheia e deitada, tela que não se apaga no meio da luta, pausa e silêncio quando ele sai do
// jogo, e a luz simples se o aparelho não acompanhar a completa.

const TURN_HINT = 'Gire o celular: a tela fica maior';
/** Menos quadros por segundo que isto, por duas janelas seguidas deste tamanho (ms), é lento demais para a luz completa */
const SLOW = { fps: 40, window: 4000, times: 2 } as const;

type Locking = ScreenOrientation & { lock?: (to: string) => Promise<void> };

/** Dá para pôr em tela cheia? (no iPhone, só pondo o jogo na Tela de Início) */
export const canFill = () => HANDHELD && document.fullscreenEnabled;
export const isFull = () => !!document.fullscreenElement;
/** Só responde a um toque de verdade */
export async function fill(on: boolean) {
  try {
    if (!on) return void (await document.exitFullscreen());
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as Locking).lock?.('landscape');
  } catch {
    // O navegador não deixa: segue na janela, em pé ou deitado
  }
}
/** iPhone fora da Tela de Início: a barra do navegador come parte da tela */
export const isIphone = /iPhone|iPod/.test(navigator.userAgent);
export const pinned = () =>
  matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone;

let lock: WakeLockSentinel | null = null;
/** A tela não se apaga enquanto a página está à vista */
async function stayAwake() {
  if (document.hidden || (lock && !lock.released)) return;
  lock = (await navigator.wakeLock?.request('screen').catch(() => null)) ?? null;
}

/** Em pé, dá para jogar, mas a imagem fica pequena: um aviso na faixa preta de cima */
function hintToTurn(game: Phaser.Game) {
  const el = document.createElement('canvas');
  Object.assign(el.style, {
    position: 'fixed',
    left: '50%',
    top: '9%',
    transform: 'translateX(-50%)',
    pointerEvents: 'none',
    imageRendering: 'pixelated',
    zIndex: '4',
    display: 'none',
  });
  document.body.append(el);
  let drawn = false;
  const check = () => {
    const upright = innerHeight > innerWidth * 1.1;
    drawn ||= upright && stampText(game, el, TURN_HINT);
    el.style.width = `${Math.min(innerWidth * 0.86, 340)}px`;
    el.style.display = upright && drawn ? '' : 'none';
    // As letras ainda estão chegando
    if (upright && !drawn) window.setTimeout(check, 500);
  };
  window.addEventListener('resize', check);
  check();
}

export function setupPhone(game: Phaser.Game) {
  if (!HANDHELD) return;
  hintToTurn(game);
  const first = () => {
    if (canFill() && !isFull() && !pinned()) void fill(true);
    void stayAwake();
  };
  window.addEventListener('touchend', first, { capture: true, once: true });
  document.addEventListener('visibilitychange', () => {
    hushAudio(document.hidden);
    if (document.hidden) sendCommand('pause');
    else void stayAwake();
  });
}

let time = 0;
let frames = 0;
let slow = 0;
/** A cada quadro de jogo: devolve true uma vez só, quando a luz completa pesa demais e ele passa para a simples */
export function easeLight(delta: number) {
  if (!HANDHELD || !getSetting('light') || getSetting('eased')) return false;
  time += delta;
  frames++;
  if (time < SLOW.window) return false;
  slow = (frames * 1000) / time < SLOW.fps ? slow + 1 : 0;
  time = frames = 0;
  if (slow < SLOW.times) return false;
  setSetting('light', false);
  setSetting('eased', true);
  return true;
}
