import Phaser from 'phaser';
import { MONSTER_FRAMES, monsterTexture, type MonsterFrame } from '../../art/sprites';
import type { Heat } from '../../art/heat';
import type { Act } from '../../audio/sounds/beasts';
import type { Combat } from '../../combat/Combat';
import type { Hit, Matter, Target } from '../../combat/types';
import { PLAYER } from '../../config';
import { MONSTERS, weightOf, type MonsterKind } from '../../data/monsters';
import { isGun } from '../../data/weapons';
import { hasSound, play } from '../../systems/Audio';
import type { Cinema } from '../../systems/Cinema';
import { fxOf } from '../../systems/Fx';
import type { Sanctuary } from '../../systems/Sanctuary';
import { rules } from '../../systems/Settings';
import { dizzy } from '../duel/trails';
import type { Player } from '../Player';
import type { Pack } from './Pack';
import type { Puppet } from './Puppet';

/** O que um monstro precisa saber do mundo */
export interface EnemyContext {
  player: Player;
  combat: Combat;
  ground: Phaser.Tilemaps.TilemapLayer;
  /** Lugares seguros em volta dos saves */
  sanctuary: Sanctuary;
  /** Caminhos, vez de atacar e alarme */
  pack: Pack;
  /** Câmera, faixas e cartão das cenas dos chefes */
  cinema: Cinema;
  /** Cria outro monstro (o chefe invoca larvas) */
  spawn: (kind: MonsterKind, x: number, y: number) => Enemy | null;
  /** Derruba um item (id em data/items.ts) no chão, nos pés do monstro */
  drop?: (item: string, x: number, y: number) => void;
}

