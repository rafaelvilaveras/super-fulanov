import Phaser from 'phaser';
import { Combat } from '../combat/Combat';
import { ARENA_ZOOM } from '../config';
import { MAGIC, setWeaponAct, weaponAct, type WeaponId } from '../data/weapons';
import { isTyping } from '../ui/typing';
import { Dummy } from '../entities/Dummy';
import { Player } from '../entities/Player';
import { airOf, Ambience } from '../systems/Ambience';
import { play, startMusic } from '../systems/Audio';
import { drawSound } from '../systems/BodySounds';
import { Fx } from '../systems/Fx';
import { Input } from '../systems/Input';
import { wireJuice } from '../systems/Juice';
import { DARKNESS, Lighting } from '../systems/Lighting';
import { Minimap } from '../systems/Minimap';
import { buildRoom, fadeInRoom } from '../systems/Rooms';
import { keepReady, sceneSounds } from '../systems/SoundCast';
import { setupMouseAim, setupPause } from '../ui/arenaControls';
import { setupCheats } from '../systems/Cheats';
import { WEAPON_IDS } from '../art/sprites';
import { bindHud } from '../ui/hud';
import { TOAST } from './UIScene';

const ALL_WEAPONS: WeaponId[] = ['pistol', 'mg', 'shotgun', 'dshotgun', 'grenade', 'rocket', 'lightning', 'rail', 'plasma', 'disintegrator'];
const RESPAWN_MS = 1000;

/** Sala de treino: todas as armas, mira no mouse e alvos que mostram o dano. */
export class TrainingScene extends Phaser.Scene {
  private player!: Player;
  private combat!: Combat;
  private controls!: Input;
  private updateAim!: () => void;
  private minimap!: Minimap;

  constructor() {
    super('Training');
  }

  create() {
    startMusic(0);
    const room = buildRoom(this, 'training');
    const { map, ground, spawns, enemies } = room;
    const spawn = spawns.get('start')!;
    const fx = new Fx(this, ground);
    this.combat = new Combat(this, ground, fx);
    this.controls = new Input(this);
    this.minimap = new Minimap(this, 'training');

    this.player = new Player(this, spawn.x, spawn.y, this.combat, {
      maxHp: 100,
      weapons: ALL_WEAPONS,
      doubleJump: true,
    });
    this.player.arsenal.unlimited();
    new Lighting(this, DARKNESS.arena).followPlayer(this.player);
    this.combat.targets.add(this.player);
    bindHud(this, this.player);
    wireJuice(this, this.combat, fx, this.player);
    this.player.on('died', () => {
      this.player.setTint(0xb13e53).setTintMode(Phaser.TintModes.FILL);
      this.time.delayedCall(RESPAWN_MS, () => {
        this.player.respawn(spawn.x, spawn.y);
      });
    });

    for (const e of enemies) {
      if (e.kind.startsWith('dummy')) this.combat.targets.add(new Dummy(this, e.x, e.y, e.kind === 'dummy-armor' ? 100 : 0));
    }
    this.player.collideGround(ground);
    new Ambience(this, 'training', room, () => this.player.body.center);
    keepReady(this.player.arsenal, [...sceneSounds(1, [], airOf('training')), 'blast']);

    this.updateAim = setupMouseAim(this);
    setupPause(this, () => !this.player.dead);
    // Console de cheats (tecla de aspas): MK2/MK3 para testar os upgrades das armas
    setupCheats(this, this.player, () => true, {
      realLevels: () => {
        for (const id of WEAPON_IDS) this.player.arsenal.setLevel(id, 0);
        this.player.setArmorLevel(0);
      },
      resetUpgrades: () => {}, // o treino não guarda upgrades; o reset só desliga MK/ARMOR
    });

    // T: troca entre as armas do Ato 1 e as magias do Ato 2 (mesmas teclas; Mk II/III pelos cheats MK2/MK3)
    setWeaponAct(1);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => setWeaponAct(1));
    this.input.keyboard!.on('keydown-T', () => {
      if (isTyping()) return;
      const act = weaponAct() === 2 ? 1 : 2;
      setWeaponAct(act);
      this.player.arsenal.useDefs(act === 2 ? MAGIC : {});
      // A Pistola é só do Ato 1; o Chicote (id 'saw'), só do Ato 2
      if (act === 2) { this.player.arsenal.remove('pistol'); this.player.arsenal.give('saw'); }
      else { this.player.arsenal.remove('saw'); this.player.arsenal.give('pistol'); }
      this.player.arsenal.unlimited();
      play(drawSound(this.player.arsenal.current));
      this.game.events.emit(TOAST, act === 2 ? 'MAGIAS DO ATO 2' : 'ARMAS DO ATO 1', 'T troca de novo');
    });

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    this.cameras.main
      .setZoom(ARENA_ZOOM)
      .setBounds(0, 0, map.widthInPixels, map.heightInPixels)
      .startFollow(this.player, true, 0.15, 0.15)
      .setDeadzone(48, 32);
    fadeInRoom(this);
    this.time.delayedCall(300, () =>
      this.game.events.emit(TOAST, 'TREINO', 'Alvos azuis têm armadura · munição infinita · T: magias do Ato 2'),
    );
  }

  update(_time: number, delta: number) {
    const input = this.controls.read(this.player);
    this.player.update(input, delta);
    this.combat.update();

    this.updateAim();
    this.minimap.update(delta, this.player, [{ x: this.player.x, y: this.player.y, color: 0xffcd75, me: true }]);
  }
}
