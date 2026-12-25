import Phaser from 'phaser';
import { Combat } from '../combat/Combat';
import { ARENA_ZOOM } from '../config';
import { combatQuarry } from '../controls/marksman';
import { ARM_IDS, BLADE_IDS, GUN_IDS, MAX_WEAPON_LEVEL, setWeaponAct, weaponAct, WEAPON_IDS } from '../data/weapons';
import { isTyping } from '../ui/typing';
import { Dummy } from '../entities/Dummy';
import { Player } from '../entities/Player';
import { airOf } from '../systems/Ambience';
import { play, startMusic } from '../systems/Audio';
import { drawSound } from '../systems/BodySounds';
import { Fx } from '../systems/Fx';
import { Input } from '../systems/Input';
import { wireJuice } from '../systems/Juice';
import type { Clutter } from '../systems/Clutter';
import { DARKNESS } from '../systems/Lighting';
import { Minimap } from '../systems/Minimap';
import { loadPlace, Place } from '../systems/Place';
import { fadeInRoom } from '../systems/Rooms';
import { keepReady, sceneSounds } from '../systems/SoundCast';
import { setupMouseAim, setupPause } from '../ui/arenaControls';
import { cheatState, setupCheats } from '../systems/Cheats';
import { bindHud } from '../ui/hud';
import { type Armory, HUD_ARMORY } from '../ui/ArsenalPanel';
import type { MenuItem } from '../ui/Menu';
import { TOAST } from '../ui/Toasts';
import { PAUSE_ITEMS } from './PauseScene';

const RESPAWN_MS = 1000;
/** Os barris e caixotes quebrados voltam (ms) */
const REGROW_MS = 6000;
const LEVELS = ['MK I', 'MK II', 'MK III'];
const ARMORS = ['NENHUMA', 'I', 'II', 'III'];

/** Sala de treino: todas as armas, mira no mouse e alvos que mostram o dano. */
export class TrainingScene extends Phaser.Scene {
  private player!: Player;
  private combat!: Combat;
  private controls!: Input;
  private minimap!: Minimap;
  private clutter: Clutter | null = null;
  /** Escolhidos no treino: nível de todas as armas (0 = de fábrica, 1 = Mk II, 2 = Mk III) e da armadura (0 a 3) */
  private level = 0;
  private armor = 0;

  constructor() {
    super('Training');
  }

  preload() {
    loadPlace(this, 'training');
  }

  create() {
    startMusic('cripta');
    this.level = 0;
    this.armor = 0;
    setWeaponAct(1);
    const place = new Place(this, 'training', DARKNESS.arena);
    const { map, ground, spawns, enemies } = place.room;
    const spawn = spawns.get('start')!;
    const fx = new Fx(this, ground);
    this.combat = new Combat(this, ground, fx);
    this.combat.freeze = (ms) => {
      const { world } = this.physics;
      if (world.isPaused) return;
      world.pause();
      this.time.delayedCall(ms, () => world.resume());
    };
    place.swing(fx);
    this.clutter = place.clutter(fx, this.combat, { regrow: REGROW_MS });
    this.controls = new Input(this, combatQuarry(() => this.combat, () => this.player));
    this.minimap = new Minimap(this, 'training');

    this.player = new Player(this, spawn.x, spawn.y, this.combat, {
      maxHp: 100,
      weapons: [...GUN_IDS],
      doubleJump: true,
      duel: true,
    });
    this.player.arsenal.unlimited();
    place.lighting.followPlayer(this.player);
    place.lighting.shade?.(...this.player.layers);
    this.combat.targets.add(this.player);
    bindHud(this, this.player, this.controls);
    wireJuice(this, this.combat, fx, this.player);
    this.player.on('died', () => {
      this.player.collapse();
      this.time.delayedCall(RESPAWN_MS, () => {
        this.player.respawn(spawn.x, spawn.y);
      });
    });

    for (const e of enemies) {
      if (e.kind.startsWith('dummy')) this.combat.targets.add(new Dummy(this, e.x, e.y, e.kind === 'dummy-armor' ? 100 : 0));
    }
    this.player.collideGround(ground);
    place.air(() => this.player.body.center);
    keepReady(this.player.arsenal, [...(this.clutter?.sounds ?? []), ...sceneSounds(1, [], airOf('training')), 'blast']);

    setupMouseAim(this);
    setupPause(this, () => !this.player.dead);
    // Console de cheats (tecla de aspas): MK2/MK3 para testar os upgrades das armas
    setupCheats(this, this.player, () => true, {
      realLevels: () => {
        this.setLevel(this.level);
        this.player.setArmorLevel(this.armor);
      },
      resetUpgrades: () => {}, // o treino não guarda upgrades; o reset só desliga MK/ARMOR
    });
    this.setupArmory();

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    this.cameras.main
      .setZoom(ARENA_ZOOM)
      .setBounds(0, 0, map.widthInPixels, map.heightInPixels)
      .startFollow(this.player, true, 0.15, 0.15)
      .setDeadzone(48, 32);
    fadeInRoom(this);
    this.time.delayedCall(300, () =>
      this.game.events.emit(TOAST, 'TREINO', '{equipamento} o equipamento'),
    );
  }

