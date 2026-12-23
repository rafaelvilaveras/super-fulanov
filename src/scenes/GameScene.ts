import Phaser from 'phaser';
import { Combat } from '../combat/Combat';
import type { Hit, Target } from '../combat/types';
import { PLAYER, ZOOM } from '../config';
import { CAMPAIGN_WEAPONS } from '../data/campaign';
import { ITEMS } from '../data/items';
import { POWERUPS } from '../data/powerups';
import { actOf, START } from '../data/rooms';
import { TILE } from '../data/tiles';
import { isBoss } from '../data/bosses';
import { createEnemy, FORM, FormBoss, HUD_BOSS, Enemy, type EnemyContext } from '../entities/enemies';
import { applyItem, itemName, itemSound, Pickup } from '../entities/Pickup';
import { Player } from '../entities/Player';
import { PowerUp } from '../entities/PowerUp';
import { SaveStation } from '../entities/SaveStation';
import { airOf, Ambience } from '../systems/Ambience';
import { play, setMusicIntensity, startMusic } from '../systems/Audio';
import { Fx } from '../systems/Fx';
import { wireJuice } from '../systems/Juice';
import { Input, NO_INPUT, type InputState } from '../systems/Input';
import { setupCheats } from '../systems/Cheats';
import { campaignArsenal, enemyId, Level } from '../systems/Level';
import { DARKNESS, Lighting, type Lights } from '../systems/Lighting';
import { Backdrop } from '../systems/Backdrop';
import { Beacon } from '../systems/Beacon';
import { Cinema, CINEMA } from '../systems/Cinema';
import { PixelLight } from '../systems/PixelLight';
import { Minimap } from '../systems/Minimap';
import { buildRoom, fadeInRoom, goToRoom, type RoomTarget } from '../systems/Rooms';
import { Sanctuary } from '../systems/Sanctuary';
import { keepReady, sceneSounds } from '../systems/SoundCast';
import { clearSave } from '../systems/Save';
import { loadingBar } from '../systems/View';
import { Weather } from '../systems/Weather';
import {
  addPowerup,
  applyWeaponLevels,
  armorLevel,
  enterRoomAct,
  getHp,
  resetUpgrades,
  grantAllUpgrades,
  getMaxHp,
  hasPowerup,
  getExplored,
  saveGame,
  markGameCleared,
  ngDamageMult,
  ngEnemyHpMult,
  ngPlus,
  setHp,
  setMaxHp,
} from '../systems/State';
import { loadScene, sceneData } from '../art/scenes';
import { WEAPON_IDS, weaponTexture } from '../art/sprites';
import { setupMouseAim, setupPause } from '../ui/arenaControls';
import { bindHud } from '../ui/hud';
import { inAct, MAGIC, setWeaponAct, WEAPON_LEVEL_MULT, weaponName, type WeaponId } from '../data/weapons';
import type { PassageData } from './PassageScene';
import { TOAST } from '../ui/Toasts';
import { INK } from '../ui/type';

/** Invencibilidade depois de levar tiro, só na campanha (no PvP não vale) */
const HIT_GRACE_MS = 500;
/** Câmera indo até o portão aberto por alavanca/runa (e voltando) */
const PAN_MS = 650;
/** Fases com cenário desenhado: os pés do jogador ficam a 2/3 da altura da tela (mais teto, menos rocha embaixo) */
const SCENE_CAMERA_UP = 62;
/** Quanto o cenário pode demorar a carregar antes de aparecer a barra */
const LOADING_BAR_MS = 300;
/** Tiles que barram a luz (viga e grade deixam passar) */
const STONE: number[] = [TILE.SOLID, TILE.TOP, TILE.CRACKED];

export class GameScene extends Phaser.Scene {
  private player!: Player;
  private fx!: Fx;
  private combat!: Combat;
  private controls!: Input;
  private roomKey = '';
  private minimap: Minimap | null = null;
  private level!: Level;
  private transitioning = false;
  /** Câmera mostrando o que uma alavanca/olho rúnico abriu: o jogo fica congelado */
  private revealing = false;
  /** Fase vencida: ele segue correndo sozinho para fora enquanto a tela se fecha */
  private leaving: InputState | null = null;
  private lighting!: Lights;
  /** Luz por pixel (só nas fases com cenário desenhado) */
  private pixelLight: PixelLight | null = null;
  /** Quanto a câmera olha acima dos pés do jogador */
  private lookUp = 0;
  private enemies!: Phaser.Physics.Arcade.Group;
  private ambience!: Ambience;
  private cinema!: Cinema;
  /** Tempo (ms) que a música ainda fica na camada de combate depois do último inimigo por perto */
  private combatMusic = 0;

