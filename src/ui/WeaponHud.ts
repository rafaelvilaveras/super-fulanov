import type Phaser from 'phaser';
import { weaponTexture } from '../art/sprites';
import { UI_HEIGHT, UI_WIDTH } from '../config';
import { device } from '../controls/device';
import { isGun, MAX_WEAPON_LEVEL, SLOT_ORDER, slotRank, weaponName, WEAPONS } from '../data/weapons';
import type { HudArsenal } from './hud';
import { diamond } from './ornaments';
import { INK, piece, PX, write } from './type';

/** Embaixo da vida: a arma em mãos e a munição */
const HELD = { x: 32, y: 27 } as const;
/** Tracinhos no pé da tela, um por tecla: quase não ocupam espaço */
const TICK = { w: 5, gap: 7, y: UI_HEIGHT - 3 } as const;
/** Ao trocar, a arma aparece em cima dos tracinhos por este tempo (ms) */
const POP_MS = 1200;
const POP_Y = UI_HEIGHT - 14;
/** Com esta fração da munição inicial ou menos, o número pisca */
const LOW_AMMO = 0.25;

type Held = HudArsenal['weapons'][number];

/** Largura do que está desenhado numa textura (os três níveis de uma arma dividem a mesma caixa, com folga) */
const widths = new Map<string, number>();
export function drawnWidth(scene: Phaser.Scene, key: string) {
  const known = widths.get(key);
  if (known) return known;
  const source = scene.textures.get(key).getSourceImage() as HTMLImageElement;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [source.width, source.height];
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(source, 0, 0);
  const { data } = ctx.getImageData(0, 0, source.width, source.height);
  let right = 1;
  for (let i = 0; i < data.length; i += 4) if (data[i + 3]) right = Math.max(right, ((i / 4) % source.width) + 1);
  widths.set(key, right);
  return right;
}

/** Um losango por nível (Mk II, Mk III), embaixo do desenho */
export function levelPips(g: Phaser.GameObjects.Graphics, x: number, y: number, level: number, color: number) {
  for (let i = 0; i < Math.min(level, MAX_WEAPON_LEVEL); i++) {
    g.fillStyle(0x08060a);
    diamond(g, x + i * 5, y, 2.5);
    g.fillStyle(color);
    diamond(g, x + i * 5, y, 1.5);
  }
}

/** Sombra atrás de uma linha do HUD, que some para a direita */
export function shade(g: Phaser.GameObjects.Graphics, from: number, to: number, y: number, force = 0.55) {
  for (let x = from; x < to + 12; x += 1) {
    const k = Math.min(1, (x - from + 1) / 6, (to + 12 - x) / 18);
    g.fillStyle(0x08060a, force * k).fillRect(x, y - 6.5, 1, 13);
  }
}

/** A arma de fogo em mãos com a munição e, para as duas famílias, os tracinhos das teclas e o aviso de quando se troca */
export class WeaponHud {
  private g: Phaser.GameObjects.Graphics;
  private ticks: Phaser.GameObjects.Graphics;
  private icon: Phaser.GameObjects.Image;
  private ammo: Phaser.GameObjects.BitmapText;
  private endless: Phaser.GameObjects.Image;
  private pop: Phaser.GameObjects.Container;
  private popBack: Phaser.GameObjects.Graphics;
  private popIcon: Phaser.GameObjects.Image;
  private popKey: Phaser.GameObjects.BitmapText;
  private popName: Phaser.GameObjects.BitmapText;
  private popTimer?: Phaser.Time.TimerEvent;
  private popped?: Held['id'];
  /** Desenho do que estava em cada mão */
  private looks: { hand?: string; arm?: string } = {};
  private warn = false;
  private t = 0;

  constructor(
    private scene: Phaser.Scene,
    hud: Phaser.GameObjects.Layer,
  ) {
    this.g = scene.add.graphics();
    this.ticks = scene.add.graphics();
    this.icon = scene.add.image(HELD.x, HELD.y, 'pixel').setOrigin(0, 0.5).setVisible(false);
    this.ammo = write(scene, 0, HELD.y, '', { face: 'menu' });
    this.endless = piece(scene, 0, HELD.y, 'infinito').setVisible(false);
    this.popBack = scene.add.graphics();
    this.popIcon = scene.add.image(0, 0, 'pixel');
    this.popKey = write(scene, 0, 0, '', { color: INK.bone, align: 0.5 });
    this.popName = write(scene, 0, 0, '', { face: 'menu', color: INK.gold });
    this.pop = scene.add.container(UI_WIDTH / 2, POP_Y, [this.popBack, this.popIcon, this.popKey, this.popName]).setAlpha(0);
    hud.add([this.g, this.icon, this.ammo, this.endless, this.ticks, this.pop]);
  }

  show(a: HudArsenal | undefined) {
    const owned = (id: HudArsenal['arm'] | HudArsenal['current'] | undefined) => a?.weapons.find((w) => w.id === id);
    const held = owned(a?.current);
    this.drawTicks(a);
    this.track('hand', held);
    this.track('arm', owned(a?.arm));
    // A lâmina e o braço têm o lugar deles (DuelHud)
    const gun = held && isGun(held.id) ? held : null;
    this.icon.setVisible(!!gun);
    this.ammo.setVisible(!!gun && gun.ammo !== Infinity);
    this.endless.setVisible(gun?.ammo === Infinity);
    this.g.clear();
    if (gun) this.drawGun(gun);
  }

