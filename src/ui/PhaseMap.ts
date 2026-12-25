import Phaser from 'phaser';
import { UI_WIDTH } from '../config';
import { type Command, onCommand } from '../controls/commands';
import { onDevice } from '../controls/device';
import { speak } from '../controls/words';
import { ACTS, actOf, CAMPAIGN, mapLine, mapName } from '../data/rooms';
import { play } from '../systems/Audio';
import { loadSave, unlockedPhases } from '../systems/Save';
import { accentOf, dim, heading, panel, type Screen } from './panel';
import { INK, PIECES, piece, PX, write } from './type';

/** Onde ficam as medalhas: as de cada ato presas numa corrente */
const CHAIN = { x: 34, step: 36, rows: [47, 84] } as const;
const TITLES = ['ATO I · A FORTALEZA', 'ATO II · CIDADE AFOGADA'];
const LOCKED = 0x2e2a36;
const DETAIL = { x: 16, y: 102, w: UI_WIDTH - 32, h: 58 } as const;

export const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Quantos inimigos e segredos a planta da fase tem */
function census(scene: Phaser.Scene, room: string) {
  const { layers } = (scene.cache.tilemap.get(room) as { data: { layers: { name: string; objects?: { type: string }[] }[] } }).data;
  const objects = layers.find((l) => l.name === 'objects')?.objects ?? [];
  const count = (type: string) => objects.filter((o) => o.type === type).length;
  return { enemies: count('enemy'), secrets: count('secret') };
}

/** Seletor de fases: as medalhas dos dois atos na corrente, com o que já se fez em cada uma */
export class PhaseMap implements Screen {
  private root: Phaser.GameObjects.Container;
  private detail: Phaser.GameObjects.Container;
  private halo: Phaser.GameObjects.Image;
  private index: number;
  private open = unlockedPhases(CAMPAIGN);
  private levels = loadSave()?.levels ?? {};
  private zones: Phaser.GameObjects.Zone[];
  private deafen: () => void;
  private offDevice: () => void;