  constructor() {
    super('Game');
  }

  preload() {
    const { room } = this.scene.settings.data as Partial<RoomTarget>;
    loadScene(this, room ?? START.room);
    if (this.load.list.size) loadingBar(this, LOADING_BAR_MS);
  }

  create(data: Partial<RoomTarget>) {
    const target: RoomTarget = data.room ? (data as RoomTarget) : START;
    // A cena é reaproveitada: o mapa da fase anterior já foi destruído
    this.minimap = null;
    // Primeira entrada no Ato 2: perde armas e upgrades (antes de criar o jogador); a queda é contada pela PassageScene
    enterRoomAct(this.registry, target.room);
    // Ato 2: as armas viram magias (nomes, desenhos e números); fora da campanha volta tudo ao Ato 1
    const act = actOf(target.room);
    setWeaponAct(act);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => setWeaponAct(1));
    const scenery = sceneData(this, target.room);
    const room = buildRoom(this, target.room, !!scenery);
    const { map, ground } = room;
    // Antes do Level: as tochas registram a luz na criação
    const backdrop = scenery ? new Backdrop(this, target.room, scenery) : null;
    const { tileWidth: tile } = map;
    // O que faz sombra: a rocha (túmulos não) e os segredos ainda tapados
    const solid = (x: number, y: number) => {
      const cell = `${x},${y}`;
      return !!backdrop?.veiled(cell) || (STONE.includes(ground.getTileAt(x, y)?.index ?? 0) && !scenery?.open.includes(cell));
    };
    this.pixelLight = backdrop && new PixelLight(this, backdrop, { tilesW: map.width, tilesH: map.height, tile, solid });
    this.lookUp = scenery ? SCENE_CAMERA_UP : 0;
    const lighting: Lights = this.pixelLight ?? new Lighting(this, DARKNESS.campaign);
    this.roomKey = target.room;
    this.transitioning = false;
    this.revealing = false;
    this.leaving = null;
    this.lighting = lighting;

    // Estações de save (criadas antes do jogador para ficarem atrás dele)
    const stations = room.saves.map((p) => new SaveStation(this, p.x, p.y, p.spawn, !!scenery));
    // Nascendo em cima da estação (continuar/morte) não precisa salvar de novo
    stations.find((s) => s.spawn === target.spawn)?.markUsed();
    this.pixelLight?.kindle(target.spawn);

    // Power-ups ainda não coletados
    const items = room.powerups
      .filter((p) => POWERUPS[p.id] && !hasPowerup(this.registry, p.id))
      .map((p) => new PowerUp(this, p.x, p.y, p.id, POWERUPS[p.id]));

    // Jogador
    const spawn = room.spawns.get(target.spawn) ?? room.spawns.values().next().value!;
    this.fx = new Fx(this, ground);
    this.combat = new Combat(this, ground, this.fx);
    // O começo da fase também é ponto de salvar: o jogo grava ali ao chegar
    const start = room.spawns.get('start');
    const sanctuary = new Sanctuary(start ? [...room.saves, start] : room.saves);
    this.combat.sanctuary = sanctuary;
    this.controls = new Input(this);
    this.player = new Player(this, spawn.x, spawn.y, this.combat, {
      maxHp: getMaxHp(this.registry),
      hp: getHp(this.registry),
      doubleJump: hasPowerup(this.registry, 'doubleJump'),
      dash: hasPowerup(this.registry, 'dash'),
      hitGraceMs: HIT_GRACE_MS,
      // Ato 1 começa com a Pistola; no Ato 2, só o Chicote
      weapons: act === 2 ? ['saw'] : ['pistol'],
    });
    this.player.sheltered = () => sanctuary.contains(this.player.x, this.player.body.center.y);
    lighting.followPlayer(this.player);
    this.player.act = act;
    // Novo Jogo+: inimigos com mais vida e batendo mais forte a cada volta
    const ng = ngPlus(this.registry);
    this.player.damageTakenMult = ngDamageMult(ng);
    Enemy.hpMult = ngEnemyHpMult(ng);
    this.player.arsenal.useDefs(act === 2 ? MAGIC : CAMPAIGN_WEAPONS);
    // Armas pegas na campanha voltam com o jogador (morrer não tira as armas).
    // Munição infinita vira null no JSON do save: volta como a munição inicial da arma.
    for (const [id, ammo] of Object.entries(campaignArsenal(this.registry))) {
      if (!inAct(id as WeaponId, act)) continue;
      if (!this.player.arsenal.has(id as WeaponId)) this.player.arsenal.give(id as WeaponId, ammo ?? undefined);
    }
    // Upgrades (Mk II achado, 100% da fase)
    applyWeaponLevels(this.registry, this.player.arsenal);

