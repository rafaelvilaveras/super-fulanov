import Phaser from 'phaser';

// Com o que se joga agora: teclado e mouse, controle ou os dedos na tela. Vale o último que se usou; quem mostra teclas ou
// desenha a mira troca junto.

export type Device = 'mouse' | 'pad' | 'touch';

/** Celular ou tablet: o apontador principal é o dedo */
export const HANDHELD = matchMedia('(pointer: coarse)').matches;
/** Para voltar do controle ao mouse, ele precisa andar tanto (px) sem parar por este tempo (ms): um esbarrão na mesa não conta */
const NUDGE = { travel: 18, pause: 250 } as const;

let now: Device = HANDHELD ? 'touch' : 'mouse';
const bus = new Phaser.Events.EventEmitter();

export const device = () => now;
export function useDevice(to: Device) {
  if (to === now) return;
  now = to;
  bus.emit('change', to);
}

/** Avisa a cena quando ele troca de aparelho; o que devolve desliga o aviso */
export function onDevice(scene: Phaser.Scene, fn: (to: Device) => void) {
  bus.on('change', fn);
  const off = () => void bus.off('change', fn);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
  return off;
}

/** Antes de todo mundo (captura): quando o jogo recebe o toque ou a tecla, já sabe de onde veio */
export function watchDevices() {
  let travel = 0;
  let last = 0;
  window.addEventListener('pointerdown', (e) => useDevice(e.pointerType === 'mouse' ? 'mouse' : 'touch'), true);
  window.addEventListener(
    'pointermove',
    (e) => {
      if (now === 'mouse' || e.pointerType !== 'mouse') return;
      if (e.timeStamp - last > NUDGE.pause) travel = 0;
      last = e.timeStamp;
      travel += Math.abs(e.movementX) + Math.abs(e.movementY);
      if (travel > NUDGE.travel) useDevice('mouse');
    },
    true,
  );
  // As teclas do telefone (volume, voltar) não têm código
  window.addEventListener('keydown', (e) => e.code && useDevice('mouse'), true);
}
