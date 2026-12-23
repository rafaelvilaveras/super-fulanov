import Phaser from 'phaser';
import { armorTexture, powerTexture, weaponTexture } from '../art/sprites';
import { ZOOM } from '../config';
import { ITEMS, POWER_DURATION, POWERS, type ItemDef } from '../data/items';
import { ammoPackAmount, randomWeapon, WEAPONS, type WeaponId } from '../data/weapons';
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
      // Arma nova vai direto para a mão (exceto a Serra, que é corpo a corpo)
      if (isNew && took && WEAPONS[def.weapon].kind !== 'melee') player.arsenal.select(def.weapon);
      return took;
    }
    case 'ammo':
      return player.arsenal.has(def.weapon) && player.arsenal.give(def.weapon, def.amount);
    case 'power':
      player.givePower(def.power, POWER_DURATION);
      return true;
    case 'ammoAll': {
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

const ITEM_SOUNDS: Record<ItemDef['kind'], string> = { health: 'heal', armor: 'armor', weapon: 'weapon', ammo: 'ammo', ammoAll: 'ammo', power: 'power' };
export const itemSound = (def: ItemDef) => `item.${ITEM_SOUNDS[def.kind]}`;

/** Nome mostrado ao pegar */
export function itemName(def: ResolvedItem) {
  switch (def.kind) {
    case 'health':
      return def.amount === 100 ? 'MEGA VIDA' : `VIDA +${def.amount}`;
    case 'armor':
      return `ARMADURA +${def.amount}`;
    case 'weapon':
      return WEAPONS[def.weapon].name.toUpperCase();
    case 'ammo':
      return `MUNIÇÃO: ${WEAPONS[def.weapon].name}`;
    case 'power':
      return POWERS[def.power].name;
    case 'ammoAll':
      return 'MUNIÇÃO GERAL';
  }
}

function look(def: ResolvedItem): { texture: string; color: number; scale: number; label?: string } {
  switch (def.kind) {
    case 'health':
      if (def.amount >= 100) return { texture: powerTexture('mega'), color: 0xffffff, scale: 1 };
      return { texture: def.amount <= 5 ? 'item-vial' : def.amount >= 50 ? 'item-health-50' : 'item-health', color: 0xffffff, scale: 1 };
    case 'armor':
      return { texture: armorTexture(def.amount), color: 0xffffff, scale: 1 };
    case 'weapon':
      return { texture: weaponTexture(def.weapon), color: 0xffffff, scale: 1 };
    case 'ammo':
      return { texture: 'item-ammo', color: WEAPONS[def.weapon].color, scale: 1, label: String(WEAPONS[def.weapon].slot) };
    case 'power':
      return { texture: powerTexture(def.power), color: 0xffffff, scale: 1 };
    case 'ammoAll':
      return { texture: 'item-ammo', color: 0xffcd75, scale: 1.25, label: '+' };
  }
}

/** Item no chão da arena. Quem pega é decidido pela cena (no PvP, o host). */
export class Pickup extends Phaser.GameObjects.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;
  readonly base: ItemDef;
  available = true;
  /** Arma sorteada (só em `w-random`) */
  rolled: WeaponId | null = null;
  private label?: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    readonly id: string,
  ) {
    // Apoiado no ponto do mapa (pés no fundo da célula), flutuando um pouco
    super(scene, x, y - 14, 'pixel');
    this.base = ITEMS[id];
    if (this.isRandom) this.rolled = randomWeapon();
    const { label } = look(this.def);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.body.setSize(24, 24);
    this.applyLook();
    if (label) {
      this.label = scene.add
        .text(x, y - 2, label, { fontFamily: 'monospace', fontSize: '12px', color: '#f4f4f4', resolution: ZOOM })
        .setOrigin(0.5);
    }
    scene.tweens.add({ targets: this, y: this.y - 4, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // Power-ups e Mega pulsam para chamar atenção
    if (this.base.kind === 'power' || (this.base.kind === 'health' && this.base.amount >= 100)) {
      scene.tweens.add({ targets: this, scale: this.scale * 1.15, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
  }

  get isRandom() {
    return this.base.kind === 'weapon' && this.base.weapon === 'random';
  }

  /** O item como está agora (com a arma sorteada, se for o caso) */
  get def(): ResolvedItem {
    if (this.base.kind === 'weapon') return { ...this.base, weapon: this.rolled ?? (this.base.weapon as WeaponId) };
    return this.base;
  }

  private applyLook() {
    const { texture, color, scale } = look(this.def);
    this.setTexture(texture).setTint(color).setScale(scale);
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
    this.setVisible(on);
    this.label?.setVisible(on);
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
