import Phaser from 'phaser';
import { SPRITES, WEAPON_PIVOT, weaponTexture } from '../art/sprites';
import { Arsenal } from '../combat/Arsenal';
import type { Combat } from '../combat/Combat';
import type { Hit, Target } from '../combat/types';
import { Vitals } from '../combat/Vitals';
import { PLAYER } from '../config';
import { type PowerId } from '../data/items';
import type { WeaponId } from '../data/weapons';
import type { InputState } from '../systems/Input';

export interface PlayerOptions {
  maxHp: number;
  /** Traje (chave da textura em SKINS) */
  skin?: string;
  /**
   * false = só prevê o movimento (cliente no multiplayer): não atira, não perde/ganha vida
   * nem conta power-ups; isso tudo vem do host.
   */
  authority?: boolean;
  hp?: number;
  weapons?: WeaponId[];
  doubleJump?: boolean;
}

/** Empurrões maiores que isto tiram o controle por um instante (senão o atrito anula o empurrão) */
const STUN_KNOCK = 150;
const WEAPON_STUN_MS = 120;
/** Velocidade: corre e atira 30% mais rápido */
const HASTE = 1.3;
/** Regeneração: +15/s até 100, depois +5/s até 200 */
const REGEN_MS = 1000;

/**
 * O Fulanov. A lógica só depende do InputState, então serve para o jogador local e para
 * jogadores remotos simulados pelo host.
 * Eventos: `jump` (duplo?), `land` (x, y), `switch`, `hurt` (hit), `died` (hit), `powers`.
 */
export class Player extends Phaser.Physics.Arcade.Sprite implements Target {
  declare body: Phaser.Physics.Arcade.Body;

