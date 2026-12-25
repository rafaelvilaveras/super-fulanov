import Phaser from 'phaser';
import { Combat } from '../combat/Combat';
import { combatQuarry } from '../controls/marksman';
import type { Hit, Target } from '../combat/types';
import { PLAYER, ZOOM } from '../config';
import { basicsFor } from '../data/campaign';
import { ITEMS } from '../data/items';
import { lootAmount, rollLoot } from '../data/loot';
import { POWERUPS } from '../data/powerups';
import { LESSON_REST } from '../data/monsters';
import { actOf, isAwakening, START } from '../data/rooms';
import { TILE } from '../data/tiles';
import { isBoss } from '../data/bosses';
import { createEnemy, FORM, FormBoss, HUD_BOSS, Enemy, Pack, type EnemyContext } from '../entities/enemies';
import { applyItem, itemName, itemSound, Pickup } from '../entities/Pickup';
import { Player } from '../entities/Player';
import { PowerUp } from '../entities/PowerUp';
import { SaveStation } from '../entities/SaveStation';
import { airOf, type Ambience } from '../systems/Ambience';
import { bossMusic, inKey, play, readyMusic, setMood, startMusic, sting, stopMusic } from '../systems/Audio';
import { Fx } from '../systems/Fx';
import { wireJuice } from '../systems/Juice';
import { Input, NO_INPUT, type InputState } from '../systems/Input';
import { setupCheats } from '../systems/Cheats';
import { campaignArsenal, enemyId, Level, levelState } from '../systems/Level';
import type { Clutter } from '../systems/Clutter';
import { DARKNESS, type Lights } from '../systems/Lighting';
import { Beacon } from '../systems/Beacon';
import { Cinema, CINEMA } from '../systems/Cinema';
import type { PixelLight } from '../systems/PixelLight';
import { Minimap } from '../systems/Minimap';
import { loadPlace, Place } from '../systems/Place';
import { fadeInRoom, goToRoom, type RoomTarget } from '../systems/Rooms';
import { Sanctuary } from '../systems/Sanctuary';
import { Signs } from '../systems/Signs';
import { keepReady, sceneSounds } from '../systems/SoundCast';
import { clearSave } from '../systems/Save';
import { rules } from '../systems/Settings';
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
import { weaponTexture } from '../art/sprites';
import { setupMouseAim, setupPause } from '../ui/arenaControls';
import { bindHud } from '../ui/hud';
import { inAct, setWeaponAct, WEAPON_IDS, WEAPON_LEVEL_MULT, weaponName, type WeaponId } from '../data/weapons';
import type { PassageData } from './PassageScene';
import { TOAST } from '../ui/Toasts';
import { INK } from '../ui/type';

/** Invencibilidade depois de levar tiro, só na campanha (no PvP não vale) */
const HIT_GRACE_MS = 500;
/** Câmera indo até o portão aberto por alavanca/runa (e voltando) */
const PAN_MS = 650;
/** Por quanto tempo (ms) a música ainda luta, e ainda desconfia, depois que o perigo passa */
const STRIFE_MS = 4000;
const DREAD_MS = 10000;
/** Fases com cenário desenhado: os pés do jogador ficam a 2/3 da altura da tela (mais teto, menos rocha embaixo) */
const SCENE_CAMERA_UP = 62;

export class GameScene extends Phaser.Scene {
  private player!: Player;
  private fx!: Fx;
  private combat!: Combat;
  private controls!: Input;
  private roomKey = '';
  private minimap: Minimap | null = null;
  private level!: Level;
  private signs!: Signs;
  private clutter: Clutter | null = null;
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
  private pack!: Pack;
  private ambience!: Ambience;
  private cinema!: Cinema;
  /** Quanto a música ainda luta e ainda desconfia (ms) */
  private strife = 0;
  private dread = 0;

  constructor() {
    super('Game');
  }

  preload() {
    const { room } = this.scene.settings.data as Partial<RoomTarget>;
    loadPlace(this, room ?? START.room);
  }

  create(data: Partial<RoomTarget>) {
    const target: RoomTarget = data.room ? (data as RoomTarget) : START;
    // A cena é reaproveitada: o mapa da fase anterior já foi destruído
    this.minimap = null;
    // Primeira entrada no Ato 2: perde os tanques e a armadura (antes de criar o jogador); a queda é contada pela PassageScene
    enterRoomAct(this.registry, target.room);
    const act = actOf(target.room);
    setWeaponAct(act);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => setWeaponAct(1));
    const place = new Place(this, target.room, DARKNESS.campaign);
    const { room, backdrop, lighting } = place;
    const { map, ground } = room;
    const { tileWidth: tile } = map;
    this.pixelLight = place.pixelLight;
    this.lookUp = backdrop ? SCENE_CAMERA_UP : 0;
    this.roomKey = target.room;
    this.transitioning = false;
    this.revealing = false;
    this.leaving = null;
    this.strife = this.dread = 0;
    this.lighting = lighting;

