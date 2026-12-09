import Phaser from 'phaser';
import { slotRank, WEAPON_ORDER, WEAPONS, type WeaponDef, type WeaponId } from '../data/weapons';

/** Armas que o jogador tem, munição de cada uma e a arma em mãos. Dispara `change`. */
export class Arsenal extends Phaser.Events.EventEmitter {
  private ammo = new Map<WeaponId, number>();
  private cooldown = 0;
  current: WeaponId = 'saw';
  /** Cheat (godmode): atirar não gasta munição */
  infinite = false;
  /** Definições trocadas (campanha: data/campaign.ts) */
  private overrides: Partial<Record<WeaponId, WeaponDef>> = {};

  /** Sem lista: só a Serra (arma básica de todo mundo) */
  constructor(start: WeaponId[] = ['saw']) {
    super();
    for (const id of start) this.ammo.set(id, WEAPONS[id].startAmmo);
    this.current = start[0] ?? 'saw';
  }

  get def(): WeaponDef {
    return this.defOf(this.current);
  }

  defOf(id: WeaponId): WeaponDef {
    return this.overrides[id] ?? WEAPONS[id];
  }

  /** Usa definições próprias para algumas armas (data/campaign.ts) */
  useDefs(defs: Partial<Record<WeaponId, WeaponDef>>) {
    this.overrides = defs;
    for (const [id, def] of Object.entries(defs) as [WeaponId, WeaponDef][]) if (this.ammo.has(id)) this.ammo.set(id, def.startAmmo);
    this.emit('change');
  }

  has(id: WeaponId) {
    return this.ammo.has(id);
  }

  ammoOf(id: WeaponId) {
    return this.ammo.get(id) ?? 0;
  }

  /** Armas na ordem das teclas, com a munição de cada. */
  list() {
    return [...this.ammo.entries()]
      .map(([id, ammo]) => ({ id, ammo }))
      .sort((a, b) => slotRank(this.defOf(a.id).slot) - slotRank(this.defOf(b.id).slot));
  }

  /** Dá a arma (ou só munição, se já tiver). Retorna se pegou algo. */
  give(id: WeaponId, amount = this.defOf(id).startAmmo) {
    const def = this.defOf(id);
    const had = this.ammo.get(id);
    if (had !== undefined && had >= def.maxAmmo) return false;
    this.ammo.set(id, Math.min(def.maxAmmo, (had ?? 0) + amount));
    this.emit('change');
    return true;
  }

  /** Volta ao arsenal inicial (renascer na arena). */
  reset(start: WeaponId[]) {
    this.ammo.clear();
    for (const id of start) this.ammo.set(id, WEAPONS[id].startAmmo);
    this.current = start[0];
    this.cooldown = 0;
    this.emit('change');
  }

  /** Copia o estado vindo do host (cliente no multiplayer). */
  sync(ammo: [WeaponId, number][], current: WeaponId) {
    const same =
      current === this.current &&
      ammo.length === this.ammo.size &&
      ammo.every(([id, n]) => this.ammo.get(id) === n);
    if (same) return;
    this.ammo = new Map(ammo);
    this.current = current;
    this.emit('change');
  }

  /** Munição infinita em todas as armas que tem (treino): nada gasta nem some */
  unlimited() {
    for (const id of this.ammo.keys()) this.ammo.set(id, Infinity);
    this.emit('change');
  }

  select(id: WeaponId) {
    if (id === this.current || !this.ammoOf(id)) return false;
    this.current = id;
    this.cooldown = Math.max(this.cooldown, 150); // tempo de troca
    this.emit('change');
    return true;
  }

  selectSlot(slot: number) {
    const found = this.list().find((w) => WEAPONS[w.id].slot === slot);
    return found ? this.select(found.id) : false;
  }

  /** Próxima (+1) ou anterior (-1) arma com munição. */
  cycle(dir: number) {
    const usable = this.list().filter((w) => w.ammo > 0);
    const i = usable.findIndex((w) => w.id === this.current);
    if (usable.length < 2) return false;
    return this.select(usable[Phaser.Math.Wrap(i + dir, 0, usable.length)].id);
  }

  update(delta: number) {
    this.cooldown -= delta;
  }

  get ready() {
    return this.cooldown <= 0 && this.ammoOf(this.current) > 0;
  }

  /** Disparou: gasta munição (se `spend`) e inicia o tempo de recarga da arma (vezes `rate`). */
  fired(spend: boolean, rate = 1) {
    this.cooldown = this.def.cooldown * rate;
    if (!spend || this.infinite) return;
    const left = this.ammoOf(this.current) - 1;
    if (this.def.singleUse && left <= 0) this.ammo.delete(this.current);
    else this.ammo.set(this.current, left);
    if (left <= 0) this.switchToBest();
    this.emit('change');
  }

  private switchToBest() {
    const best = WEAPON_ORDER.find((id) => this.ammoOf(id) > 0 && !this.defOf(id).singleUse);
    if (best) this.current = best;
  }
}
