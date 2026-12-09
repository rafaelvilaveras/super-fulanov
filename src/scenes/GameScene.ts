import Phaser from 'phaser';
import { Combat } from '../combat/Combat';
import type { Hit, Target } from '../combat/types';
import { PLAYER, ZOOM } from '../config';
import { CAMPAIGN_WEAPONS } from '../data/campaign';
import { ITEMS } from '../data/items';
import { POWERUPS } from '../data/powerups';
import { START } from '../data/rooms';
import { Abomination, createEnemy, HUD_BOSS, type Enemy, type EnemyContext } from '../entities/enemies';
import { applyItem, itemName, Pickup } from '../entities/Pickup';
import { Player } from '../entities/Player';
import { PowerUp } from '../entities/PowerUp';
import { SaveStation } from '../entities/SaveStation';
import { setMusicIntensity, sfx, startMusic } from '../systems/Audio';
import { Fx } from '../systems/Fx';
import { wireJuice } from '../systems/Juice';
import { Input } from '../systems/Input';
import { campaignArsenal, enemyId, Level } from '../systems/Level';
import { DARKNESS, Lighting } from '../systems/Lighting';
import { Minimap } from '../systems/Minimap';
import { buildRoom, fadeInRoom, goToRoom, type RoomTarget } from '../systems/Rooms';
import { clearSave } from '../systems/Save';
import {
  addPowerup,
  applyWeaponLevels,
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
import { WEAPON_LEVEL_MULT, weaponName, type WeaponId } from '../data/weapons';
import { TOAST } from './UIScene';
import { isCheatKey } from './CheatScene';

/** Invencibilidade depois de levar tiro, só na campanha (no PvP não vale) */
const HIT_GRACE_MS = 500;
/** Câmera indo até o portão aberto por alavanca/runa (e voltando) */
const PAN_MS = 650;
/** Registry: cheats ligados pelo console */
const CHEATS = 'cheats';

export class GameScene extends Phaser.Scene {
  private player!: Player;
  private fx!: Fx;
  private combat!: Combat;
  private controls!: Input;
  private roomKey = '';
  private minimap!: Minimap;
  private level!: Level;
  private transitioning = false;
  /** Câmera mostrando o que uma alavanca/olho rúnico abriu: o jogo fica congelado */
  private revealing = false;
  private lighting!: Lighting;
  private updateAim!: () => void;
  private enemies!: Phaser.Physics.Arcade.Group;
  /** Tempo (ms) que a música ainda fica na camada de combate depois do último inimigo por perto */
  private combatMusic = 0;

  constructor() {
    super('Game');
  }

  create(data: Partial<RoomTarget>) {
    const target: RoomTarget = data.room ? (data as RoomTarget) : START;
    const room = buildRoom(this, target.room);
    // Antes do Level: as tochas registram a luz na criação
    const lighting = new Lighting(this, DARKNESS.campaign);
    const { map, ground } = room;
    this.roomKey = target.room;
    this.transitioning = false;
    this.revealing = false;
    this.lighting = lighting;

    // Estações de save (criadas antes do jogador para ficarem atrás dele)
    const stations = room.saves.map((p) => new SaveStation(this, p.x, p.y, p.spawn));
    // Nascendo em cima da estação (continuar/morte) não precisa salvar de novo
    stations.forEach((s) => (s.used = s.spawn === target.spawn));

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
      hitGraceMs: HIT_GRACE_MS,
    });
    lighting.followPlayer(this.player);
    this.player.arsenal.useDefs(CAMPAIGN_WEAPONS);
    // Armas pegas na campanha voltam com o jogador (morrer não tira as armas).
    // Munição infinita vira null no JSON do save: volta como a munição inicial da arma.
    for (const [id, ammo] of Object.entries(campaignArsenal(this.registry))) {
      if (!this.player.arsenal.has(id as WeaponId)) this.player.arsenal.give(id as WeaponId, ammo ?? undefined);
    }
    // Upgrades (Mk II achado, 100% da fase)
    applyWeaponLevels(this.registry, this.player.arsenal);

    // Munição e vida espalhadas pela fase (voltam ao recomeçar do checkpoint)
    for (const i of room.items) this.addPickup(i.id, i.x, i.y);
    // Chegou pela esquerda da sala → olha para a direita, e vice-versa
    this.player.facing = spawn.x < map.widthInPixels / 2 ? 1 : -1;
    this.player.once('died', () => this.onPlayerDied());
    // A vida continua no registry entre as salas
    this.player.vitals.on('change', () => setHp(this.registry, this.player.vitals.hp));
    this.combat.targets.add(this.player);
    bindHud(this, this.player);
    this.applyCheats();
    wireJuice(this, this.combat, this.fx, this.player);
    // Hitstop: o mundo congela um instante quando um monstro morre ou o jogador leva um golpe forte
    this.combat.on('hit', (target: Target, hit: Hit, died: boolean) => {
      if (target === this.player) {
        if (hit.damage >= 30) this.hitstop(70);
      } else if (died) this.hitstop(hit.splash || hit.damage >= 50 ? 90 : 50);
    });

    // Mecânicas de nível: tochas, portões, alavancas, runas, chaves, armas, jump pads, perigos, saída, chefe
    let boss: Abomination | null = null;
    this.registry.set(HUD_BOSS, null);
    this.level = new Level(this, room, target.room, this.player, this.combat, this.fx, {
      exit: (to) => this.finishLevel(to),
      bossStart: (arena) => boss?.wake(arena),
      reveal: (x, y, open) => this.reveal(x, y, open),
    });

    // Inimigos (o chefe já vencido nesta fase não volta)
    const enemies = this.physics.add.group();
    this.enemies = enemies;
    const ctx: EnemyContext = {
      player: this.player,
      combat: this.combat,
      ground,
      spawn: (kind, x, y) => addEnemy(kind, x, y),
      drop: (id, x, y) => this.addPickup(id, x, y),
    };
    const addEnemy = (kind: string, x: number, y: number) => {
      const enemy = createEnemy(kind, this, x, y, ctx);
      if (!enemy) return null;
      enemies.add(enemy);
      enemy.afterGroup();
      this.combat.targets.add(enemy);
      enemy.once('died', () => this.combat.targets.delete(enemy));
      return enemy;
    };
    for (const e of room.enemies) {
      if (e.kind === 'abomination' && this.level.bossDone) continue;
      const enemy = addEnemy(e.kind, e.x, e.y);
      enemy?.once('died', () => this.level.addKill(enemyId(e)));
      if (enemy instanceof Abomination) {
        boss = enemy;
        enemy.once('died', () => this.level.bossDefeated());
      }
    }
    this.level.blockWith(enemies);

    // Colisões
    this.player.collideGround(ground);
    this.physics.add.collider(enemies, ground);
    this.physics.add.overlap(this.player, enemies, (_p, e) => {
      const enemy = e as Enemy;
      if (enemy.alive && enemy.contactDamage > 0) this.player.contactHit(enemy.x, enemy.contactDamage);
    });
    this.physics.add.overlap(this.player, items, (_p, i) => this.collect(i as PowerUp));
    this.physics.add.overlap(this.player, stations, (_p, s) => this.useSave(s as SaveStation));

    // Minimapa: começa escuro e vai sendo descoberto (fica guardado por sala); o M mostra o mundo todo
    this.minimap = new Minimap(this, target.room, {
      explored: (key, size) => getExplored(this.registry, key, size),
      worldStart: target.room, // fases contínuas: o mapa mostra só a fase atual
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
    // Console de cheats: tecla de aspas
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => {
      if (!isCheatKey(e) || this.transitioning || this.revealing || this.scene.isActive('Pause')) return;
      e.preventDefault();
      this.scene.pause();
      this.scene.launch('Cheat', { target: this.scene.key, run: (command: string) => this.runCheat(command) });
    });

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
      .setDeadzone(48, 32);
    fadeInRoom(this);
    startMusic(0);
  }

  update(_time: number, delta: number) {
    if (this.transitioning || this.revealing) return;
    this.player.update(this.controls.read(this.player), delta);
    this.level.update(delta);
    this.combat.update();
    this.updateAim();
    this.minimap.update(delta, this.player, [{ x: this.player.x, y: this.player.y, color: 0xffcd75, me: true }]);
    this.updateMusic(delta);
  }

  /** Música: camada de combate com monstro vivo por perto ou chefe acordado; volta à exploração depois de 5 s de calma */
  private updateMusic(delta: number) {
    const near = this.registry.get(HUD_BOSS) != null || this.enemies.getChildren().some((c) => {
      const e = c as Enemy;
      return e.alive && Math.abs(e.x - this.player.x) < 420 && Math.abs(e.y - this.player.y) < 240;
    });
    this.combatMusic = near ? 5000 : Math.max(0, this.combatMusic - delta);
    setMusicIntensity(this.combatMusic > 0 ? 1 : 0);
  }

  /** Item no chão (munição/vida da fase ou derrubado por monstro); some ao ser pego */
  private addPickup(id: string, x: number, y: number) {
    if (!ITEMS[id]) return;
    const item = new Pickup(this, x, y, id);
    this.physics.add.overlap(this.player, item, () => {
      if (!item.available || this.player.dead || !applyItem(item.def, this.player)) return;
      item.setAvailable(false);
      sfx.pickup();
      this.fx.popText(item.x, item.y - 10, itemName(item.def), '#ffcd75');
    });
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
    if (item.def.kind === 'weaponUp' && item.def.weapon) {
      // O aviso diz o nível em que a arma ficou (os 100% da fase podem já ter dado o Mk II)
      applyWeaponLevels(this.registry, this.player.arsenal);
      const id = item.def.weapon;
      const level = this.player.arsenal.levelOf(id);
      this.game.events.emit(TOAST, weaponName(id, level).toUpperCase(), `+${Math.round((WEAPON_LEVEL_MULT[level] - 1) * 100)}% de dano`);
    } else this.game.events.emit(TOAST, item.def.title, item.def.hint);
    sfx.pickup();
    this.cameras.main.flash(200, 255, 255, 255);
  }

  private useSave(station: SaveStation) {
    if (station.used || this.player.dead) return;
    station.activate();
    this.player.vitals.reset(this.player.vitals.maxHp);
    saveGame(this.registry, this.roomKey, station.spawn);
    this.game.events.emit(TOAST, 'JOGO SALVO', 'Vida recuperada');
    sfx.save();
  }

  /** Pausa só a física por `ms` (animações e efeitos seguem): dá peso aos golpes */
  /**
   * Alavanca/olho rúnico abriu algo: se estiver fora da tela, o jogo congela, a câmera vai até lá, mostra
   * abrindo (com luz no lugar) e volta ao jogador. Na tela, só abre.
   */
  private reveal(x: number, y: number, open: () => void) {
    const cam = this.cameras.main;
    const view = cam.worldView;
    const margin = 48;
    const onScreen = x > view.x + margin && x < view.right - margin && y > view.y + margin && y < view.bottom - margin;
    if (onScreen || this.revealing || this.transitioning || this.player.dead) {
      open();
      return;
    }
    this.revealing = true;
    this.physics.world.pause();
    // Monstros parados (a IA corre fora da física e atiraria no escuro)
    const frozen = this.enemies.getChildren().filter((e) => e.active);
    for (const e of frozen) e.setActive(false);
    const HOLD_MS = 1300;
    this.lighting.flash(x, y, 160, PAN_MS + HOLD_MS + PAN_MS);
    cam.stopFollow();
    cam.pan(x, y, PAN_MS, 'Sine.easeInOut', true, (_c, p) => {
      if (p < 1) return;
      open();
      this.time.delayedCall(HOLD_MS, () => {
        cam.pan(this.player.x, this.player.y - 32, PAN_MS, 'Sine.easeInOut', true, (_c2, p2) => {
          if (p2 < 1) return;
          cam.startFollow(this.player, true, 0.15, 0.15);
          for (const e of frozen) if (e.scene) e.setActive(true);
          this.revealing = false;
          if (!this.transitioning) this.physics.world.resume();
        });
      });
    });
  }

  /** Cheats ligados (ficam no registry: valem depois de morrer e em outras fases) */
  private get cheats() {
    let c = this.registry.get(CHEATS) as { god: boolean; noclip: boolean } | undefined;
    if (!c) this.registry.set(CHEATS, (c = { god: false, noclip: false }));
    return c;
  }

  private applyCheats() {
    const { god, noclip } = this.cheats;
    this.player.god = god;
    this.player.arsenal.infinite = god;
    this.player.setNoclip(noclip);
  }

  /** Comando digitado no console (tecla de aspas); devolve a resposta */
  private runCheat(command: string): string[] {
    const cheats = this.cheats;
    const on = (v: boolean) => (v ? 'LIGADO' : 'DESLIGADO');
    switch (command.toLowerCase()) {
      case 'ajuda':
      case 'help':
        return ['GODMODE  imortal e munição infinita (liga/desliga)', 'NOCLIP   dois toques no pulo: voa sem colisão; W/espaço sobe, S desce (liga/desliga)', 'NOCHEAT  desliga todos os cheats'];
      case 'godmode':
        cheats.god = !cheats.god;
        this.applyCheats();
        return [`GODMODE ${on(cheats.god)}`];
      case 'noclip':
        cheats.noclip = !cheats.noclip;
        this.applyCheats();
        return [`NOCLIP ${on(cheats.noclip)}${cheats.noclip ? ': aperte pulo duas vezes para voar' : ''}`];
      case 'nocheat':
        cheats.god = false;
        cheats.noclip = false;
        this.applyCheats();
        return ['CHEATS DESLIGADOS'];
      default:
        return [`comando desconhecido: ${command} (AJUDA lista os comandos)`];
    }
  }

  private hitstop(ms: number) {
    const world = this.physics.world;
    if (world.isPaused || this.transitioning || this.revealing) return;
    world.pause();
    this.time.delayedCall(ms, () => {
      if (!this.transitioning && !this.revealing) world.resume();
    });
  }

  /**
   * Chegou à saída: salva já no começo da próxima fase (continuar cai lá) e abre a tela de fim
   * de fase com as estatísticas. Sem próxima fase, a tela leva de volta ao título.
   */
  private finishLevel(to: string) {
    this.transitioning = true;
    this.physics.pause();
    sfx.save();
    if (to) saveGame(this.registry, to, 'start');
    this.scene.launch('LevelEnd', { room: this.roomKey, to, stats: this.level.stats() });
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