    // Estações de save (criadas antes do jogador para ficarem atrás dele)
    const stations = room.saves.map((p) => new SaveStation(this, p.x, p.y, p.spawn, !!backdrop));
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
    this.combat.freeze = (ms) => this.hitstop(ms);
    place.swing(this.fx);
    this.clutter = place.clutter(this.fx, this.combat, { onBreak: (x, y) => this.loot(x, y) });
    // O começo da fase também é ponto de salvar: o jogo grava ali ao chegar
    const start = room.spawns.get('start');
    const sanctuary = new Sanctuary(start ? [...room.saves, start] : room.saves);
    this.combat.sanctuary = sanctuary;
    this.controls = new Input(this, combatQuarry(() => this.combat, () => this.player));
    this.player = new Player(this, spawn.x, spawn.y, this.combat, {
      maxHp: getMaxHp(this.registry),
      hp: getHp(this.registry),
      doubleJump: hasPowerup(this.registry, 'doubleJump'),
      dash: hasPowerup(this.registry, 'dash'),
      hitGraceMs: HIT_GRACE_MS,
      weapons: basicsFor(target.room),
      duel: act === 2,
    });
    this.player.sheltered = () => sanctuary.contains(this.player.x, this.player.body.center.y);
    lighting.followPlayer(this.player);
    this.player.setAct(act);
    // Novo Jogo+: inimigos com mais vida e batendo mais forte a cada volta, além do que a dificuldade pede
    const ng = ngPlus(this.registry);
    this.player.odds = () => ({ harm: rules().harm * ngDamageMult(ng), mercy: rules().mercy });
    Enemy.hpMult = ngEnemyHpMult(ng);
    Enemy.restMult = isAwakening(target.room) ? LESSON_REST : 1;
    // Armas pegas na campanha voltam com o jogador (morrer não tira as armas).
    // Munição infinita vira null no JSON do save: volta como a munição inicial da arma.
    for (const [id, ammo] of Object.entries(campaignArsenal(this.registry))) {
      if (!inAct(id as WeaponId, act)) continue;
      if (!this.player.arsenal.has(id as WeaponId)) this.player.arsenal.give(id as WeaponId, ammo ?? undefined);
    }
    this.player.arsenal.draw();
    // Upgrades (Mk II achado, 100% da fase)
    applyWeaponLevels(this.registry, this.player.arsenal);

    // Munição e vida espalhadas pela fase (voltam ao recomeçar do checkpoint)
    // (os pacotes de munição dos segredos vêm depois do Level, que sabe se já foram pegos)
    for (const i of room.items) if (ITEMS[i.id]?.kind !== 'ammoAll') this.addPickup(i.id, i.x, i.y);
    // Chegou pela esquerda da sala → olha para a direita, e vice-versa
    this.player.facing = spawn.x < map.widthInPixels / 2 ? 1 : -1;
    // Cada ato começa com ele acordando
    if (isAwakening(target.room) && target.spawn === 'start' && !levelState(this.registry, target.room).timeMs) this.player.lieDown();
    this.player.once('died', () => this.onPlayerDied());
    // A vida continua no registry entre as salas
    this.player.vitals.on('change', () => setHp(this.registry, this.player.vitals.hp));
    this.combat.targets.add(this.player);
    bindHud(this, this.player, this.controls);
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
        // 999 em todas (as que não gastam munição continuam assim)
        for (const id of WEAPON_IDS) if (inAct(id, act)) arsenal.setAmmo(id, arsenal.defOf(id).maxAmmo === Infinity ? Infinity : 999);
        arsenal.draw();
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
      // Espinho não é luta, nem o olho rúnico que levou o tiro
      if (target === this.player ? hit.attacker : target instanceof Enemy) this.strife = STRIFE_MS;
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

    this.signs = new Signs(this, this.player, levelState(this.registry, target.room), room.level.signs);

    // Pacotes de munição geral (salas secretas): uma vez só
    for (const i of room.items) {
      const id = `pack@${i.x},${i.y}`;
      if (ITEMS[i.id]?.kind === 'ammoAll' && !this.level.isTaken(id)) this.addPickup(i.id, i.x, i.y, { onTake: () => this.level.markTaken(id) });
    }

    backdrop?.living.watch(this.player);
    if (this.level.bossDone) backdrop?.living.calm(true);