    // Munição e vida espalhadas pela fase (voltam ao recomeçar do checkpoint)
    // (os pacotes de munição dos segredos vêm depois do Level, que sabe se já foram pegos)
    for (const i of room.items) if (ITEMS[i.id]?.kind !== 'ammoAll') this.addPickup(i.id, i.x, i.y);
    // Chegou pela esquerda da sala → olha para a direita, e vice-versa
    this.player.facing = spawn.x < map.widthInPixels / 2 ? 1 : -1;
    this.player.once('died', () => this.onPlayerDied());
    // A vida continua no registry entre as salas
    this.player.vitals.on('change', () => setHp(this.registry, this.player.vitals.hp));
    this.combat.targets.add(this.player);
    bindHud(this, this.player);
    // Console de cheats (tecla de aspas)
    setupCheats(this, this.player, () => !this.transitioning && !this.revealing, {
      realLevels: () => {
        applyWeaponLevels(this.registry, this.player.arsenal);
        this.player.setArmorLevel(armorLevel(this.registry));
      },
      resetUpgrades: () => {
        resetUpgrades(this.registry);
        const { vitals } = this.player;
        vitals.maxHp = getMaxHp(this.registry);
        vitals.reset(Math.min(vitals.hp, vitals.maxHp));
      },
      grantWeapons: () => {
        const { arsenal } = this.player;
        // 999 em todas (a Serra/Chicote continua infinita)
        for (const id of WEAPON_IDS) if (inAct(id, act)) arsenal.setAmmo(id, arsenal.defOf(id).maxAmmo === Infinity ? Infinity : 999);
        // Guarda no registry (vai no save no próximo checkpoint)
        this.registry.set('arsenal', Object.fromEntries(arsenal.list().map((w) => [w.id, w.ammo])));
      },
      grantUpgrades: () => {
        grantAllUpgrades(this.registry);
        this.player.canDoubleJump = this.player.canDash = true;
        const { vitals } = this.player;
        vitals.maxHp = getMaxHp(this.registry);
        vitals.reset(vitals.maxHp);
      },
    });
    wireJuice(this, this.combat, this.fx, this.player);
    // Hitstop: o mundo congela um instante quando um monstro morre ou o jogador leva um golpe forte
    this.combat.on('hit', (target: Target, hit: Hit, died: boolean) => {
      if (target === this.player) {
        if (hit.damage >= 30) this.hitstop(70);
      } else if (died) this.hitstop(hit.splash || hit.damage >= 50 ? 90 : 50);
    });

    // Mecânicas de nível: tochas, portões, alavancas, runas, chaves, armas, jump pads, perigos, saída, chefe
    let boss: FormBoss | null = null;
    this.registry.set(HUD_BOSS, null);
    this.level = new Level(this, room, target.room, this.player, this.combat, this.fx, {
      exit: (to) => this.finishLevel(to),
      bossStart: (arena) => boss?.wake(arena),
      reveal: (x, y, open) => this.reveal(x, y, open),
      scenery: backdrop
        ? {
            water: {
              swell: backdrop.data.look.water?.swell,
              falls: backdrop.data.falls.filter(([, , , kind]) => kind === 'water').map(([x, y]) => ({ x, y })),
              covered: (x, y) => backdrop.veiled(`${Math.floor(x / tile)},${Math.floor(y / tile)}`),
            },
            unveil: (at, instant) => {
              backdrop.unveil(at, instant);
              this.minimap?.repaint();
              this.pixelLight?.kindle(at);
              this.pixelLight?.refreshRock();
            },
            kindle: (group) => {
              this.pixelLight?.kindle(group);
              if (backdrop.data.beacon?.[2] === group) new Beacon(this, backdrop.data);
            },
            crumble: (cells) => {
              backdrop.crumble(cells);
              this.pixelLight?.refreshRock();
            },
          }
        : undefined,
    });