  /** Armas de fogo ou lâminas e braço, em qualquer nível, e a armadura: no quadro do HUD, pelas teclas T, R e F e na pausa */
  private setupArmory() {
    const armory: Armory = {
      act: weaponAct,
      level: () => this.player.arsenal.levelOf(this.player.arsenal.current),
      setAct: (act) => this.setAct(act),
      setLevel: (level) => {
        // Escolher aqui vale mais que os cheats MK2/MK3
        cheatState(this.registry).mk = 0;
        this.level = level;
        this.setLevel(level);
      },
      armor: () => this.player.armorLevel,
      setArmor: (level) => {
        cheatState(this.registry).armor = 0;
        this.armor = level;
        this.player.setArmorLevel(level);
      },
    };
    const [nextAct, nextLevel, nextArmor] = [
      () => armory.setAct(armory.act() === 2 ? 1 : 2),
      (dir = 1) => armory.setLevel(Phaser.Math.Wrap(armory.level() + dir, 0, MAX_WEAPON_LEVEL + 1)),
      (dir = 1) => armory.setArmor(Phaser.Math.Wrap(armory.armor() + dir, 0, ARMORS.length)),
    ];
    const items: MenuItem[] = [
      { label: 'ARMAS', value: () => `ATO ${armory.act()}`, turn: nextAct },
      { label: 'NÍVEL', value: () => LEVELS[armory.level()], turn: nextLevel },
      { label: 'ARMADURA', value: () => ARMORS[armory.armor()], turn: nextArmor },
    ];
    this.registry.set(HUD_ARMORY, armory);
    this.registry.set(PAUSE_ITEMS, items);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      setWeaponAct(1);
      this.registry.set(HUD_ARMORY, null);
      this.registry.set(PAUSE_ITEMS, null);
    });
    const key = (name: string, fn: () => void) =>
      this.input.keyboard!.on(`keydown-${name}`, () => {
        if (isTyping()) return;
        play('ui.tick');
        fn();
      });
    key('T', nextAct);
    key('R', () => nextLevel());
    key('F', () => nextArmor());
  }

  private setAct(act: number) {
    if (act === weaponAct()) return;
    setWeaponAct(act);
    const { arsenal } = this.player;
    // A roupa também é a do ato (farda ou traje de mergulho); a investida é do Ato 2
    this.player.setAct(act);
    this.player.canDash = act === 2;
    arsenal.reset(act === 2 ? [...BLADE_IDS, ...ARM_IDS] : [...GUN_IDS]);
    arsenal.unlimited();
    play(drawSound(arsenal.current));
    startMusic(act === 2 ? 'porto' : 'cripta');
  }
  private setLevel(level: number) {
    for (const id of WEAPON_IDS) this.player.arsenal.setLevel(id, level);
  }

  update(_time: number, delta: number) {
    this.player.update(this.controls.read(this.player, delta), delta);
    this.combat.update();
    this.clutter?.update(delta);

    this.minimap.update(delta, this.player, [{ x: this.player.x, y: this.player.y, color: 0xa89c90, me: true }]);
  }
}