    // Inimigos (o chefe já vencido nesta fase não volta)
    const enemies = this.physics.add.group();
    this.enemies = enemies;
    this.cinema = new Cinema(this, this.player, this.lookUp, (ms) => this.hitstop(ms));
    this.pack = new Pack(this, this.player, this.combat, this.level, ground, sanctuary);
    const ctx: EnemyContext = {
      player: this.player,
      combat: this.combat,
      ground,
      sanctuary,
      pack: this.pack,
      cinema: this.cinema,
      spawn: (kind, x, y) => addEnemy(kind, x, y),
      drop: (id, x, y) => this.drop(this.useful(id) ? id : 'health5', x, y),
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
    this.physics.add.collider(enemies, ground, undefined, (e, t) => {
      const { floats, slips } = e as Enemy;
      return !(floats || slips) || (t as Phaser.Tilemaps.Tile).index !== TILE.BEAM;
    });
    this.physics.add.overlap(this.player, enemies, (_p, e) => {
      const enemy = e as Enemy;
      if (enemy.alive && enemy.contactDamage > 0 && !enemy.harmless) this.player.contactHit(enemy.x, enemy.contactDamage, enemy);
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
    place.sky(this.fx);
    this.ambience = place.air(() => this.player.body.center);
    keepReady(this.player.arsenal, [...(this.clutter?.sounds ?? []), ...sceneSounds(act, room.enemies.map((e) => e.kind), airOf(target.room))]);
    startMusic(target.room);
    if (boss) bossMusic.ready((boss as FormBoss).kind);
  }

  update(_time: number, delta: number) {
    if (this.leaving) this.player.update(this.leaving, delta);
    if (this.transitioning || this.revealing) return;
    this.player.update(this.controls.read(this.player, delta), delta);
    this.level.update(delta);
    this.signs.update(delta);
    this.combat.update();
    this.clutter?.update(delta);
    this.pack.update(delta);
    this.cinema.update(delta);
    this.minimap?.update(delta, this.player, [{ x: this.player.x, y: this.player.y, color: 0xa89c90, me: true }]);
    this.updateMusic(delta);
  }

  /** A música segue o perigo; sem nenhum, descansa junto do altar */
  private updateMusic(delta: number) {
    const threat = this.registry.get(HUD_BOSS) != null ? 2 : this.pack.threat;
    this.strife = threat > 1 ? STRIFE_MS : this.strife - delta;
    this.dread = threat ? DREAD_MS : this.dread - delta;
    setMood(this.strife > 0 ? 'war' : this.dread > 0 ? 'tense' : this.player.sheltered?.() ? 'rest' : 'calm');
    this.ambience.tense = this.strife > 0;
  }

  /** Munição só serve para quem já achou a arma: sem ela, cai um pouco de vida no lugar */
  private useful(id: string) {
    const item = ITEMS[id];
    return item?.kind !== 'ammo' || this.player.arsenal.has(item.weapon);
  }

  /** Um objeto do cenário se quebrou: na sorte, cai vida ou munição no piso embaixo dele */
  private loot(x: number, y: number) {
    const { act, arsenal } = this.player;
    const id = rollLoot(act, WEAPON_IDS.filter((w) => arsenal.has(w)));
    const floor = id && this.level.landing(x, y);
    if (floor) this.drop(id, x, floor, true);
  }

  /** Cai um item de um monstro ou de um objeto quebrado (`scrap`) */
  private drop(id: string, x: number, y: number, scrap = false) {
    this.addPickup(id, x, y, { amount: lootAmount(id, rules(), scrap) });
  }

  /** Item no chão (munição/vida da fase, derrubado por monstro ou de um objeto quebrado); some ao ser pego */
  private addPickup(id: string, x: number, y: number, { amount, onTake }: { amount?: number; onTake?: () => void } = {}) {
    if (!ITEMS[id]) return;
    const { act } = this.player;
    const item = new Pickup(this, x, y, id, { act, amount });
    this.lighting.shade?.(item);
    this.physics.add.overlap(this.player, item, () => {
      if (!item.available || this.player.dead || !applyItem(item.def, this.player)) return;
      item.setAvailable(false);
      onTake?.();
      play(itemSound(item.def, act));
      this.fx.popText(item.x, item.y - 10, itemName(item.def, act), INK.gold);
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
    play('item.relic', null, { pitch: inKey() });
    if (item.def.kind !== 'hpUp') sting('weapon');
    this.cameras.main.flash(200, 255, 255, 255);
  }

  private useSave(station: SaveStation) {
    if (station.used || this.player.dead) return;
    station.markUsed();
    // Com cenário, salvar acende as velas do altar
    this.pixelLight?.kindle(station.spawn);
    if (this.pixelLight) this.lighting.flash(station.x, station.y - 24, 60, 500);
    this.player.vitals.reset(this.player.vitals.maxHp);
    this.player.duelist?.soothe();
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
    this.signs.finish();
    if (to) saveGame(this.registry, to, 'start');
    else {
      this.level.rearmBoss();
      markGameCleared(this.registry); // o título passa a oferecer o NOVO JOGO+
    }
    const { current, arm } = player.arsenal;
    const look = (id: WeaponId | null) => (id && player.arsenal.has(id) ? weaponTexture(id, player.arsenal.levelOf(id)) : '');
    this.scene.launch('Passage', {
      to: { room: to, spawn: 'start' },
      done: { room: this.roomKey, stats: this.level.stats(), side, hero: { sheet: player.texture.key, weapon: look(current), ...(player.duelist ? { arm: look(arm) } : {}) } },
    } satisfies PassageData);
  }

  /** Morte: tudo congela, o corpo cai e abre o game over. */
  private onPlayerDied() {
    this.transitioning = true;
    this.physics.pause();
    this.player.collapse(true);
    this.cameras.main.shake(250, 0.012);
    sting('death');
    stopMusic();
    readyMusic(this.roomKey);
    this.time.delayedCall(700, () => this.scene.launch('GameOver'));
  }
}
