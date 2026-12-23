import Phaser from 'phaser';
import { MONSTER_FRAMES, monsterTexture, type MonsterFrame } from '../../art/sprites';
import type { Act } from '../../audio/sounds/beasts';
import type { Combat } from '../../combat/Combat';
import type { Hit, Matter, Target } from '../../combat/types';
import { MONSTERS, type MonsterKind } from '../../data/monsters';
import { hasSound, play } from '../../systems/Audio';
import type { Cinema } from '../../systems/Cinema';
import type { Sanctuary } from '../../systems/Sanctuary';
import type { Player } from '../Player';

/** O que um monstro precisa saber do mundo */
export interface EnemyContext {
  player: Player;
  combat: Combat;
  ground: Phaser.Tilemaps.TilemapLayer;
  /** Lugares seguros em volta dos saves */
  sanctuary: Sanctuary;
  /** Câmera, faixas e cartão das cenas dos chefes */
  cinema: Cinema;
  /** Cria outro monstro (o chefe invoca larvas) */
  spawn: (kind: MonsterKind, x: number, y: number) => Enemy | null;
  /** Derruba um item (id em data/items.ts) no chão, nos pés do monstro */
  drop?: (item: string, x: number, y: number) => void;
}

/** Dano de um golpe fatal em quem é imune a ele (chefes) */
const INSTAKILL_IMMUNE_DAMAGE = 250;
/** Ataques à distância ao mesmo tempo (fichas por cena): os outros esperam a vez */
const MAX_ATTACKERS = 2;
/** Folga (px) em que o monstro já conta o lugar seguro como barreira */
const WARD_PAD = 8;
/** Quem está com ficha de ataque, por cena (limpo quando a cena fecha: as cenas são reaproveitadas) */
const attackers = new Map<Phaser.Scene, Set<Enemy>>();
/** Do que cada monstro é feito: o som do golpe nele (os outros: carne) */
const MATTER: Partial<Record<MonsterKind, Matter>> = {
  gunner: 'rotten', sentry: 'rotten', herald: 'rotten', drowned: 'rotten', fallen: 'metal', wraith: 'mist', banshee: 'mist', crab: 'shell', barnacle: 'shell', jelly: 'jelly',
};
/** Passos que se ouvem: a cada quantos px andados e com que som */
const TREADS: Partial<Record<MonsterKind, [stride: number, sound: string]>> = {
  fallen: [34, 'stomp.1'], angler: [44, 'stomp.1'], brute: [46, 'stomp.2'], abomination: [54, 'stomp.2'], tidemother: [54, 'stomp.2'],
};
/** Sem ver o jogador por este tempo (ms), o monstro dá o alarme quando o vê de novo */
const FORGET_MS = 4000;
/** Resmungos (ms): intervalo de cada monstro e folga entre dois monstros */
const MURMUR_MS = [4500, 11000] as const;
const MURMUR_GAP_MS = 1400;
let lastMurmur = 0;

