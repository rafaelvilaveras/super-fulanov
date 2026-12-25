import Phaser from 'phaser';
import { FighterAnimator } from '../art/anims';
import { FIGHTER_ORIGIN } from '../art/sprites';
import { PLAYER } from '../config';
import type { Mark } from '../controls/marksman';
import { play } from '../systems/Audio';
import { bodySound, landSound } from '../systems/BodySounds';
import { lightingOf } from '../systems/Lighting';
import { ArmRig } from './ArmRig';
import type { WeaponId } from '../data/weapons';

/** Desenha os outros jogadores este tanto no passado, para sempre ter dois snapshots entre os quais interpolar */
const INTERP_MS = 100;
const BUFFER = 12;
/** Subida (px/s) de quem pulou, e de quem foi lançado por uma plataforma de salto */
const JUMPING = -250;
const LAUNCHED = -900;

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
  private animator = new FighterAnimator(this);
  private lastRender = 0;
  private samples: Sample[] = [];
  private net?: RemoteState;

  constructor(
    scene: Phaser.Scene,
    readonly skin: string,
  ) {
    super(scene, 0, 0, skin, 0);
    scene.add.existing(this);
    this.setOrigin(...FIGHTER_ORIGIN).setVisible(false);
    this.rig = new ArmRig(scene, skin);
    lightingOf(scene)?.shade?.(...this.rig.around<Phaser.GameObjects.Sprite>(this));
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.rig.destroy());
  }

  /** Aparece no minimapa (vivo e não invisível) */
  get onMap() {
    return !!this.net?.alive && !this.net.invisible;
  }

  /** Onde a mira automática o vê */
  get mark(): Mark {
    const { x, y, net } = this;
    const height = net?.crouch ? PLAYER.crouchHeight : PLAYER.height;
    return { id: this, left: x - PLAYER.width / 2, right: x + PLAYER.width / 2, top: y - height, bottom: y, vx: net?.vx ?? 0, vy: net?.vy ?? 0 };
  }

  push(state: RemoteState, now: number) {
    const wasDead = this.net && !this.net.alive;
    if (this.net) this.sound(this.net, state);
    this.net = state;
    // Renasceu: não interpola do ponto da morte até o ponto de nascimento
    if (wasDead && state.alive) this.samples = [];
    this.samples.push({ t: now, x: state.x, y: state.y, aim: state.aim });
    if (this.samples.length > BUFFER) this.samples.shift();
  }

  /** Sons do corpo, tirados do que mudou entre dois snapshots (atrasados como o desenho) */
  private sound(was: RemoteState, is: RemoteState) {
    if (!was.alive) return;
    const at = { x: is.x, y: is.y };
    const late = { delay: INTERP_MS / 1000 };
    if (!is.alive) return bodySound('death', at, late);
    if (is.vy < LAUNCHED && was.vy > LAUNCHED) return play('pad.dry', at, late);
    if (was.ground && !is.ground && is.vy < JUMPING) bodySound('jump', at, late);
    else if (!was.ground && !is.ground && is.vy < JUMPING && is.vy < was.vy - 200) bodySound('airjump', at, late);
    else if (!was.ground && is.ground && was.vy > 300) bodySound(landSound(was.vy), at, late);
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
    const delta = Math.min(100, now - this.lastRender);
    this.lastRender = now;
    this.animator.update({ hurt: false, crouch: s.crouch, ground: s.ground, landing: false, vx: s.vx, vy: s.vy }, delta);
    this.rig.setWeapon(s.weapon).setDepth(this.depth).setVisible(s.alive).follow(this, aim);
  }
}
