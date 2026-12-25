import Phaser from 'phaser';
import { ITEMS_SHEET, showItem } from '../art/items';
import { weaponTexture } from '../art/sprites';
import { ITEMS, POWER_DURATION, POWERS, type ItemDef } from '../data/items';
import { ammoPackAmount, randomWeapon, WEAPONS, type WeaponId } from '../data/weapons';
import { GLOW_DEPTH, lightingOf } from '../systems/Lighting';
import { addAura } from './Floating';
import type { Player } from './Player';

/** Item com a arma já definida (o sorteio de `w-random` já aconteceu) */
export type ResolvedItem = Exclude<ItemDef, { kind: 'weapon' }> | { kind: 'weapon'; weapon: WeaponId; respawn: number };

/** Aplica o item no jogador. Retorna false se não serviu (vida cheia, munição no máximo...): o item fica. */
export function applyItem(def: ResolvedItem, player: Player): boolean {
  switch (def.kind) {
    case 'health':
      return player.vitals.heal(def.amount, Math.round((def.cap * player.vitals.maxHp) / 100));
    case 'armor':
      return player.vitals.addArmor(def.amount, def.cap);
    case 'weapon': {
      const isNew = !player.arsenal.has(def.weapon);
      const took = player.arsenal.give(def.weapon);
      // Arma nova vai direto para a mão
      if (isNew && took) player.arsenal.select(def.weapon);
      return took;
    }
    case 'ammo':
      return player.arsenal.has(def.weapon) && player.arsenal.give(def.weapon, def.amount);
    case 'power':
      player.givePower(def.power, POWER_DURATION);
      return true;
    case 'fury':
      if (!player.duelist || player.duelist.furious) return false;
      player.duelist.rouse(def.amount);
      return true;
    case 'meat': {
      const { duelist, vitals } = player;
      if (!duelist || (duelist.hunger < 1 && vitals.hp >= vitals.maxHp)) return false;
      duelist.feed(null, def.amount, def.heal);
      return true;
    }
    case 'ammoAll': {
      if (player.duelist) return player.duelist.feast();
      // Só as armas que já tem; cada uma ganha um sorteio próprio
      let took = false;
      for (const id of Object.keys(WEAPONS) as WeaponId[]) {
        if (!player.arsenal.has(id)) continue;
        const amount = ammoPackAmount(player.arsenal.defOf(id));
        if (amount > 0 && player.arsenal.give(id, amount)) took = true;
      }
      return took;
    }
  }
}

const ITEM_SOUNDS: Record<ItemDef['kind'], string> = {
  health: 'heal', armor: 'armor', weapon: 'weapon', ammo: 'ammo', ammoAll: 'ammo', power: 'power', fury: 'fury', meat: 'meat',
};
export const itemSound = (def: ItemDef, act = 1) => `item.${def.kind === 'ammoAll' && act === 2 ? 'fury' : ITEM_SOUNDS[def.kind]}`;

/** Nome mostrado ao pegar */
export function itemName(def: ResolvedItem, act = 1) {
  switch (def.kind) {
    case 'health':
      return def.amount === 100 ? 'MEGA VIDA' : `VIDA +${def.amount}`;
    case 'armor':
      return `ARMADURA +${def.amount}`;
    case 'weapon':
      return WEAPONS[def.weapon].name.toUpperCase();
    case 'ammo':
      return `${WEAPONS[def.weapon].name.toUpperCase()} +${def.amount}`;
    case 'power':
      return POWERS[def.power].name;
    case 'ammoAll':
      return act === 2 ? 'BANQUETE' : 'MUNIÇÃO GERAL';
    case 'fury':
      return 'FÚRIA';
    case 'meat':
      return 'CARNE';
  }
}