/**
 * Base dos monstros: alvo do combate no time "monster" (não se ferem entre si), dano por contato,
 * pisca branco ao levar dano e morre com um achatamento. Cada tipo implementa `think`.
 */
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
  /** Atravessa vigas (o fantasma dos chefes) */
  floats = false;
  /** Para que lado há um lugar seguro barrando o caminho (0 = nenhum) */
  protected ward: 1 | -1 | 0 = 0;
  /** Onde nasceu: quem persegue volta para cá quando perde o jogador */
  protected readonly homeX: number;
  /** Voz dele (beast.<voz>.* no audio/bank.ts) */
  protected voice: string;
  matter?: Matter;
  /** Tempo (ms) entre dois gritos de dor */
  protected painGap = 380;
  private painAt = 0;
  private seenAt = -Infinity;
  private murmurIn = Phaser.Math.Between(1500, MURMUR_MS[1]);
  private trodden = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    readonly kind: MonsterKind,
    readonly ctx: EnemyContext,
  ) {
    super(scene, x, y, monsterTexture(kind), 0);
    this.homeX = x;
    this.voice = kind;
    this.matter = MATTER[kind];
    const stats = MONSTERS[kind];
    this.hp = this.maxHp = Math.round(stats.hp * Enemy.hpMult);
    this.contactDamage = stats.damage;
    this.fxColor = stats.color;
    this.blood = stats.blood;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.fit(MONSTER_FRAMES[kind], stats.body);
  }

  /** Apoia o desenho na linha do chão do quadro (o contorno das patas passa um pouco dela) e põe o corpo em pé nela */
  protected fit([w, h, feet]: MonsterFrame, [bw, bh]: readonly [number, number]) {
    this.setOrigin(0.5, feet / h);
    this.body.setSize(bw, bh, false);
    this.body.setOffset((w - bw) / 2, feet - bh);
  }

  /** Toda animação começa no ritmo dela: só `stride` muda */
  override play(key: string, ignoreIfPlaying?: boolean) {
    this.anims.timeScale = 1;
    return super.play(key, ignoreIfPlaying);
  }
  /** Toca a animação de andar no ritmo do chão: ela foi feita para a velocidade `speed` */
  stride(name: string, speed: number) {
    this.play(name, true);
    this.anims.timeScale = Math.abs(this.body.velocity.x) / speed;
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
    this.flash();
    this.scene.time.delayedCall(60, () => this.active && !this.dead && this.restoreTint());
    if (this.hp > 0) {
      const now = performance.now();
      if (damage && now - this.painAt > this.painGap) {
        this.painAt = now;
        this.cry('pain');
      }
      this.onHurt(hit);
      this.emit('hurt', this);
      return false;
    }
    this.die();
    return true;
  }

  /** Clarão de quem levou tiro */
  protected flash() {
    this.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
  }
  /** Cor normal (o chefe fica vermelho quando enfurecido) */
  protected restoreTint() {
    this.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
  }

  /** Reação ao dano (padrão: nada; os leves recuam) */
  protected onHurt(_hit: Hit) {}

  protected die() {
    this.cry('die');
    this.expire();
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scaleY: 0.2,
      duration: 180,
      onComplete: () => this.destroy(),
    });
  }

  /** Deixa de existir para o jogo: solta o que carregava, sai da física e avisa quem conta os mortos */
  protected expire() {
    this.dead = true;
    this.releaseAttack();
    const stats = MONSTERS[this.kind] as { drop?: string; dropChance?: number };
    if (stats.drop && Math.random() < (stats.dropChance ?? 1)) this.ctx.drop?.(stats.drop, this.x, this.y);
    this.body.enable = false;
    this.anims.stop();
    this.emit('died', this);
  }

  preUpdate(time: number, delta: number) {
    super.preUpdate(time, delta);
    if (this.dead) return;
    this.think(time, delta);
    if (this.dead) return;
    this.keepOut();
    this.sound(delta);
    this.setFlipX(this.dir < 0);
  }

  /** Solta a voz do monstro, se ele tiver uma para isto */
  cry(act: Act, vol = 1) {
    const name = `beast.${this.voice}.${act}`;
    if (hasSound(name)) play(name, this.body.center, { vol });
  }

  /** Viu o jogador: se fazia tempo que não via, dá o alarme */
  protected notice() {
    const now = performance.now();
    if (now - this.seenAt > FORGET_MS) this.cry('alert');
    this.seenAt = now;
  }

  /** Passos pesados e resmungos de quem está por perto, um monstro de cada vez */
  private sound(delta: number) {
    const tread = TREADS[this.kind];
    if (tread && this.onFloor) {
      this.trodden += Math.abs(this.body.velocity.x * delta) / 1000;
      if (this.trodden > tread[0]) {
        this.trodden = 0;
        play(tread[1], this);
      }
    }
    this.murmurIn -= delta;
    if (this.murmurIn > 0) return;
    this.murmurIn = Phaser.Math.Between(...MURMUR_MS);
    const now = performance.now();
    if (now - lastMurmur < MURMUR_GAP_MS || Math.hypot(this.player.x - this.x, this.player.y - this.y) > 560) return;
    lastMurmur = now;
    this.cry('idle');
  }

  /** Não entra no lugar seguro: para na borda; se já estiver dentro, sai */
  private keepOut() {
    this.ward = 0;
    const { body } = this;
    const zone = this.ctx.sanctuary.touching(body, WARD_PAD);
    if (!zone) return;
    const v = body.velocity;
    // Por cima ou por baixo: quem voa só não atravessa a borda
    if (body.bottom <= zone.y || body.y >= zone.y + zone.h) {
      const toward = body.bottom <= zone.y ? 1 : -1;
      if (v.y * toward > 0 && !body.allowGravity) v.y = 0;
      return;
    }
    const out = body.center.x < zone.x + zone.w / 2 ? -1 : 1;
    this.ward = out > 0 ? -1 : 1;
    if (body.right > zone.x && body.x < zone.x + zone.w) v.x = out * Math.max(60, v.x * out);
    else if (v.x * out < 0) v.x = 0;
  }

  protected abstract think(time: number, delta: number): void;

  // ---------- ajudas para as IAs (públicas: as cabeças dos chefes ficam fora da classe) ----------
  get player() {
    return this.ctx.player;
  }

  /** Para os monstros, o jogador morto ou num lugar seguro não existe */
  protected get playerGone() {
    const { player } = this;
    return player.dead || this.ctx.sanctuary.contains(player.x, player.body.center.y);
  }

  /** Ia andar para dentro de um lugar seguro */
  protected get wardAhead() {
    return this.ward === this.dir;
  }

  get onFloor() {
    return this.body.blocked.down;
  }

  /** Vê o jogador: perto (`range`), numa faixa de altura (`dyMax`) e sem parede no meio */
  protected seesPlayer(range: number, dyMax = 140) {
    const p = this.player;
    if (this.playerGone) return false;
    const eyeY = this.body.center.y - this.body.height * 0.25;
    if (Math.abs(p.x - this.x) > range || Math.abs(p.body.center.y - eyeY) > dyMax) return false;
    const sees = this.ctx.combat.clearLine(this.x, eyeY, p.x, p.body.center.y);
    if (sees) this.notice();
    return sees;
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
  face() {
    this.dir = this.player.x >= this.x ? 1 : -1;
  }

  get hitWall() {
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
    if (this.hitWall || this.edgeAhead || this.wardAhead) this.dir = this.dir > 0 ? -1 : 1;
    this.body.setVelocityX(this.onFloor ? this.dir * speed : this.body.velocity.x);
  }
}