    // Pacotes de munição geral (salas secretas): uma vez só
    for (const i of room.items) {
      const id = `pack@${i.x},${i.y}`;
      if (ITEMS[i.id]?.kind === 'ammoAll' && !this.level.isTaken(id)) this.addPickup(i.id, i.x, i.y, () => this.level.markTaken(id));
    }

    backdrop?.living.watch(this.player);
    if (this.level.bossDone) backdrop?.living.calm(true);

    // Inimigos (o chefe já vencido nesta fase não volta)
    const enemies = this.physics.add.group();
    this.enemies = enemies;
    this.cinema = new Cinema(this, this.player, this.lookUp, (ms) => this.hitstop(ms));
    const ctx: EnemyContext = {
      player: this.player,
      combat: this.combat,
      ground,
      sanctuary,
      cinema: this.cinema,
      spawn: (kind, x, y) => addEnemy(kind, x, y),
      drop: (id, x, y) => this.addPickup(id, x, y),
    };
    const addEnemy = (kind: string, x: number, y: number) => {
      const enemy = createEnemy(kind, this, x, y, ctx);
      if (!enemy) return null;
      enemies.add(enemy);
      enemy.afterGroup();
      lighting.shade?.(enemy);
      this.combat.targets.add(enemy);
      enemy.once('died', () => this.combat.targets.delete(enemy));
      return enemy;
    };
    for (const e of room.enemies) {
      if (isBoss(e.kind) && this.level.bossDone) continue;
      const enemy = addEnemy(e.kind, e.x, e.y);
      enemy?.once('died', () => this.level.addKill(enemyId(e)));
      if (enemy instanceof FormBoss) {
        boss = enemy;
        enemy.once('died', () => {
          this.level.bossDefeated();
          backdrop?.living.calm();
        });
        enemy.on(FORM, (form: number) => backdrop?.living.quicken(form));
      }
    }
    this.level.blockWith(enemies);
    lighting.shade?.(...this.player.layers, ...this.level.spikes);

    // Colisões
    this.player.collideGround(ground);
    this.physics.add.collider(enemies, ground, undefined, (e, t) => !(e as Enemy).floats || (t as Phaser.Tilemaps.Tile).index !== TILE.BEAM);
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
      veiled: (cell) => !!backdrop?.veiled(cell),
      gates: () => this.level.barriers,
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