/** Desenho (item do atlas ou ícone da arma: art/items.ts) e cor do brilho */
function lookOf(def: ResolvedItem, act: number): [look: string, color: number] {
  switch (def.kind) {
    case 'health':
      return [def.amount <= 5 ? 'vial' : def.amount >= 100 ? 'mega' : def.amount >= 50 ? 'flasks' : 'flask', 0xff4a50];
    case 'armor':
      return [def.amount <= 5 ? 'shard' : def.amount >= 100 ? 'heavy' : 'vest', 0xb8c8e0];
    case 'weapon':
      return [weaponTexture(def.weapon), 0xffcd75];
    case 'ammo':
      return [`ammo-${def.weapon}`, 0xffa04a];
    case 'ammoAll':
      return [act === 2 ? 'feast' : 'ammo-all', 0xffcd75];
    case 'fury':
      return ['fury', 0xff6a3a];
    case 'meat':
      return ['meat', 0xff8a7a];
    case 'power':
      return [def.power, POWERS[def.power].color];
  }
}

/** Raio da luz que os poderes e a Mega espalham em volta */
const BEACON_R = 90;
/** Quanto os itens das arenas brilham por cima da escuridão: têm de ser vistos de longe, contra qualquer pedra */
const SHINE = 0.5;

/** Item no chão da arena. Quem pega é decidido pela cena (no PvP, o host). */
export class Pickup extends Phaser.GameObjects.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;
  readonly base: ItemDef;
  available = true;
  /** Arma sorteada (só em `w-random`) */
  rolled: WeaponId | null = null;
  /** Quanto vem nele, se não for o de sempre */
  private readonly amount?: number;
  private act = 1;
  private aura: Phaser.GameObjects.Image;
  /** O brilho próprio: o mesmo desenho, somado por cima da luz */
  private shine?: Phaser.GameObjects.Sprite;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    readonly id: string,
    { shiny = false, act = 1, amount }: { shiny?: boolean; act?: number; amount?: number } = {},
  ) {
    // Apoiado no ponto do mapa (pés no fundo da célula), flutuando um pouco
    super(scene, x, y - 17, ITEMS_SHEET);
    this.base = ITEMS[id];
    if (this.isRandom) this.rolled = randomWeapon();
    this.amount = amount;
    this.act = act;
    const [, color] = lookOf(this.def, act);
    this.aura = addAura(scene, this.x, this.y, color);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.body.setSize(24, 24);
    if (shiny) this.shine = scene.add.sprite(x, this.y, ITEMS_SHEET).setDepth(GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD).setAlpha(SHINE);
    this.applyLook();
    scene.tweens.add({ targets: this.parts, y: this.y - 4, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // Poderes e Mega: farol que pulsa e ilumina em volta (só existem nas arenas)
    if (this.base.kind === 'power' || (this.base.kind === 'health' && this.base.amount >= 100)) {
      this.aura.setDepth(GLOW_DEPTH).setScale(0.75);
      scene.tweens.add({ targets: this.aura, alpha: 0.5, scale: 1, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      lightingOf(scene)?.follow(this, () => (this.available ? BEACON_R : 0), 0, color);
    }
  }

  private get parts(): Phaser.GameObjects.Components.Visible[] {
    return [this, this.aura, ...(this.shine ? [this.shine] : [])];
  }

  get isRandom() {
    return this.base.kind === 'weapon' && this.base.weapon === 'random';
  }

  /** O item como está agora (com a arma sorteada, se for o caso) */
  get def(): ResolvedItem {
    const { base, amount } = this;
    if (base.kind === 'weapon') return { ...base, weapon: this.rolled ?? (base.weapon as WeaponId) };
    return amount !== undefined && 'amount' in base ? { ...base, amount } : base;
  }

  private applyLook() {
    const [look] = lookOf(this.def, this.act);
    showItem(this, look);
    if (this.shine) showItem(this.shine, look);
  }

  /** Some e volta depois do tempo de respawn do item (com nova arma, se for sorteado). */
  take() {
    this.setAvailable(false);
    this.scene.time.delayedCall(this.base.respawn, () => {
      if (this.isRandom) this.setRolled(randomWeapon());
      this.setAvailable(true);
    });
  }

  /** Mostra/esconde (no cliente, o estado vem do host) */
  setAvailable(on: boolean) {
    if (on === this.available) return;
    this.available = on;
    for (const part of this.parts) part.setVisible(on);
    if (on) {
      this.setAlpha(0);
      this.scene.tweens.add({ targets: this, alpha: 1, duration: 300 });
    }
  }

  setRolled(weapon: WeaponId) {
    if (weapon === this.rolled) return;
    this.rolled = weapon;
    this.applyLook();
  }
}
