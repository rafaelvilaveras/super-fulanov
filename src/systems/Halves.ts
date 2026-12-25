import Phaser from 'phaser';
import { Turning } from '../art/turning';
import { lightingOf } from './Lighting';
import { fxOf } from './Fx';
import { getSetting } from './Settings';

/** Quanto as metades ficam no chão (ms) e quando começam a piscar */
const LIFE = 2600;
const BLINK = 2100;
const GRAVITY = 1100;
/** Carne no corte, da clara à escura */
const RAW = [0xd8404a, 0x9a1c2a, 0x5c0e1c];

/**
 * Parte ao meio um monstro que acabou de morrer, na linha do golpe (`angle`, radianos): cada metade voa para um lado, gira
 * e cai. Com o sangue desligado, nada acontece (ele só some). Devolve se partiu.
 */
export function cleave(
  corpse: Phaser.GameObjects.Sprite,
  center: { x: number; y: number },
  angle: number,
  push: number,
  solid: (x: number, y: number) => boolean,
) {
  if (!getSetting('blood')) return false;
  const { scene } = corpse;
  const [left, top] = [corpse.x - corpse.width * corpse.originX, corpse.y - corpse.height * corpse.originY];
  const pivot = { x: Math.round(center.x - left), y: Math.round(center.y - top) };
  // Distância com sinal até a linha do corte
  const [nx, ny] = [-Math.sin(angle), Math.cos(angle)];
  for (const s of [-1, 1]) {
    const half = new Turning(scene, corpse, pivot, (x, y) => {
      const d = ((x - pivot.x) * nx + (y - pivot.y) * ny) * s;
      return d < 0 ? false : d < 2.6 ? RAW[Math.min(2, Math.floor(d + Math.random() * 1.2))] : true;
    });
    lightingOf(scene)?.shade?.(half.image);
    fall(
      scene,
      half,
      center,
      {
        vx: push * (s < 0 ? 0.95 : 0.35) + Phaser.Math.Between(-20, 20),
        vy: s < 0 ? -330 : -120,
        spin: (s < 0 ? 6 : -2) * Math.sign(push || 1),
      },
      solid,
    );
  }
  corpse.setVisible(false);
  return true;
}

function fall(
  scene: Phaser.Scene,
  half: Turning,
  from: { x: number; y: number },
  v: { vx: number; vy: number; spin: number },
  solid: (x: number, y: number) => boolean,
) {
  const fx = fxOf(scene);
  let [x, y, turn, last] = [from.x, from.y, 0, 0];
  let resting = false;
  scene.time.delayedCall(LIFE, () => half.destroy());
  fx?.pixels.paint('matter', LIFE, (_pen, _k, t) => {
    const delta = t - last;
    last = t;
    if (!half.image.scene) return;
    if (!resting) {
      const dt = Math.min(delta, 40) / 1000;
      v.vy += GRAVITY * dt;
      if (solid(x + v.vx * dt + Math.sign(v.vx) * 6, y)) v.vx *= -0.3;
      x += v.vx * dt;
      const next = y + v.vy * dt;
      if (v.vy > 0 && solid(x, next + 9)) {
        fx.chips(x, y + 6, RAW, 5, { speed: [40, 130] });
        if (v.vy < 220) resting = true;
        v.vy *= -0.24;
        v.vx *= 0.5;
        v.spin *= 0.4;
      } else y = next;
      turn += v.spin * dt;
      if (Math.random() < 0.3) fx.chips(x, y, RAW, 1, { speed: [5, 50] });
    }
    half.turn(turn);
    half.image.setPosition(Math.round(x), Math.round(y)).setVisible(t < BLINK || Math.floor(t / 60) % 2 === 0);
  });
}
