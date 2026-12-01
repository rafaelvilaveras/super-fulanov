import Phaser from 'phaser';
import { Combat } from '../combat/Combat';
import { PLAYER, ZOOM } from '../config';
import { POWERUPS } from '../data/powerups';
import { START } from '../data/rooms';
import { Crawler } from '../entities/Crawler';
import { Player } from '../entities/Player';
import { PowerUp } from '../entities/PowerUp';
import { SaveStation } from '../entities/SaveStation';
import { sfx } from '../systems/Audio';
import { Fx } from '../systems/Fx';
import { wireJuice } from '../systems/Juice';
import { Input } from '../systems/Input';
import { Minimap } from '../systems/Minimap';
import { buildRoom, fadeInRoom, goToRoom, type RoomTarget } from '../systems/Rooms';
import { clearSave } from '../systems/Save';
import {
  addPowerup,
  getHp,
  getMaxHp,
  hasPowerup,
  getExplored,
  saveGame,
  setHp,
  setMaxHp,
} from '../systems/State';
import { setupMouseAim, setupPause } from '../ui/arenaControls';
import { bindHud } from '../ui/hud';
import { TOAST } from './UIScene';

export class GameScene extends Phaser.Scene {
  private player!: Player;
  private fx!: Fx;
  private combat!: Combat;
  private controls!: Input;
  private roomKey = '';
  private minimap!: Minimap;
  private transitioning = false;
  private updateAim!: () => void;

  constructor() {
    super('Game');
  }

  create(data: Partial<RoomTarget>) {
    const target: RoomTarget = data.room ? (data as RoomTarget) : START;
    const room = buildRoom(this, target.room);
    const { map, ground } = room;
    this.roomKey = target.room;
    this.transitioning = false;

    // Estações de save (criadas antes do jogador para ficarem atrás dele)
    const stations = room.saves.map((p) => new SaveStation(this, p.x, p.y));
    // Nascendo em cima da estação (continuar/morte) não precisa salvar de novo
    if (target.spawn === 'save') stations.forEach((s) => (s.used = true));

    // Power-ups ainda não coletados
    const items = room.powerups
      .filter((p) => POWERUPS[p.id] && !hasPowerup(this.registry, p.id))
      .map((p) => new PowerUp(this, p.x, p.y, p.id, POWERUPS[p.id]));

    // Jogador
    const spawn = room.spawns.get(target.spawn) ?? room.spawns.values().next().value!;
    this.fx = new Fx(this);
    this.combat = new Combat(this, ground, this.fx);
    this.controls = new Input(this);
    this.player = new Player(this, spawn.x, spawn.y, this.combat, {
      maxHp: getMaxHp(this.registry),
      hp: getHp(this.registry),
      doubleJump: hasPowerup(this.registry, 'doubleJump'),
    });
    // Chegou pela esquerda da sala → olha para a direita, e vice-versa
    this.player.facing = spawn.x < map.widthInPixels / 2 ? 1 : -1;
    this.player.once('died', () => this.onPlayerDied());
    // A vida continua no registry entre as salas
    this.player.vitals.on('change', () => setHp(this.registry, this.player.vitals.hp));
    this.combat.targets.add(this.player);
    bindHud(this, this.player);
    wireJuice(this, this.combat, this.fx, this.player);

    // Inimigos
    const enemies = this.physics.add.group();
    for (const e of room.enemies) {
      if (e.kind !== 'crawler') continue;
      const crawler = new Crawler(this, e.x, e.y, ground);
      enemies.add(crawler);
      this.combat.targets.add(crawler);
      crawler.once(Phaser.GameObjects.Events.DESTROY, () => this.combat.targets.delete(crawler));
    }

    // Colisões
    this.physics.add.collider(this.player, ground);
    this.physics.add.collider(enemies, ground);
    this.physics.add.overlap(this.player, enemies, (_p, e) => {
      const enemy = e as Crawler;
      if (enemy.alive) this.player.contactHit(enemy.x, enemy.damage);
    });
    this.physics.add.overlap(this.player, items, (_p, i) => this.collect(i as PowerUp));
    this.physics.add.overlap(this.player, stations, (_p, s) => this.useSave(s as SaveStation));

    // Minimapa: começa escuro e vai sendo descoberto (fica guardado por sala); o M mostra o mundo todo
    this.minimap = new Minimap(this, target.room, {
      explored: (key, size) => getExplored(this.registry, key, size),
      worldStart: START.room,
    });

    // Portas
    for (const door of room.doors) {
      this.physics.add.overlap(this.player, door.zone, () => {
        if (this.transitioning || this.player.dead) return;
        this.transitioning = true;
        this.physics.pause();
        goToRoom(this, door);
      });
    }

    this.updateAim = setupMouseAim(this);
    setupPause(this, () => !this.transitioning && !this.player.dead);

    // F9: apaga o save e recomeça do zero
    this.input.keyboard!.on('keydown-F9', () => {
      clearSave();
      window.location.reload();
    });

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    this.cameras.main
      .setZoom(ZOOM)
      .setBounds(0, 0, map.widthInPixels, map.heightInPixels)
      .startFollow(this.player, true, 0.15, 0.15)
      .setDeadzone(24, 16);
    fadeInRoom(this);
  }

  update(_time: number, delta: number) {
    if (this.transitioning) return;
    this.player.update(this.controls.read(this.player), delta);
    this.combat.update();
    this.updateAim();
    this.minimap.update(delta, this.player, [{ x: this.player.x, y: this.player.y, color: 0xffcd75, me: true }]);
  }

  private collect(item: PowerUp) {
    if (!item.body.enable) return;
    item.collect();
    addPowerup(this.registry, item.id);
    const { vitals } = this.player;
    if (item.def.kind === 'hpUp') {
      vitals.maxHp += PLAYER.hpUpAmount;
      setMaxHp(this.registry, vitals.maxHp);
      vitals.reset(vitals.maxHp);
    }
    if (item.id === 'doubleJump') this.player.canDoubleJump = true;
    this.game.events.emit(TOAST, item.def.title, item.def.hint);
    sfx.pickup();
    this.cameras.main.flash(200, 255, 255, 255);
  }

  private useSave(station: SaveStation) {
    if (station.used || this.player.dead) return;
    station.activate();
    this.player.vitals.reset(this.player.vitals.maxHp);
    saveGame(this.registry, this.roomKey);
    this.game.events.emit(TOAST, 'JOGO SALVO', 'Vida recuperada');
    sfx.save();
  }

  /** Morte: congela, tinge de vermelho e abre o game over. */
  private onPlayerDied() {
    this.transitioning = true;
    this.physics.pause();
    this.player.setAlpha(1).setTint(0xb13e53).setTintMode(Phaser.TintModes.FILL);
    this.cameras.main.shake(250, 0.012);
    sfx.death();
    this.time.delayedCall(700, () => this.scene.launch('GameOver'));
  }
}
