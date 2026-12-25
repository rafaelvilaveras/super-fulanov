import Phaser from 'phaser';
import { isArm, levelColor, slotRank, WEAPON_LEVEL_MULT, WEAPON_ORDER, WEAPONS, type ArmId, type WeaponDef, type WeaponId } from '../data/weapons';

/** Armas que o jogador tem, munição de cada uma e a arma em mãos (no Ato 2, a lâmina e a forma do braço). Dispara `change`. */
export class Arsenal extends Phaser.Events.EventEmitter {
  private ammo = new Map<WeaponId, number>();
  private cooldown = 0;
  /** De quanto partiu a espera de agora (ms) */
  private span = 1;
  current: WeaponId = 'pistol';
  /** Ato 2: a forma do braço em uso (null: ainda não tem nenhuma) */
  arm: ArmId | null = null;
  /** Cheat (godmode): atirar não gasta munição */
  infinite = false;
  /** Nível de upgrade de cada arma (campanha); o dano cresce com ele */
  private levels = new Map<WeaponId, number>();
  /** Definições com o dano do nível, por "id:nível" */
  private leveled = new Map<string, WeaponDef>();

  /** Sem lista: só a Pistola */
  constructor(start: WeaponId[] = ['pistol']) {
    super();
    for (const id of start) this.ammo.set(id, WEAPONS[id].startAmmo);
    this.current = start[0] ?? 'pistol';
    this.arm = start.find(isArm) ?? null;
  }

  get def(): WeaponDef {
    return this.defOf(this.current);
  }

  defOf(id: WeaponId): WeaponDef {
    const base = WEAPONS[id];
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
        color: levelColor(base, level),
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
    if (isArm(id)) this.arm ??= id;
    this.emit('change');
    return true;
  }

  /** Põe a munição direto (pode passar do máximo; cheat ARMAS). Dá a arma se não tiver. */
  setAmmo(id: WeaponId, amount: number) {
    this.ammo.set(id, amount);
    if (isArm(id)) this.arm ??= id;
    this.emit('change');
  }

  /** Volta ao arsenal inicial (renascer na arena). */
  reset(start: WeaponId[]) {
    this.ammo.clear();
    for (const id of start) this.ammo.set(id, WEAPONS[id].startAmmo);
    this.current = start[0];
    this.arm = start.find(isArm) ?? null;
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

  /** Põe na mão; uma forma do braço muda só o braço, a lâmina continua a mesma */
  select(id: WeaponId) {
    if (id === this.current || id === this.arm || !this.ammoOf(id)) return false;
    if (isArm(id)) {
      this.arm = id;
      this.emit('change');
      return true;
    }
    this.current = id;
    this.wait(150); // tempo de troca
    this.emit('change');
    return true;
  }

  /** Põe na mão a primeira arma que tiver, se a de agora não for dele */
  draw() {
    const first = this.has(this.current) ? undefined : this.list().find((w) => w.ammo > 0 && !isArm(w.id));
    if (first) this.select(first.id);
  }

  /** A arma desta tecla, se tiver */
  private inSlot(slot: number) {
    return this.list().find((w) => WEAPONS[w.id].slot === slot);
  }
  selectSlot(slot: number) {
    const w = this.inSlot(slot);
    return !!w && this.select(w.id);
  }
  /** Tem a arma desta tecla, mas sem munição nenhuma */
  spent(slot: number) {
    return this.inSlot(slot)?.ammo === 0;
  }

  /** Próxima (+1) ou anterior (-1) arma com munição (o braço só troca pelas teclas) */
  cycle(dir: number) {
    const usable = this.list().filter((w) => w.ammo > 0 && !isArm(w.id));
    const i = usable.findIndex((w) => w.id === this.current);
    if (usable.length < 2) return false;
    return this.select(usable[Phaser.Math.Wrap(i + dir, 0, usable.length)].id);
  }

  update(delta: number) {
    this.cooldown -= delta;
  }

  /** Não atira por `ms` (ou pelo que já faltava, se for mais) */
  private wait(ms: number) {
    if (ms <= this.cooldown) return;
    this.cooldown = ms;
    this.span = ms;
  }

  /** Recarga: 0 (acabou de atirar) a 1 (pronta) */
  get recharge() {
    return this.cooldown > 0 ? 1 - this.cooldown / this.span : 1;
  }

  get ready() {
    return this.cooldown <= 0 && this.ammoOf(this.current) > 0;
  }

  /** Disparou: gasta munição (se `spend`) e inicia o tempo de recarga da arma (vezes `rate`). */
  fired(spend: boolean, rate = 1) {
    this.cooldown = 0;
    this.wait(this.def.cooldown * rate);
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
