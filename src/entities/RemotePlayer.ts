import Phaser from 'phaser';
import { fighterAnim } from '../art/anims';
import { PLAYER } from '../config';
import { ArmRig } from './ArmRig';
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
  /** Braços e arma (mesmo rig do jogador local) */
  private rig: ArmRig;
  private samples: Sample[] = [];
  private net?: RemoteState;

  constructor(
    scene: Phaser.Scene,
    readonly skin: string,
  ) {
    super(scene, 0, 0, skin, 0);
    scene.add.existing(this);
    this.setOrigin(0.5, 1).setVisible(false);
    this.rig = new ArmRig(scene, skin);
    this.rig.setVisible(false);
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.rig.destroy());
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
    const anim = fighterAnim({ hurt: false, crouch: s.crouch, ground: s.ground, landing: false, vx: s.vx, vy: s.vy });
    this.play(`${this.skin}-${anim}`, true);

    this.rig.setWeapon(s.weapon);
    const muzzle = s.crouch ? PLAYER.crouchMuzzleHeight : PLAYER.muzzleHeight;
    this.rig.setDepth(this.depth);
    this.rig.setVisible(s.alive);
    this.rig.update(x, y - muzzle, s.facingRight ? 1 : -1, aim, alpha);
  }
}
