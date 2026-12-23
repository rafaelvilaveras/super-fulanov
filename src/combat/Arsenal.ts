import Phaser from 'phaser';
import { levelColor, slotRank, WEAPON_LEVEL_MULT, WEAPON_ORDER, WEAPONS, type WeaponDef, type WeaponId } from '../data/weapons';

/** Armas que o jogador tem, munição de cada uma e a arma em mãos. Dispara `change`. */
export class Arsenal extends Phaser.Events.EventEmitter {
  private ammo = new Map<WeaponId, number>();
  private cooldown = 0;
  current: WeaponId = 'pistol';
  /** Cheat (godmode): atirar não gasta munição */
  infinite = false;
  /** Definições trocadas (campanha: data/campaign.ts) */
  private overrides: Partial<Record<WeaponId, WeaponDef>> = {};
  /** Nível de upgrade de cada arma (campanha); o dano cresce com ele */
  private levels = new Map<WeaponId, number>();
  /** Definições com o dano do nível, por "id:nível" */
  private leveled = new Map<string, WeaponDef>();

  /** Sem lista: só a Serra (arma básica de todo mundo) */
  constructor(start: WeaponId[] = ['pistol']) {
    super();
    for (const id of start) this.ammo.set(id, WEAPONS[id].startAmmo);
    this.current = start[0] ?? 'pistol';
  }

  get def(): WeaponDef {
    return this.defOf(this.current);
  }

  defOf(id: WeaponId): WeaponDef {
    const base = this.overrides[id] ?? WEAPONS[id];
    const level = this.levelOf(id);
    if (!level) return base;
    const key = `${id}:${level}`;
    let def = this.leveled.get(key);
    if (!def) {
      const mult = WEAPON_LEVEL_MULT[level];
      def = {
        ...base,
        level,
        damage: Math.round(base.damage * mult),
        range: base.reachUp ? (base.range ?? 0) + base.reachUp * level : base.range,
        color: levelColor(base.color, level, base.mkColor),
        // Projéteis com desenho próprio de cada nível (<textura>-mk2/-mk3: art/effects.ts)
        texture: base.texture ? `${base.texture}-mk${level + 1}` : undefined,
      };
      if (base.splash) def.splash = { ...base.splash, damage: Math.round(base.splash.damage * mult) };
      this.leveled.set(key, def);
    }
    return def;
  }

  levelOf(id: WeaponId) {
    return this.levels.get(id) ?? 0;
  }

  /** Muda o nível de upgrade da arma (mesmo que ainda não a tenha) */
  setLevel(id: WeaponId, level: number) {
    if (this.levelOf(id) === level) return;
    this.levels.set(id, level);
    this.emit('change');
  }

  /** Usa definições próprias para algumas armas (data/campaign.ts) */
  useDefs(defs: Partial<Record<WeaponId, WeaponDef>>) {
    this.overrides = defs;
    this.leveled.clear();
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
      .map(([id, ammo]) => ({ id, ammo, level: this.levelOf(id) }))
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

  /** Põe a munição direto (pode passar do máximo; cheat ARMAS). Dá a arma se não tiver. */
  setAmmo(id: WeaponId, amount: number) {
    this.ammo.set(id, amount);
    this.emit('change');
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

  /** Tecla numérica: com mais de uma arma na mesma tecla (Pistola e Serra no 1), apertar de novo alterna */
  selectSlot(slot: number) {
    const group = this.list().filter((w) => WEAPONS[w.id].slot === slot && w.ammo > 0);
    if (!group.length) return false;
    const i = group.findIndex((w) => w.id === this.current);
    return this.select(group[(i + 1) % group.length].id);
  }

  /** Tem arma nesta tecla, mas sem munição nenhuma */
  spent(slot: number) {
    const group = this.list().filter((w) => WEAPONS[w.id].slot === slot);
    return group.length > 0 && group.every((w) => !w.ammo);
  }

  /** Tira a arma do arsenal (Pistola ao entrar no Ato 2) */
  remove(id: WeaponId) {
    if (!this.ammo.delete(id)) return;
    if (this.current === id) this.current = this.list()[0]?.id ?? 'pistol';
    this.emit('change');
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