/** Dano de um golpe fatal em quem é imune a ele (chefes) */
const INSTAKILL_IMMUNE_DAMAGE = 250;
/** Folga (px) em que o monstro já conta o lugar seguro como barreira */
const WARD_PAD = 8;
/** Do que cada monstro é feito: o som do golpe nele (os outros: carne) */
const MATTER: Partial<Record<MonsterKind, Matter>> = {
  gunner: 'rotten', sentry: 'rotten', herald: 'rotten', drowned: 'rotten', fallen: 'metal', wraith: 'mist', banshee: 'mist', crab: 'shell', barnacle: 'shell', jelly: 'jelly',
};
/** Passos que se ouvem: a cada quantos px andados e com que som */
const TREADS: Partial<Record<MonsterKind, [stride: number, sound: string]>> = {
  fallen: [34, 'stomp.1'], angler: [44, 'stomp.1'], brute: [46, 'stomp.2'], abomination: [54, 'stomp.2'], tidemother: [54, 'stomp.2'],
};
/** O brilho de um golpe de perto aparece este tempo antes dele (ms): a hora de aparar */
export const TELL_MS = 300;
/** Nenhum preparo encurta além disto (ms), em nível nenhum: menos que isto, nem quem já espera o golpe escapa */
const QUICKEST_MS = 320;
/** Aparado, fica aberto por este tempo (ms) */
const PARRIED_MS = 1700;
/** Tempo (ms) entre dois gritos de quem está sendo corroído */
const SEEP_PAIN_MS = 1500;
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
  /** Folga entre os ataques vezes isto (a GameScene põe: as fases que ensinam a jogar dão mais tempo) */
  static restMult = 1;
  protected dead = false;
  /** Atravessa vigas (quem voa) */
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
  /** Quanto ainda fica aberto (ms) */
  private opened = 0;
  /** Nas mãos do jogador, ou voando arremessado por ele: a cabeça dele para */
  puppet: Puppet | null = null;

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
    if (hit.seep) this.setTint(0x2a5010).setTintMode(Phaser.TintModes.ADD);
    else this.flash(!isGun(hit.weapon));
    this.scene.time.delayedCall(60, () => this.active && !this.dead && this.restoreTint());
    if (this.hp > 0) {
      const now = performance.now();
      if (damage && now - this.painAt > (hit.seep ? SEEP_PAIN_MS : this.painGap)) {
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

  /** Clarão de quem levou um golpe: todo branco no tiro; no corte (`near`), que para o mundo, só clareia */
  protected flash(near: boolean) {
    this.setTint(near ? 0x6e675d : 0xffffff).setTintMode(near ? Phaser.TintModes.ADD : Phaser.TintModes.FILL);
  }
  /** Cor normal (o chefe fica vermelho quando enfurecido) */
  protected restoreTint() {
    this.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
  }

  /** Reação ao dano (padrão: nada; os leves recuam) */
  protected onHurt(_hit: Hit) {}

  // ---------- contra a lâmina e o braço (Ato 2) ----------
  get weight() {
    return weightOf(this.kind);
  }
  /** Aberto: dá para executar e devorar */
  get exposed() {
    return !this.dead && this.opened > 0;
  }
  /** No meio de um golpe: aparado agora, ele se abre (fora disso, encostar nele só o afasta) */
  get attacking() {
    return false;
  }
  get offAim() {
    return !!this.puppet || !this.visible || this.alpha < 0.3;
  }
  /** Não fere quem encosta */
  get harmless() {
    return this.opened > 0 || !!this.puppet;
  }

  /** Larga o que fazia e fica sem ação por um tempo (padrão: nem sente) */
  stagger(_ms: number) {}
  /** Fica aberto por este tempo (ms) */
  daze(ms: number) {
    if (this.dead) return;
    const fresh = this.opened <= 0;
    this.opened = Math.max(this.opened, ms);
    this.stagger(ms);
    const fx = fresh && fxOf(this.scene);
    if (fx) dizzy(fx, () => (this.active && this.exposed ? { x: this.body.center.x, y: this.body.top - 8 } : null));
  }
  /** Já pagou por estar aberto (um naco arrancado, uma execução que não o matou): fecha-se */
  shut() {
    this.opened = 0;
  }
  /** O jogador aparou o golpe dele */
  parried() {
    this.daze(PARRIED_MS);
  }
  /** Levou um empurrão para longe de `x` (encostou em quem aparava) */
  rebuff(x: number) {
    this.stagger(260);
    this.body.setVelocityX(this.x < x ? -190 : 190);
  }
  /** Engolido: some sem deixar corpo */
  swallowed() {
    if (this.dead) return;
    this.cry('die');
    this.expire();
    this.destroy();
  }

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
    this.ctx.pack.release(this);
    const stats = MONSTERS[this.kind] as { drop?: string; dropChance?: number };
    if (stats.drop && Math.random() < (stats.dropChance ?? 1)) this.ctx.drop?.(stats.drop, this.x, this.y);
    this.body.enable = false;
    this.anims.stop();
    this.emit('died', this);
  }

  preUpdate(time: number, delta: number) {
    // Peso dos golpes: com o mundo parado por um instante, eles também param
    if (this.scene.physics.world.isPaused) return;
    super.preUpdate(time, delta);
    if (this.dead) return;
    this.opened -= delta;
    if (this.body.velocity.y > PLAYER.maxFallSpeed) this.body.velocity.y = PLAYER.maxFallSpeed;
    if (this.puppet) return this.puppet.update(delta);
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

  // ---------- na dificuldade escolhida (data/difficulty.ts) ----------
  /** Um descanso entre estes tempos (ms) */
  protected breather([from, to]: readonly [number, number]) {
    return Phaser.Math.FloatBetween(from, to) * Enemy.restMult * rules().rest;
  }
  /** Quanto dura o preparo de um golpe que leva `ms` */
  ready(ms: number) {
    return Math.max(Math.min(ms, QUICKEST_MS), ms * rules().windup);
  }
  /** Emenda outro golpe? */
  protected again(chance: number) {
    return Math.random() < chance + (1 - chance) * rules().combo;
  }

  // ---------- ajudas para as IAs (públicas: as cabeças dos chefes ficam fora da classe) ----------
  get player() {
    return this.ctx.player;
  }

  /** Para os monstros, o jogador morto ou num lugar seguro não existe */
  protected get playerGone() {
    const { player } = this;
    return player.dead || this.ctx.sanctuary.contains(player.x, player.body.center.y);
  }

  /** Descendo por uma viga: ela não o segura */
  get slips() {
    return false;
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

  /** Olha para o jogador */
  face() {
    this.turnTo(this.player.x >= this.x ? 1 : -1);
  }
  /** Vira-se (os pesados demoram) */
  protected turnTo(dir: 1 | -1) {
    this.dir = dir;
  }

  /**
   * Golpe de perto: pega o jogador se ele estiver na caixa (px a partir dos pés, para o lado em que olha; as medidas vão
   * até o meio do corpo dele). Devolve se feriu.
   */
  protected blow(damage: number, reach: number, { behind = 8, high = 56, low = -12 } = {}) {
    const p = this.player;
    const ahead = (p.body.center.x - this.x) * this.dir;
    if (this.playerGone || ahead < -behind || ahead > reach || p.body.bottom < this.y - high || p.body.y > this.y - low) return false;
    return p.contactHit(this.x, damage, this);
  }

  /** Brilho no ponto de onde vem o golpe (à frente e acima dos pés): está para sair */
  protected warn(ahead: number, up: number, heat: Heat = 'steel', r = 9) {
    fxOf(this.scene)?.glint(() => ({ x: this.x + this.dir * ahead, y: this.y - up }), heat, r);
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