  readonly vitals: Vitals;
  readonly arsenal: Arsenal;
  facing: 1 | -1 = 1;
  aim = 0;
  dead = false;
  crouching = false;
  canDoubleJump: boolean;
  readonly authority: boolean;
  /** Id do jogador na partida (multiplayer) */
  netId = '';
  readonly hasHead = true;
  /** Proteção ao renascer (ms): não leva dano; acaba antes se atirar */
  protectTimer = 0;
  /** Power-ups ativos → ms restantes */
  readonly powers = new Map<PowerId, number>();
  private regenTimer = 0;
  /** Arma na mão, girando com a mira */
  private gun: Phaser.GameObjects.Image;
  private airJumpsLeft = 0;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private isJumping = false;
  private hurtTimer = 0;
  private invincibleTimer = 0;
  private wasGrounded = true;
  private prevVy = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private combat: Combat | null,
    opts: PlayerOptions,
  ) {
    super(scene, x, y, opts.skin ?? SPRITES.fulanov.key, 0);
    this.authority = opts.authority ?? true;
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.vitals = new Vitals(opts.maxHp, opts.hp);
    this.arsenal = new Arsenal(opts.weapons);
    this.canDoubleJump = opts.doubleJump ?? false;
    this.gun = scene.add.image(x, y, weaponTexture(this.arsenal.current));
    this.arsenal.on('change', () => this.equipGun());
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.gun.destroy());
    this.equipGun();

    this.setOrigin(0.5, 1);
    this.fitBody(PLAYER.height);
    this.body.setMaxVelocityY(PLAYER.maxFallSpeed);
    this.setCollideWorldBounds(true);
  }

  get alive() {
    return !this.dead;
  }

  hasPower(id: PowerId) {
    return this.powers.has(id);
  }

  get damageScale() {
    return this.hasPower('quad') ? 3 : 1;
  }

  private get maxSpeed() {
    return PLAYER.maxSpeed * (this.hasPower('haste') ? HASTE : 1);
  }

  givePower(id: PowerId, ms: number) {
    this.powers.set(id, ms);
    this.emit('powers');
  }

  private updatePowers(delta: number) {
    for (const [id, left] of this.powers) {
      if (left - delta > 0) this.powers.set(id, left - delta);
      else {
        this.powers.delete(id);
        this.emit('powers');
      }
    }
    if (!this.hasPower('regen')) return;
    this.regenTimer += delta;
    if (this.regenTimer < REGEN_MS) return;
    this.regenTimer = 0;
    if (!this.vitals.heal(15, 100)) this.vitals.heal(5, 200);
  }

  get onGround() {
    return this.body.blocked.down || this.body.touching.down;
  }

  /** Altura de onde saem os tiros (mais baixa agachado) */
  get muzzleY() {
    return this.y - (this.crouching ? PLAYER.crouchMuzzleHeight : PLAYER.muzzleHeight);
  }

  update(input: InputState, delta: number) {
    if (this.dead) return;
    this.hurtTimer -= delta;
    this.invincibleTimer -= delta;
    this.protectTimer -= delta;
    if (this.authority) {
      this.vitals.update(delta);
      this.arsenal.update(delta);
      this.updatePowers(delta);
    }

    // Olha para onde mira (a mira de teclado já segue o movimento)
    this.aim = input.aim;
    const cos = Math.cos(input.aim);
    if (Math.abs(cos) > 0.05) this.facing = cos > 0 ? 1 : -1;
    this.setFlipX(this.facing < 0);

    // Agachar: só no chão; parado, mas ainda mira
    this.setCrouch(input.down && this.onGround && this.hurtTimer <= 0);

    // Durante o empurrão o jogador não controla o movimento
    if (this.hurtTimer <= 0) this.updateHorizontal(this.crouching ? 0 : input.moveX, delta / 1000);
    this.updateJump(input, delta);
    if (this.authority) this.updateWeapons(input);

    // Pouso de uma queda: poeira e som
    const grounded = this.onGround;
    if (grounded && !this.wasGrounded && this.prevVy > 150) this.emit('land', this.x, this.y);
    this.wasGrounded = grounded;
    this.prevVy = this.body.velocity.y;

    this.updateAnim();
    // Pisca enquanto está invencível; invisível fica quase transparente
    const blink = this.invincibleTimer > 0 && Math.floor(this.invincibleTimer / 80) % 2;
    const protect = this.protectTimer > 0 && Math.floor(this.scene.time.now / 120) % 2;
    this.setAlpha(blink ? 0.25 : this.hasPower('invis') ? 0.15 : protect ? 0.55 : 1);
    this.placeGun();
  }

  /** Troca o sprite da arma; gira em volta da empunhadura. */
  private equipGun() {
    const tex = weaponTexture(this.arsenal.current);
    if (this.gun.texture.key === tex) return;
    this.gun.setTexture(tex);
    this.gun.setOrigin(WEAPON_PIVOT.x / this.gun.width, WEAPON_PIVOT.y / this.gun.height);
  }

  /** Arma no ombro, apontando para a mira (de ponta-cabeça não: espelha quando mira para a esquerda). */
  private placeGun() {
    this.gun
      .setPosition(this.x + this.facing, this.muzzleY)
      .setRotation(this.aim)
      .setFlipY(this.facing < 0)
      .setAlpha(this.alpha)
      .setVisible(true);
  }

  takeHit(hit: Hit) {
    if (this.dead || this.protectTimer > 0) return false;
    const contact = hit.weapon === 'contact';
    if (contact && this.invincibleTimer > 0) return false;

    const shielded = hit.splash && this.hasPower('shield');
    if (!shielded) this.vitals.damage(hit.damage, hit.instakill);
    if (!this.vitals.alive) {
      this.dead = true;
      this.body.setVelocity(0, 0);
      this.anims.stop();
      this.gun.setVisible(false);
      this.emit('died', hit);
      return true;
    }

    // Encostar em inimigo: empurrão fixo + invencibilidade; armas: empurrão somado (rocket jump)
    if (contact) {
      this.body.setVelocity(hit.kx, hit.ky);
      this.hurtTimer = PLAYER.hurtStunTime;
      this.invincibleTimer = PLAYER.invincibleTime;
      this.isJumping = false;
    } else {
      this.body.velocity.x += hit.kx;
      this.body.velocity.y += hit.ky;
      if (Math.hypot(hit.kx, hit.ky) > STUN_KNOCK) {
        this.hurtTimer = WEAPON_STUN_MS;
        this.isJumping = false;
      }
    }
    this.emit('hurt', hit);
    return false;
  }

  /** Encostou num inimigo em `sourceX`. */
  contactHit(sourceX: number, damage: number) {
    const away = this.x < sourceX ? -1 : 1;
    return this.takeHit({
      damage,
      kx: away * PLAYER.knockbackX,
      ky: -PLAYER.knockbackY,
      attacker: null,
      weapon: 'contact',
    });
  }

  /** Volta à vida em (x, y) (treino e PvP), com `protectMs` de proteção. */
  respawn(x: number, y: number, hp = this.vitals.maxHp, protectMs = 0) {
    this.dead = false;
    this.protectTimer = protectMs;
    this.hurtTimer = 0;
    this.invincibleTimer = 0;
    this.body.reset(x, y);
    this.setCrouch(false);
    this.powers.clear();
    this.emit('powers');
    this.clearTint().setTintMode(Phaser.TintModes.MULTIPLY).setAlpha(1).setVisible(true);
    this.vitals.reset(hp);
  }

  private updateWeapons(input: InputState) {
    const switched =
      (input.weaponSlot >= 0 && this.arsenal.selectSlot(input.weaponSlot)) ||
      (input.weaponCycle !== 0 && this.arsenal.cycle(input.weaponCycle));
    if (switched) this.emit('switch');

    if (input.shoot && this.arsenal.ready && this.combat) {
      const spent = this.combat.fire(this, this.arsenal.def, this.x, this.muzzleY, this.aim);
      this.arsenal.fired(spent, this.hasPower('haste') ? 1 / HASTE : 1);
      this.protectTimer = 0;
    }
  }

  private setCrouch(on: boolean) {
    if (on === this.crouching) return;
    this.crouching = on;
    // Encolhe o corpo; a origem nos pés mantém o chão no lugar
    this.fitBody(on ? PLAYER.crouchHeight : PLAYER.height);
  }

  /** Corpo de física centralizado na horizontal e apoiado na base do frame. */
  private fitBody(height: number) {
    const { width, height: frameH } = SPRITES.fulanov;
    this.body.setSize(PLAYER.width, height, false);
    this.body.setOffset((width - PLAYER.width) / 2, frameH - height);
  }

  private updateAnim() {
    let anim = 'idle';
    if (this.crouching) anim = 'crouch';
    else if (!this.onGround) anim = this.body.velocity.y < 0 ? 'jump' : 'fall';
    else if (Math.abs(this.body.velocity.x) > 10) anim = 'run';
    this.play(`${this.texture.key}-${anim}`, true);
  }

  private updateHorizontal(dir: number, dt: number) {
    const ground = this.onGround;
    const vx = this.body.velocity.x;
    const decel = (ground ? PLAYER.groundDecel : PLAYER.airDecel) * dt;

    if (dir !== 0 && Math.abs(vx) > this.maxSpeed && Math.sign(vx) === dir) {
      // Mais rápido que o normal na mesma direção (empurrão de explosão): só freia aos poucos
      this.body.setVelocityX(vx - Math.sign(vx) * decel);
    } else if (dir !== 0) {
      const accel = ground ? PLAYER.groundAccel : PLAYER.airAccel;
      // Virar de direção soma a frenagem à aceleração, para resposta rápida
      const turning = vx !== 0 && Math.sign(vx) !== dir;
      const boost = turning ? (ground ? PLAYER.groundDecel : PLAYER.airDecel) : 0;
      const next = vx + dir * (accel + boost) * dt;
      this.body.setVelocityX(Phaser.Math.Clamp(next, -this.maxSpeed, this.maxSpeed));
    } else {
      this.body.setVelocityX(Math.abs(vx) <= decel ? 0 : vx - Math.sign(vx) * decel);
    }
  }

  private updateJump(input: InputState, delta: number) {
    // Coyote time: ainda pode pular logo depois de sair da beirada
    if (this.onGround) {
      this.coyoteTimer = PLAYER.coyoteTime;
      this.airJumpsLeft = this.canDoubleJump ? 1 : 0;
      if (this.body.velocity.y >= 0) this.isJumping = false;
    } else {
      this.coyoteTimer -= delta;
    }

    // Jump buffer: apertar pouco antes de tocar o chão ainda vale
    if (input.jumpPressed) this.jumpBufferTimer = PLAYER.jumpBuffer;
    else this.jumpBufferTimer -= delta;

    if (this.hurtTimer > 0) return;

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.jump(PLAYER.jumpVelocity);
      this.emit('jump', false);
    } else if (input.jumpPressed && this.coyoteTimer <= 0 && this.airJumpsLeft > 0) {
      // Pulo duplo: só com o botão apertado agora, já no ar
      this.airJumpsLeft--;
      this.jump(PLAYER.jumpVelocity * PLAYER.doubleJumpFactor);
      this.emit('jump', true);
    }

    // Pulo variável: soltar o botão durante a subida corta o pulo
    if (this.isJumping && !input.jump && this.body.velocity.y < 0) {
      this.body.setVelocityY(this.body.velocity.y * PLAYER.jumpCutFactor);
      this.isJumping = false;
    }
  }

  private jump(velocity: number) {
    this.setCrouch(false);
    this.body.setVelocityY(-velocity);
    this.isJumping = true;
    this.jumpBufferTimer = 0;
    this.coyoteTimer = 0;
  }
}
