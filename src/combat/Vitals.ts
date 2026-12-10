import Phaser from 'phaser';

/** A armadura absorve esta fração do dano, enquanto durar */
export const ARMOR_ABSORB = 2 / 3;
export const MAX_ARMOR = 200;
/** Acima do máximo normal (mega-vida, armadura > 100), perde 1 ponto por segundo */
const DECAY_MS = 1000;
const ARMOR_SOFT_CAP = 100;

/** Vida e armadura. Dispara `change` a cada mudança. */
export class Vitals extends Phaser.Events.EventEmitter {
  armor = 0;
  private decayTimer = 0;

  constructor(
    public maxHp: number,
    public hp = maxHp,
  ) {
    super();
  }

  get alive() {
    return this.hp > 0;
  }

  /** Aplica dano (a armadura absorve 2/3). Retorna quanto saiu da vida. */
  damage(amount: number, instakill = false) {
    if (!this.alive) return 0;
    // Dano sempre inteiro (arredondado; o que era > 0 tira ao menos 1)
    amount = amount > 0 ? Math.max(1, Math.round(amount)) : 0;
    let taken: number;
    if (instakill) {
      taken = this.hp;
    } else {
      const absorbed = Math.min(this.armor, Math.ceil(amount * ARMOR_ABSORB));
      this.armor -= absorbed;
      taken = amount - absorbed;
    }
    this.hp = Math.max(0, this.hp - taken);
    this.emit('change');
    return taken;
  }

  /** Cura até `cap` (padrão: vida máxima). Nunca reduz quem já está acima. Retorna se curou algo. */
  heal(amount: number, cap = this.maxHp) {
    if (this.hp >= cap) return false;
    this.hp = Math.min(cap, this.hp + amount);
    this.emit('change');
    return true;
  }

  addArmor(amount: number, cap = MAX_ARMOR) {
    if (this.armor >= cap) return false;
    this.armor = Math.min(cap, this.armor + amount);
    this.emit('change');
    return true;
  }

  /** Copia o estado vindo do host (cliente no multiplayer). */
  sync(hp: number, armor: number) {
    if (hp === this.hp && armor === this.armor) return;
    this.hp = hp;
    this.armor = armor;
    this.emit('change');
  }

  reset(hp = this.maxHp, armor = 0) {
    this.hp = hp;
    this.armor = armor;
    this.emit('change');
  }

  /** Vida acima do máximo e armadura acima de 100 caem aos poucos. */
  update(delta: number) {
    if (this.hp <= this.maxHp && this.armor <= ARMOR_SOFT_CAP) return;
    this.decayTimer += delta;
    if (this.decayTimer < DECAY_MS) return;
    this.decayTimer = 0;
    if (this.hp > this.maxHp) this.hp--;
    if (this.armor > ARMOR_SOFT_CAP) this.armor--;
    this.emit('change');
  }
}
