import Phaser from 'phaser';
import { WEAPON_PIVOT, weaponTexture } from '../art/sprites';
import { PLAYER } from '../config';
import type { WeaponId } from '../data/weapons';

/** Desenha os outros jogadores este tanto no passado, para sempre ter dois snapshots entre os quais interpolar */
const INTERP_MS = 100;
const BUFFER = 12;

interface Sample {
  t: number;
  x: number;
  y: number;
  aim: number;
}

export interface RemoteState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  aim: number;
  alive: boolean;
  facingRight: boolean;
  crouch: boolean;
  ground: boolean;
  weapon: WeaponId;
  invisible: boolean;
  /** Proteção ao renascer: pisca */
  protect: boolean;
}

/** Outro jogador visto pelo cliente: só imagem, movida pelos snapshots do host (sem física). */
export class RemotePlayer extends Phaser.GameObjects.Sprite {
  private gun: Phaser.GameObjects.Image;
  private samples: Sample[] = [];
  private net?: RemoteState;

  constructor(
    scene: Phaser.Scene,
    readonly skin: string,
  ) {
    super(scene, 0, 0, skin, 0);
    scene.add.existing(this);
    this.setOrigin(0.5, 1).setVisible(false);
    this.gun = scene.add.image(0, 0, weaponTexture('mg')).setVisible(false);
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.gun.destroy());
  }

  /** Aparece no minimapa (vivo e não invisível) */
  get onMap() {
    return !!this.net?.alive && !this.net.invisible;
  }

  push(state: RemoteState, now: number) {
    const wasDead = this.net && !this.net.alive;
    this.net = state;
    // Renasceu: não interpola do ponto da morte até o ponto de nascimento
    if (wasDead && state.alive) this.samples = [];
    this.samples.push({ t: now, x: state.x, y: state.y, aim: state.aim });
    if (this.samples.length > BUFFER) this.samples.shift();
  }

  render(now: number) {
    const s = this.net;
    if (!s || !this.samples.length) return;
    const t = now - INTERP_MS;
    let a = this.samples[0];
    let b = a;
    for (let i = this.samples.length - 1; i >= 0; i--) {
      if (this.samples[i].t <= t) {
        a = this.samples[i];
        b = this.samples[i + 1] ?? a;
        break;
      }
    }
    const k = b.t > a.t ? Phaser.Math.Clamp((t - a.t) / (b.t - a.t), 0, 1) : 1;
    const x = Phaser.Math.Linear(a.x, b.x, k);
    const y = Phaser.Math.Linear(a.y, b.y, k);
    const aim = Phaser.Math.Angle.RotateTo(a.aim, b.aim, Math.abs(Phaser.Math.Angle.Wrap(b.aim - a.aim)) * k);

    const alpha = s.invisible ? 0.15 : s.protect && Math.floor(now / 120) % 2 ? 0.55 : 1;
    this.setPosition(x, y).setVisible(s.alive).setAlpha(alpha).setFlipX(!s.facingRight);
    let anim = 'idle';
    if (s.crouch) anim = 'crouch';
    else if (!s.ground) anim = s.vy < 0 ? 'jump' : 'fall';
    else if (Math.abs(s.vx) > 10) anim = 'run';
    this.play(`${this.skin}-${anim}`, true);

    const tex = weaponTexture(s.weapon);
    if (this.gun.texture.key !== tex) {
      this.gun.setTexture(tex);
      this.gun.setOrigin(WEAPON_PIVOT.x / this.gun.width, WEAPON_PIVOT.y / this.gun.height);
    }
    const muzzle = s.crouch ? PLAYER.crouchMuzzleHeight : PLAYER.muzzleHeight;
    this.gun
      .setPosition(x + (s.facingRight ? 1 : -1), y - muzzle)
      .setRotation(aim)
      .setFlipY(!s.facingRight)
      .setAlpha(alpha)
      .setVisible(s.alive);
  }
}
