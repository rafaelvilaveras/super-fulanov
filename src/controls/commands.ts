import Phaser from 'phaser';
import { pads, type PadButton } from './pads';

// As ordens que as telas entendem, venham das setas do teclado ou do controle.

/** `menu`: o botão de pausa do controle, que cada tela entende do seu jeito; `pause`: só abre a pausa */
export type Command = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'menu' | 'pause';

const KEYS: Record<string, Command> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Enter: 'ok',
  Space: 'ok',
  KeyZ: 'ok',
  Escape: 'back',
};
const BUTTONS: Partial<Record<PadButton, Command>> = { a: 'ok', b: 'back', menu: 'menu' };
/** Direção segurada: espera antes de repetir, e de quanto em quanto (ms) */
const REPEAT = { wait: 380, every: 110 } as const;
/** Analógico nas telas: quanto precisa ser empurrado para valer uma seta, e para deixar de valer */
const PUSH = { on: 0.6, off: 0.4 } as const;

const { SHUTDOWN } = Phaser.Scenes.Events;
const bus = new Phaser.Events.EventEmitter();
let heading: Command | null = null;
let left = 0;

/** A cena recebe as ordens enquanto está rodando; `repeat` = tecla ou direção segurada. O que devolve desliga */
export function onCommand(scene: Phaser.Scene, fn: (command: Command, repeat: boolean) => void) {
  const key = (e: KeyboardEvent) => void (e.code in KEYS && fn(KEYS[e.code], e.repeat));
  const pad = (command: Command, repeat: boolean) => void (scene.sys.canInput() && fn(command, repeat));
  const off = () => {
    scene.input.keyboard?.off('keydown', key);
    bus.off('command', pad);
    scene.events.off(SHUTDOWN, off);
  };
  scene.input.keyboard!.on('keydown', key);
  bus.on('command', pad);
  scene.events.once(SHUTDOWN, off);
  return off;
}

/** Uma ordem que não vem de tecla nem de botão do controle (os botões na tela, o controle que se desligou) */
export const sendCommand = (command: Command) => void bus.emit('command', command, false);

/** Para onde o direcional ou o analógico esquerdo aponta */
function direction(): Command | null {
  for (const d of ['up', 'down', 'left', 'right'] as const) if (pads.held(d)) return d;
  const { x, y, force } = pads.left;
  if (force < (heading ? PUSH.off : PUSH.on)) return null;
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up';
}

/** Depois de ler o controle, a cada quadro: transforma os botões em ordens */
export function sendCommands(delta: number) {
  for (const [button, command] of Object.entries(BUTTONS)) if (pads.pressed(button as PadButton)) bus.emit('command', command, false);
  const to = direction();
  if (to !== heading) {
    heading = to;
    left = REPEAT.wait;
    if (to) bus.emit('command', to, false);
  } else if (to && (left -= delta) <= 0) {
    left = REPEAT.every;
    bus.emit('command', to, true);
  }
}