  /** Trocou, ou o desenho mudou (nível, visual)? Mostra o nome; ao entrar no mapa ou ganhar a primeira, não */
  private track(where: 'hand' | 'arm', held: Held | undefined) {
    const texture = held && weaponTexture(held.id, held.level);
    const was = this.looks[where];
    this.looks[where] = texture;
    if (!held || !texture) return;
    if (was && was !== texture) this.popUp(held, texture);
    else if (this.pop.alpha > 0 && this.popped === held.id) this.popName.setText(this.label(held));
  }

  private drawGun(held: Held) {
    const texture = weaponTexture(held.id, held.level);
    this.icon.setTexture(texture);
    this.icon.setScale(Math.min(PX, 30 / this.icon.width, 10 / this.icon.height));
    const right = HELD.x + Math.round(drawnWidth(this.scene, texture) * this.icon.scaleX) + 5;
    this.ammo.setText(String(held.ammo)).setX(right);
    this.endless.setX(right + 5);
    shade(this.g, HELD.x - 5, right + (held.ammo === Infinity ? 12 : this.ammo.width + 6), HELD.y);
    levelPips(this.g, HELD.x + 2, HELD.y + 8, held.level, 0x5ae8ff);
    const { startAmmo, singleUse } = WEAPONS[held.id];
    this.warn = held.ammo !== Infinity && !singleUse && held.ammo <= Math.max(1, Math.ceil(startAmmo * LOW_AMMO));
  }

  update(delta: number) {
    this.t += delta;
    this.ammo.setTint(this.warn && Math.sin(this.t / 90) > 0 ? 0xff6a5a : INK.bone);
  }

  private label = ({ id, ammo, level }: Held) => `${weaponName(id, level).toUpperCase()}${ammo === Infinity ? '' : `  ${ammo}`}`;

  private drawTicks(a: HudArsenal | undefined) {
    const g = this.ticks.clear();
    if (!a || a.weapons.length < 2) return;
    const x0 = UI_WIDTH / 2 - (SLOT_ORDER.length * TICK.gap - (TICK.gap - TICK.w)) / 2;
    for (const slot of SLOT_ORDER) {
      const group = a.weapons.filter((w) => WEAPONS[w.id].slot === slot);
      const w = group.find((o) => o.id === a.current) ?? group[0];
      const x = x0 + (slotRank(slot) - 1) * TICK.gap;
      const arm = !!w && w.id === a.arm;
      const on = arm || w?.id === a.current;
      const h = on ? 3 : w ? 1.5 : 0.5;
      const y = TICK.y + 1.5 - h;
      g.fillStyle(0x08060a, w ? 0.8 : 0.4).fillRect(x - 0.5, y - 0.5, TICK.w + 1, h + 1);
      g.fillStyle(arm ? INK.blood : on ? INK.gold : w ? (w.ammo > 0 ? 0xb4a798 : 0x7a2a30) : INK.iron, w ? 1 : 0.5).fillRect(x, y, TICK.w, h);
      if (on) g.fillStyle(arm ? 0xffb0a0 : 0xfff0c0).fillRect(x, y, TICK.w, 0.5);
    }
  }

  /** A arma escolhida: tecla, desenho e nome, por um instante */
  private popUp(w: Held, texture: string) {
    const { scene, pop, popBack, popIcon, popKey, popName } = this;
    this.popped = w.id;
    popIcon.setTexture(texture);
    popIcon.setScale(Math.min(PX, 40 / popIcon.width, 14 / popIcon.height));
    popName.setText(this.label(w));
    // A tecla só interessa a quem está no teclado
    const keyed = device() === 'mouse';
    popKey.setText(keyed ? String(WEAPONS[w.id].slot) : '');
    const [lead, drawn] = [keyed ? 15 : 0, Math.ceil(popIcon.displayWidth)];
    const total = lead + drawn + popName.width + 6;
    const left = Math.round(-total / 2);
    popKey.setX(left + 4.5 - popKey.width / 2);
    popIcon.setPosition(left + lead + drawn / 2, 0);
    popName.setX(left + lead + 6 + drawn);
    popBack.clear();
    for (let d = 0; d < total / 2 + 14; d += 2)
      popBack
        .fillStyle(0x040206, 0.72 * Math.min(1, 2 * (1 - d / (total / 2 + 14))))
        .fillRect(d, -8, 2, 16)
        .fillRect(-d - 2, -8, 2, 16);
    if (keyed)
      popBack
        .fillStyle(0x08060a)
        .fillRect(left, -4.5, 9, 9.5)
        .fillStyle(0x57495e)
        .fillRect(left + 0.5, -4, 8, 8.5)
        .fillStyle(0x3a3042)
        .fillRect(left + 1, -3.5, 7, 6.5);
    scene.tweens.killTweensOf(pop);
    pop.setAlpha(1).setY(POP_Y + 3);
    scene.tweens.add({ targets: pop, y: POP_Y, duration: 140, ease: 'Cubic.easeOut' });
    this.popTimer?.remove();
    this.popTimer = scene.time.delayedCall(POP_MS, () => scene.tweens.add({ targets: pop, alpha: 0, duration: 260 }));
  }
}
