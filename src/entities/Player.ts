import Phaser from 'phaser';
import { FighterAnimator } from '../art/anims';
import { armorKey, FIGHTER_FRAME, FIGHTER_ORIGIN, fighterKey, MODELS } from '../art/sprites';
import { ArmRig } from './ArmRig';
import { Arsenal } from '../combat/Arsenal';
import type { Combat } from '../combat/Combat';
import type { Hit, Target } from '../combat/types';
import { Vitals } from '../combat/Vitals';
import { GRAVITY, PLAYER } from '../config';
import { TILE } from '../data/tiles';
import { type PowerId } from '../data/items';
import { isGun, type WeaponId } from '../data/weapons';
import { NO_INPUT, type InputState } from '../systems/Input';
import { Duelist } from './duel/Duelist';
import type { Enemy } from './enemies/Enemy';
import type { Missile } from './Missile';

/** O Fulanov (campanha e treino): a folha é trocada pela roupa do ato e da armadura */
const HERO_SHEET = fighterKey(0, 0);
/** Folha do cheat MARINE: o Bastião azul (Guarda do Mar Profundo) */
const MARINE_SHEET = fighterKey(MODELS.findIndex((m) => m.id === 'bastiao'), 0);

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
  /** Investida (Ato 2) */
  dash?: boolean;
  /** Também sabe lutar com lâmina e braço (só quando `act` é 2) */
  duel?: boolean;
  /** Invencível por este tempo (ms) depois de levar tiro (campanha; no PvP fica 0) */
  hitGraceMs?: number;
}

/** Nem a favor nem contra ele (ver `odds`) */
const EVEN = { harm: 1, mercy: 1 };
/** Clarão no corpo de quem morre */
const DEAD_FLASH_MS = 110;
/** Empurrões maiores que isto tiram o controle por um instante (senão o atrito anula o empurrão) */
const STUN_KNOCK = 300;
const WEAPON_STUN_MS = 120;
/** Descer da viga: quanto tempo ela deixa passar e o empurrão inicial para baixo */
const DROP_MS = 200;
const DROP_SPEED = 120;
/** Noclip: intervalo máximo entre os dois toques no pulo; velocidade do voo */
const DOUBLE_TAP_MS = 300;
/** Preso dentro da parede ou fora do mapa: depois de WALL_DELAY_MS, perde WALL_DAMAGE da vida máxima a cada WALL_TICK_MS */
const WALL_DELAY_MS = 300;
const WALL_TICK_MS = 500;
const WALL_DAMAGE = 0.1;
const GHOST_SPEED = 360;
/** Velocidade: corre e atira 30% mais rápido */
const HASTE = 1.3;
/** Regeneração: +15/s até 100, depois +5/s até 200 */
const REGEN_MS = 1000;
/** Acordando: quanto leva para se pôr de pé, quanto disso de joelhos (ms) e os quadros de caído e de joelhos */
const RISE = { ms: 760, knees: 480, down: 18, up: 16 };

/**
 * O Fulanov. A lógica só depende do InputState, então serve para o jogador local e para
 * jogadores remotos simulados pelo host.
 * Eventos: `jump` (duplo?), `land` (x, y, velocidade da queda), `dash`, `dry` (arma sem munição), `hurt` (hit), `died` (hit), `powers`,
 * `deed` (o que ele acabou de fazer, para as placas: systems/Signs.ts).
 */
export class Player extends Phaser.Physics.Arcade.Sprite implements Target {
  declare body: Phaser.Physics.Arcade.Body;