    setupMouseAim(this);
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
      .startFollow(this.player, true, 0.15, 0.15, 0, this.lookUp)
      .setDeadzone(48, 32);
    fadeInRoom(this);
    if (scenery?.look.weather) new Weather(this, this.fx, scenery.look.weather, ground, scenery.open, () => this.pixelLight?.pools ?? []);
    const flames = scenery?.flames.filter(([, , kind]) => kind === 1).map(([x, y]) => ({ x, y }));
    this.ambience = new Ambience(this, target.room, room, () => this.player.body.center, { flames, falls: backdrop?.cascades });
    keepReady(this.player.arsenal, sceneSounds(act, room.enemies.map((e) => e.kind), airOf(target.room)));
    startMusic(0);
  }

  update(_time: number, delta: number) {
    if (this.leaving) this.player.update(this.leaving, delta);
    if (this.transitioning || this.revealing) return;
    this.player.update(this.controls.read(this.player), delta);
    this.level.update(delta);
    this.combat.update();
    this.cinema.update(delta);
    this.minimap?.update(delta, this.player, [{ x: this.player.x, y: this.player.y, color: 0xa89c90, me: true }]);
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
    this.ambience.tense = this.combatMusic > 0;
  }

  /** Item no chão (munição/vida da fase ou derrubado por monstro); some ao ser pego */
  private addPickup(id: string, x: number, y: number, onTake?: () => void) {
    if (!ITEMS[id]) return;
    const item = new Pickup(this, x, y, id);
    this.lighting.shade?.(item);
    this.physics.add.overlap(this.player, item, () => {
      if (!item.available || this.player.dead || !applyItem(item.def, this.player)) return;
      item.setAvailable(false);
      onTake?.();
      play(itemSound(item.def));
      this.fx.popText(item.x, item.y - 10, itemName(item.def), INK.gold);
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
    if (item.id === 'dash') this.player.canDash = true;
    if (item.def.kind === 'armorUp') this.player.setArmorLevel(armorLevel(this.registry));
    if (item.def.kind === 'weaponUp' && item.def.weapon) {
      // O aviso diz o nível em que a arma ficou (os 100% da fase podem já ter dado o Mk II)
      applyWeaponLevels(this.registry, this.player.arsenal);
      const id = item.def.weapon;
      const level = this.player.arsenal.levelOf(id);
      this.game.events.emit(TOAST, weaponName(id, level).toUpperCase(), `+${Math.round((WEAPON_LEVEL_MULT[level] - 1) * 100)}% de dano`);
    } else this.game.events.emit(TOAST, item.def.title, item.def.hint);
    play('item.relic');
    this.cameras.main.flash(200, 255, 255, 255);
  }

  private useSave(station: SaveStation) {
    if (station.used || this.player.dead) return;
    station.markUsed();
    // Com cenário, salvar acende as velas do altar
    this.pixelLight?.kindle(station.spawn);
    if (this.pixelLight) this.lighting.flash(station.x, station.y - 24, 60, 500);
    this.player.vitals.reset(this.player.vitals.maxHp);
    saveGame(this.registry, this.roomKey, station.spawn);
    this.game.events.emit(TOAST, 'JOGO SALVO', 'Vida recuperada');
    play('save');
  }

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
        cam.pan(this.player.x, this.player.y - Math.max(32, this.lookUp), PAN_MS, 'Sine.easeInOut', true, (_c2, p2) => {
          if (p2 < 1) return;
          cam.startFollow(this.player, true, 0.15, 0.15, 0, this.lookUp);
          for (const e of frozen) if (e.scene) e.setActive(true);
          this.revealing = false;
          if (!this.transitioning) this.physics.world.resume();
        });
      });
    });
  }

  /** Pausa só a física por `ms` (animações e efeitos seguem): dá peso aos golpes */
  private hitstop(ms: number) {
    const world = this.physics.world;
    if (world.isPaused || this.transitioning || this.revealing) return;
    world.pause();
    this.time.delayedCall(ms, () => {
      if (!this.transitioning && !this.revealing) world.resume();
    });
  }

  /**
   * Chegou à saída: salva já no começo da próxima fase (continuar cai lá) e passa a vez à PassageScene, que fecha a tela
   * enquanto ele corre para fora. Sem próxima fase, é o fim do jogo.
   */
  private finishLevel(to: string) {
    if (this.transitioning) return;
    this.transitioning = true;
    const { player } = this;
    const side = player.x < this.physics.world.bounds.centerX ? -1 : 1;
    this.leaving = { ...NO_INPUT, moveX: side, aim: side > 0 ? 0.1 : Math.PI - 0.1 };
    // Ninguém mais o alcança
    this.combat.targets.delete(player);
    this.combat.hush();
    for (const e of this.enemies.getChildren()) {
      e.setActive(false);
      (e.body as Phaser.Physics.Arcade.Body).enable = false;
    }
    this.game.events.emit(CINEMA, true);
    if (to) saveGame(this.registry, to, 'start');
    else markGameCleared(); // venceu o jogo: o título oferece o NOVO JOGO+
    const { current } = player.arsenal;
    this.scene.launch('Passage', {
      to: { room: to, spawn: 'start' },
      done: { room: this.roomKey, stats: this.level.stats(), side, hero: { sheet: player.texture.key, weapon: weaponTexture(current, player.arsenal.levelOf(current)) } },
    } satisfies PassageData);
  }

  /** Morte: tudo congela, o corpo cai e abre o game over. */
  private onPlayerDied() {
    this.transitioning = true;
    this.physics.pause();
    this.player.collapse(true);
    this.cameras.main.shake(250, 0.012);
    this.time.delayedCall(700, () => this.scene.launch('GameOver'));
  }
}