  constructor(
    private scene: Phaser.Scene,
    private enter: (room: string) => void,
    private back: () => void,
  ) {
    this.root = scene.add.container(0, 0, [dim(scene, 0.74), heading(scene, UI_WIDTH / 2, 14, 'FASES', 1, 120, INK.bone)]);
    this.halo = scene.add.image(0, 0, 'glow').setScale(0.4).setBlendMode(Phaser.BlendModes.ADD);
    this.root.add(this.halo);
    this.zones = [];
    CAMPAIGN.forEach((room, i) => {
      const [x, y] = this.at(i);
      const act = actOf(room);
      const lit = this.open.has(room);
      if (ACTS[act - 1][0] === room) this.root.add(write(scene, x - 12, y - 18.5, TITLES[act - 1], { color: lit ? accentOf(act) : INK.iron }));
      else this.root.add(piece(scene, x - CHAIN.step / 2, y, `elos-${act}`).setTint(lit ? 0xffffff : LOCKED));
    });
    CAMPAIGN.forEach((room, i) => {
      const [x, y] = this.at(i);
      this.root.add(piece(scene, x, y, `medalha-${room}`).setTint(this.open.has(room) ? 0xffffff : LOCKED));
      if (this.levels[room]?.complete) this.root.add(piece(scene, x + 8, y + 9, 'lacre-menor'));
      const zone = scene.add.zone(x, y, CHAIN.step - 8, 28).setInteractive({ useHandCursor: this.open.has(room) });
      // No toque não há como só passar por cima: o primeiro mostra a fase, e o segundo entra nela
      let again = false;
      zone.on('pointerover', (p: Phaser.Input.Pointer) => p.wasTouch || this.select(i));
      zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
        again = i === this.index;
        this.select(i);
        if (!p.wasTouch) this.confirm();
      });
      zone.on('pointerup', (p: Phaser.Input.Pointer) => p.wasTouch && again && this.confirm());
      this.zones.push(zone);
    });
    this.root.add(panel(scene, DETAIL.x, DETAIL.y, DETAIL.w, DETAIL.h, 1, 0.7));
    this.detail = scene.add.container();
    this.root.add(this.detail);
    // Voltar também com o mouse e com o dedo
    const quit = write(scene, 16, 171, '« Voltar', { color: INK.dim });
    const guide = write(scene, UI_WIDTH - 16, 171, speak('{fases}'), { color: INK.iron, align: 1 });
    this.root.add([quit, guide]);
    this.offDevice = onDevice(scene, () => guide.setText(speak('{fases}')));
    const zone = scene.add.zone(12, 162, 60, 18).setOrigin(0).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => quit.setTint(INK.bone)).on('pointerout', () => quit.setTint(INK.dim));
    zone.on('pointerdown', () => this.leave());
    this.zones.push(zone);

    // Começa na mais adiantada que está aberta
    this.index = Math.max(0, this.open.size - 1);
    this.show();
    this.deafen = onCommand(scene, (command, repeat) => this.obey(command, repeat));
    this.root.setAlpha(0);
    scene.tweens.add({ targets: this.root, alpha: 1, duration: 200 });
    scene.tweens.add({ targets: this.halo, scale: 0.46, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  destroy() {
    this.deafen();
    this.offDevice();
    this.scene.tweens.killTweensOf([this.root, this.halo]);
    for (const z of this.zones) z.destroy();
    this.root.destroy();
  }

  private at = (i: number): [number, number] => {
    const act = actOf(CAMPAIGN[i]) - 1;
    return [CHAIN.x + ACTS[act].indexOf(CAMPAIGN[i]) * CHAIN.step, CHAIN.rows[act]];
  };

  private obey(command: Command, repeat: boolean) {
    const row = ACTS[0].length;
    const step = { left: -1, right: 1, up: -row, down: row }[command as 'left' | 'right' | 'up' | 'down'];
    if (step) this.select(Phaser.Math.Wrap(this.index + step, 0, CAMPAIGN.length));
    else if (repeat) return;
    else if (command === 'ok' || command === 'menu') this.confirm();
    else if (command === 'back') this.leave();
  }
  private select(i: number) {
    if (i === this.index) return;
    this.index = i;
    play('ui.tick');
    this.show();
  }
  private confirm() {
    const room = CAMPAIGN[this.index];
    if (!this.open.has(room)) return play('ui.back');
    play('ui.confirm');
    this.enter(room);
  }
  private leave() {
    play('ui.back');
    this.back();
  }

  /** Medalhão, nome, frase e números da fase escolhida */
  private show() {
    const { scene, detail, index } = this;
    const room = CAMPAIGN[index];
    const act = actOf(room);
    const open = this.open.has(room);
    const accent = open ? accentOf(act) : INK.iron;
    const [hx, hy] = this.at(index);
    this.halo
      .setPosition(hx, hy)
      .setTint(accent)
      .setAlpha(open ? 0.75 : 0.35);
    detail.removeAll(true);
    const { x, y, h } = DETAIL;
    const medal = scene.add
      .image(x + 32, y + h / 2, PIECES, `medalhao-${room}`)
      .setScale(PX)
      .setTint(open ? 0xffffff : LOCKED);
    const left = x + 66;
    detail.add([
      medal,
      write(scene, left, y + 10, `FASE ${index + 1}`, { color: INK.dim }),
      write(scene, left, y + 22, open ? mapName(room).toUpperCase() : '???', { face: 'titulo', color: accent }),
      write(scene, left, y + 34, open ? mapLine(room) : 'Ainda não alcançada', { color: open ? INK.bone : INK.iron }),
    ]);
    const saved = this.levels[room];
    if (!open || !saved) return;
    const { enemies, secrets } = census(scene, room);
    const killed = Math.min(enemies, saved.killed?.length ?? 0);
    const found = Math.min(secrets, saved.secrets.length);
    const numbers: [string, string, boolean][] = [
      ['ampulheta', clock(saved.timeMs), false],
      ['caveira', `${killed}/${enemies}`, killed >= enemies],
      ['segredo', `${found}/${secrets}`, found >= secrets],
    ];
    let at = left + 3;
    for (const [icon, text, full] of numbers) {
      const label = write(scene, at + 6, y + 47, text, { color: full ? accent : INK.dim });
      detail.add([piece(scene, at, y + 47, icon), label]);
      at += label.width + 20;
    }
    if (saved.complete) detail.add(piece(scene, x + 32 + 19, y + h / 2 + 14, 'lacre'));
  }
}