  readonly vitals: Vitals;
  readonly arsenal: Arsenal;
  facing: 1 | -1 = 1;
  aim = 0;
  /** Vezes isto: o que cada golpe tira dele e a trégua que vem depois (na campanha: a dificuldade e o Novo Jogo+) */
  odds = () => EVEN;
  /** Combate do Ato 2: a lâmina e o braço */
  private readonly duel?: Duelist;
  dead = false;
  crouching = false;
  canDoubleJump: boolean;
  /** Investida liberada (Ato 2) */
  canDash = false;
  /** Na água (posto pelo Level a cada quadro): queda lenta, pulo alto e braçadas */
  inWater = false;
  /** Na água com a cabeça para fora (na superfície): o pulo sai inteiro, como do chão */
  atSurface = false;
  private dashTimer = 0;
  /** Agarrado (Afogado): anda devagar enquanto > 0 */
  private slowTimer = 0;
  private dashCooldownTimer = 0;
  private airDashUsed = false;
  private dashDir = 1;
  readonly authority: boolean;
  /** O botão de atirar está apertado */
  trigger = false;
  /** Id do jogador na partida (multiplayer) */
  netId = '';
  readonly hasHead = true;
  readonly blood = 0x8a1018;
  /** Proteção ao renascer (ms): não leva dano; acaba antes se atirar */
  protectTimer = 0;
  /** Descendo de uma viga (baixo + pulo): enquanto > 0, as vigas não seguram o jogador */
  private dropTimer = 0;
  /** Cheat godmode: não leva dano nem morre */
  god = false;
  /** Cheat noclip: dois toques no pulo ligam/desligam o voo sem colisão */
  noclip = false;
  /** Está perto de um save? Lá nenhum monstro o fere (campanha: systems/Sanctuary.ts) */
  sheltered?: () => boolean;
  /** Voando sem colisão (noclip) */
  private ghost = false;
  private lastJumpTap = -Infinity;
  private wallTimer = WALL_DELAY_MS;
  /** Invencibilidade curta depois de levar tiro (só onde hitGraceMs > 0) */
  private graceTimer = 0;
  private readonly hitGraceMs: number;
  /** Lançado por jump pad: voa em arco livre (sem freio do ar) até tocar o chão */
  private flying = false;
  private groundLayer?: Phaser.Tilemaps.TilemapLayer;
  /** Power-ups ativos → ms restantes */
  readonly powers = new Map<PowerId, number>();
  private regenTimer = 0;
  /** Braços e arma na mira, presos no ombro do corpo */
  private rig: ArmRig;
  private animator = new FighterAnimator(this);
  private landTimer = 0;
  private airJumpsLeft = 0;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private isJumping = false;
  private hurtTimer = 0;
  private invincibleTimer = 0;
  private wasGrounded = true;
  private prevVy = 0;
  /** Caído, à espera da primeira tecla (Infinity), ou quanto falta para se pôr de pé (ms) */
  private prone = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private combat: Combat | null,
    opts: PlayerOptions,
  ) {
    super(scene, x, y, opts.skin ?? HERO_SHEET, 0);
    this.authority = opts.authority ?? true;
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.vitals = new Vitals(opts.maxHp, opts.hp);
    this.arsenal = new Arsenal(opts.weapons);
    this.canDoubleJump = opts.doubleJump ?? false;
    this.canDash = opts.dash ?? false;
    this.hitGraceMs = opts.hitGraceMs ?? 0;
    this.sheet = opts.skin ?? HERO_SHEET;
    this.rig = new ArmRig(scene, this.sheet);
    if (opts.duel && combat) this.duel = new Duelist(this, combat, this.sheet);
    this.arsenal.on('change', () => this.equip());
    // Depois da física: no update o sprite ainda está onde o quadro anterior o deixou, e a arma ficaria para trás
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.placeGun, this);
    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.placeGun, this);
      this.rig.destroy();
      this.duel?.destroy();
    });
    this.equip();

    // Na frente dos monstros: colado neles, dá para ver o que ele faz
    this.setOrigin(...FIGHTER_ORIGIN).setDepth(1);
    this.fitBody(PLAYER.height);
    this.setCollideWorldBounds(true);
  }

  get alive() {
    return !this.dead;
  }

  hasPower(id: PowerId) {
    return this.powers.has(id);
  }
  get offAim() {
    return this.hasPower('invis');
  }

  get damageScale() {
    return this.hasPower('quad') ? 3 : 1;
  }

  /** A lâmina e o braço, no Ato 2 */
  get duelist() {
    return this.act === 2 ? this.duel : undefined;
  }
  /** Levou um golpe e ainda não se recompôs */
  get stunned() {
    return this.hurtTimer > 0;
  }

  private get maxSpeed() {
    // Atacando, o peso da lâmina segura o passo, mas não o pulo
    const pace = this.onGround ? (this.duelist?.pace ?? 1) : 1;
    return PLAYER.maxSpeed * (this.hasPower('haste') ? HASTE : 1) * (this.inWater ? PLAYER.waterSpeed : 1) * (this.slowTimer > 0 ? 0.4 : 1) * pace;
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

  /** Nível da armadura (campanha, 0 a 3): reduz o dano recebido */
  armorLevel = 0;
  /** Ato da campanha: o 2 troca a armadura pelo traje de mergulho e as armas de fogo pela lâmina e pelo braço */
  act = 1;
  setAct(act: number) {
    this.duelist?.interrupt();
    this.act = act;
    this.setArmorLevel(this.armorLevel);
  }
  /** Cheat MARINE: visual do fuzileiro (Bastião azul) */
  private marine = false;

  setMarine(on: boolean) {
    this.marine = on;
    this.setArmorLevel(this.armorLevel);
    this.arsenal.emit('change'); // a skin das armas muda junto (arma na mão e nome no HUD)
  }
  /** Folha escolhida (modelo e cor) */
  private readonly sheet: string;

  /** Muda o nível da armadura; o Fulanov (campanha e treino) troca de armadura junto */
  setArmorLevel(level: number) {
    this.armorLevel = level;
    if (this.sheet !== HERO_SHEET) return;
    // Cheat MARINE: armadura azul do Bastião no lugar da do Fulanov
    const key = this.marine ? MARINE_SHEET : armorKey(level, this.act);
    if (this.texture.key === key) return;
    // Mesmo quadro na roupa nova; a animação certa volta no próximo update
    this.anims.stop();
    this.setTexture(key, this.frame.name);
    this.rig.setSheet(key);
    this.duel?.rig.setSheet(key);
    this.emit('dressed');
  }

  /** Último ponto em que esteve em chão seguro (marcado pelo Level; para voltar de um abismo no godmode) */
  private safeSpot: { x: number; y: number } | null = null;

  markSafeSpot() {
    this.safeSpot = { x: this.x, y: this.y };
  }

  returnToSafeSpot() {
    if (!this.safeSpot || this.ghost) return;
    this.body.reset(this.safeSpot.x, this.safeSpot.y - 1);
    this.body.setVelocity(0, 0);
  }

  /** Fica lento por `ms` (agarrão do Afogado) */
  slow(ms: number) {
    if (this.god) return;
    this.slowTimer = Math.max(this.slowTimer, ms);
  }

  /** No meio da investida: atravessa correntes e quebra coral */
  get dashing() {
    return this.dashTimer > 0;
  }

  /** Investida: arrancada horizontal curta, sem gravidade (uma por pulo no ar) */
  private updateDash(input: InputState, delta: number) {
    const { duelist } = this;
    this.dashCooldownTimer -= delta;
    if (this.onGround) this.airDashUsed = false;
    // Um golpe que leva o corpo toma o lugar dela
    if (duelist?.steering) this.dashTimer = 0;
    if (this.dashTimer > 0) {
      this.dashTimer -= delta;
      this.body.setVelocity(this.dashDir * PLAYER.dashSpeed, 0);
      if (this.dashTimer <= 0) {
        this.body.setAllowGravity(true);
        this.body.setVelocityX(this.dashDir * this.maxSpeed);
      }
      return true;
    }
    if (!input.dash || !this.canDash || this.dashCooldownTimer > 0 || this.hurtTimer > 0) return false;
    if (!this.onGround && this.airDashUsed) return false;
    if (duelist && !duelist.dashed()) return false;
    if (!this.onGround) this.airDashUsed = true;
    this.dashDir = input.moveX || this.facing;
    this.dashTimer = PLAYER.dashTime;
    this.dashCooldownTimer = PLAYER.dashCooldown;
    this.setCrouch(false);
    this.flying = false;
    this.body.setAllowGravity(false);
    this.body.setVelocity(this.dashDir * PLAYER.dashSpeed, 0);
    this.emit('dash', this.dashDir);
    return true;
  }

  get onGround() {
    return this.body.blocked.down || this.body.touching.down;
  }

  /** Começa caído, sem sentidos: levanta-se quando alguém mexe nele */
  lieDown() {
    this.prone = Infinity;
  }
  get lying() {
    return this.prone > RISE.knees;
  }
  private wake(input: InputState, delta: number): InputState {
    if (this.prone === Infinity && (input.moveX || input.jump || input.down || input.shoot || input.arm)) {
      this.prone = RISE.ms;
      this.emit('wake');
    }
    this.prone = Math.max(0, this.prone - delta);
    return { ...NO_INPUT, aim: this.facing > 0 ? 0 : Math.PI };
  }

  /** Altura de onde saem os tiros (mais baixa agachado) */
  get muzzleY() {
    return this.y - (this.crouching ? PLAYER.crouchMuzzleHeight : PLAYER.muzzleHeight);
  }

  update(input: InputState, delta: number) {
    this.trigger = input.shoot && !this.dead;
    // Limite só da queda (setMaxVelocityY limitaria também a subida e travaria jump pads e rocket jumps)
    const { duelist } = this;
    const maxFall = this.inWater ? PLAYER.waterFall : PLAYER.maxFallSpeed;
    if (this.body.velocity.y > maxFall && !duelist?.steering) this.body.velocity.y = maxFall;
    // Água: gravidade menor (a do mundo continua; a do corpo desconta o resto)
    this.body.setGravityY(this.inWater ? -this.scene.physics.world.gravity.y * (1 - PLAYER.waterGravity) : 0);
    if (this.dead) return void this.duel?.coast(delta);
    if (this.prone > 0) input = this.wake(input, delta);
    this.hurtTimer -= delta;
    this.invincibleTimer -= delta;
    this.protectTimer -= delta;
    this.graceTimer -= delta;
    this.slowTimer -= delta;
    // Preso na parede ou fora do mapa: vai perdendo vida até morrer (godmode e voo do noclip escapam)
    if (this.authority && !this.ghost && this.insideWall()) {
      this.wallTimer -= delta;
      if (this.wallTimer <= 0) {
        this.wallTimer = WALL_TICK_MS;
        this.takeHit({ damage: Math.ceil(this.vitals.maxHp * WALL_DAMAGE), kx: 0, ky: 0, attacker: null, weapon: 'fall' });
        if (this.dead) return;
      }
    } else this.wallTimer = WALL_DELAY_MS;
    if (this.authority) {
      this.vitals.update(delta);
      this.arsenal.update(delta);
      this.updatePowers(delta);
    }

    // Olha para onde mira (a mira de teclado já segue o movimento)
    this.aim = input.aim;
    const cos = Math.cos(input.aim);
    if (Math.abs(cos) > 0.05 && !duelist?.committed) this.facing = cos > 0 ? 1 : -1;
    this.setFlipX(this.facing < 0);

    // Noclip: dois toques rápidos no pulo ligam/desligam o voo
    if (this.noclip && input.jumpPressed) {
      const now = this.scene.time.now;
      if (now - this.lastJumpTap < DOUBLE_TAP_MS) {
        this.setGhost(!this.ghost);
        this.lastJumpTap = -Infinity;
      } else this.lastJumpTap = now;
    }
    if (this.ghost) {
      // Voo livre: A/D andam, pulo sobe, S desce; atravessa tudo
      const vy = input.jump ? -GHOST_SPEED : input.down ? GHOST_SPEED : 0;
      this.body.setVelocity(input.moveX * GHOST_SPEED, vy);
      this.updateWeapons(input, delta);
      this.updateAnim(delta);
      this.setAlpha(0.6);
      return;
    }

    // Investida: enquanto dura, o resto do movimento fica parado
    if (this.updateDash(input, delta)) {
      this.updateWeapons(input, delta);
      this.updateAnim(delta);
      return;
    }

    if (duelist?.steering) {
      // Um golpe leva o corpo; o pulo apertado no fim dele ainda vale
      this.setCrouch(false);
      if (input.jumpPressed) this.jumpBufferTimer = PLAYER.jumpBuffer;
    } else {
      // Agachar: só no chão; parado, mas ainda mira
      this.setCrouch(input.down && this.onGround && this.hurtTimer <= 0);
      // Durante o empurrão o jogador não controla o movimento
      if (this.hurtTimer <= 0) this.updateHorizontal(this.crouching ? 0 : input.moveX, delta / 1000);
      this.updateJump(input, delta);
    }
    this.updateWeapons(input, delta);

    // Pouso de uma queda
    const grounded = this.onGround;
    if (grounded && !this.wasGrounded && this.prevVy > 300) {
      this.emit('land', this.x, this.y, this.prevVy);
      this.landTimer = 110;
    }
    this.landTimer -= delta;
    this.wasGrounded = grounded;
    this.prevVy = this.body.velocity.y;

    this.updateAnim(delta);
    // Pisca enquanto está invencível; invisível fica quase transparente
    const blinkTimer = Math.max(this.invincibleTimer, this.graceTimer);
    const blink = blinkTimer > 0 && Math.floor(blinkTimer / 80) % 2;
    const protect = this.protectTimer > 0 && Math.floor(this.scene.time.now / 120) % 2;
    this.setAlpha(blink ? 0.25 : this.hasPower('invis') ? 0.15 : protect ? 0.55 : 1);
  }

  /** Corpo, braços e arma, de trás para a frente (para a luz por pixel) */
  get layers() {
    const layers = this.rig.around<Phaser.GameObjects.Sprite>(this);
    return this.duel ? this.duel.rig.around(...layers) : layers;
  }

  /** Boca do cano como está desenhada (clarão e começo do traçante) */
  gunTip() {
    return this.rig.tip(this, this.aim);
  }

  /** Troca o desenho do que tem em mãos */
  private equip() {
    const { current } = this.arsenal;
    if (!this.arsenal.has(current)) this.rig.hold('');
    else if (isGun(current)) this.rig.setWeapon(current, this.arsenal.levelOf(current));
    this.duel?.equip();
  }

  /** Braços e arma no ombro, apontando para a mira (o corpo fica entre o braço de longe e a arma) */
  private placeGun() {
    if (this.dead) return;
    const { duel, duelist } = this;
    // Caído, os braços já estão no desenho do corpo
    if (this.lying) {
      this.rig.setVisible(false);
      duel?.rig.setVisible(false);
      return;
    }
    if (duelist) {
      this.rig.setVisible(false);
      duelist.rig.follow(this);
      return;
    }
    duel?.rig.setVisible(false);
    this.rig.setDepth(this.depth).setVisible(this.visible).follow(this, this.aim);
  }

  takeHit(hit: Hit) {
    const contact = hit.weapon === 'contact';
    if (this.untouchable(contact)) return false;
    if (hit.attacker?.team === 'monster' && this.sheltered?.()) return false;

    const shielded = hit.splash && this.hasPower('shield');
    // Armadura da campanha: cada nível tira uma fatia do dano
    if (!shielded) this.vitals.damage(hit.damage * this.odds().harm * (1 - PLAYER.armorStep * this.armorLevel), hit.instakill); // Vitals arredonda
    if (!this.vitals.alive) {
      this.dead = true;
      this.body.setVelocity(0, 0);
      this.play(`${this.texture.key}-death`);
      this.rig.setVisible(false);
      this.duel?.interrupt();
      this.duel?.rig.setVisible(false);
      this.emit('died', hit);
      return true;
    }

    // Encostar em inimigo: empurrão fixo + invencibilidade; armas: empurrão somado (rocket jump)
    if (contact) {
      this.body.setVelocity(hit.kx, hit.ky);
      this.hurtTimer = PLAYER.hurtStunTime;
      this.invincibleTimer = PLAYER.invincibleTime * this.odds().mercy;
      this.isJumping = false;
      this.duelist?.interrupt();
    } else {
      this.graceTimer = this.hitGraceMs * this.odds().mercy;
      this.body.velocity.x += hit.kx;
      this.body.velocity.y += hit.ky;
      if (Math.hypot(hit.kx, hit.ky) > STUN_KNOCK) {
        this.hurtTimer = WEAPON_STUN_MS;
        this.isJumping = false;
        this.duelist?.interrupt();
      }
    }
    this.emit('hurt', hit);
    return false;
  }

  /** Jump pad: lança com (vx, vy); vx 0 mantém a velocidade horizontal. Soltar o pulo não corta o impulso. */
  launch(vx: number, vy: number) {
    if (this.dead) return;
    this.setCrouch(false);
    this.body.setVelocity(vx || this.body.velocity.x, vy);
    this.isJumping = false;
    this.flying = vx !== 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.airJumpsLeft = this.canDoubleJump ? 1 : 0;
    this.emit('launch');
  }

  /** Empurrão sem dano (a onda do chefe trocando de forma): voa em arco livre até tocar o chão */
  shove(vx: number, vy: number) {
    if (this.dead || this.ghost) return;
    this.setCrouch(false);
    this.body.setVelocity(vx, vy);
    this.isJumping = false;
    this.flying = true;
  }

  // ---------- lâmina e braço (Ato 2) ----------
  /** Quicou em quem ele cravou, vindo do alto: o pulo duplo e a investida voltam */
  bounce(vy: number) {
    this.body.setVelocityY(-vy);
    this.isJumping = false;
    this.flying = false;
    this.freshen();
  }
  /** Pula da parede em que estava agarrado */
  leap(vx: number, vy: number) {
    this.jump(vy);
    this.body.setVelocityX(vx);
    this.flying = true;
    this.freshen();
    this.emit('jump', false);
  }
  private freshen() {
    this.airJumpsLeft = this.canDoubleJump ? 1 : 0;
    this.airDashUsed = false;
  }
  /** A própria carne o morde: sem empurrão, e a armadura não segura */
  gnawed(damage: number) {
    if (this.god || this.dead) return;
    this.vitals.damage(damage);
    this.emit('gnawed');
  }
  /** O tiro que chegava foi aparado ou segurado? */
  deflect(m: Missile) {
    return !this.dead && !!this.duelist?.deflect(m);
  }

  /** Pisou em espinhos: dano e um pulo para cima (com a invencibilidade normal de contato) */
  spikeHit(damage: number) {
    return this.takeHit({ damage, kx: this.body.velocity.x * 0.3, ky: -PLAYER.knockbackY * 1.3, attacker: null, weapon: 'contact' });
  }

  /** Caiu no abismo (ou na lava): morre na hora, mesmo invencível */
  fallDeath(attacker: Target | null = null) {
    if (this.dead) return false;
    // Quem não pode morrer (godmode) volta ao último chão firme em vez de ficar preso no fundo do abismo
    if (this.god || this.ghost) {
      if (!this.ghost) this.returnToSafeSpot();
      return false;
    }
    this.protectTimer = 0;
    this.invincibleTimer = 0;
    return this.takeHit({ damage: 0, instakill: true, kx: 0, ky: 0, attacker, weapon: 'fall' });
  }

  /** Por quanto tempo ainda (ms) nenhum tiro o fere, depois de levar um */
  get spared() {
    return Math.max(this.protectTimer, this.graceTimer);
  }
  /** O mesmo, para golpes de perto e encostões */
  get sparedNear() {
    return Math.max(this.spared, this.invincibleTimer);
  }

  /** Nada o fere agora? (`contact`: golpe de perto ou encostão) */
  private untouchable(contact: boolean) {
    return this.dead || this.god || this.ghost || this.protectTimer > 0 || this.graceTimer > 0 || (contact && this.invincibleTimer > 0) || !!this.duelist?.untouchable;
  }

  /** Golpe de perto ou encostão de `by`, que está em `x`; pode ser aparado. Devolve se feriu. */
  contactHit(x: number, damage: number, by?: Enemy, kx: number = PLAYER.knockbackX, ky: number = -PLAYER.knockbackY) {
    if (this.dead || this.sheltered?.()) return false;
    const { duelist } = this;
    if (duelist?.parry(x, by) || this.untouchable(true)) return false;
    const away = this.x < x ? -1 : 1;
    this.takeHit({ damage: duelist?.soften(x, damage) ?? damage, kx: away * kx, ky, attacker: null, weapon: 'contact' });
    return true;
  }

  /** Volta à vida em (x, y) (treino e PvP), com `protectMs` de proteção. */
  respawn(x: number, y: number, hp = this.vitals.maxHp, protectMs = 0) {
    this.dead = false;
    this.protectTimer = protectMs;
    this.hurtTimer = 0;
    this.invincibleTimer = 0;
    this.dashTimer = 0;
    this.body.setAllowGravity(true);
    this.body.reset(x, y);
    this.setCrouch(false);
    this.powers.clear();
    this.emit('powers');
    this.clearTint().setTintMode(Phaser.TintModes.MULTIPLY).setAlpha(1).setVisible(true);
    this.vitals.reset(hp);
  }

  private updateWeapons(input: InputState, delta: number) {
    if (!this.authority) return this.mimeShots(input, delta);
    const { duelist } = this;
    if (duelist) return duelist.update(input, delta);
    this.duel?.coast(delta);
    const { weaponSlot: slot } = input;
    const picked = slot >= 0 && this.arsenal.selectSlot(slot);
    if (!picked && input.weaponCycle) this.arsenal.cycle(input.weaponCycle);
    if (!picked && slot >= 0 && this.arsenal.spent(slot)) this.emit('dry');

    if (input.shoot && this.arsenal.ready && this.combat) {
      const def = this.arsenal.def;
      const spent = this.combat.fire(this, def, this.x, this.muzzleY, this.aim);
      if (def.kind !== 'beam') {
        this.rig.kick();
        this.emit('shot');
      }
      this.arsenal.fired(spent, this.hasPower('haste') ? 1 / HASTE : 1);
      this.protectTimer = 0;
    }
  }

  /** Convidado do PvP: quem atira é o anfitrião; aqui só se conta a cadência, para a mira responder na hora */
  private mimeShots({ shoot }: InputState, delta: number) {
    const { arsenal } = this;
    arsenal.update(delta);
    if (!shoot || !arsenal.ready) return;
    if (arsenal.def.kind !== 'beam') this.emit('shot');
    arsenal.fired(false, this.hasPower('haste') ? 1 / HASTE : 1);
  }

  private setCrouch(on: boolean) {
    if (on === this.crouching) return;
    this.crouching = on;
    // Encolhe o corpo; a origem nos pés mantém o chão no lugar
    this.fitBody(on ? PLAYER.crouchHeight : PLAYER.height);
  }

  /** Corpo de física centralizado na horizontal e apoiado na base do frame. */
  private fitBody(height: number) {
    this.body.setSize(PLAYER.width, height, false);
    this.body.setOffset(FIGHTER_FRAME.feetX - PLAYER.width / 2, FIGHTER_FRAME.feetY - height);
  }

  private updateAnim(delta: number) {
    this.animator.update(
      {
        hurt: this.hurtTimer > 0,
        crouch: this.crouching,
        ground: this.onGround,
        landing: this.landTimer > 0,
        vx: this.body.velocity.x,
        vy: this.body.velocity.y,
      },
      delta,
      this.lying ? RISE.down : this.prone > 0 ? RISE.up : this.duelist?.pose,
    );
  }

  private updateHorizontal(dir: number, dt: number) {
    const ground = this.onGround;
    const vx = this.body.velocity.x;
    const decel = (ground ? PLAYER.groundDecel : PLAYER.airDecel) * dt;
    // Lançado por jump pad: mantém o impulso; só apertar para o lado contrário freia
    if (this.flying && !ground && (dir === 0 || dir === Math.sign(vx))) return;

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
      if (this.body.velocity.y >= 0) {
        this.isJumping = false;
        this.flying = false;
      }
    } else {
      this.coyoteTimer -= delta;
    }

    // Jump buffer: apertar pouco antes de tocar o chão ainda vale
    if (input.jumpPressed) this.jumpBufferTimer = PLAYER.jumpBuffer;
    else this.jumpBufferTimer -= delta;

    this.dropTimer -= delta;
    if (this.hurtTimer > 0) return;

    // Baixo + pulo em cima de viga: desce por ela em vez de pular
    if (input.down && input.jumpPressed && this.onGround && this.standingOnBeam()) {
      this.dropTimer = DROP_MS;
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.setCrouch(false);
      this.body.setVelocityY(DROP_SPEED);
      this.emit('deed', 'drop');
      return;
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.jump(PLAYER.jumpVelocity);
      this.emit('jump', false);
    } else if (input.jumpPressed && this.inWater) {
      // Braçada: na água pode pular de novo sem gastar o pulo duplo; na superfície, salta para fora como do chão
      this.jump(this.atSurface ? PLAYER.jumpVelocity : PLAYER.swimVelocity);
      this.airJumpsLeft = this.canDoubleJump ? 1 : 0;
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

  /**
   * Colisão com o chão do mapa. Use no lugar de `physics.add.collider(player, layer)`: deixa o
   * jogador atravessar as vigas enquanto desce por elas (baixo + pulo).
   */
  collideGround(layer: Phaser.Tilemaps.TilemapLayer) {
    this.groundLayer = layer;
    return this.scene.physics.add.collider(this, layer, undefined, (_p, t) =>
      !this.ghost && !(this.dropTimer > 0 && (t as Phaser.Tilemaps.Tile).index === TILE.BEAM),
    );
  }

  /** Liga/desliga o cheat noclip (desligar também tira do voo) */
  setNoclip(on: boolean) {
    this.noclip = on;
    if (!on) this.setGhost(false);
  }

  private setGhost(on: boolean) {
    if (this.ghost === on) return;
    this.ghost = on;
    this.body.setAllowGravity(!on);
    this.body.checkCollision.none = on;
    this.setCrouch(false);
    this.flying = false;
    if (on) this.body.setVelocity(0, 0);
  }

  /** Corpo dentro de bloco sólido (pontos no meio do corpo, longe das bordas) ou abaixo do mapa */
  private insideWall() {
    const layer = this.groundLayer;
    if (!layer) return false;
    const b = this.body;
    if (this.y > layer.tilemap.heightInPixels + 8) return true;
    for (const y of [b.top + 6, b.center.y, b.bottom - 6]) {
      const t = layer.getTileAtWorldXY(b.center.x, y);
      if (t?.collides && t.index !== TILE.BEAM) return true;
    }
    return false;
  }

  /** O corpo sem vida: um clarão vermelho e, com a física parada (`fall`), a queda até o chão mais próximo */
  collapse(fall = false) {
    const { scene } = this;
    this.setAlpha(1).setTint(0xb13e53).setTintMode(Phaser.TintModes.FILL);
    scene.time.delayedCall(DEAD_FLASH_MS, () => this.clearTint().setTintMode(Phaser.TintModes.MULTIPLY));
    const layer = this.groundLayer;
    if (!fall || !layer) return;
    const tile = layer.tilemap.tileHeight;
    const first = Math.floor((this.y + 1) / tile);
    for (let row = first; row < layer.tilemap.height; row++) {
      if (!layer.getTileAtWorldXY(this.x, (row + 0.5) * tile)?.collideUp) continue;
      const drop = row * tile - this.y;
      if (drop > 1) scene.tweens.add({ targets: this, y: row * tile, duration: 1000 * Math.sqrt((2 * drop) / GRAVITY), ease: 'Quad.easeIn' });
      return;
    }
  }

  /** Apoiado só em viga (nenhum bloco sólido embaixo dos pés) */
  private standingOnBeam() {
    const layer = this.groundLayer;
    if (!layer) return false;
    const b = this.body;
    // Os pés (origem do sprite): o body.bottom atrasa um quadro quando o agachar muda a altura do corpo
    const y = this.y + 1;
    let beam = false;
    for (const x of [b.left + 1, b.center.x, b.right - 1]) {
      const t = layer.getTileAtWorldXY(x, y);
      if (!t?.collides) continue;
      if (t.index !== TILE.BEAM) return false;
      // Bloco logo embaixo da viga: descer enfiaria o corpo na parede (e ele atravessaria o mapa)
      if (layer.getTileAtWorldXY(x, y + layer.tilemap.tileHeight)?.collides) return false;
      beam = true;
    }
    return beam;
  }

  private jump(velocity: number) {
    this.setCrouch(false);
    this.body.setVelocityY(-velocity);
    this.isJumping = true;
    this.jumpBufferTimer = 0;
    this.coyoteTimer = 0;
  }
}
