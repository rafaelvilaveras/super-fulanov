import Phaser from 'phaser';
import { MONSTER_FRAMES, monsterTexture } from '../../art/sprites';
import type { Combat } from '../../combat/Combat';
import type { Hit, Target } from '../../combat/types';
import { MONSTERS, type MonsterKind } from '../../data/monsters';
import type { Player } from '../Player';

/** O que um monstro precisa saber do mundo */
export interface EnemyContext {
  player: Player;
  combat: Combat;
  ground: Phaser.Tilemaps.TilemapLayer;
  /** Cria outro monstro (o chefe invoca larvas) */
  spawn: (kind: MonsterKind, x: number, y: number) => Enemy | null;
  /** Derruba um item (id em data/items.ts) no chão, nos pés do monstro */
  drop?: (item: string, x: number, y: number) => void;
}

/**
 * Base dos monstros: alvo do combate no time "monster" (não se ferem entre si), dano por contato,
 * pisca branco ao levar dano e morre com um achatamento. Cada tipo implementa `think`.
 */
/** Dano de um golpe fatal em quem é imune a ele (chefes) */
const INSTAKILL_IMMUNE_DAMAGE = 250;
/** Ataques à distância ao mesmo tempo (fichas por cena): os outros esperam a vez */
const MAX_ATTACKERS = 2;
/** Quem está com ficha de ataque, por cena (limpo quando a cena fecha: as cenas são reaproveitadas) */
const attackers = new Map<Phaser.Scene, Set<Enemy>>();

export abstract class Enemy extends Phaser.Physics.Arcade.Sprite implements Target {
  /** Golpe fatal (Desintegrador) vira dano alto fixo: chefes */
  protected instakillImmune = false;
  declare body: Phaser.Physics.Arcade.Body;
  readonly team = 'monster';
  readonly fxColor: number;
  readonly blood: number;
  hp: number;
  maxHp: number;
  /** Dano ao encostar no jogador (0 = não machuca no contato) */
  contactDamage: number;
  dir: 1 | -1 = -1;
  /** Vida dos inimigos vezes isto (Novo Jogo+; a GameScene põe ao montar a fase) */
  static hpMult = 1;
  protected dead = false;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    readonly kind: MonsterKind,
    protected ctx: EnemyContext,
  ) {
    super(scene, x, y, monsterTexture(kind), 0);
    const stats = MONSTERS[kind];
    this.hp = this.maxHp = Math.round(stats.hp * Enemy.hpMult);
    this.contactDamage = stats.damage;
    this.fxColor = stats.color;
    this.blood = stats.blood;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    // Origem na linha do chão do quadro (o contorno das patas passa um pouco dela)
    const [w, h, feet = h] = MONSTER_FRAMES[kind];
    this.setOrigin(0.5, feet / h);
    const [bw, bh] = stats.body;
    this.body.setSize(bw, bh, false);
    this.body.setOffset((w - bw) / 2, feet - bh);
  }

  get alive() {
    return !this.dead;
  }

  /** Grupo de física reaplica os padrões dele (gravidade etc.): cada tipo restaura o que precisa aqui */
  afterGroup() {}

  takeHit(hit: Hit) {
    if (this.dead) return false;
    // Chefes não morrem de um golpe (Desintegrador): levam um dano alto fixo no lugar
    const kill = hit.instakill && !this.instakillImmune;
    const raw = hit.instakill && this.instakillImmune ? Math.max(hit.damage, INSTAKILL_IMMUNE_DAMAGE) : hit.damage;
    // Dano sempre inteiro (arredondado; o que era > 0 tira ao menos 1)
    const damage = raw > 0 ? Math.max(1, Math.round(raw)) : 0;
    this.hp = kill ? 0 : this.hp - damage;
    this.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.scene.time.delayedCall(60, () => this.active && !this.dead && this.restoreTint());
    if (this.hp > 0) {
      this.onHurt(hit);
      this.emit('hurt', this);
      return false;
    }
    this.die();
    return true;
  }

  /** Cor normal (o chefe fica vermelho quando enfurecido) */
  protected restoreTint() {
    this.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
  }

  /** Reação ao dano (padrão: nada; os leves recuam) */
  protected onHurt(_hit: Hit) {}

  protected die() {
    this.dead = true;
    this.releaseAttack();
    const stats = MONSTERS[this.kind] as { drop?: string; dropChance?: number };
    if (stats.drop && Math.random() < (stats.dropChance ?? 1)) this.ctx.drop?.(stats.drop, this.x, this.y);
    this.body.enable = false;
    this.anims.stop();
    this.emit('died', this);
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scaleY: 0.2,
      duration: 180,
      onComplete: () => this.destroy(),
    });
  }

  preUpdate(time: number, delta: number) {
    super.preUpdate(time, delta);
    if (this.dead) return;
    this.think(time, delta);
    this.setFlipX(this.dir < 0);
  }

  protected abstract think(time: number, delta: number): void;

  // ---------- ajudas para as IAs ----------
  protected get player() {
    return this.ctx.player;
  }

  protected get onFloor() {
    return this.body.blocked.down;
  }

  /** Vê o jogador: perto (`range`), numa faixa de altura (`dyMax`) e sem parede no meio */
  protected seesPlayer(range: number, dyMax = 140) {
    const p = this.player;
    if (p.dead) return false;
    const eyeY = this.body.center.y - this.body.height * 0.25;
    if (Math.abs(p.x - this.x) > range || Math.abs(p.body.center.y - eyeY) > dyMax) return false;
    return this.ctx.combat.clearLine(this.x, eyeY, p.x, p.body.center.y);
  }

  /** Está dentro da tela (quem está fora não atira) */
  protected get onScreen() {
    const v = this.scene.cameras.main.worldView;
    const c = this.body.center;
    return c.x > v.x + 8 && c.x < v.right - 8 && c.y > v.y + 8 && c.y < v.bottom - 8;
  }

  /** Pede a vez de atacar à distância (no máximo MAX_ATTACKERS ao mesmo tempo); devolver com releaseAttack */
  protected claimAttack() {
    let set = attackers.get(this.scene);
    if (!set) {
      const scene = this.scene;
      attackers.set(scene, (set = new Set()));
      scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => attackers.delete(scene));
    }
    if (set.has(this)) return true;
    if (set.size >= MAX_ATTACKERS) return false;
    set.add(this);
    return true;
  }

  protected releaseAttack() {
    attackers.get(this.scene)?.delete(this);
  }

  /** Olha para o jogador */
  protected face() {
    this.dir = this.player.x >= this.x ? 1 : -1;
  }

  protected get hitWall() {
    return (this.dir < 0 && this.body.blocked.left) || (this.dir > 0 && this.body.blocked.right);
  }

  /** Beirada logo à frente dos pés (sem chão) */
  protected get edgeAhead() {
    if (!this.onFloor) return false;
    const aheadX = this.x + this.dir * (this.body.width / 2 + 4);
    return !this.ctx.ground.getTileAtWorldXY(aheadX, this.y + 4)?.collides;
  }

  /** Patrulha: anda e vira na parede ou na beirada */
  protected patrol(speed: number) {
    if (this.hitWall || this.edgeAhead) this.dir = this.dir > 0 ? -1 : 1;
    this.body.setVelocityX(this.onFloor ? this.dir * speed : this.body.velocity.x);
  }
}
