import type Phaser from 'phaser';
import { weaponTexture } from '../art/sprites';
import { UI_HEIGHT, UI_WIDTH } from '../config';
import { activeWeapons, MAX_WEAPON_LEVEL, SLOT_ORDER, slotRank, weaponName, WEAPONS } from '../data/weapons';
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
function drawnWidth(scene: Phaser.Scene, key: string) {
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
  private look = '';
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
    const held = a?.weapons.find((w) => w.id === a.current) ?? null;
    this.drawTicks(a);
    this.icon.setVisible(!!held);
    this.ammo.setVisible(!!held && held.ammo !== Infinity);
    this.endless.setVisible(held?.ammo === Infinity);
    this.g.clear();
    if (!held) {
      this.look = '';
      return;
    }
    const texture = weaponTexture(held.id, held.level);
    this.icon.setTexture(texture);
    this.icon.setScale(Math.min(PX, 30 / this.icon.width, 10 / this.icon.height));
    const right = HELD.x + Math.round(drawnWidth(this.scene, texture) * this.icon.scaleX) + 5;
    this.ammo.setText(String(held.ammo)).setX(right);
    this.endless.setX(right + 5);
    // Sombra atrás, que some para a direita
    const end = right + (held.ammo === Infinity ? 12 : this.ammo.width + 6);
    for (let x = HELD.x - 5; x < end + 12; x += 1) {
      const k = Math.min(1, (x - HELD.x + 6) / 6, (end + 12 - x) / 18);
      this.g.fillStyle(0x08060a, 0.55 * k).fillRect(x, HELD.y - 6.5, 1, 13);
    }
    // Um losango por nível (Mk II, Mk III)
    for (let i = 0; i < Math.min(held.level, MAX_WEAPON_LEVEL); i++) {
      this.g.fillStyle(0x08060a);
      diamond(this.g, HELD.x + 2 + i * 5, HELD.y + 8, 2.5);
      this.g.fillStyle(0x5ae8ff);
      diamond(this.g, HELD.x + 2 + i * 5, HELD.y + 8, 1.5);
    }
    const { startAmmo, singleUse } = activeWeapons()[held.id];
    this.warn = held.ammo !== Infinity && !singleUse && held.ammo <= Math.max(1, Math.ceil(startAmmo * LOW_AMMO));
    // Trocou de arma, ou o desenho dela mudou (nível, ato, visual); ao entrar no mapa, não
    if (this.look && this.look !== texture) this.popUp(held, texture);
    else if (this.pop.alpha > 0) this.popName.setText(this.label(held));
    this.look = texture;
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
      const on = w?.id === a.current;
      const h = on ? 3 : w ? 1.5 : 0.5;
      const y = TICK.y + 1.5 - h;
      g.fillStyle(0x08060a, w ? 0.8 : 0.4).fillRect(x - 0.5, y - 0.5, TICK.w + 1, h + 1);
      g.fillStyle(on ? INK.gold : w ? (w.ammo > 0 ? 0xb4a798 : 0x7a2a30) : INK.iron, w ? 1 : 0.5).fillRect(x, y, TICK.w, h);
      if (on) g.fillStyle(0xfff0c0).fillRect(x, y, TICK.w, 0.5);
    }
  }

  /** A arma escolhida: tecla, desenho e nome, por um instante */
  private popUp(w: Held, texture: string) {
    const { scene, pop, popBack, popIcon, popKey, popName } = this;
    popIcon.setTexture(texture);
    popIcon.setScale(Math.min(PX, 40 / popIcon.width, 14 / popIcon.height));
    popName.setText(this.label(w));
    popKey.setText(String(activeWeapons()[w.id].slot));
    const parts = [9, Math.ceil(popIcon.displayWidth), popName.width];
    const total = parts[0] + parts[1] + parts[2] + 12;
    const left = Math.round(-total / 2);
    popKey.setX(left + 4.5 - popKey.width / 2);
    popIcon.setPosition(left + 15 + parts[1] / 2, 0);
    popName.setX(left + 21 + parts[1]);
    popBack.clear();
    for (let d = 0; d < total / 2 + 14; d += 2)
      popBack
        .fillStyle(0x040206, 0.72 * Math.min(1, 2 * (1 - d / (total / 2 + 14))))
        .fillRect(d, -8, 2, 16)
        .fillRect(-d - 2, -8, 2, 16);
    // A tecla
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
